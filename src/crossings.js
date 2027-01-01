// The near landing is always the south end. Keep a shuffled itinerary
// independent of the layout, loot and puzzle streams.
export function itinerary(s, prev, random) {
  const bag = prev?.remaining?.length ? [...prev.remaining] : ['west', 'east', 'stairs', 'elevator']
  const previous = prev?.lastRoute
  const kind = random(bag.length > 1 ? bag.filter((x) => x !== previous) : bag)
  s.remaining = bag.filter((x) => x !== kind)
  s.lastRoute = kind
  const sign = kind === 'east' ? 1 : kind === 'west' ? -1 : 0
  const delta = sign ? 0 : random([-1, 1]) * 3.4
  const name = sign
    ? sign > 0
      ? 'East arcade'
      : 'West arcade'
    : (kind === 'stairs' ? 'Stairs ' : 'Elevator ') + (delta > 0 ? 'up' : 'down')
  return { kind, sign, delta, name }
}
export const flightRun = (L) => L.D - 3.2
export function footHeight(r, z) {
  const L = r.layout
  if (!r.cross?.delta) return L.y
  return L.y + r.cross.delta * Math.max(0, Math.min(1, 0.5 + (L.z - z) / flightRun(L)))
}
export function partition(r) {
  const s = r.cross?.sign
  if (!s) return
  const w = r.layout.W - 2.24
  return {
    x: -s * 1.12,
    z: 0,
    halfX: w / 2,
    halfZ: 0.59,
    height: 3.15,
    kind: 'partition',
    width: w,
    depth: 1.18,
    yaw: 0,
  }
}
export const carTime = 2.45
export function carMotion(elapsed) {
  const u = Math.min(1, Math.max(0, (elapsed - 0.45) / (carTime - 0.9)))
  return {
    progress: u * u * (3 - 2 * u),
    shut: Math.min(1, elapsed / 0.42, (carTime - elapsed) / 0.42),
  }
}
