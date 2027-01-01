import { lockStatus } from './entrance.js?v=13'
import { firstPerson } from './firstperson.js?v=13'
import { checkIn, refurnish } from './sections.js?v=13'
import {
  location as place,
  goal,
  prepare,
  details,
  supplies,
  choices,
  knownPath,
  searched,
} from './guide.js?v=13'
import { migrate, items, name, room, door, edge } from './world.js?v=13'
import { start, command } from './game.js?v=13'

const $ = (id) => document.getElementById(id)
const log = $('log'),
  input = $('command')
const slot = 'hideaway:run:1'
const liveSlot = 'hideaway:vacancy:1'
const real = () => $('visual').value === 'walk'
const saved = () => (real() ? liveSave : game)
let liveSave = read(liveSlot)
if (!liveSave?.sections) liveSave = null
else refurnish(liveSave)
function record(g) {
  const key = 'hideaway:best:' + g.difficulty
  const old = read(key) || { depth: 0, score: 0 }
  const best = { depth: Math.max(old.depth, g.depth), score: Math.max(old.score, g.score) }
  write(key, best)
  return best
}
const playLive = firstPerson({
  again: fresh,
  record,
  save: (g) => {
    liveSave = g.outcome ? null : g
    write(liveSlot, liveSave)
  },
  exit: () => menu(),
  paint: (g) => paint.live(g),
})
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
    field: { ...g.field, blocked: { ...g.field.blocked } },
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
  $('visual').value = s.visual === 'text' ? 'text' : s.visual === 'commands' ? 'commands' : 'walk'
  $('motion').value = s.motion || 'smooth'
  $('size').value = s.size
  $('type').value = s.type
  $('seed').value = s.seed
  $('difficulty').value = s.difficulty ?? 1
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
    difficulty: $('difficulty').value,
  }
  applySettings(options)
  menu()
  write('hideaway:settings', options)
}
function menu() {
  input.blur()
  $('menu').hidden = false
  $('play').hidden = true
  $('edition').textContent = real() ? 'No Vacancy' : 'Classic'
  $('start').disabled = real() && !paint
  $('continue').disabled = !saved() || !!saved().outcome || $('start').disabled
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
  controls()
  log.scrollTop = log.scrollHeight
}
function resume() {
  $('menu').hidden = true
  if (real()) return playLive(liveSave)
  $('play').hidden = false
  input.value = ''
  log.replaceChildren()
  history = game.log.filter((row) => row.kind === 'command').map((row) => row.text)
  cursor = history.length
  render(game.log, true)
  if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true })
}
function fresh() {
  const seed = $('seed').value
  const n = seed === '' ? crypto.getRandomValues(new Uint32Array(1))[0] % 1000000000 : Number(seed)
  if (real()) {
    liveSave = checkIn(n, Number($('difficulty').value))
    write(liveSlot, liveSave)
    return resume()
  }
  game = start(n)
  write(slot, game)
  resume()
}
$('start').onclick = () => {
  if (saved() && !saved().outcome) {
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
  execute(c)
}
function execute(c) {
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
  if ($('play').hidden || $('sheet').open) return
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
if (game) prepare(migrate(game))
resize()
menu()
import('./view.js?v=13')
  .then(({ createView }) => {
    paint = createView($('scene'))
    if (!$('menu').hidden) menu()
    else refresh()
    if (!paint) throw Error('Renderer unavailable')
    log.scrollTop = log.scrollHeight
  })
  .catch((e) => {
    console.warn('Text-only mode', e)
    $('visual').value = 'text'
    $('visual').options[0].disabled = true
    $('warning').textContent = '3D unavailable. Text commands are available.'
    if (!$('menu').hidden) menu()
  })
$('scene').addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  frame.hidden = true
})
$('scene').addEventListener('webglcontextrestored', () => location.reload())

const sheet = $('sheet'),
  pages = $('pages')
function element(parent, tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}
function offer(parent, c, title = c[0].toUpperCase() + c.slice(1)) {
  const b = element(parent, 'button', title)
  b.onclick = () => {
    if (sheet.open) sheet.close()
    execute(c)
  }
  return b
}
function controls() {
  $('guide').hidden = !!game.outcome
  $('place').textContent = game.view.spot ? room(game).name + ' · ' + game.view.spot : place(game)
  $('book').textContent = 'Notebook · ' + game.bag.length + '/6'
  if (game.outcome) return
  const target = goal(game)
  const trail = $('trail')
  trail.textContent = game.threat
    ? 'He’s within reach. Run.'
    : game.hiding
      ? 'Hidden by the ' + game.hiding
      : '› ' + target.label + (target.id !== game.at ? ' · ' + name(game, target.id) : ' · here')
  trail.disabled = game.threat || !!game.hiding
  trail.onclick = () =>
    execute(target.id === game.at ? 'look' : 'route to ' + name(game, target.id))
  const quick = $('quick')
  quick.replaceChildren()
  for (const cmd of choices(game).slice(0, 2)) offer(quick, cmd)
}
function show(title) {
  input.blur()
  pages.replaceChildren()
  $('heading').textContent = title
  sheet.showModal()
  sheet.scrollTop = 0
}
$('dismiss').onclick = () => sheet.close()
const section = (text) => element(pages, 'h3', text)
const note = (text) => element(pages, 'p', text)
$('book').onclick = () => {
  show('Notebook')
  section('Front doors · ' + game.bag.length + ' of 6')
  const active = goal(game)
  if (!game.field.book) note('Night manager · Room 204. Check the bedside drawer.')
  else note('Return to the chained lobby doors between the twin stairs. Tap a lead to follow it.')
  for (const item of Object.keys(items)) {
    if (game.bag.includes(item)) note('✓ ' + item)
    else if (game.field.leads[item])
      offer(
        pages,
        'track ' + item,
        (active.label.startsWith(item) ? '› ' : '○ ') + item + ' — ' + details(game, item),
      )
    else note('○ ' + item)
  }
  note(lockStatus(game))
  section('In your pockets')
  note((game.field.key ? 'Master key' : 'No master key') + supplies(game))
  if (game.field.observations.length) {
    section('Observations')
    game.field.observations.slice().reverse().forEach(note)
  }
  if (game.notes.length) {
    section('Records')
    game.notes.slice().reverse().forEach(note)
  }
}
$('more').onclick = () => {
  show('Actions')
  if (!game.hiding) {
    section('Ways out')
    for (const id of room(game).links) {
      const blocked = game.field.blocked[edge(game.at, id)]
      const state = blocked ? 'blocked' : door(game, game.at, id)?.state
      offer(
        pages,
        (blocked ? 'clear ' : game.threat ? 'run to ' : 'go to ') + name(game, id),
        name(game, id) +
          (state ? ' · ' + state : '') +
          (game.seen[id] && searched(game, id) ? ' · searched' : ''),
      )
    }
  }
  section(place(game))
  for (const c of choices(game)) offer(pages, c)
  if (game.at === 'office' && !game.field.safe && !game.hiding && !game.threat) {
    const form = element(pages, 'form', '')
    const code = element(form, 'input', '')
    code.placeholder = 'Safe digits'
    code.inputMode = 'numeric'
    code.pattern = '[0-9]{4}'
    code.required = true
    code.maxLength = 4
    code.setAttribute('aria-label', 'Four-digit safe combination')
    element(form, 'button', 'Open safe')
    form.onsubmit = (e) => {
      e.preventDefault()
      sheet.close()
      execute('open safe ' + code.value)
    }
  }
  section('Field notes')
  for (const c of ['inventory', 'status', 'help', 'menu']) offer(pages, c)
  if (!game.threat && !game.hiding) {
    section('Walk a familiar route')
    note('You stop at a warning. Each step takes time.')
    for (const id of Object.keys(game.seen).filter((x) => x !== game.at && knownPath(game, x)))
      offer(
        pages,
        'walk to ' + name(game, id),
        name(game, id) + (searched(game, id) ? ' · searched' : ''),
      )
  }
}
