import { flightRun } from './crossings.js?v=14'
import { shape, distance, exitTo } from './navigation.js?v=14'
import { room, edge } from './world.js?v=14'
import { stairX, stairRun } from './plan.js?v=14'

// Trace eye-height rays through the actual door openings. Clearance boxes for
// movement include shoulder room, and a low desk is not full-height cover.
function occluders(g, id) {
  const s = shape(g, id)
  if (s.cover) return s.cover
  const r = room(g, id),
    L = r.layout,
    cover = []
  const add = (x, z, w, d, h, base = 0) =>
    cover.push([L.x + x - w, L.y + base, L.z + z - d, L.x + x + w, L.y + h, L.z + z + d])
  for (const f of s.fixtures) add(f.x, f.z, f.halfX, f.halfZ, f.height)
  if (r.cross?.delta && r.cross.kind === 'stairs') {
    // Treads hide a crouching player below the upper landing.
    for (let i = 0; i < 20; i++) {
      const step = r.cross.delta / 20,
        depth = flightRun(L) / 20
      add(
        0,
        (9.5 - i) * depth,
        L.W / 2,
        depth / 2,
        Math.max(i * step, (i + 1) * step),
        Math.min(0, r.cross.delta) - 0.14,
      )
    }
  }
  if (r.screen) add(r.screen.x, r.screen.z, 1.27, 0.12, 2.25)
  if (r.type === 'reception') add(1, 1, 2.57, 0.59, 1.06)
  if (id === 'lobby') {
    add(0, -8.85, 12, 1.15, 4.6, 4.22)
    add(0, 6.25, 2.57, 0.59, 1.06)
    for (const sign of [-1, 1]) {
      add(sign * 9.95, 1.15, 2.05, 8.85, 4.6, 4.22)
      for (const z of [-6, 0, 6]) add(sign * 7.7, z, 0.34, 0.34, 8.85)
      for (let i = 0; i < 24; i++)
        add(sign * stairX, -0.65 - i * 0.3, 1.5, 0.151, ((i + 1) * 4.6) / 24)
    }
  } else if (id === 's20') {
    add(0, -9.6, 7, 1.5, 0.85)
    add(0, -9.25, 1.45, 0.5, 2.35, 0.85)
    for (const x of [-11, 11]) for (const z of [-6, 0, 6]) add(x, z, 0.4, 0.4, 8)
  }
  for (const t of s.objects) {
    if (!/wardrobe|cabinet|locker|pantry|cupboard|bookcase/.test(t.o.label)) continue
    const sideways = Math.abs(Math.sin(t.o.pos[2] + (L.rotation * Math.PI) / 2)) > 0.5
    add(
      t.x - L.x,
      t.z - L.z,
      sideways ? 0.39 : 0.74,
      sideways ? 0.74 : 0.39,
      /wardrobe|locker|pantry/.test(t.o.label) ? 2.29 : 1.58,
    )
  }
  if (id === 'office') add(0, -L.length / 2 + 0.88, 1.16, 0.52, 2.13)
  if (/^m\d$/.test(id)) add(L.width / 2 - 0.53, -1.9, 0.4, 0.6, 2)
  if (r.type === 'library')
    for (const [x, z, X, Z] of s.solids)
      if (Z - z < 1.3) cover.push([x + 0.14, L.y, z + 0.14, X - 0.14, L.y + 3, Z - 0.14])
  return (s.cover = cover)
}
function intersects(box, origin, delta) {
  let low = 0,
    high = 1
  for (let i = 0; i < 3; i++) {
    const d = delta[i],
      start = origin[i]
    if (Math.abs(d) < 1e-7) {
      if (start < box[i] || start > box[i + 3]) return false
    } else {
      const a = (box[i] - start) / d,
        b = (box[i + 3] - start) / d
      low = Math.max(low, Math.min(a, b))
      high = Math.min(high, Math.max(a, b))
      if (high <= low) return false
    }
  }
  return true
}
export function line(g, from, a, to, b, eye = 1.67, target = 1.35) {
  if (room(g, from).floor !== room(g, to).floor) return false
  const origin = [a.x, a.y + eye, a.z],
    delta = [b.x - a.x, b.y + target - origin[1], b.z - a.z]
  let t0 = -0.0001
  for (let depth = 0; depth <= 5; depth++) {
    const r = room(g, from)
    if (r.cross?.kind === 'elevator' && (g.at !== from || g.walk.car)) return false
    if (occluders(g, from).some((box) => intersects(box, origin, delta))) return false
    if (from === to) return true
    let hit
    for (const e of shape(g, from).exits) {
      if (e.stair || (e.d && e.d.state !== 'open') || g.field.blocked[edge(from, e.to)]) continue
      const along = delta[0] * e.nx + delta[2] * e.nz
      if (along <= 0) continue
      const t = ((e.x - a.x) * e.nx + (e.z - a.z) * e.nz) / along
      if (t <= t0 || t > 1.0001) continue
      const across = (a.x + delta[0] * t - e.x) * e.nz - (a.z + delta[2] * t - e.z) * e.nx
      const height = origin[1] + delta[1] * t - e.y
      if (Math.abs(across) > e.half + 0.14 || height > 2.32 || height < 0) continue
      hit = e.to
      t0 = t
      break
    }
    if (!hit) return false
    from = hit
  }
  return false
}
export const facing = (a, b) => Math.atan2(a.x - b.x, a.z - b.z)
export const looks = (a, b) => Math.cos(facing(a, b) - a.yaw)

// Use the same horizontal and vertical field as the first-person camera.
// Test both the face and the coat so the edge of the picture counts.
export function visibleFrom(g, observer, id, b) {
  const p = observer,
    dx = b.x - p.x,
    dz = b.z - p.z
  const rot = Math.cos(p.yaw),
    sin = Math.sin(p.yaw)
  const ahead = -sin * dx - rot * dz,
    side = Math.abs(rot * dx - sin * dz)
  const aspect = p.aspect || 16 / 9
  const v = Math.tan((cameraFov(aspect) * Math.PI) / 360)
  const tilt = Math.sin(p.pitch),
    flat = Math.cos(p.pitch)
  for (const h of [1.76, 1.04]) {
    const dy = b.y + h - p.y - p.eye
    const depth = ahead * flat + dy * tilt
    if (
      depth <= 0 ||
      side > depth * v * aspect + 0.28 ||
      Math.abs(dy * flat - ahead * tilt) > depth * v + 0.24
    )
      continue
    if (line(g, p.id, p, id, b, p.eye, h)) return true
  }
  return false
}
export const cameraFov = (aspect) => Math.min(93, Math.max(66, 80 / Math.sqrt(aspect)))
export function observePlayer(g) {
  const p = g.walk
  return {
    id: g.at,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    pitch: p.pitch,
    eye: p.eye,
    aspect: p.aspect,
  }
}

// On the enclosed switchbacks the two parallel runs share a landing, not
// a floor. Never sense a player through the underside of another flight.
function onSteps(g) {
  const k = g.keeper,
    b = k.body,
    p = g.walk
  const flight = b.shaft || p.stair
  if (!flight) return false
  if (Math.abs(p.y - b.y) > 1.35 || distance(b, p) > 2.6) return false
  const base = room(g, flight.bottom)
  const centre = base.layout.stair
  if ((p.x - centre) * (b.x - centre) < 0 && Math.max(p.z, b.z) > -8 - stairRun(base.floor))
    return false
  if (b.shaft && p.stair) return b.shaft.bottom === p.stair.bottom && b.shaft.top === p.stair.top
  const id = b.shaft ? g.at : k.at,
    other = flight.bottom === id ? flight.top : flight.bottom
  if (id !== flight.bottom && id !== flight.top) return false
  const e = exitTo(g, id, other)
  return Math.abs(p.x - e.x) < 0.72 && Math.abs(b.x - e.x) < 0.72
}
export function sees(g, alerted = false) {
  const k = g.keeper,
    b = k.body,
    p = g.walk
  if (g.hiding || p.lift || room(g).safe || k.transit > 0) return false
  if (b.shaft || p.stair) return onSteps(g)
  const d = distance(b, p)
  if (d > (g.light ? 23 : !room(g).lit ? 2.4 : p.crouch ? 7 : 17)) return false
  if (!alerted && d > 2.6 && looks(b, p) < 0.1) return false
  return line(g, k.at, b, g.at, p, 1.7, p.eye)
}
