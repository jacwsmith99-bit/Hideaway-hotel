import { footHeight, flightRun } from './crossings.js?v=14'
import { fittings } from './fittings.js?v=14'
import { room, door } from './world.js?v=14'
import { worldPoint, normal, threshold, stairX, stairRun } from './plan.js?v=14'
import { obstacles, clear } from './travel.js?v=14'

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const point = ([x, y, z]) => ({ x, y, z })
export const local = (r, x, z) => point(worldPoint(r, x, 0, z))
const cache = new WeakMap()
export const invalidate = (r) => cache.delete(r)
export function shape(g, id) {
  const r = room(g, id)
  if (cache.has(r)) return cache.get(r)
  const L = r.layout
  const exits = r.links.map((to) => {
    const d = door(g, id, to),
      [nx, nz] = normal(r, to)
    const stair = r.floor !== room(g, to).floor
    return {
      ...point(threshold(r, to)),
      to,
      nx,
      nz,
      stair,
      d,
      half: d ? 0.39 : !stair && L.height && room(g, to).layout.height ? 1.23 : 0.55,
    }
  })
  // A moved trolley leaves no invisible collision box or search prompt.
  const moved = Object.values(g.field.blocked).some((b) => b.kind === 'cart' && b.from === id)
  const furniture = moved ? r.objects.filter((o) => o.label !== 'trolley') : r.objects
  const solids = obstacles(moved ? { ...r, objects: furniture } : r)
  const add = (x, z, w, h) => {
    const pos = local(r, x, z)
    if (L.rotation % 2) [w, h] = [h, w]
    solids.push([pos.x - w, pos.z - h, pos.x + w, pos.z + h])
  }
  const freeFront =
    L.lift === undefined && !Object.values(L.portals).some(([s, x]) => s === 0 && Math.abs(x) < 3)
  if (freeFront) {
    if (['kitchen', 's04', 's00', 's15'].includes(id)) add(0, -L.length / 2 + 0.68, 2.42, 0.91)
    if (
      ['office', 'luggage', 'linen', 'workshop', 's51', 's54'].includes(id) ||
      /^p\d[15]/.test(id)
    )
      add(0, -L.length / 2 + 0.42, 2.5, 0.66)
  }
  if (
    !r.section &&
    r.type === 'utility' &&
    freeFront &&
    !L.stair &&
    !['workshop', 's04', 's00', 's15'].includes(id)
  ) {
    if (['boiler', 's12', 's02'].includes(id)) add(0, -2.9, 1.93, 1)
    else add(0, -4, 1.72, 0.53)
  }
  if (id === 's53' && freeFront) add(0, -4.2, 1.38, 0.43)
  if (id === 'basement') add(L.width / 2 - 0.1, -3, 0.35, 1)
  if (id === 'office') add(0, -L.length / 2 + 0.84, 1.58, 1)
  if (/^m\d$/.test(id)) add(L.width / 2 - 0.53, -1.9, 0.67, 0.8)
  if (r.type === 'library')
    for (const side of [0, 2])
      for (let i = -2; i <= 2; i++) {
        const x = i * L.width * 0.185
        if (
          !Object.values(L.portals).some(
            ([s, t]) => side === s && Math.abs(t - x) < L.width * 0.093 + 0.85,
          )
        )
          add(side ? -x : x, (side ? 1 : -1) * (L.length / 2 - 0.48), L.width * 0.09 + 0.1, 0.57)
      }
  if (r.screen) add(r.screen.x, r.screen.z, 1.51, 0.48)
  if (r.type === 'reception') add(1, 1, 2.87, 0.93)
  const fixtures = fittings(r)
  for (const f of fixtures) add(f.x, f.z, f.halfX + 0.24, f.halfZ + 0.24)
  const objects = furniture.map((o) => ({ ...local(r, ...o.pos), o, index: r.objects.indexOf(o) }))
  const result = { exits, objects, solids, fixtures }
  cache.set(r, result)
  return result
}

export function spawn(g, id) {
  const r = room(g, id),
    L = r.layout
  for (let radius = 0; radius < Math.max(L.D, L.W); radius += 0.4)
    for (let i = 0; i < 12; i++) {
      const x = L.x + radius * Math.cos((i * Math.PI) / 6),
        z = L.z + radius * Math.sin((i * Math.PI) / 6)
      if (
        Math.abs(x - L.x) < L.W / 2 - 0.4 &&
        Math.abs(z - L.z) < L.D / 2 - 0.4 &&
        !shape(g, id).solids.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)
      )
        return { x, y: footHeight(r, z), z }
    }
  throw Error('No floor space in ' + id)
}

// All keeper waypoints are foot positions. A surface is a walkable rectangle
// with obstacles already expanded by shoulder clearance. Cache corner links
// per surface so reacting to a glance doesn't rebuild the graph every frame.
const vector = (p) => [p.x, p.y, p.z]
export const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export const validPoint = (s, p) =>
  p.x >= s.left &&
  p.x <= s.right &&
  p.z >= s.front &&
  p.z <= s.back &&
  clear(vector(p), vector(p), s.solids)
function surface(x, y, z, w, d, solids) {
  return { left: x - w / 2, right: x + w / 2, front: z - d / 2, back: z + d / 2, y, solids }
}
export function levels(g, id) {
  const data = shape(g, id)
  if (data.levels) return data.levels
  const { x, y, z, W, D } = room(g, id).layout
  const floor = surface(x, y, z, W - 0.54, D - 0.54, data.solids)
  const levels = { floor, ramps: [] }
  if (id === 'lobby') {
    levels.upper = surface(x, y + 4.6, z, 23.1, 19.1, [[x - 8.25, z - 8.05, x + 8.25, z + 10]])
    for (const side of [-1, 1])
      levels.ramps.push({
        x: x + side * stairX,
        half: 1.18,
        foot: z - 0.5,
        head: z - 7.7,
        start: z,
        end: z - 8.5,
      })
  } else if (id === 's20') {
    levels.upper = surface(x, y + 0.85, z - 9.16, 7.8, 1.78, [
      [x - 1.75, z - 10.2, x + 1.75, z - 8.53],
    ])
    levels.ramps.push({
      x,
      half: 1.72,
      foot: z - 6.6,
      head: z - 8.2,
      start: z - 6.35,
      end: z - 8.38,
    })
  }
  return (data.levels = levels)
}
function corners(s) {
  if (s.nodes) return s.nodes
  const nodes = []
  for (const [x, z, X, Z] of s.solids) {
    for (const a of [x - 0.018, X + 0.018])
      for (const c of [z - 0.018, Z + 0.018]) {
        const p = { x: a, y: s.y, z: c }
        if (validPoint(s, p)) nodes.push(p)
      }
  }
  s.edges = nodes.map(() => [])
  for (let i = 0; i < nodes.length; i++)
    for (let j = 0; j < i; j++) {
      if (!clear(vector(nodes[i]), vector(nodes[j]), s.solids)) continue
      const cost = distance(nodes[i], nodes[j])
      s.edges[i].push([j, cost])
      s.edges[j].push([i, cost])
    }
  return (s.nodes = nodes)
}
const pos = ({ x, y, z }) => ({ x, y, z })
function flat(s, a, b) {
  if (Math.abs(a.y - s.y) > 0.001 || Math.abs(b.y - s.y) > 0.001 || !validPoint(s, b)) return null
  const start = vector(a),
    end = vector(b)
  if (clear(start, end, s.solids)) return [pos(b)]
  const nodes = corners(s),
    cost = nodes.map((n) => (clear(start, vector(n), s.solids) ? distance(a, n) : Infinity))
  const prev = nodes.map(() => -1),
    done = new Set()
  while (true) {
    let i = -1,
      best = Infinity
    for (let j = 0; j < nodes.length; j++) {
      if (done.has(j) || cost[j] >= best) continue
      const score = cost[j] + distance(nodes[j], b)
      if (score < best) {
        i = j
        best = score
      }
    }
    // No straight-line fallback through a wall when a route is impossible.
    if (i < 0) return null
    if (clear(vector(nodes[i]), end, s.solids)) {
      const path = [pos(b)]
      for (; i >= 0; i = prev[i]) path.unshift(pos(nodes[i]))
      return path
    }
    done.add(i)
    for (const [j, w] of s.edges[i])
      if (cost[i] + w < cost[j]) {
        cost[j] = cost[i] + w
        prev[j] = i
      }
  }
}
export function pathLength(a, path) {
  let total = 0
  for (const n of path) {
    total += length(a, n)
    a = n
  }
  return total
}
// Connect the gallery and stage only via their real stairs. A new decision
// halfway up a flight can continue up or reverse down that same flight.
function onRamp(l, r, p) {
  if (Math.abs(p.x - r.x) > r.half || p.z > r.start || p.z < r.end) return false
  const t = Math.max(0, Math.min(1, (r.foot - p.z) / (r.foot - r.head)))
  return Math.abs(p.y - l.floor.y - t * (l.upper.y - l.floor.y)) < 0.001
}
function ends(l, p) {
  if (!l.upper) return [{ surface: l.floor, path: [pos(p)] }]
  for (const r of l.ramps) {
    if (!onRamp(l, r, p)) continue
    const mid = { x: r.x, y: p.y, z: p.z }
    const low = { x: r.x, y: l.floor.y, z: r.start },
      high = { x: r.x, y: l.upper.y, z: r.end }
    return [
      {
        surface: l.floor,
        path: [
          pos(p),
          mid,
          ...(p.z < r.head ? [{ ...high, z: r.head }] : []),
          ...(p.z < r.foot ? [{ ...low, z: r.foot }] : []),
          low,
        ],
      },
      {
        surface: l.upper,
        path: [
          pos(p),
          mid,
          ...(p.z > r.foot ? [{ ...low, z: r.foot }] : []),
          ...(p.z > r.head ? [{ ...high, z: r.head }] : []),
          high,
        ],
      },
    ]
  }
  return [{ surface: p.y > l.floor.y + 0.1 ? l.upper : l.floor, path: [pos(p)] }]
}
export function inside(g, id, a, b) {
  const l = levels(g, id)
  const r = room(g, id)
  // Break a path at the two landings, so even a fast pursuer stays on
  // the treads. A passenger car has no internal obstacles.
  if (r.cross?.delta) {
    if (!validPoint(l.floor, b)) return null
    const path = [],
      L = r.layout,
      run = flightRun(L)
    for (const sign of a.z > b.z ? [1, -1] : [-1, 1]) {
      const z = L.z + (sign * run) / 2,
        t = (z - a.z) / (b.z - a.z)
      if (t > 0 && t < 1) path.push({ x: a.x + t * (b.x - a.x), z, y: footHeight(r, z) })
    }
    path.push({ ...pos(b), y: footHeight(r, b.z) })
    return path
  }
  if (!l.upper) return flat(l.floor, a, b)
  for (const r of l.ramps) {
    if (
      onRamp(l, r, a) &&
      onRamp(l, r, b) &&
      Math.min(a.z, b.z) >= r.head &&
      Math.max(a.z, b.z) <= r.foot
    )
      return [pos(b)]
  }
  let best = null,
    cost = Infinity
  const offer = (path) => {
    const d = pathLength(a, path)
    if (d < cost) {
      best = path
      cost = d
    }
  }
  for (const from of ends(l, a))
    for (const to of ends(l, b)) {
      const u = from.path.at(-1),
        v = to.path.at(-1)
      const link = (path) =>
        offer([...from.path.slice(1), ...path, ...to.path.slice(0, -1).reverse()])
      if (from.surface === to.surface) {
        const path = flat(from.surface, u, v)
        if (path) link(path)
        continue
      }
      for (const r of l.ramps) {
        const ramp = [
          { x: r.x, y: l.floor.y, z: r.start },
          { x: r.x, y: l.floor.y, z: r.foot },
          { x: r.x, y: l.upper.y, z: r.head },
          { x: r.x, y: l.upper.y, z: r.end },
        ]
        if (from.surface === l.upper) ramp.reverse()
        const before = flat(from.surface, u, ramp[0]),
          after = flat(to.surface, ramp.at(-1), v)
        if (before && after) link([...before, ...ramp.slice(1), ...after])
      }
    }
  return best
}
export function offset(e, back, side = 0) {
  return { x: e.x - back * e.nx - side * e.nz, y: e.y, z: e.z - back * e.nz + side * e.nx }
}
export const exitTo = (g, id, to) => shape(g, id).exits.find((e) => e.to === to)
export function across(g, id, a, e) {
  const opposite = exitTo(g, e.to, id)
  const path = inside(g, id, a, offset(e, 0.38))
  if (!path) return null
  if (e.stair) {
    const run = stairRun(Math.min(room(g, id).floor, room(g, e.to).floor))
    const y = (e.y + opposite.y) / 2,
      z = e.z - run
    path.push(
      { ...pos(e), shaft: true },
      { x: e.x, y, z },
      { x: e.x, y, z: z - 0.95 },
      { x: opposite.x, y, z: z - 0.95 },
      { x: opposite.x, y, z },
    )
  }
  const landing = offset(opposite, 0.48)
  if (!validPoint(levels(g, e.to).floor, landing)) return null
  path.push({ ...pos(opposite), arrive: e.to }, landing)
  return path
}
