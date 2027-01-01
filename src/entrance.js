// Each restraint can be removed as soon as its pair is found. Keep the
// parts in the six-item inventory so the receipts and save stay consistent.
export const locks = [
  {
    bit: 1,
    title: 'Brass padlock',
    label: 'Oil and unlock the padlock',
    parts: ['brass key', 'lock oil'],
    volume: 2,
    message: 'The key turns in the oiled lock. The brass chain slips free.',
  },
  {
    bit: 2,
    title: 'Iron chain',
    label: 'Assemble cutters and cut chain',
    parts: ['cutter jaws', 'cutter handles'],
    volume: 8,
    message: 'The cutters bite. Iron hits the marble with a crash.',
  },
  {
    bit: 0,
    title: 'Glass seal',
    label: 'Shine through the prism',
    parts: ['glass prism', 'flashlight'],
    volume: 1,
  },
]
export const symbols = { moon: '☾', star: '★', diamond: '◆', sun: '☀︎' }
export const entryNote =
  '“The two chains come off separately. The last lock was made for someone standing in the street.”'

// Sample three distinct emblems, independent of the simulation's random stream.
export function projection(g) {
  const pool = Object.keys(symbols)
  let n = (g.seed >>> 0) % 24
  return [4, 3, 2].map((size) => {
    const [value] = pool.splice(n % size, 1)
    n = Math.floor(n / size)
    return value
  })
}
export function lockStatus(g) {
  return locks
    .map(
      ({ title, parts, bit }) =>
        title +
        ' — ' +
        (bit & g.unlocked
          ? 'released'
          : parts.map((i) => (g.bag.includes(i) ? '✓ ' : '') + i).join(' + ')),
    )
    .join('\n')
}
export function nextLock(g, bit) {
  const ready = (l) => l.parts.every((i) => g.bag.includes(i))
  const chain = locks.find(
    (l) => (!bit || l.bit === bit) && l.bit && !(l.bit & g.unlocked) && ready(l),
  )
  if (chain) return chain
  if (!bit && g.unlocked === 3 && locks.every(ready)) return locks[2]
}
export function clue(g) {
  return (
    'The flashlight shines through the prism. In the glass, left to right — ' +
    projection(g).join(' · ') +
    '. The seal reads “As seen from the street”.'
  )
}
export function release(g, lock) {
  if (g.at !== 'lobby' || !lock?.bit || nextLock(g, lock.bit) !== lock) return
  g.unlocked |= lock.bit
  return lock.message
}
export function trySeal(g, order) {
  if (g.at !== 'lobby' || nextLock(g) !== locks[2])
    return 'The seal needs both chains off and all six items.'
  if (order !== projection(g).reverse().join(' '))
    return 'The seal clicks shut. From the street, the left and right marks trade places.'
  g.outcome = 'won'
  return 'The two doors swing open. Cold rain strikes your face. You’re out.'
}
