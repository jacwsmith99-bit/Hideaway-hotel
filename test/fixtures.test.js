import { test } from 'node:test'
import assert from 'node:assert/strict'
import { begin, actions, perform, focus, use, advance, move, shape } from '../src/walk.js'
import { edge, door } from '../src/world.js'

function face(g, id, x, z, yaw = 0) {
  g.at = id
  const L = g.rooms[id].layout
  Object.assign(g.walk, { x: L.x + x, y: L.y, z: L.z + z, yaw, cool: 0 })
}
const offers = (g, cmd) => actions(g).some((a) => a.cmd === cmd)
test('office hand control, security circuit, safe and rewards survive saving', () => {
  let g = begin(5)
  face(g, 'office', 0, -1.5)
  assert.equal(use(g), 'security')
  assert.ok(offers(g, 'check monitors'))
  assert.match(perform(g, 'check monitors'), /basement/)
  const book = perform(g, 'read appointment book')
  const code = book.match(/\d{4}/)[0]
  assert.match(perform(g, 'open safe 0000'), /clicks/)
  assert.ok(!g.field.safe)
  assert.match(perform(g, 'open safe ' + code), /mirror/)
  assert.ok(!offers(g, 'inspect safe'))
  assert.match(perform(g, 'open safe ' + code), /empty/)
  assert.deepEqual(g.field.kit, ['pocket mirror', 'door wedge'])
  face(g, 'basement', 3, -3, -Math.PI / 2)
  assert.equal(use(g), 'security')
  assert.ok(offers(g, 'restore security power'))
  perform(g, 'restore security power')
  g = JSON.parse(JSON.stringify(g))
  face(g, 'office', 0, -1.5)
  assert.equal(g.field.safe, true)
  assert.equal(perform(g, 'check monitors').split('\n').length, 11)
  perform(g, 'room lights')
  assert.match(perform(g, 'check monitors'), /black/)
  perform(g, 'room lights')
  assert.match(perform(g, 'check monitors'), /feed/)
  assert.equal(g.time, 0)
})
test('the workshop key and cabinet are available in fresh and legacy walking saves', () => {
  for (const old of [false, true]) {
    const g = begin(5)
    face(g, 'basement', 0, 0)
    assert.match(perform(g, 'open supply cabinet'), /locked/)
    const o = g.rooms.workshop.objects[0]
    assert.equal(o.bonus, 'cabinet key')
    if (old) {
      delete o.bonus
      o.open = o.searched = true
    }
    face(g, 'workshop', -4, -2, Math.PI / 2)
    use(g)
    assert.ok(g.field.kit.includes('cabinet key'))
    face(g, 'basement', 0, 0)
    assert.match(perform(g, 'open supply cabinet'), /batteries/)
    assert.ok(!offers(g, 'open supply cabinet'))
    assert.ok(!g.field.kit.includes('cabinet key'))
    assert.ok(g.field.kit.includes('telephone wire'))
  }
})
test('guest incidents, phones, floor lights, vending machines and radios have effects', () => {
  const g = begin(5)
  for (const [id, cmd] of [
    ['207', 'answer phone'],
    ['308', 'tune tv'],
    ['409', 'check bathroom'],
    ['510', 'read slip'],
  ]) {
    face(g, id, 0, 0)
    assert.ok(offers(g, cmd))
    assert.ok(perform(g, cmd))
    assert.ok(!offers(g, cmd))
  }
  g.rooms[g.at].broken = true
  g.field.kit.push('telephone wire')
  perform(g, 'repair phone')
  assert.ok(offers(g, 'call reception'))
  perform(g, 'call reception')
  assert.equal(g.bell.id, 'lobby')
  advance(g, {}, 3)
  assert.equal(g.bell, null)
  face(g, 'w2', 0, 0)
  perform(g, 'toggle breaker')
  assert.equal(g.rooms.h20.lit, false)
  assert.ok(!offers(g, 'room lights'))
  perform(g, 'toggle breaker')
  assert.ok(g.rooms.h20.lit)
  face(g, 'm2', 0, -1.9, -Math.PI / 2)
  assert.equal(focus(g).kind, 'soda')
  use(g)
  assert.ok(g.field.kit.includes('glass bottle'))
  assert.match(perform(g, 'use vending machine'), /empty/)
  face(g, 'p23', 0, 0)
  assert.ok(offers(g, 'tune radio'))
  assert.match(perform(g, 'tune radio'), /porter/)
})
test('nearby tools block passage, can be cleared and delay the moving keeper', () => {
  const g = begin(5)
  g.at = '204'
  const t = shape(g, '204').exits.find((a) => a.to === 'h20')
  t.d.state = 'open'
  Object.assign(g.walk, { x: t.x - t.nx, y: t.y, z: t.z - t.nz, yaw: Math.atan2(-t.nx, -t.nz) })
  g.field.kit.push('door wedge', 'pocket mirror')
  assert.ok(offers(g, 'mirror'))
  assert.match(perform(g, 'mirror', t.to), /movement|standing|dark/)
  assert.ok(offers(g, 'wedge'))
  perform(g, 'wedge', t.to)
  assert.equal(focus(g).kind, 'clear')
  use(g)
  assert.ok(g.field.kit.includes('door wedge'))
  perform(g, 'wedge', t.to)
  const k = g.keeper
  g.time = 69
  k.at = 'h20'
  k.to = '204'
  Object.assign(k.body, {
    x: t.x + t.nx,
    y: t.y,
    z: t.z + t.nz,
    path: [{ x: t.x, y: t.y, z: t.z }],
    thinking: 20,
  })
  advance(g, {}, 0.03)
  assert.equal(door(g, 'h20', '204').state, 'closed')
  assert.ok(g.field.blocked[edge('204', 'h20')].until > 17)
  g.walk.clock += 19
  advance(g, {}, 0.03)
  assert.equal(t.d.state, 'open')
  assert.ok(!g.field.blocked[edge('204', 'h20')])
  g.at = 'h20'
  const e = shape(g, g.at).exits.find((a) => a.to === 'h21')
  Object.assign(g.walk, { x: e.x - e.nx, y: e.y, z: e.z - e.nz })
  assert.ok(offers(g, 'push cart'))
  perform(g, 'push cart', e.to)
  assert.ok(!shape(g, 'h20').objects.some((t) => t.o.label === 'trolley'))
  move(g, e.nx * 2, e.nz * 2)
  assert.equal(g.at, 'h20')
  perform(g, 'clear', e.to)
  assert.ok(shape(g, 'h20').objects.some((t) => t.o.label === 'trolley'))
  move(g, e.nx * 2, e.nz * 2)
  assert.equal(g.at, 'h21')
})
