import { dressRoom } from './furnishings.js?v=13'
import { stairX } from './plan.js?v=13'
// Viewpoints are in room-local metres. Last three values give the look target.
export const viewpoints = {
  lobby: {
    'front doors': [0, 0, -6.3, 0, 1.85, -10],
    'grand staircase': [stairX, 0, 0.8, 0, 5, -9],
    mezzanine: [0, 4.6, -8.75, 0, 1.4, 4],
    reception: [0, 0, 8.55, 0, 2.8, -6],
  },
  s20: {
    'dance floor': [0, 0, 0, 0, 2.3, -10],
    stage: [2.6, 0.85, -9, 0, 1, 4],
    'velvet curtain': [-6, 0, -6, 0, 2, 1],
    'ballroom entrance': [0, 0, 8, 0, 2.9, -10],
  },
  dining: {
    'centre aisle': [0, 0, 0, 0, 1.6, 8],
    'supper table': [1.1, 0, 2.15, 2.85, 0.87, 0],
    'serving station': [-5, 0, -6.8, -8, 1.4, 1],
  },
  baths: { poolside: [6.7, 0, 3, 0, 0.1, 0] },
  winter: { 'palm court': [0, 0, 0, 4, 1.6, 1] },
  s25: { 'reading desk': [0, 0, 2, 0, 1, -4] },
}
export function facing(id, spot, turn) {
  const pos = viewpoints[id]?.[spot]
  if (!pos) return turn
  const [x, , z, a, , c] = pos
  return (turn + 4 + Math.round((Math.atan2(a - x, z - c) * 2) / Math.PI)) % 4
}
export function decorate(r, id, tools) {
  const {
    scene: p,
    walls,
    w,
    d,
    H,
    group,
    box,
    tube,
    ball,
    mat,
    point,
    floor,
    framed,
    plaque,
    shadow,
    rug,
    lamp,
    wood,
    shine,
  } = tools
  const pi = Math.PI,
    gold = 0xbf914d,
    walnut = 0x42231b,
    ink = 0x211819,
    ivory = 0xe7d5af,
    wine = 0x742330
  const type = r.type
  function chandelier(x, z, y, size = 1) {
    const q = group(p, x, y, z)
    const chain = H - y
    tube(q, 0, chain / 2, 0, 0.035, chain, gold)
    tube(q, 0, 0.18, 0, 0.13, 1.05, gold)
    ball(q, 0, -0.13, 0, 0.37, 0.48, 0.37, shine)
    for (let i = 0; i < 10; i++) {
      const arm = group(q, 0, 0, 0, (pi * i) / 5)
      box(arm, size * 0.5, 0, 0, size, 0.052, 0.06, gold)
      tube(arm, size, 0.08, 0, 0.058, 0.4, gold)
      tube(arm, size, 0.33, 0, 0.124, 0.21, shine)
      ball(arm, size * 0.78, -0.17, 0, 0.045, 0.15, 0.045, shine)
      const wire = box(arm, size * 0.45, 0.57, 0, 0.023, 1.43, 0.023, gold)
      wire.rotation.z = 0.73
    }
    if (r.lit) point(q, 0, -0.35, 0, 0xffce88, 39, 14)
  }
  function column(x, z) {
    tube(p, x, H / 2, z, 0.31, H, ivory)
    for (const h of [0.48, H - 0.48]) {
      box(p, x, h, z, 0.91, 0.86, 0.91, wood)
      for (const j of [-0.4, 0.4]) box(p, x, h + j, z, 1, 0.09, 1, gold)
    }
    for (const h of [1, 1.15, H - 1]) tube(p, x, h, z, 0.365, 0.075, gold)
    shadow(p, x, z, 2.2, 2.2)
  }
  function rail(x, y, z, len, angle = 0) {
    const q = group(p, x, y, z, angle)
    for (const h of [0.11, 0.95]) box(q, 0, h, 0, len, 0.11, 0.13, walnut)
    box(q, 0, 1.02, 0, len, 0.033, 0.14, gold)
    for (let i = 0; i <= len * 3; i++)
      tube(
        q,
        i / 3 - len / 2,
        0.51,
        0,
        i % 6 === 0 ? 0.075 : 0.032,
        0.98,
        i % 6 === 0 ? walnut : gold,
      )
  }
  function palm(x, z) {
    tube(p, x, 0.45, z, 0.46, 0.9, walnut)
    tube(p, x, 0.88, z, 0.51, 0.1, gold)
    tube(p, x, 1.55, z, 0.11, 1.55, walnut)
    for (let i = 0; i < 10; i++) {
      const q = group(p, x, 2.03, z, (pi * i) / 5)
      ball(q, 0.55, (i % 2) * 0.43, 0, 0.88, 0.11, 0.24, i % 2 ? 0x385638 : 0x203e33).rotation.z =
        i % 2 ? 0.7 : -0.28
    }
  }
  function sofa(x, z, a) {
    const q = group(p, x, 0, z, a)
    box(q, 0, 0.39, 0, 2.9, 0.55, 1, wine)
    box(q, 0, 0.83, -0.43, 2.85, 1, 0.22, wine)
    for (const s of [-1, 1]) box(q, s * 1.36, 0.69, 0, 0.27, 0.48, 1.08, walnut)
    for (let j = -4; j <= 4; j++) ball(q, 0.29 * j, 1, -0.31, 0.03, 0.03, 0.03, gold)
  }
  if (H > 4.5) {
    for (const wall of walls) {
      const len = walls.indexOf(wall) % 2 ? d : w
      for (const h of [H - 0.47, H - 0.57, 3.36]) box(wall, 0, h, 0.1, len, 0.09, 0.16, gold)
    }
    for (let i = -1; i <= 1; i++) {
      box(p, 0, H - 0.14, i * d * 0.32, w, 0.28, 0.24, wood)
      box(p, i * w * 0.29, H - 0.14, 0, 0.24, 0.28, d, wood)
    }
  }
  if (r.section) {
    dressRoom(r, tools)
    // Unreachable tiers repeat the current section number above the player.
    if (r.impossible) {
      for (const side of [1, 3])
        for (let y = 3.55; y + 2.6 < H; y += 3) {
          const wall = walls[side]
          box(wall, 0, y, 0.28, d, 0.19, 0.58, walnut)
          box(wall, 0, y + 0.07, 0.59, d, 0.06, 0.06, gold)
          for (const x of [-4, -2, 0, 2, 4]) {
            box(wall, x, y + 1.24, 0.12, 1.31, 2.42, 0.13, ink)
            box(wall, x, y + 1.22, 0.21, 1.12, 2.19, 0.09, wood)
            plaque(wall, x, y + 1.7, 0.28, String(r.section), 0.6)
            ball(wall, x + 0.38, y + 1.06, 0.31, 0.072, 0.072, 0.072, gold)
            box(wall, x, y + 0.13, 0.28, 1.16, 0.045, 0.21, shine)
          }
        }
      chandelier(0, 0, 3.95, 1.22)
    }
    if (r.variant === 'Winter garden' && type === 'hall') {
      for (const side of [0, 2])
        for (const x of [-w * 0.32, w * 0.32]) {
          if (
            !Object.values(r.layout.portals).some(([s, t]) => s === side && Math.abs(t - x) < 1.6)
          )
            framed(walls[side], x, 1.7, 0.16, 1.35, 2.3, 'window')
        }
    }
    if (type === 'reception') {
      chandelier(0, -2.9, 3.36, 1.25)
      for (const sign of [-1, 1]) {
        framed(walls[0], sign * 3.55, 2.38, 0.18, 2.35, 3.7, 'window')
        for (const edge of [-1, 1]) {
          const x = sign * 3.55 + edge * 1.31
          for (let j = 0; j < 4; j++) tube(walls[0], x + j * 0.082, 2.4, 0.23, 0.081, 4.32, wine)
          box(walls[0], x + 0.12, 1.32, 0.25, 0.43, 0.13, 0.18, gold)
        }
      }
      plaque(walls[0], 0, 4.58, 0.22, 'Hideaway Hotel', 3.55)
      rug(p, 0, 0, 4.4, d - 0.3)
      entrance({ ...tools, walls: [walls[2]], unlocked: 0 })
    }
    if (r.screen) {
      const screen = group(p, r.screen.x, 0, r.screen.z)
      for (let x = -1; x <= 1; x++) {
        const leaf = group(screen, x * 0.84, 0, 0, x * 0.22)
        box(leaf, 0, 1.14, 0, 0.83, 2.18, 0.11, walnut)
        box(leaf, 0, 1.24, 0, 0.74, 1.81, 0.13, mat(0x92482e, 'paper'))
        for (const h of [0.34, 1.87, 2.13]) box(leaf, 0, h, 0, 0.84, 0.035, 0.16, gold)
        for (const j of [-1, 1]) box(leaf, j * 0.38, 1.14, 0, 0.05, 2.28, 0.15, wood)
      }
    }
    if (r.safe) {
      point(p, 0, 2.45, 0, 0x56ffb0, 24, 8)
      plaque(walls[0], -1.9, 2.55, 0.2, 'Sanctuary', 1.46)
    }
    if (id.startsWith('h') && (type === 'hall' || type === 'gallery')) {
      for (const side of [1, 3])
        for (const sign of [-1, 1]) {
          const x = sign * (d / 2 - 0.59)
          const mount = group(walls[side], x, 2.03, 0.17)
          box(mount, 0, 0, 0, 0.15, 0.66, 0.11, walnut)
          tube(mount, 0, 0.04, 0.12, 0.095, 0.37, shine)
          for (const h of [-0.18, 0.26]) tube(mount, 0, h, 0.12, 0.13, 0.065, gold)
        }
    }
    if (H > 4.5 && type === 'gallery') chandelier(0, 0, 3.65, 1.25)
    if (type === 'utility') {
      for (const x of [-1, 1]) box(p, x, H - 0.12, 0, 0.16, 0.13, 3.9, shine)
    }
  }
  if (id === 'lobby') {
    rug(p, 0, 0, 4.65, 19.9)
    box(p, 0, 4.41, -8.85, w, 0.38, 2.3, wood)
    rail(0, 4.6, -7.69, 5.72)
    for (const s of [-1, 1]) {
      box(p, 9.95 * s, 4.41, 1.15, 4.1, 0.38, 17.7, wood)
      rail(7.91 * s, 4.6, 1.15, 17.7, pi / 2)
      rail(6.86 * s, 4.6, -7.69, 2.12)
      for (const z of [-6, 0, 6]) column(s * 7.7, z)
      for (const z of [-5, 1, 6]) framed(walls[s === 1 ? 1 : 3], z, 6.47, 0.1, 2.35, 2.69, 'window')
      sofa(5.6 * s, 1, (-pi * s) / 2)
      tube(p, 5.6 * s, 0.34, 3.35, 0.35, 0.68, walnut)
      lamp(p, 5.6 * s, 0.68, 3.35)
      const flight = group(p, s * stairX)
      for (let i = 0; i < 24; i++) {
        const h = ((i + 1) * 4.6) / 24,
          z = -0.65 - i * 0.3
        box(flight, 0, h / 2, z, 3, h, 0.302, wood)
        box(flight, 0, h + 0.014, z, 2.07, 0.028, 0.301, wine)
        box(flight, 0, h, z + 0.15, 2.07, 0.027, 0.033, gold)
        for (const a of [-1, 1]) {
          box(flight, a * 1.45, h + 0.46, z, 0.05, 0.98, 0.05, gold)
          if (i % 6 === 0) ball(flight, a * 1.45, h + 0.98, z, 0.1, 0.1, 0.1, shine)
        }
      }
      for (const a of [-1, 1]) {
        box(flight, 1.45 * a, 3.34, -4.1, 0.15, 0.13, 8.55, wood).rotation.x = Math.atan2(4.6, 7.2)
        box(flight, 1.45 * a, 0.61, -0.53, 0.2, 1.22, 0.2, wood)
        ball(flight, 1.45 * a, 1.32, -0.53, 0.14, 0.14, 0.14, shine)
      }
      for (let j = 0; j < 5; j++) {
        box(
          flight,
          -s * 1.51,
          0.21 + j * 0.29,
          -1.9 - 1.38 * j,
          0.05,
          0.28 + j * 0.52,
          0.93,
          walnut,
        )
      }
    }
    framed(walls[0], 0, 6.5, 0.18, 5.2, 2.55, 'window')
    plaque(walls[0], 0, 8.17, 0.24, 'The Grand Estate', 2.5)
    chandelier(0, 0.3, 5.96, 1.46)
    for (const x of [-5, 5]) chandelier(x, -4.3, 5.67, 0.95)
    if (r.lit) point(p, 0, 2.8, 6, 0xffcb93, 18, 9)
    entrance(tools)
  }
  function piano(x, y, z) {
    box(p, x, y + 0.71, z, 2.85, 1.42, 0.7, ink)
    box(p, x, y + 0.67, z + 0.47, 2.77, 0.07, 0.3, ivory)
    for (let j = -14; j <= 14; j++)
      if (![2, 6].includes((j + 14) % 7))
        box(p, x + j * 0.09, y + 0.73, z + 0.4, 0.035, 0.04, 0.16, ink)
    box(p, x, y + 1.46, z, 2.99, 0.08, 0.83, walnut)
    lamp(p, x + 0.92, y + 1.5, z)
  }
  if (type === 'music') {
    piano(0, 0, -4.4)
    box(p, 0, 0.28, -3.25, 1.3, 0.56, 0.5, walnut)
    for (const s of [-1, 1]) framed(walls[0], s * 3, 1.67, 0.11, 1.46, 2.12, 'window')
  }
  if (id === 's20') {
    // Box seats face the orchestra across the full length of the floor.
    for (const x of [-8, 0, 8]) {
      box(p, x, 3.96, 9.8, 6.6, 0.44, 2.4, wood)
      rail(x, 4.18, 8.61, 6.6)
      for (const s of [-1, 1]) {
        rail(x + s * 3.28, 4.18, 9.8, 2.4, pi / 2)
        for (let j = 0; j < 4; j++)
          tube(p, x + s * (3.05 - 0.24 * j), 5.96, 9.12, 0.17, 3.6, j % 2 ? wine : 0x52141b)
      }
      box(p, x, 7.66, 9.14, 6.6, 0.22, 0.33, gold)
      framed(walls[2], -x, 5.75, 0.13, 3.4, 2.53, 'window')
      framed(walls[2], -x, 2.22, 0.14, 3.6, 1.85, 'landscape')
    }
    // Parquet border, proscenium, velvet swags and orchestra steps.
    for (const s of [-1, 1]) {
      for (const z of [-6, 0, 6]) column(s * 11, z)
      for (const x of [-6, 0, 6]) framed(walls[s < 0 ? 3 : 1], x, 5.3, 0.12, 3.34, 3.4, 'window')
      box(p, s * 9.4, 0.02, 0, 0.18, 0.025, 15, gold)
      box(p, 0, 0.02, s * 7.44, 19, 0.025, 0.16, gold)
      sofa(s * 13.65, -2, (-s * pi) / 2)
    }
    box(p, 0, 0.425, -9.6, 14, 0.85, 2.8, wood)
    box(p, 0, 0.8, -8.2, 14, 0.095, 0.12, gold)
    for (let i = 0; i < 5; i++) {
      box(p, 0, 0.085 * (i + 1), -6.76 - 0.32 * i, 4, 0.17 * (i + 1), 0.325, wood)
      box(p, 0, 0.17 * (i + 1), -6.76 - 0.32 * i, 3, 0.02, 0.32, wine)
    }
    for (let i = -20; i <= 20; i++) {
      const side = Math.abs(i) >= 13
      tube(
        p,
        i * 0.338,
        side ? 3.67 : 3.8,
        side ? -8.52 : -10.55,
        0.219,
        5.9,
        i % 2 ? 0x7e172a : 0x4a1021,
      )
    }
    for (let i = -3; i <= 3; i++) ball(p, i * 1.88, 6.32, -8.34, 1.41, 0.74, 0.28, wine)
    box(p, 0, 6.94, -8.4, 14.5, 0.2, 0.3, gold)
    piano(0, 0.85, -9.39)
    for (const x of [-7, 0, 7]) for (const z of [-3.8, 4.1]) chandelier(x, z, 5.6, 1.23)
    if (r.lit) point(p, 0, 3.5, -6.8, 0xffcf99, 42, 11)
  }
  if (id === 'dining') {
    rug(p, 0, 0, 2.21, 15.9)
    for (const z of [-4.6, 0, 4.6]) {
      chandelier(0, z, 3.91, 0.96)
      for (const x of [-7.8, -2.85, 2.85, 7.8]) {
        const q = group(p, x, 0, z)
        shadow(q, 0, 0, 3.3, 3.3)
        tube(q, 0, 0.48, 0, 0.22, 0.94, walnut)
        tube(q, 0, 0.68, 0, 1.04, 0.47, ivory)
        tube(q, 0, 0.88, 0, 1.05, 0.04, gold)
        tube(q, 0, 1.05, 0, 0.075, 0.3, gold)
        tube(q, 0, 1.29, 0, 0.165, 0.24, shine)
        for (let i = 0; i < 4; i++) {
          const chair = group(q, 0, 0, 0, (i * pi) / 2)
          tube(chair, 0, 0.93, 0.71, 0.179, 0.025, 0xfff4dc)
          tube(chair, 0.25, 1.02, 0.58, 0.052, 0.19, 0x94aaa2)
          box(chair, 0, 0.47, 1.23, 0.52, 0.12, 0.52, wood)
          box(chair, 0, 0.71, 1.46, 0.54, 0.8, 0.09, wood)
          box(chair, 0, 0.91, 1.52, 0.43, 0.34, 0.04, wine)
          for (const s of [-1, 1]) box(chair, s * 0.2, 0.23, 1.1, 0.075, 0.46, 0.075, walnut)
        }
      }
    }
    for (const x of [-8, -4, 4, 8]) framed(walls[2], x, 2.66, 0.1, 2.75, 3.86, 'window')
    for (const x of [-7, 7]) {
      box(p, x, 0.54, -7.52, 6, 1.08, 0.8, wood)
      for (let j = -3; j <= 3; j++) ball(p, x + j * 0.77, 1.11, -7.5, 0.31, 0.22, 0.26, 0xa79c84)
    }
  }
  if (type === 'winter') {
    for (const s of [-1, 1])
      for (const i of [-1, 0, 1]) {
        if (id === 'winter') palm(s * w * 0.26, i * d * 0.26)
        else {
          const pot = group(p, s * w * 0.26, 0, i * d * 0.26)
          tube(pot, 0, 0.48, 0, 0.34, 0.96, walnut)
          tube(pot, 0, 0.96, 0, 0.4, 0.09, gold)
          for (let j = -1; j <= 1; j++) {
            const stem = group(pot, 0, 1, 0, j * 2.1)
            tube(stem, 0.13, 0.38, 0, 0.017, 0.82, 0x334b26).rotation.z = -0.32
            ball(stem, 0.22, 0.11, 0, 0.38, 0.09, 0.13, 0x325133).rotation.z = 0.33
            for (let k = 0; k < 3; k++)
              ball(
                stem,
                0.21 + k * 0.055,
                0.61 + k * 0.12,
                0,
                0.102,
                0.09,
                0.082,
                k === 1 ? ivory : 0xca6695,
              )
          }
          if (r.lit && i === 0) point(pot, 0, 2.5, 0, 0xffdea4, 10, 6)
        }
        const side = s === 1 ? 0 : 2
        if (
          !Object.values(r.layout.portals).some(
            ([a, b]) => a === side && Math.abs(b - i * w * 0.3) < w * 0.095 + 1.35,
          )
        )
          framed(walls[side], i * w * 0.3, H * 0.52, 0.12, w * 0.19, H * 0.72, 'window')
      }
    for (let i = -2; i <= 2; i++) box(p, 0, H - 0.28, i * d * 0.19, w, 0.25, 0.14, 0x263d34)
  }
  if (type === 'baths') {
    floor(p, 0, 0, 11, 13, mat(0x2b6773, 'tile', 4, 5), 0.032)
    for (const x of [-5.5, 5.5]) box(p, x, 0.1, 0, 0.24, 0.2, 13, ivory)
    for (let j = -3; j <= 3; j++) box(p, 1.4 * j, 0.045, 0, 0.06, 0.016, 12.9, 0x213c54)
    for (const x of [-6, 0, 6]) framed(walls[0], x, 3.44, 0.16, 4, 4.45, 'window')
    for (const x of [-5, 5]) if (r.lit) point(p, x, 2, 0, 0x79dfff, 34, 14)
  }
  if (type === 'library' || (type === 'gallery' && !(r.section && id.startsWith('e')))) {
    for (const side of [0, 2])
      for (let i = -2; i <= 2; i++) {
        const wall = walls[side],
          x = i * w * 0.185
        if (
          Object.values(r.layout.portals).some(
            ([s, t]) => side === s && Math.abs(t - x) < w * 0.093 + 0.85,
          )
        )
          continue
        if (type === 'gallery') {
          framed(wall, x, 1.85, 0.12, 1.5, 1.8, i % 2 ? 'portrait' : 'cameo')
          continue
        }
        box(wall, x, 2.95, 0.42, w * 0.18, 5.9, 0.64, wood)
        for (let j = 0; j < 10; j++) {
          box(wall, x, 0.27 + j * 0.55, 0.8, w * 0.18, 0.07, 0.17, walnut)
          for (let k = -5; k <= 5; k++)
            box(
              wall,
              x + k * 0.21,
              0.5 + j * 0.55,
              0.79,
              0.19,
              0.34 + 0.05 * ((j + k + 6) % 3),
              0.11,
              [wine, 0x284944, 0x816038, 0x49231b][(j + k + 8) % 4],
            )
        }
      }
    if (type === 'library') {
      chandelier(0, 0, 4.3)
      box(p, 0, 0.48, -3, 4, 0.96, 1.5, wood)
      lamp(p, 0, 0.98, -3)
    }
  }
  if (type === 'salon')
    for (const side of [0, 2])
      for (const x of [-0.3, 0, 0.3]) {
        framed(walls[side], w * x, 1.68, 0.13, 3, 2.05, 'window')
      }
  if (type === 'club' || type === 'salon' || type === 'cards') {
    for (const s of [-1, 1]) {
      const x = s * w * 0.26
      if (id === 'bridge5') {
        for (const side of [-1, 1]) sofa(x, side * 1.31, side === 1 ? pi : 0)
        tube(p, x, 0.26, 0, 0.21, 0.52, walnut)
        tube(p, x, 0.55, 0, 0.68, 0.08, wood)
        lamp(p, x, 0.59, 0)
        continue
      }
      if (r.section) {
        for (const a of [-1, 1])
          for (const b of [-1, 1]) box(p, x + a * 0.61, 0.44, b * 1.26, 0.18, 0.84, 0.18, walnut)
        box(p, x, 0.871, 0, 2.12, 0.258, 3.3, wood)
        box(p, x, 0.768, 0, 2.136, 0.036, 3.31, gold)
        shadow(p, x, 0, 3.12, 4.51)
      } else box(p, x, 0.56, 0, 2.12, 0.88, 3.3, wood)
      if (type === 'cards') {
        box(p, x, 1, 0, 1.96, 0.05, 3.13, 0x175749)
        for (let j = -3; j <= 3; j++)
          box(p, x + j * 0.19, 1.04, Math.cos(j), 0.14, 0.01, 0.2, ivory).rotation.y = j * 0.25
      } else if (type === 'club') {
        box(p, x, 1, 0, 1.96, 0.05, 3.13, 0x175749)
        for (let i = 0; i < 6; i++)
          ball(
            p,
            x + Math.sin(i * 3) * 0.73,
            1.09,
            Math.cos(i * 4),
            0.067,
            0.067,
            0.067,
            i ? wine : ivory,
          )
      } else {
        lamp(p, x, 1.02, 0)
        for (const s of [-1, 1]) {
          tube(p, x, 1.04, s, 0.24, 0.025, ivory)
          tube(p, x, 1.14, s, 0.115, 0.19, ivory)
        }
      }
      if (!r.section) chandelier(x, 0, H - 0.88, 0.7)
    }
  }
  if (type === 'bar') {
    box(p, 0, 0.57, -4.7, 12, 1.14, 1, wood)
    for (let i = -5; i <= 5; i++) {
      tube(p, i, 0.42, -3.72, 0.08, 0.84, gold)
      tube(p, i, 0.85, -3.72, 0.32, 0.14, wine)
      for (let j = 0; j < 5; j++)
        tube(p, i + j * 0.16, 1.38, -4.98, 0.067, 0.49, j % 2 ? 0x194632 : 0x6d3318)
    }
    for (const x of [-4, 0, 4]) framed(walls[0], x, 2.37, 0.15, 3, 3, 'landscape')
    chandelier(0, 0, 3.2)
  }
  if (type === 'suite') {
    sofa(0, 1.1, 0)
    rug(p, 0, 2.85, 3.9, 2.3)
  }
}

// The entry is a fixture on the solid north wall, directly below the gallery.
// Only the two leaves move. The rain-lit backing stays behind the threshold.
function entrance({
  walls,
  group,
  box,
  tube,
  ball,
  flat,
  ring,
  mat,
  point,
  wood,
  shine,
  plaque,
  unlocked,
  won,
  opening,
  movable,
}) {
  const p = group(walls[0], 0, 0, 0.24)
  const gold = 0xd7a55a,
    bronze = 0x966032,
    ebony = 0x211515,
    iron = 0x6d7478
  const glass = mat(0xabcace, 'leaded', 1, 1, true)
  const glow = mat(0xffde99, '', 1, 1, true)
  box(p, 0, 2, 0, 5.28, 4.1, 0.14, ebony)
  box(p, 0, 0.035, 0.21, 3.45, 0.07, 0.62, bronze)
  for (const sign of [-1, 1]) {
    // Fluted brass pilasters, opaline lanterns and narrow sidelights.
    for (const x of [1.59, 2.45]) {
      box(p, sign * x, 1.69, 0.14, 0.23, 3.38, 0.26, wood)
      for (const dx of [-0.075, 0, 0.075])
        box(p, sign * x + dx, 1.75, 0.284, 0.024, 2.87, 0.028, gold)
      for (const y of [0.18, 3.25]) box(p, sign * x, y, 0.15, 0.34, 0.35, 0.35, bronze)
    }
    flat(p, sign * 2.02, 1.7, 0.09, 0.64, 2.98, glass)
    box(p, sign * 2.02, 2.06, 0.23, 0.07, 0.06, 0.42, gold)
    const lamp = group(p, sign * 2.02, 2.06, 0.44)
    tube(lamp, 0, 0, 0, 0.17, 0.6, shine)
    for (const y of [-0.32, 0.32]) tube(lamp, 0, y, 0, 0.21, 0.07, bronze)
    for (const dx of [-0.12, 0.12]) box(lamp, dx, 0, 0.13, 0.024, 0.64, 0.024, bronze)
    ball(lamp, 0, -0.42, 0, 0.07, 0.11, 0.07, gold)
  }
  for (const y of [3.44, 4.11]) {
    box(p, 0, y, 0.16, 5.39, 0.18, 0.4, wood)
    box(p, 0, y + 0.04, 0.37, 5.4, 0.035, 0.04, gold)
  }
  flat(p, 0, 3.78, 0.13, 5.14, 0.52, mat(0xffffff, 'fanlight', 1, 1, true))
  plaque(p, 0, 3.79, 0.21, 'Grand Estate', 1.64)
  if (won) flat(p, 0, 1.72, 0.085, 3, 3.32, mat(0xffffff, 'rain', 1, 1, true))
  for (const sign of [-1, 1]) {
    const hinge = group(p, sign * 1.5, 0, 0.18)
    const leaf = group(hinge, -sign * 0.75)
    if (won) {
      if (opening != null)
        movable(hinge, (t, base) => {
          const u = Math.max(0, Math.min(1, (t - opening) / 1.55))
          hinge.rotation.y = base + sign * 1.34 * u * u * (3 - 2 * u)
        })
      else hinge.rotation.y = sign * 1.34
    }
    box(leaf, 0, 1.7, 0, 1.49, 3.32, 0.16, wood)
    for (const x of [-0.66, 0.66]) box(leaf, x, 1.71, 0.09, 0.035, 3.23, 0.025, gold)
    for (const y of [0.16, 1.03, 3.23]) box(leaf, 0, y, 0.09, 1.35, 0.04, 0.025, gold)
    box(leaf, 0, 0.59, 0.1, 1.13, 0.68, 0.08, ebony)
    box(leaf, 0, 0.59, 0.15, 1, 0.56, 0.05, wood)
    box(leaf, 0, 0.59, 0.19, 0.27, 0.27, 0.04, bronze).rotation.z = Math.PI / 4
    box(leaf, 0, 2.15, 0.09, 1.2, 1.96, 0.06, ebony)
    flat(leaf, 0, 2.15, 0.13, 1.09, 1.85, glass)
    for (const x of [-0.55, 0.55]) box(leaf, x, 2.15, 0.15, 0.035, 1.9, 0.04, gold)
    for (const y of [1.21, 3.09]) box(leaf, 0, y, 0.15, 1.13, 0.04, 0.04, gold)
    const handle = -sign * 0.49
    for (const y of [1.03, 1.74]) ball(leaf, handle, y, 0.23, 0.08, 0.08, 0.12, gold)
    tube(leaf, handle, 1.38, 0.32, 0.042, 0.71, gold)
  }
  if (!won) {
    // An alternating twist makes each link interlock with its neighbours.
    for (const s of [-1, 1]) {
      const brass = s < 0
      if (unlocked & (brass ? 1 : 2)) continue
      const z = brass ? 0.56 : 0.43
      for (let j = -12; j <= 12; j++) {
        const x = j * 0.128,
          y = 1.53 + s * x * 0.43 + 0.072 * x * x
        const link = ring(p, x, y, z, 0.096, 0.057, 0.095, brass ? gold : iron)
        link.rotation.order = 'ZXY'
        link.rotation.z = Math.atan(s * 0.43 + 0.144 * x)
        link.rotation.x = j % 2 ? 1.15 : -0.32
      }
      const lock = group(p, s * 0.84, 1.76, z + 0.045)
      ring(lock, 0, 0.114, 0, 0.124, 0.158, 0.112, iron)
      box(lock, 0, -0.022, 0, 0.34, 0.29, 0.15, brass ? gold : iron)
      if (brass) {
        ball(lock, 0, 0.011, 0.08, 0.037, 0.037, 0.02, ebony)
        box(lock, 0, -0.041, 0.08, 0.035, 0.1, 0.014, ebony)
      } else for (const x of [-0.1, 0.1]) box(lock, x, 0, 0.08, 0.04, 0.17, 0.02, ebony)
    }
    const seal = group(p, 0, 1.46, 0.64)
    for (const [z, r, c] of [
      [0, 0.276, bronze],
      [0.036, 0.249, ebony],
      [0.078, 0.158, unlocked === 3 ? glow : gold],
    ])
      tube(seal, 0, 0, z, r, 0.066, c).rotation.x = Math.PI / 2
    box(seal, 0, 0, 0.122, 0.13, 0.13, 0.018, ebony).rotation.z = Math.PI / 4
  }
  point(p, 0, 2.72, 1.65, won ? 0xaaeaff : 0xffc379, won ? 28 : 10, 6)
}
