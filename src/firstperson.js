import { lockStatus, symbols, projection } from './entrance.js?v=10'
import {
  actions,
  pressSeal,
  perform,
  advance,
  callLift,
  direction,
  distract,
  focus,
  tell,
  use,
  waypoint,
} from './walk.js?v=10'
import { cameras, details, goal } from './guide.js?v=10'
import { items, name, room, route } from './world.js?v=10'

const $ = (id) => document.getElementById(id)
const limit = (n, low, high) => Math.max(low, Math.min(high, n))
const label = (id, text) => {
  const el = $(id)
  if (el.textContent !== text) el.textContent = text
}

// Filtered noise transients for footsteps, handles and distant floorboards.
function effects() {
  let ctx, buffer
  function enable() {
    if (!window.AudioContext) return
    if (!ctx) {
      ctx = new AudioContext()
      buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  }
  function play(kind, pan = 0) {
    if (!ctx || ctx.state !== 'running') return
    const [hz, vol, seconds] = {
      step: [235, 0.28, 0.15],
      quiet: [170, 0.09, 0.14],
      run: [280, 0.4, 0.19],
      door: [520, 0.24, 0.32],
      chain: [2450, 0.55, 0.59],
      drawer: [970, 0.13, 0.22],
      key: [4300, 0.075, 0.14],
      hit: [130, 0.9, 0.48],
      creak: [480, 0.09, 0.46],
    }[kind]
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = buffer
    filter.type = 'lowpass'
    filter.frequency.value = hz
    filter.Q.value = kind === 'creak' ? 12 : 2
    const t = ctx.currentTime
    filter.frequency.exponentialRampToValueAtTime(hz * 0.48, t + seconds)
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.linearRampToValueAtTime(vol, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    src.connect(filter).connect(gain)
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = pan
      gain.connect(p).connect(ctx.destination)
    } else gain.connect(ctx.destination)
    src.start(t, Math.random() * 0.48, seconds)
  }
  return { play, enable }
}

export function firstPerson({ save, exit, paint }) {
  const stage = $('walk'),
    panel = $('pausePanel'),
    book = $('content'),
    stick = $('stick'),
    keys = new Set()
  const coarse =
    matchMedia('(any-pointer:coarse)').matches || matchMedia('(pointer:coarse)').matches
  const fx = effects()
  let g,
    raf,
    last,
    saveAt,
    stickId,
    lookId,
    runId,
    lookX,
    lookY,
    joyX = 0,
    joyY = 0,
    marker,
    marked = -1,
    previousStep = 0
  const active = () => g && !g.outcome && !panel.open
  function reset() {
    keys.clear()
    stickId = lookId = runId = null
    joyX = joyY = 0
    stick.firstElementChild.style.transform = ''
  }
  function lock() {
    if (!coarse && !document.pointerLockElement) stage.requestPointerLock?.()?.catch(() => {})
  }
  function close() {
    reset()
    panel.close()
    last = performance.now()
    if (active()) lock()
  }
  function open(title) {
    reset()
    document.exitPointerLock?.()
    label('pauseTitle', title)
    $('back').hidden = !!g.outcome
    book.replaceChildren()
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
    save(g)
  }
  function add(tag, text, fn) {
    const el = document.createElement(tag)
    el.textContent = text
    if (fn) el.onclick = fn
    book.append(el)
    return el
  }
  const note = (text) => add('p', text)
  const button = (text, fn) => add('button', text, fn)
  function quit() {
    cancelAnimationFrame(raf)
    save(g)
    g = null
    reset()
    panel.close()
    stage.hidden = true
    exit()
  }
  function help() {
    open('Paused')
    note(
      'Find all six items and return to the chained front doors between the lobby stairs. The gold arrow points toward the next stop.',
    )
    note(
      coarse
        ? 'Move with the left stick. Drag the view to look. Tap the hand to interact. Hold sprint to run. Tap crouch to move quietly.'
        : 'WASD to move. Click to capture the mouse, or drag to look. E to interact, Shift to run, C to crouch, F for flashlight, N for notebook. Esc pauses.',
    )
    note(
      'Open furniture, then interact again to take items. Hide at a bed or inside an empty open wardrobe. You can survive two wounds.',
    )
    note(
      coarse
        ? 'Tap Actions beneath the notebook for room controls and tools near exits.'
        : 'Press R for room controls and tools near exits.',
    )
    button('Open notebook', journal)
    button('Direction hints · ' + (g.walk.heading ? 'On' : 'Off'), () => {
      g.walk.heading = !g.walk.heading
      help()
    })
    button('Sound · ' + (g.walk.muted ? 'Off' : 'On'), () => {
      g.walk.muted = !g.walk.muted
      help()
    })
    button('Save and return to menu', quit)
  }
  function light() {
    if (!g.bag.includes('flashlight')) return tell(g, 'Find the flashlight first.')
    if (g.field.charge > 0) g.light = !g.light
    tell(g, g.field.charge ? 'Flashlight ' + (g.light ? 'on' : 'off') : 'The battery is dead.')
  }
  function journal() {
    open('Notebook')
    const dest = goal(g),
      f = g.field
    const near = focus(g)
    const trick =
      near?.o?.label === 'bedside drawer' && !f.alarm
        ? 'Set bedside alarm · 25s'
        : near?.o?.label === 'reception desk'
          ? 'Ring the desk bell'
          : near?.kind === 'door' && near.d.state === 'open' && f.kit.includes('glass bottle')
            ? 'Throw bottle into ' + name(g, near.to)
            : null
    if (trick)
      button(trick, () => {
        distract(g)
        close()
      })
    add('h3', 'Front doors  ·  ' + g.bag.length + ' of 6')
    note(lockStatus(g))
    let id = g.at
    const path = []
    while (id !== dest.id && path.length < 30) {
      id = route(g, id, dest.id).first
      path.push(name(g, id))
    }
    note(dest.label + ' — ' + (path.join(' → ') || 'here'))
    if (!f.book) note('The manager kept the shift book in the bedside drawer of Room 204.')
    for (const item of Object.keys(items)) {
      if (g.bag.includes(item)) note('✓ ' + item)
      else if (f.leads[item])
        button(
          (dest.label.startsWith(item) ? '◆ ' : '◇ ') + item + ' — ' + details(g, item),
          () => {
            f.track = item
            g.walk.heading = true
            marked = -1
            close()
          },
        )
      else note('○ ' + item)
    }
    add('h3', 'Pockets  ·  ' + g.injury + ' / 3 wounds')
    if (f.key) note('Master key')
    if (g.bag.includes('flashlight'))
      button('Flashlight · ' + (g.light ? 'on' : 'off') + ' · ' + f.charge + 's', () => {
        light()
        close()
      })
    for (const item of new Set(f.kit)) {
      const heal = item === 'bandage' || item === 'painkillers'
      if ((heal && g.injury) || item === 'batteries')
        button('Use ' + item, () => {
          f.kit.splice(f.kit.indexOf(item), 1)
          if (heal) g.injury--
          else f.charge += 180
          close()
        })
      else note(item)
    }
    if (f.kit.includes('glass bottle'))
      note('Face an open door and check this notebook to throw a bottle.')
    if (g.notes.length) add('h3', 'Records')
    for (const text of [...g.notes].reverse()) note(text)
  }
  // One still per channel change using the existing renderer. The game stays
  // paused, and the feed has its own camera pose and no player flashlight.
  function monitors(status) {
    open('Security cameras')
    if (g.field.power && room(g).lit) {
      const channel = add('select', '')
      channel.setAttribute('aria-label', 'Stairwell camera')
      for (const id of cameras) channel.add(new Option(name(g, id), id))
      const still = add('canvas', '')
      const source = $('scene')
      channel.onchange = () => {
        const at = channel.value,
          r = room(g, at),
          L = r.layout
        still.hidden = !r.lit
        if (!r.lit) return
        const walk = {
          ...g.walk,
          x: L.x,
          y: L.y,
          z: L.z + L.D / 2 - 0.7,
          eye: 2.23,
          bob: 0,
          pitch: -0.17,
          yaw: 0,
          swing: null,
          pull: null,
        }
        try {
          paint({ ...g, at, walk, light: false })
          still.width = source.width
          still.height = source.height
          still.getContext('2d').drawImage(source, 0, 0)
        } finally {
          paint(g)
        }
      }
      channel.onchange()
    }
    note(status)
    button('Office controls', () => controls())
  }
  function safe() {
    open('Office safe')
    note('Four digits · Use the new extension.')
    const form = add('form', ''),
      input = document.createElement('input')
    input.inputMode = 'numeric'
    input.placeholder = '0000'
    input.autocomplete = 'off'
    input.maxLength = 4
    input.required = true
    input.pattern = '[0-9]{4}'
    input.setAttribute('aria-label', 'Safe combination')
    const submit = document.createElement('button')
    submit.textContent = 'Unlock'
    form.append(input, submit)
    const result = note('')
    result.setAttribute('role', 'status')
    form.onsubmit = (e) => {
      e.preventDefault()
      const msg = perform(g, 'open safe ' + input.value)
      if (g.field.safe) controls(msg)
      else {
        result.textContent = msg
        input.select()
        save(g)
      }
    }
    button('Office controls', () => controls())
  }
  function controls(message) {
    const options = actions(g)
    if (!options.length && !message) return
    open(room(g).name)
    if (message) note(message)
    for (const { cmd, label, to } of options) {
      button(label, () => {
        if (cmd === 'inspect safe' && (room(g).lit || g.light)) return safe()
        const result = perform(g, cmd, to)
        if (cmd === 'check monitors') monitors(result)
        else controls(result)
      })
    }
  }
  function seal() {
    open('The glass seal')
    const row = add(
      'div',
      projection(g)
        .map((x) => symbols[x])
        .join('  '),
    )
    row.className = 'projection'
    row.setAttribute('aria-label', projection(g).join(', '))
    note('The prism lights the glass. The lock reads “As seen from the street”.')
    const keys = add('div', ''),
      result = add('p', 'Press three emblems in order.')
    result.setAttribute('role', 'status')
    keys.className = 'emblems'
    let chosen = []
    for (const [name, glyph] of Object.entries(symbols)) {
      const key = document.createElement('button')
      key.textContent = glyph
      key.setAttribute('aria-label', name)
      keys.append(key)
      key.onclick = () => {
        if (!g.walk.muted) fx.play('key')
        chosen.push(name)
        if (chosen.length < 3) {
          result.textContent = chosen.join(' · ') + ' · …'
          return
        }
        result.textContent = pressSeal(g, chosen.join(' '))
        chosen = []
        if (g.outcome) {
          if (!g.walk.muted) fx.play('door')
          save(g)
          close()
        }
      }
    }
  }
  function act() {
    if (!active()) return
    fx.enable()
    const action = use(g)
    if (action === 'inspect') {
      open('The front doors')
      note(
        g.unlocked === 3
          ? 'Both chains are off. A triangular socket catches the light.'
          : 'Each chain needs a matching pair of items. Once released, it stays off.',
      )
      note(lockStatus(g))
      button('Open notebook', journal)
    }
    if (action === 'seal') seal()
    if (action === 'security') controls()
    if (action === 'lift') {
      open('Service lift')
      for (const to of g.lift.stops)
        if (to !== g.at)
          button(room(g, to).floor + ' · ' + name(g, to), () => {
            callLift(g, to)
            close()
          })
    }
    save(g)
  }
  function look(dx, dy) {
    if (!active() || g.walk.lift) return
    const p = g.walk,
      sensitivity = coarse ? 0.006 : 0.003
    p.yaw = (p.yaw - dx * sensitivity) % (Math.PI * 2)
    p.pitch = limit(p.pitch - dy * sensitivity, -1.31, 1.29)
  }
  function joystick(e) {
    const b = stick.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2
    const n = Math.max(39, Math.hypot(x, y))
    joyX = x / n
    joyY = -y / n
    stick.firstElementChild.style.transform = 'translate(' + joyX * 36 + 'px,' + -joyY * 36 + 'px)'
  }
  function crouch() {
    if (active()) g.walk.crouch = !g.walk.crouch
  }
  $('roomActions').onclick = () => {
    if (active()) controls()
  }
  $('pause').onclick = help
  $('journal').onclick = journal
  $('back').onclick = close
  $('duck').onclick = crouch
  $('use').onclick = act
  panel.oncancel = (e) => {
    e.preventDefault()
    if (!g.outcome) close()
  }
  stage.oncontextmenu = (e) => e.preventDefault()
  stage.onpointerdown = (e) => {
    if (!active()) return
    fx.enable()
    if (e.target.closest('#dash')) {
      runId = e.pointerId
    } else if (e.target.closest('button')) return
    else if (e.target.closest('#stick')) {
      stickId = e.pointerId
      joystick(e)
    } else if (e.pointerType === 'mouse' && document.pointerLockElement === stage) {
      if (e.button === 0) act()
      return
    } else {
      lookId = e.pointerId
      lookX = e.clientX
      lookY = e.clientY
      if (e.pointerType === 'mouse') lock()
    }
    if (!document.pointerLockElement && e.buttons) stage.setPointerCapture(e.pointerId)
  }
  stage.onpointermove = (e) => {
    if (!active()) return
    if (document.pointerLockElement === stage && e.pointerType === 'mouse')
      look(e.movementX, e.movementY)
    else if (e.pointerId === stickId) joystick(e)
    else if (e.pointerId === lookId) {
      look(e.clientX - lookX, e.clientY - lookY)
      lookX = e.clientX
      lookY = e.clientY
    }
  }
  stage.onpointerup =
    stage.onlostpointercapture =
    stage.onpointercancel =
      (e) => {
        if (e.pointerId === runId) runId = null
        if (e.pointerId === lookId) lookId = null
        if (e.pointerId === stickId) {
          stickId = null
          joyX = joyY = 0
          stick.firstElementChild.style.transform = ''
        }
      }
  document.addEventListener('pointerlockchange', () => {
    if (active() && !document.pointerLockElement) help()
  })
  document.addEventListener('keydown', (e) => {
    if (!active() || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') e.preventDefault()
    if (e.repeat) return
    keys.add(e.code)
    switch (e.code) {
      case 'KeyC':
        crouch()
        break
      case 'KeyE':
        act()
        break
      case 'KeyF':
        light()
        break
      case 'KeyR':
        controls()
        break
      case 'KeyN':
      case 'Tab':
        e.preventDefault()
        journal()
        break
      case 'Escape':
      case 'KeyP':
        help()
        break
    }
  })
  document.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    if (active()) help()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active()) help()
  })
  window.addEventListener('pagehide', () => {
    if (g) save(g)
  })
  const key = (code) => Number(keys.has(code))
  function hud() {
    const p = g.walk,
      t = focus(g)
    if (marked !== p.revision || p.stair) {
      marker = waypoint(g)
      marked = p.stair ? -1 : p.revision
      label('area', p.stair ? 'Stairwell' : room(g).name)
      label(
        'level',
        p.stair ? 'Grand Estate' : room(g).floor === 0 ? 'Basement' : 'Floor 0' + room(g).floor,
      )
      label('count', g.bag.length + '/6')
    }
    $('roomActions').hidden = !!(p.lift || p.stair || g.hiding)
    $('compass').hidden = !p.heading || !!p.lift || !!g.hiding
    const angle = direction(g, marker)
    $('compass').firstElementChild.style.transform = 'rotate(' + -angle + 'rad)'
    const title =
      marker.title + ' · ' + Math.ceil(Math.hypot(marker.x - p.x, marker.z - p.z)) + ' m'
    if ($('compass').lastElementChild.textContent !== title)
      $('compass').lastElementChild.textContent = title
    label('target', t ? (coarse ? '' : '[E]  ') + t.label : '')
    label('subtitle', p.noticeTime > 0 ? p.notice : '')
    label(
      'instructions',
      p.clock < 11 && !p.notice
        ? coarse
          ? 'Left stick to move · Swipe to look'
          : 'WASD move  ·  Click to look  ·  N notebook  ·  Esc pause'
        : '',
    )
    $('breath').hidden = p.stamina >= 1
    $('breath').style.setProperty('--air', p.stamina * 100 + '%')
    stage.classList.toggle('ready', !!t)
    stage.classList.toggle('hurt', p.grace > 3)
    $('duck').setAttribute('aria-pressed', String(p.crouch))
    $('dash').setAttribute('aria-pressed', String(runId != null || keys.has('ShiftLeft')))
    const b = g.keeper.body
    if (!p.muted) {
      if (p.effect) fx.play(p.effect)
      if (
        !['shadow', 'wait'].includes(g.keeper.mode) &&
        Math.floor(b.stride / 10) !== previousStep &&
        Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) < 6 &&
        (g.keeper.at === g.at || g.keeper.to === g.at)
      )
        fx.play('creak', -Math.sin(direction(g, b)))
    }
    previousStep = Math.floor(b.stride / 10)
    p.effect = null
  }
  function frame(time) {
    if (!g) return
    if (active()) {
      const dt = limit((time - last) / 1000, 0, 0.35),
        p = g.walk
      p.aspect = window.innerWidth / Math.max(1, window.innerHeight)
      if (!p.lift) {
        p.yaw += dt * 2 * (key('ArrowLeft') - key('ArrowRight'))
        p.pitch = limit(p.pitch + dt * 1.6 * (key('ArrowUp') - key('ArrowDown')), -1.31, 1.29)
      }
      const input = {
        side: key('KeyD') - key('KeyA') + joyX,
        forward: key('KeyW') - key('KeyS') + joyY,
        run: !!(key('ShiftLeft') || key('ShiftRight') || runId != null),
      }
      for (let elapsed = 0; elapsed < dt; elapsed += 0.04)
        advance(g, input, Math.min(0.04, dt - elapsed))
      paint(g)
      hud()
      if (p.clock > saveAt) {
        saveAt = p.clock + 5
        save(g)
      }
    }
    if (g.outcome === 'won' && g.walk.opening != null) {
      const p = g.walk
      p.clock += limit((time - last) / 1000, 0, 0.1)
      const t = p.clock - p.opening
      if (t < 2.1) {
        // A short, centred view of the doors opening. No further AI ticks.
        const a = p.exitPose,
          u = limit(-t / 0.48, 0, 1),
          blend = u * u * (3 - 2 * u)
        Object.assign(p, {
          x: a.x * blend,
          z: 6.1 + (a.z - 6.1) * blend - Math.max(0, t - 1) * 2.2,
          pitch: a.pitch * blend,
          yaw: a.yaw * blend,
          bob: 0,
          eye: 1.58 + (a.eye - 1.58) * blend,
        })
        stage.classList.add('escaping')
        paint(g)
        last = time
        raf = requestAnimationFrame(frame)
        return
      }
    }
    if (g.outcome) {
      open(g.outcome === 'won' ? 'You escaped' : 'Caught')
      note(g.walk.notice)
      note(
        g.bag.length +
          ' of 6 items · ' +
          Math.floor(g.time / 60) +
          ' min ' +
          (g.time % 60) +
          ' sec',
      )
      button('Return to menu', quit)
      return
    }
    last = time
    raf = requestAnimationFrame(frame)
  }
  return (game) => {
    g = game
    reset()
    fx.enable()
    marked = -1
    last = performance.now()
    saveAt = g.walk.clock + 5
    stage.classList.remove('escaping')
    stage.hidden = false
    stage.prepend($('frame'))
    $('frame').hidden = false
    $('frame').className = ''
    raf = requestAnimationFrame(frame)
  }
}
