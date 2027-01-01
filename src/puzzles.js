import { room, edge, door } from './world.js?v=14'
import { noise } from './keeper.js?v=14'
import { shape, exitTo, distance } from './navigation.js?v=14'

export const supplies = [
  'bandage',
  'batteries',
  'glass bottle',
  'alarm clock',
  'door wedge',
  'energy drink',
  'painkillers',
  'spare fuse',
]
export const letters = [
  'The register has my signature on every page. I checked in an hour ago.',
  'I nailed the service door shut. Tonight the nails are on my side.',
  'He waits beside the door. I could see the toes of his shoes in the mirror opposite.',
  'There are three of us on this shift. The time clock punched four cards.',
  'The bell rang in a room I had just emptied. I left the pillows on the floor.',
  'Someone has moved the little brass numbers again.',
  'They told me to count doors. I lost count before breakfast.',
  'I found a stamp on my pillow. It said RETURN TO RECEPTION.',
  'The bath was still warm. The guest died here in March.',
  'The window looks into another bedroom. Tonight they closed their curtains.',
  'Staff can cross between wings. Never follow them through the narrow doors.',
  'I hear him best when I stop moving.',
  'Throw glass through an open doorway. Give him something else to listen for.',
  'The green lamps mean sanctuary. He stops there.',
  'He watched me crawl into the wardrobe. I had to climb right out again.',
  'The clocks stopped together. Every last one except the alarm beside my bed.',
  'The porter asked which year I wanted to get off at.',
  'I keep leaving myself notes. Someone keeps correcting my handwriting.',
  'The carpets are changed nightly. The stains keep coming through.',
  'I heard the lift arrive six times. There is no shaft behind those doors.',
  'Breakfast for one. Seven forks. No chairs.',
  'There was a light beneath every door until I knocked.',
  'I have been painting this corridor for seventeen weeks.',
  'My husband is still in the lobby. Please tell him to wait.',
  'The staff photographs are all of one man, taken from behind.',
  'They charge by the door now. I cannot afford another night.',
  'The morning papers are blank except for the obituaries.',
  'The switchboard lit up with the number of an empty chair.',
  'The brass key is warm when he is nearby. Or perhaps it is just my hand.',
  'They asked me to stop describing the sky to the other guests.',
  'The last train left yesterday. I can still hear its brakes in the pipes.',
  'Something in the wardrobe knocked twice. I knocked back.',
  'Three left shoes, polished and waiting. I locked the door.',
  'I can smell the swimming pool beneath the carpet.',
  'The new boy brought me my own suitcase from lost property.',
  'No one remembers ordering the piano. No one wants it moved.',
  'The clerk has gone home. He left his shadow at the desk.',
  'The mints taste of salt. I put mine back.',
  'There was a baby monitor in the drawer. I could hear myself breathing.',
  'The mirrors are covered on the staff side. Leave them that way.',
]
export function puzzle(s, pick, recent, intensity) {
  const ids = [...s.sides],
    steps = []
  const take = () => ids.splice(ids.indexOf(pick(ids)), 1)[0]
  const step = (title, part, note) => {
    const id = take()
    steps.push({ id, title, part, note })
    return id
  }
  const easy = ['key', 'fuse', 'valve']
  const medium = [
    'safe',
    'clock',
    'guest',
    'emblems',
    'breaker',
    'tools',
    'prism',
    'telephone',
    'weights',
  ]
  const hard = ['security', 'generator', 'archive']
  const choices = (
    s.kind === 'simple'
      ? easy
      : s.kind === 'complex'
        ? hard
        : medium.concat(intensity > 2 ? hard : [])
  ).filter((t) => !recent.includes(t))
  const free = s.safe || s.kind === 'passage'
  const type = free ? 'passage' : s.n === 1 ? 'key' : pick(choices)
  const digit = () => pick([1, 2, 3, 4, 5, 6, 7, 8, 9])
  const code = Array.from({ length: 4 }, digit).join('')
  const symbols = ['Moon', 'Rose', 'Crown', 'Eye']
  const order = Array.from({ length: 3 }, () => pick(symbols))
  let text = '',
    answer = [],
    buttons = [],
    title = 'Unlock passage'
  const part = (name) => step('Take ' + name, name)
  const panel = (name, keys, sequence) => {
    title = name
    buttons = keys
    answer = sequence
  }
  switch (type) {
    case 'passage':
      text = s.safe
        ? 'Sanctuary. You can rest here. A bandage is in the suitcase.'
        : 'The way ahead is open. Search the side rooms for supplies or keep moving.'
      break
    case 'key':
      text = 'Find the brass key and open the numbered door at the far end of the red carpet.'
      part('brass key')
      break
    case 'fuse':
      text = 'One fuse is missing. Recover a replacement for the exit panel.'
      part('porcelain fuse')
      title = 'Fit fuse'
      break
    case 'valve':
      text = 'Pressure lock. Shut the supply valve before opening the exit.'
      step('Shut supply valve')
      break
    case 'tools':
      text = 'The pull handle has snapped. Bring both parts to the door.'
      part('spindle')
      part('handle')
      title = 'Assemble handle'
      break
    case 'weights': {
      const a = digit(),
        b = digit()
      text = 'Balance the lift. Enter the total weight of the two cases in kilos.'
      step('Read freight tag', null, 'Case A · ' + a + ' kg')
      step('Read freight tag', null, 'Case B · ' + b + ' kg')
      panel('Counterweight · kg', '0123456789'.split(''), String(a + b).split(''))
      break
    }
    case 'guest': {
      const names = ['Reed', 'Bell', 'Price', 'Snow']
      const a = pick(names),
        b = pick(names.filter((x) => x !== a))
      const checkins = names.filter((x) => x !== a && x !== b)
      checkins.splice(pick([0, 1, 2]), 0, a, b)
      text =
        'The guest immediately after ' + a + ' holds the release. Select their surname at the exit.'
      step('Read arrivals', null, 'Check-in order\n' + checkins.join(' → '))
      panel('Guest register', names, [b])
      break
    }
    case 'clock': {
      const h = digit(),
        m = pick(['00', '15', '30', '45'])
      text = 'Set the service clock a quarter hour after the last delivery.'
      step('Read delivery slip', null, 'Last delivery · ' + h + ':' + m)
      panel(
        'Clock · H MM',
        '0123456789'.split(''),
        (String(h + Number(m === '45')) + String((+m + 15) % 60).padStart(2, '0')).split(''),
      )
      break
    }
    case 'emblems':
      text = 'The stained glass faces out. Press the emblems in reverse order.'
      step('Read window sketch', null, order.join(' · '))
      panel('Glass seal', symbols, order.reverse())
      break
    case 'breaker': {
      const switches = ['A', 'B', 'C', 'D'],
        off = pick(switches)
      text = 'Restore the three good circuits in alphabetical order. Skip the burnt line.'
      step('Inspect wiring', null, 'Burnt line · ' + off)
      panel(
        'Breaker bank',
        switches,
        switches.filter((x) => x !== off),
      )
      break
    }
    case 'prism':
      text = 'Illuminate the plate, then repeat its pattern. A dead torch has one emergency flash.'
      step('Illuminate etching', null, order.join(' · '))
      panel('Prism seal', symbols, order)
      break
    case 'telephone':
      text = 'Answer the ringing telephone. Dial the extension at the exit.'
      step('Answer telephone', null, '“Transfer me to ' + code + '.”')
      panel('Switchboard', '0123456789'.split(''), code.split(''))
      break
    case 'safe':
      text = 'Find the safe combination. The release is inside the wall safe.'
      step('Read safe slip', null, 'Night combination · ' + code)
      panel('Wall safe', '0123456789'.split(''), code.split(''))
      break
    case 'archive':
      text = 'Recover both halves of the record. Enter the digits from page one, then page two.'
      step('Read torn record', null, 'Page two · ' + code.slice(2))
      step('Read torn record', null, 'Page one · ' + code.slice(0, 2))
      panel('Archive lock', '0123456789'.split(''), code.split(''))
      break
    case 'generator':
      text = 'Install the starter and fuel at the generator, then follow the ignition sequence.'
      part('starter')
      part('fuel')
      step('Read ignition plate', null, order.join(' · '))
      panel('Ignition', symbols, order)
      break
    case 'security':
      text =
        'Find a security badge and restore power to the terminal. Enter the PIN printed on the badge.'
      step('Collect security badge', 'badge', 'Security · ' + code)
      step('Restore power')
      panel('Security terminal', '0123456789'.split(''), code.split(''))
      break
  }
  return {
    type,
    text,
    steps,
    title,
    answer,
    buttons,
    free,
    value: free ? 0 : easy.includes(type) ? 25 : hard.includes(type) ? 100 : 50,
    index: 0,
  }
}
export const current = (g) => g.sections[g.depth]
export function objective(g) {
  const s = current(g),
    q = s.task,
    t = q.steps[q.index]
  if (!q.read && !q.free) return { id: s.entry, title: 'Read shift note' }
  if (t) return { id: t.id, title: t.title }
  if (s.out && (q.done || q.free))
    return { id: g.sections[s.n + 1].entry, title: room(g, s.out).name, gate: true }
  return { id: s.exit, title: q.done || q.free ? 'Next section' : q.title, gate: true }
}
// Player directions never use a service-only connection.
export function guidance(g) {
  const goal = objective(g)
  if (g.at === goal.id) {
    const at = goal.gate
      ? exitTo(g, g.at, current(g).out || g.sections[g.depth + 1].entry)
      : shape(g, g.at).objects[0]
    return { ...at, title: goal.title }
  }
  const queue = [{ id: g.at }],
    seen = new Set([g.at])
  for (const { id, first } of queue)
    for (const to of room(g, id).links) {
      if (seen.has(to) || door(g, id, to)?.staff) continue
      seen.add(to)
      const next = first || to
      if (to === goal.id) return { ...exitTo(g, g.at, next), title: room(g, next).name }
      queue.push({ id: to, first: next })
    }
  throw Error('No route to ' + goal.id)
}
export function read(g, title, body) {
  const n = room(g).section
  const entry = { n, title, body }
  if (!g.notes.some((a) => a.n === n && a.title === title && a.body === body)) {
    g.notes.push(entry)
    g.documents++
    g.score += 15
  }
  return entry
}
export function unlock(g, keys = []) {
  const s = current(g),
    q = s.task,
    d = door(g, s.exit, s.out || g.sections[s.n + 1].entry)
  if (
    g.at !== s.exit ||
    distance(g.walk, exitTo(g, s.exit, s.out || g.sections[s.n + 1].entry)) > 2.1 ||
    q.done ||
    q.index < q.steps.length
  )
    return false
  if (keys.join('|') !== q.answer.join('|')) {
    noise(g, g.at, 4)
    g.walk.effect = 'chain'
    return false
  }
  q.done = true
  d.state = 'open'
  g.walk.swing = { from: g.at, id: s.out || g.sections[s.n + 1].entry, time: g.walk.clock }
  g.walk.effect = 'door'
  g.walk.revision++
  noise(g, g.at, 6)
  return true
}
export function handle(g, t) {
  const r = room(g),
    s = g.sections[r.section],
    q = s.task,
    p = g.walk,
    o = t.o
  const say = (message) => {
    p.notice = message
    p.noticeTime = 4
  }
  p.revision++
  if (t.d?.staff) {
    say('Staff only. No handle on this side.')
    return
  }
  if (t.d?.state === 'locked') {
    if (q.index < q.steps.length) {
      say(q.text)
      return
    }
    if (q.buttons.length) return { panel: q }
    if (unlock(g)) say('The lock releases.')
    return
  }
  if (t.kind === 'clear') {
    delete g.field.blocked[edge(g.at, t.to)]
    say('Passage cleared.')
    return
  }
  if (!o) return
  if (o.role === 'brief') {
    q.read = true
    return read(
      g,
      'Night shift · ' + s.n,
      q.text +
        (q.steps.length
          ? '\n\n' + q.steps.map((a) => room(g, a.id).name + ' — ' + a.title).join('\n')
          : ''),
    )
  }
  if (o.role === 'task') {
    // Independent parts may be recovered in either order.
    const at = q.steps.findIndex((a) => a.id === g.at)
    if (at > q.index && ['tools', 'archive', 'weights', 'generator', 'security'].includes(q.type)) {
      const [found] = q.steps.splice(at, 1)
      q.steps.splice(q.index, 0, found)
    }
    const step = q.steps[q.index]
    if (step?.id !== g.at) {
      say(o.done ? 'Already collected.' : 'First · ' + objective(g).title)
      return
    }
    if (q.type === 'prism' && !g.light && g.field.charge > 0) {
      say('Switch on the flashlight.')
      return
    }
    q.read = true
    q.index++
    o.open = true
    o.done = true
    o.stash = []
    p.pull = { id: g.at, index: t.index, time: p.clock }
    if (step.title === 'Restore power') for (const id of s.ids) room(g, id).lit = true
    const loud = (!step.note && !step.part) || q.type === 'telephone'
    noise(g, g.at, loud ? 6 : 2)
    p.effect = loud ? 'chain' : 'key'
    if (step.note) return read(g, r.name, step.note)
    say(step.part ? 'Collected ' + step.part + '.' : 'Mechanism engaged.')
    return
  }
  if (o.role === 'letter') {
    if (!o.done) {
      g.score += 25
      o.done = true
    }
    return read(g, r.name, o.note)
  }
  if (o.open && o.stash.length) {
    if (g.field.kit.length >= 4) return say('Pockets full. Use or discard a supply.')
    const item = o.stash.pop()
    g.field.kit.push(item)
    p.effect = 'key'
    say('Took ' + item + '.')
    return
  }
  o.open = !o.open
  p.effect = 'drawer'
  p.pull = { id: g.at, index: t.index, time: p.clock }
  noise(g, g.at, 1)
  if (o.open) say(o.stash[0] || (o.label === 'wardrobe' ? 'Empty. You can hide here.' : 'Empty.'))
}
export function consume(g, item) {
  const f = g.field,
    p = g.walk,
    i = f.kit.indexOf(item)
  if (i < 0) return 'No supplies.'
  if (item === 'bandage') {
    if (!g.injury) return 'Already healthy.'
    g.injury--
  } else if (item === 'batteries') f.charge += 150
  else if (item === 'energy drink') {
    p.stamina = 1
    p.tired = false
  } else if (item === 'painkillers') p.boost = p.clock + 45
  else if (item === 'alarm clock') {
    if (f.alarm) return 'An alarm is already ticking.'
    f.alarm = { id: g.at, when: g.time + 8 }
  } else if (item === 'spare fuse') {
    const q = current(g).task
    if (q.type !== 'fuse' || q.index) return 'No broken fuse here.'
    q.index = 1
    q.read = true
  } else {
    const e = shape(g, g.at).exits.find(
      (e) => e.d && !e.d.staff && distance(e, p) < 2.2 && e.d.state !== 'locked',
    )
    if (!e) return 'Stand beside a door.'
    if (item === 'door wedge') {
      if (e.d.gate) return 'Use on a side door.'
      e.d.state = 'closed'
      f.blocked[edge(g.at, e.to)] = { from: g.at, kind: 'wedge' }
    } else {
      if (e.d.state !== 'open') return 'Open the door first.'
      noise(g, e.to, 8)
      p.effect = 'chain'
    }
  }
  f.kit.splice(i, 1)
  p.revision++
  return 'Used ' + item + '.'
}
