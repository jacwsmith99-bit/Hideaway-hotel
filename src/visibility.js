import { door } from './world.js?v=8'
import { threshold, normal, heightAt, stairRun } from './plan.js?v=8'

// Five doorways of look-ahead. Staircases are separate volumes: seeing
// a stair door down a corridor mustn't load every wing on all seven levels.
export function neighborhood(g, starts, depthLimit = 5) {
  const budget = new Map()
  const pending = []
  function add(id, depth) {
    if ((budget.get(id) ?? -1) >= depth) return
    budget.set(id, depth)
    pending.push(id)
  }
  for (const id of starts) add(id, depthLimit)
  const swing = g.walk?.swing
  const openings = new Map()
  for (const id of pending) {
    const r = g.rooms[id]
    const depth = budget.get(id)
    const links = []
    openings.set(id, links)
    for (const to of r.links) {
      const other = g.rooms[to]
      const d = door(g, id, to)
      if (d && d.state !== 'open' && !(swing?.from === id && swing.id === to) && !starts.has(to))
        continue
      const stair = other.floor !== r.floor
      if (depth > 0 && !stair) add(to, depth - 1)
      if (stair && starts.has(id)) add(to, Math.min(depthLimit, 3))
      const [x, y, z] = threshold(r, to),
        [nx, nz] = normal(r, to)
      links.push({
        to,
        x,
        y,
        z,
        nx,
        nz,
        stair,
        half: d ? 0.65 : !stair && r.layout.height && other.layout.height ? 1.53 : 0.86,
      })
    }
  }
  return { rooms: new Set(budget.keys()), openings }
}

// Intersect the angular spans of successive doors. The margin includes
// jambs and allows looking sideways while straddling the threshold.
export function sightlines(g, area, starts, eye, inView) {
  const seen = new Set()
  const path = new Set()
  const outside = (id) => g.rooms[id].type === 'outside'
  function visit(id, low, high) {
    seen.add(id)
    path.add(id)
    for (const e of area.openings.get(id)) {
      if (!area.rooms.has(e.to) || path.has(e.to) || e.stair) continue
      if (outside(id) && outside(e.to)) {
        // The hedge between outdoor tiles is only waist high.
        visit(e.to, low, high)
        continue
      }
      const x = e.x - eye.x,
        z = e.z - eye.z
      const forward = x * e.nx + z * e.nz
      if (forward < -0.32 || !inView(e)) continue
      if (Math.hypot(x, z) < e.half + 0.35) {
        visit(e.to, low, high)
        continue
      }
      const bearing = Math.atan2(x, z)
      const centre = (low + high) / 2
      const offset = centre + Math.atan2(Math.sin(bearing - centre), Math.cos(bearing - centre))
      const radius = Math.asin(Math.min(1, (e.half + 0.28) / Math.hypot(x, z)))
      const a = Math.max(low, offset - radius),
        b = Math.min(high, offset + radius)
      if (b >= a) visit(e.to, a, b)
    }
    path.delete(id)
  }
  for (const id of starts) visit(id, -2 * Math.PI, 2 * Math.PI)
  return seen
}

// Closed stair shaft. Each storey exposes just the two door cutouts at
// landing height. The longer reception flight also needs a roof and base
// where it projects beyond the normal footprint.
export function shaft(f, slab) {
  const rise = heightAt(f + 1) - heightAt(f)
  const depth = stairRun(f) + 2.02
  const wall = 0x70634b,
    trim = 0x473522
  const top = f === 5 ? rise + 3.4 : rise
  for (const side of [-1, 1]) {
    slab(side * 1.93, top / 2, -depth / 2, 0.14, top, depth, wall)
    slab(side * 1.83, top / 2, -0.08, 0.26, top, 0.14, wall)
  }
  slab(0, top / 2, -depth, 4, top, 0.14, wall)
  slab(0, top / 2, -0.08, 0.28, top, 0.14, trim)
  slab(0, (rise + 2.4) / 2, -0.08, 3.8, rise - 2.4, 0.14, wall)
  if (f === 0) {
    slab(0.92, 1.2, -0.08, 1.56, 2.4, 0.14, wall)
    slab(0, -0.06, -depth / 2, 4, 0.14, depth, trim)
  }
  if (f === 1) {
    const extension = stairRun(1) - stairRun(0)
    for (const y of [0, rise]) slab(0, y, -depth + extension / 2, 4, 0.14, extension + 0.14, wall)
  }
  if (f === 5) {
    slab(-0.92, rise + 1.2, -0.08, 1.56, 2.4, 0.14, wall)
    slab(0, rise + 2.9, -0.08, 3.8, 1, 0.14, wall)
    slab(0, top, -depth / 2, 4, 0.14, depth, wall)
  }
}
