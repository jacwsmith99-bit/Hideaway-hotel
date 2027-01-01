import { advance, direction, focus, tell, use, waypoint } from './walk.js?v=14'
import { room } from './world.js?v=14'
import { current, consume, objective, unlock } from './puzzles.js?v=14'
import { pad } from './sections.js?v=14'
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
      ring: [1960, 0.19, 0.35],
      creak: [480, 0.09, 0.46],
    }[kind]
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = buffer
    filter.type = 'lowpass'
    filter.frequency.value = hz
    filter.Q.value = kind === 'ring' ? 25 : kind === 'creak' ? 12 : 2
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

export function firstPerson({ save, exit, paint, again, record }) {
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
  let runningPanel = false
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
    runningPanel = false
    last = performance.now()
    if (active()) lock()
  }
  function open(title, live = false) {
    runningPanel = live
    panel.classList.toggle('live', live)
    panel.classList.remove('paper')
    label('back', live ? 'Put away' : 'Resume')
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
    runningPanel = false
    stage.hidden = true
    exit()
  }
  function help() {
    open('Paused')
    note(
      'Reach the next numbered door. Read the shift note, solve the lock and keep moving. Walk into the centre of an elevator to ride. Green sanctuaries are safe. The Keeper can take staff shortcuts.',
    )
    note(
      coarse
        ? 'Move with the left stick. Drag the view to look. Tap the hand to interact. Hold sprint to run. Tap crouch to move quietly.'
        : 'WASD to move. Click to capture the mouse, or drag to look. E to interact, Shift to run, C to crouch, F for flashlight, N for notebook. Esc pauses.',
    )
    note(
      'Search suitcases for supplies. Hide under beds or in open wardrobes once you break sight. A third wound ends your run. Notes and locks leave you exposed.',
    )
    note(
      coarse
        ? 'Tap Light for your flashlight. Use supplies from the notebook.'
        : 'Press Q to use the first supply. Tab opens the notebook.',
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
    if (g.field.charge > 0) g.light = !g.light
    tell(g, g.field.charge ? 'Flashlight ' + (g.light ? 'on' : 'off') : 'The battery is dead.')
  }
  function quick(item) {
    tell(g, consume(g, item))
    save(g)
  }
  function journal() {
    open('Notebook')
    const s = current(g),
      q = s.task,
      f = g.field,
      t = objective(g)
    add('h3', 'Section ' + pad(g.depth) + ' · ' + s.theme + ' · ' + g.score + ' pts')
    note(q.read || q.free ? q.text : 'Find the shift note in ' + room(g, s.entry).name + '.')
    note('Next — ' + t.title + ' · ' + room(g, t.id).name)
    for (const step of q.steps.slice(0, q.index)) note('✓ ' + (step.part || step.title))
    add('h3', 'Pockets · ' + f.kit.length + ' / 4')
    button('Flashlight · ' + f.charge + 's', () => {
      light()
      close()
    })
    for (const [i, item] of f.kit.entries()) {
      button('Use ' + item, () => {
        quick(item)
        close()
      })
      if (f.kit.length === 4)
        button('Discard ' + item, () => {
          f.kit.splice(i, 1)
          journal()
        })
    }
    add('h3', 'Recent documents')
    for (const a of [...g.notes].reverse()) {
      add('h3', pad(a.n) + ' · ' + a.title)
      note(a.body)
    }
  }
  function puzzle(q) {
    open(q.title, true)
    label('back', 'Step away')
    const clue = g.notes.filter((a) => a.n === g.depth && q.steps.some((t) => t.note === a.body))
    note(q.text + ' ' + clue.map((a) => a.body).join(' / '))
    const display = note(''),
      grid = add('div', '')
    grid.className = 'dial'
    function submit(keys) {
      if (unlock(g, keys)) {
        tell(g, 'The door swings open.')
        save(g)
        close()
      } else {
        display.textContent = 'Rejected · Try again'
      }
    }
    const tick = () => {
      if (!g.walk.muted) fx.play('key')
    }
    if (q.type === 'clock') {
      let hour = 12,
        minute = 0
      const face = () => {
        tick()
        display.textContent = hour + ' : ' + String(minute).padStart(2, '0')
      }
      grid.className = 'clockControls'
      for (const [text, change] of [
        ['Hour +', () => (hour = (hour % 12) + 1)],
        ['Minute +15', () => (minute = (minute + 15) % 60)],
      ]) {
        const key = button(text, () => {
          change()
          face()
        })
        grid.append(key)
      }
      face()
      button('Set clock', () => submit((String(hour) + String(minute).padStart(2, '0')).split('')))
      return
    }
    if (q.type === 'breaker') {
      const selected = new Set()
      for (const key of q.buttons) {
        const el = button(key + ' · OFF', () => {
          tick()
          if (selected.has(key)) selected.delete(key)
          else selected.add(key)
          el.textContent = key + (selected.has(key) ? ' · ON' : ' · OFF')
          el.setAttribute('aria-pressed', selected.has(key))
        })
        grid.append(el)
      }
      button('Restore current', () => submit([...selected]))
      return
    }
    let keys = []
    function show() {
      display.textContent = keys.concat(Array(q.answer.length - keys.length).fill('—')).join('  ')
    }
    show()
    for (const key of q.buttons) {
      const el = document.createElement('button')
      el.textContent = key
      el.onclick = () => {
        tick()
        keys.push(key)
        if (keys.length < q.answer.length) return show()
        submit(keys)
        keys = []
      }
      grid.append(el)
    }
    button('Clear', () => {
      keys = []
      show()
    })
  }
  function act() {
    if (!active()) return
    fx.enable()
    const action = use(g)
    if (action?.panel) puzzle(action.panel)
    else if (action?.body) {
      open(action.title, true)
      panel.classList.add('paper')
      note(action.body)
      add('h3', 'Copied to notebook · Time is passing')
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
    if (active()) light()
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
      case 'KeyQ':
        quick(g.field.kit[0])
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
    if (active() || runningPanel) help()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (active() || runningPanel)) help()
  })
  window.addEventListener('pagehide', () => {
    if (g) save(g)
  })
  const key = (code) => Number(keys.has(code))
  function hud() {
    const p = g.walk,
      t = focus(g)
    if (marked !== p.revision || p.stair || room(g).cross?.sign) {
      marker = waypoint(g)
      marked = p.stair ? -1 : p.revision
      const r = room(g)
      const returning = r.cross && g.previous === g.sections[r.section + 1]?.entry
      const area =
        returning && r.cross.delta
          ? (r.cross.kind === 'stairs' ? 'Stairs ' : 'Elevator ') +
            (r.cross.delta > 0 ? 'down' : 'up')
          : r.name
      label('area', p.stair ? 'Stairwell' : area)
      label('level', 'Section ' + pad(room(g).section) + (room(g).safe ? ' · Safe' : ''))
    }
    label('count', '♥'.repeat(3 - g.injury) + '♡'.repeat(g.injury))
    label('roomActions', g.light ? 'Light · ' + g.field.charge : 'Light')
    $('roomActions').hidden = !!(p.lift || p.stair || g.hiding)
    $('compass').hidden = !p.heading || !!p.lift || !!p.car || !!g.hiding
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
    if (active() || runningPanel) {
      const injuries = g.injury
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
      if (injuries !== g.injury && runningPanel && !g.outcome) close()
      if (p.checkpoint) {
        delete p.checkpoint
        save(g)
      }
      paint(g)
      hud()
      if (p.clock > saveAt) {
        saveAt = p.clock + 5
        save(g)
      }
    }
    if (g.outcome) {
      const best = record(g)
      open('You never checked out')
      note(g.walk.notice)
      add('h3', 'Depth ' + pad(g.depth) + ' · ' + g.score + ' pts')
      note(
        g.solved +
          ' puzzles · ' +
          g.documents +
          ' documents · ' +
          Math.floor(g.time / 60) +
          'm ' +
          (g.time % 60) +
          's',
      )
      note('Personal best · ' + best.depth + ' sections · ' + best.score + ' pts')
      button('Check in again', () => {
        quit()
        again()
      })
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
