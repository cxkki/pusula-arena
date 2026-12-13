import { DT, blank, newMatch, readInput, step } from './rules.js'

// Keep a short tap even if its key-up arrives before the next simulation step.
function controller() {
  let held = blank(),
    last = 0,
    pending = '',
    expires = 0,
    jump = false,
    gear = 0
  return {
    update(command, tick) {
      if (command.action && command.action !== held.action) {
        pending = command.action
        expires = tick + 13
      }
      if (command.gear && command.gear !== held.gear) gear = command.gear
      jump ||= command.jump
      held = command
      last = tick
    },
    sample(game, i) {
      if (game.tick - last > 30) {
        held = blank()
        pending = ''
        jump = false
        gear = 0
      }
      if (game.tick > expires) pending = ''
      const command = { ...held, action: pending || held.action, jump: jump || held.jump, gear }
      gear = 0
      const fighter = game.fighters[i]
      if (!game.stop && !fighter.move && fighter.hurt <= 0.06) {
        pending = ''
        jump = false
      }
      return command
    },
  }
}

function valid(command) {
  if (!command || typeof command !== 'object' || Array.isArray(command)) return false
  const safe = readInput(command)
  return Object.keys(command).length === 5 && Object.keys(safe).every((key) => command[key] === safe[key])
}

// A reliable ordered channel carries commands only. Neither player ever
// deserializes a peer's game state, score, effects, or arbitrary UI messages.
export function duelSync({ host, localCaptain, remoteCaptain, send, emit }) {
  const slot = host ? 0 : 1
  const ids = host ? [localCaptain, remoteCaptain] : [remoteCaptain, localCaptain]
  let match = 0,
    game,
    controls,
    frames,
    localReady,
    remoteReady
  function start() {
    match++
    game = newMatch(true, ids)
    controls = [controller(), controller()]
    frames = []
    localReady = remoteReady = false
    emit({ type: 'start', slot, state: structuredClone(game) })
  }
  function advance(pair) {
    step(game, pair)
    if (game.tick % 3 === 0 || game.mode === 'over') {
      const state = structuredClone(game)
      state.events = state.events.filter((e) => state.tick - e.tick < 15)
      emit({ type: 'snapshot', state })
    }
  }
  function input(raw) {
    if (game.mode === 'over') return
    const command = readInput(raw)
    if (host) controls[0].update(command, game.tick)
    else send({ type: 'input', match, command })
  }
  function tick() {
    if (!host || game.mode === 'over') return
    const pair = controls.map((pad, i) => pad.sample(game, i))
    frames.push(pair)
    advance(pair)
    if (frames.length === 2 || game.mode === 'over') {
      send({ type: 'frames', match, tick: game.tick, frames })
      frames = []
    }
  }
  function again() {
    if (game.mode !== 'over' || localReady) return
    localReady = true
    send({ type: 'again', match })
    if (remoteReady) start()
  }
  function receive(packet) {
    if (packet?.match !== match) return
    if (game.mode === 'over') {
      if (packet.type !== 'again' || remoteReady) return
      remoteReady = true
      if (localReady) start()
      else emit({ type: 'offer' })
      return
    }
    if (host) {
      if (packet.type === 'input' && valid(packet.command)) controls[1].update(packet.command, game.tick)
      return
    }
    const batch = packet.frames
    if (packet.type !== 'frames' || !Array.isArray(batch)) return
    // The only short batch is the last tick of the winning round's break.
    const final = game.mode === 'break' && game.delay <= DT && Math.max(...game.score) >= 2
    if (batch.length !== (final ? 1 : 2) || packet.tick !== game.tick + batch.length) return
    for (const pair of batch) {
      if (!Array.isArray(pair) || pair.length !== 2 || !valid(pair[0]) || !valid(pair[1])) return
    }
    for (const pair of batch) advance(pair)
  }
  start()
  return { input, again, tick, receive }
}
