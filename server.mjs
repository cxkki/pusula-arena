import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { newMatch, step, readInput, blank, DT } from './src/rules.js'
import { validId } from './src/roster.js'

const page = readFileSync(new URL('./Pusula-Arena.html', import.meta.url))
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4173)
let lastUse = Date.now()
const server = createServer((req, res) => {
  const path = req.url.split('?')[0]
  if (path === '/health') {
    lastUse = Date.now()
    return res.end('Pusula Arena')
  }
  if (path !== '/' && path !== '/index.html') {
    res.writeHead(404)
    return res.end()
  }
  lastUse = Date.now()
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(page)
})
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false })
if (process.env.PUSULA_AUTO_CLOSE === '1')
  setInterval(() => {
    if (wss.clients.size) lastUse = Date.now()
    else if (Date.now() - lastUse > 3600000) server.close()
  }, 60000).unref()
server.on('upgrade', (req, socket, head) => {
  const origin = req.headers.origin
  if (
    req.url !== '/duel' ||
    (origin && origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host)
  ) {
    socket.destroy()
    return
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
})
const rooms = new Map()
const send = (sock, data) => {
  if (sock.readyState === WebSocket.OPEN && sock.bufferedAmount < 64000) sock.send(JSON.stringify(data))
}
function start(room) {
  room.game = newMatch(
    true,
    room.users.map((user, index) => user.captain || (index ? 'kor' : 'atlas'))
  )
  room.again = [false, false]
  room.users.forEach((s, i) => {
    s.input = blank()
    s.jump = false
    s.nextGear = 0
    s.last = 0
    s.pending = null
    send(s, { type: 'start', slot: i, state: room.game })
  })
}
function leave(s) {
  const room = s.room
  if (!room) return
  rooms.delete(room.code)
  for (const other of room.users) {
    other.room = null
    if (other !== s) send(other, { type: 'left' })
  }
}
function join(s, msg) {
  s.captain = validId(msg.captain) ? msg.captain : null
  let room
  if (msg.kind === 'code') {
    room = rooms.get(msg.code)
    if (!room || room.users.length !== 1) return send(s, { type: 'unavailable' })
  }
  if (msg.kind === 'quick') room = [...rooms.values()].find((r) => r.quick && r.users.length === 1)
  if (!room) {
    let code
    do {
      code = randomBytes(4).toString('hex').slice(0, 6).toUpperCase()
    } while (rooms.has(code))
    room = { users: [], quick: msg.kind === 'quick', code }
    rooms.set(code, room)
  }
  s.room = room
  room.users.push(s)
  if (room.users.length === 2) start(room)
  else send(s, { type: 'waiting', code: room.code })
}
wss.on('connection', (s) => {
  s.alive = true
  s.budget = 120
  s.on('pong', () => (s.alive = true))
  s.on('error', () => leave(s))
  s.on('close', () => leave(s))
  s.on('message', (raw) => {
    if (--s.budget < 0) return
    let msg
    try {
      msg = JSON.parse(raw.toString())
    } catch {
      return
    }
    if (!msg || typeof msg !== 'object') return
    if (msg.type === 'leave') return leave(s)
    if (msg.type === 'join' && !s.room && ['quick', 'private', 'code'].includes(msg.kind)) return join(s, msg)
    const r = s.room
    if (!r?.game) return
    if (msg.type === 'input') {
      const input = readInput(msg)
      if (input.action && input.action !== s.input.action) {
        s.pending = input.action
        s.pendingUntil = r.game.tick + 13
      }
      if (input.jump) s.jump = true
      // Latch the last valid selection across key-down/key-up packets. Only
      // the simulation decides whether this fighter can switch or recharge.
      if (input.gear && input.gear !== s.input.gear) s.nextGear = input.gear
      s.input = input
      s.last = r.game.tick
    }
    if (msg.type === 'again' && r.game.mode === 'over') {
      r.again[r.users.indexOf(s)] = true
      if (r.again.every(Boolean)) start(r)
      else
        send(
          r.users.find((p) => p !== s),
          { type: 'offer' }
        )
    }
  })
})
setInterval(() => {
  for (const s of wss.clients) s.budget = 120
}, 1000).unref()
setInterval(() => {
  for (const s of wss.clients) {
    if (!s.alive) s.terminate()
    else {
      s.alive = false
      s.ping()
    }
  }
}, 12000).unref()
let last = performance.now(),
  accumulated = 0
setInterval(() => {
  const now = performance.now()
  accumulated += Math.min(0.15, (now - last) / 1000)
  last = now
  while (accumulated >= DT) {
    accumulated -= DT
    for (const r of rooms.values()) {
      if (!r.game || r.game.mode === 'over') continue
      const game = r.game
      const inputs = r.users.map((p, i) => {
        if (game.tick - p.last > 30) {
          p.input = blank()
          p.pending = null
          p.jump = false
        }
        if (game.tick > p.pendingUntil) p.pending = null
        const action = p.pending || p.input.action
        const jump = p.jump || p.input.jump
        const gear = p.nextGear
        p.nextGear = 0
        const fighter = game.fighters[i]
        if (!game.stop && !fighter.move && fighter.hurt <= 0.06) {
          p.pending = null
          p.jump = false
        }
        return { ...p.input, action, jump, gear }
      })
      step(game, inputs)
      if (!(game.tick % 3) || game.mode === 'over') {
        const state = { ...game, events: game.events.filter((e) => game.tick - e.tick < 15) }
        for (const s of r.users) send(s, { type: 'snapshot', state })
      }
    }
  }
}, 8).unref()
server.listen(port, host, () => console.log('Pusula Arena  http://' + host + ':' + server.address().port))
