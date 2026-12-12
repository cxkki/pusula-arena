import test from 'node:test'
import assert from 'node:assert/strict'
import { KITS, moveKit } from '../src/kits.js'
import { ROSTER } from '../src/roster.js'
import { DT, MOVES, newMatch, newRaid, step, readInput, blank } from '../src/rules.js'

const cmd = (action, other = {}) => ({ ...blank(), action, ...other })
function arena(id, distance = 3, foe = 'atlas') {
  const game = newMatch(false, [id, foe])
  const [a, b] = game.fighters
  a.x = -distance / 2
  b.x = distance / 2
  a.z = b.z = 0
  return game
}
function run(s, ticks, input = blank(), opponent = blank()) {
  for (let n = 0; n < ticks; n++) step(s, [input, opponent])
}
function start(s, move) {
  run(s, 1, cmd(move))
}
function impacts(s) {
  return s.events.filter((e) => e.type === 'hit')
}
function firstHit(id, move, distance = 3) {
  const s = arena(id, distance)
  start(s, move)
  for (let n = 0; n < 120 && !impacts(s).length; n++) run(s, 1)
  assert.ok(impacts(s).length, id + ' ' + move)
  return s
}

test('all captains have complete, distinct kits behind the same four input slots', () => {
  assert.deepEqual(
    Object.keys(KITS),
    ROSTER.map((p) => p.id)
  )
  assert.equal(new Set(ROSTER.map((p) => KITS[p.id].punch.style)).size, 15)
  const signatures = new Set()
  for (const { id } of ROSTER) {
    const signature = []
    for (const key of Object.keys(MOVES)) {
      const m = moveKit(id, key)
      assert.equal(m.cost, MOVES[key].cost)
      assert.ok(m.duration > 0 && m.cd >= m.duration)
      assert.ok(m.hits.every((t, i) => t > (m.hits[i - 1] ?? 0) && t <= 1))
      if (key !== 'dash') {
        assert.ok(m.damage > 0 && m.range > 0 && m.hits.length)
        const game = arena(id)
        start(game, key)
        assert.equal(game.fighters[0].cooldown[Object.keys(MOVES).indexOf(key)], m.cd)
        run(game, 155)
        const hits = impacts(game)
        assert.ok(hits.length, id + ' ' + key)
        assert.ok(hits.every((hit) => hit.source === 0 && hit.i === 1))
        signature.push([hits.map((hit) => [hit.tick, hit.value]), game.fighters[1].hp])
      }
    }
    signatures.add(JSON.stringify(signature))
  }
  assert.equal(signatures.size, 15, 'all timing and damage profiles should differ in play')
  assert.deepEqual(readInput({ action: 'beam', shield: 999, burn: 7, orbs: [{}] }), blank())
  assert.equal(moveKit('piko', 'constructor'), undefined)
})

test('Atlas, Kor and Lale keep the shared opening distance, damage and points', () => {
  for (const id of ['atlas', 'kor', 'lale']) {
    const s = firstHit(id, 'punch', 7.6)
    assert.equal(s.fighters[1].hp, 89)
    assert.equal(s.tick, 10)
    assert.deepEqual(s.points, [110, 0])
    run(s, 120)
    assert.equal(s.fighters[1].hp, 89)
  }
})

test('Kor burns over time with no duplicate combo awards, and a burn can end the round once', () => {
  const s = firstHit('kor', 'slam')
  const [a, b] = s.fighters
  assert.equal(b.burn, 1.5)
  run(s, 108)
  assert.equal(b.burn, 0)
  assert.equal(b.hp, 66)
  assert.equal(s.points[0], 340)
  assert.equal(a.combo, 0)
  const final = arena('kor')
  final.fighters[1].hp = 31
  start(final, 'slam')
  run(final, 145)
  assert.equal(final.mode, 'break')
  assert.equal(final.points[0], 310 + 100 + 250)
})

test('prism, petals and flare change energy and health within bounds', () => {
  const mira = arena('mira')
  mira.fighters[0].energy = 20
  start(mira, 'punch')
  run(mira, 10)
  assert.ok(mira.fighters[0].energy > 23)
  const lale = arena('lale')
  lale.fighters[0].hp = 95
  start(lale, 'slam')
  run(lale, 60)
  assert.equal(lale.fighters[0].hp, 100)
  const kizil = firstHit('kizil', 'slam')
  assert.equal(kizil.fighters[1].energy, 82)
})

test('simultaneous fatal blooms do not favor a player slot', () => {
  const game = arena('lale', 3, 'lale')
  for (const p of game.fighters) p.hp = 19
  run(game, 1, cmd('slam'), cmd('slam'))
  run(game, 48)
  assert.deepEqual(
    game.fighters.map((p) => p.hp),
    [0, 0]
  )
  assert.equal(game.winner, -1)
  assert.equal(game.mode, 'break')
})

test('tide pushes, kelp pulls, stone staggers, frost slows and mist dodges', () => {
  assert.ok(firstHit('bora', 'punch').fighters[1].vx > 8)
  assert.ok(firstHit('yosun', 'punch').fighters[1].vx < 0)
  assert.ok(firstHit('kaya', 'punch').fighters[1].hurt > 0.18)
  const ice = firstHit('ayaz', 'punch')
  const victim = ice.fighters[1]
  run(ice, 16)
  const startZ = victim.z
  run(ice, 6, blank(), cmd('', { z: 1 }))
  assert.ok(victim.z - startZ > 0 && victim.z - startZ < 5.9 * DT * 5)
  run(ice, 50)
  assert.equal(victim.slow, 0)
  const mist = arena('sis')
  run(mist, 1, cmd('flurry'), cmd('punch'))
  run(mist, 18)
  assert.equal(mist.fighters[0].hp, 100)
  assert.equal(mist.fighters[0].veil, 0)
})

test('temporary shields absorb damage without awarding blocked points, then expire', () => {
  for (const id of ['resif', 'volta']) {
    const s = arena(id)
    const p = s.fighters[0]
    run(s, 1, cmd('slam'), cmd('punch'))
    const shield = p.shield
    assert.ok(shield > 0)
    run(s, 12)
    const loss = Math.max(0, 11 - shield)
    assert.equal(p.hp, p.maxHp - loss)
    assert.equal(s.points[1], loss * 10)
    run(s, 210)
    assert.equal(p.shield, 0)
    assert.ok(s.fighters[1].hp < 100)
  }
})

test('Piko seeds travel at a finite speed, can miss, and vines spread outward', () => {
  const s = arena('piko', 8)
  start(s, 'punch')
  run(s, 10)
  assert.equal(s.orbs.length, 1)
  assert.equal(s.fighters[1].hp, 100)
  const [seed] = s.orbs
  const x = seed.x
  run(s, 1)
  assert.ok(seed.x > x)
  const replay = structuredClone(s)
  run(s, 42, blank(), cmd('', { z: 1 }))
  run(replay, 42)
  assert.equal(s.orbs.length, 0)
  assert.equal(s.fighters[1].hp, 100)
  assert.equal(replay.fighters[1].hp, 88)
  assert.equal(replay.orbs.length, 0)
  const near = firstHit('piko', 'slam', 2),
    far = firstHit('piko', 'slam', 6)
  assert.ok(near.tick < far.tick && near.fighters[1].slow > 0)
  run(near, 105)
  assert.equal(impacts(near).length, 3)
})

test('Runa sweeps a cone, Volta pierces a lane and Fırtına chains to nearby targets', () => {
  for (const [id, x, z, count] of [
    ['runa', 4, 2.4, 2],
    ['runa', -4, 0, 1],
    ['volta', 5, 0, 2],
    ['volta', 5, 2, 1],
    ['firtina', 3, 2, 2],
    ['firtina', 3, 4, 1],
  ]) {
    const s = newRaid(id)
    const [player, foe] = s.fighters
    player.x = player.z = foe.z = 0
    foe.x = 2.5
    foe.think = 10
    s.fighters.push({ ...structuredClone(foe), x, z })
    start(s, 'punch')
    run(s, 35)
    assert.equal(impacts(s).length, count, id)
  }
  for (const [id, move, count] of [
    ['runa', 'flurry', 3],
    ['runa', 'slam', 4],
    ['volta', 'flurry', 6],
    ['piko', 'flurry', 4],
  ]) {
    const s = arena(id)
    start(s, move)
    run(s, 150)
    assert.equal(impacts(s).length, count, id + ' ' + move)
  }
})

test('Mira can still finish all waves on easy with the browser smoke-test controls', () => {
  const game = newRaid('mira')
  const phases = new Set()
  for (let n = 0; n < 5100 && game.mode !== 'over'; n++) {
    const p = game.fighters[0]
    const gear = game.mode === 'play' && game.tick % 6 === 0 && p.gear === 1 && !p.gearCooldown ? 4 : 0
    step(game, [cmd('punch', { gear })], 0.68)
    if (game.round === 6) phases.add(game.fighters[1].bossPhase)
  }
  assert.equal(game.winner, 0)
  assert.equal(game.mode, 'over')
  assert.equal(game.kills, 11)
  assert.ok(game.points[0] > 10000)
  assert.deepEqual([...phases], [1, 2, 3])
})
