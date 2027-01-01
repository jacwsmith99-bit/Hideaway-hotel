import { fittings, roomRole } from './fittings.js?v=13'

const walnut = 0x542e22,
  gold = 0xbc8e50,
  ivory = 0xeadabb,
  dark = 0x211b1a,
  slate = 0x475451,
  enamel = 0xbfc5ad,
  green = 0x245546,
  terra = 0xa24d34,
  red = 0x863034
const pair = [-1, 1],
  pi = Math.PI
export function dressRoom(r, t) {
  const {
    scene,
    walls,
    group,
    box,
    tube,
    ball,
    flat,
    mat,
    shadow,
    wood,
    shine,
    lamp,
    point,
    plaque,
    framed,
    H,
    w,
    d,
  } = t
  const { style, flip } = r.layout,
    role = roomRole(r)
  const fabric = [0x415849, 0x793936, 0x72532a, 0x314450, 0x644251][style]
  const face = (q, x, y, z, radius, depth, color) => {
    tube(q, x, y, z, radius, depth, color).rotation.x = pi / 2
  }
  function towels(q, x, y, z, count) {
    for (let i = 0; i < count; i++) {
      box(
        q,
        x + 0.012 * (i % 2),
        y + 0.053 + 0.106 * i,
        z,
        0.49,
        0.098,
        0.42,
        i === 1 ? 0x86a6a1 : ivory,
      )
      box(q, x - 0.13, y + 0.053 + 0.106 * i, z + 0.211, 0.034, 0.098, 0.006, 0xb89257)
    }
  }
  function bottle(q, x, y, z, i) {
    const c = [green, terra, 0x718f97, 0x9e732f, ivory][i % 5],
      h = 0.18 + (i % 3) * 0.04
    tube(q, x, y + h / 2, z, 0.069, h, c)
    tube(q, x, y + h + 0.05, z, 0.033, 0.11, c)
    tube(q, x, y + h / 2, z, 0.071, 0.088, ivory)
    tube(q, x, y + h + 0.11, z, 0.039, 0.038, gold)
  }
  function plant(q, x, y, z, size) {
    const pot = group(q, x, y, z)
    pot.scale.setScalar(size)
    tube(pot, 0, 0.16, 0, 0.19, 0.32, terra)
    tube(pot, 0, 0.3, 0, 0.216, 0.07, 0xbb6442)
    tube(pot, 0, 0.34, 0, 0.18, 0.015, dark)
    for (let k = 0; k < 7; k++) {
      const leaf = group(pot, 0, 0.31, 0, k * 2.4)
      ball(
        leaf,
        0.138,
        0.19 + k * 0.03,
        0,
        0.092,
        0.35,
        0.064,
        [0x547a43, 0x295540, 0x87934e][k % 3],
      ).rotation.z = -0.94 + k * 0.11
    }
  }
  function dial(q, y, z) {
    face(q, 0, y, z, 0.34, 0.09, gold)
    face(q, 0, y, z + 0.05, 0.308, 0.025, dark)
    face(q, 0, y, z + 0.069, 0.283, 0.022, mat(0xffffff, 'dial'))
  }
  function papers(q, x, y, z) {
    for (let i = 0; i < 4; i++)
      box(
        q,
        x,
        y + 0.026 + i * 0.052,
        z,
        0.46,
        0.05,
        0.33,
        [walnut, ivory, green, 0xd6b079][i],
      ).rotation.y = 0.11 * i - 0.19
    box(q, x, y + 0.209, z, 0.21, 0.009, 0.09, ivory).rotation.y = 0.14
  }
  function counter(q, W, D, y = 0.83, col = wood) {
    for (const a of pair)
      for (const b of pair)
        box(q, a * (W / 2 - 0.09), y / 2, b * (D / 2 - 0.09), 0.095, y, 0.095, walnut)
    box(q, 0, y - 0.14, 0, W - 0.08, 0.16, D - 0.09, walnut)
    box(q, 0, y - 0.044, 0, W, 0.088, D, col)
  }
  function sofa(q, W, D, bench) {
    const n = Math.ceil(W / 0.86)
    counter(q, W, D, 0.36)
    for (let i = 0; i < n; i++)
      box(q, ((i + 0.5) / n - 0.5) * W, 0.437, 0, W / n - 0.018, 0.165, D, fabric)
    if (bench) return
    box(q, 0, 0.78, -D / 2 + 0.11, W, 0.71, 0.22, fabric)
    for (const a of pair) {
      box(q, a * (W / 2 - 0.09), 0.6, 0, 0.18, 0.36, D, walnut)
      box(q, a * (W / 2 - 0.09), 0.79, 0, 0.19, 0.084, D, fabric)
    }
    for (let i = 1; i < 2 * n; i++)
      ball(q, W * (i / (2 * n) - 0.5), 0.87, -D / 2 + 0.22, 0.022, 0.022, 0.022, gold)
    box(
      q,
      flip * (W / 2 - 0.48),
      0.714,
      -0.08,
      0.42,
      0.41,
      0.16,
      style % 2 ? green : 0xb38b54,
    ).rotation.z = flip * 0.22
  }
  function shelving(q, W, D, kind, h) {
    const books = kind === 'ledgers',
      files = kind === 'boxes'
    const color = books ? wood : slate
    box(q, 0, h / 2, -D / 2 + 0.03, W, h, 0.06, books ? walnut : 0x343633)
    for (const a of pair) box(q, a * (W / 2 - 0.047), h / 2, 0, 0.094, h, D, color)
    if (books)
      flat(q, 0, h / 2, D / 2 - 0.1, W - 0.15, h - 0.18, mat(0xffffff, 'bindings', W > 3 ? 2 : 1))
    const rows = books ? 5 : 4,
      count = Math.floor((W - 0.16) / (kind === 'towels' ? 0.54 : 0.49))
    for (let j = 0; j <= rows; j++) {
      const y = 0.09 + (j * (h - 0.18)) / rows
      box(q, 0, y, 0, W, 0.068, D, color)
      if (books) box(q, 0, y, D / 2, 0.98 * W, 0.019, 0.022, gold)
      if (j === rows || books) continue
      for (let i = 0; i < count; i++) {
        const x = ((i + 0.5) / count - 0.5) * (W - 0.17),
          k = i + 7 * j + style
        if (k % 17 === 2) continue
        if (files) {
          const c = [0xb99a71, 0xbebab0, 0x947451, 0x789086][k % 4],
            z = D / 2 - 0.38 + (k % 3) * 0.03
          box(q, x, y + 0.244, z, 0.455, 0.414, 0.61, c)
          box(q, x, y + 0.435, z, 0.48, 0.08, 0.63, c)
          box(q, x, y + 0.257, z + 0.307, 0.27, 0.158, 0.01, ivory)
          box(q, x, y + 0.26, z + 0.314, 0.157, 0.029, 0.01, dark)
          box(q, x, y + 0.395, z + 0.309, 0.45, 0.02, 0.01, walnut)
        } else if (kind === 'towels') towels(q, x, y + 0.035, 0.085, 2 + (k % 3))
        else if (kind === 'pots') {
          tube(q, x, y + 0.185, 0, 0.18, 0.3, terra)
          for (let b = 0; b < 1 + (k % 3); b++)
            tube(q, x, y + 0.33 + 0.058 * b, 0, 0.206, 0.055, 0xc27152)
        } else for (let b = 0; b < 2; b++) bottle(q, x + b * 0.21 - 0.11, y + 0.036, 0.12, k + b)
      }
    }
    if (books || files) {
      box(q, 0, h - 0.08, 0.01, W + 0.04, 0.16, D + 0.04, color)
      if (files) plaque(q, 0, h - 0.08, D / 2 + 0.04, role === 'Stores' ? 'STOCK' : 'A – Z', 0.65)
    }
  }
  function cabinets(q, W, D, kind, h) {
    const index = kind === 'index',
      tall = kind === 'lockers',
      n = Math.round(W / (index ? 0.37 : 0.55)),
      rows = tall ? 1 : 4
    const a = (W - 0.09) / n,
      b = (h - 0.14) / rows
    box(q, 0, h / 2, 0, W, h, D - 0.08, dark)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++) {
        const x = (i - (n - 1) / 2) * a,
          y = 0.07 + (j + 0.5) * b
        box(
          q,
          x,
          y,
          D / 2 - 0.025,
          a - 0.018,
          b - 0.018,
          0.065,
          index ? walnut : i % 2 ? 0x697266 : 0x59635e,
        )
        if (tall)
          for (let k = 0; k < 4; k++)
            box(q, x, y + 0.8 - 0.061 * k, D / 2 + 0.012, a * 0.65, 0.03, 0.01, dark)
        box(q, x, y + 0.055, D / 2 + 0.016, a * 0.49, 0.082, 0.026, ivory)
        box(q, x, y - 0.047, D / 2 + 0.045, 0.15, 0.033, 0.073, index ? gold : dark)
      }
    box(q, 0, h - 0.03, 0, W + 0.02, 0.064, D, index ? wood : slate)
    if (!tall) papers(q, 0.2, h, 0)
  }
  function bar(q, W, D, kind) {
    const back = -D / 2 + 0.04
    counter(q, W, D, 0.83, kind === 'basin' ? enamel : wood)
    box(q, 0, 0.36, 0, W - 0.18, 0.66, D - 0.16, kind === 'basin' ? slate : walnut)
    if (kind === 'basin') {
      box(q, 0, 0.84, 0, W * 0.76, 0.033, 0.56, slate)
      tube(q, 0, 1.01, -0.29, 0.035, 0.37, gold)
      box(q, 0, 1.19, -0.16, 0.07, 0.07, 0.32, gold)
      for (const a of pair) tube(q, a * 0.18, 0.9, -0.27, 0.059, 0.12, gold)
      framed(q, 0, 1.83, back, W * 0.7, 0.96, 'leaded')
      return
    }
    if (kind === 'vanity') {
      framed(q, 0, 1.66, back, 1.22, 1.26, 'leaded')
      lamp(q, -0.63, 0.83, 0)
      bottle(q, 0.55, 0.83, 0.08, 2)
      return
    }
    if (kind === 'tea') {
      box(q, 0, 1.85, back, W * 0.7, 1.08, 0.085, walnut)
      box(q, 0, 1.85, back + 0.05, W * 0.7 - 0.12, 0.96, 0.04, 0xa1754d)
      for (let i = -1; i <= 1; i++) {
        const sheet = group(q, i * W * 0.19, 1.87 + 0.12 * Math.cos(i * 3), back + 0.085)
        sheet.rotation.z = i * 0.18
        box(sheet, 0, 0, 0, 0.34, 0.5, 0.01, ivory)
        box(sheet, 0, 0.212, 0.012, 0.04, 0.04, 0.02, red)
        for (let j = 0; j < 5; j++)
          box(sheet, 0, 0.1 - j * 0.058, 0.008, 0.215, 0.014, 0.005, slate)
      }
    } else if (kind === 'drinks') {
      box(q, 0, 1.63, back, W, 1.58, 0.1, walnut)
      for (const y of [1.22, 1.77, 2.33]) {
        box(q, 0, y, back + 0.15, W, 0.055, 0.34, wood)
        if (y < 2)
          for (let i = -4; i <= 4; i++)
            bottle(q, (i * W) / 10, y + 0.028, back + 0.18, i + style + 5)
      }
    }
    tube(q, -W * 0.28, 1.07, 0, 0.19, 0.47, slate)
    tube(q, -W * 0.28, 1.32, 0, 0.21, 0.056, gold)
    box(q, -W * 0.28, 1.03, 0.218, 0.055, 0.06, 0.12, gold)
    for (let j = 0; j < 3; j++) {
      tube(q, j * 0.28, 0.853, 0.09, 0.129, 0.028, ivory)
      tube(q, j * 0.28, 0.935, 0.09, 0.077, 0.14, ivory)
      tube(q, j * 0.28, 1.008, 0.09, 0.064, 0.007, walnut)
    }
  }
  function chair(q, x, z, yaw) {
    const c = group(q, x, 0, z, yaw)
    counter(c, 0.54, 0.49, 0.475)
    box(c, 0, 0.51, 0, 0.54, 0.09, 0.49, fabric)
    for (const a of pair) box(c, a * 0.227, 0.777, 0.212, 0.056, 0.63, 0.059, walnut)
    box(c, 0, 0.934, 0.21, 0.49, 0.284, 0.066, walnut)
    box(c, 0, 0.934, 0.25, 0.398, 0.207, 0.029, fabric)
  }
  function work(q, W, D, kind) {
    counter(q, W, D)
    if (kind === 'typing') {
      box(q, 0, 0.91, 0.07, 0.66, 0.16, 0.42, dark)
      box(q, 0, 1.04, -0.07, 0.74, 0.13, 0.18, slate)
      box(q, 0, 1.22, -0.08, 0.37, 0.31, 0.014, ivory).rotation.x = -0.17
      for (let i = 0; i < 3; i++) box(q, 0, 1, 0.08 + i * 0.071, 0.49, 0.012, 0.031, enamel)
      papers(q, 0.62, 0.83, 0)
      lamp(q, -0.67, 0.83, -0.07)
    } else if (['potting', 'botany', 'seedlings', 'plants'].includes(kind)) {
      if (kind === 'plants' || kind === 'potting' || kind === 'botany') {
        framed(q, 0, 1.89, -D / 2 + 0.03, W - 0.2, 1.77, 'leaded')
        for (const a of pair) box(q, a * W * 0.16, 1.89, -D / 2 + 0.118, 0.047, 1.77, 0.04, green)
      }
      const count = Math.floor(W / 0.61)
      for (let j = 0; j < count; j++)
        plant(q, (j - (count - 1) / 2) * 0.61, 0.83, 0.11, 0.63 + 0.17 * ((j + style) % 3))
      if (kind === 'potting' || kind === 'seedlings') {
        box(q, 0, 0.19, 0, W - 0.18, 0.07, D - 0.15, walnut)
        for (let i = -1; i <= 1; i++) tube(q, i * 0.49, 0.418, 0, 0.209, 0.38, terra)
      }
    } else if (kind === 'tools' || kind === 'vice') {
      if (kind === 'tools') {
        box(q, 0, 1.77, -0.37, W - 0.15, 1.54, 0.09, slate)
        for (let j = -4; j <= 4; j++) {
          const p = group(q, j * 0.35, 1.86, -0.287, (j % 2) * 0.14)
          box(p, 0, 0, 0, 0.044, 0.71, 0.05, enamel)
          box(p, 0, -0.31, 0, 0.08, 0.29, 0.08, j % 2 ? red : walnut)
          box(p, 0, 0.35, 0, j % 2 ? 0.26 : 0.098, 0.113, 0.095, dark)
        }
        box(q, 0, 2.49, -0.2, W, 0.06, 0.36, wood)
        box(q, 0, 2.445, -0.11, W * 0.82, 0.03, 0.105, shine)
      }
      box(q, -0.35, 0.958, 0.06, 0.41, 0.24, 0.52, red)
      for (const a of pair) box(q, -0.35 + a * 0.133, 1.1, 0.06, 0.097, 0.19, 0.36, slate)
      box(q, -0.35, 0.95, 0.362, 0.48, 0.038, 0.041, enamel)
      box(q, 0.47, 0.915, 0, 0.51, 0.17, 0.31, slate)
    } else if (kind === 'folding') {
      for (const i of [-1, 0, 1]) towels(q, i * 0.57, 0.83, 0, 3 + i)
    } else if (kind === 'break') {
      for (const i of pair) {
        tube(q, i * 0.5, 0.854, 0, 0.228, 0.034, ivory)
        tube(q, i * 0.74, 0.93, 0.26, 0.086, 0.2, green)
      }
      bottle(q, 0, 0.83, -0.21, 3)
    } else {
      lamp(q, -0.63, 0.83, -0.07)
      const book = group(q, 0.05, 0.83, 0.115, -0.23)
      box(book, 0, 0.027, 0, 0.68, 0.052, 0.45, red)
      for (const a of pair) {
        box(book, a * 0.158, 0.06, 0, 0.304, 0.032, 0.42, ivory)
        for (let i = -3; i <= 3; i++)
          box(book, a * 0.158, 0.079, i * 0.045, 0.22, 0.005, 0.011, slate)
      }
      papers(q, 0.65, 0.83, -0.06)
    }
  }
  function trolley(q, W, D, kind) {
    const linen = kind === 'basket',
      luggage = kind === 'bellcart'
    for (const a of pair)
      for (const b of pair) face(q, a * (W / 2 - 0.16), 0.1, b * (D / 2 - 0.11), 0.1, 0.07, dark)
    box(q, 0, 0.23, 0, W, 0.12, D, luggage ? red : slate)
    for (const a of pair) {
      tube(q, a * (W / 2 - 0.074), luggage ? 1.09 : 0.62, 0, 0.044, luggage ? 1.72 : 1, gold)
      if (luggage) ball(q, a * (W / 2 - 0.074), 1.96, 0, 0.079, 0.079, 0.079, gold)
    }
    if (luggage) {
      box(q, 0, 1.94, 0, W - 0.11, 0.082, 0.078, gold)
      for (let i = 0; i < 3; i++) {
        const c = group(q, i === 2 ? 0.41 : -0.34, 0.46 + (i === 1 ? 0.34 : 0), 0, 0.13 * i)
        box(c, 0, 0, 0, i === 2 ? 0.56 : 0.91, 0.33, 0.61, i === 1 ? terra : walnut)
        for (const a of pair) box(c, a * 0.19, 0, 0, 0.041, 0.339, 0.62, gold)
      }
    } else if (linen) {
      box(q, 0, 0.549, 0, W - 0.19, 0.56, D - 0.1, 0xbca688)
      box(q, 0, 0.84, 0, W - 0.13, 0.045, D - 0.055, slate)
      for (let j = -2; j <= 2; j++)
        ball(q, j * W * 0.136, 0.868, Math.sin(j) * 0.12, 0.22, 0.153, 0.24, j % 2 ? enamel : ivory)
    } else {
      box(q, 0, 0.937, 0, W, 0.089, D, slate)
      towels(q, -0.32, 0.29, 0, 4)
      towels(q, 0.31, 0.29, 0, 4)
      for (let j = -2; j <= 2; j++) bottle(q, j * 0.22, 0.982, 0.03, style + 2 + j)
    }
  }
  for (const f of fittings(r)) {
    const { kind, x, z, yaw, width: W, depth: D, height: h } = f
    const q = group(scene, x, 0, z, yaw)
    shadow(q, 0, 0, W * 1.46, D * 1.93)
    switch (kind) {
      case 'chair':
        chair(q, 0, 0, 0)
        break
      case 'boxes':
      case 'ledgers':
      case 'supplies':
      case 'towels':
      case 'pots':
        shelving(q, W, D, kind, h)
        break
      case 'index':
      case 'files':
      case 'lockers':
        cabinets(q, W, D, kind, h)
        break
      case 'lounge':
      case 'bench':
        sofa(q, W, D, kind === 'bench')
        if (kind === 'lounge' && role !== 'gallery' && role !== 'winter') {
          framed(q, 0, 1.886, -D / 2 + 0.043, W * 0.78, 0.96, style % 2 ? 'portrait' : 'landscape')
        }
        break
      case 'basket':
      case 'bellcart':
      case 'cart':
        trolley(q, W, D, kind)
        break
      case 'basin':
      case 'drinks':
      case 'vanity':
      case 'tea':
        bar(q, W, D, kind)
        break
      case 'nightstand':
        counter(q, W, D, h)
        box(q, 0, 0.35, 0, W - 0.07, 0.5, D - 0.05, walnut)
        lamp(q, 0, h, 0)
        break
      case 'crates': {
        const n = Math.floor(W / 0.72)
        for (let i = 0; i < n; i++)
          for (let j = 0; j < (i % 3 === 1 ? 1 : 2); j++) {
            const a = group(q, ((i + 0.5) / n - 0.5) * W, 0.298 + j * 0.6, 0)
            box(a, 0, 0, 0, W / n - 0.05, 0.59, D - 0.08, wood)
            for (const s of pair)
              box(a, 0, s * 0.23, D / 2 - 0.02, W / n - 0.04, 0.076, 0.061, walnut)
            box(a, 0, 0, D / 2, 0.62, 0.084, 0.05, walnut).rotation.z = 0.61
            box(a, 0.11, 0.125, D / 2 + 0.008, 0.21, 0.132, 0.009, ivory)
          }
        break
      }
      case 'washers':
        for (let j = -1; j <= 1; j++) {
          const m = group(q, j * 1.15)
          box(m, 0, 0.568, 0, 1.122, 1.136, D, enamel)
          box(m, 0, 0.982, D / 2, 0.99, 0.182, 0.034, slate)
          for (let i = -1; i <= 1; i++)
            face(m, i * 0.244, 0.982, D / 2 + 0.045, 0.06, 0.064, i ? ivory : red)
          face(m, 0, 0.492, D / 2, 0.401, 0.075, slate)
          face(m, 0, 0.492, D / 2 + 0.048, 0.352, 0.059, ivory)
          face(m, 0, 0.492, D / 2 + 0.09, 0.309, 0.033, 0x1e2c31)
          face(m, 0, 0.492, D / 2 + 0.11, 0.235, 0.011, 0x364649)
        }
        box(q, 0, 1.95, -0.188, W, 0.08, 0.499, slate)
        for (let j = -2; j <= 2; j++) towels(q, j * 0.592, 1.99, -0.148, 2 + ((j + 2) % 3))
        break
      case 'keys':
        box(q, 0, 1.126, 0, W, 2.25, 0.78, wood)
        box(q, 0, 1.433, 0.392, W - 0.15, 1.396, 0.021, dark)
        for (let i = 0; i <= 7; i++)
          box(q, (i / 7 - 0.5) * (W - 0.12), 1.433, 0.431, 0.036, 1.42, 0.098, walnut)
        for (let j = 0; j < 5; j++) {
          box(q, 0, 0.73 + j * 0.28, 0.435, W, 0.035, 0.1, walnut)
          for (let i = -3; i <= 3; i++)
            if ((i + j + 5) % 3) {
              const a = (i * (W - 0.12)) / 7,
                y = 0.91 + j * 0.28
              box(q, a, y, 0.436, 0.041, 0.184, 0.043, gold)
              box(q, a, y - 0.069, 0.46, 0.118, 0.087, 0.026, ivory)
            }
        }
        plaque(q, 0, 0.512, 0.415, 'Concierge', 1.31)
        break
      case 'clock':
        box(q, 0, 1.095, 0, 0.83, 2.19, 0.62, wood)
        box(q, 0, 0.81, 0.314, 0.56, 1.17, 0.041, dark)
        box(q, 0, 0.98, 0.35, 0.038, 0.765, 0.04, gold)
        face(q, 0, 0.595, 0.36, 0.156, 0.04, gold)
        for (const y of [0.096, 1.375, 2.191]) box(q, 0, y, 0, 0.966, 0.128, 0.739, walnut)
        dial(q, 1.783, 0.348)
        break
      case 'vase':
      case 'bust':
        box(q, 0, 0.51, 0, 0.646, 1.02, 0.646, wood)
        for (const y of [0.078, 0.955]) box(q, 0, y, 0, 0.818, 0.134, 0.818, gold)
        if (kind === 'vase') {
          ball(q, 0, 1.344, 0, 0.314, 0.39, 0.314, green)
          tube(q, 0, 1.713, 0, 0.177, 0.28, green)
          tube(q, 0, 1.846, 0, 0.208, 0.057, gold)
        } else {
          ball(q, 0, 1.26, 0, 0.382, 0.258, 0.226, ivory)
          tube(q, 0, 1.45, 0, 0.13, 0.33, ivory)
          ball(q, 0, 1.736, 0, 0.206, 0.289, 0.237, ivory)
          ball(q, 0, 1.698, 0.217, 0.039, 0.084, 0.063, ivory)
          ball(q, 0, 1.867, -0.048, 0.226, 0.191, 0.237, 0xc9b799)
        }
        if (r.lit) point(q, 0, 2.48, 0.48, 0xffd798, 3.2, 3)
        break
      case 'cues':
        box(q, 0, 1.12, 0, W, 2.24, D - 0.19, wood)
        box(q, 0, 1.24, D / 2 - 0.089, W - 0.21, 1.74, 0.03, green)
        for (let j = -4; j <= 4; j++) {
          tube(q, j * 0.215, 1.221, D / 2, 0.022, 1.63, ivory)
          tube(q, j * 0.215, 0.687, D / 2, 0.035, 0.566, j % 2 ? walnut : dark)
        }
        for (const y of [0.389, 1.729]) box(q, 0, y, D / 2 + 0.04, W, 0.076, 0.076, gold)
        break
      default:
        work(q, W, D, kind)
    }
  }
  if (role === 'club' || role === 'cards')
    for (const a of pair) {
      const q = group(scene, a * w * 0.26)
      if (role === 'cards')
        for (const side of pair)
          for (const z of [-0.926, 0, 0.926]) chair(q, side * 0.977, z, (side * pi) / 2)
      if (H > 4.5) {
        for (const side of [0, 2]) framed(walls[side], a * 4.18, 2.55, 0.17, 2.71, 3.54, 'window')
        for (const side of [1, 3]) framed(walls[side], a * 3.35, 4.47, 0.15, 1.86, 1.34, 'portrait')
      }
      for (const s of pair) {
        box(q, 0, 1.036, s * 1.572, 2.106, 0.104, 0.124, walnut)
        box(q, s * 0.995, 1.036, 0, 0.133, 0.104, 3.16, walnut)
        tube(q, 0, (H + 2.363) / 2, s * 0.65, 0.024, H - 2.363, gold)
        if (role === 'club') {
          for (let j = -1; j <= 1; j++) tube(q, s * 0.937, 1.09, j * 1.485, 0.077, 0.014, dark)
        } else
          for (let j = -2; j <= 2; j++)
            tube(
              q,
              s * 0.697,
              1.078 + 0.012 * j,
              j * 0.226,
              0.066,
              0.11 + 0.023 * j,
              [red, ivory, slate][(j + 2) % 3],
            )
      }
      box(q, 0, 2.392, 0, 0.67, 0.213, 2.122, green)
      box(q, 0, 2.275, 0, 0.7, 0.04, 2.16, gold)
      box(q, 0, 2.242, 0, 0.62, 0.05, 2.07, shine)
      if (r.lit) point(q, 0, 2.08, 0, 0xffdfa1, 4, 4)
    }
  if (r.id.startsWith('e')) {
    // A wall clock over the search station, clear of every doorway.
    const clock = group(walls[1], 3.56, 1.948, 0.12)
    dial(clock, 0, 0)
    if (!r.lit) return
    point(scene, 2.1, 2.43, 2.71, r.type === 'utility' ? 0xb3d6da : 0xffbf74, 4.5, 4.7)
  }
  if (role === 'winter') {
    for (let j = -2; j <= 2; j++)
      for (const s of pair)
        flat(
          walls[s === 1 ? 1 : 3],
          j * d * 0.185,
          4.36,
          0.12,
          d * 0.169,
          1.92,
          mat(0x608285, 'leaded', 1, 1, true),
        )
  }
  if (role === 'reception') {
    for (const side of [1, 3])
      for (const i of [-1, 0, 1])
        framed(walls[side], i * 3.56, 4.37, 0.12, 1.81, 1.67, i === 0 ? 'cameo' : 'portrait')
  }
  if (role === 'service') {
    for (const a of pair) tube(scene, a * 1.64, 1.575, 1.52, 0.125, 3.15, slate)
    plaque(walls[2], 0, 1.79, 0.17, 'Staff only', 1.15)
  }
}
