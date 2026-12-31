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
      const cost = sound ? 1 + (shut ? 2 : 0) + Number(stairs) : (stairs ? 14 : 7) + (shut ? 3 : 0)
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

export function generate(seed) {
  const g = {
    version: 1,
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
  function link(a, b, state) {
    room(g, a).links.push(b)
    room(g, b).links.push(a)
    if (state) g.doors[edge(a, b)] = { state }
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
  link('lobby', 'office', 'closed')
  link('lobby', 'west')
  link('lobby', 'dining')
  link('lobby', 'east')
  link('luggage', pick(g, ['west', 'east', 'lobby']), 'closed')
  link('dining', 'kitchen')
  link('kitchen', 'east', 'closed')
  link('dining', 'yard', 'closed')
  link('yard', 'gate')
  link('yard', 'shed', 'closed')
  link('garage', 'gate')
  link('garage', pick(g, ['kitchen', 'workshop']), 'closed')
  link('east', 'basement')
  link('basement', 'laundry')
  link('basement', 'boiler')
  link('workshop', pick(g, ['laundry', 'boiler']))
  link('workshop', 'basement', 'closed')
  link('laundry', 'west', 'closed')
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
  for (const f of [2, 3]) {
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
    link(f === 2 ? 'west' : 'w2', w)
    link(f === 2 ? 'east' : 'e2', e)
    link(w, m)
    link(m, e)
    if (room(g, 'linen').floor === f) link('linen', pick(g, [w, m, e]), 'closed')
    const left = pick(g, [1, 2]),
      right = pick(g, [4, 5])
    for (let i = 1; i <= 6; i++) {
      const id = String(f * 100 + i)
      const detail = details.splice(Math.floor(random(g) * details.length), 1)[0]
      add(
        id,
        'Room ' + id,
        detail + ' A telephone stands next to the bed.',
        'bedside drawer|wardrobe|' + pick(g, ['suitcase', 'writing desk', 'coat']),
        'wardrobe',
        f,
      )
      link(i <= left ? w : i <= right ? m : e, id, 'locked')
    }
  }
  // The register gives broad leads. Signed work slips identify exact containers.
  const used = new Set()
  const slips = ['office', 'luggage', 'kitchen', 'dining', 'basement', 'laundry']
  for (const [item, options] of Object.entries(items)) {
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
  return g
}
