import { test } from 'node:test'
import assert from 'node:assert/strict'
import { begin, use, focus, move, pressSeal, advance } from '../src/walk.js'
import { projection, trySeal, locks } from '../src/entrance.js'
import { items, migrate } from '../src/world.js'
import { command, start } from '../src/game.js'
import { goal } from '../src/guide.js'

test('the centre aisle leads to two chains that can be released separately and saved', () => {
  let g = begin(89)
  move(g, -3.5, 0)
  move(g, 0, -5)
  move(g, 3.5, 0)
  move(g, 0, -40)
  assert.equal(focus(g)?.kind, 'entrance')
  assert.equal(use(g), 'inspect')
  assert.equal(g.walk.y, g.rooms.lobby.layout.y)
  assert.ok(g.walk.z > 3 && g.walk.z < 4)
  g.bag.push(...locks[1].parts)
  advance(g, {}, 0.25)
  use(g)
  assert.equal(g.unlocked, 2)
  g = migrate(JSON.parse(JSON.stringify(g)))
  assert.equal(g.unlocked, 2)
  advance(g, {}, 0.25)
  assert.equal(use(g), 'inspect')
  g.bag.push(...locks[0].parts, ...locks[2].parts)
  assert.equal(goal(g).id, 'lobby')
  advance(g, {}, 0.25)
  use(g)
  assert.equal(g.unlocked, 3)
  g.field.charge = 0
  advance(g, {}, 0.25)
  assert.equal(use(g), 'seal')
  assert.match(pressSeal(g, projection(g).join(' ')), /clicks shut/)
  assert.equal(g.outcome, '')
  move(g, 0, 5)
  pressSeal(g, projection(g).reverse().join(' '))
  assert.equal(g.outcome, '')
  move(g, 0, -5)
  pressSeal(g, projection(g).reverse().join(' '))
  assert.equal(g.outcome, 'won')
})
test('every glass pattern is readable, unique and requires all six parts', () => {
  const patterns = new Set()
  for (let seed = 0; seed < 24; seed++) {
    const g = start(seed),
      pattern = projection(g)
    patterns.add(pattern.join(' '))
    assert.equal(new Set(pattern).size, 3)
    g.unlocked = 3
    for (const missing of Object.keys(items)) {
      g.bag = Object.keys(items).filter((i) => i !== missing)
      trySeal(g, [...pattern].reverse().join(' '))
      assert.equal(g.outcome, '')
    }
    g.bag = Object.keys(items)
    trySeal(g, [...pattern].reverse().join(' '))
    assert.equal(g.outcome, 'won')
  }
  assert.equal(patterns.size, 24)
})
test('command mode respects a chosen chain, keeps the lobby bell usable and blocks remote escape', () => {
  const g = start(12)
  g.keeper.next = 9999
  g.bag = Object.keys(items)
  command(g, 'press bell')
  assert.match(g.log.at(-1).text, /note hangs/)
  command(g, 'cut chain')
  assert.equal(g.unlocked, 2)
  command(g, 'unlock padlock')
  assert.equal(g.unlocked, 3)
  command(g, 'west, press ' + projection(g).reverse().join(' '))
  assert.equal(g.at, 'west')
  assert.equal(g.outcome, '')
})
test('legacy outdoor saves return inside with the keeper, missing loot and receipts intact', () => {
  const g = begin(5)
  g.estate = 1
  delete g.unlocked
  const old = g.hint['cutter jaws']
  const box = g.rooms[old].objects.find((o) => o.stash.includes('cutter jaws'))
  box.stash = []
  g.rooms.garage = { objects: [{ stash: ['maintenance tool'] }], loose: [] }
  g.hint['maintenance tool'] = 'garage'
  delete g.hint['cutter jaws']
  const job = g.field.jobs['cutter jaws']
  g.field.jobs['maintenance tool'] = job
  delete g.field.jobs['cutter jaws']
  const receipt = g.rooms[job.id].objects[0]
  receipt.clue = 'maintenance tool'
  receipt.note = 'maintenance tool — Garage, toolbox.'
  g.field.leads['maintenance tool'] = { id: 'garage', exact: true, label: 'toolbox' }
  g.field.track = 'maintenance tool'
  g.at = 'garage'
  g.seen.garage = { doors: {} }
  g.keeper.at = 'garage'
  g.keeper.lead = { id: 'garage' }
  g.bag = ['gate key']
  g.rooms[g.hint['brass key']].objects.find((o) => o.stash.includes('brass key')).stash = []
  migrate(g)
  assert.equal(g.at, 'lobby')
  assert.ok(!g.rooms.garage && !g.seen.garage)
  assert.ok(g.rooms[g.keeper.at])
  assert.equal(g.keeper.lead, null)
  assert.deepEqual(g.bag, ['brass key'])
  assert.equal(g.field.track, 'cutter jaws')
  const dest = g.rooms[g.field.leads['cutter jaws'].id]
  assert.ok(dest.objects[0].stash.includes('cutter jaws'))
  assert.ok(receipt.note.includes(dest.name))
  assert.equal(receipt.clue, 'cutter jaws')
  assert.deepEqual(migrate(structuredClone(g)), g)
})
