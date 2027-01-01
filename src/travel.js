import { liftX, normal, threshold, worldPoint, stairRun } from './plan.js?v=7'

const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)
const eye = 1.55
const level = (r, x, z) => [x, r.layout.y + eye, z]
export function approach(r, id, back = 1.22) {
  const [nx, nz] = normal(r, id),
    [x, , z] = threshold(r, id)
  return level(r, x - nx * back, z - nz * back)
}

// A visibility graph around solid furniture. Rectangles include shoulder clearance.
export function obstacles(r) {
  const L = r.layout
  const result = []
  const rect = (x, z, a, b) => {
    const [X, , Z] = worldPoint(r, x, 0, z)
    if (L.rotation % 2) [a, b] = [b, a]
    result.push([X - a, Z - b, X + a, Z + b])
  }
  if (r.type === 'lobby') {
    rect(0, 6.25, 3, 0.9)
    for (const s of [-1, 1]) {
      rect(s * 5.6, 1.65, 0.96, 2.32)
      rect(s * 5.55, -2, 0.8, 0.8)
    }
    rect(0, -4.9, 2.8, 4.95)
    for (const s of [-1, 1]) for (const z of [-6, 0, 6]) rect(s * 7.7, z, 0.72, 0.72)
  } else if (r.type === 'ballroom') {
    rect(0, -9.6, 7.1, 1.8)
    rect(0, -7.4, 2.25, 0.9)
    for (const s of [-1, 1]) rect(s * 13.65, -2, 0.95, 1.7)
    for (const x of [-11, 11]) for (const z of [-6, 0, 6]) rect(x, z, 0.75, 0.75)
  } else if (r.type === 'library') {
    rect(0, -3, 2.2, 1)
  } else if (r.type === 'bar') {
    rect(0, -4.4, 6.2, 1.32)
  } else if (r.type === 'baths') {
    rect(0, 0, 5.6, 6.6)
  } else if (r.type === 'dining') {
    for (const x of [-7.8, -2.85, 2.85, 7.8]) for (const z of [-4.6, 0, 4.6]) rect(x, z, 1.67, 1.7)
  } else if (r.type === 'music') {
    rect(0, -4, 1.7, 1.25)
  } else if (r.type === 'winter') {
    for (const x of [-1, 1])
      for (const z of [-1, 0, 1]) rect(x * L.width * 0.26, z * L.length * 0.26, 0.75, 0.75)
  } else if (r.type === 'club' || r.type === 'salon' || r.type === 'cards') {
    for (const x of [-1, 1]) rect(x * L.width * 0.26, 0, 1.45, 1.92)
  } else if (r.type === 'lounge') {
    for (const s of [-1, 1]) rect(s * 1.6, -1.8, 1.45, 1.57)
  } else if (r.type === 'garage') rect(0, -1.85, 1.82, 2.7)
  else if (['double', 'suite', 'twin'].includes(r.type))
    rect(0, -L.length / 2 + 1.5, r.type === 'twin' ? 1.84 : 1.24, 1.51)
  else if (['Pond', 'Fountain', 'Pool terrace'].includes(r.name)) rect(0, -1.45, 1.86, 1.86)
  if (r.type === 'suite') rect(0, 1.1, 1.8, 0.85)
  for (const o of r.objects) {
    if (o.label === 'reception desk') continue
    const [x, z] = o.pos
    rect(x, z, 0.62, 0.92)
  }
  return result
}
export function clear(a, b, bounds) {
  return bounds.every((rect) => {
    let lo = 0,
      hi = 1
    for (const [k, i] of [
      [0, 0],
      [2, 1],
    ]) {
      const d = b[k] - a[k]
      if (!d) {
        if (a[k] <= rect[i] || a[k] >= rect[i + 2]) return true
        continue
      }
      const u = (rect[i] - a[k]) / d,
        v = (rect[i + 2] - a[k]) / d
      lo = Math.max(lo, Math.min(u, v))
      hi = Math.min(hi, Math.max(u, v))
    }
    return hi - lo < 1e-6
  })
}
function local(r, a, b) {
  const L = r.layout
  const bounds = obstacles(r).filter((box) => clear(a, a, [box]) && clear(b, b, [box]))
  if (clear(a, b, bounds)) return [b]
  const points = [a, b]
  for (const [x, z, X, Z] of bounds)
    for (const i of [x, X])
      for (const j of [z, Z]) {
        if (Math.abs(i - L.x) < L.W / 2 - 0.2 && Math.abs(j - L.z) < L.D / 2 - 0.2)
          points.push(level(r, i, j))
      }
  const queue = [{ index: 0, cost: 0, path: [] }],
    seen = new Set()
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost)
    const { index, cost, path } = queue.shift()
    if (index === 1) return path
    if (seen.has(index)) continue
    seen.add(index)
    points.forEach((pt, j) => {
      if (!seen.has(j) && clear(points[index], pt, bounds))
        queue.push({ index: j, cost: cost + dist(points[index], pt), path: [...path, pt] })
    })
  }
  return [b]
}

// The basement and East stairs share both a stairwell and a lift.
export function viaLift(g, from, to) {
  return (
    from !== to &&
    (g.view.lift || !g.rooms[from].links.includes(to)) &&
    g.lift.stops.includes(from) &&
    g.lift.stops.includes(to)
  )
}
// Floor-level approaches and elevated camera stops use the same route in
// reverse. Never interpolate through the risers when turning on a landing.
export function travel(g, from, to, start, end) {
  function descent(r, p) {
    const y = r.layout.y
    if (p[1] < y + 2) return [p]
    const path =
      r.type === 'lobby'
        ? [
            [0, 4.6, -7.7],
            [0, 0, -0.5],
            [0, 0, 0.45],
          ]
        : r.type === 'ballroom'
          ? [
              [2.6, 0.85, -8.48],
              [0, 0.85, -8.2],
              [0, 0, -6.6],
            ]
          : null
    return path ? [p, ...path.map(([x, h, z]) => worldPoint(r, x, h + eye, z))] : [p]
  }
  const exit = descent(g.rooms[from], start),
    entry = descent(g.rooms[to], end)
  if (from === to && exit.length > 1 && entry.length > 1) return [start, end]
  return [
    ...exit.slice(0, -1),
    ...walk(g, from, to, exit.at(-1), entry.at(-1)),
    ...entry.reverse().slice(1),
  ]
}
function walk(g, from, to, start, end) {
  const a = g.rooms[from],
    b = g.rooms[to]
  if (from === to) return [start, ...local(a, start, end)]
  const lift = viaLift(g, from, to)
  const before = lift ? level(a, liftX, -6.65) : approach(a, to)
  const after = lift ? level(b, liftX, -6.65) : approach(b, from)
  const points = [start, ...local(a, start, before)]
  if (lift) {
    points.push(level(a, liftX, -9.2), level(b, liftX, -9.2))
  } else {
    const [x, , z] = threshold(a, to)
    points.push(level(a, x, z))
    if (a.floor !== b.floor) {
      const [u, , v] = threshold(b, from),
        y = eye + (a.layout.y + b.layout.y) / 2,
        run = stairRun(Math.min(a.floor, b.floor))
      points.push(
        [x, y, -8 - run],
        [x, y, -8.95 - run],
        [u, y, -8.95 - run],
        [u, y, -8 - run],
        level(b, u, v),
      )
    }
  }
  return [...points, after, ...local(b, after, end)]
}

// Distance parameterization makes short doorway segments take less time
// than a long hall. Ease the whole journey once instead of pausing at nodes.
export function track(points) {
  const lengths = [0]
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths.at(-1) + dist(points[i - 1], points[i]))
  const length = lengths.at(-1)
  function at(s) {
    if (s <= 0) return points[0]
    if (s >= length) return points.at(-1)
    let i = 1
    while (lengths[i] < s) i++
    return mix(points[i - 1], points[i], (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1]))
  }
  return { length, at }
}

// Precompute a continuous unwrapped heading. A bend across +/- pi must not
// reverse the turn. Sample by time so a slow GPU cannot change the route.
const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
export function motion(g, start, end) {
  const moving = start.id !== end.id || dist(start.position, end.position) > 4
  const points = travel(g, start.id, end.id, start.position, end.position)
  const path = track(points)
  const lift = viaLift(g, start.id, end.id)
  const a = g.rooms[start.id].layout.y,
    b = g.rooms[end.id].layout.y
  const cabin = lift ? points.findIndex((p) => p[2] === -9.2) : -1
  const boarding = lift ? track(points.slice(0, cabin + 1)) : null
  const landing = lift ? track(points.slice(cabin + 1)) : null
  function sample(t) {
    if (!lift) return path.at(path.length * smooth(t))
    if (t < 0.34) return boarding.at(boarding.length * smooth(t / 0.34))
    if (t > 0.66) return landing.at(landing.length * smooth((t - 0.66) / 0.34))
    return [liftX, a + eye + (b - a) * smooth((t - 0.34) / 0.32), -9.2]
  }
  const steps = 120,
    orient = []
  let yaw = start.yaw
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const back = sample(Math.max(0, t - 0.04)),
      front = sample(Math.min(1, t + 0.05))
    const dx = front[0] - back[0],
      dz = front[2] - back[2]
    let next = Math.atan2(-dx, -dz)
    if (lift && t >= 0.31 && t <= 0.69) next = Math.PI * smooth((t - 0.36) / 0.27)
    yaw = near(yaw, next)
    const pitch = lift ? -0.05 : Math.atan2(front[1] - back[1], Math.hypot(dx, dz)) * 0.66 - 0.06
    orient.push([yaw, pitch])
  }
  // Ease turns across short segments such as the two corners of a landing.
  const filtered = orient.map((_, i) => {
    let y = 0,
      p = 0
    for (let j = -10; j <= 10; j++) {
      const [heading, pitch] = orient[Math.max(0, Math.min(steps, i + j))]
      const weight = (11 - Math.abs(j)) / 121
      y += heading * weight
      p += pitch * weight
    }
    return [y, p]
  })
  const finalYaw = near(moving ? yaw : start.yaw, end.yaw)
  return (t) => {
    const position = sample(t)
    let look
    if (!moving) look = mix([start.yaw, start.pitch], [finalYaw, end.pitch], smooth(t))
    else {
      const index = t * steps,
        i = Math.min(steps - 1, Math.floor(index))
      look = mix(filtered[i], filtered[i + 1], index - i)
      look = mix([start.yaw, start.pitch], look, smooth(t / 0.21))
      look = mix(look, [finalYaw, end.pitch], smooth((t - 0.77) / 0.23))
      if (!lift) position[1] += 0.02 * Math.sin(path.length * smooth(t) * 4) * Math.sin(Math.PI * t)
    }
    return {
      position,
      yaw: look[0],
      pitch: look[1],
      liftY: a + (b - a) * smooth((t - 0.34) / 0.32),
      closed: smooth((t - 0.32) / 0.05) * smooth((0.68 - t) / 0.05),
    }
  }
}
