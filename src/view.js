import * as T from '../vendor/three.module.min.js'
import { texture } from './textures.js'
import { door, room, name } from './world.js'

const pi = Math.PI,
  brass = 0xc7924d,
  dark = 0x221812,
  cream = 0xe9d4a5,
  oak = 0x603a27
const sides = [0, -pi / 2, pi, pi / 2]
const cube = new T.BoxGeometry(),
  plane = new T.PlaneGeometry()
const globe = new T.SphereGeometry(1, 12, 8),
  cylinder = new T.CylinderGeometry(1, 1, 1, 12)
const shade = new T.CylinderGeometry(0.58, 1, 1, 12)

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'low-power',
  })
  renderer.setSize(480, 270, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const textures = new Map(),
    mats = new Map(),
    clones = []
  let lastKey = ''
  function getTexture(kind, label = '') {
    const key = kind + ':' + label
    if (!textures.has(key)) textures.set(key, texture(kind, label))
    return textures.get(key)
  }
  function draw(g, title = false) {
    const v = title ? { turn: 0 } : g.view
    const preview = v.peek && !g.threat
    const id = title ? 'h23' : preview ? v.peek : g.at
    const r = room(g, id)
    const { width: w, length: d, flip, style, portals } = r.layout
    const hall = r.type === 'hall',
      outside = r.type === 'outside',
      lobby = id === 'lobby',
      guest = /^\d/.test(id),
      service = r.type === 'utility'
    const showKeeper =
      !title && id === g.keeper.at && (!g.hiding || preview) && (r.lit || g.light || g.threat)
    const key = JSON.stringify([
      title,
      g.seed,
      id,
      r.lit,
      r.objects.map((o) => [o.open, o.open && o.stash]),
      r.loose,
      r.links.map((x) => door(g, x, id)?.state),
      g.gate,
      g.lift?.floor,
      g.light,
      g.outcome,
      v,
      showKeeper,
      g.hiding,
      g.threat,
    ])
    if (key === lastKey) return
    lastKey = key
    const black = !title && (g.outcome === 'dead' || v.closed || (!r.lit && !g.light && !g.threat))
    canvas.parentElement.dataset.mask = black
      ? 'black'
      : preview
        ? 'peek'
        : g.hiding === 'bed'
          ? 'bed'
          : g.hiding
            ? 'slit'
            : ''
    if (black) {
      renderer.setClearColor(0x000000)
      renderer.clear()
      return
    }
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(63, 16 / 9, 0.035, 45)
    scene.background = new T.Color(outside ? 0x15232e : 0x080908)
    scene.fog = new T.FogExp2(outside ? 0x12232b : 0x0e1010, hall ? 0.067 : 0.046)

    function mat(color, kind = '', a = 1, b = 1, glow = false, label = '') {
      const key = [color, kind, a, b, glow, label].join()
      if (mats.has(key)) return mats.get(key)
      const options = { color }
      if (kind) {
        let tex = getTexture(kind, label)
        if (a !== 1 || b !== 1) {
          tex = tex.clone()
          tex.repeat.set(a, b)
          tex.needsUpdate = true
          clones.push(tex)
        }
        options.map = tex
      }
      if (kind === 'shadow') Object.assign(options, { transparent: true, depthWrite: false })
      const m = glow ? new T.MeshBasicMaterial(options) : new T.MeshLambertMaterial(options)
      mats.set(key, m)
      return m
    }
    function group(parent, x = 0, y = 0, z = 0, yaw = 0) {
      const node = new T.Group()
      node.position.set(x, y, z)
      node.rotation.y = yaw
      parent.add(node)
      return node
    }
    function mesh(p, geo, x, y, z, a, b, c, color, cast = false) {
      const node = new T.Mesh(geo, color.isMaterial ? color : mat(color))
      node.scale.set(a, b, c)
      node.position.set(x, y, z)
      node.castShadow = cast
      node.receiveShadow = true
      p.add(node)
      return node
    }
    const box = (p, ...args) => mesh(p, cube, ...args)
    const ball = (p, x, y, z, a, b, c, col) => mesh(p, globe, x, y, z, a, b, c, col)
    const tube = (p, x, y, z, r, h, col) => mesh(p, cylinder, x, y, z, r, h, r, col)
    const flat = (p, x, y, z, a, b, col) => mesh(p, plane, x, y, z, a, b, 1, col)
    function floor(p, x, z, a, b, col, y = 0) {
      flat(p, x, y, z, a, b, col).rotation.x = -pi / 2
    }
    function shadow(p, x, z, a, b) {
      floor(p, x, z, a, b, mat(0xffffff, 'shadow', 1, 1, true), 0.022)
    }
    const wood = mat(0xb99d87, 'wood'),
      shine = mat(r.lit ? 0xffdfa1 : 0x372e25, '', 1, 1, true)
    const panel = mat([0x758b7d, 0xc6a49c, 0x9f9369, 0x82949b, 0xb2a185][style], 'paper', 2, 1)
    const H = lobby ? 4.3 : 3.15
    function point(p, x, y, z, color, strength, range) {
      const l = new T.PointLight(color, strength, range, 1.7)
      l.position.set(x, y, z)
      p.add(l)
      return l
    }
    scene.add(
      new T.HemisphereLight(
        outside ? 0xaccfe4 : 0xd5d9ed,
        0x977763,
        r.lit ? (outside ? 0.85 : 0.47) : 0.03,
      ),
    )
    if (r.lit) {
      const keyLight = point(
        scene,
        0,
        H - 0.85,
        hall ? -2 : lobby ? 0.1 : -0.9,
        outside ? 0x91cfea : service ? 0xbde4d8 : 0xffcb8f,
        lobby ? 26 : 12,
        12,
      )
      keyLight.castShadow = true
      keyLight.shadow.mapSize.set(256, 256)
      keyLight.shadow.bias = -0.003
      keyLight.shadow.normalBias = 0.028
      keyLight.shadow.camera.near = 0.1
      keyLight.shadow.camera.far = 14
      if (hall)
        point(scene, 0, 2.5, 5, [0xfaaa57, 0x86a6ab, 0xc18352, 0xf3b564, 0xb69171][style], 8, 7)
    }
    function plaque(p, x, y, z, label, size = 1) {
      flat(p, x, y, z, size, size / 4, mat(r.lit ? 0xe4d1b0 : 0x292420, 'sign', 1, 1, true, label))
    }
    function rug(p, x, z, a, b) {
      floor(p, x, z, a, b, 0x451e1b, 0.008)
      floor(p, x, z, a - 0.09, b - 0.09, 0xb48b52, 0.011)
      floor(p, x, z, a - 0.16, b - 0.16, mat(0xffffff, 'rug', Math.max(1, a / 2), b / 2), 0.014)
    }
    function framed(p, x, y, z, a, b, kind) {
      box(p, x, y, z, a + 0.15, b + 0.16, 0.09, dark)
      box(p, x, y, z + 0.05, a + 0.08, b + 0.09, 0.03, brass)
      flat(
        p,
        x,
        y,
        z + 0.07,
        a,
        b,
        mat(kind === 'window' ? 0xadc8cc : 0xffffff, kind, 1, 1, kind === 'window'),
      )
      if (kind === 'window') {
        for (const i of [-1, 0, 1]) box(p, x + (i * a) / 4, y, z + 0.09, 0.048, b, 0.055, dark)
        box(p, x, y, z + 0.1, a, 0.055, 0.05, dark)
        for (const side of [-1, 1])
          for (let j = 0; j < 6; j++)
            tube(
              p,
              x + side * (a * 0.5 + 0.09 + j * 0.076),
              y - 0.14,
              z + 0.14 + (j % 2) * 0.04,
              0.069,
              b + 0.6,
              j % 2 ? 0x742c20 : 0x401b18,
            )
      }
    }
    function lamp(p, x, y, z, on = true) {
      tube(p, x, y + 0.025, z, 0.17, 0.05, brass)
      tube(p, x, y + 0.25, z, 0.03, 0.5, brass)
      ball(p, x, y + 0.14, z, 0.1, 0.14, 0.1, 0x41574c)
      mesh(p, shade, x, y + 0.54, z, 0.26, 0.31, 0.26, shine)
      tube(p, x, y + 0.39, z, 0.265, 0.022, brass)
      if (r.lit && on) point(p, x, y + 0.44, z, 0xffac58, 3.3, 3)
    }
    function wall(side) {
      const sideWall = side % 2,
        L = sideWall ? d : w,
        D = sideWall ? w : d
      const p = group(scene, 0, 0, 0, sides[side])
      const q = group(p, 0, 0, -D / 2)
      const holes = Object.entries(portals)
        .filter(([, pos]) => pos[0] === side)
        .sort((a, b) => a[1][1] - b[1][1])
      function span(a, b) {
        if (b - a < 0.01) return
        const x = (a + b) / 2,
          wide = b - a
        if (outside) {
          box(q, x, 0.65, 0, wide, 1.3, 0.14, 0x1c3024)
          for (let j = a + 0.3; j < b; j += 0.5) ball(q, j, 1.1, 0, 0.38, 0.45, 0.39, 0x243727)
          return
        }
        box(q, x, H / 2, -0.07, wide, H, 0.12, service ? mat(0x8e9b91, 'plaster') : panel)
        box(q, x, 0.53, 0.01, wide, 1.06, 0.08, service ? 0x434e46 : wood)
        for (const h of [0.1, 1.03, H - 0.12]) box(q, x, h, 0.08, wide, 0.13, 0.13, dark)
        for (const h of [1.12, H - 0.22]) box(q, x, h, 0.078, wide, 0.032, 0.075, brass)
        for (let j = a + 0.1; j < b; j += 0.72) box(q, j, 0.57, 0.08, 0.05, 0.84, 0.05, oak)
        if (wide > 2.6 && sideWall && !service && !guest)
          framed(q, x, 1.95, 0.1, 1.2, 0.74, 'landscape')
      }
      let from = -L / 2
      for (const [target, [, x]] of holes) {
        const frame = group(q, x)
        const state = door(g, id, target)?.state
        const half = state ? 0.59 : 0.78
        span(from, x - half)
        from = x + half
        if (!outside) {
          box(frame, 0, (H + 2.4) / 2, -0.04, half * 2, H - 2.4, 0.1, panel)
          for (const a of [-1, 1]) box(frame, a * half, 1.2, 0.055, 0.12, 2.4, 0.22, wood)
          box(frame, 0, 2.37, 0.055, half * 2 + 0.12, 0.13, 0.22, wood)
        }
        if (state && state !== 'open') {
          box(frame, 0, 1.15, 0, 1.1, 2.3, 0.1, wood)
          for (const a of [-1, 1])
            for (const y of [0.55, 1.68]) {
              box(frame, a * 0.245, y, 0.055, 0.42, 0.94, 0.04, dark)
              box(frame, a * 0.245, y, 0.083, 0.35, 0.87, 0.035, wood)
            }
          ball(frame, 0.41, 1, 0.16, 0.062, 0.062, 0.068, brass)
          if (state === 'locked') box(frame, 0.41, 0.88, 0.12, 0.045, 0.08, 0.015, brass)
        } else if (!outside) {
          // A shallow recess conveys light from the linked room without revealing its contents.
          const tint = room(g, target).lit ? 0x594537 : 0x090908
          box(frame, 0, 1.2, -2.3, half * 2, 2.4, 0.1, mat(tint, '', 1, 1, true))
          for (const a of [-1, 1]) box(frame, a * half, 1.2, -1.15, 0.1, 2.4, 2.3, oak)
          box(frame, 0, 0, -1.1, 2 * half, 0.05, 2.3, wood)
          if (room(g, target).floor > r.floor)
            for (let j = 0; j < 8; j++)
              box(frame, 0, 0.09 + j * 0.18, -0.2 - j * 0.28, half * 2, 0.18, 0.28, wood)
        }
        const number = /^\d/.test(target)
        plaque(
          frame,
          0,
          outside ? 1.65 : number && state !== 'open' ? 1.6 : 2.57,
          0.16,
          number ? target : name(g, target),
          number ? 0.54 : 1.23,
        )
      }
      span(from, L / 2)
      return q
    }
    floor(
      scene,
      0,
      0,
      w,
      d,
      mat(
        outside ? 0x4f5954 : 0xffffff,
        service ? 'tile' : outside ? 'plaster' : 'boards',
        w / 2,
        d / 2,
      ),
    )
    if (!outside) {
      box(scene, 0, H + 0.06, 0, w, 0.12, d, mat(0xd4c9ab, 'plaster'))
      if (!service) rug(scene, 0, 0, hall ? 1.65 : w * 0.58, d - 0.8)
      for (let z = hall ? -5 : 0; z <= (hall ? 5 : 0); z += 5) {
        tube(scene, 0, H - 0.11, z, 0.32, 0.11, dark)
        ball(scene, 0, H - 0.22, z, 0.24, 0.14, 0.24, shine)
        if (!service)
          for (const x of [-1, 1])
            box(scene, x * (w * 0.5 - 0.23), H - 0.065, z, 0.13, 0.18, d, wood)
      }
    }
    const walls = [0, 1, 2, 3].map(wall)
    function bed(x, size) {
      const p = group(scene, x, 0, -d / 2 + 1.5)
      shadow(p, 0, 0, size * 1.7, 3.8)
      box(p, 0, 0.92, -1.22, size + 0.17, 1.55, 0.16, wood, true)
      box(p, 0, 1.2, -1.11, size - 0.08, 0.77, 0.06, 0x6b352b)
      for (const side of [-1, 1]) {
        tube(p, (side * size) / 2, 0.93, -1.22, 0.065, 1.86, oak)
        ball(p, (side * size) / 2, 1.89, -1.22, 0.084, 0.084, 0.084, brass)
        for (const z of [-1, 1]) box(p, side * (size / 2 - 0.11), 0.2, z, 0.13, 0.4, 0.13, oak)
      }
      box(p, 0, 0.43, 0, size, 0.18, 2.42, wood, true)
      box(p, 0, 0.62, 0, size, 0.24, 2.4, cream, true)
      box(
        p,
        0,
        0.73,
        0.34,
        size + 0.07,
        0.18,
        1.8,
        [0x964739, 0x556558, 0x696676, 0x925d34, 0x3f515f][style],
      )
      box(p, 0, 0.82, -0.43, size + 0.09, 0.08, 0.28, cream)
      for (const i of size > 1.6 ? [-1, 1] : [0])
        ball(p, i * 0.43, 0.84, -0.82, 0.45, 0.17, 0.32, 0xffedd6)
      box(p, 0, 0.832, 0.96, size + 0.09, 0.04, 0.39, mat(0xcab490, 'rug'))
    }
    if (guest) {
      const twin = r.type === 'twin'
      if (twin) {
        bed(-0.9, 1.4)
        bed(0.9, 1.4)
      } else bed(0, 2)
      framed(walls[0], 0, 2.35, 0.06, 1.38, 0.68, 'landscape')
      framed(walls[flip === 1 ? 1 : 3], -2 * flip, 1.9, 0.095, 1.3, 1.45, 'window')
      if (r.lit) point(scene, flip * (w / 2 - 0.55), 2, -2, 0x80b5e4, 4, 4)
    }
    if (lobby) {
      framed(walls[0], 0, 1.8, 0.12, 3.45, 3.45, 'window')
      plaque(walls[0], 0, 3.68, 0.18, 'Hideaway Hotel', 2.55)
      if (r.lit) point(scene, 0, 2.3, -4, 0x8fbef8, 14, 6)
      for (const a of [-1, 1]) {
        const p = group(scene, a * 3.18, 0, -1.75)
        tube(p, 0, H / 2, 0, 0.235, H, wood)
        for (const y of [0.2, 1, 3.8, 4.12]) tube(p, 0, y, 0, 0.31, 0.13, brass)
        box(p, 0, 0.52, 0, 0.7, 1.04, 0.7, wood)
        const sofa = group(scene, a * 3.25, 0, -3.78, -a * 0.39)
        box(sofa, 0, 0.44, 0, 1.9, 0.45, 0.86, 0x722423, true)
        box(sofa, 0, 0.8, -0.37, 1.9, 0.95, 0.27, 0x6b2723)
        for (const b of [-1, 1]) box(sofa, b * 0.88, 0.64, 0, 0.24, 0.42, 0.92, 0x511b19)
      }
      tube(scene, 0, H - 0.6, -1, 0.024, 1.2, brass)
      for (let j = 0; j < 8; j++) {
        const arm = group(scene, 0, H - 1.21, -1, (j * pi) / 4)
        box(arm, 0.42, 0, 0, 0.86, 0.044, 0.044, brass)
        tube(arm, 0.84, 0.08, 0, 0.085, 0.18, brass)
        ball(arm, 0.84, 0.24, 0, 0.1, 0.16, 0.1, shine)
      }
      if (r.lit) point(scene, 0, 1.5, 2.6, 0xffc675, 4, 4)
    }
    function token(p, item, x, y, z) {
      if (item.includes('key')) {
        tube(p, x, y, z, 0.054, 0.024, brass)
        box(p, x + 0.105, y, z, 0.16, 0.024, 0.023, brass)
        box(p, x + 0.165, y, z + 0.026, 0.037, 0.028, 0.055, brass)
      } else if (item === 'security code') box(p, x, y, z, 0.32, 0.012, 0.16, cream)
      else if (item === 'flashlight') {
        tube(p, x, y + 0.12, z, 0.055, 0.24, dark)
        tube(p, x, y + 0.25, z, 0.087, 0.07, brass)
      } else box(p, x, y, z, item === 'replacement fuse' ? 0.12 : 0.33, 0.047, 0.06, 0x99a3a1)
    }
    function furniture(o) {
      const [x, z, yaw] = o.pos,
        p = group(scene, x, 0, z, yaw),
        label = o.label
      shadow(p, 0, 0, 1.93, 1.4)
      let top = 0.86
      if (label === 'reception desk') {
        box(p, 0, 0.48, 0, 5, 0.96, 1, wood)
        box(p, 0, 0.96, 0, 5.14, 0.1, 1.16, dark)
        box(p, 0, 1.018, 0, 5.06, 0.028, 1.11, wood)
        box(p, 0, 1.04, 0.55, 5.15, 0.035, 0.04, brass)
        for (const a of [-1, 1]) lamp(p, a * 1.68, 1.04, 0.06)
        const book = group(p, 0.43, 1.07, 0.06, 0.15)
        box(book, 0, 0, 0, 0.91, 0.076, 0.61, 0x55261c)
        for (const a of [-1, 1]) {
          box(book, a * 0.215, 0.05, 0, 0.41, 0.024, 0.57, cream)
          for (let j = 0; j < 10; j++)
            box(book, a * 0.215, 0.064, -0.22 + j * 0.045, 0.33, 0.002, 0.008, 0x604731)
        }
        tube(p, -0.51, 1.07, 0.02, 0.17, 0.06, dark)
        ball(p, -0.51, 1.11, 0.02, 0.15, 0.117, 0.15, brass)
        tube(p, -0.51, 1.24, 0.02, 0.035, 0.05, brass)
        box(p, -1.04, 1.16, 0.21, 0.57, 0.22, 0.08, brass)
        plaque(p, -1.04, 1.16, 0.26, 'Reception', 0.56)
        return
      }
      if (label === 'key rack') {
        box(p, 0, 1.55, 0, 1.65, 1.54, 0.08, wood)
        for (let j = 0; j < 6; j++)
          for (let i = 0; i < 5; i++) {
            box(p, -0.61 + i * 0.3, 0.99 + j * 0.22, 0.08, 0.21, 0.15, 0.06, dark)
            if ((j + i) % 3) tube(p, -0.61 + i * 0.3, 0.99 + j * 0.22, 0.12, 0.027, 0.122, brass)
          }
        return
      }
      if (/wardrobe|locker|cabinet|pantry|cupboard|bookcase/.test(label)) {
        const tall = /wardrobe|locker|pantry/.test(label)
        top = tall ? 2.24 : 1.55
        box(p, 0, top / 2, -0.3, 1.44, top, 0.09, dark, true)
        for (const a of [-1, 1]) {
          box(p, a * 0.68, top / 2, 0, 0.095, top, 0.72, wood, true)
          const leaf = group(p, a * 0.68, 0, 0.371, o.open ? a * 1.39 : 0)
          box(leaf, -a * 0.334, top / 2, 0, 0.66, top, 0.066, wood, true)
          box(leaf, -a * 0.334, top / 2, 0.04, 0.54, top - 0.22, 0.035, oak)
          ball(leaf, -a * 0.56, top * 0.48, 0.135, 0.045, 0.045, 0.05, brass)
        }
        for (const y of [0.06, 0.65, top - 0.07]) box(p, 0, y, 0, 1.46, 0.085, 0.72, wood)
        if (tall)
          for (let j = 0; j < 4; j++)
            box(
              p,
              j * 0.2 - 0.38,
              1.48,
              0,
              0.16,
              1.07,
              0.39,
              [0x312728, 0x585340, 0x1d2425, 0x383131][j],
            )
        top = 0.72
      } else if (/suitcase|trunk|box|crate|basket|bin/.test(label)) {
        box(p, 0, 0.23, 0, 0.88, 0.44, 0.56, oak, true)
        for (const a of [-1, 1]) box(p, a * 0.31, 0.23, 0.29, 0.06, 0.44, 0.026, brass)
        const lid = group(p, 0, 0.46, -0.28)
        lid.rotation.x = o.open ? -1.46 : 0
        box(lid, 0, 0.01, 0.28, 0.9, 0.1, 0.56, wood)
        box(p, 0, 0.45, 0, 0.79, 0.01, 0.5, dark)
        top = 0.48
      } else if (/plant|vase/.test(label)) {
        tube(p, 0, 0.4, 0, 0.29, 0.8, oak)
        for (let j = 0; j < 9; j++)
          ball(
            p,
            0.18 * Math.cos(j),
            1.1 + 0.24 * Math.sin(j),
            0.18 * Math.sin(j),
            0.13,
            0.48,
            0.12,
            0x385032,
          ).rotation.z = Math.cos(j) * 0.52
      } else {
        const size = label === 'bedside drawer' ? 0.68 : hall ? 0.84 : 1.29
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            box(p, a * (size / 2 - 0.07), 0.4, b * 0.22, 0.08, 0.8, 0.08, oak)
        box(p, 0, 0.79, 0, size, 0.085, 0.61, wood, true)
        const open = o.open ? 0.36 : 0
        box(p, 0, 0.578, open, size - 0.09, 0.21, 0.52, wood)
        box(p, 0, 0.68, open, size - 0.16, 0.01, 0.43, dark)
        ball(p, 0, 0.59, open + 0.29, 0.045, 0.036, 0.043, brass)
        if (label === 'bedside drawer') {
          lamp(p, 0.02, 0.84, -0.13)
          box(p, -0.12, 0.89, 0.14, 0.27, 0.11, 0.18, dark)
          box(p, -0.12, 0.968, 0.14, 0.32, 0.055, 0.082, 0x161410)
        }
        if (label === 'trolley')
          for (let j = 0; j < 3; j++) box(p, 0, 0.9 + j * 0.12, 0, size - 0.12, 0.115, 0.43, cream)
        if (label === 'writing desk') lamp(p, 0.32, 0.84, -0.04)
        top = 0.706
      }
      if (o.open) {
        if (o.note) box(p, 0, top, 0.26, 0.25, 0.012, 0.19, cream)
        o.stash.forEach((item) => token(p, item, 0, top + 0.02, 0.27))
      }
    }
    r.objects.forEach(furniture)
    r.loose.forEach((item, i) => token(scene, item, i * 0.4 - 0.38, 0.054, 0))
    if (service || r.type === 'attic') {
      for (const a of [-1, 1]) {
        tube(scene, a * 1.4, H - 0.35, 0, 0.114, d, service ? 0x715139 : oak).rotation.x = pi / 2
        for (let j = -3; j <= 3; j += 2)
          tube(scene, a * 1.4, H - 0.35, j, 0.15, 0.13, dark).rotation.x = pi / 2
      }
    }
    if (g.lift?.stops.includes(id)) {
      const p = group(scene, 0, 0, -d / 2 + 0.27)
      box(p, 0, 1.32, 0.02, 2.42, 2.64, 0.18, dark)
      for (const side of [-1, 1]) {
        box(p, side * 1.1, 1.27, 0.18, 0.15, 2.54, 0.21, brass)
        box(p, side * 0.51, 1.24, 0.17, 0.99, 2.45, 0.08, 0x414743)
      }
      for (let j = -6; j <= 6; j++) tube(p, j * 0.15, 1.24, 0.27, 0.02, 2.43, dark)
      plaque(p, 0, 2.74, 0.34, 'Lift   ' + g.lift.floor, 1.03)
      ball(p, 1.33, 1.43, 0.19, 0.065, 0.065, 0.05, shine)
    }
    // Large fixtures distinguish the service areas even at low resolution.
    if (id === 'kitchen' || id === 'laundry' || id === 's04' || id === 's00' || id === 's15') {
      for (const x of [-1.5, 0, 1.5]) {
        const p = group(scene, x, 0, -d / 2 + 0.68)
        box(p, 0, 0.71, 0, 1.44, 1.42, 1.14, 0x999d92, true)
        box(p, 0, 1.24, 0.58, 1.38, 0.27, 0.05, 0x373d38)
        for (const j of [-1, 0, 1])
          tube(p, j * 0.32, 1.24, 0.64, 0.073, 0.05, cream).rotation.x = pi / 2
        if (id === 'kitchen') {
          tube(p, 0, 1.45, 0, 0.39, 0.08, dark)
          tube(p, 0, 1.64, 0, 0.29, 0.37, 0x4d514e)
          box(p, 0, 0.62, 0.58, 1.2, 0.78, 0.05, dark)
        } else {
          tube(p, 0, 0.62, 0.61, 0.49, 0.11, 0x5d635e).rotation.x = pi / 2
          tube(p, 0, 0.62, 0.68, 0.395, 0.1, 0x152022).rotation.x = pi / 2
        }
      }
    } else if (id === 'garage') {
      const p = group(scene, 0, 0, -1.85, 0.25)
      shadow(p, 0, 0, 3.9, 6)
      box(p, 0, 0.68, 0, 2.1, 0.71, 4.35, 0x3e574a, true)
      box(p, 0, 1.3, -0.23, 1.92, 0.68, 2.32, 0x162328)
      box(p, 0, 1.64, -0.23, 2, 0.09, 2.41, 0x475549)
      for (const i of [-1, 1]) {
        tube(p, i * 0.74, 0.75, 2.19, 0.16, 0.11, cream).rotation.x = pi / 2
        for (const j of [-1, 1])
          tube(p, i * 1.01, 0.41, j * 1.42, 0.41, 0.25, dark).rotation.z = pi / 2
      }
      box(p, 0, 0.51, 2.22, 2.23, 0.1, 0.12, brass)
    } else if (id === 'west' || (id === 'east' && !g.lift)) {
      for (let j = 0; j < 13; j++) {
        const y = (j + 1) * 0.2
        box(scene, 0, y / 2, -0.12 - j * 0.34, 2.85, y, 0.35, wood)
        box(scene, 0, y, -0.1 - j * 0.34, 2.08, 0.02, 0.35, mat(0xbfa378, 'rug'))
        for (const a of [-1, 1])
          tube(scene, a * 1.4, y + 0.45, -0.12 - j * 0.34, 0.035, 0.89, brass)
      }
      for (const a of [-1, 1])
        box(scene, a * 1.4, 2.3, -2.13, 0.094, 0.115, 4.9, oak).rotation.x = 0.532
      plaque(scene, 0, 2.83, -4.22, 'Guest floors', 1.44)
    } else if (
      ['office', 'luggage', 'linen', 'workshop', 'shed', 's51', 's54', 's25'].includes(id) ||
      /^p\d[15]/.test(id)
    ) {
      for (let i = -1; i <= 1; i++) {
        const p = group(scene, i * 1.55, 0, -d / 2 + 0.42)
        for (const a of [-1, 1]) box(p, a * 0.77, 1.26, 0, 0.09, 2.52, 0.65, wood)
        for (let j = 0; j < 5; j++) {
          box(p, 0, 0.15 + 0.51 * j, 0, 1.54, 0.065, 0.65, wood)
          if (id === 'luggage' || id === 'shed') {
            box(p, 0, 0.36 + 0.51 * j, 0, 1.23, 0.32, 0.48, oak)
            for (const a of [-1, 1]) box(p, a * 0.42, 0.36 + 0.51 * j, 0.25, 0.07, 0.3, 0.04, brass)
          } else if (id === 'linen' || (id.endsWith('5') && id.startsWith('p'))) {
            for (let t = 0; t < 3; t++)
              box(p, 0, 0.24 + 0.51 * j + t * 0.13, 0, 1.18, 0.109, 0.44, cream)
          } else
            for (let b = 0; b < 8; b++) {
              const height = 0.28 + ((b + j) % 4) * 0.034
              box(
                p,
                -0.63 + b * 0.176,
                0.19 + 0.51 * j + height / 2,
                0,
                0.163,
                height,
                0.4,
                [0x81392d, 0x3f4b46, 0xd1b579, 0x574032][(b + i + j + style + 4) % 4],
              )
            }
        }
      }
    } else if (r.type === 'attic') {
      for (const z of [-3, -1, 1, 3])
        for (const a of [-1, 1]) {
          box(scene, a * 2.8, 1.71, z, 0.22, 4.6, 0.22, oak).rotation.z = a * 0.68
        }
      if (id === 's53') {
        tube(scene, 0, 1.76, -4.2, 1.2, 0.21, brass).rotation.x = pi / 2
        tube(scene, 0, 1.76, -4.08, 1.12, 0.12, cream).rotation.x = pi / 2
        for (let j = 0; j < 12; j++)
          box(
            scene,
            Math.sin((j * pi) / 6),
            1.76 + Math.cos((j * pi) / 6),
            -4,
            0.06,
            0.14,
            0.05,
            dark,
          ).rotation.z = (-j * pi) / 6
        box(scene, 0, 2.1, -3.94, 0.055, 0.79, 0.06, dark)
        box(scene, 0.25, 1.76, -3.93, 0.56, 0.068, 0.06, dark)
      }
    } else if (service && !g.lift?.stops.includes(id)) {
      if (id === 'boiler' || id === 's12' || id === 's02') {
        for (const a of [-1, 1]) {
          tube(scene, a * 0.98, 1.2, -2.9, 0.72, 2.4, 0x48615d)
          for (const h of [0.28, 2.1]) tube(scene, a * 0.98, h, -2.9, 0.75, 0.11, dark)
          tube(scene, a * 0.98, 1.6, -2.18, 0.2, 0.09, cream).rotation.x = pi / 2
          box(scene, a * 0.98, 1.65, -2.12, 0.023, 0.145, 0.03, dark).rotation.z = 0.5
        }
      } else {
        for (let j = -2; j <= 2; j++) {
          tube(scene, j * 0.65, H / 2, -4, 0.16, H, j % 2 ? 0x555955 : 0x884a32)
          for (const y of [0.42, 1.75, 2.57]) tube(scene, j * 0.65, y, -4, 0.19, 0.1, 0x222320)
        }
        plaque(scene, 0, 2.14, -3.7, r.name, 1.87)
      }
    }
    if (['s34', 's45', 's44'].includes(id)) {
      tube(scene, 0, 0.32, -1.45, 1.63, 0.62, 0x6c716c)
      tube(scene, 0, 0.64, -1.45, 1.54, 0.025, 0x243546)
      if (id === 's45') {
        tube(scene, 0, 1.1, -1.45, 0.21, 1.2, 0x68625e)
        tube(scene, 0, 1.7, -1.45, 0.83, 0.16, 0x767574)
      }
    }
    if (outside) {
      for (let j = 0; j < 42; j++) {
        const a = j * 2.4,
          X = Math.sin(a) * (7 + (j % 6)),
          Z = Math.cos(a) * (7 + (j % 6))
        tube(scene, X, 2, Z, 0.17, 5, 0x211d19)
        for (let b = 0; b < 3; b++)
          mesh(scene, shade, X, 3 + b, Z, 1.65 - b * 0.4, 2.7, 1.65 - b * 0.4, 0x132622)
      }
      for (let i = 0; i < 72; i++)
        box(
          scene,
          Math.sin(i * 13) * 5,
          ((i * 7) % 43) / 11,
          Math.cos(i * 17) * 4,
          0.008,
          0.19,
          0.008,
          0x82a9bd,
        ).rotation.z = -0.13
      if (id === 'gate') {
        for (const a of [-1, 1]) {
          box(scene, a * 1.94, 1.59, -3.6, 0.48, 3.18, 0.48, 0x766c61)
          tube(scene, a * 1.94, 3.38, -3.6, 0.18, 0.4, shine)
          const leaf = group(scene, a * 1.8, 0, -3.6, g.gate === 6 ? -a * 1.1 : 0)
          for (let j = 0; j < 10; j++)
            tube(leaf, -a * (j * 0.18 + 0.09), 1.35, 0, 0.034, 2.7, 0x171719)
          for (const y of [0.2, 2.4]) box(leaf, -a * 0.9, y, 0, 1.8, 0.11, 0.08, dark)
        }
        box(scene, 1.94, 1.5, -3.31, 0.47, 0.6, 0.15, g.gate >= 2 ? dark : 0x62645a)
        ball(
          scene,
          1.94,
          1.63,
          -3.22,
          0.05,
          0.05,
          0.04,
          mat(g.gate >= 5 ? 0x94c385 : 0xff3224, '', 1, 1, true),
        )
        if (!g.gate) box(scene, 0, 1.21, -3.55, 3.7, 0.055, 0.055, brass)
      }
    }
    if (id === 'dining' || r.type === 'lounge') {
      for (const a of [-1, 1]) {
        const p = group(scene, a * 1.6, 0, -1.8)
        tube(p, 0, 0.43, 0, 0.13, 0.86, dark)
        tube(p, 0, 0.85, 0, 0.94, 0.15, cream)
        lamp(p, 0, 0.94, 0)
        for (let j = 0; j < 4; j++) {
          const q = group(p, 0, 0, 0, (j * pi) / 2)
          tube(q, 0, 0.96, 0.68, 0.18, 0.015, 0xeee7d8)
          box(q, 0, 0.48, 1.1, 0.51, 0.11, 0.49, wood)
          box(q, 0, 0.67, 1.35, 0.51, 0.92, 0.075, wood)
          for (const t of [-1, 1]) box(q, t * 0.18, 0.21, 0.96, 0.065, 0.42, 0.065, dark)
        }
      }
    }
    const hiding = !title && g.hiding
    const pos = camera.position
    pos.set(0, lobby ? 1.59 : 1.55, hall ? d / 2 - 1.4 : lobby ? 3.36 : d / 2 - 1.12)
    camera.lookAt(0, lobby ? 0.85 : 1, -1.7)
    if (hall) {
      for (const z of [-5.8, -2.25, 2.25, 5.8]) {
        for (const side of [-1, 1]) {
          box(scene, side * 1.63, 1.53, z, 0.22, H, 0.2, wood)
          box(scene, side * 1.63, 1.08, z, 0.28, 0.075, 0.26, brass)
        }
        box(scene, 0, H - 0.14, z, w, 0.26, 0.21, wood)
      }
    }
    if (!title && v.turn && !v.door) {
      pos.set(0, 1.52, lobby && v.turn === 2 ? 3.2 : 0.2)
      camera.rotation.set(-0.08, sides[v.turn], 0, 'YXZ')
    }
    if (!title && v.door && portals[v.door]) {
      const [s, x] = portals[v.door]
      const yaw = sides[s],
        half = (s % 2 ? w : d) / 2
      const center = new T.Vector3(x, 1.25, -half).applyAxisAngle(new T.Vector3(0, 1, 0), yaw)
      pos.copy(center).add(new T.Vector3(0, 0.23, 2.5).applyAxisAngle(new T.Vector3(0, 1, 0), yaw))
      camera.lookAt(center)
    }
    if (!title && v.object === 'bed' && !hiding) {
      pos.set(0, 1.5, 0.5)
      camera.lookAt(0, 0.73, -d / 2 + 1.5)
    }
    if (!title && v.object && !hiding) {
      const obj = r.objects.find((o) => o.label === v.object)
      if (obj) {
        const [x, z, a] = obj.pos
        const tall = /wardrobe|locker|cabinet|cupboard/.test(obj.label)
        const dist = tall ? 2.36 : 1.39
        pos.set(x + Math.sin(a) * dist, 1.4, z + Math.cos(a) * dist)
        if (lobby && obj.label === 'reception desk') pos.z = z + 1.14
        camera.lookAt(x, tall ? 1.15 : lobby ? 1.12 : 0.6, z)
      }
    }
    if (hiding) {
      const closet = r.objects.find((o) => o.label === 'wardrobe')
      if (hiding === 'bed') {
        pos.set(r.type === 'twin' ? 0.9 : 0, 0.18, -d / 2 + 2.44)
        camera.lookAt(0, 0.27, d / 2)
      } else if (closet) {
        const [x, z, a] = closet.pos
        pos.set(x + Math.sin(a) * 0.55, 1.42, z)
        camera.lookAt(0, 1.27, z)
      } else {
        pos.set(0, 0.98, d / 2 - 0.97)
        camera.lookAt(0, 0.86, -2)
      }
    }
    if (showKeeper) {
      if (!hiding) {
        pos.set(0, 1.56, lobby ? 1.02 : d / 2 - 1)
        camera.lookAt(0, 1.46, -1)
      }
      const dir = camera.getWorldDirection(new T.Vector3())
      dir.y = 0
      dir.normalize()
      const place = pos.clone().addScaledVector(dir, g.threat ? 1.36 : 2.6)
      const p = group(scene, place.x, 0, place.z, Math.atan2(-dir.x, -dir.z))
      const coat = 0x232827,
        skin = 0x85664f
      shadow(p, 0, 0, 1.5, 1)
      for (const a of [-1, 1]) {
        tube(p, a * 0.125, 0.47, 0, 0.092, 0.9, 0x151818)
        box(p, a * 0.125, 0.09, 0.05, 0.2, 0.15, 0.34, 0x120e0b)
        tube(p, a * 0.306, 1.16, 0.035, 0.091, 0.67, coat).rotation.z = a * 0.116
        ball(p, a * 0.345, 0.77, 0.06, 0.063, 0.13, 0.066, skin)
      }
      mesh(p, shade, 0, 1.04, 0, 0.345, 0.92, 0.218, coat)
      ball(p, 0, 1.44, 0, 0.38, 0.18, 0.19, coat)
      tube(p, 0, 1.6, 0, 0.1, 0.24, skin)
      ball(p, 0, 1.766, 0.02, 0.162, 0.226, 0.163, skin)
      ball(p, 0, 1.737, 0.17, 0.028, 0.055, 0.035, skin)
      for (const a of [-1, 1]) {
        ball(p, a * 0.057, 1.783, 0.164, 0.048, 0.031, 0.018, 0x171415)
        ball(p, a * 0.059, 1.779, 0.182, 0.009, 0.009, 0.009, mat(0xc8ac7b, '', 1, 1, true))
      }
      tube(p, 0, 1.93, 0.01, 0.177, 0.155, dark)
      box(p, 0, 1.87, 0.125, 0.36, 0.039, 0.27, dark).rotation.x = 0.18
      for (let j = 0; j < 5; j++) ball(p, 0, 1.44 - j * 0.15, 0.175, 0.018, 0.018, 0.018, brass)
      point(p, 0.58, 1.42, 0.53, 0xe1ae7b, 0.62, 1.9)
    }
    if (g.light && !title) {
      const spot = new T.SpotLight(0xfff2d6, 22, 15, 0.48, 0.67, 1.5)
      spot.position.copy(pos)
      spot.target.position.copy(pos).add(camera.getWorldDirection(new T.Vector3()))
      scene.add(spot, spot.target)
    }
    renderer.render(scene, camera)
    // Retain shaders between turns, but bound texture and material use on long runs.
    if (mats.size > 270 || textures.size > 125) {
      for (const m of mats.values()) m.dispose()
      for (const tex of [...clones, ...textures.values()]) tex.dispose()
      clones.length = 0
      textures.clear()
      mats.clear()
    }
    scene.traverse((node) => {
      if (node.shadow) node.shadow.dispose()
    })
  }
  return draw
}
