import { partition } from './crossings.js?v=14'
// Local metres, facing +Z. Keep the plan independent of render order, links
// (including future staff doors) and gameplay RNG so old saves get the same room.
const east = {
  // Main wall, two back bays, freestanding work area, entrance-side bay.
  Archives: ['boxes', 'ledgers', 'boxes', 'sorting', 'index'],
  Records: ['files', 'index', 'files', 'typing', 'ledgers'],
  'Reading room': ['ledgers', 'ledgers', 'lounge', 'reading', 'lounge'],
  'Club office': ['index', 'ledgers', 'files', 'typing', 'lounge'],
  'Garden office': ['botany', 'files', 'plants', 'typing', 'index'],
  'Potting shed': ['potting', 'plants', 'pots', 'seedlings', 'basin'],
  'Staff room': ['tea', 'lockers', 'basin', 'break', 'lounge'],
  Housekeeping: ['supplies', 'towels', 'basin', 'cart', 'lockers'],
  'Linen room': ['towels', 'towels', 'towels', 'folding', 'basket'],
  Workshop: ['tools', 'supplies', 'lockers', 'vice', 'crates'],
  Laundry: ['washers', 'towels', 'basin', 'basket', 'supplies'],
}
const passage = {
  'Guest wing': ['lounge', 'clock', 'bellcart'],
  'East gallery': ['bust', 'bench', 'vase'],
  'Private club': ['lounge', 'drinks', 'clock'],
  'Winter garden': ['plants', 'bench', 'vase'],
  'Service wing': ['cart', 'lockers', 'basket'],
}
export function roomRole(r) {
  if (r.id.startsWith('e')) return r.name.replace(/ \d+$/, '')
  if (r.type === 'hall') return r.safe ? 'Sanctuary' : r.variant
  if (r.type === 'utility') return 'Stores'
  return r.type
}
const heights = {
  boxes: 2.38,
  ledgers: 2.38,
  files: 1.88,
  index: 1.49,
  lockers: 2.1,
  towels: 2.31,
  supplies: 2.31,
  pots: 2.31,
  clock: 2.26,
  crates: 1.19,
  keys: 2.25,
  lounge: 1.06,
  bench: 0.5,
  nightstand: 0.66,
  basket: 0.88,
  cart: 1,
  washers: 1.13,
  vase: 1.02,
  bust: 1.02,
  plants: 0.83,
  bellcart: 0.69,
}
export function fittings(r) {
  const list = []
  if (!r.section) return list
  if (r.cross) return r.cross.sign ? [partition(r)] : list
  const { W, D, style, flip } = r.layout
  const role = roomRole(r)
  function put(kind, x, z, width, depth, turn = 0) {
    const along = turn % 2 !== 0
    list.push({
      kind,
      x,
      z,
      width,
      depth,
      yaw: (turn * Math.PI) / 2,
      halfX: (along ? depth : width) / 2,
      halfZ: (along ? width : depth) / 2,
      height: heights[kind] ?? 0.83,
    })
  }
  const north = -D / 2 + 0.58
  if (east[role]) {
    const [main, left, right, island, side] = east[role]
    put(main, 3.4, 0.25, 3.68, 0.89, -1)
    put(left, -2.12 * flip, north, 2.36, 0.81)
    put(right, 2.12 * flip, north, 2.36, 0.81)
    put(side, -3.39, 2.7, 1.35, 0.85, 1)
    // Two parallel aisles around the work table. Leave the middle open
    // between the entrance and the staff route, including both ends.
    put(island, -1.48, -2.69 - (D - 12) * 0.24, 1.94, 1, style % 2 ? 1 : 0)
    if (['typing', 'reading', 'break', 'sorting'].includes(island))
      put(
        'chair',
        -1.48 + (style % 2 ? 0.55 : 0),
        -2.69 - (D - 12) * 0.24 + (style % 2 ? 0 : 0.55),
        0.54,
        0.49,
        style % 2 ? 1 : 0,
      )
    if (role === 'Archives' || role === 'Linen room' || role === 'Records')
      put(
        role === 'Archives' ? 'boxes' : role === 'Records' ? 'files' : 'towels',
        1.52,
        1.37,
        1.91,
        0.78,
        -1,
      )
  } else if (r.id.startsWith('w')) {
    // West connecting doors are offset to the left of the beds.
    if (role === 'twin' || role === 'double') {
      put('nightstand', role === 'twin' ? 2.14 : 1.55, north + 0.07, 0.78, 0.7)
      put('lounge', -3.35, 0.16, 2.39, 1, 1)
      put('vanity', 3.4, -3.38, 1.86, 0.78, -1)
      put('bench', 0.21, 2.29, 1.69, 0.66, 2)
    } else if (role === 'Stores') {
      put('crates', -0.34, north, 2.32, 0.85)
      put('supplies', 2.15, north, 2.34, 0.85)
      put('crates', -3.36, 0.2, 3.4, 0.94, 1)
      put('boxes', 1.61, 2, 2, 0.76, 1)
      put('cart', 1.3, -2.68, 1.85, 0.92, flip === 1 ? 1 : 0)
    } else if (role === 'gallery') {
      put('bust', -3.35, 0.18, 1, 1, 1)
      put('vase', 2.95, -3.91, 0.85, 0.85, -1)
      put('bench', 0.52, 2.2, 2.42, 0.71, 2)
      put('bench', 0.52, -2.6, 2.42, 0.71)
    } else {
      put(role === 'club' ? 'cues' : 'drinks', 1.76, north, 3.14, 0.79)
      put('lounge', -0.7, north, 1.68, 0.91)
    }
  } else if (role !== 'service') {
    const bays =
      role === 'Sanctuary'
        ? ['lounge', 'tea', 'plants']
        : role === 'reception'
          ? ['keys', 'lounge', 'bellcart']
          : role === 'winter'
            ? ['plants', 'bench', 'plants']
            : role === 'gallery'
              ? ['bust', 'bench', 'vase']
              : role === 'cards'
                ? ['drinks', 'lounge', 'clock']
                : role === 'club'
                  ? ['cues', 'lounge', 'drinks']
                  : passage[role]
    const bay = (kind, side, z) => {
      const width = ['clock', 'bust', 'vase'].includes(kind) ? 1 : 2.36
      const nearClubDoor = r.variant === 'Private club' && side === -1 && z < 0
      put(
        kind,
        side * (W / 2 - 0.67),
        nearClubDoor ? north + 1.04 : z,
        nearClubDoor ? Math.min(width, 1.38) : width,
        1,
        -side,
      )
    }
    const sign = role === 'reception' ? 1 : flip
    bay(bays[0], sign, -3.54)
    bay(bays[1], -sign, -3.54)
    bay(bays[2], 1, 3.54)
    if (!r.objects.length || role === 'reception') bay(style % 2 ? 'plants' : 'lounge', -1, 3.54)
  }
  return list
}
