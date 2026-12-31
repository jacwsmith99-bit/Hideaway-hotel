import { migrate } from './world.js?v=3'
import { start, command } from './game.js?v=3'

const $ = (id) => document.getElementById(id)
const log = $('log'),
  input = $('command')
const slot = 'hideaway:run:1'
let game,
  history = [],
  cursor = 0
const frame = $('frame'),
  titleScene = start(619)
let paint
// Chained commands may finish simulating before a single frame is presented.
// Copy only mutable visual state so each successful step can play in order.
const queue = []
let playing = false
function snapshot(g) {
  const rooms = {}
  for (const [id, r] of Object.entries(g.rooms))
    rooms[id] = {
      ...r,
      loose: [...r.loose],
      objects: r.objects.map((o) => ({ ...o, stash: [...o.stash] })),
    }
  const doors = Object.fromEntries(Object.entries(g.doors).map(([k, d]) => [k, { ...d }]))
  queue.push({
    ...g,
    rooms,
    doors,
    view: { ...g.view },
    keeper: { ...g.keeper },
    lift: { ...g.lift },
  })
}
function advance() {
  if (!queue.length) {
    playing = false
    return
  }
  playing = true
  const next = queue.shift()
  try {
    paint(next, false, true, advance)
  } catch (e) {
    console.warn(e)
    playing = false
    queue.length = 0
    refresh()
  }
}
function refresh() {
  playing = false
  queue.length = 0
  const title = $('play').hidden
  if (!paint || $('visual').value === 'text') {
    frame.hidden = true
    return
  }
  try {
    frame.hidden = false
    frame.className = title ? 'cover' : ''
    const parent = title ? $('menu') : $('play')
    if (frame.parentElement !== parent) parent.prepend(frame)
    paint(title ? titleScene : game, title, false)
  } catch (error) {
    console.warn('3D unavailable', error)
    frame.hidden = true
    paint = null
  }
}
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
function write(key, value) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value))
    else localStorage.removeItem(key)
    $('warning').textContent = ''
  } catch {
    $('warning').textContent = 'Storage unavailable. Keep this tab open to retain your run.'
  }
}
function applySettings(s) {
  $('visual').value = s.visual || '3d'
  $('motion').value = s.motion || 'smooth'
  $('size').value = s.size
  $('type').value = s.type
  $('seed').value = s.seed
  document.documentElement.style.setProperty('--size', s.size + 'px')
  document.documentElement.style.setProperty(
    '--reading',
    s.type === 'mono' ? 'var(--mono)' : 'var(--font)',
  )
}
applySettings(read('hideaway:settings') || { size: '17', type: 'serif', seed: '' })
$('settings').onclick = () => $('options').showModal()
$('options').onclose = () => {
  const options = {
    visual: $('visual').value,
    motion: $('motion').value,
    size: $('size').value,
    type: $('type').value,
    seed: $('seed').value,
  }
  applySettings(options)
  refresh()
  write('hideaway:settings', options)
}
function menu() {
  input.blur()
  $('menu').hidden = false
  $('play').hidden = true
  $('continue').disabled = !game || !!game.outcome
  refresh()
}
function render(entries, reset = false) {
  if (reset) refresh()
  for (const { kind, text } of entries) {
    const p = document.createElement('p')
    p.className = kind
    p.textContent = (kind === 'command' ? '› ' : '') + text
    log.append(p)
  }
  while (log.children.length > 300) log.firstChild.remove()
  $('prompt').hidden = !!game.outcome
  $('return').hidden = !game.outcome
  log.scrollTop = log.scrollHeight
}
function resume() {
  $('menu').hidden = true
  $('play').hidden = false
  input.value = ''
  log.replaceChildren()
  history = game.log.filter((row) => row.kind === 'command').map((row) => row.text)
  cursor = history.length
  render(game.log, true)
  input.focus({ preventScroll: true })
}
function fresh() {
  const seed = $('seed').value
  game = start(
    seed === '' ? crypto.getRandomValues(new Uint32Array(1))[0] % 1000000000 : Number(seed),
  )
  write(slot, game)
  resume()
}
$('start').onclick = () => {
  if (game && !game.outcome) {
    $('replace').returnValue = ''
    $('replace').showModal()
  } else fresh()
}
$('replace').onclose = () => {
  if ($('replace').returnValue === 'new') fresh()
}
$('continue').onclick = resume
$('return').onclick = menu
$('prompt').onsubmit = (event) => {
  event.preventDefault()
  const c = input.value.trim()
  input.value = ''
  if (!c) return
  if (/^(menu|quit|main menu)$/i.test(c)) return menu()
  const last = game.log.at(-1)
  history.push(c)
  cursor = history.length
  const motion = $('motion').value
  const animate =
    paint &&
    $('visual').value !== 'text' &&
    (motion === 'smooth' ||
      (motion === 'system' && !matchMedia('(prefers-reduced-motion: reduce)').matches))
  command(game, c, animate ? snapshot : null)
  if (!animate) refresh()
  else if (!playing) advance()
  write(slot, game.outcome ? null : game)
  render(game.log.slice(game.log.indexOf(last) + 1))
}
document.addEventListener('keydown', (e) => {
  if ($('play').hidden) return
  if (e.key === 'Escape') menu()
  if (e.target !== input || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault()
  cursor = Math.max(0, Math.min(history.length, cursor + (e.key === 'ArrowUp' ? -1 : 1)))
  input.value = history[cursor] || ''
})
// The iOS keyboard shrinks the visual viewport without resizing the page.
function resize() {
  const view = window.visualViewport
  if (!view || view.scale !== 1) return
  const bottom = log.scrollHeight - log.clientHeight - log.scrollTop < 16
  document.documentElement.style.setProperty('--height', view.height + 'px')
  document.documentElement.style.setProperty('--top', view.offsetTop + 'px')
  if (bottom) log.scrollTop = log.scrollHeight
}
window.visualViewport?.addEventListener('resize', resize)
window.visualViewport?.addEventListener('scroll', resize)
game = read(slot)
if (![1, 2, 3].includes(game?.version) || !game.rooms?.[game.at] || !Array.isArray(game.log))
  game = null
if (game) migrate(game)
resize()
menu()
import('./view.js?v=4')
  .then(({ createView }) => {
    paint = createView($('scene'))
    refresh()
    log.scrollTop = log.scrollHeight
  })
  .catch((e) => console.warn('Text-only mode', e))
$('scene').addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  frame.hidden = true
})
$('scene').addEventListener('webglcontextrestored', () => location.reload())
