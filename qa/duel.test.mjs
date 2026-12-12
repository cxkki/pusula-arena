import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { on, once } from 'node:events'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocket } from 'ws'

const root = fileURLToPath(new URL('../', import.meta.url))
let base, server, sandbox

before(async () => {
  // A fresh checkout can run the duel tests before building the standalone page.
  // Never create a dummy page in the project root or overwrite a player's build.
  if (!existsSync(join(root, 'Pusula-Arena.html'))) {
    sandbox = mkdtempSync(join(root, 'qa', '.duel-'))
    mkdirSync(join(sandbox, 'src'))
    for (const file of ['server.mjs', 'src/rules.js', 'src/roster.js', 'src/kits.js'])
      copyFileSync(join(root, file), join(sandbox, file))
    writeFileSync(join(sandbox, 'Pusula-Arena.html'), '<!doctype html><title>Duel test</title>')
  }
  server = spawn(process.execPath, ['server.mjs'], {
    cwd: sandbox ?? root,
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const [line] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(6000) })
  base = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(base, 'server should report its ephemeral loopback port')
})

after(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit')
    server.kill()
    await exited
  }
  if (sandbox) rmSync(sandbox, { recursive: true, force: true, maxRetries: 3 })
})

async function connect(t) {
  const socket = new WebSocket(base.replace('http:', 'ws:') + '/duel', { origin: base })
  const packets = on(socket, 'message', { close: ['close'] })
  t.after(() => socket.terminate())
  await once(socket, 'open', { signal: AbortSignal.timeout(3000) })
  async function next() {
    const { value, done } = await packets.next()
    assert.equal(done, false, 'connection closed before the expected packet')
    return JSON.parse(value[0].toString())
  }
  return {
    socket,
    send(msg) {
      socket.send(JSON.stringify(msg))
    },
    join(kind, code) {
      this.send({ type: 'join', kind, code })
    },
    async expect(type) {
      const packet = await next()
      assert.equal(packet.type, type)
      return packet
    },
    async until(type, predicate = () => true) {
      while (true) {
        const packet = await next()
        if (packet.type === type && predicate(packet.state)) return packet
        assert.equal(packet.type, 'snapshot', 'unexpected packet while awaiting ' + type)
      }
    },
  }
}

async function match(a, b, kind = 'private') {
  a.join(kind)
  const { code } = await a.expect('waiting')
  assert.match(code, /^[A-F0-9]{6}$/)
  b.join(kind === 'private' ? 'code' : 'quick', code)
  const [first, second] = await Promise.all([a.expect('start'), b.expect('start')])
  assert.equal(first.slot, 0)
  assert.equal(second.slot, 1)
  assert.equal(first.state.mode, 'count')
  assert.equal(first.state.tick, 0)
  assert.deepEqual(first.state, second.state)
  return code
}

test('HTTP health and game page are available on a local ephemeral port', async () => {
  const health = await fetch(base + '/health')
  assert.equal(await health.text(), 'Pusula Arena')
  const page = await fetch(base + '/')
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /text\/html/)
  await page.body.cancel()
  assert.equal((await fetch(base + '/unknown')).status, 404)
})

test(
  'both browsers receive the same validated captain choices and starting health',
  { timeout: 6500 },
  async (t) => {
    for (const [choice, expected] of [
      ['mira', 'mira'],
      ['unknown', 'kor'],
    ]) {
      const a = await connect(t),
        b = await connect(t)
      a.send({ type: 'join', kind: 'private', captain: 'kaya' })
      const { code } = await a.expect('waiting')
      b.send({ type: 'join', kind: 'code', code, captain: choice })
      for (const client of [a, b]) {
        const { state } = await client.expect('start')
        assert.deepEqual(
          state.fighters.map((p) => [p.id, p.hp]),
          [
            ['kaya', 112],
            [expected, 100],
          ]
        )
      }
      a.send({ type: 'leave' })
      await b.until('left')
    }
  }
)

test('private rooms reject an unknown code and a third player', { timeout: 6500 }, async (t) => {
  const a = await connect(t),
    b = await connect(t),
    stranger = await connect(t)
  stranger.join('code', 'UNKNOWN')
  await stranger.expect('unavailable')
  const code = await match(a, b)
  stranger.join('code', code)
  await stranger.expect('unavailable')
  const [s1, s2] = await Promise.all([a.expect('snapshot'), b.expect('snapshot')])
  assert.deepEqual(s1.state, s2.state)
})

test(
  'quick matchmaking skips private rooms, a waiting host can still invite by code',
  { timeout: 6500 },
  async (t) => {
    const host = await connect(t),
      a = await connect(t),
      b = await connect(t),
      invited = await connect(t)
    host.join('private')
    const { code } = await host.expect('waiting')
    assert.notEqual(await match(a, b, 'quick'), code)
    invited.join('code', code)
    assert.equal((await host.expect('start')).slot, 0)
    assert.equal((await invited.expect('start')).slot, 1)
    a.send({ type: 'leave' })
    await b.until('left')
    await invited.expect('snapshot')
  }
)

test(
  'cancelling the queue invalidates the code and lets the same socket rejoin',
  { timeout: 6500 },
  async (t) => {
    const a = await connect(t),
      b = await connect(t)
    for (const kind of ['quick', 'private']) {
      a.join(kind)
      const { code } = await a.expect('waiting')
      a.send({ type: 'leave' })
      a.join('code', code)
      await a.expect('unavailable')
    }
    await match(a, b, 'quick')
  }
)

test('disconnect notifies the other player and releases both slots', { timeout: 6500 }, async (t) => {
  const a = await connect(t),
    b = await connect(t)
  const old = await match(a, b)
  b.socket.close()
  await a.until('left')
  a.join('code', old)
  await a.expect('unavailable')
  const c = await connect(t)
  await match(a, c)
})

test(
  'both clients see the same form selections, shared timer, damage and recharge',
  { timeout: 12000 },
  async (t) => {
    const a = await connect(t),
      b = await connect(t)
    await match(a, b)
    async function sharedSnapshot(predicate) {
      const [left, right] = await Promise.all([
        a.until('snapshot', predicate),
        b.until('snapshot', predicate),
      ])
      assert.deepEqual(left.state, right.state)
      return left.state
    }
    function tap(client, gear, extra = {}) {
      client.send({ type: 'input', gear, ...extra })
      client.send({ type: 'input', gear: 0 })
    }

    tap(a, '4', { gearTime: 9999, gearPulse: 99 })
    tap(b, 5)
    const invalid = await sharedSnapshot((s) => s.tick >= 9)
    assert.ok(invalid.fighters.every((p) => p.gear === 1 && p.gearTime === 0 && p.gearPulse === 0))
    tap(a, 2)
    tap(b, 4)
    const chosen = await sharedSnapshot((s) => s.fighters[0].gear === 2 && s.fighters[1].gear === 4)
    assert.equal(chosen.mode, 'count')
    assert.ok(chosen.fighters.every((p) => p.gearTime === 12))

    // A tap during the short lock must survive an immediate key-up.
    tap(a, 3)
    const switched = await sharedSnapshot((s) => s.fighters[0].gear === 3)
    assert.ok(switched.events.some((e) => e.type === 'gear' && e.i === 0 && e.value === 3))
    assert.equal(switched.fighters[0].gearTime, 12)
    const live = await sharedSnapshot((s) => s.mode === 'play' && s.tick >= 213)
    assert.ok(live.fighters.every((p) => p.gearTime > 11 && p.gearTime < 12))

    tap(a, 4, { action: 'punch', gearTime: 9999, gearCooldown: 0, damage: 9000 })
    const hit = await sharedSnapshot((s) => s.events.some((e) => e.type === 'hit'))
    assert.equal(hit.fighters[0].gear, 4)
    assert.equal(hit.fighters[1].hp, 85)
    assert.ok(hit.fighters[0].gearTime < live.fighters[0].gearTime)
    tap(b, 1)
    const cancelled = await sharedSnapshot((s) => s.fighters[1].gear === 1)
    assert.ok(cancelled.fighters[1].gearCooldown > 4.8)
    tap(b, 3, { gearCooldown: 0, gearTime: 12 })
    const blocked = await sharedSnapshot((s) => s.tick >= cancelled.tick + 36)
    assert.equal(blocked.fighters[1].gear, 1)
    assert.equal(blocked.fighters[1].gearTime, 0)
    assert.ok(blocked.fighters[1].gearCooldown > 4 && blocked.fighters[1].gearCooldown < 5)
  }
)

test(
  'invalid inputs do nothing, a tap hits on both clients and stale movement stops',
  { timeout: 12500 },
  async (t) => {
    const a = await connect(t),
      b = await connect(t)
    a.socket.send('{')
    a.send(null)
    a.send({ type: 'join', kind: 'nonsense' })
    a.send({ type: 'input', action: 'punch' })
    await match(a, b)
    const { state: playing } = await a.until('snapshot', (game) => game.mode === 'play')
    assert.ok(playing.tick >= 180)
    a.send({ type: 'input', action: 'constructor', jump: 'yes', x: '999', z: null, hp: 99, score: [2, 0] })
    a.send({ type: 'again' })
    const { state: checked } = await a.until('snapshot', (game) => game.tick >= playing.tick + 12)
    assert.deepEqual(checked.score, [0, 0])
    assert.deepEqual(checked.fighters, playing.fighters)

    // A key-down followed by key-up between two server ticks still lands once.
    a.send({ type: 'input', action: 'punch', hp: 10000, damage: 10000 })
    a.send({ type: 'input', action: '' })
    const gotHit = (game) => game.events.some((e) => e.type === 'hit')
    const [attacker, victim] = await Promise.all([a.until('snapshot', gotHit), b.until('snapshot', gotHit)])
    assert.deepEqual(attacker.state, victim.state)
    assert.deepEqual(
      attacker.state.fighters.map((p) => p.hp),
      [100, 89]
    )
    assert.equal(attacker.state.events.filter((e) => e.type === 'hit').length, 1)
    assert.equal(attacker.state.events.find((e) => e.type === 'hit').i, 1)
    const { state: recovered } = await a.until(
      'snapshot',
      (g) => !g.fighters[0].move && g.tick > attacker.state.tick + 30
    )
    a.send({ type: 'input', x: 0, z: 1000 })
    const { state: moving } = await a.until('snapshot', (g) => g.fighters[0].z > recovered.fighters[0].z)
    const { state: stopped } = await a.until('snapshot', (g) => g.tick > moving.tick + 36)
    const { state: later } = await a.until('snapshot', (g) => g.tick > stopped.tick + 6)
    const distance = stopped.fighters[0].z - recovered.fighters[0].z
    assert.ok(
      distance > 2.8 && distance < 3.2,
      'movement must be clamped and expire after about half a second'
    )
    assert.equal(later.fighters[0].z, stopped.fighters[0].z)
    assert.equal(later.fighters[0].speed, 0)
    assert.deepEqual(
      later.fighters.map((p) => p.hp),
      [100, 89]
    )
  }
)
