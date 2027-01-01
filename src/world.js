import { arrange } from './plan.js?v=8'
// All mutable state, including the random stream, lives in the save.
export function random(g) {
  g.rng = (Math.imul(1664525, g.rng) + 1013904223) >>> 0
  return g.rng / 4294967296
}
export const pick = (g, list) => list[Math.floor(random(g) * list.length)]
export const edge = (a, b) => [a, b].sort().join('/')
export const door = (g, a, b) => g.doors[edge(a, b)]
export const room = (g, id = g.at) => g.rooms[id]
export const name = (g, id) => room(g, id).name

export function crossingTime(a, b) {
  return a.layout.height >= 5.9 || b.layout.height >= 5.9 ? 2 : 0
}
function acoustics(r) {
  return r.type === 'ballroom' || r.type === 'baths' ? -0.25 : r.type === 'library' ? 0.5 : 0
}
// Weighted paths serve both travel and sound propagation. Return the first
// step as well as total cost so narration never names a distant unseen room.
export function route(g, from, to, sound = false) {
  const queue = [{ id: from, cost: 0 }]
  const seen = new Set()
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost)
    const p = queue.shift()
    if (p.id === to) return p
    if (seen.has(p.id)) continue
    seen.add(p.id)
    for (const id of room(g, p.id).links) {
      if (seen.has(id)) continue
      const shut = door(g, id, p.id)?.state !== 'open' && door(g, id, p.id)
      const stairs = room(g, id).floor !== room(g, p.id).floor
      const cost = sound
        ? 1 + (shut ? 2 : 0) + Number(stairs) + acoustics(room(g, id)) + acoustics(room(g, p.id))
        : crossingTime(room(g, p.id), room(g, id)) + (stairs ? 14 : 7) + (shut ? 3 : 0)
      queue.push({ id, first: p.first || id, cost: p.cost + cost })
    }
  }
  return { cost: Infinity }
}

export const items = {
  'gate key': ['office', 'luggage', '201', '302'],
  'replacement fuse': ['laundry', 'workshop', 'linen', 'kitchen'],
  'security code': ['office', '206', '301', 'dining'],
  'maintenance tool': ['workshop', 'boiler', 'garage', 'shed'],
  flashlight: ['204', '305', 'luggage', 'garage'],
  'release key': ['shed', '306', 'linen', '203'],
}
export const list = (words) => new Intl.ListFormat('en', { type: 'conjunction' }).format(words)

function extensions(g) {
  for (const [id, title, type, text, hide] of [
    [
      'winter',
      'Winter garden',
      'winter',
      'Rain patters overhead. Palms lean across a path to the indoor baths.',
      'palms',
    ],
    [
      'baths',
      'Indoor baths',
      'baths',
      'Blue tiles descend into still water. A narrow path skirts the edge.',
      'screen',
    ],
    [
      'club',
      'Billiard room',
      'club',
      'A single red ball rests on the green baize. A service door leads to the kitchen.',
      'table',
    ],
    [
      'bar',
      'Cocktail lounge',
      'bar',
      'The mirror behind the long bar is silvered with age. Music stands lie stacked by the ballroom doors.',
      'bar',
    ],
    [
      'bridge2',
      'Portrait gallery',
      'gallery',
      'A narrow collection of family portraits connects the two wings.',
      'curtain',
    ],
    [
      'bridge3',
      'Tea salon',
      'salon',
      'A row of cold teapots marks the passage across the light well.',
      'table',
    ],
    ['bridge4', 'Orchid walk', 'winter', 'Behind the glass, a forest of potted orchids.', 'palms'],
    ['bridge5', 'Sky lounge', 'salon', 'Rain streaks the glass above the old estate.', 'chair'],
  ]) {
    g.rooms[id] ??= {
      name: title,
      type,
      text,
      hide,
      links: [],
      loose: [],
      lit: true,
      floor: id.startsWith('bridge') ? Number(id.at(-1)) : 1,
      objects: ['cabinet', 'writing desk'].map((label) => ({
        label,
        open: false,
        searched: false,
        stash: [],
        note: '',
      })),
    }
  }
}
export function generate(seed) {
  const g = {
    version: 3,
    seed,
    rng: seed >>> 0,
    time: 0,
    rooms: {},
    doors: {},
    at: 'lobby',
    seen: {},
    notes: [],
    bag: [],
    light: false,
    hiding: '',
    injury: 0,
    fatigue: 0,
    pace: 'walk',
    previous: null,
    focus: '',
    outcome: '',
    gate: 0,
    encounters: 0,
    threat: false,
    log: [],
    bell: null,
    eventAt: 55,
    hint: {},
    lastSound: null,
  }
  function add(id, name, text, contents, hide = '', floor = 1) {
    g.rooms[id] = {
      name,
      text,
      links: [],
      hide,
      floor,
      lit: true,
      loose: [],
      objects: contents
        .split('|')
        .map((label) => ({ label, open: false, searched: false, stash: [], note: '' })),
    }
  }
  add(
    'lobby',
    'Lobby',
    'Rain ticks against the glass of the locked front entrance. A brass bell sits beside the register on the reception desk. A sign points through the dining room to the side gate.',
    'reception desk|key rack',
    'counter',
  )
  add(
    'office',
    'Office',
    'Six hooks have left pale crosses on the wall. The telephone has no outside line.',
    'filing cabinet|desk drawer',
    'desk',
  )
  add(
    'dining',
    'Dining room',
    'Every place is set for breakfast. Water runs down the windows facing the courtyard.',
    'sideboard|cutlery drawer',
    'table',
  )
  add(
    'kitchen',
    'Kitchen',
    'A blue flame trembles under an empty pot. There are wet shoe prints on the tile, starting at the sink.',
    'cupboard|pantry',
    'worktop',
  )
  add(
    'luggage',
    'Luggage room',
    'Paper tags hang from the handles of a row of identical brown cases.',
    'trunk|suitcase',
    'trunk',
  )
  add(
    'west',
    'West stairs',
    'The carpet stops three steps short of the landing. Bare boards lead up.',
    'cupboard|lost property box',
    'curtain',
  )
  add(
    'east',
    'East stairs',
    'A service stair runs up behind a fire door. A cold draught comes up from the basement.',
    'shelf|cabinet',
    'curtain',
  )
  add(
    'yard',
    'Courtyard',
    'Rain boils in the puddles. A strip of gravel leads from the dining room to the gate.',
    'planter|bench',
    'hedge',
  )
  add(
    'gate',
    'Side gate',
    'The chain is drawn tight. A service plate lists a gate key, a maintenance tool, a flashlight for the recessed contacts, a replacement fuse, a security code and a release key. With all six you could escape.',
    'letterbox|drain',
    'pillar',
  )
  add(
    'garage',
    'Garage',
    'The inspection pit is full of brown water. Tyre marks end at the wall.',
    'toolbox|glove box',
    'car',
  )
  add(
    'shed',
    'Garden shed',
    'The smell of cut grass clings to a coat on a peg.',
    'coat|workbench',
    'sacks',
  )
  add(
    'basement',
    'Basement',
    'A low passage runs under the hotel. A pipe knocks against the ceiling.',
    'crate|shelf',
    'pipes',
    0,
  )
  add(
    'boiler',
    'Boiler room',
    'A red needle quivers just under the stop on the pressure gauge.',
    'parts bin|cabinet',
    'boiler',
    0,
  )
  add(
    'laundry',
    'Laundry',
    'A sheet hangs from a line. Water drips from one corner into a pail.',
    'basket|cupboard',
    'sheet',
    0,
  )
  add(
    'workshop',
    'Workshop',
    'The shapes of missing tools are painted on the pegboard.',
    'workbench|toolbox',
    'bench',
    0,
  )
  add(
    'linen',
    'Linen room',
    'There is a narrow space between two walls of folded cotton.',
    'basket|locker',
    'sheets',
    pick(g, [2, 3]),
  )
  const details = [
    'A ring of tea has dried on the windowsill.',
    'A wall clock lies face down on the carpet.',
    'A wet towel has been pushed under the bathroom door.',
    'The bed is still made. There is a dent in one pillow.',
    'Someone has taken the batteries out of the television remote.',
    'A pair of shoes stands neatly beneath the radiator.',
    'The wallpaper bulges in a long line above the headboard.',
    'The curtains have been pinned together with a tie clip.',
    'There are two toothbrushes in a glass.',
    'A train ticket is wedged into the mirror frame.',
    'The carpet is dark where a chair used to stand.',
    'Three empty cups stand in the sink.',
  ]
  for (const f of [2, 3, 4, 5]) {
    const w = 'w' + f,
      e = 'e' + f,
      m = 'm' + f
    add(
      w,
      'West landing ' + f,
      'A narrow window looks across the roof of the dining room.',
      'radiator|plant pot',
      'curtain',
      f,
    )
    add(
      m,
      'Gallery ' + f,
      'A dogleg in the corridor cuts off the view from one end to the other.',
      'console table|vase',
      'alcove',
      f,
    )
    add(
      e,
      'East landing ' + f,
      'A trolley has worn two tracks through the carpet.',
      'trolley|bin',
      'trolley',
      f,
    )
    for (let i = 1; i <= 6; i++) {
      const id = String(f * 100 + i)
      const detail = pick(g, details)
      add(
        id,
        'Room ' + id,
        detail + ' A telephone stands next to the bed.',
        'bedside drawer|wardrobe|' + pick(g, ['suitcase', 'writing desk', 'coat']),
        'wardrobe',
        f,
      )
    }
    // A second corridor loops around the stair cores on each floor.

    for (let j = 0; j < 7; j++) {
      const id = 'h' + f + j

      const first = f * 100 + 7 + 4 * j
      add(
        id,
        'Wing ' + f + (j + 1),
        'A faded brass arrow points to rooms ' +
          first +
          '–' +
          Math.min(first + 3, f * 100 + 32) +
          '. The carpet has worn thin down the middle.',
        'trolley|waste bin',
        'trolley',
        f,
      )
      for (let n = first; n <= Math.min(first + 3, f * 100 + 32); n++) {
        const type = pick(g, ['double', 'twin', 'suite'])
        add(
          String(n),
          'Room ' + n,
          {
            double: 'A double bed nearly fills the room.',
            twin: 'The twin beds have been pulled apart.',
            suite: 'A wide bed faces a writing alcove.',
          }[type] +
            ' ' +
            pick(g, details) +
            ' A telephone stands next to the bed.',
          'bedside drawer|wardrobe|' + pick(g, ['suitcase', 'writing desk', 'trunk', 'cabinet']),
          'wardrobe',
          f,
        )
        room(g, n).type = type
      }
    }
    for (const [j, label, desc, contents, cover] of [
      [
        1,
        'Reading lounge',
        'Paperbacks lean together in the damp.',
        'bookcase|writing desk',
        'desk',
      ],
      [
        3,
        'Service passage',
        'A shortcut to the reading lounge runs behind the wallpaper.',
        'locker|toolbox',
        'pipes',
      ],
      [
        5,
        'Housekeeping',
        'Someone has been cutting the labels out of the sheets.',
        'locker|basket',
        'trolley',
      ],
    ]) {
      const id = 'p' + f + j
      add(id, label + ' ' + f, desc, contents, cover, f)
    }
  }

  // The floor plan connects these service areas and outdoor paths.
  const circuits = [
    [
      0,
      'utility',
      [
        'Pump hall|One valve is still warm.',
        'Cistern|A hollow drip comes back twice.',
        'Filter bay|The filters are black with silt.',
        'Drying room|Cotton sheets brush the pipes.',
        'Press room|The rollers are still.',
        'Soap store|A chemical smell stings your nose.',
      ],
    ],
    [
      0,
      'utility',
      [
        'Fuse room|A porcelain breaker lies in pieces.',
        'Cable tunnel|Canvas cables disappear into the brickwork.',
        'Generator room|The floor vibrates underfoot.',
        'Coal store|There are prints in the dust.',
        'Ash pit|A cold shovel rests against the wall.',
        'Meter room|Every needle points to zero.',
      ],
    ],
    [
      1,
      'lounge',
      [
        'Ballroom|A polished floor reflects the ceiling lights.',
        'Bandstand|The last song is still on the music stand.',
        'Green room|Someone has turned the mirror to the wall.',
        'Cloakroom|Brass hooks carry numbered tickets.',
        'Card room|The deck is missing all four queens.',
        'Library|The atlas is open to a blank page.',
      ],
    ],
    [
      1,
      'outside',
      [
        'Rose garden|Bare stems scrape the iron fence.',
        'Orchard|Rotten apples split beneath your shoes.',
        'Mill path|Water moves under the stones.',
        'Footbridge|The rails are slick with moss.',
        'Pond|A row of hotel windows trembles on the surface.',
        'Potting yard|Trays of dead seedlings sit in the rain.',
      ],
    ],
    [
      1,
      'outside',
      [
        'Motor court|Rain gathers in two long tyre marks.',
        'Carriage road|You can just see the lights of the hotel.',
        'Pine walk|The trees lean over the fence.',
        'Tennis court|The net has been cut down.',
        'Pool terrace|A towel hangs from the rail.',
        'Fountain|The stone basin is full of black leaves.',
      ],
    ],
    [
      6,
      'attic',
      [
        'West loft|Cold air comes through a broken skylight.',
        'Archive|Guest records go back a hundred years.',
        'Rafter walk|The timber bows under your weight.',
        'Clock chamber|The mechanism is missing a tooth.',
        'Prop store|A costume has been left hanging inside out.',
        'East loft|A staircase leads down to the fifth floor.',
      ],
    ],
  ]
  circuits.forEach(([f, type, places], i) => {
    const [stuff, cover] = {
      utility: ['toolbox|locker', 'pipes'],
      outside: ['bench|planter', 'hedge'],
      lounge: ['cabinet|writing desk', 'curtain'],
      attic: ['trunk|suitcase', 'trunk'],
    }[type]
    places.forEach((data, j) => {
      const id = 's' + i + j,
        [label, desc] = data.split('|')
      add(id, label, desc, stuff, cover, f)
      room(g, id).type = type
    })
  })
  g.lift = { floor: 1, stops: ['basement', 'east', 'p23', 'p33', 'p43', 'p53'] }
  for (const id of g.lift.stops)
    room(g, id).text +=
      ' A service lift serves floors 0–5. The basement is 0, reception is 1. Try “ride lift to 4”.'

  extensions(g)
  // Distinct key destinations across the wings and service circuits.
  const guestAt = (f) => String(f * 100 + 7 + Math.floor(random(g) * 26))
  const circuit = (i) => 's' + i + Math.floor(random(g) * 6)
  const extra = [
    [guestAt(4), guestAt(5), circuit(2), 'bar', 's20'],
    [circuit(1), circuit(0), 'p43'],
    [guestAt(3), guestAt(5), circuit(5), 'bridge2', 'bridge5'],
    [circuit(0), circuit(4), 'p35'],
    [guestAt(2), guestAt(4), circuit(3), 'baths', 'winter'],
    [guestAt(5), guestAt(3), circuit(5), 'club', 'bridge3', 'bridge4'],
  ]
  // The register gives broad leads. Signed work slips identify exact containers.
  const used = new Set()
  const slips = ['office', 'luggage', 'kitchen', 'dining', 'basement', 'laundry']
  for (const [index, item] of Object.keys(items).entries()) {
    const options = [...items[item], ...extra[index], ...extra[index]]
    const id = pick(
      g,
      options.filter((x) => !used.has(x)),
    )
    used.add(id)
    const obj = pick(g, room(g, id).objects)
    obj.stash.push(item)
    g.hint[item] = id
    const source = slips.splice(
      slips.findIndex((x) => x !== id),
      1,
    )[0]
    room(g, source).objects[0].note =
      '“Left the ' + item + ' in the ' + obj.label + ' — ' + name(g, id) + '. Return to reception.”'
  }
  room(g, 'lobby').objects[0].note =
    'The register lists six outstanding loans.\n' +
    Object.entries(g.hint)
      .map(([item, id]) => item + ' — ' + name(g, id))
      .join('\n')
  room(g, 'lobby').objects[0].note += '\nFor directions, type “route to” and a location.'
  const start = pick(g, ['garage', 'workshop', 'boiler', 'shed', 'w3', 'e3', 'laundry'])
  g.keeper = {
    at: start,
    next: 10,
    to: null,
    mode: 'routine',
    lead: null,
    until: 0,
    patience: 35 + Math.floor(random(g) * 55),
    acuity: random(g),
    marks: {},
    last: null,
  }
  return furnish(g)
}

// Coordinates are room-local metres. Derive decoration independently of AI RNG.
// Furnishing also upgrades earlier runs while keeping their item locations.
export function furnish(g) {
  extensions(g)
  g.view = { turn: 0 }
  for (const [id, r] of Object.entries(g.rooms)) {
    const decor = { rng: g.seed }
    for (const ch of id) decor.rng = Math.imul(decor.rng ^ ch.charCodeAt(0), 16777619) >>> 0
    const roll = () => random(decor)
    r.type ||= /^\d/.test(id)
      ? 'double'
      : /^h\d|^[mew]\d/.test(id)
        ? 'hall'
        : ['yard', 'gate'].includes(id)
          ? 'outside'
          : r.floor === 0
            ? 'utility'
            : id
    // Keep the original decorative random sequence for existing rooms.
    if (/^\d/.test(id)) roll()
    r.layout = { flip: roll() < 0.5 ? -1 : 1, style: Math.floor(roll() * 5) }
  }
  return arrange(g)
}

// Preserve discovered objects, dropped items, the keeper and the active run.
// The first release lacked the extra rooms. Populate those with empty furniture.
export function migrate(g) {
  if (g.version === 3 && g.estate) return g
  if (g.version === 1) {
    const expanded = generate(g.seed)
    for (const [id, r] of Object.entries(expanded.rooms))
      if (!g.rooms[id]) {
        for (const o of r.objects) {
          o.stash = []
          o.note = ''
        }
        g.rooms[id] = r
      }
    g.lift = expanded.lift
  }
  g.previous = null
  g.keeper.to = null
  g.keeper.last = null
  g.focus = ''
  furnish(g)
  if (g.field) g.field.blocked = {}
  for (const [id, memory] of Object.entries(g.seen)) {
    memory.doors = Object.fromEntries(g.rooms[id].links.map((x) => [x, door(g, id, x)?.state]))
  }
  g.log.push({
    kind: 'aside',
    text: 'The floor plan has changed. Type “look” for the current exits or “route to” followed by a destination for directions.',
  })
  g.log = g.log.slice(-300)
  return g
}
