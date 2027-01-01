import test from 'node:test'
import assert from 'node:assert/strict'
import { checkIn, arrive } from '../src/sections.js?v=14'
import { footHeight } from '../src/crossings.js?v=14'
import { exitTo, offset, across, shape, inside } from '../src/navigation.js?v=14'
import { advance, move, waypoint } from '../src/walk.js?v=14'
import { route, door } from '../src/world.js?v=14'
import { line } from '../src/perception.js?v=14'

function* examples() {
  const g = checkIn(38)
  const seen = new Set()
  for (let n = 2; n < 70; n++) {
    const s = g.sections[n]
    g.at = s.entry
    arrive(g)
    if (!s.out) continue
    const r = g.rooms[s.out]
    if (seen.has(r.name)) continue
    seen.add(r.name)
    const a = structuredClone(g)
    a.keeper.transit = 100
    const q = a.sections[n].task
    Object.assign(q, { done: true, index: q.steps.length, read: true })
    door(a, s.exit, s.out).state = 'open'
    a.at = s.exit
    const e = exitTo(a, s.exit, s.out)
    Object.assign(a.walk, offset(e, 0.5))
    move(a, 0, -1.15)
    assert.equal(a.at, s.out)
    yield a
  }
  assert.equal(seen.size, 6)
}
test('each shuffled set uses both turns, stairs and the lift without a repeated crossing', () => {
  const g = checkIn(14),
    bag = new Set()
  let last,
    count = 0
  for (let n = 2; n <= 75; n++) {
    const s = g.sections[n]
    g.at = s.entry
    arrive(g)
    if (!s.out) continue
    const { kind } = g.rooms[s.out].cross
    assert.notEqual(last, kind)
    assert.ok(!bag.has(kind))
    bag.add(kind)
    if (bag.size === 4) {
      count++
      bag.clear()
    }
    last = kind
    assert.ok(Object.keys(g.rooms).length <= 28)
    const next = g.sections[n + 1]
    assert.equal(door(g, s.staff, s.staffEnd).staff, true)
    assert.equal(door(g, s.staffEnd, next.first).staff, true)
    for (const id of [s.staffEnd, s.out]) {
      const [a, b] = shape(g, id).exits
      assert.ok(across(g, id, offset(a, 0.52), b))
      assert.ok(across(g, id, offset(b, 0.52), a))
    }
  }
  assert.ok(count > 10)
})
test('arcade signs lead around solid cover and through the next doorway', () => {
  for (const g of examples()) {
    const r = g.rooms[g.at],
      s = g.sections[g.depth]
    if (!r.cross.sign) continue
    const p = g.walk,
      end = exitTo(g, r.id, g.sections[s.n + 1].entry)
    assert.ok(!line(g, r.id, p, r.id, offset(end, 0.55)))
    move(g, 0, -4)
    assert.equal(g.at, s.out)
    assert.ok(p.z > r.layout.z)
    for (let i = 0; i < 300 && g.at === s.out; i++) {
      const t = waypoint(g),
        dx = t.x - p.x,
        dz = t.z - p.z
      const k = 0.08 / Math.hypot(dx, dz)
      move(g, dx * k, dz * k)
    }
    assert.equal(g.depth, s.n + 1, r.name)
  }
})
test('stair elevation is continuous in both directions for the player and patrol paths', () => {
  for (const g of examples()) {
    const r = g.rooms[g.at]
    if (r.cross.kind !== 'stairs') continue
    const p = g.walk,
      start = p.y
    for (let i = 0; i < 90; i++) {
      const last = p.y
      move(g, 0, -0.096)
      assert.ok(Math.abs(p.y - last) < 0.05)
      assert.ok(Math.abs(p.y - footHeight(r, p.z)) < 1e-6)
    }
    assert.equal(p.y, start + r.cross.delta)
    const back = exitTo(g, r.id, g.sections[g.depth].exit)
    const path = inside(g, r.id, p, offset(back, 0.41))
    assert.equal(path.length, 3)
    for (const t of path) assert.equal(t.y, footHeight(r, t.z))
    move(g, 0, 9.96)
    assert.equal(p.y, start)
  }
})
test('elevators seal in transit, resume mid-ride, and work on a return trip without scoring twice', () => {
  for (let g of examples()) {
    const r = g.rooms[g.at],
      s = g.sections[g.depth]
    if (r.cross.kind !== 'elevator') continue
    const next = g.sections[g.depth + 1]
    assert.notEqual(route(g, s.exit, next.entry).first, r.id)
    move(g, 0, -4)
    assert.ok(g.walk.car)
    for (let i = 0; i < 32; i++) advance(g, { forward: 1 }, 0.04)
    g = JSON.parse(JSON.stringify(g))
    const p = g.walk
    assert.ok(Math.abs(p.y - r.layout.y) > 1 && Math.abs(p.y - r.layout.y) < 3.3)
    const z = p.z
    move(g, 0, -5)
    assert.equal(p.z, z)
    assert.equal(line(g, r.id, p, next.entry, offset(exitTo(g, next.entry, r.id), 0.55)), false)
    for (let i = 0; i < 34; i++) advance(g, {}, 0.04)
    assert.equal(p.y, r.layout.y + r.cross.delta)
    move(g, 0, -3)
    assert.equal(g.at, next.entry)
    const score = g.score
    move(g, 0, 4)
    assert.ok(p.car)
    for (let i = 0; i < 65; i++) advance(g, {}, 0.04)
    move(g, 0, 3)
    assert.equal(g.at, s.exit)
    assert.equal(p.y, r.layout.y)
    assert.equal(g.score, score)
  }
})
