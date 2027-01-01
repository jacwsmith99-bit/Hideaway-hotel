import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, begin, sees, shape } from '../src/walk.js'
import { evidence, noise } from '../src/keeper.js'
import { inside, spawn, across, exitTo, levels, validPoint, length } from '../src/navigation.js'
import { observePlayer, visibleFrom } from '../src/perception.js'
import { cornered } from '../src/stalker.js'
import { stairX, stairRun } from '../src/plan.js'

function scene(id, x, z, yaw, at, u, v, rot) {
  const g = begin(5)
  g.at = id
  g.keeper.at = at
  Object.assign(g.walk, { x, y: g.rooms[id].layout.y, z, yaw, pitch: 0 })
  Object.assign(g.keeper.body, { x: u, y: g.rooms[at].layout.y, z: v, yaw: rot })
  return g
}
function run(g, frames, input = {}) {
  const b = g.keeper.body
  for (let i = 0; i < frames; i++) {
    const before = { ...b }
    advance(g, input, 0.04)
    assert.ok(length(before, b) <= 0.04 * 6.35 + 1e-6, 'no jumps between waypoints')
  }
}
const spotted = (g) => visibleFrom(g, observePlayer(g), g.keeper.at, g.keeper.body)
test('he shadows an exposed back, then sprints out of frame when seen', () => {
  const g = scene('lobby', 0, 11, 0, 'lobby', 0, 15.6, 0)
  const b = g.keeper.body
  assert.ok(sees(g) && !spotted(g))
  run(g, 50)
  assert.equal(g.keeper.mode, 'shadow')
  assert.ok(b.z > 13 && b.z < 14)
  g.walk.yaw = Math.PI
  assert.ok(spotted(g))
  const before = { ...b }
  run(g, 8)
  assert.equal(g.keeper.mode, 'evade')
  assert.ok(length(before, b) > 1)
  run(g, 30)
  assert.ok(!spotted(g))
  assert.equal(g.injury, 0)
})
test('a surprise at close range in an open lobby causes retreat, even after a sound behind him', () => {
  const g = scene('lobby', 0, 15, 0, 'lobby', 0, 11.7, 0)
  assert.equal(sees(g), false)
  noise(g, 'lobby', 2)
  run(g, 1)
  assert.equal(g.keeper.mode, 'evade')
  run(g, 75)
  assert.ok(!spotted(g))
  assert.equal(g.injury, 0)
})
test('a sound can set up a blind doorway ambush without revealing the player', () => {
  const g = scene('204', -8.4, 13, Math.PI / 2, 'h20', -13, 18, 0)
  const b = g.keeper.body,
    e = exitTo(g, '204', 'h20')
  noise(g, '204', 5)
  run(g, 95)
  assert.equal(g.keeper.mode, 'wait')
  assert.ok(Math.abs(b.z - e.z) > e.half && b.x < e.x)
  assert.equal(b.memory, undefined)
  e.d.state = 'open'
  assert.ok(!spotted(g) && !sees(g))
  run(g, 31, { forward: 1 })
  assert.equal(g.injury, 1)
  assert.equal(g.keeper.mode, 'evade')
  run(g, 130)
  assert.equal(g.injury, 1)
})
test('he must actually control the exit before rushing a guest room', () => {
  const g = scene('204', -8.4, 13, Math.PI / 2, '204', -10.3, 13, -Math.PI / 2)
  assert.ok(cornered(g, observePlayer(g)))
  run(g, 1)
  assert.equal(g.keeper.mode, 'commit')
  run(g, 8)
  assert.equal(g.injury, 1)
  const free = scene('204', -10.3, 13, -Math.PI / 2, '204', -8.4, 13, Math.PI / 2)
  assert.ok(!cornered(free, observePlayer(free)))
  run(free, 25)
  assert.equal(free.injury, 0)
})
test('the slab conceals a player directly overhead and a decoy redirects the hunt', () => {
  const g = scene('lobby', 10, 16, 0, 'lobby', 10, 16, 0)
  g.walk.y += 4.6
  assert.ok(!sees(g))
  evidence(g, '204', 'sound')
  run(g, 1)
  assert.equal(g.keeper.mode, 'stalk')
  assert.equal(g.keeper.body.memory, undefined)
  evidence(g, 'dining', 'sound')
  run(g, 4)
  assert.notEqual(g.keeper.to, 'west')
  assert.equal(g.injury, 0)
})
test('save migration discards an old diagonal path through the floor', () => {
  const g = scene('lobby', 0, 12, 0, 'lobby', 6, 16, 0)
  const b = g.keeper.body
  delete b.navigation
  b.y += 2
  b.path = [{ x: 4, y: 9.2, z: 4 }]
  g.keeper.to = 'west'
  advance(g, {}, 0.04)
  assert.equal(b.y, 4.6)
  assert.ok(validPoint(levels(g, 'lobby').floor, b))
  assert.ok(b.path.every((n) => n.y === 4.6))
})
test('both gallery wings and the stage stay supported throughout ascents, descents and reversals', () => {
  const g = begin(5)
  for (const id of ['lobby', 's20']) {
    const L = g.rooms[id].layout,
      l = levels(g, id)
    const lobby = id === 'lobby'
    for (const sign of [-1, 1]) {
      const bottom = spawn(g, id)
      const top = { x: L.x + sign * (lobby ? 10 : 2.6), y: l.upper.y, z: L.z + (lobby ? 4 : -9) }
      const mid = {
        x: L.x + (lobby ? sign * stairX : 0),
        z: L.z - (lobby ? 4.1 : 7.4),
        y: (l.floor.y + l.upper.y) / 2,
      }
      for (let [a, b] of [
        [bottom, top],
        [top, bottom],
        [mid, top],
        [mid, bottom],
      ]) {
        const path = inside(g, id, a, b)
        assert.ok(path)
        for (const n of path) {
          for (let t = 0; t <= 1; t += 0.025) {
            const x = a.x + (n.x - a.x) * t,
              y = a.y + (n.y - a.y) * t,
              z = a.z + (n.z - a.z) * t
            if (Math.abs(y - l.floor.y) < 1e-6) continue
            if (Math.abs(y - l.upper.y) < 1e-6 && validPoint(l.upper, { x, y, z })) continue
            assert.ok(Math.abs(Math.abs(x - L.x) - (lobby ? stairX : 0)) < 0.001)
            const rise = Math.min(1, (L.z - z - (lobby ? 0.5 : 6.6)) / (lobby ? 7.2 : 1.6))
            assert.ok(Math.abs(y - L.y - rise * (lobby ? 4.6 : 0.85)) < 1e-6)
          }
          a = n
        }
        assert.ok(length(a, b) < 0.001)
      }
    }
  }
})
test('every doorway has a floor route and all tower crossings follow the two runs', () => {
  const g = begin(3)
  for (const [id, r] of Object.entries(g.rooms)) {
    for (const e of shape(g, id).exits) {
      const path = across(g, id, spawn(g, id), e)
      assert.ok(path, id + ' to ' + e.to)
      assert.equal(path.at(-2).arrive, e.to)
      assert.ok(validPoint(levels(g, e.to).floor, path.at(-1)))
      if (!e.stair) continue
      const other = g.rooms[e.to],
        rise = (other.layout.y - r.layout.y) / 2
      const start = path.findIndex((n) => n.shaft)
      const flight = path.slice(start, -1)
      assert.equal(flight.length, 6)
      assert.equal(flight[1].z, -8 - stairRun(Math.min(r.floor, other.floor)))
      for (const n of flight.slice(1, -1)) assert.ok(Math.abs(n.y - r.layout.y - rise) < 1e-6)
      assert.equal(flight[0].x, flight[1].x)
      assert.equal(flight[4].x, flight[5].x)
      assert.equal(flight[5].y, other.layout.y)
    }
  }
})

test('opposing stair runs and closed doors prevent contact even within arm’s reach', () => {
  const g = scene('west', -11.68, -15.16, 0, 'west', -12.32, -15.16, 0)
  g.walk.stair = g.keeper.body.shaft = { bottom: 'west', top: 'w2' }
  g.walk.y = 9.225
  g.keeper.body.y = 9.175
  run(g, 5)
  assert.equal(g.injury, 0)
  const shut = scene('204', -10.74, 13, Math.PI / 2, 'h20', -11.36, 13, -Math.PI / 2)
  run(shut, 1)
  assert.equal(shut.injury, 0)
})
test('a third distinct ambush is still fatal', () => {
  const g = scene('204', -8.4, 13, Math.PI / 2, '204', -10.3, 13, -Math.PI / 2)
  g.injury = 2
  run(g, 12)
  assert.equal(g.injury, 3)
  assert.equal(g.outcome, 'dead')
})
test('reloading during a flight keeps the keeper moving on the same steps', () => {
  const g = scene('lobby', 0, 11, 0, 'west', -12.92, -7, 0)
  const k = g.keeper
  k.to = 'w2'
  k.body.path = across(g, k.at, k.body, exitTo(g, k.at, k.to))
  k.body.thinking = 60
  run(g, 54)
  assert.ok(k.body.shaft)
  const saved = JSON.parse(JSON.stringify(g))
  run(saved, 310)
  run(g, 310)
  assert.equal(saved.keeper.at, 'w2')
  assert.deepEqual(saved.keeper.body, k.body)
})
