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
