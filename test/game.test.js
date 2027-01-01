import { projection } from '../src/entrance.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, command } from '../src/game.js'
import { room, route, name, items, door } from '../src/world.js'
import { plan, noise } from '../src/keeper.js'

const last = (g) => g.log.at(-1).text
function quietHotel(seed = 1) {
  const g = start(seed)
  g.keeper.next = 1e7
  g.keeper.at = 'offstage'
  // Keep a real location for acoustic propagation, but no active opponent.
  g.rooms.offstage = { name: 'Offstage', links: [], floor: 1 }
  g.eventAt = 1e7
  return g
}
function visit(g, id) {
  for (let n = 0; g.at !== id && n < 30; n++) {
    const step = route(g, g.at, id).first
    command(g, 'go to ' + name(g, step))
    assert.equal(g.at, step, last(g))
  }
  assert.equal(g.at, id)
}

test('500 seeds have reachable objectives, consistent doors and leads', () => {
  for (let seed = 0; seed < 500; seed++) {
    const g = start(seed)
    assert.equal(Object.keys(g.rooms).length, 224)
    const seen = new Set(['lobby'])
    for (const id of seen)
      for (const next of room(g, id).links) {
        assert.ok(room(g, next).links.includes(id))
        seen.add(next)
      }
    assert.equal(seen.size, 224)
    assert.deepEqual(
      Object.values(g.rooms)
        .flatMap((r) => r.objects.flatMap((o) => o.stash))
        .sort(),
      Object.keys(items).sort(),
    )
    for (const [item, id] of Object.entries(g.hint)) {
      assert.ok(room(g, id).objects.some((o) => o.stash.includes(item)))
      assert.ok(room(g, g.field.jobs[item].id).objects[0].note.includes(item + ' — ' + name(g, id)))
    }
  }
})

test('can open the lobby doors with only commands across 30 layouts, opponent isolated', () => {
  for (let i = 0; i < 30; i++) {
    const g = quietHotel(i)
    command(g, 'read register')
    for (const [item, id] of Object.entries(g.hint)) {
      visit(g, id)
      command(g, 'search room, take all')
      assert.ok(g.bag.includes(item), last(g))
    }
    visit(g, 'lobby')
    command(g, 'drop prism, escape')
    assert.equal(g.outcome, '')
    command(g, 'take prism, escape, press ' + projection(g).reverse().join(' '))
    assert.equal(g.outcome, 'won', last(g))
    assert.equal(g.unlocked, 3)
  }
})

test('an actual unmodified run can be won', () => {
  let won = 0
  for (let seed = 0; seed < 50 && !won; seed++) {
    const g = start(seed)
    command(g, 'read register')
    for (const id of [...Object.values(g.hint), 'lobby']) {
      for (let step = 0; g.at !== id && !g.threat && step < 30; step++)
        command(g, name(g, route(g, g.at, id).first))
      if (g.threat) break
      if (id === 'lobby') command(g, 'escape, press ' + projection(g).reverse().join(' '))
      else {
        const obj = room(g).objects.find((o) => o.stash.length)
        command(g, 'search ' + obj.label)
        command(g, 'take all')
      }
    }
    if (g.outcome === 'won') won++
  }
  assert.equal(won, 1)
})

test('time stays still for unknown input, notes and inventory', () => {
  const g = start(12)
  for (const c of [
    'help',
    'notes',
    'status',
    'inventory',
    'fly to moon',
    'recall',
    'where am i',
    'exits',
    'map',
    'seed',
  ])
    command(g, c)
  assert.equal(g.time, 0)
  assert.equal(g.at, 'lobby')
})

test('context, master key, light, hiding and a return trip', () => {
  const g = quietHotel()
  command(g, 'go to west stairs, upstairs')
  command(
    g,
    'use my master key on the door to room 201, enter, close the door and turn off the lights',
  )
  assert.equal(g.at, '201')
  assert.equal(door(g, 'w2', '201').state, 'closed')
  assert.equal(room(g).lit, false)
  command(g, 'turn on light, examine wardrobe, open it, get inside')
  assert.equal(g.hiding, 'wardrobe')
  command(g, 'come out then leave room')
  assert.equal(g.at, 'w2')
  assert.equal(door(g, 'w2', '201').state, 'open')
  command(g, 'let myself into room 201')
  assert.equal(g.at, '201')
})

test('resuming the serialized state preserves the next events and text', () => {
  const g = start(42)
  command(g, 'read register, call 302')
  const clone = JSON.parse(JSON.stringify(g))
  for (const c of ['look', 'listen', 'west', 'up', 'peek 201', 'enter 201', 'wait 30', 'status']) {
    command(g, c)
    command(clone, c)
    assert.equal(JSON.stringify(g), JSON.stringify(clone))
  }
})

test('sound, doors, false leads and patience constrain the keeper', () => {
  const g = start(2),
    k = g.keeper
  k.at = 'w2'
  noise(g, '201', 2)
  assert.equal(k.lead, null)
  door(g, 'w2', '201').state = 'open'
  noise(g, '201', 2)
  assert.equal(k.lead.id, '201')
  plan(g)
  assert.equal(k.mode, 'wait')
  assert.equal(k.to, null)
  g.time += 160
  plan(g)
  assert.equal(k.lead, null)
  assert.equal(k.mode, 'routine')
  assert.ok(!k.to || room(g, k.at).links.includes(k.to))
})

test('stalking moves one link at a time and ignores unobserved position', () => {
  const g = start(9),
    k = g.keeper
  k.at = 'w3'
  k.lead = { id: 'office', time: 0, source: 'sound' }
  const other = structuredClone(g)
  other.at = 'club'
  plan(g)
  plan(other)
  assert.deepEqual(k, other.keeper)
  assert.equal(k.mode, 'stalk')
  assert.ok(room(g, k.at).links.includes(k.to))
})

test('phone creates a physical distraction away from the player', () => {
  const g = start(24)
  Object.assign(g.keeper, { at: 'w3', next: 20 })
  command(g, 'call 301')
  assert.equal(g.keeper.lead, null)
  command(g, 'wait 5')
  assert.equal(g.keeper.lead.id, '301')
  assert.equal(g.at, 'lobby')
})

test('arrival interrupts a search and cancels all later commands', () => {
  const g = start(14)
  Object.assign(g.keeper, { at: 'office', to: 'lobby', next: 4 })
  command(g, 'search room, take all, enter office')
  assert.equal(g.time, 4)
  assert.equal(g.at, 'lobby')
  assert.equal(g.threat, true)
  assert.deepEqual(g.notes, [])
  assert.equal(room(g).objects[0].open, false)
  command(g, 'run')
  assert.equal(g.threat, false)
  assert.notEqual(g.at, 'lobby')
})

test('an unseen hidden player can wait and peek without being discovered', () => {
  const g = start(11)
  Object.assign(g.keeper, { at: 'office', to: 'lobby', next: 6 })
  command(g, 'hide, wait 30')
  assert.equal(g.hiding, 'counter')
  assert.equal(g.threat, false)
  assert.equal(g.time, 6)
  command(g, 'peek')
  assert.match(last(g), /waiting|groundskeeper/)
  command(g, 'come out')
  assert.equal(g.threat, true)
  for (let i = 0; i < 3; i++) command(g, 'wait')
  assert.equal(g.outcome, 'dead')
})

test('a warning prevents a queued step into an ambush', () => {
  const g = start(8)
  Object.assign(g.keeper, { at: 'office', mode: 'wait', next: 40 })
  command(g, 'peek office, enter office')
  assert.equal(g.at, 'lobby')
})

test('every exit and interactive object has a placement, including restored v1 rooms', async () => {
  const { furnish } = await import('../src/world.js')
  for (let seed = 0; seed < 12; seed++) {
    const g = start(seed)
    for (const r of Object.values(g.rooms)) {
      assert.deepEqual(Object.keys(r.layout.portals).sort(), [...r.links].sort())
      const spots = new Set()
      for (const id of r.links) {
        const [side, offset] = r.layout.portals[id]
        assert.ok(Math.abs(offset) + 0.78 <= (side % 2 ? r.layout.length : r.layout.width) / 2)
        spots.add([side, offset].join())
      }
      assert.equal(spots.size, r.links.length)
      for (const {
        pos: [x, z, a],
      } of r.objects)
        assert.ok(
          Math.abs(x) < r.layout.width / 2 &&
            Math.abs(z) < r.layout.length / 2 &&
            Number.isFinite(a),
        )
    }
    const saved = JSON.parse(JSON.stringify(g))
    delete saved.view
    for (const r of Object.values(saved.rooms)) delete r.layout
    furnish(saved)
    assert.deepEqual(saved.view, g.view)
    assert.equal(saved.rng, g.rng)
    assert.deepEqual(saved.rooms, g.rooms)
  }
})

test('directions do not move the player, and every instruction can be typed', () => {
  const g = quietHotel(194)
  for (const id of ['532', 's52', 'lobby', 's25', 's14', '207', 'p43']) {
    const time = g.time
    command(g, 'route to ' + name(g, id))
    assert.equal(g.time, time)
    for (const step of last(g).split(' — ')[1].split(' → ')) command(g, step)
    assert.equal(g.at, id)
  }
})

test('camera turns, closeups, hidden views and darkness follow resolved actions', () => {
  const g = quietHotel()
  command(g, 'west,up,201,look right')
  assert.equal(g.view.turn, 1)
  command(g, 'look behind me')
  assert.equal(g.view.turn, 3)
  command(g, 'look left')
  assert.equal(g.view.turn, 2)
  command(g, 'examine wardrobe')
  assert.equal(g.view.object, 'wardrobe')
  command(g, 'hide inside wardrobe,peek')
  assert.equal(g.view.peek, '201')
  command(g, 'come out,close door')
  assert.equal(g.view.door, 'w2')
  assert.equal(door(g, '201', 'w2').state, 'closed')
  command(g, 'peek through peephole')
  assert.equal(g.view.peek, 'w2')
  command(g, 'turn off lights')
  assert.equal(room(g).lit, false)
  assert.equal(g.view.peek, undefined)
  command(g, 'close eyes')
  assert.ok(g.view.closed)
  command(g, 'open eyes,turn on light,leave')
  assert.deepEqual(g.view, { turn: 0 })
})

test('lift connects service passages and rings within earshot at the destination', () => {
  const g = start(6)
  g.keeper.at = 'p53'
  g.keeper.next = 100
  command(g, 'east, ride lift to 5')
  assert.equal(g.at, 'p53')
  assert.equal(g.lift.floor, 5)
  assert.equal(g.keeper.lead.id, 'p53')
  assert.ok(g.threat)
  const safe = quietHotel(3)
  command(safe, 'east,ride lift to 3, take elevator to 0')
  assert.equal(safe.at, 'basement')
  assert.equal(safe.lift.floor, 0)
})
