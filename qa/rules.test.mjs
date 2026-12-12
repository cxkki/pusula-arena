import test from 'node:test'
import assert from 'node:assert/strict'
import { DT, GEARS, LIMIT, MOVES, blank, makeBot, newMatch, readInput, step } from '../src/rules.js'

const idle = [blank(), blank()]
const action = (name, extra) => ({ ...blank(), action: name, ...extra })

function advance(game, n, inputs = idle) {
  for (let i = 0; i < n; i++) step(game, inputs)
}

function finishPhase(game, seconds) {
  const { mode, tick } = game
  const expected = Math.round(seconds / DT)
  advance(game, expected - 1)
  assert.equal(game.mode, mode, 'phase ended early')
  // Fractional tick subtraction can leave a few ulps of positive time.
  for (let i = 0; i < 2 && game.mode === mode; i++) step(game, idle)
  assert.notEqual(game.mode, mode, 'phase ran too long')
  assert.ok(Math.abs((game.tick - tick) * DT - seconds) < DT + 1e-8)
}

test('input accepts known moves only, normalizes axes and ignores client statistics', () => {
  for (const raw of [
    null,
    1,
    [],
    'left',
    { x: Infinity, z: NaN, jump: 1, action: 'constructor' },
    { x: '1', z: {}, jump: 'true', action: '__proto__' },
    { action: ['punch'] },
  ]) {
    assert.deepEqual(readInput(raw), blank())
  }
  for (const name of Object.keys(MOVES)) {
    assert.deepEqual(readInput({ action: name, x: -9, z: 8, jump: true, hp: 500, energy: 900 }), {
      action: name,
      x: -1,
      z: 1,
      jump: true,
      gear: 0,
    })
  }
})

test('practice waits for input, online play counts down and lasts 90 active seconds', () => {
  const local = newMatch()
  advance(local, 200)
  assert.deepEqual(local, newMatch())
  step(local, [{ ...blank(), x: 1 }, blank()])
  assert.equal(local.mode, 'play')
  assert.ok(local.fighters[0].x > -3.15)

  const online = newMatch(true)
  assert.equal(online.mode, 'count')
  assert.equal(online.delay, 3)
  advance(online, 60, [action('punch', { x: 1 }), action('flurry')])
  assert.deepEqual(online.fighters, newMatch().fighters)
  finishPhase(online, 2)
  assert.equal(online.mode, 'play')
  assert.equal(online.remaining, 90)
  finishPhase(online, 90)
  assert.equal(online.mode, 'break')
  assert.equal(online.winner, -1)
  assert.deepEqual(online.score, [0, 0])
})

test('walking diagonally has no speed bonus and fighters stay inside the arena', () => {
  const axis = newMatch(),
    diagonal = newMatch()
  step(axis, [action('', { x: -1 }), blank()])
  step(diagonal, [action('', { x: -1, z: 1 }), blank()])
  const a = axis.fighters[0],
    b = diagonal.fighters[0],
    start = newMatch().fighters[0]
  assert.ok(Math.abs(Math.hypot(b.x - start.x, b.z - start.z) - (start.x - a.x)) < 1e-9)
  advance(diagonal, 140, [action('', { x: -1, z: 1 }), action('', { x: 1, z: -1 })])
  for (const p of diagonal.fighters) assert.ok(Math.abs(Math.hypot(p.x, p.z) - LIMIT) < 1e-8)
})

test('stretch punch has windup, one hit, a short freeze, cooldown and finite range', () => {
  const game = newMatch()
  const [a, b] = game.fighters
  step(game, [action('punch'), blank()])
  assert.equal(a.move, 'punch')
  assert.equal(b.hp, 100)
  const windup = Math.ceil((MOVES.punch.duration * MOVES.punch.hits[0]) / DT)
  advance(game, windup - 2)
  assert.equal(b.hp, 100)
  step(game, idle)
  assert.equal(b.hp, 89)
  assert.equal(a.combo, 1)
  assert.ok(game.stop > 0)
  const remaining = game.remaining
  advance(game, game.stop)
  assert.equal(game.remaining, remaining)
  advance(game, 20)
  assert.equal(a.move, '')
  step(game, [action('punch'), blank()])
  assert.equal(a.move, '', 'cooldown prevents early repeat')
  assert.equal(game.events.filter((e) => e.type === 'hit').length, 1)
  advance(game, 60)
  assert.equal(a.cooldown[0], 0)
  assert.equal(a.combo, 0)
  a.x = -6
  b.x = 6
  step(game, [action('punch'), blank()])
  advance(game, 35)
  assert.equal(b.hp, 89)
})

test('flurry costs energy, hits five times, then regenerates without exceeding 100', () => {
  const game = newMatch()
  const [a, b] = game.fighters
  a.x = -1.5
  b.x = 1.5
  step(game, [action('flurry'), blank()])
  assert.equal(a.energy, 70)
  advance(game, 75)
  assert.equal(b.hp, 75)
  const hits = game.events.filter((e) => e.type === 'hit')
  assert.deepEqual(
    hits.map((e) => e.combo),
    [1, 2, 3, 4, 5]
  )
  assert.ok(hits.every((e) => e.i === 1 && e.value === 5))
  assert.ok(a.energy > 70 && a.energy < 100)
  advance(game, 180)
  assert.equal(a.energy, 100)
  a.energy = 5
  step(game, [action('slam'), blank()])
  assert.equal(a.move, '')
  assert.ok(a.energy > 5)
})

test('a dash through the punch path avoids damage for both player slots', () => {
  for (const i of [0, 1]) {
    const game = newMatch()
    const controls = [action('punch'), action('punch')]
    controls[i] = action('dash', { x: i === 0 ? 1 : -1 })
    step(game, controls)
    const p = game.fighters[i]
    assert.equal(p.energy, 85)
    advance(game, 10)
    assert.equal(p.move, 'dash')
    assert.ok(Math.abs(p.x) < 0.2)
    assert.equal(p.hp, 100)
    advance(game, 10)
    assert.equal(p.move, '')
    assert.equal(
      game.events.some((e) => e.type === 'hit'),
      false
    )
  }
})

test('a punch on the very last dash frame resolves independently of player order', () => {
  const dashTicks = Math.ceil(MOVES.dash.duration / DT)
  const windup = Math.ceil((MOVES.punch.duration * MOVES.punch.hits[0]) / DT)
  for (const i of [0, 1]) {
    const game = newMatch()
    for (let tick = 1; tick <= dashTicks; tick++) {
      const inputs = [blank(), blank()]
      if (tick === 1) inputs[i] = action('dash', { x: i === 0 ? 1 : -1 })
      if (tick === dashTicks - windup + 1) inputs[1 - i] = action('punch')
      step(game, inputs)
    }
    assert.equal(game.fighters[i].move, '')
    assert.equal(game.fighters[i].hp, 100, 'dash immunity must include the final movement frame')
  }
})

test('slam launches grounded opponents, a timed jump clears it, holding jump cannot auto-repeat', () => {
  for (const jump of [false, true]) {
    const game = newMatch()
    const [a, b] = game.fighters
    a.x = -1.6
    b.x = 1.6
    const dodge = { ...blank(), jump }
    step(game, [action('slam'), dodge])
    advance(game, 31, [blank(), dodge])
    assert.ok(game.events.some((e) => e.type === 'wave'))
    assert.equal(b.hp, jump ? 100 : 72)
    if (!jump) assert.ok(b.vy > 0)
    advance(game, 125, [blank(), dodge])
    assert.equal(b.y, 0)
    assert.equal(game.events.filter((e) => e.type === 'jump').length, Number(jump))
  }
})

test('simultaneous knockouts are a draw, while the clock awards a health lead', () => {
  const game = newMatch()
  for (const p of game.fighters) p.hp = 11
  step(game, [action('punch'), action('punch')])
  advance(game, 10)
  assert.deepEqual(
    game.fighters.map((p) => p.hp),
    [0, 0]
  )
  assert.equal(game.winner, -1)
  assert.deepEqual(game.score, [0, 0])
  assert.equal(game.mode, 'break')
  const timed = newMatch()
  timed.mode = 'play'
  timed.remaining = DT
  timed.fighters[0].hp = 90
  step(timed, idle)
  assert.equal(timed.winner, 1)
  assert.deepEqual(timed.score, [0, 1])
})

test('two wins finish a match, between rounds fighters reset and the score survives', () => {
  const game = newMatch()
  for (let n = 1; n <= 2; n++) {
    game.fighters[1].hp = 1
    step(game, [action('punch'), blank()])
    advance(game, Math.ceil((MOVES.punch.duration * MOVES.punch.hits[0]) / DT) - 1)
    assert.equal(game.mode, 'break')
    assert.equal(game.winner, 0)
    assert.equal(game.fighters[1].hp, 0)
    assert.deepEqual(game.score, [n, 0])
    finishPhase(game, 2)
    if (n === 1) {
      assert.equal(game.mode, 'count')
      assert.equal(game.round, 2)
      assert.equal(game.remaining, 90)
      assert.equal(game.winner, -1)
      assert.deepEqual(game.score, [1, 0])
      assert.deepEqual(game.fighters, newMatch().fighters)
      assert.equal(game.stop, 0)
      finishPhase(game, 2)
      assert.equal(game.mode, 'play')
    }
  }
  assert.equal(game.mode, 'over')
  const final = structuredClone(game)
  advance(game, 120, [action('punch'), action('slam')])
  assert.deepEqual(game, final)
})

const select = (gear) => ({ ...blank(), gear })

test('only integer form selections are accepted and clients cannot set timers or multipliers', () => {
  for (const gear of [null, true, '4', 2.5, 5, -1, [2], { level: 4 }, Infinity, NaN]) {
    assert.deepEqual(readInput({ gear, gearTime: 250, speed: 9 }), blank())
  }
  for (let gear = 1; gear <= 4; gear++) {
    assert.deepEqual(readInput({ gear, gearCooldown: 0, queuedGear: 4, gearPulse: 5 }), select(gear))
  }
})

test('countdown accepts both players’ choices without consuming the boost, pulse fades in 0.6s', () => {
  const game = newMatch(true)
  step(game, [select(4), select(2)])
  assert.deepEqual(
    game.fighters.map((p) => p.gear),
    [4, 2]
  )
  assert.deepEqual(
    game.events.map(({ type, i, value }) => [type, i, value]),
    [
      ['gear', 0, 4],
      ['gear', 1, 2],
    ]
  )
  assert.ok(game.fighters.every((p) => p.gearTime === 12 && p.gearPulse === 1))
  advance(game, 35)
  assert.ok(game.fighters.every((p) => p.gearPulse > 0 && p.gearPulse < 0.03))
  step(game, idle)
  assert.ok(game.fighters.every((p) => p.gearPulse === 0))
  advance(game, 144)
  if (game.mode === 'count') step(game, idle)
  assert.equal(game.mode, 'play')
  assert.ok(game.fighters.every((p) => p.gearTime === 12))
  advance(game, 60)
  assert.ok(game.fighters.every((p) => Math.abs(p.gearTime - 11) < 1e-8))
})

test('the last buffered selection wins after 0.45s and no switch extends the shared 12s', () => {
  const game = newMatch()
  const p = game.fighters[0]
  step(game, [select(2), blank()])
  assert.equal(game.mode, 'play')
  assert.equal(p.gear, 2)
  step(game, [select(3), blank()])
  step(game, [select(4), blank()])
  advance(game, 24)
  assert.equal(p.gear, 2)
  step(game, idle)
  assert.equal(p.gear, 4)
  assert.equal(p.gearPulse, 1)
  assert.ok(Math.abs(p.gearTime - 11.55) < 1e-8)
  advance(game, 692, [select(4), blank()])
  assert.equal(p.gear, 4)
  assert.ok(p.gearTime > 0 && p.gearTime < 0.017)
  step(game, [select(3), blank()])
  assert.equal(p.gear, 1)
  assert.equal(p.gearTime, 0)
  assert.equal(p.gearCooldown, 5)
  assert.equal(p.gearPulse, 1)
  assert.deepEqual(
    game.events.map((e) => e.value),
    [2, 4, 1]
  )
})

test('manual cancellation recharges for exactly 5s, rejected taps never revive later', () => {
  const game = newMatch()
  const p = game.fighters[0]
  step(game, [select(3), blank()])
  step(game, [select(1), blank()])
  assert.equal(p.gear, 1)
  assert.equal(p.gearCooldown, 5)
  advance(game, 299, [select(4), blank()])
  assert.equal(p.gear, 1)
  assert.ok(p.gearCooldown > 0)
  step(game, idle)
  assert.equal(p.gearCooldown, 0)
  assert.equal(p.gear, 1)
  step(game, [select(2), blank()])
  assert.equal(p.gear, 2)
  assert.equal(p.gearTime, 12)
})

test('form stats change speed, cooldown, startup, strike reach, slam force and flurry damage', () => {
  function strike(gear, move, distance = 3) {
    const game = newMatch()
    const [a, b] = game.fighters
    a.x = -distance / 2
    b.x = distance / 2
    a.z = b.z = 0
    step(game, [action(move, { gear }), blank()])
    const cooldown = a.cooldown[Object.keys(MOVES).indexOf(move)]
    const reach = a.reach
    advance(game, 105)
    const hits = game.events.filter((e) => e.type === 'hit')
    return { damage: 100 - b.hp, firstHit: hits[0]?.tick, cooldown, reach, hits: hits.length }
  }
  const forms = [1, 2, 3, 4]
  const punches = forms.map((gear) => strike(gear, 'punch'))
  assert.deepEqual(
    punches.map((p) => p.damage),
    [11, 11, 19, 15]
  )
  assert.ok(punches[1].firstHit < punches[0].firstHit && punches[1].cooldown < punches[0].cooldown)
  assert.ok(punches[2].firstHit > punches[0].firstHit)
  assert.ok(punches[3].firstHit < punches[0].firstHit && punches[3].cooldown < punches[0].cooldown)
  assert.equal(strike(1, 'punch', 9).damage, 0)
  assert.equal(strike(3, 'punch', 9).damage, 19)
  assert.equal(strike(3, 'punch', 9).reach, 9)
  assert.deepEqual(
    forms.map((gear) => strike(gear, 'slam').damage),
    [28, 28, 42, 36]
  )
  const flurries = forms.map((gear) => strike(gear, 'flurry'))
  assert.ok(flurries.every((f) => f.hits === 5))
  assert.deepEqual(
    flurries.map((f) => f.damage),
    [25, 25, 30, 40]
  )
  for (const gear of forms) {
    const game = newMatch()
    const p = game.fighters[0]
    const start = p.x
    step(game, [{ ...select(gear), x: 1 }, blank()])
    assert.ok(Math.abs(p.x - start - DT * 5.9 * GEARS[gear].speed) < 1e-8)
  }
})

test('attacks keep their starting stats across a switch and hit-stop buffers no stale form', () => {
  const game = newMatch()
  const [a, b] = game.fighters
  step(game, [action('punch'), blank()])
  step(game, [select(3), blank()])
  assert.equal(a.moveGear, 1)
  assert.equal(a.gear, 3)
  advance(game, 8)
  assert.equal(b.hp, 89)
  assert.ok(game.stop > 0)
  const time = a.gearTime
  step(game, [blank(), select(4)])
  assert.equal(b.gear, 4)
  assert.equal(a.gearTime, time)
  assert.equal(b.gearTime, 12)
  advance(game, 2)
  game.remaining = DT
  step(game, idle)
  finishPhase(game, 2)
  assert.deepEqual(game.fighters, newMatch().fighters)
})

test('the practice opponent waits at least six active seconds between round start and boosting', () => {
  const game = newMatch()
  game.mode = 'play'
  const bot = makeBot()
  assert.equal(bot(game).gear, 0)
  game.remaining = 84.01
  assert.equal(bot(game).gear, 0)
  game.remaining = 79.99
  const choice = bot(game)
  assert.ok([2, 3, 4].includes(choice.gear))
  step(game, [blank(), choice])
  assert.equal(game.fighters[1].gear, choice.gear)
  assert.equal(bot(game).gear, 0)
})
