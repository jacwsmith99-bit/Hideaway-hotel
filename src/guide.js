import { entryNote, lockStatus, nextLock } from './entrance.js?v=10'
import { viewpoints } from './estate.js?v=10'
import { room, name, items, door, route, list, random, edge } from './world.js?v=10'
import { noise, sound } from './keeper.js?v=10'

const needs = Object.keys(items)
const jobs = ['porter', 'electrician', 'cashier', 'mechanic', 'watchman', 'locksmith']
const gear = [
  'bandage',
  'batteries',
  'door wedge',
  'glass bottle',
  'painkillers',
  'telephone wire',
  'pocket mirror',
  'hotel directory',
]
export const cameras = ['west', 'east', 'w2', 'e2', 'w3', 'e3', 'w4', 'e4', 'w5', 'e5']
const investigate = ['answer phone', 'tune tv', 'check bathroom', 'read slip']
const floorName = (f) => (f === 0 ? 'Basement' : f === 6 ? 'Attic' : 'Floor ' + f)
export function location(g) {
  const r = room(g)
  return (r.name === 'Basement' ? 'Lower level' : floorName(r.floor)) + ' · ' + r.name
}
function remember(g, text) {
  if (text && !g.notes.includes(text)) g.notes.push(text)
  return text
}

// Side content has its own random stream. Restoring or opening a notebook
// must never change the keeper's next decision.
export function prepare(g, fresh = false) {
  if (g.field) return
  const rng = { rng: (g.seed ^ 0x4738) >>> 0 },
    pick = (a) => a[Math.floor(random(rng) * a.length)]
  const f = (g.field = {
    key: !fresh,
    leads: {},
    jobs: {},
    kit: [],
    blocked: {},
    charge: 180,
    code: 1000 + Math.floor(random(rng) * 9000),
    outages: {},
    observations: [],
    track: '',
  })
  const ids = Object.keys(g.rooms).filter((x) => /^\d+$/.test(x) && x !== '204')
  const pool = ids.filter((id) => !Object.values(g.hint).includes(id))
  needs.forEach((item, i) => {
    const id = pick(pool)
    pool.splice(pool.indexOf(id), 1)
    const source = room(g, id).objects[0]
    const dest = g.hint[item]
    if (!dest) return
    const label = room(g, dest).objects.find((o) => o.stash.includes(item))?.label
    f.jobs[item] = { id, label }
    source.clue = item
    source.note =
      'The ' +
      jobs[i] +
      '’s receipt. “' +
      item +
      ' — ' +
      name(g, dest) +
      (label ? ', ' + label : '') +
      '.”'
  })
  for (const [id, r] of Object.entries(g.rooms)) {
    for (const o of r.objects)
      if (o.note && !o.clue) {
        const slip = needs.find((item) => o.note.includes('Left the ' + item + ' in'))
        if (slip) o.clue = slip
        if (o.clue && o.searched) reveal(g, o.clue)
      }
    if (ids.includes(id)) {
      if (random(rng) < 0.55) pick(r.objects).bonus = pick(gear)
      if (random(rng) < 0.21) r.incident = Math.floor(random(rng) * investigate.length)
      if (random(rng) < 0.12 && r.incident !== 0) r.broken = true
    }
    for (const item of r.loose) f.leads[item] = { id, dropped: true }
  }
  const desk = room(g, 'lobby').objects[0]
  if (!fresh && desk.searched) {
    for (const item of needs) reveal(g, item)
    f.track = needs.find((item) => !g.bag.includes(item)) || ''
  }
  desk.note =
    'Last check-in — night manager, Room 204. “If I’m gone, take the master key from the rack. My shift book is in the bedside drawer.”'
  room(g, '204').text =
    'The manager’s bed is cold. A torn page sticks out of the bedside drawer. Someone has wedged a chair under the bathroom handle.'
  room(g, '204').objects[0].note = entryNote
  room(g, '204').objects[1].bonus = 'door wedge'
  room(g, 'luggage').objects[1].bonus = 'hotel directory'
  room(g, 'office').objects[1].bonus = 'batteries'
  room(g, 'workshop').objects[0].bonus = 'cabinet key'
  for (const [i, id] of ['207', '308', '409', '510'].entries()) {
    room(g, id).incident = i
    room(g, id).broken = false
  }
  if (fresh) g.keeper.next = 65
}
function reveal(g, item) {
  const f = g.field,
    job = f.jobs[item]
  if (!job || f.leads[item]?.dropped) return
  f.leads[item] = { id: g.hint[item], label: job.label, exact: true }
}
function clue(g) {
  const item = needs.find(
    (x) =>
      g.field.jobs[x] &&
      !g.bag.includes(x) &&
      !g.field.leads[x]?.exact &&
      !g.field.leads[x]?.dropped,
  )
  if (!item) return 'An old receipt matches your notes.'
  reveal(g, item)
  return remember(g, 'Receipt — ' + item + ' · ' + details(g, item))
}
export function discovery(g, o) {
  const f = g.field,
    out = []
  if (g.at === 'lobby' && o === room(g).objects[1] && !f.key) {
    f.key = true
    out.push('You pocket the master key. It opens every guest room.')
  }
  if (o.clue) {
    reveal(g, o.clue)
  }
  if (g.at === '204' && o === room(g).objects[0] && !f.book) {
    f.book = true
    for (const item of needs) {
      const job = f.jobs[item]
      if (job && !f.leads[item])
        f.leads[item] = { id: job.id, label: 'bedside drawer', receipt: true }
    }
    const first = needs
      .filter((x) => !g.bag.includes(x) && f.leads[x]?.receipt)
      .sort((a, b) => route(g, g.at, g.hint[a]).cost - route(g, g.at, g.hint[b]).cost)[0]
    if (first) {
      reveal(g, first)
      f.track = first
      out.push('A marked receipt — ' + first + ' · ' + details(g, first) + '.')
    }
    out.push(
      'You copy the six loans into your notebook. Check the staff drawers for the missing receipts.',
    )
  }
  for (const item of o.stash) f.leads[item] = { id: g.at, label: o.label, exact: true }
  if (o.bonus) {
    f.kit.push(o.bonus)
    out.push(
      'Pocketed — ' +
        o.bonus +
        '.' +
        (o.bonus === 'cabinet key' ? ' The tag reads “Basement supplies”.' : ''),
    )
    delete o.bonus
  }
  return out.join('\n')
}
export function observe(g, diff) {
  const f = g.field,
    r = room(g)
  if (r.trace) {
    diff.push(r.trace)
    delete r.trace
  }
  for (const d of diff) {
    const entry = r.name + ' — ' + d
    if (!f.observations.includes(entry)) f.observations.push(entry)
  }
  f.observations = f.observations.slice(-12)
}
export function details(g, item) {
  const lead = g.field.leads[item]
  if (!lead) return 'No lead yet'
  return (
    (lead.receipt ? jobs[needs.indexOf(item)] + '’s receipt · ' : '') +
    name(g, lead.id) +
    (lead.label ? ' · ' + lead.label : '')
  )
}
export function notebook(g) {
  const f = g.field
  return [
    'Lobby doors  ·  ' + g.bag.length + ' / 6',
    ...needs.map((x) => (g.bag.includes(x) ? '✓ ' + x : '○ ' + x + ' — ' + details(g, x))),
    !f.book
      ? 'Night manager · Room 204 · bedside drawer'
      : 'Return to the lobby doors between the twin stairs.',
    lockStatus(g),
    ...f.observations,
    ...g.notes,
  ]
    .filter(Boolean)
    .join('\n')
}
export function supplies(g) {
  const f = g.field
  return (
    (f.kit.length ? '\nSupplies — ' + list(f.kit) + '.' : '') +
    (g.bag.includes('flashlight')
      ? '\nFlashlight — ' + f.charge + 's of light. Emergency flash reserved for the prism.'
      : '')
  )
}
export function searched(g, id) {
  return room(g, id).objects.every((o) => o.searched)
}
export function goal(g) {
  const f = g.field
  if (g.bag.length === 6) return { id: 'lobby', label: 'Front doors', action: 'escape' }
  if (
    !f.book &&
    (!f.track ||
      (g.bag.includes(f.track) && !needs.some((item) => f.leads[item] && !g.bag.includes(item))))
  ) {
    if (g.at === 'lobby' && !room(g).objects[0].searched)
      return { id: 'lobby', label: 'Night register', action: 'read register' }
    if (g.at === 'lobby' && !f.key)
      return { id: 'lobby', label: 'Master key', action: 'take master key' }
    return { id: '204', label: 'Night manager', action: 'search bedside drawer' }
  }
  const pending = needs.filter((x) => !g.bag.includes(x) && f.leads[x])
  const item = pending.includes(f.track)
    ? f.track
    : pending.find((x) => !f.leads[x].receipt) || pending[0]
  if (!item) return { id: '204', label: 'Shift book', action: 'search bedside drawer' }
  const lead = f.leads[item]
  return {
    id: lead.id,
    label: item + (lead.receipt ? ' receipt' : ''),
    action: lead.label ? 'search ' + lead.label : 'search room',
  }
}
export function knownPath(g, id) {
  if (!g.seen[id]) return
  const queue = [[g.at]],
    visited = new Set([g.at])
  for (const path of queue) {
    const last = path.at(-1)
    if (last === id) return path.slice(1)
    for (const x of room(g, last).links)
      if (!visited.has(x) && g.seen[x]) {
        visited.add(x)
        queue.push([...path, x])
      }
  }
}
function hasDirectory(g) {
  return room(g).layout.stair || g.at === 'lobby' || g.field.kit.includes('hotel directory')
}
export function fixtures(g) {
  const r = room(g),
    id = g.at,
    f = g.field,
    guest = /^\d/.test(id)
  const actions = []
  if (id === 'lobby')
    actions.push('read register', !f.key && 'take master key', 'ring bell', 'call 204')
  for (const spot of Object.keys(viewpoints[id] || {}))
    if (spot !== g.view.spot) actions.push('go to ' + spot)
  if (guest || id === 'office') actions.push(r.broken ? 'repair phone' : 'call reception')
  if (guest) actions.push('set alarm', 'look out window')
  if (r.incident != null) actions.unshift(investigate[r.incident])
  if (id === 'office')
    actions.push('check monitors', 'read appointment book', !f.safe && 'inspect safe')
  if (id === 'basement')
    actions.push(!f.power && 'restore security power', !f.cabinet && 'open supply cabinet')
  if (r.layout.stair) actions.push('toggle breaker')
  if (hasDirectory(g)) actions.push('read directory')
  if (/^p\d3$/.test(id)) actions.push('tune radio')
  if (/^m\d$/.test(id)) actions.push('use vending machine')
  if (['dining', 'lobby'].includes(id)) actions.push('look out window')
  if (r.objects.some((o) => o.label === 'trolley')) actions.push('push cart')
  if (id === 'lobby') actions.push('inspect front doors', nextLock(g) && 'escape')
  return actions.filter(Boolean)
}
export function choices(g) {
  const f = g.field,
    r = room(g),
    id = g.at
  if (g.threat) return ['flee', ...r.links.map((x) => 'run to ' + name(g, x))]
  if (g.hiding) return ['listen', 'peek', 'come out', 'wait 10']
  const see = r.lit || g.light,
    goalNow = goal(g),
    next = goalNow.id !== id && route(g, id, goalNow.id).first
  const visible = r.loose.length || r.objects.some((o) => o.open && o.stash.length)
  const offers = [
    !see &&
      (f.outages[r.floor]
        ? r.layout.stair
          ? 'toggle breaker'
          : g.bag.includes('flashlight') && f.charge
            ? 'use flashlight'
            : false
        : 'turn on lights'),
    see && visible && 'take all',
    see && r.incident != null && investigate[r.incident],
    next ? (f.blocked[edge(g.at, next)] ? 'clear ' : 'go to ') + name(g, next) : goalNow.action,
    id === 'lobby' && !f.key && 'take master key',
    see &&
      id !== 'lobby' &&
      r.objects.find((o) => !o.searched) &&
      'search ' + r.objects.find((o) => !o.searched).label,
    'listen',
    'hide',
    ...fixtures(g),
    ...r.objects.map((o) => 'search ' + o.label),
    'search room',
    ...r.links.filter((x) => door(g, id, x)?.state !== 'locked').map((x) => 'peek ' + name(g, x)),
    ...r.links
      .filter((x) => door(g, id, x)?.state === 'open')
      .map((x) => 'close door to ' + name(g, x)),
    ...r.links
      .filter((x) => door(g, id, x) && f.kit.includes('door wedge'))
      .map((x) => 'wedge ' + name(g, x)),
    ...r.links.filter((x) => f.blocked[edge(id, x)]).map((x) => 'clear ' + name(g, x)),
    ...r.links
      .filter((x) => f.kit.includes('glass bottle'))
      .map((x) => 'throw bottle toward ' + name(g, x)),
    ...r.links
      .filter(
        (x) =>
          f.kit.includes('pocket mirror') &&
          room(g, x).floor === r.floor &&
          (!door(g, id, x) || door(g, id, x).state === 'open'),
      )
      .map((x) => 'mirror ' + name(g, x)),
    ...['bandage', 'painkillers', 'batteries']
      .filter((x) => f.kit.includes(x))
      .map((x) => 'use ' + x),
    g.bag.includes('flashlight') && 'use flashlight',
    'turn ' + (r.lit ? 'off' : 'on') + ' lights',
    'look left',
    'look right',
    'look behind me',
    'look',
    g.pace === 'quiet' ? 'walk normally' : 'walk quietly',
    ...(g.lift.stops.includes(id)
      ? g.lift.stops.map((_, i) => i !== r.floor && 'ride lift to ' + i)
      : []),
  ]
  return [...new Set(offers.filter(Boolean))]
}

export function interact(g, c, act, destination, discover) {
  const f = g.field,
    r = room(g),
    id = g.at,
    kit = f.kit,
    has = (x) => kit.includes(x)
  const consume = (x) => kit.splice(kit.indexOf(x), 1)
  const use = (item, seconds, apply) =>
    has(item)
      ? act(seconds, 0, () => {
          consume(item)
          return apply()
        })
      : 'You need ' + item + '.'
  const sight = (ids) =>
    ids
      .map(
        (x) =>
          name(g, x) +
          ' — ' +
          (!room(g, x).lit
            ? 'too dark'
            : g.keeper.at === x
              ? 'a man standing still'
              : 'no movement'),
      )
      .join('\n')
  if (/^(take|get|grab|pick up) (master )?key$/.test(c) && id === 'lobby')
    return f.key
      ? 'The master key is in your pocket.'
      : act(2, 0, () => {
          g.view = { turn: 0, object: 'key rack' }
          return discover(g, r.objects[1])
        })
  if (!r.lit && !g.light && /^(read |inspect safe|open safe|open supply|look out|mirror )/.test(c))
    return 'Too dark. Find a light first.'
  if (c === 'read directory' || c === 'directory') {
    if (!hasDirectory(g)) return 'Look for a directory at the stairs.'
    return act(2, 0, () =>
      remember(
        g,
        'Directory — ' +
          floorName(r.floor) +
          '\n' +
          Object.values(g.rooms)
            .filter((x) => x.floor === r.floor && x.layout?.stair)
            .map((x) => x.name + ' · ' + list(x.links.map((i) => name(g, i))))
            .join('\n') +
          '\nGuest floors connect through the reading lounge and service passage. The lift runs from East stairs.' +
          (g.walk ? '' : ' Try “route to 204”.'),
      ),
    )
  }
  if (r.incident != null && investigate[r.incident] === c)
    return act(4, 1, () => {
      const i = r.incident
      delete r.incident
      if (i === 2) {
        kit.push('bandage')
        return 'You close the tap. A dry bandage is tucked behind the basin.'
      }
      if (i === 1) {
        noise(g, id, 5)
        return (
          'The screen flares white. A camera feed flickers into focus.\n' +
          sight(['lobby', 'west', 'east'])
        )
      }
      return (i === 0 ? 'A voice reads a name, then hangs up. ' : 'The paper is damp. ') + clue(g)
    })
  if (r.broken && /^(call|dial|phone|ring)\b/.test(c))
    return 'The cord is cut. Try “repair phone” with telephone wire.'
  if (c === 'repair phone')
    return r.broken
      ? use('telephone wire', 6, () => {
          r.broken = false
          return 'The dial tone returns. Try “call reception”.'
        })
      : 'No broken line here.'
  if (c === 'set alarm' && /^\d/.test(id)) {
    if (f.alarm) return 'Another alarm is already set.'
    return act(3, 0, () => {
      f.alarm = { id, when: g.time + 25 }
      return 'The clock will ring in 25 seconds. You have time to leave.'
    })
  }
  if (c === 'look out window' && fixtures(g).includes(c))
    return act(
      2,
      0,
      () =>
        'Rain streaks the glass. In the reflection you can see the nearest passages.\n' +
        sight(r.links.filter((to) => !door(g, id, to) || door(g, id, to).state === 'open')),
      {
        stopIf: () => true,
      },
    )
  if (c === 'tune radio' && /^p\d3$/.test(id))
    return act(5, 2, () => {
      if (r.tuned) return 'Only static now.'
      r.tuned = true
      return 'A porter reads from the lost property log. ' + clue(g)
    })
  if (c === 'use vending machine' && /^m\d$/.test(id)) {
    if (r.empty) return 'The chute is empty.'
    return act(4, 6, () => {
      r.empty = true
      kit.push('glass bottle')
      g.fatigue = 0
      return 'A loud clunk. You drain a soda and keep the glass bottle. Throw it toward an exit to draw attention.'
    })
  }
  if (c === 'toggle breaker' && r.layout.stair) {
    return act(3, 3, () => {
      const off = (f.outages[r.floor] = !f.outages[r.floor])
      for (const x of Object.values(g.rooms))
        if (x.floor === r.floor) {
          if (off) {
            x.priorLight = x.lit
            x.lit = false
          } else x.lit = x.priorLight ?? true
        }
      return (
        floorName(r.floor) +
        (off
          ? ' goes black. Use the breaker at either stairwell to restore power.'
          : ' hums back to life.')
      )
    })
  }
  if (c === 'open supply cabinet' && id === 'basement') {
    if (f.cabinet) return 'The supplies are gone.'
    if (!has('cabinet key'))
      return remember(g, 'Supply cabinet locked. The label says “Return key to workshop bench.”')
    return use('cabinet key', 4, () => {
      f.cabinet = true
      kit.push('telephone wire', 'batteries')
      return 'You take wire and batteries. ' + clue(g)
    })
  }
  if (c === 'restore security power' && id === 'basement')
    return act(6, 3, () => {
      f.power = true
      return 'The security circuit hums. The office monitors should work now.'
    })
  if (id === 'office') {
    if (c === 'check monitors')
      return act(
        3,
        0,
        () =>
          f.power && r.lit
            ? 'A brief feed from the stairwells.\n' + sight(cameras)
            : 'The screens are black. Restore security power in the basement and turn on the office lights.',
        { stopIf: () => true },
      )
    if (c === 'read appointment book')
      return act(3, 0, () =>
        remember(
          g,
          'Manager’s appointment book — “Office safe reset to extension ' + f.code + '.”',
        ),
      )
    if (/^(inspect|open|unlock) safe/.test(c)) {
      if (f.safe) return 'The safe is empty.'
      if ((!c.includes('open') && !c.includes('unlock')) || !c.match(/\d/))
        return 'Four wheels. “Use the new extension.” Check the appointment book, then type “open safe” and four digits.'
      return act(4, 2, () => {
        if (c.split(' ').at(-1) !== String(f.code)) return 'The dial clicks back to zero.'
        f.safe = true
        kit.push('pocket mirror', 'door wedge')
        return 'You pocket a mirror and a door wedge. ' + clue(g)
      })
    }
  }
  if (c === 'use bandage')
    return !g.injury
      ? 'You’re unhurt.'
      : use('bandage', 6, () => {
          g.injury--
          return 'You dress the wound.'
        })
  if (c === 'use painkillers')
    return use('painkillers', 2, () => {
      f.relief = g.time + 90
      return 'For 90 seconds your injuries won’t slow your steps.'
    })
  if (c === 'use batteries')
    return !g.bag.includes('flashlight')
      ? 'Find the flashlight first.'
      : use('batteries', 3, () => {
          f.charge += 180
          return 'Another 180 seconds of light.'
        })
  const match = c.match(
    /^(throw bottle|mirror|wedge|barricade|push cart|clear|remove wedge)\b\s*(.*)$/,
  )
  if (!match) return
  const [, verb, q] = match
  const cart = verb === 'push cart'
  const to = q
    ? destination(g, q)
    : cart
      ? r.links.find((x) => room(g, x).type === 'hall')
      : r.links.filter((x) => door(g, id, x)).length === 1
        ? r.links.find((x) => door(g, id, x))
        : null
  if (!to) return 'Choose an exit by name.'
  const k = edge(id, to),
    d = door(g, id, to)
  if (verb === 'clear' || verb === 'remove wedge') {
    if (!f.blocked[k]) return 'Nothing blocks that exit.'
    return act(2, 1, () => {
      if (f.blocked[k].kind === 'wedge') kit.push('door wedge')
      delete f.blocked[k]
      return 'The way is clear.'
    })
  }
  if (verb === 'throw bottle')
    return use('glass bottle', 2, () => {
      const target = d && d.state !== 'open' ? id : to
      noise(g, target, 6)
      sound(g, target, 'Glass shatters.', 6)
      return target === id
        ? 'The bottle hits the shut door.'
        : 'The bottle sails into ' + name(g, to) + '.'
    })
  if (verb === 'mirror') {
    if (!has('pocket mirror')) return 'You need a pocket mirror.'
    if ((d && d.state !== 'open') || r.floor !== room(g, to).floor)
      return 'The mirror needs an open corner on this floor.'
    return act(1, 0, () => sight([to]), { stopIf: () => g.keeper.at === to })
  }
  if (f.blocked[k]) return 'Already blocked.'
  if (cart) {
    if (
      !r.objects.some((o) => o.label === 'trolley') ||
      Object.values(f.blocked).some((b) => b.from === id && b.kind === 'cart')
    )
      return 'No free cart here.'
    return act(4, 3, () => {
      f.blocked[k] = { kind: 'cart', from: id }
      return (
        'The trolley blocks ' +
        name(g, to) +
        (g.walk ? '. Interact there to clear it.' : '. Use “clear ' + name(g, to) + '” to pass.')
      )
    })
  }
  if (!d) return 'There’s no door there.'
  return use('door wedge', 3, () => {
    d.state = 'closed'
    f.blocked[k] = { kind: 'wedge', from: id }
    if (g.walk) return 'You jam the door. Interact with it again to recover the wedge.'
    return 'You jam the door. It will slow him down. Use “clear ' + name(g, to) + '” to leave.'
  })
}
