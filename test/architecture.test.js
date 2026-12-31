import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, command } from '../src/game.js'
import { migrate } from '../src/world.js'
import { normal, threshold, rise, liftX, worldPoint } from '../src/plan.js'
import { motion, travel, viaLift } from '../src/travel.js'

function stance(g, id) {
  return { id, position: worldPoint(g.rooms[id], 0, 1.55, 1), yaw: 0, pitch: 0 }
}

test('all locations fit on their floors and both faces of each doorway coincide', () => {
  for (let seed = 0; seed < 12; seed++) {
    const { rooms } = start(seed)
    const ids = Object.keys(rooms)
    for (const [i, id] of ids.entries()) {
      const a = rooms[id],
        l = a.layout
      assert.equal(l.y, a.floor * rise)
      for (const other of ids.slice(i + 1)) {
        const m = rooms[other].layout
        if (l.y === m.y)
          assert.ok(
            Math.abs(l.x - m.x) >= (l.W + m.W) / 2 || Math.abs(l.z - m.z) >= (l.D + m.D) / 2,
            id + ' overlaps ' + other,
          )
      }
      for (const to of a.links) {
        const b = rooms[to]
        if (a.floor === b.floor) {
          assert.deepEqual(threshold(a, to), threshold(b, id))
          const n = normal(a, to),
            m = normal(b, id)
          assert.equal(Math.hypot(n[0] + m[0], n[1] + m[1]), 0)
        } else {
          assert.equal(Math.abs(a.floor - b.floor), 1)
          assert.equal(l.stair, b.layout.stair)
          assert.equal(threshold(a, to)[2], -8)
          assert.equal(threshold(a, to)[0], l.stair + (a.floor < b.floor ? -0.92 : 0.92))
        }
      }
    }
  }
})

test('every walk crosses the shared opening or both flights of a stair tower', () => {
  const g = start(675)
  for (const [id, r] of Object.entries(g.rooms)) {
    for (const to of r.links) {
      const start = stance(g, id),
        end = stance(g, to)
      const path = travel(g, id, to, start.position, end.position)
      for (const [a, b] of [
        [id, to],
        [to, id],
      ]) {
        const [x, y, z] = threshold(g.rooms[a], b)
        assert.ok(
          path.some((p) => p[0] === x && p[1] === y + 1.55 && p[2] === z),
          a + ' / ' + b,
        )
      }
      if (r.floor !== g.rooms[to].floor) assert.equal(path.filter((p) => p[2] === -12.55).length, 2)
      const frame = motion(g, start, end)
      assert.deepEqual(frame(0).position, start.position)
      assert.deepEqual(frame(1).position, end.position)
      let prev = frame(0)
      for (let i = 1; i <= 100; i++) {
        const next = frame(i / 100)
        assert.ok(
          Math.hypot(...next.position.map((x, j) => x - prev.position[j])) < 0.7,
          id + ' / ' + to,
        )
        assert.ok(Number.isFinite(next.yaw + next.pitch))
        prev = next
      }
    }
  }
})

test('chained movement delivers a view per resolved command in order', () => {
  const g = start(6),
    ids = []
  g.keeper.next = g.eventAt = 1e6
  command(g, 'west, up, 201', (s) => ids.push(s.at))
  assert.deepEqual(ids, ['west', 'w2', '201'])
})

test('lift rides use the shaft even where stairs also link the same two rooms', () => {
  const g = start(6)
  g.keeper.next = g.eventAt = 1e6
  command(g, 'east, ride lift to 0')
  assert.equal(g.at, 'basement')
  assert.ok(viaLift(g, 'east', 'basement'))
  const mid = motion(g, stance(g, 'east'), stance(g, 'basement'))(0.5)
  assert.equal(mid.closed, 1)
  assert.equal(mid.position[0], liftX)
  assert.ok(Math.abs(mid.position[1] - rise / 2 - 1.55) < 1e-6)
  command(g, 'up')
  assert.equal(g.at, 'east')
  assert.equal(viaLift(g, 'basement', 'east'), false)
  for (const id of g.lift.stops) {
    const r = g.rooms[id]
    assert.deepEqual(worldPoint(r, r.layout.lift, 0, -r.layout.length / 2), [
      liftX,
      r.floor * rise,
      -8,
    ])
  }
})

test('saved progress and item locations survive a floor plan upgrade', () => {
  const g = start(84)
  command(g, 'search desk')
  g.version = 2
  const state = JSON.stringify([g.time, g.rng, g.bag, g.keeper.at, g.rooms.lobby.objects])
  for (const r of Object.values(g.rooms)) delete r.layout
  migrate(g)
  assert.equal(g.version, 3)
  assert.equal(JSON.stringify([g.time, g.rng, g.bag, g.keeper.at, g.rooms.lobby.objects]), state)
  assert.ok(g.rooms.lobby.layout.portals.west)
  const size = g.log.length
  migrate(g)
  assert.equal(g.log.length, size)
})
