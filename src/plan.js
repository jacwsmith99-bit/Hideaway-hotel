// One metre scale. Local north is -Z. A quarter turn rotates a room clockwise.
export const rise = 4.6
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
      y: rise * r.floor,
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
  place('lobby', 0, 0, 12, 16)
  place('west', -11, -3, 10, 10)
  place('east', 11, 0, 10, 16)
  place('office', -11, 5, 10, 6)
  place('luggage', -21, -3)
  place('dining', 0, 13, 12, 10)
  place('kitchen', 11, 13)
  join('lobby', 'west', null, -3)
  join('lobby', 'east', null, 3)
  join('lobby', 'office', 'closed')
  join('lobby', 'dining')
  join('west', 'luggage', 'closed', -2)
  join('east', 'kitchen', 'closed')
  join('dining', 'kitchen', null, 2.5)
  const row = (ids, x, z, step = 10) => {
    ids.forEach((id, i) => {
      place(id, x + i * step, z)
      if (i) join(ids[i - 1], id, undefined, 2.4)
    })
  }
  row(['s22', 's21', 's20'], -31, 13)
  row(['s23', 's24', 's25'], -31, 23)
  join('s20', 'dining', null, 2.4)
  join('s22', 's23', null, 3)
  join('s25', 's20', null, 3)
  join('office', 's20', 'closed', 3)
  place('yard', 0, 23, 12, 10)
  place('gate', 0, 33, 12, 10, 2)
  place('garage', 11, 33, 10, 10, 2)
  place('shed', 11, 23)
  join('yard', 'dining', 'closed', -3)
  join('gate', 'yard')
  join('gate', 'garage', null, 2.6)
  join('yard', 'shed', 'closed', 2.6)
  join('shed', 'kitchen', 'closed', 3)
  row(['s30', 's31', 's32'], 21, 23)
  row(['s35', 's34', 's33'], 21, 33)
  join('shed', 's30', null, 2.7)
  join('garage', 's35', 'closed', 2.7)
  join('s32', 's33', null, 3)
  row(['s42', 's41', 's40'], -31, 33)
  row(['s43', 's44', 's45'], -31, 43)
  join('s40', 'gate', null, 2.5)
  join('s42', 's43', null, 3)
  join('s45', 's40', null, 3)
  join('s25', 's40', 'closed', 3)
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
  // Twin long wings. Door offsets line up with the centres of 8 m bays.
  for (let f = 2; f <= 5; f++) {
    const w = 'w' + f,
      e = 'e' + f,
      m = 'm' + f,
      h = (i) => 'h' + f + i
    const west = [w, h(0), h(1), h(2), h(3)],
      east = [e, m, h(6), h(5), h(4)]
    for (const wing of [west, east]) {
      wing.forEach((id, i) => {
        place(id, wing === west ? -12 : 12, 16 * i, 4, 16)
        if (i) join(wing[i - 1], id)
      })
    }
    const lounge = 'p' + f + 1,
      service = 'p' + f + 3,
      cross = 'p' + f + 5
    place(lounge, -5, -4, 10, 8)
    place(service, 5, -4, 10, 8)
    place(cross, 0, 68, 20, 8)
    join(w, lounge, 'closed')
    join(lounge, service, null, 2.4)
    join(service, e, 'closed')
    join(h(3), cross, 'closed')
    join(cross, h(4), 'closed')
    R[service].text = R[service].text.replace('central gallery', 'reading lounge')
    if (R.linen.floor === f) {
      place('linen', 6, 4, 8, 8)
      join(e, 'linen', 'closed')
    }
    const bays = []
    for (const [wing, sign] of [
      [west, -1],
      [east, 1],
    ]) {
      for (let j = 0; j < 5; j++)
        for (const dz of [-4, 4])
          for (const side of [sign, -sign]) {
            if (side !== sign && (j === 0 || (j === 4 && dz === 4))) continue
            bays.push([wing[j], 12 * sign + 6 * side, 16 * j + dz, side])
          }
    }
    // Keep one unoccupied service bay per wing, varying its position by seed.
    for (const offset of [17, 0]) bays.splice(offset + 3 + ((g.seed + f + offset) % 12), 1)
    bays.forEach(([hall, x, z, side], i) => {
      const id = String(f * 100 + i + 1)
      place(id, x, z, 8, 8, side === 1 ? 1 : 3)
      join(hall, id, 'locked')
    })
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
      r.objects[0].pos = [flip * (r.type === 'twin' ? 1.99 : 1.42), -3, 0]
      r.objects[1].pos = [-flip * 3.48, -0.65, (flip * Math.PI) / 2]
      if (r.objects[2]) r.objects[2].pos = [flip * 3.48, 1.5, (-flip * Math.PI) / 2]
    } else if (id === 'lobby') {
      r.objects[0].pos = [0, 1.8, Math.PI]
      r.objects[1].pos = [-5.84, 2.15, Math.PI / 2]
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
  g.version = 3
  return g
}
