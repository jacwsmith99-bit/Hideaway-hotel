// One metre scale. Local north is -Z. A quarter turn rotates a room clockwise.
export const rise = 4.6
// A full extra storey over reception houses the public galleries.
export const heightAt = (f) => rise * (f + (f >= 2 ? 1 : 0))
export const stairRun = (f) => (f === 1 ? 7.2 : 3.6)
export const liftX = 7.55
export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export function worldPoint(r, x, y, z) {
  const L = r.layout,
    [c, s] = directions[(L.rotation + 1) % 4]
  return [L.x + x * c - z * s, L.y + y, L.z + x * s + z * c]
}
export function threshold(r, id) {
  const L = r.layout,
    [side, offset] = L.portals[id]
  const [nx, nz] = directions[side],
    half = (side % 2 ? L.width : L.length) / 2
  return worldPoint(r, nx * half - nz * offset, 0, nz * half + nx * offset)
}
export function normal(r, id) {
  return directions[(r.layout.portals[id][0] + r.layout.rotation) % 4]
}

export function arrange(g) {
  const R = g.rooms
  const original = g.doors
  g.doors = {}
  const key = (a, b) => [a, b].sort().join('/')
  function place(id, x, z, W = 10, D = 10, rotation = 0) {
    const r = R[id],
      L = r.layout
    r.links = []
    Object.assign(L, {
      x,
      z,
      y: heightAt(r.floor),
      rotation,
      width: rotation % 2 ? D : W,
      length: rotation % 2 ? W : D,
      portals: {},
      W,
      D,
    })
  }
  function opening(id, other, side, offset) {
    const L = R[id].layout
    L.portals[other] = [(side + 4 - L.rotation) % 4, offset]
    R[id].links.push(other)
  }
  // Intersect the two wall spans, then assign the same opening on both faces.
  function join(a, b, state, shift = 0) {
    const A = R[a].layout,
      B = R[b].layout
    const vertical = Math.abs(A.x - B.x) === (A.W + B.W) / 2
    const side = vertical ? (A.x < B.x ? 1 : 3) : A.z < B.z ? 2 : 0
    const [nx, nz] = directions[side]
    const t = (L) => L.z * nx - L.x * nz
    const half = (L) => (vertical ? L.D : L.W) / 2
    const low = Math.max(t(A) - half(A), t(B) - half(B)),
      high = Math.min(t(A) + half(A), t(B) + half(B))
    const mid = (low + high) / 2 + shift
    if (
      A.y !== B.y ||
      Math.abs((B.x - A.x) * nx + (B.z - A.z) * nz) !== (vertical ? A.W + B.W : A.D + B.D) / 2 ||
      mid - low < 0.8 ||
      high - mid < 0.8
    )
      throw Error('Invalid doorway ' + a + ' / ' + b)
    opening(a, b, side, mid - t(A))
    opening(b, a, (side + 2) % 4, t(B) - mid)
    if (state) g.doors[key(a, b)] = original[key(a, b)] || { state }
  }
  // Ground level. The stair rooms share their north wall with both flights.
  // The two stair cores flank the original glazed entrance. Clear the
  // entire volume above this level for the ballroom and reception gallery.
  place('lobby', 0, 12, 24, 20)
  place('west', -11, -3, 10, 10)
  place('east', 11, -3, 10, 10)
  place('office', -18, 7, 12, 10)
  place('luggage', -20, -3, 8, 10)
  place('dining', 0, 30, 24, 16)
  place('kitchen', 19, 30, 14, 16)
  join('lobby', 'west')
  join('lobby', 'east')
  join('lobby', 'office', 'closed')
  join('lobby', 'dining')
  join('west', 'luggage', 'closed', -2)
  join('dining', 'kitchen', null, 2)
  const row = (ids, x, z, step = 10) => {
    ids.forEach((id, i) => {
      place(id, x + i * step, z)
      if (i) join(ids[i - 1], id, undefined, 2.4)
    })
  }
  place('s20', -27, 23, 30, 22)
  place('s21', -47, 18, 10, 12)
  place('s22', -47, 29, 10, 10)
  place('s23', -47, 42, 10, 16)
  place('s24', -34, 42, 16, 16)
  place('s25', -19, 42, 14, 16)
  join('s20', 's21', null, 2)
  join('s21', 's22', null, 3)
  join('s20', 'dining', null, 1)
  join('s22', 's23', null, 3)
  join('s23', 's24', null, 3)
  join('s24', 's25', null, 3)
  join('s25', 's20', null, 3)
  join('office', 's20', 'closed', -3.7)
  place('yard', 0, 44, 24, 12)
  place('gate', 0, 55, 24, 10, 2)
  place('garage', 17, 55, 10, 10, 2)
  place('shed', 17, 44, 10, 12)
  join('yard', 'dining', 'closed')
  join('gate', 'yard')
  join('gate', 'garage', null, 2.6)
  join('yard', 'shed', 'closed', 2.6)
  join('shed', 'kitchen', 'closed', 3)
  row(['s30', 's31', 's32'], 27, 45)
  row(['s35', 's34', 's33'], 27, 55)
  join('shed', 's30', null, 2.7)
  join('garage', 's35', 'closed', 2.7)
  join('s32', 's33', null, 3)
  row(['s42', 's41', 's40'], -37, 55)
  row(['s43', 's44', 's45'], -37, 65)
  join('s40', 'gate', null, 2.5)
  join('s42', 's43', null, 3)
  join('s45', 's40', null, 3)
  join('s25', 's40', 'closed', 3)
  place('winter', 19, 12, 14, 20)
  place('baths', 36, 12, 20, 20)
  place('club', 33, 30, 14, 16)
  join('east', 'winter', 'closed')
  join('lobby', 'winter', null, 3)
  join('winter', 'kitchen', 'closed', 4)
  join('winter', 'baths', null, 4)
  join('baths', 'club', 'closed', 4)
  join('club', 'kitchen', 'closed')
  join('s25', 'yard', 'closed')
  place('bar', -33, 5, 18, 14)
  join('office', 'bar', 'closed', 2)
  join('bar', 's20', null, 6)
  R.lobby.text =
    'A double-height hall of veined marble. The grand staircase climbs to a gallery above the front doors. A red runner leads to the dining room.'
  R.dining.text =
    'White linen, tarnished silver and twelve tables set for a midnight supper. The central aisle leads to the courtyard.'
  Object.assign(R.s20, {
    type: 'ballroom',
    hide: 'velvet curtain',
    text: 'Six chandeliers hang over the empty parquet. Wine-red curtains part around the orchestra stage. The dance floor offers no cover.',
  })
  Object.assign(R.s25, {
    type: 'library',
    hide: 'bookcase',
    text: 'Two storeys of books rise above a shaded reading desk. A garden door opens onto the courtyard.',
  })
  R.s21.type = 'music'
  R.s21.text = 'An upright piano stands in a small rehearsal room just off the ballroom.'
  R.s24.type = 'cards'
  for (const [id, h] of Object.entries({
    lobby: 8.85,
    s20: 8.55,
    dining: 5.9,
    s25: 6.8,
    winter: 7,
    baths: 7,
    kitchen: 4.2,
    bar: 4.9,
    club: 4.8,
  }))
    R[id].layout.height = h
  // Basement and attic.
  for (const [left, right] of [
    ['laundry', 'basement'],
    ['s50', 's55'],
  ]) {
    place(left, -11, 0, 10, 16)
    place(right, 11, 0, 10, 16)
  }
  place('boiler', 0, -4, 12, 8)
  place('workshop', 0, 4, 12, 8)
  join('laundry', 'workshop', 'closed')
  join('basement', 'boiler')
  join('boiler', 'workshop', 'closed', 3.7)
  join('workshop', 'basement', 'closed')
  place('s51', 0, -4, 12, 8)
  place('s54', 0, 4, 12, 8)
  place('s52', -11, 13)
  place('s53', 0, 13, 12, 10)
  join('s50', 's51', 'closed')
  join('s51', 's55', null, 2)
  join('s50', 's52', null, 3)
  join('s52', 's53', null, 2)
  join('s53', 's54', null, 3)
  join('s54', 's55', 'closed')
  for (let i = 0; i < 2; i++) {
    const ids = Array.from({ length: 6 }, (_, j) => 's' + i + j)
    row(ids, -21, 13 + i * 10)
  }
  join('s01', 'laundry', 'closed', 3)
  join('s03', 'basement', null, 3)
  join('s00', 's10', null, 3)
  join('s05', 's15', null, 3)
  join('s02', 's12', null, 3)
  // Shared cores, then staggered corridors with unequal bays. Each floor
  // gets a different cross-passage, with a loop or a blind end beyond it.
  for (let f = 2; f <= 5; f++) {
    const w = 'w' + f,
      e = 'e' + f,
      m = 'm' + f,
      h = (i) => 'h' + f + i
    const west = [w, h(0), h(1), h(2), h(3)],
      east = [e, m, h(6), h(5), h(4)]
    const style = (g.seed + f) % 4
    const bridgeAt = [1, 2, 3, 2][style]
    const spans = [
      [16, 16, 16, 16],
      [14, 20, 14, 18],
      [18, 14, 20, 16],
      [20, 18, 16, 20],
    ][style]
    const end = 8 + spans.reduce((a, b) => a + b, 0)
    for (const wing of [west, east]) {
      let z = -8
      wing.forEach((id, i) => {
        const depth = i ? spans[i - 1] : 16
        const offset = i ? (i + style + (wing === east ? 1 : 0)) % 3 : 0
        place(id, (wing === west ? -1 : 1) * (12 + offset), z + depth / 2, 4, depth)
        z += depth
        if (i) join(wing[i - 1], id)
      })
    }
    const lounge = 'p' + f + 1,
      service = 'p' + f + 3,
      cross = 'p' + f + 5
    place(lounge, -5, -4, 10, 8)
    place(service, 5, -4, 10, 8)
    place(cross, 0, end - 4, R[h(3)].layout.x * -1 + R[h(4)].layout.x - 4, 8)
    R[cross].layout.x = (R[h(3)].layout.x + R[h(4)].layout.x) / 2
    join(w, lounge, 'closed')
    join(lounge, service, null, 2.4)
    join(service, e, 'closed')
    join(h(3), cross, 'closed')
    if (style !== 1) join(cross, h(4), 'closed')
    R[service].text = R[service].text.replace('central gallery', 'reading lounge')
    if (R.linen.floor === f) {
      place('linen', 6, 4, 8, 8)
      join(e, 'linen', 'closed')
    }
    const bridge = 'bridge' + f
    const left = R[west[bridgeAt]].layout,
      right = R[east[bridgeAt]].layout
    const bridgeZ = left.z - left.D / 4
    place(bridge, (left.x + right.x) / 2, bridgeZ, right.x - left.x - 4, left.D / 2)
    join(west[bridgeAt], bridge, style === 2 ? 'closed' : null)
    join(bridge, east[bridgeAt], style === 3 ? 'closed' : null)
    let n = 0
    for (const [wing, sign] of [
      [west, -1],
      [east, 1],
    ]) {
      for (let j = 0; j < 5; j++)
        for (const half of [-1, 1])
          for (const side of [sign, -sign]) {
            if (
              side !== sign &&
              (j === 0 || (j === 4 && half === 1) || (j === bridgeAt && half === -1))
            )
              continue
            const hall = wing[j],
              L = R[hall].layout
            const id = String(f * 100 + ++n),
              guest = R[id]
            const depth = side === sign ? (guest.type === 'suite' || f === 5 ? 11 : 7) : 7
            const length = j === 4 ? (half === -1 ? L.D - 8 : 8) : L.D / 2
            const z = L.z + (half * (L.D - length)) / 2
            place(id, L.x + (2 + depth / 2) * side, z, depth, length, side === 1 ? 1 : 3)
            join(hall, id, 'locked')
            if (f === 5 && side === sign && guest.type !== 'twin') {
              guest.type = 'suite'
              guest.text = guest.text.replace(
                'A double bed nearly fills the room.',
                'A wide bed faces a velvet sofa.',
              )
            }
            if (depth < 11 && guest.type === 'suite') {
              guest.type = 'double'
              guest.text = guest.text.replace(
                'A wide bed faces a writing alcove.',
                'A double bed nearly fills the room.',
              )
            }
          }
    }
    // Interconnecting rooms let guests bypass a watched length of hall.
    for (const wing of [west, east]) {
      const pair = R[wing[1 + (style % 3)]].links.filter(
        (x) => /^\d/.test(x) && Math.abs(R[x].layout.x) > 14,
      )
      if (pair.length === 2) join(pair[0], pair[1], 'locked', -1)
    }
    for (const id of [...west, ...east]) {
      const nums = R[id].links.filter((k) => /^\d/.test(k))
      R[id].text = 'The carpet is worn thin outside rooms ' + nums[0] + '–' + nums.at(-1) + '.'
    }
  }
  for (const [x, ids] of [
    [-12, ['laundry', 'west', 'w2', 'w3', 'w4', 'w5', 's50']],
    [12, ['basement', 'east', 'e2', 'e3', 'e4', 'e5', 's55']],
  ]) {
    ids.forEach((id, i) => {
      const L = R[id].layout
      L.stair = x
      if (i) opening(id, ids[i - 1], 0, x - L.x + 0.92)
      if (i < 6) opening(id, ids[i + 1], 0, x - L.x - 0.92)
    })
  }
  for (const id of g.lift.stops) R[id].layout.lift = liftX - R[id].layout.x
  for (const [id, r] of Object.entries(R)) {
    const L = r.layout
    if (/^\d/.test(id)) {
      const flip = L.flip
      r.objects[0].pos = [flip * (r.type === 'twin' ? 1.99 : 1.42), -L.length / 2 + 1, 0]
      // Keep the clear width of interconnecting doors on both sides.
      const along = (sign, preferred) =>
        [preferred, 1.72, -0.58, 0, 2.3, -1.42].find((z) =>
          Object.values(L.portals).every(
            ([side, t]) => side !== (sign > 0 ? 1 : 3) || Math.abs(t * sign - z) > 1.57,
          ),
        )
      r.objects[1].pos = [-flip * (L.width / 2 - 0.52), along(-flip, -0.65), (flip * Math.PI) / 2]
      if (r.objects[2])
        r.objects[2].pos = [flip * (L.width / 2 - 0.52), along(flip, 1.5), (-flip * Math.PI) / 2]
    } else if (id === 'lobby') {
      r.objects[0].pos = [0, 6.25, Math.PI]
      r.objects[1].pos = [-11.84, 5.6, Math.PI / 2]
    } else {
      r.objects.forEach((o, i) => {
        const sign = i ? 1 : -1
        const positions = [0, -2, 2, -4, 4, -6, 6]
        const z = positions.find(
          (z) =>
            Math.abs(z) < L.length / 2 - 0.8 &&
            Object.values(L.portals).every(
              ([s, t]) => s !== (i ? 1 : 3) || Math.abs(t * sign - z) > 1.65,
            ),
        )
        o.pos = [sign * (L.width / 2 - 0.55), z ?? 0, (-sign * Math.PI) / 2]
      })
    }
  }
  g.estate = 1
  g.version = 3
  return g
}
