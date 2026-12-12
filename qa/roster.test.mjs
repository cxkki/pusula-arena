import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
const messages = JSON.parse(readFileSync(new URL('../src/locales/en.json', import.meta.url)))
import { BY_ID, ROSTER, validId } from '../src/roster.js'
import { DT, LIMIT, RAID_WAVES, blank, newMatch, newRaid, step } from '../src/rules.js'

const command = (action, extras = {}) => ({ ...blank(), action, ...extras })
function until(game, done, budget = 360, level = 1) {
  for (let n = 0; n < budget && !done(); n++) step(game, [blank(), blank()], level)
  assert.ok(done(), 'expected transition from ' + game.mode + ' within ' + budget + ' ticks')
}

// Fast-forward earlier waves with low-health targets. The full-run test below
// uses only ordinary player inputs, including for the final boss.
function wave(number, id = 'atlas') {
  const game = newRaid(id)
  while (game.round < number) {
    game.fighters[0].x = game.fighters[0].z = 0
    for (const [j, enemy] of game.fighters.slice(1).entries()) {
      enemy.x = 2 * Math.cos(j * 2)
      enemy.z = 2 * Math.sin(j * 2)
      enemy.hp = 1
    }
    step(game, [command('slam')])
    until(game, () => game.mode === 'break')
    assert.equal(game.winner, 0)
    until(game, () => game.mode === 'play')
  }
  return game
}

test('all fifteen IDs are selectable, unknown IDs fall back safely and rounds preserve identity', () => {
  const ids = [
    'atlas',
    'kor',
    'mira',
    'bora',
    'lale',
    'kaya',
    'yosun',
    'ayaz',
    'kizil',
    'sis',
    'resif',
    'firtina',
    'runa',
    'piko',
    'volta',
  ]
  assert.deepEqual(
    ROSTER.map((c) => c.id),
    ids
  )
  assert.deepEqual(Object.keys(BY_ID), ids)
  for (const id of ids) {
    assert.ok(validId(id) && BY_ID[id].name && messages[id])
    const game = newMatch(true, [id, id])
    assert.ok(game.fighters.every((p) => p.id === id && p.maxHp === p.hp))
    assert.deepEqual(
      game.fighters.map((p) => p.target),
      [1, 0]
    )
    assert.equal(newRaid(id).fighters[0].id, id)
  }
  for (const id of ['constructor', '__proto__', ['mira'], null, 3, 'no-such-pirate']) {
    assert.equal(validId(id), false)
    assert.deepEqual(newMatch(false, [id, id]), newMatch())
  }
  const game = newMatch(false, ['kaya', 'mira'])
  game.remaining = DT
  step(game, [command('punch'), blank()])
  assert.equal(game.winner, -1, 'full health against full health is a draw')
  until(game, () => game.round === 2)
  assert.deepEqual(
    game.fighters.map((p) => [p.id, p.hp]),
    [
      ['kaya', 112],
      ['mira', 100],
    ]
  )
})

test('movement, energy and health passives each affect their advertised attribute', () => {
  const start = (id, input) => {
    const game = newMatch(false, [id, 'kor'])
    game.fighters[0].energy = 30
    step(game, [input, blank()])
    return game.fighters[0]
  }
  const run = command('', { x: 1 })
  const walk = start('atlas', run)
  assert.equal(start('kor', run).x, walk.x)
  assert.ok(start('mira', run).x > walk.x)
  assert.ok(start('bora', command('dash')).x > start('atlas', command('dash')).x)
  assert.ok(start('lale', run).energy > walk.energy)
  assert.equal(start('kaya', run).maxHp, 112)
  const jump = command('', { jump: true })
  assert.ok(start('sis', jump).vy > start('atlas', jump).vy)
})

test('strike passives change actual impacts, range and knockback', () => {
  const impact = (id, attack, distance = 3, opponent = 'kor') => {
    const game = newMatch(false, [id, opponent])
    const [a, b] = game.fighters
    a.x = -distance / 2
    b.x = distance / 2
    a.z = b.z = 0
    step(game, [command(attack), blank()])
    until(game, () => b.hp < b.maxHp || !a.move)
    return { tick: game.tick, damage: b.maxHp - b.hp, push: b.vx }
  }
  assert.equal(impact('yosun', 'flurry').damage, 6)
  assert.ok(impact('ayaz', 'punch').tick < impact('atlas', 'punch').tick)
  assert.equal(impact('kizil', 'slam').damage, 32)
  assert.equal(impact('atlas', 'punch', 3, 'resif').push, 6)
  assert.equal(impact('atlas', 'punch', 8.3).damage, 0)
  assert.equal(impact('firtina', 'punch', 8.3).damage, 11)
})

test('all six waves spawn spaced opponents, substitute Atlas and preserve 11 unique enemy IDs', () => {
  assert.deepEqual(
    RAID_WAVES.map((w) => w.length),
    [1, 2, 2, 2, 3, 1]
  )
  for (const id of ['atlas', 'mira', 'resif', 'firtina']) {
    const seen = new Set()
    for (let round = 1; round <= 6; round++) {
      const game = wave(round, id)
      assert.equal(game.fighters[0].id, id)
      const enemies = game.fighters.slice(1)
      for (const p of enemies) {
        assert.equal(p.target, 0)
        if (round !== 6) assert.notEqual(p.id, id)
        seen.add(p.id)
        for (const q of enemies) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 1.28)
      }
    }
    assert.equal(seen.size, 11)
    assert.ok(seen.has('firtina'))
  }
})

test('the nearest living enemy is selected immediately and the next target takes over on KO', () => {
  const game = wave(5)
  const [player, first, second, third] = game.fighters
  player.x = player.z = first.z = second.z = third.z = 0
  first.x = 5
  second.x = -3.2
  third.x = 1.6
  third.hp = 1
  step(game, [command('punch')])
  assert.equal(player.target, 3)
  until(game, () => third.hp === 0)
  assert.equal(game.kills, 8)
  assert.equal(player.target, 2)
  assert.equal(second.hp, second.maxHp)
  assert.equal(first.hp, first.maxHp)
  const hit = game.events.findLast((e) => e.type === 'hit')
  assert.deepEqual([hit.i, hit.source], [3, 0])
})

test('one player slam hits three distinct enemies, and an enemy slam cannot hit allies', () => {
  const game = wave(5)
  const [player, enemy] = game.fighters
  player.x = player.z = 0
  for (const [j, p] of game.fighters.slice(1).entries()) {
    p.x = Math.cos(j * 2) * 2.5
    p.z = Math.sin(j * 2) * 2.5
    p.think = 4
  }
  game.events = []
  step(game, [command('slam')])
  until(game, () => game.stop > 0)
  assert.equal(game.events.filter((e) => e.type === 'wave').length, 1)
  assert.deepEqual(
    game.events.filter((e) => e.type === 'hit').map((e) => [e.i, e.source]),
    [
      [1, 0],
      [2, 0],
      [3, 0],
    ]
  )
  assert.ok(game.fighters.slice(1).every((p) => p.hp === p.maxHp - 28))
  until(game, () => game.stop === 0)
  enemy.move = 'slam'
  enemy.phase = 0.599
  step(game, [blank()])
  assert.ok(player.hp < player.maxHp)
  assert.ok(game.fighters.slice(1).every((p) => p.hp === p.maxHp - 28))
  assert.deepEqual([game.events.at(-1).i, game.events.at(-1).source], [0, 1])
})

test('AI is active in every slot, scales its cadence, and can win by knockout or timeout', () => {
  const firstHit = (level) => {
    const game = newRaid()
    step(game, [command('', { x: 1 })], level)
    until(game, () => game.fighters[0].hp < 100, 240, level)
    return game.tick
  }
  assert.ok(firstHit(1.4) < firstHit(0.68))
  const game = wave(5)
  until(game, () => game.fighters.slice(1).every((p) => p.sequence > 0))
  until(game, () => game.mode === 'over', 3000)
  assert.equal(game.winner, 1)
  assert.equal(game.fighters[0].hp, 0)
  const expired = newRaid()
  expired.remaining = DT
  step(expired, [command('punch')])
  until(expired, () => expired.mode === 'over')
  assert.equal(expired.winner, 1)
})

test('Fırtına changes phases and tactics at the two health thresholds', () => {
  const game = wave(6)
  const [player, boss] = game.fighters
  assert.equal(boss.id, 'firtina')
  assert.equal(boss.bossPhase, 1)
  assert.equal(boss.maxHp, 210)
  boss.x = player.x + 2.4
  boss.hp = 140
  until(game, () => boss.move === 'slam')
  assert.deepEqual([boss.bossPhase, boss.gear], [2, 3])
  until(game, () => !boss.move)
  boss.hp = 70
  until(game, () => boss.move === 'flurry')
  assert.deepEqual([boss.bossPhase, boss.gear], [3, 4])
})

test('a complete input-only raid heals between waves, counts each KO once and stops at victory', () => {
  const s = newRaid()
  let health = 100
  for (let i = 0; i < 60 * 180 && s.mode !== 'over'; i++) {
    const p = s.fighters[0],
      e = s.fighters[p.target]
    const x = e.x - p.x,
      z = e.z - p.z,
      d = Math.hypot(x, z) || 0.001
    const cmd = command('punch')
    if (p.gear === 1 && !p.gearCooldown) cmd.gear = 4
    if (d > 3.1) {
      cmd.x = x / d
      cmd.z = z / d
    }
    if (d < 3.8 && !p.cooldown[2] && p.energy >= 40) cmd.action = 'slam'
    else if (d < 5.7 && !p.cooldown[1] && p.energy >= 30) cmd.action = 'flurry'
    const round = s.round
    step(s, [cmd])
    if (s.mode === 'break') health = p.hp
    if (s.round !== round) {
      assert.equal(s.fighters[0].hp, Math.min(100, health + 30))
      assert.equal(s.fighters[0].energy, 100)
      assert.equal(s.mode, 'count')
    }
    assert.ok(s.fighters.every((f) => Math.hypot(f.x, f.z) <= LIMIT + 1e-8 && f.hp <= f.maxHp && f.hp >= 0))
  }
  assert.equal(s.mode, 'over')
  assert.equal(s.round, 6)
  assert.equal(s.kills, 11)
  assert.equal(s.winner, 0)
  assert.deepEqual(s.score, [6, 0])
  const final = structuredClone(s)
  step(s, [command('punch')])
  assert.deepEqual(s, final)
})
