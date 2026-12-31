import { random, pick, room, name, door, route } from './world.js?v=3'

// Senses are the only way a player position becomes a lead. A ringing
// extension is as plausible a source as a person actually in that room.
function evidence(g, id, source) {
  const k = g.keeper
  if (k.lead?.id !== id) k.until = 0
  k.lead = { id, source, time: g.time }
  k.marks[id] = (k.marks[id] || 0) + 1
}
export function noise(g, id, volume) {
  const k = g.keeper
  if (volume && route(g, k.at, id, true).cost <= volume + k.acuity - 0.5) evidence(g, id, 'sound')
}
export function sound(g, id, text, volume) {
  const path = route(g, g.at, id, true)
  if (path.cost > volume + 1) return
  const where = path.first ? ' From the direction of ' + name(g, path.first) + '.' : ''
  g.lastSound = { text: text + where, time: g.time, distance: path.cost, volume }
}
export function audible(g, listening = false) {
  const s = g.lastSound
  if (s && g.time - s.time <= 5 && s.distance <= s.volume + Number(listening)) return s.text
}
export function encounter(g) {
  if (g.hiding || g.at !== g.keeper.at || g.threat) return ''
  evidence(g, g.at, 'sight')
  g.threat = true
  g.encounters++
  g.keeper.mode = 'commit'
  g.keeper.to = null
  g.keeper.next = g.time + 6
  return pick(g, [
    'A hand closes over your sleeve. The groundskeeper is right beside you. Pull away, quickly.',
    'There’s a man within arm’s reach. The groundskeeper reaches for your throat. You have a moment to run.',
    'The groundskeeper steps out of the shadows. His hand comes up. You have time for one move.',
  ])
}
export function breakAway(g) {
  g.threat = false
  g.keeper.next = g.time + 9
  g.keeper.until = 0
  g.keeper.mode = 'observe'
}

// Planning only receives the building and the keeper's private observations.
// He travels one edge at a time. A new lead cannot move him mid-step.
export function plan(g) {
  const k = g.keeper,
    here = room(g, k.at)
  const lead = k.lead
  if (lead && g.time - lead.time > k.patience + 42) k.lead = null
  let target
  if (k.lead) {
    const known = room(g, lead.id)
    const near = here.links.includes(lead.id)
    if (near || k.at === lead.id) {
      if (!k.until) k.until = g.time + k.patience
      const cornered = near && known.links.length === 1 && g.time - lead.time < 12
      if (cornered && (lead.source === 'sight' || k.marks[lead.id] >= 2)) {
        k.mode = 'commit'
        target = lead.id
      } else if (g.time < k.until) {
        k.mode = 'wait'
        k.next = g.time + 4
        return
      } else {
        k.lead = null
        k.until = 0
      }
    } else {
      k.mode = 'stalk'
      target = route(g, k.at, lead.id).first
    }
  }
  if (!target) {
    k.mode = 'routine'
    const options = here.links.filter((x) => x !== k.last && !/^\d/.test(x))
    target = pick(g, options.length ? options : here.links)
    if (random(g) < 0.25) {
      k.next = g.time + 15
      return
    }
  }
  k.to = target
  const stairs = here.floor !== room(g, target).floor
  k.next = g.time + (stairs ? 15 : 8) + (k.mode === 'commit' ? 0 : 3)
}

function distantDoor(g, a, b) {
  const d = door(g, a, b)
  return (d && d.state !== 'open') || room(g, a).floor !== room(g, b).floor
}

function arrive(g) {
  const k = g.keeper,
    d = door(g, k.at, k.to)
  if (d && d.state !== 'open') {
    d.state = 'open'
    sound(g, k.to, 'A latch gives a small click.', 2)
  } else if (random(g) < 0.27) {
    sound(g, k.to, 'A shoe scuffs the floor.', 1)
  }
  k.last = k.at
  k.at = k.to
  k.to = null
  k.until = 0
  // Only a clear, lit sightline can update a lead without a sound.
  k.next = g.time + 2
  if (
    !g.hiding &&
    room(g, k.at).links.includes(g.at) &&
    !distantDoor(g, k.at, g.at) &&
    (room(g).lit || g.light)
  ) {
    evidence(g, g.at, 'sight')
    if (room(g, k.at).lit && random(g) < 0.45)
      return 'A strip of dark cloth slips out of sight toward ' + name(g, k.at) + '.'
  }
  if (k.at === g.at && g.hiding) {
    k.mode = 'wait'
    k.next = g.time + 12
    return 'Someone has come in. You keep still.'
  }
  const warning = encounter(g)
  if (warning) return warning
}

export function tick(g) {
  g.time++
  if (g.bell && g.time === g.bell.when) {
    const id = g.bell.id
    noise(g, id, 6)
    sound(g, id, 'A telephone rings.', 4)
    g.bell = null
  }
  if (g.time >= g.eventAt) {
    g.eventAt = g.time + 55 + Math.floor(random(g) * 75)
    const id = pick(g, ['basement', 'yard', 'laundry'])
    sound(
      g,
      id,
      {
        basement: 'A pipe knocks overhead.',
        yard: 'Rain rattles against glass.',
        laundry: 'Water taps against metal.',
      }[id],
      3,
    )
  }
  const k = g.keeper
  if (g.time < k.next || g.threat) return
  if (k.to) return arrive(g)
  plan(g)
}
