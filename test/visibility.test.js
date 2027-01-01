import test from 'node:test'
import assert from 'node:assert/strict'
import { begin } from '../src/walk.js'
import { door } from '../src/world.js'
import { heightAt } from '../src/plan.js'
import { shaft, neighborhood, sightlines } from '../src/visibility.js'

test('both stair cores have full walls above all landing apertures, including the tall lobby flight', () => {
  for (let f = 0; f < 6; f++) {
    const parts = []
    shaft(f, (...args) => parts.push(args))
    const closed = (x, y) =>
      parts.some(
        ([cx, cy, cz, w, h, d]) =>
          Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2 && Math.abs(cz + 0.08) <= d / 2,
      )
    const rise = heightAt(f + 1) - heightAt(f)
    for (let y = 2.41; y < rise; y += 0.07)
      for (let x = -1.86; x < 1.86; x += 0.07) assert.ok(closed(x, y), [f, x, y].join(','))
    assert.ok(!closed(-0.92, 1.5))
    assert.equal(closed(0.92, 1.5), f === 0)
    assert.ok(closed(0, 1.5))
    if (f === 5) {
      assert.ok(closed(-0.92, rise + 1.5))
      assert.ok(!closed(0.92, rise + 1.5))
    }
  }
})
test('open corridors extend several rooms, with shut rooms and off-screen routes culled', () => {
  const g = begin(5),
    starts = new Set(['w2'])
  const area = neighborhood(g, starts)
  for (const id of ['west', 'w3', 'h20', 'h21', 'h22', 'h23']) assert.ok(area.rooms.has(id), id)
  assert.ok(!area.rooms.has('201'))
  const eye = { x: -12, z: 0 }
  const visible = sightlines(g, area, starts, eye, () => true)
  assert.ok(visible.has('h21'))
  assert.deepEqual([...sightlines(g, area, starts, eye, () => false)], ['w2'])
  door(g, 'w2', '201').state = 'open'
  assert.ok(neighborhood(g, starts).rooms.has('201'))
  assert.ok(area.rooms.size < Object.keys(g.rooms).length / 3)
})
