import { partition, flightRun, carMotion } from './crossings.js?v=14'
const brass = 0xba904d,
  dark = 0x24191a,
  iron = 0x344044,
  sides = [-1, 1]
export function passage(g, r, t) {
  const {
    scene: p,
    w,
    d,
    H,
    walls,
    group,
    box,
    tube,
    ball,
    mat,
    point,
    floor,
    plaque,
    framed,
    wood,
    shine,
    rug,
    movable,
  } = t
  const { kind, delta, sign } = r.cross
  if (!delta) {
    const f = partition(r)
    if (!f) return
    box(p, f.x, H / 2, 0, f.width, H, f.depth, wood)
    for (const a of sides) {
      const face = group(p, f.x, 0, a * f.halfZ, a < 0 ? Math.PI : 0)
      for (const y of [0.13, 1.04, 2.87]) box(face, 0, y, 0.035, f.width, 0.074, 0.08, brass)
      for (const j of [-2, -1, 0, 1, 2]) box(face, j, 0.56, 0.036, 0.055, 0.88, 0.074, dark)
      framed(face, 0, 1.97, 0.085, 1.24, 1.31, a > 0 ? 'portrait' : 'cameo')
      const x = -a * sign * 1.65
      const arrow = group(face, x, 1.91, 0.13)
      box(arrow, 0, 0, 0, 1.28, 0.58, 0.09, dark)
      box(arrow, 0, 0, 0.06, 0.86, 0.052, 0.024, shine)
      for (const end of sides)
        box(arrow, 0.3 * a * sign, 0.087 * end, 0.06, 0.251, 0.044, 0.024, shine).rotation.z =
          -end * a * sign * 0.74
      rug(p, f.x, a * 1.975, f.width - 0.1, 1.36)
      for (const i of [-1.57, 1.57]) {
        const x = f.x + i
        tube(p, x, H - 0.18, a * 1.98, 0.195, 0.19, brass)
        ball(p, x, H - 0.29, a * 1.98, 0.173, 0.12, 0.173, shine)
      }
      point(p, f.x, 2.34, a * 1.98, 0xffc477, 8, 7)
    }
    const x = sign * (w / 2 - 1.12)
    rug(p, x, 0, 1.67, 5.56)
    point(p, x, 2.33, 0, 0xffd6a0, 6, 5)
    for (const j of [-1, 0, 1])
      framed(walls[sign === 1 ? 1 : 3], j * 2.13, 1.91, 0.11, 1.32, 1.52, j ? 'cameo' : 'portrait')
    return
  }
  const high = Math.max(0, delta),
    low = Math.min(0, delta),
    height = high - low + H
  // Cap the space above and below each opening, including the full drop
  // on a descending flight. The landing door itself is built by wall().
  for (const a of sides) {
    const y = a === 1 ? 0 : delta
    box(
      p,
      0,
      y + ((y === high ? -1 : 1) * Math.abs(delta)) / 2 + (y === high ? 0 : H),
      a * (d / 2 + 0.066),
      w,
      Math.abs(delta) + 0.02,
      0.13,
      dark,
    )
    box(
      p,
      a * (w / 2 + 0.047),
      low + height / 2,
      0,
      0.12,
      height,
      d,
      kind === 'elevator' ? iron : mat(0x988769, 'paper', 2, 2),
    )
    if (y === low && kind === 'stairs') {
      const upper = group(p, 0, 0, a * (d / 2 - 0.028), a === 1 ? Math.PI : 0)
      box(upper, 0, low + H + 1.7, 0, w, 3.4, 0.043, mat(0x887153, 'paper'))
      framed(upper, 0, low + H + 1.68, 0.05, 1.93, 2.31, 'leaded')
      for (const s of sides) box(upper, s * 0.32, low + H + 1.68, 0.15, 0.054, 2.31, 0.063, wood)
    }
    if (r.lit) point(p, 0, y + 2.42, a * (d / 2 - 0.75), 0xffc17b, 9, 6)
  }
  box(p, 0, high + H + 0.041, 0, w, 0.1, d, mat(0xbfa98e, 'plaster'))
  if (kind === 'elevator') {
    const car = group(p)
    const walk = g.walk
    // Call the car to the side the player can approach. The opposite
    // gate stays shut until the cabin has come to rest, even on reload.
    const here = () => g.at === r.id
    const end = () => (here() ? walk.carSide : walk.z > r.layout.z ? 1 : -1)
    const y = () => (here() ? walk.y - r.layout.y : end() > 0 ? 0 : delta)
    movable(car, (_time, _base, origin) => {
      car.position.y = origin.y + y()
    })
    box(car, 0, -0.06, 0, w, 0.12, d, wood)
    floor(car, 0, 0, w - 0.24, d - 0.18, mat(0xb29c86, 'parquet', 2, 2), 0.008)
    box(car, 0, H - 0.06, 0, w, 0.12, d, wood)
    box(car, 0, H - 0.133, 0, 1.45, 0.08, 2.19, brass)
    box(car, 0, H - 0.187, 0, 1.31, 0.043, 2.04, shine)
    for (const a of sides) {
      const side = group(car, a * (w / 2 - 0.07), 0, 0, (-a * Math.PI) / 2)
      box(side, 0, 0.53, 0, d, 1.06, 0.114, wood)
      box(side, 0, 2.72, 0, d, 0.495, 0.114, wood)
      for (const j of sides) box(side, j * 1.56, 1.77, 0, 1.94, 1.45, 0.114, wood)
      for (let j = -4; j <= 4; j++) box(side, j * 0.135, 1.77, 0.076, 0.022, 1.46, 0.044, brass)
      for (const z of [-1, 0, 1]) {
        if (!z) {
          for (const h of [1.065, 2.465]) box(side, 0, h, 0.082, 1.29, 0.056, 0.065, brass)
          continue
        }
        box(side, z * 1.51, 1.77, 0.057, 1.31, 1.35, 0.036, brass)
        box(side, z * 1.51, 1.77, 0.094, 1.22, 1.27, 0.04, 0x2d4842)
      }
      for (const h of [0.1, 0.93, 2.74]) box(side, 0, h, 0.13, d, 0.055, 0.102, brass)
      // Shaft marks slide past the brass observation grille.
      for (let j = 0; j < 12; j++)
        box(p, a * (w / 2 - 0.021), low + 0.52 * j, 0, 0.05, 0.06, 1.4, j % 3 ? brass : shine)
      const wall = group(car, 0, 0, a * (d / 2 - 0.153), a === 1 ? Math.PI : 0)
      for (const b of sides) {
        box(wall, b * 1.278, 1.47, 0, 0.84, 2.96, 0.09, wood)
        box(wall, b * 0.881, 1.187, 0.056, 0.093, 2.38, 0.067, brass)
        const door = group(p, 0, 0, a * (d / 2 - 0.087))
        box(door, 0, 1.17, 0, 0.887, 2.354, 0.08, iron)
        for (const j of [-2, -1, 0, 1, 2]) box(door, j * 0.187, 1.17, 0, 0.02, 2.32, 0.11, brass)
        for (const h of [0.16, 1.02, 2.22]) box(door, 0, h, 0, 0.88, 0.046, 0.12, brass)
        movable(door, (_time, _base, origin) => {
          const shut = here() && walk.car ? carMotion(walk.car.elapsed).shut : 0
          const open = here() && walk.car && walk.car.elapsed > 1.2 ? -end() : end()
          door.position.x = origin.x + b * (0.437 + (a === open ? 1 - shut : 0) * 0.87)
          door.position.y = origin.y + y()
        })
      }
      box(wall, 0, 2.66, 0, 1.87, 0.63, 0.09, wood)
      plaque(
        wall,
        0,
        2.63,
        0.072,
        'Section ' + String(r.section + (a < 0 ? 1 : 0)).padStart(3, '0'),
        1.36,
      )
      box(wall, 0.99, 1.44, 0.062, 0.12, 0.62, 0.089, dark)
      for (const h of [1.25, 1.44, 1.63]) ball(wall, 0.99, h, 0.13, 0.042, 0.042, 0.024, iron)
      const indicator = group(p, -a * 0.99, 1.25, a * (d / 2 - 0.322))
      ball(indicator, 0, 0, 0, 0.044, 0.044, 0.029, shine)
      movable(indicator, (_time, _base, origin) => {
        indicator.position.y = origin.y + y() + (0.38 * (y() - low)) / (high - low)
      })
    }
    return
  }
  const run = flightRun(r.layout),
    step = run / 20
  for (const a of sides) {
    const y = a === 1 ? 0 : delta
    box(p, 0, y - 0.08, a * (d / 2 - 0.8), w, 0.16, 1.6, wood)
    box(p, 0, y + 0.01, a * (d / 2 - 0.8), 1.79, 0.02, 1.6, 0x67292b)
    for (const side of sides) {
      box(p, side * (w / 2 - 0.13), y + 0.93, a * (d / 2 - 0.8), 0.091, 0.085, 1.62, brass)
      box(p, side * (w / 2 - 0.105), y + 1.93, a * (d / 2 - 0.86), 0.14, 0.56, 0.117, shine)
    }
    const rail = box(
      p,
      a * (w / 2 - 0.13),
      0.93 + delta / 2,
      0,
      0.079,
      0.085,
      Math.hypot(delta, run),
      brass,
    )
    rail.rotation.x = Math.atan2(delta, run)
    const side = walls[a > 0 ? 1 : 3]
    for (const j of [-1, 0, 1])
      framed(
        side,
        j * 1.99,
        1.97 + delta * (0.5 - (j * a * 1.99) / run),
        0.08,
        1.06,
        1.23,
        j ? 'portrait' : 'cameo',
      )
  }
  for (let i = 0; i < 20; i++) {
    const y = (delta * (i + (delta > 0 ? 1 : 0))) / 20,
      z = run / 2 - step * (i + 0.5)
    box(p, 0, y - 0.11, z, w, 0.22, step + 0.004, wood)
    box(p, 0, y + 0.007, z, 1.79, 0.018, step, 0x67292b)
    box(p, 0, y + 0.025, z + Math.sign(delta) * (step / 2 - 0.02), 1.91, 0.032, 0.044, brass)
    for (const a of sides) box(p, a * 0.812, y + 0.02, z, 0.038, 0.012, step, brass)
  }
}
