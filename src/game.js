import { nextLock, lockStatus, release, trySeal, clue } from './entrance.js?v=11'
import {
  prepare,
  discovery,
  observe,
  interact,
  notebook,
  supplies,
  fixtures,
  knownPath,
  searched,
  details,
} from './guide.js?v=11'
import { viewpoints, facing } from './estate.js?v=11'
import { crossingTime, edge, generate, door, room, name, items, list, route } from './world.js?v=11'
import { tick, audible, noise, encounter, breakAway } from './keeper.js?v=11'

const help = `Read the register, take the master key and find the night manager’s bedside drawer in Room 204. Type “notebook” for leads, “track prism” to follow one or “walk to lobby” to retrace familiar paths. Actions lists usable objects. Try “wedge door”, “set alarm”, “mirror west” or “throw bottle toward west”.

Try “go to mezzanine” in the lobby or “go to stage” in the ballroom. Look left, right, behind or ahead. The service lift runs from the basement and East stairs to each upper service passage. Try “examine desk”, “peek office”, “close eyes” or “route to 312” for directions.

Try “look”, “go to office”, “search desk”, “take prism”, “listen”, “peek”, “hide”, “come out”, “wait 20”, or “run back”. You can use room numbers, too.

Try “read register”, “call 205”, “ring bell”, “turn off lights”, “walk quietly”, “close door”, “search room”, “take all” or “escape”. Join actions with commas or “then”.

Inventory, notes, recall, status, help and menu take no time. The hotel waits while you type.`
const free =
  /^(inventory|inv|i|check pockets|pockets|notes|read notes|recall.*|memory|map|status|time|help|commands|seed|exits|where am i)$/
const guest = (id) => /^\d+$/.test(id)
const dark = (g) => !room(g).lit && !g.light
const paths = (g) =>
  room(g)
    .links.map((x) => {
      const d = door(g, g.at, x)
      return name(g, x) + (d ? ' (' + d.state + ')' : '')
    })
    .join(', ')
const exits = (g) => 'Ways out — ' + paths(g) + '.'
const line = (arr) => arr.filter(Boolean).join('\n\n')
const objects = (g) => room(g).objects
const loose = (g) => [
  ...room(g).loose,
  ...objects(g)
    .filter((o) => o.open)
    .flatMap((o) => o.stash),
]
function describe(g, full = false) {
  const r = room(g),
    last = g.seen[g.at]
  const diff = []
  if (g.hiding) return 'You’re concealed by the ' + g.hiding + '. You can listen, peek or come out.'
  if (last && last.lit !== r.lit)
    diff.push('The light has been switched ' + (r.lit ? 'on.' : 'off.'))
  for (const id of r.links) {
    const state = door(g, g.at, id)?.state
    if (last?.doors[id] && last.doors[id] !== state)
      diff.push('The door to ' + name(g, id) + ' is ' + state + ' now.')
  }
  observe(g, diff)
  g.seen[g.at] = {
    lit: r.lit,
    doors: Object.fromEntries(r.links.map((id) => [id, door(g, g.at, id)?.state])),
  }
  if (dark(g)) return line([r.name + '. You can barely make out the exits.', ...diff, exits(g)])
  const cover = guest(g.at)
    ? 'There’s room under the bed.'
    : 'You could hide by the ' + r.hide + '.'
  return line([
    last && !full ? 'You return to ' + r.name + '.' : r.name + '\n' + r.text,
    ...diff,
    g.at === 'lobby' && lockStatus(g),
    (!last || full) &&
      'You see a ' + list(r.objects.map((o) => o.label + (o.open ? ' (open)' : ''))) + '. ' + cover,
    r.broken && 'The telephone cord is cut.',
    r.incident != null &&
      [
        'The phone is ringing.',
        'A television hisses.',
        'Water runs in the bathroom.',
        'A folded slip protrudes from under the door.',
      ][r.incident],
    (!last || full) && fixtures(g).length && 'Try “' + fixtures(g).slice(0, 3).join('”, “') + '”.',
    loose(g).length && 'Within reach — ' + list(loose(g)) + '.',
    exits(g),
  ])
}
function record(g, kind, text) {
  g.log.push({ kind, text })
  if (g.log.length > 300) g.log.splice(0, g.log.length - 300)
}
export function start(seed) {
  const g = generate(seed)
  prepare(g, true)
  describe(g)
  record(
    g,
    'story',
    'The Grand Estate’s front doors are bound by two crossed chains. Behind reception, a phone sits beside an open register and a rack of keys.\n\n“After midnight, contact the night manager in Room 204.”',
  )
  record(
    g,
    'aside',
    'Read the register. Find six items and escape through the lobby’s front doors.',
  )
  return g
}
function info(g, c) {
  if (/^help|commands/.test(c)) return help
  if (c === 'seed') return 'Hotel ' + g.seed + '.'
  if (/notes/.test(c)) return notebook(g)
  if (/recall|memory|map/.test(c))
    return Object.keys(g.seen)
      .map(
        (id) =>
          name(g, id) +
          ' — ' +
          (searched(g, id) ? 'searched · ' : '') +
          room(g, id)
            .links.map((x) => name(g, x))
            .join(', '),
      )
      .join('\n')
  if (/status|time/.test(c))
    return line([
      name(g, g.at) + '. ' + Math.floor(g.time / 60) + 'm ' + (g.time % 60) + 's elapsed.',
      [
        'You’re unhurt.',
        'Your ribs hurt.',
        'You’re badly hurt. Another blow could kill you.',
        'You died.',
      ][g.injury],
      g.fatigue > 1 ? 'You’re out of breath.' : 'Your breathing is steady.',
      g.hiding && 'Concealed by the ' + g.hiding + '.',
      g.threat && 'The groundskeeper is within reach.',
    ])
  if (/exits|where/.test(c)) return name(g, g.at) + '. ' + exits(g)
  return (
    (g.field.key ? 'Master key' : 'Empty key ring') +
    (g.bag.length ? ', ' + list(g.bag) : '') +
    '. ' +
    g.bag.length +
    ' of 6.' +
    (g.light ? ' The flashlight is on.' : '') +
    supplies(g)
  )
}

const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(the|my|a|an|please)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
function matches(label, q) {
  return !!q && (' ' + clean(label) + ' ').includes(' ' + q + ' ')
}
function destination(g, q) {
  const ids = room(g).links
  q = q
    .replace(/^to |^through |^towards? |^into |^at /, '')
    .replace(/ door$|^door (?:to )?/g, '')
    .trim()
  if (/^(back|return)$/.test(q)) return ids.includes(g.previous) ? g.previous : null
  if (/^(out|leave|outside|exit|door)?$/.test(q)) {
    if (ids.length === 1) return ids[0]
    if (q === 'door') {
      const doors = ids.filter((x) => door(g, g.at, x))
      if (doors.length === 1) return doors[0]
      if (!doors.includes(g.previous)) return null
    }
    if (q === 'outside') return null
    return ids.includes(g.previous) ? g.previous : null
  }
  if (/^(up|down)(stairs| stairs)?$/.test(q)) {
    const options = ids.filter(
      (x) => Math.sign(room(g, x).floor - room(g).floor) === (q.startsWith('up') ? 1 : -1),
    )
    return options.length === 1 ? options[0] : null
  }
  const alias = {
    hallway: 'gallery',
    reception: 'lobby',
    corridor: 'gallery',
    hall: 'gallery',
    garden: 'winter',
    stairwell: 'stairs',
    'service stairs': 'east',
    'dining hall': 'dining',
    'dining room': 'dining',
    restaurant: 'dining',
    'laundry room': 'laundry',
    'maintenance room': 'workshop',
    'linen cupboard': 'linen',
    entrance: 'lobby',
    'front doors': 'lobby',
  }
  q = Object.hasOwn(alias, q) ? alias[q] : q
  const exact = ids.find((x) => x === q || clean(name(g, x)) === q)
  if (exact) return exact
  const options = ids.filter((x) => x === q || matches(name(g, x), q))
  return options.length === 1 ? options[0] : null
}

function rememberDoor(g, id) {
  const state = door(g, g.at, id)?.state
  if (!state) return
  if (g.seen[g.at]) g.seen[g.at].doors[id] = state
  if (g.seen[id]) g.seen[id].doors[g.at] = state
}
export function discover(g, o) {
  o.open = true
  o.searched = true
  g.focus = o.label
  if (o.note && !g.notes.includes(o.note)) g.notes.push(o.note)
  return line([
    o.note,
    discovery(g, o),
    o.stash.length && 'You find the ' + list(o.stash) + ' in the ' + o.label + '.',
  ])
}
function collect(g, id) {
  for (const source of [
    room(g).loose,
    ...objects(g)
      .filter((o) => o.open)
      .map((o) => o.stash),
  ]) {
    if (source.includes(id)) {
      source.splice(source.indexOf(id), 1)
      g.bag.push(id)
      return
    }
  }
}

function finish(g) {
  return (
    (g.outcome === 'won' ? 'ESCAPED' : 'YOU DIED') +
    '\n\n' +
    g.bag.length +
    ' of 6 items · ' +
    Object.keys(g.seen).length +
    ' locations · ' +
    g.encounters +
    ' encounters · ' +
    Math.floor(g.time / 60) +
    'm ' +
    (g.time % 60) +
    's'
  )
}

// Each accepted command has a cost, an audible footprint and an effect.
// Deferred effects let a real event interrupt a long action without giving
// the player the results of an unfinished search.
function action(g, c) {
  const r = room(g)
  const act = (seconds, volume, apply, extra = {}) => ({ seconds, volume, apply, ...extra })
  if (c === 'notebook') return { free: true, text: notebook(g) }
  if (c === 'actions')
    return {
      free: true,
      text: [...fixtures(g), ...objects(g).map((o) => 'search ' + o.label), exits(g)].join(' · '),
    }
  if (c.startsWith('track ')) {
    const item = Object.keys(items).find((x) => matches(x, c.slice(6)))
    if (!item || !g.field.leads[item] || g.bag.includes(item))
      return 'Choose an open lead from your notebook.'
    g.field.track = item
    return { free: true, text: 'Following ' + item + ' — ' + details(g, item) + '.' }
  }
  if (/^(route|directions|path|how do i get) (to )?/.test(c)) {
    const q = c
      .replace(/^(route|directions|path|how do i get) (to )?/, '')
      .replace(/^(front doors?|entrance|exit)$/, 'lobby')
    const ids = Object.keys(g.rooms)
    const options = ids.filter((id) => matches(name(g, id), q))
    const target =
      ids.find((id) => id === q || clean(name(g, id)) === q) ||
      (options.length === 1 ? options[0] : null)
    if (!target) return 'Which location? Try “route to 307” or “route to lobby”.'
    const steps = []
    for (let from = g.at; from !== target;) {
      from = route(g, from, target).first
      if (!from) return 'No route found.'
      steps.push(name(g, from))
    }
    return {
      free: true,
      text: steps.length ? 'Hotel directory — ' + steps.join(' → ') : 'You’re here.',
    }
  }
  const spot = c
    .replace(/^(go|walk|move|climb|visit|cross|head) (to |onto |up )?/, '')
    .replace(/^center aisle$/, 'centre aisle')
    .replace(/^balcony$/, 'mezzanine')
    .replace(/^(entrance|double doors|front door)$/, 'front doors')
  if (!g.hiding && Object.hasOwn(viewpoints[g.at] || {}, spot)) {
    const high = spot === 'mezzanine' || spot === 'stage'
    return act(
      spot === 'mezzanine' || g.view.spot === 'mezzanine' ? 9 : 4,
      spot === 'dance floor' ? 4 : 1,
      () => {
        g.view = { turn: 0, spot }
        if (dark(g)) return 'You feel your way to the ' + spot + '.'
        const passage =
          high &&
          r.links.find(
            (id) =>
              id === g.keeper.at &&
              room(g, id).lit &&
              !g.field.blocked[edge(id, g.at)] &&
              (!door(g, id, g.at) || door(g, id, g.at).state === 'open'),
          )
        return line([
          'You reach the ' + spot + '.',
          spot === 'front doors' && lockStatus(g),
          spot === 'mezzanine' &&
            'Below the chandelier you can see the reception desk and the way to the dining room.',
          spot === 'stage' &&
            'From beside the piano, you can watch the entrances across the parquet.',
          spot === 'velvet curtain' &&
            'The velvet screens you from the doorways. You could hide here.',
          spot === 'dance floor' && 'Each footfall echoes all the way to the stage.',
          passage && 'A dark figure shifts in the opening to ' + name(g, passage) + '.',
        ])
      },
    )
  }
  if (c.startsWith('walk to ') && !g.hiding && !g.threat) {
    const q = c.slice(8),
      id = Object.keys(g.seen).find((x) => x === q || clean(name(g, x)) === q)
    if (!id && destination(g, q)) return action(g, 'go to ' + q)
    const path = id && knownPath(g, id)
    if (!path) return 'Automatic walking needs a familiar path. Try “route to ' + q + '”.'
    if (!path.length) return 'You’re here.'
    const next = path[0],
      step = action(g, 'go to ' + next)
    if (!step.move) return step
    const memory = g.seen[next],
      trace = room(g, next).trace
    if (door(g, g.at, next)?.state !== g.seen[g.at].doors[next])
      return 'The door has changed. Check it before continuing.'
    return {
      ...step,
      repeat: path.length > 1,
      stopIf: () =>
        trace ||
        !room(g).lit ||
        memory.lit !== room(g).lit ||
        room(g).links.some((x) => door(g, g.at, x)?.state !== memory.doors[x]) ||
        room(g).incident != null,
    }
  }
  if (/^(open|close) eyes$/.test(c))
    return act(1, 0, () => {
      g.view.closed = c.startsWith('close')
      return g.view.closed ? 'You close your eyes.' : 'You open your eyes.'
    })
  const turn = c.match(
    /^(?:look|turn|face)(?: to)? (left|right|back|behind(?: me)?|around|ahead|forward|straight ahead)$/,
  )
  if (turn && !g.hiding && c !== 'look around') {
    return act(1, 0, () => {
      const dir = turn[1]
      const side = /ahead|forward/.test(dir)
        ? 0
        : (g.view.turn + (dir === 'left' ? 3 : dir === 'right' ? 1 : 2)) % 4
      g.view = g.view.spot ? { turn: side, spot: g.view.spot } : { turn: side }
      const direction = g.at.startsWith('bridge')
        ? (side + (r.layout.portals[g.previous]?.[0] === 1 ? 3 : 1)) % 4
        : facing(g.at, g.view.spot, side)
      if (dark(g)) return 'There’s too little light to see.'
      const visible = r.links
        .filter((x) => r.layout.portals[x][0] === direction)
        .map((x) => name(g, x))
      const props = r.objects
        .filter((o) => {
          const [x, z] = o.pos
          return (Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 2 : 0) === direction
        })
        .map((o) => o.label)
      return line([
        'You look ' + dir.replace('behind me', 'behind you') + '.',
        visible.length && 'Facing ' + list(visible) + '.',
        props.length && 'You see the ' + list(props) + '.',
      ])
    })
  }
  if (g.threat && c === 'escape') c = 'flee'
  if (free.test(c)) return { text: info(g, c), free: true }
  if (/^(listen|hear)\b/.test(c))
    return act(5, 0, () => audible(g, true) || 'You hear nothing.', { listening: true })
  if (/^(wait|rest|stay|hold breath)\b/.test(c)) {
    const seconds = Math.min(300, (Number(c.match(/\d+/)?.[0]) || 10) * (/min/.test(c) ? 60 : 1))
    return act(seconds, 0, () => seconds + ' seconds pass.', { long: true })
  }
  if (
    /^(come out|emerge|unhide|leave hiding|stop hiding|climb out|get out|exit hiding)/.test(c) ||
    (g.hiding && /^(leave|out|exit)$/.test(c))
  ) {
    if (!g.hiding) return 'You’re already in the open.'
    return act(2, 0, () => {
      if (g.hiding === 'wardrobe') objects(g).find((o) => o.label === 'wardrobe').open = true
      g.hiding = ''
      return encounter(g) || 'You step out.'
    })
  }
  if (
    /^(peek|peer|look through|look around corner|look towards?|look down corridor|check peephole)/.test(
      c,
    )
  ) {
    const q = c
      .replace(
        /^(peek|peer|look through|look around corner|look towards?|look down corridor|check peephole)\s*/,
        '',
      )
      .replace(/^(through |at |into )/, '')
    const target = g.hiding ? g.at : destination(g, q === 'peephole' ? 'door' : q)
    if (!target) return 'Which way? ' + exits(g)
    if (door(g, g.at, target)?.state === 'locked' && !guest(g.at))
      return 'You can’t see through a locked door from this side.'
    return act(
      3,
      0,
      () => {
        g.view = { turn: 0, peek: target }
        const k = g.keeper
        if (!room(g, target).lit && !g.light) return 'There isn’t enough light to tell.'
        if (k.at === target)
          return k.mode === 'wait'
            ? 'An inch of dark sleeve. A hand, perfectly still. Someone is waiting there.'
            : 'You catch sight of the groundskeeper.'
        return 'You can see no one in ' + name(g, target) + '.'
      },
      { stopIf: () => g.keeper.at === target || !room(g, target).lit },
    )
  }
  if (/^(look|look around|l|look behind me|examine room|inspect room)$/.test(c))
    return act(1, 0, () => {
      g.view = { turn: 0 }
      return describe(g, true)
    })
  if (g.hiding) return 'You’re still hidden. You can peek, listen, wait or come out.'
  const seal = c.match(
    /^(?:set lock|press|enter symbols) ((?:moon|star|diamond|sun) (?:moon|star|diamond|sun) (?:moon|star|diamond|sun))$/,
  )
  const inspect =
    /^(?:look at|inspect|examine|check|x) (?:front doors?|double doors?|chains?|seal|entrance)$/.test(
      c,
    )
  if (
    seal ||
    inspect ||
    /^(escape|leave hotel|exit hotel|open (?:front|double) doors?|unlock (?:front|double) doors?|cut chain|unlock padlock|use prism|use glass prism|go through front doors)$/.test(
      c,
    ) ||
    (g.at === 'lobby' && c === 'exit')
  ) {
    if (g.at !== 'lobby') return 'Return to the lobby. The front doors are between the twin stairs.'
    const lock = nextLock(g, c === 'cut chain' ? 2 : c === 'unlock padlock' ? 1 : 0)
    const view = () => {
      g.view = { turn: 0, spot: 'front doors' }
    }
    if (inspect || !lock || (c.includes('prism') && lock.bit))
      return act(1, 0, () => {
        view()
        return line([
          lockStatus(g),
          lock?.bit
            ? 'Type “escape” to work on the doors.'
            : lock
              ? clue(g)
              : 'Check the notebook for missing parts.',
        ])
      })
    if (lock.bit) {
      if (seal) return 'The chains cover the seal. Try “escape” first.'
      return act(
        4,
        lock.volume,
        () => {
          view()
          return release(g, lock)
        },
        { repeat: c === 'escape' },
      )
    }
    if (!seal)
      return act(2, 1, () => {
        view()
        return clue(g) + ' Type “press” followed by three symbol names, separated by spaces.'
      })
    return act(2, 1, () => {
      view()
      const message = trySeal(g, seal[1])
      return line([message, g.outcome && finish(g)])
    })
  }
  const special = interact(g, c, act, destination, discover)
  if (special) return special
  if (/^(?:(?:ride|take|use|call|enter) )?(?:service )?(?:elevator|lift)\b/.test(c)) {
    if (!g.lift?.stops.includes(g.at))
      return 'The service lift stops at the basement, East stairs and each upper service passage.'
    const floor = Number(c.match(/\d+/)?.[0])
    const target = g.lift.stops[floor]
    if (!target) return 'Choose a floor from 0 to 5. Try “ride lift to 3”.'
    if (g.at === target) return 'You’re already on that floor.'
    const cost = 5 + Math.abs(g.lift.floor - r.floor) * 3 + Math.abs(r.floor - floor) * 3
    return act(cost, 5, () => {
      g.lift.floor = floor
      g.previous = null
      g.at = target
      g.focus = ''
      g.view = { turn: 0, lift: true }
      noise(g, target, 5)
      return line([
        'The cage shudders to a stop. A bell rings on floor ' + floor + '.',
        describe(g),
        encounter(g),
      ])
    })
  }
  if (/^(hide|crawl|duck|get inside|get under|climb in)\b/.test(c)) {
    const cover = guest(g.at) && c.includes('bed') ? 'bed' : r.hide
    if (
      c.split(' ').length > 1 &&
      !c.includes(cover) &&
      !/^(get inside|hide here|hide somewhere)$/.test(c)
    )
      return 'There is cover by the ' + r.hide + '.'
    return act(3, 0, () => {
      g.view = { turn: 0 }
      if (cover === 'wardrobe') objects(g).find((o) => o.label === 'wardrobe').open = false
      g.hiding = cover
      return (
        'You hide ' +
        (cover === 'bed'
          ? 'under the bed'
          : cover === 'wardrobe'
            ? 'inside the wardrobe'
            : 'by the ' + cover) +
        '.'
      )
    })
  }

  if (
    /^(walk quietly|sneak|move quietly|walk normally|stop sneaking|walk|run)$/.test(c) &&
    !g.threat
  ) {
    const pace = /quietly|^sneak/.test(c) ? 'quiet' : c === 'run' ? 'run' : 'walk'
    return act(1, 0, () => {
      g.pace = pace
      return { walk: 'You return to a walk.', run: 'You’ll run.', quiet: 'You tread softly.' }[pace]
    })
  }
  if (/^(turn|switch|use|light|extinguish)\b/.test(c) && /lamp|light/.test(c)) {
    const torch = c.includes('flashlight')
    if (torch && !g.bag.includes('flashlight')) return 'You don’t have a flashlight.'
    if (torch && !g.field.charge) return 'Fit fresh batteries. One flash is reserved for the prism.'
    if (!torch && g.field.outages[r.floor])
      return 'The floor breaker is off. Use “toggle breaker” at the stairs.'
    return act(2, 0, () => {
      const on = /\bon\b/.test(c) || (!/\boff\b/.test(c) && !(torch ? g.light : r.lit))
      if (torch) g.light = on
      else {
        r.lit = on
        g.seen[g.at].lit = on
      }
      return (torch ? 'Flashlight' : 'Lights') + (on ? ' on.' : ' off.')
    })
  }
  if (/^(ring|use|press|tap) (desk |brass )?bell$/.test(c) && g.at === 'lobby')
    return act(1, 6, () => 'The note hangs in the lobby long after you lift your finger.')
  if (/^(call|dial|phone|ring)\b/.test(c)) {
    if (!(guest(g.at) || ['lobby', 'office'].includes(g.at))) return 'There’s no telephone here.'
    const id = /lobby|reception|desk/.test(c) ? 'lobby' : c.match(/\b\d{3}\b/)?.[0]
    if (!id || !room(g, id) || id === g.at)
      return 'Which other extension? Try a guest room number or reception.'
    return act(4, 1, () => {
      g.bell = { id, when: g.time + 3 }
      return 'You dial ' + name(g, id) + ' and leave the receiver off the hook.'
    })
  }
  if (/^(drop|put down|discard) /.test(c)) {
    const q = c.replace(/^(drop|put down|discard) /, '')
    const id = g.bag.find((x) => matches(x, q))
    if (!id) return 'You aren’t carrying that.'
    return act(2, 1, () => {
      g.bag.splice(g.bag.indexOf(id), 1)
      r.loose.push(id)
      g.field.leads[id] = { id: g.at, dropped: true }
      if (id === 'flashlight') g.light = false
      return 'You leave the ' + id + ' in ' + r.name + '.'
    })
  }
  if (/^(take|pick up|grab|collect|get)\b/.test(c)) {
    const q = c.replace(/^(take|pick up|grab|collect|get)\s*/, '').split(' from ')[0]
    if (dark(g)) return 'You can’t see to pick anything up.'
    const found = loose(g).filter((x) => /^(everything|all|it)$/.test(q) || matches(x, q))
    if (found.length > 1 && !/^(all|everything)$/.test(q)) return 'Which one? ' + list(found) + '.'
    if (!found.length) return 'You can’t see that here. Try searching first.'
    return act(2, 0, () => {
      found.forEach((x) => collect(g, x))
      return 'Taken — ' + list(found) + '. ' + g.bag.length + ' of 6.'
    })
  }

  const parts = c.match(
    /^(thoroughly search|search|look in|look inside|look at|inspect|read|examine|check|open|shut|close|lock|unlock|x)\b\s*(.*)$/,
  )
  if (parts) {
    const [, verb, raw] = parts
    let q = raw.replace(/^(inside |through |under )/, '').replace(/ thoroughly$/, '')
    if (q === 'it') q = g.focus.replace(/^door /, '')
    if (q === 'room ' + g.at) q = 'room'
    if (/search/.test(verb) && /^(room|here|around|everything|all|thoroughly)?$/.test(q)) {
      if (dark(g)) return 'It’s too dark to search. Try the light.'
      return act(
        50,
        2,
        () => {
          const finds = objects(g)
            .map((o) => discover(g, o))
            .filter(Boolean)
          if (r.loose.length) finds.push('You see the ' + list(r.loose) + '.')
          return finds.join('\n') || 'You find nothing useful.'
        },
        { long: true },
      )
    }
    if (g.at === 'lobby' && /register|ledger|book/.test(q)) q = 'desk'
    if (q === 'bed' && guest(g.at))
      return act(3, 0, () => {
        g.view = { turn: 0, object: 'bed' }
        return 'You could hide under the bed. There’s nothing else beneath it.'
      })
    const obj = objects(g).find((o) => matches(o.label, q))
    if (obj) {
      if (dark(g)) return 'It’s too dark to make that out.'
      if (/^(close|shut)$/.test(verb))
        return act(2, 1, () => {
          g.view = { turn: 0, object: obj.label }
          obj.open = false
          return 'Closed.'
        })
      if (/lock/.test(verb)) return 'There’s no lock on that.'
      return act(verb === 'read' ? 3 : 7, 1, () => {
        g.view = { turn: 0, object: obj.label }
        return discover(g, obj) || 'Nothing useful in the ' + obj.label + '.'
      })
    }
    if (/^(open|shut|close|lock|unlock)$/.test(verb)) {
      if (/front|entrance/.test(q))
        return 'The master key opens guest rooms. Inspect the front doors in the lobby.'
      const id = destination(g, q === 'door' ? 'door' : q)
      const d = id && door(g, g.at, id)
      if (!d) return 'Which door? ' + exits(g)
      const state = {
        open: 'open',
        shut: 'closed',
        close: 'closed',
        lock: 'locked',
        unlock: 'closed',
      }[verb]
      if (verb === 'unlock' && d.state !== 'locked') return 'Already unlocked.'
      if (g.field.blocked[edge(g.at, id)]) return 'Clear the obstruction first.'
      if (state === d.state) return 'Already ' + state + '.'
      return act(d.state === 'locked' ? 3 : 2, 1, () => {
        g.view = { turn: r.layout.portals[id][0], door: id }
        d.state = state
        g.focus = 'door ' + id
        rememberDoor(g, id)
        return (
          'The door to ' +
          name(g, id) +
          ' is ' +
          state +
          (verb === 'unlock' ? ' and unlocked' : '') +
          '.'
        )
      })
    }
    if (/master key/.test(q)) return 'A long silver key. It fits every guest room.'
    return 'You can examine the ' + list(objects(g).map((o) => o.label)) + '.'
  }

  const flee = /^(flee|bolt|escape him|run away|pull away|run|get away)$/.test(c)
  const pace =
    /\b(run|sprint|flee|bolt)\b/.test(c) || flee
      ? 'run'
      : /quietly|sneak|creep/.test(c)
        ? 'quiet'
        : g.pace
  const q = c
    .replace(/\b(quietly|slowly|carefully|quickly)\b/g, '')
    .trim()
    .replace(
      /^(go|walk|move|step|sprint|run|sneak|creep|enter|head|return|climb|take stairs|flee|bolt)\b\s*/,
      '',
    )
    .replace(/^out of room$|^leave room$|^exit room$/, 'out')
  if (!q && !flee) return 'Where? ' + exits(g)
  let id = flee ? destination(g, 'back') || r.links[0] : destination(g, q)
  if (!id && /^(upstairs|downstairs|up|down)$/.test(q) && g.at === 'lobby')
    id = q.startsWith('up') ? 'west' : 'east'
  if (!id) {
    const far = q.replace(/^to /, '')
    const target = Object.keys(g.rooms).find((x) => clean(name(g, x)) === far || x === far)
    if (target) return action(g, 'route to ' + target)
  }
  if (!id) return 'Try a nearby place by name, or type help. ' + exits(g)
  const d = door(g, g.at, id)
  if (g.field.blocked[edge(g.at, id)] && !(g.threat && pace === 'run'))
    return 'Blocked. Try “clear ' + name(g, id) + '”.'
  const stairs = r.floor !== room(g, id).floor
  const fast = pace === 'run' && g.fatigue < 3
  const seconds =
    (fast ? 3 : pace === 'quiet' ? 11 : 7) +
    (stairs ? 6 : 0) +
    crossingTime(r, room(g, id)) +
    (g.field.relief > g.time ? 0 : g.injury) +
    (d?.state === 'locked' ? 3 : 0)
  return act(
    seconds,
    fast ? 4 : pace === 'quiet' ? 0 : 2,
    () => {
      const text = []
      if (g.field.blocked[edge(g.at, id)]) {
        delete g.field.blocked[edge(g.at, id)]
        text.push('You kick the obstruction aside.')
      }
      if (pace === 'run' && !fast) text.push('Short of breath, you slow to a walk.')
      if (d) {
        if (d.state === 'locked') text.push('The master key turns.')
        d.state = 'open'
        rememberDoor(g, id)
      }
      if (!g.field.key && g.at === 'lobby') {
        g.field.key = true
        text.push('You grab the master key on your way out.')
      }
      g.previous = g.at
      g.at = id
      const through = room(g).type === 'hall' || ['dining', 'kitchen'].includes(id)
      g.view = { turn: through && room(g).layout.portals[g.previous][0] === 0 ? 2 : 0 }
      g.focus = ''
      g.fatigue = fast ? g.fatigue + 1 : Math.max(0, g.fatigue - 1)
      text.push(describe(g), encounter(g))
      return line(text)
    },
    { move: true, fast },
  )
}

function run(g, c) {
  const a = action(g, c)
  if (typeof a === 'string') return { text: a, stop: true }
  if (a.free) return a
  if (g.view.peek) g.view = { turn: 0 }
  const out = []
  if (g.threat) {
    if (!a.move || !a.fast || g.time < (g.recoveryUntil || 0)) {
      g.injury++
      if (g.injury >= 3) {
        g.outcome = 'dead'
        return { text: line(['The light goes out.', finish(g)]), stop: true }
      }
      out.push('You wrench free, hurt. Run while you can.')
      g.fatigue = 0
      g.recoveryUntil = 0
      tick(g)
      tick(g)
      return { text: out[0], stop: true }
    }
    breakAway(g)
    g.recoveryUntil = g.time + 22
    out.push(
      'You tear yourself free. Your knees shake. You couldn’t do that twice in quick succession.',
    )
  }
  noise(g, g.at, a.volume)
  const before = g.time
  for (let t = 0; t < a.seconds; t++) {
    const warning = tick(g)
    if (warning) return { text: line([...out, warning]), stop: true }
    if ((a.long || a.listening) && audible(g, a.listening) && g.lastSound.time > before)
      return {
        text: line([
          ...out,
          a.long ? 'After ' + (t + 1) + ' seconds, you stop.' : '',
          audible(g, a.listening),
        ]),
        stop: true,
      }
  }
  if (a.seconds >= 10 && !a.move) g.fatigue = Math.max(0, g.fatigue - Math.floor(a.seconds / 10))
  const result = a.apply()
  const heard = audible(g) && g.lastSound.time > before
  out.push(result)
  if (heard && !a.listening && !g.threat) out.push(audible(g))
  return { text: line(out), stop: g.threat || g.outcome || heard || a.stopIf?.(), repeat: a.repeat }
}

export function command(g, input, onStep) {
  if (g.outcome || !input.trim()) return
  prepare(g)
  record(g, 'command', input.trim())
  const commands = input
    .toLowerCase()
    .replace(/unlock (?:and |(?:the )?door and )enter /g, 'enter ')
    .replace(/\band then\b/g, 'then')
    .split(/\s*(?:[,;.]|\bthen\b|\band\b)\s*/)
    .filter(Boolean)
  for (const raw of commands.slice(0, 12)) {
    let c = clean(raw)
      .replace(/^use master key (on|to unlock) /, 'unlock ')
      .replace(/^let myself (in|into) /, 'enter ')
      .replace(/^(open|unlock|enter) door to /, '$1 ')
      .replace(/^enter it$/, 'enter')
      .replace(/^go in$/, 'enter')
    if (!c) {
      record(g, 'aside', help)
      return
    }
    if (/^(enter|go inside|go through door)$/.test(c) && g.focus.startsWith('door '))
      c = 'enter ' + g.focus.slice(5)
    let result
    do {
      result = run(g, c)
      record(
        g,
        g.threat || g.outcome === 'dead' ? 'danger' : result.free ? 'aside' : 'story',
        result.text,
      )
      if (!result.free) onStep?.(g)
      if (result.stop) return
    } while (result.repeat)
  }
}
