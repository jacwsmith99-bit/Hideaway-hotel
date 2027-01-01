import * as T from '../vendor/three.module.min.js'

// Small repeatable surfaces, generated once. No calls into the world RNG.
export function texture(kind, label = '') {
  const c = document.createElement('canvas')
  const w = (c.width = 256),
    h = (c.height = kind === 'sign' ? 64 : 256)
  const ctx = c.getContext('2d')
  let s = 627
  const rand = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  const rect = (color, x = 0, y = 0, a = w, b = h) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, a, b)
  }
  function diamond(x, y, r, color) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.PI / 4)
    rect(color, -r, -r, r * 2, r * 2)
    ctx.restore()
  }
  switch (kind) {
    case 'rain':
    case 'leaded':
    case 'fanlight': {
      const sky = ctx.createLinearGradient(0, 0, 0, h)
      const open = kind === 'rain'
      sky.addColorStop(0, open ? '#81abc4' : '#112633')
      sky.addColorStop(0.65, open ? '#d5f6ff' : '#6b9da0')
      sky.addColorStop(1, open ? '#7799a7' : '#294657')
      rect(sky)
      if (open) {
        // The view beyond the threshold is a single misty backdrop.
        // Layer the silhouettes inside the same small, cached texture.
        for (let layer = 0; layer < 3; layer++) {
          const tone = ['#92afbf', '#698798', '#3a576a'][layer]
          for (let i = 0; i < 38; i++) {
            const x = rand() * w,
              y = 153 + layer * 12
            const size = 18 + rand() * 36 + Math.abs(x - 128) * 0.48
            if (layer && Math.abs(x - 128) < layer * 36) continue
            rect(tone, x - 1, y - size, 2, size)
            for (let b = 0; b < 12; b++) {
              const r = (b + 2) * size * 0.017,
                top = y - size + b * size * 0.067
              path(
                [
                  [x - r, top + size * 0.24],
                  [x, top],
                  [x + r, top + size * 0.24],
                ],
                1,
                tone,
                tone,
              )
            }
          }
          rect(tone, 0, 153 + layer * 12, w, 40)
        }
        path(
          [
            [103, 155],
            [147, 155],
            [248, 256],
            [1, 256],
          ],
          1,
          '#9abaca',
          '#90adbd',
        )
        for (let i = 0; i < 440; i++)
          rect('#c7e2f449', rand() * 256, 156 + rand() * 100, rand() * 21, 1)
        for (const x of [63, 193]) {
          rect('#294455', x - 2, 126, 4, 58)
          rect('#30434d', x - 6, 118, 12, 14)
          rect('#ffdc97', x - 4, 119, 8, 10)
          const light = ctx.createRadialGradient(x, 124, 2, x, 124, 19)
          light.addColorStop(0, '#ffe7aeec')
          light.addColorStop(1, '#ffc16500')
          rect(light, x - 20, 104, 40, 40)
          for (let i = 0; i < 34; i++)
            rect('#ffdb9585', x - 4 + rand() * 8, 191 + rand() * 45, rand() * 6, 1)
        }
        rect('#b2d6f329')
      }
      for (let i = 0; i < 500; i++)
        rect('#c3edf038', rand() * w, rand() * h, rand() * 2, rand() ** 3 * 59)
      function path(coords, width, color, fill) {
        ctx.beginPath()
        for (const [x, y] of coords) ctx.lineTo(x, y)
        if (fill) {
          ctx.fillStyle = fill
          ctx.fill()
        }
        ctx.lineWidth = width
        ctx.strokeStyle = color
        ctx.stroke()
      }
      const lead = '#151b22',
        brass = '#dcb574'
      if (kind === 'leaded') {
        for (const side of [-1, 1]) {
          const a = 128 + side * 105
          path(
            [
              [a, 0],
              [a, 256],
            ],
            8,
            lead,
          )
          path(
            [
              [128, 0],
              [128 + side * 74, 42],
              [128 + side * 74, 214],
              [128, 256],
            ],
            6,
            lead,
            '#16455488',
          )
          for (const y of [24, 232])
            path(
              [
                [a, y],
                [a - side * 26, y],
                [a - side * 13, y + 12],
                [a, y],
              ],
              3,
              lead,
              brass,
            )
        }
        for (const r of [86, 66, 40, 16]) {
          const shape = [
            [128, 128 - r],
            [128 + r * 0.69, 128],
            [128, 128 + r],
            [128 - r * 0.69, 128],
            [128, 128 - r],
          ]
          path(shape, 5, lead, r === 66 || r === 16 ? '#e1ac56' : '#459fa9')
        }
      } else if (kind === 'fanlight') {
        for (let i = -8; i <= 8; i++) {
          const x = 128 + i * 20
          path(
            [
              [x - 10, 128],
              [x, 0],
              [x + 10, 128],
              [x, 256],
              [x - 10, 128],
            ],
            2,
            lead,
            i % 2 ? brass : '#488995',
          )
        }
      }
      break
    }
    case 'marble':
      rect('#c2b09a')
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          const x = i * 128,
            y = j * 128
          rect('#493b33', x, y, 128, 2)
          rect('#493b33', x, y, 2, 128)
          diamond(x + 64, y + 64, 22, '#493b33')
          diamond(x + 64, y + 64, 15, '#ac8f56')
          diamond(x + 64, y + 64, 11, '#302728')
          for (let k = 0; k < 170; k++)
            rect('#6b5f5518', x + rand() * 120, y + rand() * 125, rand() * 9, 1)
        }
      break
    case 'parquet':
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          ctx.save()
          ctx.translate(32 + i * 64, 32 + j * 64)
          if ((i + j) % 2) ctx.rotate(Math.PI / 2)
          rect('#482619', -32, -32, 64, 64)
          for (let k = 0; k < 4; k++)
            rect(
              ['#a65f35', '#a16d44', '#875035', '#99542c'][Math.floor(rand() * 4)],
              -31,
              k * 16 - 31,
              63,
              15,
            )
          for (let k = 0; k < 75; k++)
            rect('#2b110d22', -31 + rand() * 47, rand() * 62 - 31, rand() * 16, 1)
          ctx.restore()
        }
      break
    case 'paper':
      rect('#af9f78')
      for (let i = 0; i < 256; i += 32) {
        rect('#736547', i, 0, 2, h)
        rect('#dbc89b', i + 3, 0, 1, h)
        for (let j = 0; j <= 256; j += 48) {
          diamond(i + 17, j, 7, '#786948')
          diamond(i + 17, j, 4, '#bbaa81')
          rect('#79684a', i + 16, j + 8, 2, 15)
          diamond(i + 17, j + 24, 3, '#79684a')
        }
      }
      break
    case 'rug':
      rect('#6f2720')
      for (let i = 0; i < 256; i += 64)
        for (let j = 0; j < 256; j += 64) {
          diamond(i + 32, j + 32, 21, '#37191c')
          diamond(i + 32, j + 32, 19, '#954535')
          diamond(i + 32, j + 32, 15, '#4d1e18')
          diamond(i + 32, j + 32, 9, '#bb8848')
          diamond(i + 32, j + 32, 6, '#44201c')
          for (const a of [8, 56]) for (const b of [8, 56]) diamond(i + a, j + b, 3, '#c3975b')
        }
      for (let i = 0; i < 256; i += 2) rect('#18080e44', 0, i, 256, 1)
      break
    case 'boards':
    case 'wood':
      rect('#855337')
      for (let i = 0; i < 800; i++)
        rect(
          rand() > 0.5 ? '#260d031a' : '#d3956022',
          rand() * 256,
          rand() * 256,
          rand() * 160,
          rand() * 2,
        )
      if (kind === 'boards')
        for (let i = 0; i < 256; i += 32) {
          rect('#261911', 0, i, 256, 2)
          rect('#251709', Math.floor(rand() * 250), i, 2, 32)
        }
      break
    case 'tile':
      rect('#aaa79a')
      for (let i = 0; i < 256; i += 64)
        for (let j = 0; j < 256; j += 64) rect((i + j) % 128 ? '#8e8d7a' : '#39413a', i, j, 62, 62)
      break
    case 'portrait':
    case 'cameo': {
      const cameo = kind === 'cameo'
      const oval = (color, x, y, a, b) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.ellipse(x, y, a, b, 0, 0, 2 * Math.PI)
        ctx.fill()
      }
      rect(cameo ? '#503629' : '#152324')
      oval('#a07842', 128, 130, 111, 122)
      oval(cameo ? '#3b4940' : '#773e2b', 128, 130, 105, 116)
      oval('#1e191b', 128, 194, 72, 50)
      oval('#c2a276', 128, 148, 41, 20)
      oval('#201716', 128, 87, cameo ? 51 : 40, 57)
      if (cameo) oval('#211916', 155, 53, 30, 27)
      oval('#a47459', 120, 101, 32, 42)
      oval('#714739', 133, 104, 19, 34)
      rect('#271f20', 92, 92, 15, 6)
      rect('#211416', 124, 92, 15, 6)
      rect('#502818', 109, 122, 19, 3)
      for (let j = 0; j < 5000; j++) rect('#d8ac671c', rand() * 256, rand() * 256, 2, 1)
      break
    }
    case 'window':
    case 'landscape': {
      const sky = ctx.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#192738')
      sky.addColorStop(0.62, kind === 'window' ? '#7a9baa' : '#d39460')
      sky.addColorStop(1, '#252b29')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 256; i += 4) {
          const y = 133 + j * 35 + Math.sin(i * 0.03 + j * 3) * 20 + rand() * 15
          rect(['#415054', '#26373c', '#112021'][j], i, y, 4, 256)
          if (rand() < 0.2)
            for (let t = 0; t < 45; t++) rect('#16292a', i - t * 0.16, y - 42 + t, t * 0.32, 1)
        }
      }
      if (kind === 'window')
        for (let i = 0; i < 800; i++)
          rect('#bddcf135', rand() * 256, rand() * 256, 1, rand() ** 4 * 56)
      break
    }
    case 'bindings': {
      // A whole bank of individual book spines on one shared surface.
      rect('#1b1412')
      const leather = [
        '#984931',
        '#944031',
        '#45625b',
        '#426074',
        '#734836',
        '#d0a263',
        '#664049',
        '#595127',
      ]
      for (let row = 1; row <= 5; row++) {
        let color = leather[0]
        const y = (row * h) / 5 - 1
        for (let x = 0; x < 254;) {
          if (rand() < 0.35) color = leather[Math.floor(rand() * leather.length)]
          const a = 5 + Math.floor(rand() * 9),
            b = 29 + rand() * 17
          if (rand() > 0.055) {
            rect(color, x, y - b, a - 1, b)
            rect('#0003', x, y - b, 2, b)
            rect('#ffffff42', x + 2, y - b, 1, b)
            for (const dy of [3, 6, b - 5]) rect('#d7b178', x + 1, y - b + dy, a - 3, 1)
            rect('#321c1c', x + 1, y - b + 10, a - 3, 8)
            for (let j = 0; j < 3; j++) rect('#cdad79', x + 2, y - b + 11 + j * 2, a - 5, 1)
          }
          x += a
        }
      }
      break
    }
    case 'dial':
      rect('#e8d4a6')
      ctx.translate(128, 128)
      for (let i = 0; i < 60; i++) {
        ctx.rotate(Math.PI / 30)
        rect('#37221c', -2, 106, 4, 10)
        if (!(i % 5)) {
          ctx.font = 'bold 26px Georgia'
          ctx.textAlign = 'center'
          ctx.fillStyle = '#37221c'
          ctx.save()
          ctx.translate(0, -87)
          ctx.rotate((-i * Math.PI) / 30)
          ctx.fillText(String(i ? i / 5 : 12), 0, 8)
          ctx.restore()
        }
      }
      ctx.rotate(-0.9)
      rect('#281911', -5, -53, 10, 65)
      ctx.rotate(2.06)
      rect('#281911', -3, -86, 6, 104)
      break
    case 'sign':
      rect('#231a12')
      rect('#ab8552', 2, 2, 252, 60)
      rect('#241911', 5, 5, 246, 54)
      ctx.font = 'bold 35px Georgia,serif'
      ctx.fillStyle = '#ffe0a2'
      ctx.textAlign = 'center'
      ctx.fillText(label.toUpperCase(), 128, 44, 226)
      break
    case 'shadow': {
      const f = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
      f.addColorStop(0, '#040200ee')
      f.addColorStop(0.58, '#00000082')
      f.addColorStop(1, '#00000000')
      ctx.fillStyle = f
      ctx.fillRect(0, 0, w, h)
      break
    }
    default:
      rect('#aaa9a0')
  }
  if (kind !== 'shadow') {
    const data = ctx.getImageData(0, 0, w, h)
    for (let i = 0; i < data.data.length; i += 4) {
      const d = (rand() - 0.5) * (kind === 'rug' ? 70 : 35)
      for (let j = 0; j < 3; j++) data.data[i + j] += d
    }
    ctx.putImageData(data, 0, 0)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.magFilter = T.NearestFilter
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}
