import { duelSync } from './duel-sync.js'
import { validId } from './roster.js'
import { DT } from './rules.js'

// Change the namespace when the wire format or combat rules change. Forks
// get separate queues. Only the waiting host holds the quick-match ID.
const version = 'pusula-v1-' + location.hostname.split('.')[0].replace(/[^a-z0-9-]/gi, '')
const randomID = () => crypto.randomUUID().replaceAll('-', '')
const roomCode = () => randomID().slice(0, 6).toUpperCase()

export function openDuel({ kind, code, captain, emit }) {
  const quick = kind === 'quick'
  let stopped = false,
    peer,
    channel,
    sync,
    Peer,
    timer,
    watchdog,
    clock,
    retries = 0

  function release() {
    clearTimeout(timer)
    clearInterval(watchdog)
    clearInterval(clock)
    const old = peer
    peer = channel = sync = null
    old?.destroy()
  }
  function close() {
    if (stopped) return
    stopped = true
    if (channel?.open) channel.send('{"type":"bye"}')
    release()
  }
  function fail(type = 'network') {
    if (stopped) return
    close()
    emit({ type })
  }
  function retry(host) {
    release()
    if (++retries > 8) return fail()
    timer = setTimeout(() => register(host), host ? 260 + Math.random() * 500 : 50)
  }

  function register(host) {
    if (stopped) return
    if (kind === 'private') code = roomCode()
    const target = version + (quick ? '-quick' : '-room-' + code)
    const id = host ? target : version + '-player-' + randomID()
    let p
    try {
      p = peer = new Peer(id, { secure: true, debug: 0 })
    } catch {
      return fail()
    }
    timer = setTimeout(() => fail(), 14000)
    p.on('error', (error) => {
      if (p !== peer || sync) return
      // Rejected late offers can fail in PeerJS while the selected connection
      // is still negotiating. Only that channel's own timeout should evict it.
      if (host && error.type === 'webrtc') return
      if (error.type === 'unavailable-id') return retry(quick ? false : host)
      if (!host && error.type === 'peer-unavailable') {
        if (quick) return retry(true)
        return fail('unavailable')
      }
      fail()
    })
    p.on('disconnected', () => {
      if (peer === p && !sync) fail()
    })
    p.on('call', (call) => call.close())
    p.on('connection', (conn) => {
      if (peer !== p || !host || channel || conn.label !== version || conn.serialization !== 'raw') {
        conn.on('error', () => {})
        conn.close()
        return
      }
      listen(conn, true)
    })
    p.on('open', () => {
      if (peer !== p) return
      clearTimeout(timer)
      if (host) {
        emit({ type: 'waiting', code })
      } else {
        const connection = p.connect(target, { label: version, serialization: 'raw', reliable: true })
        if (!connection) return fail()
        listen(connection, false)
      }
    })
  }
  function listen(conn, host) {
    channel = conn
    let lastSeen = performance.now(),
      budget = 180,
      budgetAt = lastSeen
    function send(packet) {
      if (channel !== conn || !conn.open) return
      if (conn.dataChannel.bufferedAmount > 128 * 1024) return fail()
      conn.send(JSON.stringify(packet))
    }
    function left() {
      if (conn !== channel) return
      if (sync) return fail('left')
      // A third player can race the second entrant. Rejoin the queue rather
      // than disconnect the two players who already secured a match.
      if (quick) return retry(true)
      if (!host) return fail('unavailable')
      clearTimeout(timer)
      channel = null
      conn.close()
    }
    timer = setTimeout(() => {
      if (conn !== channel) return
      if (host || quick) left()
      else fail()
    }, 16000)
    conn.on('close', left)
    conn.on('error', left)
    conn.on('open', () => send({ type: 'hello', captain: captain || null }))
    conn.on('data', (raw) => {
      if (conn !== channel) return
      const now = performance.now()
      if (now - budgetAt >= 1000) {
        budget = 180
        budgetAt = now
      }
      if (--budget < 0 || typeof raw !== 'string' || raw.length > 4096) return left()
      let packet
      try {
        packet = JSON.parse(raw)
      } catch {
        return left()
      }
      if (!packet || typeof packet.type !== 'string') return left()
      if (packet.type === 'bye') return left()
      lastSeen = now
      if (sync) {
        if (packet.type !== 'ping') sync.receive(packet)
        return
      }
      if (packet.type !== 'hello' || (packet.captain !== null && !validId(packet.captain))) return left()
      clearTimeout(timer)
      let advanced = now,
        finished = false
      sync = duelSync({
        host,
        localCaptain: captain,
        remoteCaptain: packet.captain,
        send,
        emit(event) {
          if (event.state) {
            advanced = performance.now()
            finished = event.state.mode === 'over'
          }
          emit(event)
        },
      })
      // An established RTC channel survives leaving the signalling server.
      // This also frees the queue ID and stops late joiners reaching a match.
      peer.disconnect()
      watchdog = setInterval(() => {
        const time = performance.now()
        if (time - lastSeen > 15000 || (!finished && time - advanced > 15000)) return fail('lost')
        send({ type: 'ping' })
      }, 2500)
      if (host) {
        let t = performance.now(),
          elapsed = 0
        clock = setInterval(() => {
          const n = performance.now()
          elapsed += Math.min(0.15, (n - t) / 1000)
          t = n
          while (sync && elapsed >= DT) {
            elapsed -= DT
            sync.tick()
          }
        }, 8)
      }
    })
  }

  // Load the bundled browser library only on explicit online play.
  import('peerjs')
    .then((module) => {
      Peer = module.Peer
      register(kind !== 'code')
    })
    .catch(() => fail())
  return {
    close,
    send(command) {
      if (command.type === 'input') sync?.input(command)
      if (command.type === 'again') sync?.again()
    },
  }
}
