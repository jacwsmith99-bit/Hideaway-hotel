import test from 'node:test'
import assert from 'node:assert/strict'
import { checkIn, arrive, validate } from '../src/sections.js?v=11'
import { objective, guidance, unlock, consume } from '../src/puzzles.js?v=11'
import { shape, inside, exitTo, offset, spawn } from '../src/navigation.js?v=11'
import { door, room } from '../src/world.js?v=11'
import { move, focus, use, advance } from '../src/walk.js?v=11'
import { threshold } from '../src/plan.js?v=11'

function aim(g, t) {
  const p = g.walk
  p.yaw = Math.atan2(p.x - t.x, p.z - t.z)
  p.cool = 0
}
function walk(g, end) {
  const p = g.walk
  const path = inside(g, g.at, p, end)
  assert.ok(path, 'route ' + g.at + ' ' + JSON.stringify(end))
  for (const t of path) {
    move(g, t.x - p.x, t.z - p.z)
    assert.ok(
      Math.hypot(p.x - t.x, p.z - t.z) < 0.07,
      'obstacle ' + g.at + ' ' + JSON.stringify(t) + ' at ' + p.x + ' ' + p.z,
    )
  }
}
function complete(g) {
  const s = g.sections[g.depth],
    q = s.task
  for (let i = 0; i < 60 && s.n === g.depth; i++) {
    const goal = objective(g),
      t = guidance(g),
      p = g.walk
    if (t.to) {
      walk(g, offset(t, 0.99))
      aim(g, t)
      if (t.d && t.d.state !== 'open') {
        assert.equal(focus(g)?.to, t.to, 'door ' + g.at + ' ' + t.to)
        const r = use(g)
        if (r?.panel) {
          assert.equal(unlock(g, ['wrong']), false)
          assert.ok(unlock(g, r.panel.answer))
        }
      }
      assert.ok(!t.d || t.d.state === 'open')
      const end = offset(t, -0.5)
      move(g, end.x - p.x, end.z - p.z)
      assert.equal(g.at, t.to)
    } else {
      const yaw = t.o.pos[2]
      walk(g, { x: t.x + 1.36 * Math.sin(yaw), y: t.y, z: t.z + 1.36 * Math.cos(yaw) })
      aim(g, t)
      assert.equal(focus(g)?.o, t.o, 'interact ' + g.at)
      if (q.type === 'prism') g.light = true
      use(g)
    }
  }
  assert.equal(g.depth, s.n + 1, 'stuck ' + s.n + ' ' + q.type)
}
test('walk 120 sections using collision, focus and the interaction controller, including reloads', () => {
  let g = checkIn(174, 2)
  const types = new Set()
  for (let i = 1; i <= 120; i++) {
    const s = g.sections[i]
    types.add(s.task.type)
    assert.ok(validate(g, s))
    for (const id of s.ids)
      for (const to of room(g, id).links)
        assert.deepEqual(threshold(room(g, id), to), threshold(room(g, to), id))
    complete(g)
    if (i % 5 === 0) g = JSON.parse(JSON.stringify(g))
    assert.ok(Object.keys(g.rooms).length <= 28)
    assert.ok(g.notes.length <= 12)
  }
  assert.ok(types.size >= 14)
})
test('seed streams stay stable despite noise and patrol, every layout has a reachable solution', () => {
  for (let seed = 0; seed < 8; seed++) {
    const g = checkIn(seed, seed % 4),
      b = checkIn(seed, seed % 4)
    for (let n = 2; n <= 45; n++) {
      for (let j = 0; j < 25; j++) advance(g, {}, 0.04)
      assert.deepEqual(g.sections[n].task, b.sections[n].task)
      for (const a of [g, b]) {
        const s = a.sections[n]
        a.at = s.entry
        Object.assign(a.walk, spawn(a, s.entry))
        arrive(a)
        assert.ok(validate(a, s))
      }
    }
  }
})
test('the staff route cannot bypass a lock and the Keeper cannot unlock a numbered door', () => {
  const g = checkIn(19),
    s = g.sections[1],
    n = g.sections[2],
    k = g.keeper
  g.at = s.staff
  const t = exitTo(g, g.at, n.first)
  Object.assign(g.walk, offset(t, 0.6))
  t.d.state = 'open'
  move(g, 0, -1.6)
  assert.equal(g.at, s.staff)
  k.at = s.exit
  Object.assign(k.body, offset(exitTo(g, s.exit, n.entry), 0.6))
  for (let i = 0; i < 600; i++) advance(g, {}, 0.04)
  assert.equal(door(g, s.exit, n.entry).state, 'locked')
})
test('sanctuary is safe and supplies have limited uses', () => {
  const g = checkIn(12)
  for (let i = 2; i <= 10; i++) complete(g)
  g.field.kit = ['bandage', 'batteries']
  g.injury = 1
  g.field.charge = 0
  consume(g, 'bandage')
  consume(g, 'batteries')
  assert.equal(g.injury, 0)
  assert.equal(g.field.charge, 150)
  for (let i = 0; i < 2000; i++) {
    advance(g, {}, 0.04)
    assert.ok(!room(g, g.keeper.at).safe)
  }
  assert.equal(g.injury, 0)
})

test('a trailing keeper crosses a closed staff vestibule after the old wing unloads', () => {
  const g = checkIn(38),
    k = g.keeper
  k.at = 'h1a'
  Object.assign(k.body, spawn(g, k.at))
  complete(g)
  complete(g)
  assert.ok(k.transit > 0)
  const id = k.at
  assert.equal(room(g, id).type, 'service')
  const d = door(g, id, g.sections[2].first)
  assert.equal(d.state, 'closed')
  for (let j = 0; j < 1800 && k.at === id; j++) {
    advance(g, {}, 0.04)
    if (k.transit > 0) assert.equal(d.state, 'closed')
  }
  assert.equal(k.at, g.sections[2].first)
  assert.equal(d.state, 'closed')
})

test('the same numbered door cannot award points on a return visit', () => {
  const g = checkIn(88)
  complete(g)
  const score = g.score,
    s = g.sections[1],
    next = g.sections[2]
  const e = exitTo(g, g.at, s.exit)
  Object.assign(g.walk, offset(e, 0.48))
  move(g, 0, 1)
  assert.equal(g.at, s.exit)
  move(g, 0, -1)
  assert.equal(g.at, next.entry)
  assert.equal(g.score, score)
  assert.equal(g.solved, 1)
})
