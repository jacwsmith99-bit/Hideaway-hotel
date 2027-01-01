import { passage } from './passage.js?v=14'
import { cameraFov } from './perception.js?v=14'
import { neighborhood, sightlines, shaft } from './visibility.js?v=14'
import { decorate, viewpoints } from './estate.js?v=14'
import { heightAt, liftX, worldPoint, stairRun } from './plan.js?v=14'
import { travel, track, motion, viaLift } from './travel.js?v=14'
import * as T from '../vendor/three.module.min.js'
import { texture } from './textures.js?v=14'
import { edge, door, room, name } from './world.js?v=14'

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
const linkRing = new T.TorusGeometry(1, 0.205, 5, 12)
const shade = new T.CylinderGeometry(0.58, 1, 1, 12)

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'low-power',
  })
  renderer.setSize(480, 270, false)
  renderer.shadowMap.enabled = false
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
  // Rooms are children of one scene in building coordinates. Only the
  // neighbourhood of the camera path needs GPU resources on a given turn.
  const building = new T.Scene()
  const lens = new T.PerspectiveCamera(63, 16 / 9, 0.035, 78)
  const temporary = []
  const cache = new Map()
  const owners = new WeakMap()
  function release(cell) {
    cell.group.removeFromParent()
    for (const m of cell.group.children) if (m.isInstancedMesh) m.dispose()
  }
  function flush() {
    for (const cell of cache.values()) release(cell)
    cache.clear()
    actor = null
    limbs = []
  }
  let actor,
    liveFrame,
    liveGame,
    revision,
    limbs = [],
    dynamics = []
  function viewport(live) {
    const aspect = live ? canvas.clientWidth / Math.max(1, canvas.clientHeight) : 16 / 9
    const height = live ? Math.min(620, Math.max(290, Math.round(420 / Math.sqrt(aspect)))) : 270
    const width = Math.round(height * aspect)
    if (canvas.width === width && canvas.height === height && lens.aspect === aspect) return
    renderer.setSize(width, height, false)
    lens.aspect = aspect
    lens.fov = live ? cameraFov(aspect) : 63
    lens.updateProjectionMatrix()
    return true
  }
  // Moving pieces are detached in world space before the static batches are built.
  function movable(node, update) {
    dynamics.push({ node, update })
  }
  function build(g, id, active, visible, ride, title = false) {
    const v = active && !title ? g.view : { turn: 0 }
    const preview = v.peek && !g.threat
    const r = room(g, id)
    const { width: w, length: d, flip, style, portals } = r.layout
    const hall = r.type === 'hall',
      lobby = id === 'lobby',
      guest = /^\d/.test(id) || ['double', 'twin'].includes(r.type),
      service = r.type === 'utility'
    const showKeeper =
      active &&
      !title &&
      id === g.keeper.at &&
      (!g.hiding || preview) &&
      (r.lit || g.light || g.threat)
    const scene = new T.Group(),
      camera = new T.PerspectiveCamera()
    const L = r.layout
    scene.position.set(L.x, L.y, L.z)
    scene.rotation.y = sides[L.rotation]
    building.add(scene)
    const frontFree =
      L.lift === undefined && !Object.values(portals).some(([s, x]) => s === 0 && Math.abs(x) < 3)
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
    const H = L.height || 3.15
    function point(p, x, y, z, color, strength, range) {
      const l = new T.PointLight(color, strength, range, 1.7)
      l.position.set(x, y, z)
      p.add(l)
      return l
    }
    if (r.lit && !r.cross) {
      point(
        scene,
        0,
        H - 0.85,
        hall ? -2 : lobby ? 0.1 : -0.9,
        service ? 0xbde4d8 : 0xffcb8f,
        L.height ? 52 : 12,
        12,
      )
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
        spanLength = sideWall ? d : w,
        D = sideWall ? w : d
      const p = group(scene, 0, 0, 0, sides[side])
      const q = group(p, 0, side === 0 ? r.cross?.delta || 0 : 0, -D / 2)
      if (r.cross?.delta && sideWall) return q
      const holes = Object.entries(portals).filter(([, pos]) => pos[0] === side)
      if (side === 0 && L.lift !== undefined) holes.push(['lift', [0, L.lift]])
      holes.sort((a, b) => a[1][1] - b[1][1])
      function span(a, b) {
        if (b - a < 0.01) return
        const x = (a + b) / 2,
          wide = b - a
        box(q, x, H / 2, -0.07, wide, H, 0.12, service ? mat(0x8e9b91, 'plaster') : panel)
        box(q, x, 0.53, 0.01, wide, 1.06, 0.08, service ? 0x434e46 : wood)
        for (const h of [0.1, 1.03, H - 0.12]) box(q, x, h, 0.08, wide, 0.13, 0.13, dark)
        for (const h of [1.12, H - 0.22]) box(q, x, h, 0.078, wide, 0.032, 0.075, brass)
        for (let j = a + 0.1; j < b; j += 0.72) box(q, j, 0.57, 0.08, 0.05, 0.84, 0.05, oak)
        if (!r.section && wide > 2.6 && sideWall && !service && !guest)
          framed(q, x, 1.95, 0.1, 1.2, 0.74, 'landscape')
      }
      let from = -spanLength / 2
      for (const [target, [, x]] of holes) {
        const frame = group(q, x)
        const state = door(g, id, target)?.state
        const barrier = g.field?.blocked[edge(id, target)]
        if (barrier?.from === id) {
          if (barrier.kind === 'wedge') box(frame, 0.27, 0.046, 0.19, 0.14, 0.092, 0.37, brass)
          else {
            for (const side of [-1, 1]) {
              tube(frame, side * 0.58, 0.56, 0.55, 0.035, 1, brass)
              ball(frame, side * 0.58, 0.08, 0.55, 0.075, 0.075, 0.075, dark)
            }
            for (const y of [0.23, 0.93]) box(frame, 0, y, 0.55, 1.25, 0.065, 0.65, oak)
            for (let j = 0; j < 3; j++)
              box(frame, -0.17, 1.03 + 0.11 * j, 0.55, 0.77, 0.1, 0.52, cream)
          }
        }
        const isLift = target === 'lift',
          stair = !isLift && r.floor !== room(g, target).floor
        const grand =
          !isLift && !state && !stair && r.layout.height && room(g, target).layout.height
        const half = grand ? 1.45 : isLift ? 1 : state ? 0.59 : 0.78
        span(from, x - half)
        from = x + half
        {
          box(frame, 0, (H + 2.4) / 2, -0.04, half * 2, H - 2.4, 0.1, panel)
          for (const a of [-1, 1]) box(frame, a * half, 1.2, 0.055, 0.12, 2.4, 0.22, wood)
          box(frame, 0, 2.37, 0.055, half * 2 + 0.12, 0.13, 0.22, wood)
        }
        if (isLift) {
          if (!ride) {
            for (const side of [-1, 1])
              box(frame, side * 0.49, 1.15, 0.01, 0.97, 2.3, 0.08, 0x414743)
            for (let j = -6; j <= 6; j++) tube(frame, j * 0.15, 1.14, 0.1, 0.02, 2.25, dark)
          }
          plaque(frame, 0, 2.7, 0.21, 'Lift ' + g.lift.floor, 1.06)
          continue
        }
        const swing = g.walk?.swing
        const movingDoor =
          swing?.from === id && swing.id === target && g.walk.clock - swing.time < 0.38
        const owns = state && owners.get(door(g, id, target)) === id
        if (
          ((state && state !== 'open') || (g.walk && owns && state === 'open')) &&
          !(
            g.walk &&
            swing?.from === target &&
            swing.id === id &&
            g.walk.clock - swing.time < 0.38
          ) &&
          !(active && preview === target) &&
          !(g.view.peek === id && g.at === target)
        ) {
          const hinge = group(frame, -0.55)
          const leaf = group(hinge, 0.55)
          if (g.walk) {
            const angle = state === 'open' ? 1.54 : 0
            if (movingDoor) {
              movable(hinge, (t, base) => {
                hinge.rotation.y =
                  base + (angle + (1.54 - 2 * angle) * Math.max(0, 1 - (t - swing.time) / 0.38))
              })
            } else hinge.rotation.y = angle
          }
          box(leaf, 0, 1.15, 0, 1.1, 2.3, 0.1, wood)
          for (const a of [-1, 1])
            for (const y of [0.55, 1.68]) {
              box(leaf, a * 0.245, y, 0.055, 0.42, 0.94, 0.04, dark)
              box(leaf, a * 0.245, y, 0.083, 0.35, 0.87, 0.035, wood)
            }
          ball(leaf, 0.41, 1, 0.16, 0.062, 0.062, 0.068, brass)
          if (state === 'locked') box(leaf, 0.41, 0.88, 0.12, 0.045, 0.08, 0.015, brass)
        }
        if (!visible.has(target) && !stair && (!state || state === 'open')) {
          box(frame, 0, 1.18, -0.1, half * 2, 2.4, 0.08, 0x0c0a08)
        }
        const gate = door(g, id, target)
        const forwardGate = gate?.gate && !r.cross && gate.gate > r.section
        if (forwardGate) {
          const colour = mat(state === 'locked' ? 0xff8c49 : 0x82ffae, '', 1, 1, true)
          for (const sign of [-1, 1]) {
            box(frame, sign * 0.69, 1.2, 0.135, 0.055, 2.42, 0.045, brass)
            box(frame, sign * 0.79, 1.87, 0.16, 0.095, 0.42, 0.08, colour)
          }
          if (state === 'locked') {
            box(frame, 0.24, 1.35, 0.15, 0.43, 0.59, 0.08, dark)
            for (let i = 0; i < 3; i++)
              for (let j = 0; j < 3; j++)
                box(frame, 0.14 + i * 0.1, 1.21 + j * 0.105, 0.21, 0.067, 0.064, 0.046, brass)
            box(frame, 0.24, 1.54, 0.2, 0.29, 0.06, 0.03, colour)
          }
        }
        // The elevator has its own moving signs above the sliding gates.
        if (r.cross?.kind === 'elevator') continue
        const number = /^\d/.test(target)
        plaque(
          frame,
          0,
          number && state !== 'open' ? 1.6 : 2.57,
          0.16,
          gate?.staff
            ? 'Staff only'
            : gate?.gate
              ? 'Section ' +
                String(forwardGate ? gate.gate : room(g, target).section).padStart(3, '0')
              : number
                ? target
                : name(g, target),
          number ? 0.54 : 1.23,
        )
      }
      span(from, spanLength / 2)
      return q
    }
    if (!r.cross?.delta) {
      floor(
        scene,
        0,
        0,
        w,
        d,
        mat(
          0xffffff,
          lobby
            ? 'marble'
            : id === 's20'
              ? 'parquet'
              : service || id === 'baths' || r.type === 'winter'
                ? 'tile'
                : 'boards',
          w / 2,
          d / 2,
        ),
      )
      {
        box(scene, 0, H + 0.06, 0, w, 0.12, d, mat(0xd4c9ab, 'plaster'))
        if (
          !service &&
          !r.cross &&
          !L.height &&
          r.type !== 'winter' &&
          r.type !== 'service' &&
          !(r.section && /^(Archives|Records)/.test(r.name))
        )
          rug(scene, 0, 0, hall ? 1.65 : w * 0.58, d - 0.8)
        for (let z = hall ? -5 : 0; z <= (hall ? 5 : 0); z += 5) {
          tube(scene, 0, H - 0.11, z, 0.32, 0.11, dark)
          ball(scene, 0, H - 0.22, z, 0.24, 0.14, 0.24, shine)
          if (!service)
            for (const x of [-1, 1])
              if (z === 0) box(scene, x * (w * 0.5 - 0.23), H - 0.065, z, 0.13, 0.18, d, wood)
        }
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
      const side = r.section ? 1 : flip,
        windowZ = r.section ? -d / 2 + 1.39 : -2
      framed(walls[side === 1 ? 1 : 3], windowZ * side, 1.9, 0.095, 1.3, 1.45, 'window')
      if (r.lit) point(scene, side * (w / 2 - 0.55), 2, windowZ, 0x80b5e4, 4, 4)
    }
    const tools = {
      flat,
      ring: (q, ...args) => mesh(q, linkRing, ...args),
      movable,
      unlocked: g.unlocked,
      won: g.outcome === 'won',
      opening: g.walk?.opening,
      scene,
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
    }
    if (r.cross) passage(g, r, tools)
    else decorate(r, id, tools)
    function token(p, item, x, y, z) {
      if (item.includes('key')) {
        tube(p, x, y, z, 0.054, 0.024, brass)
        box(p, x + 0.105, y, z, 0.16, 0.024, 0.023, brass)
        box(p, x + 0.165, y, z + 0.026, 0.037, 0.028, 0.055, brass)
      } else if (item === 'glass prism') {
        box(p, x, y + 0.065, z, 0.115, 0.115, 0.115, mat(0x83dbed, '', 1, 1, true)).rotation.z =
          pi / 4
      } else if (item === 'lock oil') {
        tube(p, x, y + 0.076, z, 0.06, 0.15, 0x914322)
        tube(p, x, y + 0.18, z, 0.021, 0.068, brass)
      } else if (item === 'flashlight') {
        tube(p, x, y + 0.12, z, 0.055, 0.24, dark)
        tube(p, x, y + 0.25, z, 0.087, 0.07, brass)
      } else
        for (const side of [-1, 1]) {
          const long = item === 'cutter handles'
          box(
            p,
            x,
            y + 0.025,
            z + side * 0.05,
            long ? 0.4 : 0.21,
            0.05,
            0.055,
            long ? 0xac3321 : 0xadb2b4,
          ).rotation.y = side * 0.15
        }
    }
    function furniture(o) {
      const [x, z, yaw] = o.pos,
        p = group(scene, x, 0, z, yaw),
        label = o.label
      shadow(p, 0, 0, 1.93, 1.4)
      let top = 0.86
      if (o.role && label !== 'reception desk' && !o.done) {
        const top = label === 'trunk' ? 0.54 : 0.84
        if (o.action === 'Answer telephone') {
          box(p, 0, top + 0.12, 0, 0.53, 0.2, 0.37, 0x151616)
          tube(p, 0, top + 0.22, 0.05, 0.117, 0.018, brass)
          box(p, 0, top + 0.32, -0.07, 0.6, 0.093, 0.14, dark)
          for (const side of [-1, 1]) tube(p, side * 0.24, top + 0.27, -0.07, 0.108, 0.16, dark)
        } else if (o.note) {
          box(p, -0.08, top + 0.02, 0.03, 0.44, 0.02, 0.34, mat(0xffe3a8, '', 1, 1, true))
          for (let j = 0; j < 5; j++)
            box(p, -0.08, top + 0.034, 0.1 - j * 0.044, 0.31, 0.004, 0.012, dark)
          box(p, 0.04, top + 0.037, 0.14, 0.075, 0.008, 0.05, 0x8c2e19)
        } else if (o.action === 'Shut supply valve') {
          mesh(p, linkRing, 0, top + 0.38, 0, 0.27, 0.27, 0.1, 0xaf3726)
          tube(p, 0, top + 0.2, 0, 0.042, 0.4, brass)
        } else if (o.action === 'Restore power') {
          box(p, 0, top + 0.23, 0, 0.52, 0.46, 0.24, dark)
          box(p, 0, top + 0.25, 0.15, 0.12, 0.24, 0.09, brass)
        } else if (o.stash.length) token(p, o.stash[0], 0, top + 0.06, 0.12)
        ball(p, -0.38, top + 0.08, 0.13, 0.042, 0.042, 0.042, mat(0xffbb44, '', 1, 1, true))
      }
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
        const steel = r.section && (service || /^(Archives|Records)/.test(r.name))
        const tall = /wardrobe|locker|pantry/.test(label)
        top = tall ? 2.24 : 1.55
        box(p, 0, top / 2, -0.3, 1.44, top, 0.09, dark, true)
        for (const a of [-1, 1]) {
          box(p, a * 0.68, top / 2, 0, 0.095, top, 0.72, wood, true)
          const leaf = group(p, a * 0.68, 0, 0.371, o.open ? a * 1.39 : 0)
          box(leaf, -a * 0.334, top / 2, 0, 0.66, top, 0.066, steel ? 0x414944 : wood, true)
          box(leaf, -a * 0.334, top / 2, 0.04, 0.54, top - 0.22, 0.035, steel ? 0x687573 : oak)
          if (steel)
            for (let i = 0; i < 4; i++)
              box(leaf, -a * 0.334, top - 0.28 - i * 0.06, 0.063, 0.36, 0.024, 0.01, dark)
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
        const slide = group(p)
        const pull = g.walk?.pull
        if (
          active &&
          pull?.id === id &&
          pull.index === r.objects.indexOf(o) &&
          g.walk.clock - pull.time < 0.29
        ) {
          movable(slide, (t, base, origin, axis) =>
            slide.position
              .copy(origin)
              .addScaledVector(
                axis,
                (o.open ? -0.36 : 0.36) * Math.max(0, 1 - (t - pull.time) / 0.29),
              ),
          )
        }
        box(slide, 0, 0.578, open, size - 0.09, 0.21, 0.52, wood)
        box(slide, 0, 0.68, open, size - 0.16, 0.01, 0.43, dark)
        ball(slide, 0, 0.59, open + 0.29, 0.045, 0.036, 0.043, brass)
        if (label === 'bedside drawer') {
          lamp(p, 0.02, 0.84, -0.13)
          box(p, 0.19, 0.92, 0.15, 0.19, 0.15, 0.09, dark)
          box(
            p,
            0.19,
            0.93,
            0.2,
            0.14,
            0.06,
            0.012,
            mat(g.field?.alarm?.id === id ? 0xff4939 : 0x95704d, '', 1, 1, true),
          )
          if (r.incident === 0) point(p, -0.12, 1, 0.24, 0xff5b38, 1.3, 1.2)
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
    r.objects.forEach((o) => {
      if (
        o.label !== 'trolley' ||
        !Object.values(g.field?.blocked || {}).some((b) => b.from === id && b.kind === 'cart')
      )
        furniture(o)
    })
    if (id === 'basement') {
      const unit = group(walls[1], -3, 0, 0.1)
      box(unit, 0, 1.2, 0, 1.54, 1.96, 0.2, 0x38443e)
      plaque(unit, 0, 1.88, 0.12, 'Security', 1.28)
      box(unit, 0, 1.46, 0.13, 1.28, 0.39, 0.08, dark)
      ball(
        unit,
        0.44,
        1.46,
        0.2,
        0.08,
        0.08,
        0.06,
        mat(g.field.power ? 0x87e88e : 0xf46b3a, '', 1, 1, true),
      )
      box(unit, -0.32, 1.46, 0.24, 0.48, 0.09, 0.14, brass)
      box(unit, 0, 0.76, 0.13, 1.28, 0.82, 0.06, g.field.cabinet ? dark : 0x616960)
      if (!g.field.cabinet) plaque(unit, 0, 0.76, 0.19, 'Supplies', 1.04)
    }
    if (id === 'office') {
      const desk = walls[0]
      for (const x of [-0.61, 0.61]) {
        box(desk, x, 1.69, 1, 1.17, 0.86, 0.58, 0x252522)
        box(
          desk,
          x,
          1.73,
          1.3,
          1,
          0.66,
          0.05,
          g.field?.power && r.lit ? mat(0x769886, '', 1, 1, true) : 0x101613,
        )
        ball(desk, x + 0.45, 1.33, 1.3, 0.025, 0.025, 0.025, brass)
      }
      box(desk, 0, 0.67, 1, 1.47, 1.28, 0.75, 0x3f4540)
      box(desk, 0, 0.67, 1.39, 1.3, 1.09, 0.07, dark)
      const panel = group(desk, -0.65, 0.67, 1.44, g.field?.safe ? -1.32 : 0)
      box(panel, 0.65, 0, 0, 1.3, 1.09, 0.07, 0x586059)
      ball(panel, 0.72, 0, 0.08, 0.19, 0.19, 0.09, brass)
    }
    if (/^m\d$/.test(id)) {
      const machine = group(walls[1], -1.9, 0, 0.53)
      box(machine, 0, 1, 0, 1.2, 2, 0.8, 0x68281d)
      plaque(machine, 0, 1.65, 0.42, 'Soda', 0.8)
      box(machine, 0, 0.45, 0.43, 0.8, 0.27, 0.05, dark)
    }
    r.loose.forEach((item, i) => token(scene, item, i * 0.4 - 0.38, 0.054, 0))
    if (service || r.type === 'attic') {
      for (const a of [-1, 1]) {
        tube(scene, a * 1.4, H - 0.35, 0, 0.114, d, service ? 0x715139 : oak).rotation.x = pi / 2
        for (let j = -3; j <= 3; j += 2)
          tube(scene, a * 1.4, H - 0.35, j, 0.15, 0.13, dark).rotation.x = pi / 2
      }
    }
    // Large fixtures distinguish the service areas even at low resolution.
    if (
      frontFree &&
      !L.stair &&
      (id === 'kitchen' || id === 's04' || id === 's00' || id === 's15')
    ) {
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
    } else if (
      frontFree &&
      (['office', 'luggage', 'linen', 'workshop', 's51', 's54'].includes(id) || /^p\d[15]/.test(id))
    ) {
      for (let i = -1; i <= 1; i++) {
        const p = group(scene, i * 1.55, 0, -d / 2 + 0.42)
        for (const a of [-1, 1]) box(p, a * 0.77, 1.26, 0, 0.09, 2.52, 0.65, wood)
        for (let j = 0; j < 5; j++) {
          box(p, 0, 0.15 + 0.51 * j, 0, 1.54, 0.065, 0.65, wood)
          if (id === 'luggage') {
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
    } else if (r.type === 'attic' && !L.stair) {
      for (const z of [-3, -1, 1, 3])
        for (const a of [-1, 1]) {
          box(scene, a * 2.8, 1.71, z, 0.22, 4.6, 0.22, oak).rotation.z = a * 0.68
        }
      if (id === 's53' && frontFree) {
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
    } else if (!r.section && service && frontFree && !L.stair) {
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
    if (r.type === 'lounge') {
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
    const hiding = active && !title && g.hiding
    const pos = camera.position
    pos.set(
      0,
      lobby ? 1.59 : 1.55,
      hall
        ? title
          ? 6
          : 1.5
        : lobby
          ? 8.55
          : id === 's20'
            ? 8
            : id === 'dining'
              ? 6.45
              : r.type === 'suite'
                ? 4.6
                : L.height
                  ? d * 0.36
                  : L.stair
                    ? 0
                    : Math.min(2.7, d / 2 - 1.12),
    )
    // After leaving a bedroom, settle beside its actual door. Walking to the
    // centre of the hall first would force an extra U-turn on the way out.
    const entry = portals[g.previous]
    if (active && !title && entry) {
      const [side, offset] = entry
      if (hall && side % 2) pos.z = (side === 1 ? offset : -offset) - 0.85
      if (side === 0 && ['dining', 'kitchen'].includes(id)) pos.z = -d / 2 + 1.35
    }
    camera.lookAt(
      0,
      lobby ? 0.85 : L.stair ? 1.28 : 1,
      hall || pos.z < 0 ? pos.z - 5 : L.stair ? -5 : -1.7,
    )
    if (L.height) camera.lookAt(0, lobby ? 2.93 : id === 's20' ? 2.95 : 1.95, -d / 2)
    if (title && lobby) {
      pos.set(3.65, 1.72, 5.05)
      camera.lookAt(0, 3.65, -5)
    }
    if (id === 'baths') pos.x = 6.7
    if (id === 'baths') camera.lookAt(0, 1, -6)
    if (hall) {
      for (const z of [-5.8, -2.25, 2.25, 5.8]) {
        for (const side of [-1, 1]) {
          box(scene, side * (w / 2 - 0.16), 1.53, z, 0.22, H, 0.2, wood)
          box(scene, side * (w / 2 - 0.16), 1.08, z, 0.28, 0.075, 0.26, brass)
        }
        box(scene, 0, H - 0.14, z, w, 0.26, 0.21, wood)
      }
    }
    if (!title && v.turn && !v.door) {
      pos.y = 1.52
      camera.rotation.set(id === 'dining' ? 0.035 : -0.08, sides[v.turn], 0, 'YXZ')
    }
    if (id.startsWith('bridge')) {
      const side = entry?.[0] === 1 ? 1 : -1
      pos.set(side * (w / 2 - 1.85), 1.55, 1.45)
      camera.lookAt(0, 1.35, -0.5)
      camera.rotation.reorder('YXZ')
      camera.rotation.y += sides[v.turn]
    }
    if (v.spot && viewpoints[id]?.[v.spot]) {
      const [x, y, z, a, b, c] = viewpoints[id][v.spot]
      pos.set(x, y + 1.55, z)
      camera.lookAt(a, b, c)
      if (v.turn) {
        camera.rotation.reorder('YXZ')
        camera.rotation.y += sides[v.turn]
      }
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
      } else if (id === 's20') {
        pos.set(-6, 0.98, -7.7)
        camera.lookAt(0, 1.4, 1)
      } else if (id === 'lobby') {
        pos.set(1, 0.83, 7.45)
        camera.lookAt(0, 1.8, -4)
      } else if (id === 'dining') {
        pos.set(-5.3, 0.7, 4.55)
        camera.lookAt(0, 1, 0)
      } else if (id === 'baths') {
        pos.set(7.8, 1, 7.4)
        camera.lookAt(0, 1, 0)
      } else if (closet) {
        const [x, z, a] = closet.pos
        pos.set(x + Math.sin(a) * 0.55, 1.42, z)
        camera.lookAt(0, 1.27, z)
      } else {
        pos.set(0, 0.98, d / 2 - 0.97)
        camera.lookAt(0, 0.86, -2)
      }
    }
    if (preview && portals[preview]) {
      const [s, x] = portals[preview],
        yaw = sides[s],
        half = (s % 2 ? w : d) / 2
      pos.set(x, 1.55, -half + 0.17).applyAxisAngle(new T.Vector3(0, 1, 0), yaw)
      camera.rotation.set(-0.08, yaw, 0, 'YXZ')
    }
    if (
      (g.walk && active && !actor) ||
      (!g.walk && showKeeper) ||
      (!active && !title && g.view.peek === id && g.keeper.at === id && (g.light || r.lit))
    ) {
      if (!hiding) {
        pos.set(0, 1.56, lobby ? 4.9 : d / 2 - 1)
        camera.lookAt(0, 1.46, -1)
      }
      const dir = camera.getWorldDirection(new T.Vector3())
      dir.y = 0
      dir.normalize()
      const place = pos.clone().addScaledVector(dir, g.threat ? 1.36 : 2.6)
      const p = group(scene, place.x, 0, place.z, Math.atan2(-dir.x, -dir.z))
      if (!active && portals[g.at]) {
        const [s, x] = portals[g.at]
        p.position
          .set(x, 0, -(s % 2 ? w : d) / 2 + 2)
          .applyAxisAngle(new T.Vector3(0, 1, 0), sides[s])
        p.rotation.y = sides[s] + pi
      }
      if (g.walk) {
        scene.remove(p)
        actor = p
      }
      const coat = 0x232827,
        skin = 0x85664f
      shadow(p, 0, 0, 1.5, 1)
      for (const a of [-1, 1]) {
        const leg = group(p, a * 0.125, 0.91)
        const arm = group(p, a * 0.306, 1.44)
        tube(leg, 0, -0.44, 0, 0.092, 0.9, 0x151818)
        box(leg, 0, -0.82, 0.05, 0.2, 0.15, 0.34, 0x120e0b)
        tube(arm, 0, -0.28, 0.035, 0.091, 0.67, coat).rotation.z = a * 0.116
        ball(arm, a * 0.039, -0.67, 0.06, 0.063, 0.13, 0.066, skin)
        if (g.walk) limbs.push({ leg, arm, sign: a })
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
      if (!g.walk) point(p, 0.58, 1.42, 0.53, 0xe1ae7b, 0.62, 1.9)
    }

    if (active) {
      const position = worldPoint(r, ...camera.position.toArray())
      const e = new T.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
      return { id, position, yaw: e.y + sides[L.rotation], pitch: e.x }
    }
  }
  // The switchback towers sit outside the north wall. Each flight has
  // its own thin treads, leaving headroom for the flight one floor below.
  function structure() {
    const p = new T.Group()
    building.add(p)
    function slab(x, y, z, w, h, d, color) {
      if (!mats.has(color)) mats.set(color, new T.MeshLambertMaterial({ color }))
      const part = new T.Mesh(cube, mats.get(color))
      part.position.set(x, y, z)
      part.scale.set(w, h, d)
      p.add(part)
      return part
    }
    return { p, slab }
  }
  function tower(x, f) {
    const { p, slab } = structure()
    const rise = heightAt(f + 1) - heightAt(f)
    p.position.set(x, heightAt(f), -8)
    const run = stairRun(f),
      count = Math.round(run / 0.3)
    shaft(f, slab)
    const depth = run + 2.02
    const half = rise / 2
    for (const sign of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const h = ((sign === -1 ? i + 1 : 2 * count - i) * rise) / (2 * count)
        slab(sign * 0.92, h - 0.099, -0.15 - i * 0.3, 1.88, 0.198, 0.306, oak)
        slab(sign * 0.92, h + 0.006, -0.15 - i * 0.3, 1.23, 0.014, 0.301, 0x612421)
        slab(sign * 0.09, h + 0.45, -0.15 - i * 0.3, 0.035, 0.9, 0.035, brass)
      }
      slab(
        sign * 0.09,
        0.99 + (sign < 0 ? 0 : half) + half / 2,
        -run / 2,
        0.085,
        0.09,
        Math.hypot(half, run),
        brass,
      ).rotation.x = -sign * Math.atan2(half, run)
    }
    slab(0, half - 0.08, -run - 1, 3.83, 0.16, 2, oak)
    const bulb = new T.PointLight(0xffcb86, 9, 7, 1.7)
    bulb.position.set(0, half + 1.94, -run - 1)
    p.add(bulb)
    slab(0, half + 1.91, -depth + 0.18, 0.75, 0.17, 0.27, cream)
  }
  function lift() {
    const { p, slab } = structure()
    p.position.set(liftX, 0, -9.2)
    slab(0, -0.06, 0, 2.4, 0.12, 2.45, 0x493c35)
    slab(0, 2.47, 0, 2.4, 0.1, 2.45, oak)
    slab(0, 1.2, -1.18, 2.4, 2.5, 0.1, 0x493c35)
    for (const s of [-1, 1]) {
      slab(s * 1.15, 1.2, 0, 0.1, 2.4, 2.4, 0x635641)
      slab(s * 1.07, 0.94, 0, 0.05, 0.06, 2.4, brass)
    }
    for (let i = -5; i <= 5; i++) slab(i * 0.2, 1.22, -1.09, 0.03, 2.42, 0.05, brass)
    const bulb = new T.PointLight(0xffe1ad, 3, 3)
    bulb.position.set(0, 2, 0)
    p.add(bulb)
    const doors = [-1, 1].map((s) => slab(s * 0.55, 1.19, 1.09, 1.1, 2.38, 0.08, 0x424440))
    return (y, closed) => {
      p.position.y = y
      doors.forEach((o, i) => {
        o.scale.x = 1.1 * closed
        o.position.x = (i ? 1 : -1) * (1.1 - o.scale.x / 2)
      })
    }
  }

  // Combine repeated trim, treads, balusters and furniture per room. Limit
  // active lights independently of the number of connected doors.
  function batch() {
    const sources = []
    for (const root of [...building.children]) {
      const cell = pack(root)
      sources.push(...cell.sources)
      building.add(cell.group)
      for (const m of cell.group.children) if (m.isInstancedMesh) temporary.push(m)
    }
    return lightRig(sources)
  }
  // Different wood, plaster and brass colours share a draw call. Keep
  // textured surfaces and emissive details in their own material buckets.
  const plain = new T.MeshLambertMaterial()
  const tinted = (m) => m.isMeshLambertMaterial && !m.map
  function pack(root, parts = []) {
    const group = new T.Group(),
      sources = []
    root.updateMatrixWorld(true)
    root.removeFromParent()

    const buckets = new Map()
    root.traverse((o) => {
      if (o.isPointLight) {
        sources.push({
          p: o.getWorldPosition(new T.Vector3()),
          color: o.color,
          intensity: o.intensity,
          range: o.distance,
        })
      }
      if (!o.isMesh) return
      const key = (tinted(o.material) ? 'plain' : o.material.id) + ':' + o.geometry.id
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(o)
    })

    for (const nodes of buckets.values()) {
      const first = nodes[0]
      if (nodes.length === 1) {
        const m = new T.Mesh(first.geometry, first.material)
        m.matrix.copy(first.matrixWorld)
        m.matrixAutoUpdate = false
        group.add(m)
      } else {
        const tint = tinted(first.material)
        const instances = new T.InstancedMesh(
          first.geometry,
          tint ? plain : first.material,
          nodes.length,
        )
        nodes.forEach((node, i) => {
          instances.setMatrixAt(i, node.matrixWorld)
          if (tint) instances.setColorAt(i, node.material.color)
        })
        group.add(instances)
      }
    }
    for (const part of parts) group.add(part.node)
    return { group, sources, parts }
  }
  function lightRig(sources) {
    const slots = Array.from({ length: 5 }, () => {
      const l = new T.PointLight(0xffffff, 0, 10, 1.7)
      building.add(l)
      return l
    })
    return () => {
      for (const l of sources) l.score = l.intensity / (2 + l.p.distanceToSquared(lens.position))
      sources.sort((a, b) => b.score - a.score)
      slots.forEach((slot, i) => {
        const l = sources[i]
        if (!l) {
          slot.intensity = 0
          return
        }
        slot.position.copy(l.p)
        slot.color.copy(l.color)
        slot.intensity = l.intensity
        slot.distance = l.range
      })
    }
  }
  const ambientLevel = (r) => (r.lit ? (r.layout.height ? 0.76 : 0.49) : 0.03)
  const mist = (r) => (r.layout.height ? 0.03 : 0.038)

  function detach() {
    for (const part of dynamics) {
      const m = part.node
      m.updateWorldMatrix(true, true)
      m.matrixWorld.decompose(m.position, m.quaternion, m.scale)
      m.removeFromParent()
      part.base = new T.Euler().setFromQuaternion(m.quaternion, 'YXZ').y
      m.rotation.set(0, part.base, 0)
      part.origin = m.position.clone()
      part.axis = new T.Vector3(0, 0, 1).applyQuaternion(m.quaternion)
    }
  }
  // Keep static batches across room crossings. A changed drawer invalidates its
  // room only. Moving pieces are stored alongside their packed room.
  function stream(g, area, starts) {
    const { rooms, openings } = area,
      p = g.walk
    const cells = new Map(),
      sources = []
    const swing = p.swing
    if (swing) owners.set(door(g, swing.from, swing.id), swing.from)
    const plane = new T.Frustum(),
      projection = new T.Matrix4(),
      bounds = new T.Box3()
    const intersects = (e) => {
      const w = e.nz ? e.half : 0.21,
        d = e.nx ? e.half : 0.21
      bounds.min.set(e.x - w, e.y - 0.1, e.z - d)
      bounds.max.set(e.x + w, e.y + 2.55, e.z + d)
      return plane.intersectsBox(bounds)
    }
    function load(key, stamp, create) {
      if (cells.has(key)) return cells.get(key)
      let cell = cache.get(key)
      cache.delete(key)
      if (!cell || cell.stamp !== stamp) {
        if (cell) release(cell)
        dynamics = []
        create()
        detach()
        cell = pack(building.children.at(-1), dynamics)
        cell.stamp = stamp
      }
      cache.set(key, cell)
      cells.set(key, cell)
      cell.group.visible = false
      building.add(cell.group)
      sources.push(...cell.sources)
      return cell
    }
    function get(x) {
      if (cells.has(x)) return cells.get(x)
      const a = room(g, x),
        ride = !!p.lift && starts.has(x)
      const stamp = JSON.stringify([
        a.lit,
        a.incident,
        a.loose,
        a.links.map((to) => g.field.blocked[edge(x, to)]),
        a.objects.map((o) => [o.open, o.stash, o.done]),
        a.links.map((to) => {
          const d = door(g, x, to)
          if (d?.state === 'open' && !owners.has(d)) owners.set(d, x)
          return d
            ? [
                d.state,
                rooms.has(to),
                owners.get(d),
                swing?.from === to && swing.id === x && p.clock - swing.time < 0.38,
              ]
            : rooms.has(to)
        }),
        ride,
        a.layout.lift !== undefined && g.lift.floor,
        x === 'lobby' && [g.unlocked, g.outcome],
        x === 'office' && [g.field.power, g.field.safe],
        x === 'basement' && [g.field.power, g.field.cabinet],
        g.field.alarm?.id === x,
        p.pull?.id === x && p.pull.time,
        swing?.from === x && swing.time,
      ])
      return load(x, stamp, () => build(g, x, x === g.at, rooms, ride))
    }
    // Prime the immediate neighbourhood, even behind the camera. More distant
    // rooms are packed on first sight and retained for turns and backtracking.
    for (const x of starts) {
      get(x)
      for (const e of openings.get(x)) if (rooms.has(e.to)) get(e.to)
    }
    const lights = lightRig(sources)
    function update() {
      lens.updateMatrixWorld()
      plane.setFromProjectionMatrix(
        projection.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse),
      )
      const roots = new Set(starts)
      if (p.stair) {
        roots.add(p.stair.bottom)
        roots.add(p.stair.top)
      }
      const seen = sightlines(g, area, roots, lens.position, intersects)
      for (const cell of cells.values()) cell.group.visible = false
      const shafts = new Set()
      for (const x of seen) {
        const a = room(g, x),
          cell = get(x)
        cell.group.visible = true
        for (const m of cell.parts) m.update(p.clock, m.base, m.origin, m.axis)
        if (!a.layout.stair) continue
        if (!p.stair && !openings.get(x).some((e) => e.stair && intersects(e))) continue
        const sx = a.layout.stair
        if (shafts.has(sx)) continue
        shafts.add(sx)
        for (let f = 0; f < 6; f++) {
          load(sx + ':' + f, 'shaft', () => tower(sx, f)).group.visible = true
        }
      }
      // Looking down a shaft must never reveal the void behind a culled landing.
      for (const sx of shafts) {
        const floors = new Set()
        for (const id of seen) if (room(g, id).layout.stair === sx) floors.add(room(g, id).floor)
        for (let i = 0; i <= 6; i++)
          if (!floors.has(i))
            load('back:' + sx + ':' + i, 'cap', () =>
              structure().slab(sx, heightAt(i) + 1.2, -7.85, 3.6, 2.45, 0.08, dark),
            ).group.visible = true
      }
      for (const oldest of cache.keys()) {
        if (cache.size <= 40) break
        if (cells.has(oldest)) continue
        release(cache.get(oldest))
        cache.delete(oldest)
      }
      return seen
    }
    return { update, lights }
  }
  let last = null,
    request = 0

  const angle = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))
  function draw(g, title = false, animated = true, done = () => {}) {
    cancelAnimationFrame(request)
    const live = !!g.walk && !title
    if (liveGame?.rooms !== g.rooms || !live) flush()
    liveGame = live ? g : null
    revision = g.walk?.revision
    viewport(live)
    dynamics = []
    const id = title ? 'lobby' : g.at,
      r = room(g, id),
      v = title ? { turn: 0 } : g.view
    const prev = title || !animated ? null : last
    const moving = prev && prev.id !== id
    const riding = live ? !!g.walk.lift : moving && viaLift(g, prev.id, id)
    const preview = v.peek && !g.threat
    const black =
      !title &&
      (g.outcome === 'dead' || v.closed || (!room(g, preview || id).lit && !g.light && !g.threat))
    const mask = black
      ? 'black'
      : preview
        ? 'peek'
        : g.hiding === 'bed'
          ? 'bed'
          : g.hiding
            ? 'slit'
            : ''
    const starts = new Set([id])
    if (moving) starts.add(prev.id)
    if (preview) starts.add(preview)
    if (live && riding) starts.add(g.walk.lift.to)
    const area = neighborhood(g, starts, title ? 1 : 5)
    const visible = area.rooms
    const key = live
      ? ''
      : JSON.stringify([
          g.seed,
          title,
          id,
          v,
          g.hiding,
          g.unlocked,
          g.light,
          g.threat,
          g.outcome,
          g.lift.floor,
          g.field?.blocked,
          g.field?.power,
          g.field?.cabinet,
          g.field?.safe,
          g.field?.alarm?.id,
          [...visible].map((x) => {
            const a = room(g, x)
            return [
              x,
              a.lit,
              a.incident,
              a.loose,
              a.objects.map((o) => [o.open, o.open && o.stash]),
              a.links.map((j) => door(g, x, j)?.state),
              x === g.keeper.at,
            ]
          }),
        ])
    if (key === lastKey && !moving && animated) {
      done()
      return
    }
    lastKey = key
    building.clear()
    for (const obj of temporary) obj.dispose()
    temporary.length = 0
    if (mats.size > 540 || textures.size > 300) {
      flush()
      for (const m of mats.values()) m.dispose()
      for (const tex of [...clones, ...textures.values()]) tex.dispose()
      mats.clear()
      textures.clear()
      clones.length = 0
    }
    building.background = new T.Color(0x080908)
    building.fog = new T.FogExp2(
      0x0e1010,
      r.layout.height || g.rooms[prev?.id]?.layout.height ? 0.03 : 0.053,
    )
    let target, lights, display
    if (live) {
      display = stream(g, area, starts)
      lights = display.lights
    } else {
      target = build(g, id, true, visible, riding, title)
      const towers = new Set()
      for (const x of visible) {
        if (x !== id) build(g, x, false, visible, riding && x === prev.id)
        const a = room(g, x)
        if (a.layout.stair)
          for (const f of [a.floor - 1, a.floor, a.floor + 1]) {
            const tag = a.layout.stair + ':' + f
            if (f >= 0 && f < 6 && !towers.has(tag)) {
              tower(a.layout.stair, f)
              towers.add(tag)
            }
          }
      }
      lights = batch()
    }
    if (actor) building.add(actor)
    const ride = riding ? lift() : null
    const ambient = new T.HemisphereLight(
      0xd5d9ed,
      0x977763,
      r.lit ? (r.layout.height ? 0.76 : 0.49) : 0.03,
    )
    building.add(ambient)
    const spot = new T.SpotLight(0xfff2d6, g.light ? 22 : 0, 15, 0.48, 0.67, 1.5)
    building.add(spot, spot.target)
    if (live) {
      canvas.parentElement.dataset.mask = ''
      const p = g.walk
      let previous = ''
      liveFrame = (resize) => {
        // Time and sensing still run while the player stands still. Leave the
        // last frame on screen until something visible actually moves.
        const b = g.keeper.body
        actor.visible = !g.keeper.transit && (visible.has(g.keeper.at) || visible.has(g.keeper.to))
        const signature = [
          p.x,
          p.y,
          p.z,
          p.yaw,
          p.pitch,
          p.eye,
          Math.round(p.bob * 1000),
          g.light,
          actor.visible && b.x,
          actor.visible && b.y,
          actor.visible && b.z,
          actor.visible && b.yaw,
          actor.visible && b.path.length,
        ].join('/')
        const animating =
          p.car ||
          p.opening != null ||
          ride ||
          p.clock - (p.swing?.time ?? -1) < 0.44 ||
          p.clock - (p.pull?.time ?? -1) < 0.33
        if (!resize && !animating && previous === signature) return
        previous = animating ? '' : signature
        if (actor.visible) {
          actor.position.set(b.x, b.y, b.z)
          actor.rotation.y = b.yaw + pi
          const swing = ['evade', 'commit'].includes(g.keeper.mode) ? 0.65 : 0.39
          for (const { leg, arm, sign } of limbs) {
            leg.rotation.x = b.path.length ? swing * sign * Math.sin(b.stride) : 0
            arm.rotation.x = -leg.rotation.x * 0.72
          }
        }

        if (ride) {
          const t = p.lift.elapsed / p.lift.duration
          ride(p.y, Math.min(1, Math.max(0, Math.min(t - 0.21, 0.79 - t) * 14)))
        }
        const hide = g.hiding
        canvas.parentElement.dataset.mask = hide === 'bed' ? 'bed' : hide ? 'slit' : ''
        const h = hide === 'bed' ? 0.19 : hide ? 0.94 : p.eye + p.bob
        lens.position.set(p.cover?.x ?? p.x, p.y + h, p.cover?.z ?? p.z)
        lens.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
        const drawn = display.update()
        actor.visible = !g.keeper.transit && (drawn.has(g.keeper.at) || drawn.has(g.keeper.to))
        // Interpolate exposure across a doorway rather than changing it at the seam.
        let weight = 1,
          total = ambientLevel(r),
          fog = mist(r)
        for (const e of area.openings.get(id)) {
          if (e.stair) continue
          const a = room(g, e.to)
          const w = Math.max(0, 1 - Math.hypot(p.x - e.x, p.z - e.z) / 3)
          weight += w
          total += ambientLevel(a) * w
          fog += mist(a) * w
        }
        ambient.intensity = total / weight
        building.fog.density = fog / weight
        lights()
        spot.intensity = g.light ? 24 : 0
        spot.position.copy(lens.position)
        spot.target.position.copy(lens.position).add(lens.getWorldDirection(new T.Vector3()))
        renderer.render(building, lens)
      }
      return
    }
    const start = prev || target
    const path = track(travel(g, start.id, id, start.position, target.position))
    const pose = motion(g, start, target)
    const duration =
      !prev || black
        ? 0
        : riding
          ? 2450
          : moving
            ? Math.min(3300, 700 + path.length * 63)
            : Math.min(2500, 260 + path.length * 83 + angle(start.yaw, target.yaw) * 65)
    // Count displayed frames from the first browser callback. A shader compile,
    // keyboard resize or suspended tab must never consume the entire walk.
    let previousTime,
      elapsed = 0
    canvas.parentElement.dataset.mask = ''
    function frame(now) {
      if (previousTime !== undefined) elapsed += Math.min(65, Math.max(0, now - previousTime))
      previousTime = now
      const t = duration ? Math.min(1, elapsed / duration) : 1
      const { position, yaw, pitch, liftY, closed } = pose(t)
      lens.position.fromArray(position)
      if (ride) ride(liftY, closed)
      lens.rotation.set(pitch, yaw, 0, 'YXZ')
      lights()
      spot.position.copy(lens.position)
      spot.target.position.copy(lens.position).add(lens.getWorldDirection(new T.Vector3()))
      if (black) {
        renderer.setClearColor(0)
        renderer.clear()
      } else renderer.render(building, lens)
      if (t < 1) request = requestAnimationFrame(frame)
      else {
        last = title ? null : target
        canvas.parentElement.dataset.mask = mask
        done()
      }
    }
    if (duration) request = requestAnimationFrame(frame)
    else frame(0)
  }
  draw.live = (g) => {
    if (liveGame !== g || revision !== g.walk.revision) draw(g, false, false)
    liveFrame(viewport(true))
  }
  return draw
}
