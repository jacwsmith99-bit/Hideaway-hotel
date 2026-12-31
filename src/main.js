import { furnish } from './world.js'
import { start, command } from './game.js'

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
function refresh() {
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
    paint(title ? titleScene : game, title)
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
function render(entries) {
  refresh()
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
  render(game.log)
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
  command(game, c)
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
if (![1, 2].includes(game?.version) || !game.rooms?.[game.at] || !Array.isArray(game.log))
  game = null
if (game && !game.view) furnish(game)
resize()
menu()
import('./view.js')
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
