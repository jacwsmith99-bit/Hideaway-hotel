import { projection } from '../src/entrance.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  begin,
  pressSeal,
  advance,
  use,
  focus,
  move,
  shape,
  waypoint,
  callLift,
  sees,
} from '../src/walk.js'
import { route, room } from '../src/world.js'
import { goal } from '../src/guide.js'
import { stairRun, heightAt, worldPoint, liftX } from '../src/plan.js'

// A test player finds clear floor tiles, then drives the actual collision
// controller through their centres. No room transition is simulated by a test.
function flood(g, id, origin) {
  const { solids, exits } = shape(g, id)
  const { x, z, W, D } = room(g, id).layout
  const w = W * 5,
    h = D * 5
  const pos = (i) => ({
    x: x - W / 2 + ((i % w) + 0.5) / 5,
    z: z - D / 2 + (Math.floor(i / w) + 0.5) / 5,
  })
  const tiles = Array.from({ length: w * h }, (_, i) => pos(i))
  const free = tiles.map(
    ({ x: a, z: b }) =>
      Math.abs(a - x) < W / 2 - 0.26 &&
      Math.abs(b - z) < D / 2 - 0.26 &&
      !solids.some(([l, t, r, s]) => a > l && a < r && b > t && b < s),
  )
  const nearest = (t, points) => {
    let d = Infinity,
      answer
    for (const i of points) {
      const a = tiles[i],
        r = (a.x - t.x) ** 2 + (a.z - t.z) ** 2
      if (r < d) {
        answer = i
        d = r
      }
    }
    return answer
  }
  const start = nearest(
    origin || exits[0],
    tiles.map((_, i) => i).filter((i) => free[i]),
  )
  const path = new Map([[start, null]])
  for (const i of path.keys())
    for (const j of [i - 1, i + 1, i - w, i + w]) if (free[j] && !path.has(j)) path.set(j, i)
  return (target) => {
    const out = []
    for (let i = nearest(target, path.keys()); i != null; i = path.get(i)) out.push(tiles[i])
    return out.reverse()
  }
}
test('all doors, including guest shortcuts, and containers have reachable floor space', () => {
  for (let seed = 0; seed < 4; seed++) {
    const g = begin(seed)
    for (const id of Object.keys(g.rooms)) {
      const path = flood(g, id)
      const { exits, objects } = shape(g, id)
      for (const t of [...exits, ...objects]) {
        const last = path(t).at(-1)
        assert.ok(
          Math.hypot(last.x - t.x, last.z - t.z) < (t.to ? 0.5 : 2),
          seed + ' ' + id + ' ' + (t.to || t.o.label),
        )
      }
    }
  }
})
function walk(g, x, z) {
  const p = g.walk
  move(g, x - p.x, z - p.z)
  assert.ok(
    Math.hypot(x - p.x, z - p.z) < 0.08,
    'Blocked at ' + g.at + ' ' + [p.x, p.z] + ' toward ' + [x, z],
  )
}
function useAt(g, target) {
  const p = g.walk
  p.yaw = Math.atan2(p.x - target.x, p.z - target.z)
  advance(g, {}, 0.3)
  const t = focus(g)
  assert.ok(t, 'Cannot interact in ' + g.at + ' with ' + (target.to || target.o?.label))
  if (target.to) assert.equal(t.to, target.to)
  if (target.o) assert.equal(t.o, target.o)
  if (use(g) === 'seal') pressSeal(g, projection(g).reverse().join(' '))
}
function through(g, t) {
  const p = g.walk,
    at = g.at
  const path = flood(g, g.at, p)(t)
  for (const point of path) walk(g, point.x, point.z)
  if (t.d && t.d.state !== 'open') useAt(g, t)
  if (t.stair) {
    const run = stairRun(Math.min(room(g).floor, room(g, t.to).floor))
    const other = shape(g, t.to).exits.find((e) => e.to === at)
    walk(g, t.x, -7.65)
    walk(g, t.x, -9 - run)
    walk(g, other.x, -9 - run)
    walk(g, other.x, -7.65)
  } else {
    walk(g, t.x - t.nx * 0.32, t.z - t.nz * 0.32)
    walk(g, t.x + t.nx * 0.32, t.z + t.nz * 0.32)
  }
  assert.equal(g.at, t.to)
}
test('walk from reception to every receipt and key item and escape without commands', () => {
  for (const seed of [5, 13, 74]) {
    const g = begin(seed)
    for (let i = 0; i < 260 && !g.outcome; i++) {
      const target = goal(g),
        p = g.walk
      if (target.id !== g.at) {
        const to = route(g, g.at, target.id).first
        through(
          g,
          shape(g, g.at).exits.find((t) => t.to === to),
        )
      } else {
        const t = waypoint(g)
        const path = flood(g, g.at, p)(t)
        for (const v of path) {
          if (Math.hypot(p.x - t.x, p.z - t.z) < 1.26) break
          walk(g, v.x, v.z)
        }
        useAt(g, t)
      }
    }
    assert.equal(g.outcome, 'won', seed + ' ' + g.at + ' ' + goal(g).label)
    assert.equal(g.bag.length, 6)
  }
})
test('free movement respects solid fixtures, stair rails and locked doors', () => {
  const g = begin(8),
    p = g.walk
  move(g, 0, -80)
  assert.ok(p.z > 19 && p.z < 19.21, 'reception desk')
  move(g, 3.5, 0)
  move(g, 0, 12.3 - p.z)
  move(g, 0.85, 0)
  move(g, 0, -8.8)
  assert.ok(Math.abs(p.y - heightAt(1) - 4.6) < 0.01)
  move(g, -4.35, 0)
  move(g, 0, 8)
  assert.ok(p.z < 4.1, 'guardrail')
  move(g, -4.35, 0)
  move(g, 0, 9)
  assert.equal(p.y, heightAt(1))
  g.at = 'w2'
  const e = shape(g, g.at).exits.find((t) => t.to === '201')
  Object.assign(p, { x: e.x - e.nx, z: e.z - e.nz, y: e.y })
  move(g, e.nx * 3, e.nz * 3)
  assert.equal(g.at, 'w2')
  g.field.key = true
  useAt(g, e)
  move(g, e.nx * 0.9, e.nz * 0.9)
  assert.equal(g.at, '201')
})
test('a lift ride survives serialization and continues in real time', () => {
  let g = begin(97)
  g.at = 'east'
  Object.assign(g.walk, { x: liftX, z: -6.6, y: heightAt(1) })
  callLift(g, 'p43')
  assert.ok(g.walk.lift)
  for (let j = 0; j < 75; j++) advance(g, {}, 0.04)
  assert.ok(g.walk.y > heightAt(1) && g.walk.y < heightAt(4))
  g = JSON.parse(JSON.stringify(g))
  for (let j = 0; j < 85; j++) advance(g, {}, 0.04)
  assert.equal(g.at, 'p43')
  assert.equal(g.walk.y, heightAt(4))
  assert.equal(g.walk.lift, null)
})
test('a closed door cuts off sight and a single ambush cannot repeatedly wound an idle player', () => {
  const g = begin(3),
    p = g.walk,
    k = g.keeper
  const e = shape(g, 'lobby').exits.find((t) => t.to === 'office')
  Object.assign(p, { x: e.x - e.nx * 0.8, z: e.z - e.nz * 0.8, y: e.y })
  k.at = 'office'
  Object.assign(k.body, { x: e.x + e.nx * 0.8, z: e.z + e.nz * 0.8, y: e.y })
  assert.equal(sees(g), false)
  e.d.state = 'open'
  assert.equal(sees(g), true)
  g.time = 65
  k.at = 'lobby'
  k.body.x = p.x + 0.61
  advance(g, {}, 0.02)
  assert.equal(g.injury, 1)
  for (let i = 0; i < 250; i++) advance(g, {}, 0.04)
  assert.equal(g.injury, 1)
  assert.equal(g.outcome, '')
})
test('hiding in a bedroom conceals the player, locks movement and permits leaving', () => {
  const g = begin(2),
    p = g.walk
  g.at = g.keeper.at = '204'
  const L = room(g).layout
  const [x, y, z] = worldPoint(room(g), 0, 0, -L.length / 2 + 3.4)
  Object.assign(p, { x, y, z, yaw: (-L.rotation * Math.PI) / 2 })
  Object.assign(g.keeper.body, { x, y, z })
  assert.equal(focus(g).kind, 'hide')
  use(g)
  assert.equal(g.hiding, 'bed')
  assert.equal(sees(g), false)
  assert.equal(move(g, 3, 5), 0)
  advance(g, {}, 0.3)
  use(g)
  assert.equal(g.hiding, '')
})
