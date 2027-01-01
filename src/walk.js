import { footHeight, carMotion, carTime } from './crossings.js?v=14'
// Continuous simulation. Positions are in building metres at foot level.
// All persistent state is JSON. Derived geometry lives outside the save.
import { nextLock, release, trySeal } from './entrance.js?v=14'
import { start, discover } from './game.js?v=14'
import { room, name, door, route, list, edge } from './world.js?v=14'
import { stairX, stairRun, liftX } from './plan.js?v=14'
import { local, shape, spawn, distance, invalidate } from './navigation.js?v=14'
import { arrive } from './sections.js?v=14'
import { guidance, handle } from './puzzles.js?v=14'
import { sees as observed } from './perception.js?v=14'
import { hunt } from './stalker.js?v=14'
export { sees } from './stalker.js?v=14'
export { shape } from './navigation.js?v=14'
import { goal, observe, fixtures, interact } from './guide.js?v=14'
import { noise, tick, audible } from './keeper.js?v=14'

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export function begin(seed) {
  const g = start(seed)
  g.walk = {
    ...local(room(g), 0, 8.56),
    yaw: 0,
    pitch: -0.028,
    crouch: false,
    stamina: 1,
    step: 0,
    bob: 0,
    second: 0,
    revision: 0,
    grace: 0,
    notice: '',
    noticeTime: 0,
    clock: 0,
    eye: 1.58,
    heading: true,
  }
  g.keeper.next = 0
  g.keeper.body = {
    navigation: 1,
    ...spawn(g, g.keeper.at),
    yaw: 0,
    stride: 0,
    path: [],
    thinking: 0,
  }
  return g
}
export function tell(g, text, seconds = 4) {
  g.walk.notice = text
  g.walk.noticeTime = seconds
}
function change(g) {
  g.walk.revision++
}
function enter(g, to) {
  g.previous = g.at
  g.at = to
  change(g)
  const r = room(g)
  if (g.sections) {
    if (r.cross?.kind === 'elevator') {
      g.walk.carSide = g.walk.z > r.layout.z ? 1 : -1
      tell(g, 'Step to the centre to ride.', 2)
    } else delete g.walk.carSide
    arrive(g)
    if (r.safe) tell(g, 'Sanctuary · He cannot enter.')
    else if (r.section !== room(g, g.previous).section)
      tell(
        g,
        r.section < g.depth
          ? 'Backtracking'
          : 'Section ' + r.section + ' · ' + g.sections[r.section].theme,
        2,
      )
    return
  }
  const diff = []
  observe(g, diff)
  if (diff.length) tell(g, diff[0])
  if (!g.seen[to] && /^\d/.test(to) && r.incident != null)
    tell(
      g,
      ['A telephone rings.', 'The TV hisses.', 'A tap drips.', 'Paper slides under the door.'][
        r.incident
      ],
    )
  g.seen[to] = { doors: {} }
  if (!g.field.key && g.previous === 'lobby') {
    g.field.key = true
    tell(g, 'You pocket the master key as you leave.')
  }
}
function inTower(g, x, z) {
  const p = g.walk,
    { bottom, top } = p.stair
  const L = room(g, bottom).layout
  const u = x - L.stair,
    depth = -8 - z,
    run = stairRun(room(g, bottom).floor)
  if (depth < 0) {
    if (Math.abs(Math.abs(u) - 0.92) > 0.55) return false
    const exit = u < 0 ? bottom : top
    p.stair = null
    p.y = room(g, exit).layout.y
    if (g.at !== exit) enter(g, exit)
    return true
  }
  if (Math.abs(u) > 1.62 || depth > run + 1.71 || (depth < run + 0.21 && Math.abs(u) < 0.31))
    return false
  if (depth < 0.28 && Math.abs(Math.abs(u) - 0.92) > 0.55) return false
  const h = (room(g, top).layout.y - L.y) / 2
  p.y = L.y + h * (1 + (u < 0 ? -1 : 1) * Math.max(0, 1 - depth / run))
  return true
}
// Walkable upper surfaces remain separate from the floor underneath.
function elevated(g, x, z) {
  const p = g.walk,
    L = room(g).layout,
    u = x - L.x,
    v = z - L.z,
    h = p.y - L.y
  if (g.at === 'lobby') {
    if (h > 4.51 && (v < -8 || Math.abs(u) > 8.22)) {
      if (Math.abs(u) > 11.6 || Math.abs(v) > 9.6) return false
      p.y = L.y + 4.6
      return true
    }
    if (Math.abs(Math.abs(u) - stairX) < 1.18 && v <= 0.06) {
      const rise = clamp(((-v - 0.5) * 4.6) / 7.2, 0, 4.6)
      if (Math.abs(h - rise) > 0.14 || v < -9.65) return false
      p.y = L.y + rise
      return true
    }
    if (h > 0.14) return false
    // Keep the camera out of the railings along the sides of each flight.
    if (v < -0.16 && Math.abs(Math.abs(u) - stairX) < 1.77) return false
  } else if (g.at === 's20') {
    if (Math.abs(u) < 1.72 && v <= -6.48 && v > -8.25) {
      const rise = clamp(((-v - 6.6) * 0.85) / 1.6, 0, 0.85)
      if (Math.abs(h - rise) > 0.14) return false
      p.y = L.y + rise
      return true
    }
    if (h > 0.76) {
      if (v > -8.18 || v < -10.08 || Math.abs(u) > 3.94 || (v < -8.57 && Math.abs(u) < 1.7))
        return false
      p.y = L.y + 0.85
      return true
    }
    if (h > 0.14) return false
  }
  return null
}
function valid(g, x, z) {
  const p = g.walk,
    r = room(g),
    L = r.layout
  if (p.stair) return inTower(g, x, z)
  const high = elevated(g, x, z)
  if (high !== null) return high
  const { exits, solids } = shape(g, g.at)
  const ax = Math.abs(x - L.x) - L.W / 2,
    az = Math.abs(z - L.z) - L.D / 2
  if (ax > -0.26 || az > -0.26) {
    const pass = exits.find(
      (e) =>
        (!e.d || (e.d.state === 'open' && !e.d.staff)) &&
        !g.field.blocked[edge(g.at, e.to)] &&
        (x - e.x) * e.nx + (z - e.z) * e.nz > -0.261 &&
        Math.abs((z - e.z) * e.nx - (x - e.x) * e.nz) < e.half,
    )
    if (!pass) return false
    if (ax > 0 || az > 0) {
      if (pass.stair) {
        const up = room(g, pass.to).floor > r.floor
        p.stair = { bottom: up ? g.at : pass.to, top: up ? pass.to : g.at }
        return inTower(g, x, z)
      }
      enter(g, pass.to)
      p.y = pass.y
      return true
    }
  }
  if (solids.some(([a, b, c, d]) => x > a + 1e-6 && x < c - 1e-6 && z > b + 1e-6 && z < d - 1e-6))
    return false
  if (p.carSide) {
    if ((z - L.z) * p.carSide < -0.08) {
      p.car = { elapsed: 0, from: p.y, to: L.y + (p.carSide > 0 ? r.cross.delta : 0) }
      p.effect = 'door'
      tell(g, p.car.to > p.y ? 'Going up' : 'Going down', carTime)
      change(g)
    }
  } else p.y = footHeight(r, z)
  return true
}
function rideCar(g, dt) {
  const p = g.walk,
    c = p.car
  c.elapsed = Math.min(carTime, c.elapsed + dt)
  p.y = c.from + (c.to - c.from) * carMotion(c.elapsed).progress
  if (c.elapsed >= carTime) {
    p.carSide *= -1
    delete p.car
    p.effect = 'door'
    change(g)
  }
}
// Resolve axes separately to slide along walls. Limit travel per sample even
// when the display misses frames, so a narrow door can never be skipped.
export function move(g, dx, dz) {
  const p = g.walk
  if (g.hiding || p.car || p.lift || g.outcome) return 0
  // Ease small thumbstick alignment errors at the jamb of an open door.
  if (!p.stair && Math.abs(dx) + Math.abs(dz) > 0.002) {
    for (const e of shape(g, g.at).exits) {
      const forward = e.nx * dx + e.nz * dz,
        gap = (e.x - p.x) * e.nx + (e.z - p.z) * e.nz
      if (forward <= 0 || forward > 0.4 || gap < 0 || gap > 0.77 || (e.d && e.d.state !== 'open'))
        continue
      const offset = (e.z - p.z) * e.nx - (e.x - p.x) * e.nz
      if (Math.abs(offset) > e.half && Math.abs(offset) < e.half + 0.34) {
        const help = Math.sign(offset) * forward * 0.84
        dx -= e.nz * help
        dz += e.nx * help
      }
    }
  }
  const count = Math.ceil(Math.hypot(dx, dz) / 0.055),
    x = p.x,
    z = p.z
  for (let i = 0; i < count && !p.car; i++) {
    if (dx && valid(g, p.x + dx / count, p.z)) p.x += dx / count
    if (dz && valid(g, p.x, p.z + dz / count)) p.z += dz / count
  }
  return Math.min(Math.hypot(dx, dz), Math.hypot(p.x - x, p.z - z))
}

export function direction(g, target) {
  const p = g.walk,
    dx = target.x - p.x,
    dz = target.z - p.z
  return Math.atan2(
    -dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw),
    -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw),
  )
}
function targets(g) {
  const p = g.walk,
    r = room(g),
    L = r.layout,
    { exits, objects } = shape(g, g.at)
  const out = objects.map((t) => {
    const { o } = t
    let label = o.open
      ? o.stash.length
        ? 'Take ' + list(o.stash)
        : 'Close ' + o.label
      : 'Search ' + o.label
    if (o.role === 'brief') label = 'Read shift note'
    if (o.role === 'letter') label = 'Read letter'
    if (o.role === 'task') label = o.done ? 'Checked' : o.action
    if (g.at === 'lobby' && t.index === 0) label = 'Read register'
    if (g.at === 'lobby' && t.index === 1)
      label = g.field.key ? 'Check key rack' : 'Take master key'
    return { ...t, label, kind: 'object', reach: o.label === 'reception desk' ? 3.15 : 2.15 }
  })
  if (g.at === 'office')
    out.push({
      ...local(r, 0, -L.length / 2 + 1.4),
      kind: 'security',
      reach: 2.65,
      label: 'Cameras & office safe',
    })
  if (g.at === 'basement')
    out.push({
      ...local(r, L.width / 2 - 0.2, -3),
      kind: 'security',
      reach: 2.45,
      label: 'Security power & supplies',
    })
  if (/^m\d$/.test(g.at))
    out.push({
      ...local(r, L.width / 2 - 0.94, -1.9),
      kind: 'soda',
      reach: 2,
      label: 'Use vending machine',
    })
  for (const e of exits)
    if (g.field.blocked[edge(g.at, e.to)]) {
      out.push({ ...e, kind: 'clear', reach: 2.2, label: 'Clear passage to ' + name(g, e.to) })
    } else if (e.d) {
      const locked = e.d.state === 'locked'
      out.push({
        ...e,
        label: e.d.staff
          ? 'Staff only'
          : locked && g.sections
            ? g.sections[r.section].task.index === g.sections[r.section].task.steps.length
              ? g.sections[r.section].task.title
              : 'Inspect section lock'
            : (locked ? 'Unlock ' : e.d.state === 'open' ? 'Close ' : 'Open ') + name(g, e.to),
        kind: 'door',
        reach: 2.02,
      })
    }
  if (g.at === 'lobby')
    out.push({
      ...local(r, 0, -9.55),
      kind: 'entrance',
      reach: 3.85,
      label: nextLock(g)?.label || 'Inspect front doors',
    })
  if (L.lift !== undefined)
    out.push({ x: liftX, z: -8, kind: 'lift', reach: 2.4, label: 'Service lift' })
  if (/^\d/.test(g.at) || g.sections) {
    if (!g.sections || ['double', 'twin'].includes(r.type))
      out.push({
        ...local(r, 0, -L.length / 2 + 1.88),
        kind: 'hide',
        label: 'Hide under bed',
        reach: 2.42,
      })
    const wardrobe = objects.find((t) => t.o.label === 'wardrobe')
    if (wardrobe?.o.open && !wardrobe.o.stash.length)
      out.push({ ...wardrobe, kind: 'hide', label: 'Hide in wardrobe', reach: 2.1 })
  }
  if (g.at === 's20')
    for (const s of [-1, 1])
      out.push({ ...local(r, 5 * s, -8.27), kind: 'hide', label: 'Hide in curtain', reach: 2.38 })
  return out
}
export function focus(g) {
  const p = g.walk
  if (g.hiding) return { kind: 'leave', label: 'Come out' }
  if (p.car || p.lift || p.stair || g.outcome) return null
  let best = null,
    score = Infinity
  for (const t of targets(g)) {
    const d = distance(p, t),
      angle = Math.abs(direction(g, t))
    if (
      d > t.reach ||
      Math.abs(t.y - p.y) > 1.1 ||
      angle > Math.min(1.39, 0.32 + 0.55 / Math.max(0.2, d))
    )
      continue
    const cost = d * 0.21 + angle + (t.kind === 'hide' ? (t.o ? -0.1 : 0.29) : 0)
    if (cost < score) {
      score = cost
      best = t
    }
  }
  return best
}
export function waypoint(g) {
  if (g.sections) {
    const target = guidance(g),
      r = room(g)
    if (r.cross?.sign) {
      const { z, x, W } = r.layout,
        sign = r.cross.sign,
        p = g.walk
      // Walk around the end of the return wall before aiming for the exit.
      const side = Math.sign(target.z - z)
      if ((p.z - z) * side < 1.04) {
        const turn = x + sign * (W / 2 - 1.12)
        const near = (p.x - turn) * sign < -0.46 && (p.z - z) * side < -0.91
        return {
          x: turn,
          z: z + side * (near ? -1.48 : 1.48),
          title: near ? (turn > p.x ? 'East passage' : 'West passage') : 'Around the corner',
        }
      }
    }
    return target
  }
  const p = g.walk,
    objective = goal(g),
    r = room(g)
  if (p.stair) {
    const { bottom, top } = p.stair,
      base = room(g, bottom),
      u = p.x - base.layout.stair
    const run = stairRun(base.floor)
    const end = room(g, objective.id).floor > base.floor ? top : bottom
    const s = end === top ? 1 : -1
    const landing = -9 - run
    return {
      x: base.layout.stair + (u * s < 0 && p.z > landing + 0.73 ? -s : s) * 0.92,
      z: u * s < 0 || Math.abs(u) < 0.45 ? landing : -7.7,
      title: name(g, end),
    }
  }
  if (p.y > r.layout.y + 0.12 && g.at === 'lobby')
    return { ...local(r, p.x < r.layout.x ? -stairX : stairX, -0.3), title: 'Down to reception' }
  if (p.y > r.layout.y + 0.12 && g.at === 's20')
    return { ...local(r, 0, -6.25), title: 'Stage steps' }
  const { exits, objects } = shape(g, g.at)
  if (objective.id !== g.at) {
    const to = route(g, g.at, objective.id).first
    return { ...exits.find((e) => e.to === to), title: name(g, to) }
  }
  const target =
    objective.action === 'escape'
      ? local(r, 0, -9.55)
      : objects.find((t) => objective.action.endsWith(t.o.label)) ||
        objects[g.at === 'lobby' && objective.label === 'Master key' ? 1 : 0]
  return { ...target, title: objective.label }
}
// Contextual secondary actions share the command game's effects. The walking
// simulation owns the clock and movement, so never run a turn or move the actor here.
export function actions(g) {
  const p = g.walk,
    r = room(g),
    f = g.field
  if (g.hiding || p.lift || p.stair || g.outcome) return []
  const out = []
  const add = (cmd, label = cmd[0].toUpperCase() + cmd.slice(1), to) => out.push({ cmd, label, to })
  for (const cmd of fixtures(g)) {
    if (
      cmd.startsWith('go to ') ||
      ['escape', 'take master key', 'read register', 'push cart', 'inspect front doors'].includes(
        cmd,
      )
    )
      continue
    if (cmd === 'inspect safe') add(cmd, 'Open safe')
    else if (cmd === 'check monitors') add(cmd, 'Security cameras')
    else if (cmd === 'toggle breaker')
      add(cmd, f.outages[r.floor] ? 'Restore floor lighting' : 'Cut floor lighting')
    else if (cmd === 'set alarm' && f.alarm) continue
    else add(cmd)
  }
  if (!f.outages[r.floor]) add('room lights', r.lit ? 'Turn lights off' : 'Turn lights on')
  const has = (item) => f.kit.includes(item)
  for (const e of shape(g, g.at).exits) {
    if (e.stair || distance(p, e) > 2.35) continue
    const to = e.to,
      d = e.d,
      where = name(g, to)
    if (f.blocked[edge(g.at, to)]) {
      add('clear', 'Clear passage · ' + where, to)
      continue
    }
    if (!d || d.state === 'open') {
      if (has('pocket mirror')) add('mirror', 'Check with mirror · ' + where, to)
      if (has('glass bottle')) add('throw bottle', 'Throw bottle · ' + where, to)
      if (shape(g, g.at).objects.some((t) => t.o.label === 'trolley'))
        add('push cart', 'Block with trolley · ' + where, to)
    }
    if (d && d.state !== 'locked' && has('door wedge') && distance(p, e) > 0.44)
      add('wedge', 'Wedge door · ' + where, to)
  }
  return out
}

export function perform(g, cmd, to) {
  const r = room(g),
    p = g.walk
  if (g.hiding || p.stair || p.lift || g.outcome) return
  if (to && !actions(g).some((a) => a.cmd === cmd && a.to === to)) return
  const effect = (_, volume, apply) => ({ volume, apply })
  let result = interact(g, cmd + (to ? ' exit' : ''), effect, () => to, discover)
  if (!result && cmd === 'room lights' && !g.field.outages[r.floor]) {
    r.lit = !r.lit
    result = r.lit ? 'Lights on.' : 'Lights off.'
  }
  if (!result && cmd === 'ring bell' && g.at === 'lobby')
    result = effect(1, 7, () => 'The bell rings through the empty lobby.')
  if (!result && (cmd === 'call reception' || cmd === 'call 204') && fixtures(g).includes(cmd)) {
    const id = cmd === 'call reception' ? 'lobby' : '204'
    result = effect(4, 1, () => {
      g.bell = { id, when: g.time + 3 }
      return 'You dial ' + name(g, id) + ' and leave the receiver off the hook.'
    })
  }
  if (!result) return
  change(g)
  if (typeof result === 'string') return result
  noise(g, g.at, result.volume)
  p.effect = 'key'
  const cleared = to && g.field.blocked[edge(g.at, to)]
  const message = result.apply()
  if (cmd === 'push cart') invalidate(r)
  if (cmd === 'clear' && cleared?.kind === 'cart') invalidate(room(g, cleared.from))
  if (cmd === 'use vending machine') {
    p.stamina = 1
    p.tired = false
  }
  if (cmd === 'wedge') delete p.swing
  return message
}

export function distract(g) {
  const t = focus(g)
  if (!t) return
  if (t.o?.label === 'bedside drawer' && !g.field.alarm) {
    g.field.alarm = { id: g.at, when: g.time + 25 }
    tell(g, 'The alarm will ring in 25 seconds.')
  } else if (t.o?.label === 'reception desk') {
    noise(g, g.at, 7)
    tell(g, 'The bell rings through the empty lobby.')
  } else if (t.kind === 'door' && t.d.state === 'open' && g.field.kit.includes('glass bottle')) {
    g.field.kit.splice(g.field.kit.indexOf('glass bottle'), 1)
    noise(g, t.to, 7)
    tell(g, 'Glass shatters in ' + name(g, t.to) + '.')
  } else return
  g.walk.effect = 'key'
  change(g)
}
export function use(g) {
  const t = focus(g),
    p = g.walk,
    r = room(g)
  if (!t || p.cool > 0) return
  p.cool = 0.24
  if (g.sections) {
    if ((t.o && t.kind !== 'hide') || t.kind === 'clear' || t.d?.staff || t.d?.state === 'locked')
      return handle(g, t)
    if (t.kind === 'hide' && observed(g)) return tell(g, 'He saw you. Break sight first.')
  }
  let note
  if (t.kind === 'leave') {
    g.hiding = ''
    p.yaw = p.cover.yaw
    p.pitch = p.cover.pitch
    delete p.cover
    note = 'You slip out.'
  }
  if (t.kind === 'hide') {
    g.hiding = t.o ? 'wardrobe' : g.at === 's20' ? 'curtain' : 'bed'
    let pos
    if (t.o) {
      t.o.open = false
      const [x, z, a] = t.o.pos
      pos = local(r, x + Math.sin(a) * 0.55, z + Math.cos(a) * 0.55)
    } else if (g.hiding === 'bed') {
      pos = local(r, r.type === 'twin' ? 0.9 : 0, -r.layout.length / 2 + 2.05)
    } else pos = { x: t.x, z: t.z + 0.43 }
    p.cover = { ...pos, yaw: p.yaw, pitch: p.pitch }
    p.yaw = Math.atan2(pos.x - r.layout.x, pos.z - r.layout.z)
    p.pitch = 0
    note = 'Keep still. Listen.'
  }
  if (t.kind === 'door') {
    const open = t.d.state === 'open'
    if (open && distance(p, t) < 0.44) {
      tell(g, 'Step back from the door.')
      return
    }
    if (t.d.state === 'locked' && !g.field.key) {
      tell(g, 'Find the master key at reception.')
      return
    }
    note = t.d.state === 'locked' ? 'The master key turns.' : ''
    t.d.state = open ? 'closed' : 'open'
    p.swing = { from: g.at, id: t.to, time: p.clock }
    noise(g, g.at, open ? 1 : 2)
    p.effect = 'door'
  }
  if (t.kind === 'object') {
    const o = t.o
    // Earlier walking saves replaced the unique key with a bottle, even if
    // this workbench was already searched. Recover it once on reinspection.
    if (
      g.at === 'workshop' &&
      t.index === 0 &&
      !g.field.cabinet &&
      !g.field.kit.includes('cabinet key')
    ) {
      o.bonus = 'cabinet key'
      o.open = false
    }
    p.pull = { id: g.at, index: t.index, time: p.clock }
    if (o.open && o.stash.length) {
      const taken = o.stash.splice(0)
      g.bag.push(...taken)
      note = 'Taken — ' + list(taken) + ' · ' + g.bag.length + ' / 6'
      p.effect = 'key'
    } else if (o.open && g.at !== 'lobby') {
      o.open = false
      note = ''
    } else {
      note = discover(g, o) || 'Nothing useful in the ' + o.label + '.'
      if (g.at === 'lobby' && t.index === 0)
        note = '“Night manager — Room 204. Shift book in the bedside drawer.”'
      if (g.at === '204' && t.index === 0)
        note = 'Six missing items. You copy the staff receipts into your notebook.'
      if (o.stash.length) note = 'You find the ' + list(o.stash) + '. Take it before you leave.'
      noise(g, g.at, 1)
      p.effect = 'drawer'
    }
  }
  if (t.kind === 'lift' || t.kind === 'security') return t.kind
  if (t.kind === 'soda') return tell(g, perform(g, 'use vending machine'))
  if (t.kind === 'clear') return tell(g, perform(g, 'clear', t.to))
  if (t.kind === 'entrance') {
    const lock = nextLock(g)
    if (!lock) return 'inspect'
    if (!lock.bit) return 'seal'
    note = release(g, lock)
    noise(g, g.at, lock.volume)
    p.effect = lock.bit === 2 ? 'chain' : 'key'
  }
  change(g)
  tell(g, note || '', 5)
}
export function pressSeal(g, order) {
  if (focus(g)?.kind !== 'entrance' || nextLock(g)?.bit !== 0) return
  const result = trySeal(g, order)
  if (g.outcome === 'won') {
    const p = g.walk
    p.opening = p.clock + 0.48
    p.exitPose = {
      x: p.x,
      z: p.z,
      yaw: Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)),
      pitch: p.pitch,
      eye: p.eye,
    }
    tell(g, result)
    change(g)
  }
  return result
}
export function callLift(g, to) {
  const p = g.walk
  if (focus(g)?.kind !== 'lift' || !g.lift.stops.includes(to) || to === g.at) return
  p.lift = {
    to,
    from: g.at,
    elapsed: 0,
    duration: 3 + Math.abs(room(g, to).floor - room(g).floor) * 0.9,
    x: p.x,
    z: p.z,
    yaw: p.yaw,
    pitch: p.pitch,
  }
  change(g)
  noise(g, g.at, 5)
  p.effect = 'key'
}
function ride(g, dt) {
  const p = g.walk,
    l = p.lift
  const t = Math.min(1, (l.elapsed += dt) / l.duration)
  const ease = (x) => {
    const u = clamp(x, 0, 1)
    return u * u * (3 - 2 * u)
  }
  const progress = ease((t - 0.3) / 0.4)
  const inside = ease(t / 0.21) - ease((t - 0.79) / 0.21)
  p.x = liftX + (l.x - liftX) * (1 - inside)
  p.z = -9.2 + (l.z + 9.2) * (1 - inside)
  p.y = room(g, l.from).layout.y * (1 - progress) + room(g, l.to).layout.y * progress
  p.pitch = l.pitch * (1 - ease(t / 0.2))
  p.yaw = l.yaw * (1 - ease(t / 0.2)) + Math.PI * ease((t - 0.22) / 0.2)
  if (t === 1) {
    p.lift = null
    g.lift.floor = room(g, l.to).floor
    enter(g, l.to)
    p.effect = 'key'
    noise(g, g.at, 5)
    tell(g, name(g, g.at))
  }
}

export function advance(g, input, dt) {
  if (g.outcome) return
  const p = g.walk
  const startX = p.x,
    startZ = p.z
  p.clock += dt
  if (p.swing && p.clock - p.swing.time >= 0.44) {
    const closing = door(g, p.swing.from, p.swing.id)?.state !== 'open'
    delete p.swing
    if (closing) change(g)
  }
  p.second += dt
  p.noticeTime -= dt
  p.cool = Math.max(0, (p.cool || 0) - dt)
  p.grace = Math.max(0, p.grace - dt)
  while (p.second >= 1) {
    p.second--
    const alarm = g.field.alarm
    const msg = tick(g)
    if (alarm && !g.field.alarm) change(g)
    if (msg) {
      tell(g, msg)
      change(g)
    }
    if (g.lastSound?.time >= g.time - 1 && audible(g) && p.noticeTime <= 0) tell(g, audible(g), 3)
  }
  if (p.car) rideCar(g, dt)
  else if (p.lift) ride(g, dt)
  else if (!g.hiding) {
    const { side = 0, forward = 0, run = false } = input
    const amount = Math.hypot(side, forward)
    const fast = run && !p.crouch && !p.tired && amount > 0.1
    p.stamina = clamp(p.stamina + dt * (fast ? (p.clock < p.boost ? -0.05 : -0.125) : 0.095), 0, 1)
    if (p.stamina === 0) p.tired = true
    if (p.stamina > 0.26) p.tired = false
    p.eye += ((p.crouch ? 1 : 1.58) - p.eye) * Math.min(1, dt * 10)
    const speed = ((fast ? 5 : p.crouch ? 1.3 : 2.8) * dt) / Math.max(1, amount)
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const dist = move(g, (side * c - forward * s) * speed, (-side * s - forward * c) * speed)
    p.step += dist
    p.bob = dist > 0 ? Math.sin(p.step * 4) * 0.024 : p.bob * Math.max(0, 1 - 12 * dt)
    if (p.step > 1.55) {
      p.step -= 1.55
      if (!p.crouch) noise(g, g.at, fast ? 5 : 1.25)
      p.effect = fast ? 'run' : p.crouch ? 'quiet' : 'step'
    }
  }
  const warning = hunt(g, dt, p.x - startX, Math.abs(p.z - startZ) > 50 ? 0 : p.z - startZ)
  if (warning) {
    tell(g, warning, 4)
    change(g)
  }
}
