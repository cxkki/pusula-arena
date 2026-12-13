import test from 'node:test'
import assert from 'node:assert/strict'
import { duelSync } from '../src/duel-sync.js'
import { blank } from '../src/rules.js'

function setup(ids = []) {
  const peers = [],
    log = [[], []],
    packets = []
  for (const i of [0, 1]) {
    peers.push(
      duelSync({
        host: i === 0,
        localCaptain: ids[i],
        remoteCaptain: ids[1 - i],
        send(data) {
          const wire = JSON.stringify(data)
          assert.ok(wire.length < 4096)
          assert.ok(!('state' in data))
          packets.push(data)
          peers[1 - i].receive(JSON.parse(wire))
        },
        emit(msg) {
          log[i].push(msg)
        },
      })
    )
  }
  function run(ticks) {
    for (let n = 0; n < ticks; n++) peers[0].tick()
    const state = log[0].at(-1).state
    assert.deepEqual(log[1].at(-1).state, state)
    return state
  }
  return { host: peers[0], guest: peers[1], log, packets, run }
}

test('ordered duel frames reproduce two captains, movement, damage and points on both screens', () => {
  const { host, guest, log, packets, run } = setup(['runa', 'volta'])
  assert.deepEqual(
    log.map((messages) => messages[0].slot),
    [0, 1]
  )
  const first = log[0][0].state
  assert.deepEqual(
    first.fighters.map((p) => p.id),
    ['runa', 'volta']
  )
  run(186)
  assert.equal(first.tick, 0)
  assert.equal(log[0].length, 63)
  assert.equal(packets.length, 93)
  host.input({ x: 1 })
  guest.input({ x: -1 })
  const moved = run(18)
  assert.ok(moved.fighters[0].x > first.fighters[0].x)
  assert.ok(moved.fighters[1].x < first.fighters[1].x)
  host.input({ action: 'punch' })
  host.input({})
  guest.input({})
  const hit = run(60)
  assert.ok(hit.fighters[1].hp < first.fighters[1].maxHp)
  guest.input({ action: 'punch' })
  guest.input({})
  const both = run(60)
  assert.ok(both.fighters[0].hp < first.fighters[0].maxHp)
  assert.ok(both.points.every((n) => n > 0))
  guest.input({ gear: 4 })
  guest.input({})
  host.input({ jump: true })
  host.input({})
  const latched = run(6)
  assert.equal(latched.fighters[1].gear, 4)
  assert.ok(latched.fighters[0].y > 0)
})

test('invalid inputs, out-of-order batches and untrusted snapshots are ignored', () => {
  const { host, guest, log, packets, run } = setup()
  for (const forged of [
    null,
    { type: 'snapshot', state: { winner: 0 } },
    { type: 'again', match: 1 },
    { type: 'input', match: 1, command: { ...blank(), gear: 99 } },
    {
      type: 'frames',
      match: 1,
      tick: 2,
      frames: [
        [blank(), blank()],
        [blank(), { ...blank(), action: 'constructor' }],
      ],
    },
    {
      type: 'frames',
      match: 1,
      tick: 4,
      frames: [
        [blank(), blank()],
        [blank(), blank()],
      ],
    },
  ]) {
    host.receive(forged)
    guest.receive(forged)
  }
  guest.tick()
  assert.equal(packets.length, 0)
  host.input({ x: 1, gear: 9 })
  run(6)
  guest.receive(packets[0])
  const state = run(198)
  assert.equal(state.tick, 204)
  assert.equal(state.fighters[0].x, -3.15)
  assert.deepEqual(
    state.fighters.map((p) => p.gear),
    [1, 1]
  )
  assert.deepEqual(
    log.map((messages) => messages.length),
    [69, 69]
  )
})

test('short final batch and mutual rematch reset both players without replaying prior inputs', () => {
  const { host, guest, log, packets, run } = setup()
  host.again()
  guest.again()
  assert.equal(packets.length, 0)
  run(182)
  for (let n = 0; n < 2000 && log[0].at(-1).state.mode !== 'over'; n++) {
    if (n % 4 === 0) host.input({ x: 1, action: 'punch' })
    host.tick()
  }
  const ended = run(0)
  assert.equal(ended.mode, 'over')
  assert.deepEqual(ended.score, [2, 0])
  assert.equal(packets.at(-1).frames.length, 1)
  guest.again()
  guest.again()
  assert.equal(log[0].at(-1).type, 'offer')
  assert.equal(log[1].at(-1).state.mode, 'over')
  host.again()
  assert.equal(log[0].at(-1).type, 'start')
  assert.equal(log[1].at(-1).type, 'start')
  guest.receive(packets[0])
  const fresh = run(216)
  assert.deepEqual(fresh.score, [0, 0])
  assert.deepEqual(
    fresh.fighters.map((p) => p.hp),
    [100, 100]
  )
})
