import { itinerary } from './crossings.js?v=14'
// The seed is split by purpose. Opening drawers or changing the AI's random
// choices can never change a later lock or room.
import { edge, room, door } from './world.js?v=14'
import { shape, invalidate, spawn, across, inside } from './navigation.js?v=14'
import { puzzle, letters, supplies } from './puzzles.js?v=14'

export function stream(seed, n, salt) {
  let a = (seed ^ Math.imul(n, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) >>> 0
  return (list) => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return list[Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * list.length)]
  }
}
export const pad = (n) => String(n).padStart(3, '0')
const themes = [
  ['Guest wing', 'double', 'twin', 'Housekeeping', 'Linen room', 'utility'],
  ['Service wing', 'utility', 'utility', 'Workshop', 'Laundry', 'utility'],
  ['East gallery', 'gallery', 'double', 'Archives', 'Records', 'gallery'],
  ['Private club', 'club', 'cards', 'Reading room', 'Club office', 'gallery'],
  ['Winter garden', 'gallery', 'double', 'Potting shed', 'Garden office', 'utility'],
]
const titles = {
  utility: 'Stores',
  gallery: 'Exhibition',
  club: 'Billiards',
  cards: 'Card room',
  winter: 'Orangery',
}
function connect(g, a, b, side, u, state, flags = {}) {
  const A = room(g, a),
    B = room(g, b)
  for (const [r, to, s] of [
    [A, b, side],
    [B, a, (side + 2) % 4],
  ]) {
    const l = r.layout
    l.portals[to] = [s, (s % 2 ? u - l.z : u - l.x) * [1, 1, -1, -1][s]]
    r.links.push(to)
    invalidate(r)
  }
  if (state) g.doors[edge(a, b)] = { state, ...flags }
}
function obj(label, x, z, yaw = 0) {
  return { label, pos: [x, z, yaw], stash: [], open: false }
}
function build(g, n, start, fallback = false) {
  const pick = stream(g.seed, n, 1),
    decor = stream(g.seed, n, 2),
    loot = stream(g.seed, n, 3)
  const prev = g.sections[n - 1],
    older = g.sections[n - 2]
  const difficulty = g.difficulty
  const intensity = Math.min(5, Math.floor(n / 10) + difficulty)
  let kind = pick([
    'standard',
    'standard',
    'standard',
    'standard',
    'simple',
    'simple',
    'passage',
    'hazard',
    'complex',
    'open',
    'maze',
  ])
  if (kind === 'complex' && intensity < 2) kind = 'standard'
  if (kind === 'hazard' && n < 5) kind = 'simple'
  if (prev?.kind === kind || ['hazard', 'complex'].includes(prev?.kind)) kind = 'standard'
  if (n === 1 || fallback) kind = 'simple'
  else if (n % 10 === 0) kind = 'sanctuary'
  else if (n % 10 === 8) kind = 'landmark'
  else if (n === 2) kind = 'standard'
  const safe = kind === 'sanctuary'
  const big = kind === 'landmark' || kind === 'open'
  const theme = n === 1 ? themes[0] : pick(themes.filter((t) => t[0] !== prev?.theme))
  const rows =
    kind === 'maze' || kind === 'complex' || kind === 'landmark'
      ? 3
      : safe || kind === 'passage'
        ? 1
        : 2
  const width = n === 1 ? 12 : big ? 16 : fallback ? 8 : pick([6, 8, 10])
  const x = 8 - width / 2,
    style = decor([0, 1, 2, 3, 4])
  const s = (g.sections[n] = {
    n,
    theme: theme[0],
    kind,
    safe,
    start,
    y: prev?.endY ?? prev?.y ?? 4.6,
    ids: [],
    sides: [],
    entry: 'h' + n + 'a',
    first: 'e' + n + 'a',
    hits: 0,
  })
  function add(id, name, type, x, z, W, D, height = 0) {
    s.ids.push(id)
    const r = (g.rooms[id] = {
      id,
      name,
      type,
      section: n,
      safe,
      links: [],
      loose: [],
      objects: [],
      floor: 1,
      lit: true,
      layout: {
        x,
        y: s.y,
        z,
        W,
        D,
        width: W,
        length: D,
        height,
        rotation: 0,
        style,
        flip: decor([1, -1]),
        portals: {},
      },
    })
    return r
  }
  // Some floors turn through suites. On maze floors the walkable aisle
  // alternates sides, with one of the cross corridors blocked off entirely.
  const detour = !fallback && n > 2 && (kind === 'maze' || (!big && pick([0, 0, 1])))
  let last,
    west,
    east,
    z = start
  for (let i = 0; i < rows; i++) {
    const id = n + 'abc'[i],
      D = pick([12, 14]),
      mid = z - D / 2
    const grand = big && i === 0
    const type =
      n === 1 && !i
        ? 'reception'
        : grand
          ? pick(['cards', 'club', 'winter', 'gallery'])
          : width >= 10 && i === 1
            ? 'gallery'
            : 'hall'
    const title = safe
      ? 'Sanctuary'
      : type === 'reception'
        ? 'Reception'
        : grand
          ? {
              cards: 'Grand casino',
              club: 'Billiard hall',
              winter: 'Conservatory',
              gallery: 'Portrait hall',
            }[type]
          : i
            ? 'North passage'
            : theme[0]
    const h = add('h' + id, title, type, x, mid, width, D, grand || type === 'reception' ? 6 : 0)
    if (!i) {
      const desk =
        type === 'reception'
          ? obj('reception desk', 1, 1)
          : obj('writing desk', -width / 2 + 1, D / 2 - 2, Math.PI / 2)
      desk.role = 'brief'
      h.objects.push(desk)
    }
    if (last && !detour) connect(g, last, h.id, 0, x + pick([-1.3, 0, 1.3]))
    const t = safe ? 'double' : pick(theme.slice(1, 3))
    const a = add(
      'w' + id,
      (titles[t] || 'Room') + ' ' + (n * 10 + i + 1),
      t,
      x - width / 2 - 4,
      mid,
      8,
      D,
    )
    const b = add(
      'e' + id,
      (i === 0 ? theme[3] : i === 1 ? theme[4] : 'Staff room') + ' ' + (n * 10 + i + 4),
      theme[5],
      12,
      mid,
      8,
      D,
    )
    b.safe = false
    for (const [r, sign] of [
      [a, -1],
      [b, 1],
    ]) {
      const side = sign === 1 ? 1 : 3
      const shift = ['club', 'cards'].includes(r.type) ? -2.7 : pick([-1, 0, 1])
      if (r === a || !safe) {
        s.sides.push(r.id)
        connect(g, h.id, r.id, side, mid + shift, pick(['closed', 'closed', null]))
      }
      const far = sign * 3.38,
        angle = (-sign * Math.PI) / 2
      r.objects.push(
        obj(decor(['writing desk', 'trunk', 'desk drawer']), far, 3.55, angle),
        obj('wardrobe', far, -2.9, angle),
        obj('suitcase', -sign * 2.9, 4.3, angle + Math.PI),
      )
      // Keep clearance identical when switching the two search positions.
      if (decor([0, 1])) {
        const [desk, , caseItem] = r.objects
        const pos = desk.pos
        desk.pos = caseItem.pos
        caseItem.pos = pos
      }
      if (kind === 'hazard' || (!safe && n > 4 && pick([0, 1, 2, 3, 4, 5, 6]) < intensity - 2))
        r.lit = false
    }
    if (west && (detour ? i % 2 === 0 : pick([0, 1])))
      connect(g, west, a.id, 0, a.layout.x - 2.68, 'closed')
    if (east && (!detour || i % 2 === 1)) connect(g, east, b.id, 0, 12, pick(['closed', null]))
    last = h.id
    west = a.id
    east = b.id
    z -= D
  }
  s.exit = last
  s.staff = east
  s.end = z
  s.task = puzzle(s, stream(g.seed, n, 4), [prev?.task.type, older?.task.type], intensity)
  const q = s.task
  for (const id of s.ids) {
    const r = room(g, id)
    r.variant = theme[0]
    if (
      n > 25 &&
      !safe &&
      r.type === 'hall' &&
      decor([0, 1, 2, 3, 4, 5]) < Math.min(4, Math.floor(n / 24))
    ) {
      r.layout.height = decor([8, 11, 14])
      r.impossible = true
      r.name = 'The long atrium'
    }
    if (r.type === 'hall' && width >= 8 && !safe && decor([1, 1, 0])) {
      // A free-standing privacy screen creates an actual blind turn.
      r.screen = { x: decor([-1, 1]) * 0.65, z: decor([-1, 1]) * 1.1 }
    }
  }
  const desk = room(g, s.entry).objects[0]
  desk.note = q.text
  for (const step of q.steps) {
    const o = room(g, step.id).objects[0]
    o.role = 'task'
    o.action = step.title
    if (step.note) o.note = step.note
    if (step.part) o.stash.push(step.part)
  }
  const spare = s.sides.filter((id) => !q.steps.some((a) => a.id === id))
  if (spare.length) {
    const o = room(g, loot(spare)).objects[0]
    o.note = loot(letters)
    o.role = 'letter'
  }
  for (const id of s.sides) {
    if (safe || loot([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) < 6 - difficulty - Math.floor(intensity / 3))
      room(g, id).objects[2].stash.push(safe ? 'bandage' : loot(supplies))
  }
  // Leave the tutorial and three-bay labyrinths direct. At most eight
  // rooms in a two-bay wing, including its parallel staff passage.
  s.remaining = prev?.remaining
  s.lastRoute = prev?.lastRoute
  if (n > 1 && rows < 3) {
    const route = itinerary(s, prev, stream(g.seed, n, 5))
    const { kind, sign, delta, name } = route
    const D = sign ? 7 : kind === 'stairs' ? 10 : 5
    const cx = sign ? (sign > 0 ? 6 : 4) : 5
    const link = add('x' + n, name, 'crossing', cx, z - D / 2, sign ? 7.5 : 3.4, D)
    link.cross = route
    s.out = link.id
    s.gateX = sign === 1 ? 3.5 : sign === -1 ? 6.5 : 5
    s.endY = s.y + delta
    connect(g, last, s.out, 0, s.gateX, q.free ? 'closed' : 'locked', { gate: n + 1 })
    const staff = add('b' + n, 'Service passage', 'crossing', 12, z - D / 2, 3.4, D)
    staff.safe = false
    staff.lit = false
    staff.cross = { kind: 'back', delta, sign: 0 }
    s.staffEnd = staff.id
    connect(g, east, staff.id, 0, 12, 'closed', { staff: true })
    s.end -= D
  }
  if (prev) {
    if (prev.out) connect(g, prev.out, s.entry, 0, 5)
    else connect(g, prev.exit, s.entry, 0, 5, prev.task.free ? 'closed' : 'locked', { gate: n })
    connect(g, prev.staffEnd || prev.staff, s.first, 0, 12, 'closed', { staff: true })
  }
  return s
}
export function validate(g, s) {
  const seen = new Set([s.entry])
  for (const id of seen)
    for (const to of room(g, id).links)
      if (s.ids.includes(to) && !door(g, id, to)?.staff) seen.add(to)
  if (!seen.has(s.exit) || !s.task.steps.every((t) => seen.has(t.id))) return false
  for (const id of s.ids) {
    const a = spawn(g, id)
    for (const e of shape(g, id).exits) if (!across(g, id, a, e)) return false
    for (const o of shape(g, id).objects) {
      const yaw = o.o.pos[2]
      if (!inside(g, id, a, { x: o.x + 1.3 * Math.sin(yaw), y: o.y, z: o.z + 1.3 * Math.cos(yaw) }))
        return false
    }
  }
  return true
}
function remove(g, s) {
  for (const id of s.ids) {
    for (const to of room(g, id).links) {
      const r = g.rooms[to]
      if (r) {
        r.links = r.links.filter((t) => t !== id)
        delete r.layout.portals[id]
        invalidate(r)
      }
      delete g.doors[edge(id, to)]
      delete g.field.blocked[edge(id, to)]
    }
    delete g.rooms[id]
    delete g.keeper.marks[id]
  }
  delete g.sections[s.n]
}
function append(g, n) {
  const z = g.sections[n - 1]?.end || 0
  const section = build(g, n, z)
  if (validate(g, section)) return
  remove(g, section)
  const alt = build(g, n, z, true)
  if (!validate(g, alt)) throw Error('No accessible route in ' + n)
}
export function checkIn(seed, difficulty = 1) {
  const g = {
    furnished: true,
    seed,
    rng: seed,
    difficulty,
    sections: {},
    rooms: {},
    doors: {},
    field: { blocked: {}, kit: [], charge: 150 },
    lift: { floor: 1 },
    time: 0,
    at: 'h1a',
    view: { turn: 0 },
    light: false,
    hiding: '',
    injury: 0,
    encounters: 0,
    outcome: '',
    depth: 1,
    score: 0,
    solved: 0,
    documents: 0,
    notes: [],
    keeper: {
      marks: {},
      last: null,
      to: null,
      next: 0,
      mode: 'routine',
      patience: 30,
      acuity: 0.15 + difficulty * 0.23,
    },
    walk: {
      x: 3,
      y: 4.6,
      z: -2.95,
      yaw: 0,
      pitch: -0.12,
      eye: 1.58,
      bob: 0,
      clock: 0,
      grace: 0,
      stamina: 1,
      step: 0,
      second: 0,
      revision: 0,
      notice: '',
      noticeTime: 0,
      heading: true,
    },
  }
  append(g, 1)
  append(g, 2)
  g.walk.z = room(g).layout.z + 3.55
  const k = g.keeper
  k.at = g.sections[2].staff
  k.body = { navigation: 1, ...spawn(g, k.at), yaw: Math.PI, stride: 0, path: [], thinking: 0 }
  return g
}
export function arrive(g) {
  const n = room(g).section
  if (n <= g.depth) return
  const prev = g.sections[g.depth]
  if (!prev.task.free) g.solved++
  g.score += 100 + prev.task.value + (prev.hits ? 0 : 20)
  g.depth = n
  g.walk.checkpoint = true
  const old = g.sections[n - 2],
    k = g.keeper
  if (old) {
    // The sealed rear wing is now out of sight. Continue the keeper's trip
    // down the service passage at walking speed, retaining measured distance.
    const rear = g.sections[n - 1]
    const buffer = 'service' + rear.n
    // This vestibule replaces the staff side of the retired wing. Keep its
    // door physically closed until the keeper has traversed the off-map leg.
    if (old.ids.includes(k.at)) {
      k.transit = (k.transit || 0) + Math.hypot(12 - k.body.x, rear.start - k.body.z) + 3
      k.at = buffer
      k.body = {
        navigation: 1,
        x: 12,
        y: rear.y ?? 4.6,
        z: rear.start + 2,
        yaw: 0,
        stride: 0,
        path: [],
        thinking: 0,
      }
      k.mode = 'stalk'
      k.to = null
    } else if (old.ids.includes(k.to)) {
      k.to = null
      k.body.path = []
      k.body.thinking = 0
    }
    if (old.ids.includes(k.lead?.id)) k.lead = null
    if (old.ids.includes(g.field.alarm?.id)) delete g.field.alarm
    remove(g, old)
    g.rooms[buffer] = {
      id: buffer,
      name: 'Service stair',
      type: 'service',
      floor: 1,
      lit: false,
      links: [],
      section: rear.n,
      objects: [],
      loose: [],
      layout: {
        x: 12,
        y: rear.y ?? 4.6,
        z: rear.start + 2,
        W: 4,
        D: 4,
        width: 4,
        length: 4,
        style: 3,
        flip: 1,
        rotation: 0,
        portals: {},
      },
    }
    rear.ids.push(buffer)
    connect(g, buffer, rear.first, 0, 12, 'closed', { staff: true, rear: true })
  }
  // Periodic floating origin keeps WebGL positions accurate in long runs.
  if (n % 100 === 0) {
    const shift = -g.sections[n].start
    for (const s of Object.values(g.sections)) {
      s.start += shift
      s.end += shift
    }
    for (const r of Object.values(g.rooms)) {
      r.layout.z += shift
      invalidate(r)
    }
    for (const p of [g.walk, k.body, k.body.watch, k.body.memory, ...k.body.path])
      if (p) p.z += shift
    g.rooms = { ...g.rooms }
  }
  append(g, n + 1)
  g.notes = g.notes.filter((a) => a.n >= n - 1)
  k.acuity = Math.min(1, 0.15 + g.difficulty * 0.23 + n * 0.006)
}

// A saved walk or patrol may now be inside a new shelf. Only move an
// affected actor and discard the old route through the empty room.
export function refurnish(g) {
  if (g.furnished) return
  const k = g.keeper
  for (const [id, p] of [
    [g.at, g.walk],
    [k.at, k.body],
  ]) {
    if (shape(g, id).solids.some(([x, z, X, Z]) => p.x > x && p.x < X && p.z > z && p.z < Z))
      Object.assign(p, spawn(g, id))
  }
  k.body.path = []
  k.body.thinking = 0
  k.to = null
  g.furnished = true
}
