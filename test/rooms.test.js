import test from 'node:test'
import assert from 'node:assert/strict'
import { checkIn, arrive, refurnish } from '../src/sections.js?v=14'
import { shape, local } from '../src/navigation.js?v=14'
import { fittings, roomRole } from '../src/fittings.js?v=14'
import { line } from '../src/perception.js?v=14'

test('deterministic fixtures for every wing keep the doorways clear', () => {
  const g = checkIn(38),
    seen = new Set()
  for (let n = 1; n <= 70; n++) {
    g.at = g.sections[n].entry
    arrive(g)
    for (const id of g.sections[n].ids) {
      const r = g.rooms[id],
        s = shape(g, id),
        role = roomRole(r)
      if (r.cross) continue
      seen.add(role)
      assert.deepEqual(s.fixtures, fittings(structuredClone(r)))
      assert.ok(s.fixtures.length >= 2, role)
      for (const f of s.fixtures) {
        const p = local(r, f.x, f.z)
        assert.ok(s.solids.some(([a, b, c, d]) => a < p.x && p.x < c && b < p.z && p.z < d))
        for (const e of s.exits) {
          assert.ok(
            Math.abs(p.x - e.x) > f.halfX + 0.76 || Math.abs(p.z - e.z) > f.halfZ + 0.76,
            id + ' ' + f.kind,
          )
        }
      }
    }
  }
  for (const name of [
    'Archives',
    'Records',
    'Staff room',
    'Reading room',
    'Club office',
    'Laundry',
    'Workshop',
    'Linen room',
    'Housekeeping',
    'Potting shed',
    'Garden office',
    'Stores',
    'twin',
    'double',
    'club',
    'cards',
    'winter',
    'gallery',
    'reception',
    'Sanctuary',
  ])
    assert.ok(seen.has(name), name)
})
test('tall freestanding shelves block sight and old saves safely leave their footprint', () => {
  const g = checkIn(38)
  for (let n = 2; n < 50; n++) {
    g.at = g.sections[n].entry
    arrive(g)
    const id = g.sections[n].first,
      r = g.rooms[id]
    if (roomRole(r) !== 'Archives') continue
    const f = fittings(r).find((f) => f.kind === 'boxes' && f.x === 1.52)
    const a = local(r, f.x - 1, f.z),
      b = local(r, f.x + 1, f.z)
    assert.equal(line(g, id, a, id, b), false)
    g.at = id
    delete g.furnished
    Object.assign(g.walk, local(r, f.x, f.z))
    g.keeper.body.path = [b]
    refurnish(g)
    assert.notEqual(g.walk.x, r.layout.x + f.x)
    assert.deepEqual(g.keeper.body.path, [])
    return
  }
  assert.fail('missing archives')
})
