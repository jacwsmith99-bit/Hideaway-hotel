// Decisions for continuous play. Only perception samples the player. Travel
// uses room IDs from evidence and fixed copies of the last observed pose.
import { room, edge, route, pick } from './world.js?v=14'
import { sound, evidence } from './keeper.js?v=14'
import {
  shape,
  spawn,
  invalidate,
  levels,
  validPoint,
  inside,
  across,
  offset,
  exitTo,
  pathLength,
  length,
  distance,
} from './navigation.js?v=14'
import { sees, visibleFrom, observePlayer, line, looks, facing } from './perception.js?v=14'
export { sees }

const pace = { routine: 1.55, stalk: 3.25, shadow: 1.92, wait: 2.35, evade: 6.35, commit: 5.45 }
const forbidden = (g, e) =>
  g.sections &&
  (room(g, e.to).cross?.kind === 'elevator' ||
    room(g, e.to).safe ||
    e.d?.state === 'locked' ||
    (e.d?.rear && room(g, e.to).type === 'service'))
const blocked = (g, id, e) => forbidden(g, e) || g.field.blocked[edge(id, e.to)]
const bearing = (b, t) => {
  if (t) b.yaw = facing(b, t)
}
const position = (p) => ({ x: p.x, y: p.y, z: p.z })
function assign(k, mode, path, to = null, watch = null) {
  if (!path) return false
  const b = k.body
  k.mode = mode
  k.to = to
  b.path = path
  b.watch = watch && position(watch)
  if (!path.length) bearing(b, watch)
  if (mode !== 'wait') b.post = null
  return true
}
function segmentDistance(a, b, p) {
  const x = b.x - a.x,
    z = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)))
  return Math.hypot(p.x - a.x - t * x, p.z - a.z - t * z)
}

// Being nearby doesn't mean the victim is trapped. Check whether the
// keeper actually controls every usable way out of this part of the room.
export function cornered(g, p) {
  const k = g.keeper,
    b = k.body,
    L = room(g, p.id).layout
  if (distance(b, p) > 7.5 || Math.abs(b.y - p.y) > 0.55 || p.y > L.y + 0.2) return false
  const ways = shape(g, p.id).exits.filter((e) => !e.d?.staff && !blocked(g, p.id, e))
  if (
    ways.length &&
    ways.every(
      (e) =>
        (e.to === k.at && distance(b, e) < 1.8) ||
        (k.at === p.id && distance(b, e) + 0.2 < distance(p, e) && segmentDistance(p, e, b) < 1.55),
    )
  )
    return true
  // A tight physical corner is dangerous only when he is between both
  // escape directions. A nearby usable door still gives the player an out.
  if (k.at !== p.id || distance(b, p) > 3.35 || ways.some((e) => distance(e, p) < 3.5)) return false
  const dx = p.x - L.x,
    dz = p.z - L.z
  return (
    L.W / 2 - Math.abs(dx) < 1.36 &&
    L.D / 2 - Math.abs(dz) < 1.36 &&
    (p.x - b.x) * Math.sign(dx) > 0.45 &&
    (p.z - b.z) * Math.sign(dz) > 0.45
  )
}

function posts(e) {
  const side = e.half + 0.46
  return [
    offset(e, 0.42, side),
    offset(e, 0.42, -side),
    offset(e, 0.58, side + 0.55),
    offset(e, 0.58, -side - 0.55),
  ]
}
function ambush(g, e) {
  const k = g.keeper,
    b = k.body,
    l = levels(g, k.at)
  let best,
    cost = Infinity
  // Stand outside the opening, not on its centre line. Test the wall
  // from the far side so an open arch can conceal him too.
  const beyond = offset(e, -2)
  for (const post of posts(e)) {
    if (!validPoint(l.floor, post)) continue
    const path = inside(g, k.at, b, post)
    if (!path) continue
    const d =
      pathLength(b, path) + distance(post, e) * 2 + (line(g, e.to, beyond, k.at, post) ? 5 : 0)
    if (d < cost) {
      cost = d
      best = path
    }
  }
  if (!best) best = inside(g, k.at, b, offset(e, 1.02))
  return assign(k, 'wait', best, null, offset(e, 0.58))
}

function nearestPass(start, path, player) {
  let a = start,
    nearest = distance(start, player)
  for (const n of path) {
    if (Math.abs(a.y - player.y) < 1.6) nearest = Math.min(nearest, segmentDistance(a, n, player))
    a = n
  }
  return nearest
}
const passesPlayer = (start, path, p) =>
  nearestPass(start, path, p) < Math.min(1.35, distance(start, p) - 0.03)

// Rank real cover by distance, exposure and whether the route would
// carry him into the player. An open door is useful if he can turn the jamb.
function evade(g, p) {
  const k = g.keeper,
    b = k.body,
    id = k.at,
    l = levels(g, id)
  const floor = l.upper && b.y > l.floor.y + 0.2 ? l.upper : l.floor
  let best,
    cost = Infinity
  function consider(path, to = null, penalty = 0) {
    if (!path || !path.length) return
    const end = path.at(-1),
      d = pathLength(b, path)
    if (d < 0.45 || d + penalty >= cost || passesPlayer(b, path, p)) return
    const target = to || id
    const exposed = visibleFrom(g, p, target, end)
    // A shortcut brushing past the player reads like a charge. Prefer a
    // wider turn, even if it takes longer to get all the way behind a wall.
    const approach = Math.min(5, distance(b, p)) - nearestPass(b, path, p)
    const score =
      d +
      penalty +
      Math.max(0, approach) * 4 +
      (exposed ? 22 : line(g, p.id, p, target, end, p.eye, 1.6) ? 4 : 0) +
      Math.max(0, 3.6 - distance(p, end)) * 2
    if (score < cost) {
      cost = score
      best = { path, to }
    }
  }
  for (const e of shape(g, id).exits) {
    if (e.stair || e.to === p.id || blocked(g, id, e) || e.d?.state === 'locked') continue
    const path = across(g, id, b, e)
    if (!path) continue
    const other = exitTo(g, e.to, id),
      shut = e.d && e.d.state !== 'open'
    for (const post of posts(other).slice(0, 2)) {
      const last = inside(g, e.to, path.at(-1), post)
      if (last) consider([...path, ...last], e.to, shut ? 2.6 : 0)
    }
    consider(path, e.to, shut ? 3.5 : 1)
  }
  // Pillars, stairs, tall furniture and wall returns provide cover even
  // if the room has no other exit.
  const candidates = []
  for (const [x, z, X, Z] of floor.solids) {
    for (const a of [x - 0.12, X + 0.12])
      for (const c of [z - 0.12, Z + 0.12]) {
        const q = { x: a, y: floor.y, z: c }
        if (
          validPoint(floor, q) &&
          distance(b, q) < Math.min(12, cost) &&
          !visibleFrom(g, p, id, q)
        )
          candidates.push(q)
      }
  }
  candidates.sort((a, c) => distance(a, b) - distance(c, b))
  for (const q of candidates.slice(0, 12)) consider(inside(g, id, b, q))
  if (cost > 9) {
    for (let i = 0; i < 12; i++) {
      const a = facing(b, p) + (i * Math.PI) / 6
      for (const d of [5, 2.6, 1.3]) {
        const q = { x: b.x + d * Math.sin(a), y: floor.y, z: b.z + d * Math.cos(a) }
        if (!validPoint(floor, q) || distance(q, p) < distance(b, p) + 0.4) continue
        consider(inside(g, id, b, q), null, Math.max(0, 5 - d) * 1.8)
        break
      }
    }
  }
  b.refuge = g.time + 3
  b.rethink = 0.65
  if (best) return assign(k, 'evade', best.path, best.to, p)
  return assign(k, 'wait', [], null, p)
}

function shadow(g, p) {
  const k = g.keeper,
    b = k.body
  if (k.at !== p.id) {
    const e = exitTo(g, k.at, p.id)
    if (!e || e.stair || blocked(g, k.at, e)) return false
    if (distance(e, p) < 2) return ambush(g, e)
    return assign(k, 'shadow', across(g, k.at, b, e), e.to, p)
  }
  if (distance(p, b) < 2.55) return assign(k, 'shadow', [], null, p)
  const level = levels(g, p.id)
  const floor = p.y > level.floor.y + 0.2 && level.upper ? level.upper : level.floor
  for (const shift of [0, 0.96, -0.96]) {
    const q = {
      x: p.x + 2.45 * Math.sin(p.yaw) + shift * Math.cos(p.yaw),
      y: floor.y,
      z: p.z + 2.45 * Math.cos(p.yaw) - shift * Math.sin(p.yaw),
    }
    if (!validPoint(floor, q) || visibleFrom(g, p, p.id, q)) continue
    const path = inside(g, k.at, b, q)
    if (!path || passesPlayer(b, path, p)) continue
    return assign(k, 'shadow', path, null, p)
  }
  return false
}
// Predict the next crossing from the last movement actually witnessed.
// Repeated activity is a tie breaker when the trail goes cold.
function likelyExit(g, options) {
  const k = g.keeper,
    b = k.body
  const last = b.memory?.id === k.at && g.time - b.memory.time < 9 ? b.memory : null
  const score = (e) =>
    (last ? looks(last, e) * 3 : 0) +
    (!e.d || e.d.state === 'open' ? 1 : 0) +
    Math.min(1, (k.marks[e.to] || 0) * 0.16) -
    distance(b, e) * 0.035
  return options.sort((a, c) => score(c) - score(a))[0]
}
function followLead(g) {
  const k = g.keeper,
    b = k.body,
    exits = shape(g, k.at).exits.filter((e) => !forbidden(g, e))
  if (!exits.length) return
  if (g.sections && k.lead && room(g, k.lead.id).safe) k.lead = null
  if (k.lead && g.time - k.lead.time > k.patience + 15) k.lead = null
  const lead = k.lead
  b.pursuit = lead?.id
  if (lead) {
    const near = exitTo(g, k.at, lead.id)
    if (near && !forbidden(g, near)) {
      if (b.post !== lead.id) {
        b.post = lead.id
        b.waitUntil = g.time + (room(g, lead.id).links.length === 1 ? 18 : 6)
      }
      // Wait beside the likely exit before risking a look inside.
      if (g.time < b.waitUntil && !blocked(g, k.at, near) && ambush(g, near)) return
      b.post = null
      if (g.time - lead.time > 10) k.lead = null
      else if (assign(k, 'stalk', across(g, k.at, b, near), near.to)) return
    } else if (lead.id !== k.at) {
      const next = route(g, k.at, lead.id).first
      const e = exits.find((e) => e.to === next)
      if (e && assign(k, 'stalk', across(g, k.at, b, e), e.to)) return
    } else {
      // A decoy gives him a room, not a player coordinate. Search its
      // exits or the last observed line of travel, never the hidden player.
      const post = likelyExit(
        g,
        exits.filter((e) => !blocked(g, k.at, e) && e.to !== k.last),
      )
      if (post && b.post !== k.at) {
        b.post = k.at
        b.waitUntil = g.time + 5
        if (ambush(g, post)) return
      }
      if (g.time < b.waitUntil) return
      k.lead = null
    }
  }
  b.post = null
  const options = exits.filter((e) => e.to !== k.last && !/^\d/.test(e.to) && !blocked(g, k.at, e))
  // Stay on the occupied wings. A released lock provides a real audible
  // lead, and the staff passage crosses even a sealed sanctuary.
  if (g.sections && room(g, k.at).section !== g.depth) {
    const dest = g.sections[g.depth].first
    const first = route(g, k.at, dest).first
    const forward = exits.find((e) => e.to === first)
    if (forward && assign(k, 'stalk', across(g, k.at, b, forward), forward.to)) return
  }
  const e = pick(g, options.length ? options : exits)
  assign(k, 'routine', across(g, k.at, b, e), e.to)
}

function decide(g) {
  const k = g.keeper,
    b = k.body
  if (b.shaft || b.path[0]?.arrive || (room(g, k.at).cross?.delta && b.path.length)) return
  // A nearby footfall or opening door can draw a glance behind him.
  // It still needs an unobstructed line and enough light to identify you.
  const alert =
    k.lead?.source === 'sound' &&
    g.time - k.lead.time < 2 &&
    k.lead.id === g.at &&
    distance(b, g.walk) < 9
  const visible = !g.walk.stair && sees(g, alert)
  if (visible) {
    const p = observePlayer(g)
    const last = b.memory
    b.memory = { ...p, time: g.time }
    if (last?.id === p.id && distance(last, p) > 0.08) b.memory.yaw = facing(last, p)
    evidence(g, p.id, 'sight')
    const spotted = visibleFrom(g, p, k.at, b)
    const trapped =
      cornered(g, p) &&
      (!g.sections || distance(b, p) <= Math.min(7.5, 4 + g.difficulty + g.depth * 0.05))
    if (g.walk.grace <= 0 && trapped) {
      if (k.mode !== 'commit' || !b.path.length || b.rethink <= 0) {
        const e = exitTo(g, k.at, p.id)
        // The player can stand a few centimetres closer to a wall.
        const floor = levels(g, p.id).floor
        const target = {
          x: Math.max(floor.left, Math.min(floor.right, p.x)),
          y: floor.y,
          z: Math.max(floor.front, Math.min(floor.back, p.z)),
        }
        const path = e ? across(g, k.at, b, e) : inside(g, k.at, b, target)
        if (path) {
          assign(k, 'commit', path, e?.to)
          b.rethink = 0.24
        }
      }
      return
    }
    if (k.mode === 'commit') assign(k, 'wait', [], null, p)
    if (spotted) {
      if (k.mode === 'evade' && b.path.length && !passesPlayer(b, b.path, p)) return
      if (k.mode !== 'wait' || b.rethink <= 0) evade(g, p)
      return
    }
    if (k.mode === 'evade' && b.path.length) return
    if (g.time < b.refuge || g.walk.grace > 0) {
      bearing(b, p)
      return
    }
    if (looks(p, b) < -0.18) {
      if (k.mode !== 'shadow' || b.rethink <= 0) {
        if (!shadow(g, p)) assign(k, 'wait', [], null, p)
        b.rethink = 0.46
      }
    } else if (k.mode === 'wait' && !b.path.length) {
      bearing(b, p)
    } else if (k.mode !== 'wait' || b.rethink <= 0) {
      if (!ambushNearby(g, p)) evade(g, p)
      b.rethink = 0.85
    }
    return
  }
  if (k.mode === 'commit' || (k.mode === 'shadow' && b.memory && g.time - b.memory.time > 1)) {
    assign(k, 'wait', [], null, b.memory)
  }
  if (b.path.length) {
    const changed = k.lead && b.pursuit !== k.lead.id
    if (!changed || !['routine', 'stalk', 'wait'].includes(k.mode)) return
    assign(k, 'wait', [])
  }
  if (b.watch) bearing(b, b.watch)
  if (g.time < b.refuge || g.time < k.next) return
  if (k.mode === 'wait' && k.lead && b.post === k.lead.id && g.time < b.waitUntil) return
  followLead(g)
  k.next = g.time + 1
}

function ambushNearby(g, p) {
  const k = g.keeper,
    b = k.body
  const e = exitTo(g, k.at, p.id)
  if (!e) return false
  return ambush(g, e) && !passesPlayer(b, b.path, p)
}

function latch(g, e) {
  const k = g.keeper,
    key = edge(k.at, e.to),
    block = g.field.blocked[key]
  if (forbidden(g, e)) {
    assign(k, 'wait', [])
    return false
  }
  if (block) {
    if (block.until === undefined) {
      block.until = g.walk.clock + (block.kind === 'wedge' ? 18 : 12)
      sound(
        g,
        block.from,
        block.kind === 'wedge' ? 'Something scrapes beneath the door.' : 'A wheel squeaks.',
        3,
      )
    }
    if (g.walk.clock < block.until) return false
    if (block.kind === 'cart') invalidate(room(g, block.from))
    delete g.field.blocked[key]
    g.walk.revision++
  }
  if (e.d && e.d.state !== 'open') {
    e.d.state = 'open'
    g.walk.revision++
    sound(g, k.at, 'A latch clicks.', 2)
  }
  return true
}

// Spend the entire movement budget, including short turns. The room changes
// at the threshold, not when the last waypoint in the next room is reached.
function follow(g, dt) {
  const k = g.keeper,
    b = k.body
  const catchingUp = k.mode === 'shadow' && b.memory && distance(b, b.memory) > 4
  let budget = dt * (catchingUp ? 3.35 : pace[k.mode] || 2)
  while (b.path.length && budget > 0) {
    const node = b.path[0],
      d = length(b, node)
    if (k.to && !b.shaft) {
      const e = exitTo(g, k.at, k.to)
      if (distance(b, e) < 1.28 && !latch(g, e)) return
    }
    if (d > 0.00001) {
      const step = Math.min(budget, d)
      bearing(b, node)
      for (const axis of ['x', 'y', 'z']) b[axis] += ((node[axis] - b[axis]) * step) / d
      b.stride += step * 3.9
      budget -= step
      if (step < d) break
    }
    b.path.shift()
    if (node.shaft) {
      const up = b.y < room(g, k.to).layout.y
      b.shaft = { bottom: up ? k.at : k.to, top: up ? k.to : k.at }
    }
    if (node.arrive || (!b.path.length && k.to)) {
      const crossed = exitTo(g, k.at, k.to)
      if (crossed?.d?.staff) {
        crossed.d.state = 'closed'
        g.walk.revision++
      }
      k.last = k.at
      k.at = k.to
      k.to = null
      b.shaft = null
      b.post = null
    }
    if (!b.path.length) {
      if (b.watch) bearing(b, b.watch)
      if (k.mode === 'evade') {
        k.mode = 'wait'
        b.refuge = g.time + 3
      }
      b.thinking = 0
    }
  }
}

// A save from the camera-path implementation can contain a diagonal through
// a storey. Rebase just that actor once, preserving a valid ground position.
export function restoreKeeper(g) {
  const k = g.keeper,
    b = k.body
  if (b.navigation === 1) return
  const { floor, upper } = levels(g, k.at)
  const supported = (s) => s && Math.abs(b.y - s.y) < 0.01 && validPoint(s, b)
  if (!supported(floor) && !supported(upper)) Object.assign(b, spawn(g, k.at))
  k.to = null
  k.next = g.time
  k.mode = 'routine'
  Object.assign(b, { navigation: 1, path: [], thinking: 0 })
}

function strike(g) {
  const k = g.keeper,
    p = g.walk,
    b = k.body
  if (g.sections) g.sections[g.depth].hits++
  g.injury++
  g.encounters++
  p.grace = 4.5
  p.effect = 'hit'
  b.contact = true
  if (g.injury >= 3) {
    g.outcome = 'dead'
    return 'His hand closes around your throat. The hotel falls silent.'
  }
  if (!b.shaft) evade(g, observePlayer(g))
  b.refuge = g.time + 5
  return 'He grabs you. Run!  ·  ' + g.injury + ' / 3 wounds'
}

// A prepared ambush beats the normal retreat reflex. Test each movement
// sample, since a sprint can cross most of the opening between decisions.
// Step only to our own jamb. Contact still requires clear sight and reach.
function guardDoor(g, dx, dz) {
  const k = g.keeper,
    b = k.body,
    p = g.walk
  if (k.mode !== 'wait' || b.contact || p.grace > 0 || p.stair || Math.abs(b.y - p.y) > 0.35) return
  for (const e of shape(g, k.at).exits) {
    if (e.stair || e.d?.staff) continue
    if (g.at !== k.at && ((e.d && e.d.state !== 'open') || blocked(g, k.at, e))) continue
    if (g.at !== k.at && g.at !== e.to) continue
    if (distance(b, e) > e.half + 1.2) continue
    const depth = (p.x - e.x) * e.nx + (p.z - e.z) * e.nz
    const side = (p.z - e.z) * e.nx - (p.x - e.x) * e.nz
    if (Math.abs(depth) > 2.5 || Math.abs(side) > e.half + 0.25 || !sees(g)) continue
    const entering = (dx * e.nx + dz * e.nz) * depth < 0
    if (Math.abs(depth) > 0.8) {
      // Hold while they approach. A player who stops short can flush him out.
      if (entering) b.thinking = 0.14
      return
    }
    if (!entering && Math.abs(depth) > 0.4) continue
    const path = inside(g, k.at, b, offset(e, 0.29, Math.max(-e.half, Math.min(e.half, side))))
    if (!path || pathLength(b, path) > 2.2) continue
    assign(k, 'commit', path, null, p)
    b.thinking = 0.45
    return
  }
}

export function hunt(g, dt, dx = 0, dz = 0) {
  if (g.keeper.transit > 0) {
    g.keeper.transit = Math.max(0, g.keeper.transit - dt * 3.25)
    return
  }
  restoreKeeper(g)
  const k = g.keeper,
    b = k.body,
    p = g.walk
  const d = length(b, p)
  if (d > 2.25) b.contact = false
  const approaching = dx * (b.x - p.x) + dz * (b.z - p.z) > 0.0001
  const close = () =>
    !b.contact &&
    p.grace <= 0 &&
    Math.abs(b.y - p.y) < 0.85 &&
    distance(p, b) < (approaching && k.mode === 'wait' ? 1.02 : 0.94) &&
    sees(g)
  if (
    d < 1.28 &&
    k.mode !== 'evade' &&
    (approaching || !b.path.length || k.mode === 'commit') &&
    close()
  )
    return strike(g)
  if (d < 3.5) guardDoor(g, dx, dz)
  b.rethink = (b.rethink || 0) - dt
  if ((b.thinking -= dt) <= 0) {
    b.thinking = d < 25 ? 0.13 : 0.36
    decide(g)
  }
  follow(g, dt)
  if (k.mode === 'commit' && close()) return strike(g)
}
