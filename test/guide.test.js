import test from 'node:test'
import assert from 'node:assert/strict'
import { start, command } from '../src/game.js'
import { choices, goal, notebook, prepare } from '../src/guide.js'
import { generate, room, door } from '../src/world.js'
import { tick } from '../src/keeper.js'

const last = (g) => g.log.at(-1).text
function calm(seed = 1) {
  const g = start(seed)
  g.keeper.next = g.eventAt = 1e7
  g.keeper.at = 'offstage'
  g.rooms.offstage = { name: 'Offstage', links: [], floor: 1 }
  return g
}
test('opening teaches one step at a time and the shift book gives playable leads', () => {
  const g = start(23)
  assert.deepEqual(choices(g).slice(0, 2), ['read register', 'take master key'])
  command(g, 'read register')
  assert.deepEqual(g.field.leads, {})
  assert.match(last(g), /204/)
  for (let i = 0; i < 6; i++) command(g, choices(g)[0])
  assert.equal(g.at, '204')
  assert.ok(g.field.book && g.field.key)
  assert.equal(Object.values(g.field.leads).filter((l) => l.receipt).length, 5)
  assert.equal(g.keeper.next, 65)
  const clone = JSON.parse(JSON.stringify(g))
  prepare(clone)
  assert.equal(notebook(clone), notebook(g))
  const item = Object.keys(g.field.leads).find((x) => g.field.leads[x].receipt)
  command(g, 'track ' + item)
  assert.equal(goal(g).id, g.field.jobs[item].id)
})
test('suggestions lead through every receipt to the seal, solvable from its description', () => {
  for (let seed = 0; seed < 10; seed++) {
    const g = calm(seed)
    for (let i = 0; i < 260 && !g.outcome; i++) {
      const c = choices(g)[0],
        time = g.time
      const marks = last(g).match(/left to right — (\w+) · (\w+) · (\w+)/)
      command(g, marks ? 'press ' + marks.slice(1).reverse().join(' ') : c)
      assert.ok(g.time > time, c + ' / ' + last(g))
    }
    assert.equal(g.outcome, 'won')
  }
})
test('known paths stop on a warning and refuse unexplored destinations', () => {
  const g = calm()
  command(g, 'walk to 204')
  assert.equal(g.time, 0)
  command(g, 'west, up, wing 21, 204')
  const steps = []
  command(g, 'walk to lobby', (s) => steps.push(s.at))
  assert.deepEqual(steps, ['h20', 'w2', 'west', 'lobby'])
  Object.assign(g.keeper, { at: 'office', to: 'lobby', next: g.time + 3 })
  command(g, 'walk to 204')
  assert.ok(g.threat)
  assert.equal(g.at, 'lobby')
})
test('a safe rewards a discovered combination only once, tools stay separate', () => {
  const g = calm()
  command(g, 'office, read appointment book')
  const code = last(g).match(/\d{4}/)[0]
  command(g, 'open safe 0000')
  assert.ok(!g.field.safe)
  command(g, 'open safe ' + code + ', open safe ' + code)
  assert.deepEqual(g.field.kit, ['pocket mirror', 'door wedge'])
  assert.equal(g.bag.length, 0)
  command(g, 'wedge lobby')
  assert.equal(door(g, 'office', 'lobby').state, 'closed')
  Object.assign(g.keeper, { at: 'lobby', to: 'office', next: g.time + 1 })
  tick(g)
  assert.equal(g.keeper.at, 'lobby')
  assert.equal(g.keeper.next, g.time + 18)
  assert.equal(Object.keys(g.field.blocked).length, 0)
})
test('floor circuits, alarms and supplies have persistent consequences', () => {
  const g = calm()
  command(g, 'west,up,toggle breaker')
  assert.equal(g.rooms['204'].lit, false)
  assert.equal(g.rooms.lobby.lit, true)
  command(g, 'toggle breaker,201,set alarm')
  assert.equal(room(g).lit, true)
  assert.equal(g.field.alarm.when, g.time + 25)
  command(g, 'wait 60')
  assert.match(last(g), /alarm/)
  g.injury = 1
  g.field.kit.push('bandage')
  command(g, 'use bandage')
  assert.equal(g.injury, 0)
  assert.ok(!g.field.kit.includes('bandage'))
})
test('old saves keep their register discoveries and new receipts survive reload', () => {
  const g = generate(40)
  room(g).objects[0].searched = true
  prepare(g)
  assert.equal(Object.keys(g.field.leads).length, 6)
  assert.ok(g.field.key)
})
test('service rooms, alarm clocks and other optional clues can be investigated', () => {
  const g = calm()
  command(g, 'east,down,open supply cabinet')
  assert.match(last(g), /workshop/)
  command(g, 'workshop,search workbench,basement,open supply cabinet')
  assert.ok(g.field.cabinet)
  assert.ok(g.field.kit.includes('telephone wire'))
  command(g, 'restore security power,ride lift to 2,tune radio')
  assert.ok(g.field.power)
  assert.equal(Object.keys(g.field.leads).length, 2)
  command(g, 'east landing 2,gallery 2,use vending machine')
  assert.ok(g.field.kit.includes('glass bottle'))
  command(g, 'throw bottle toward east landing 2')
  assert.ok(!g.field.kit.includes('glass bottle'))
})
test('an item found by chance stays recoverable after the keeper tidies it away', () => {
  const g = calm()
  const item = 'brass key'
  g.at = g.hint[item]
  const r = room(g)
  command(g, 'look,search room,take all,drop brass key')
  g.at = r.links[0]
  Object.assign(g.keeper, { at: g.hint[item], to: g.at, next: g.time + 1 })
  g.hiding = 'counter'
  tick(g)
  assert.ok(r.objects[0].stash.includes(item))
  assert.ok(r.trace)
})
