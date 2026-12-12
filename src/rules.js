// The same fixed-step rules run locally in practice and on the server for duels.
import { BY_ID, validId } from './roster.js'
import { KITS, MOVES, moveKit } from './kits.js'
export { MOVES }

export const DT = 1 / 60
export const LIMIT = 7.25
const moveKeys = Object.keys(MOVES)

// Multipliers relative to MOVES. Speed affects movement, duration affects attack
// windup and recovery, cooldown affects every move. Dash immunity always lasts
// 0.23 seconds. Reach also scales hit width, and damage rounds per hit.
export const GEARS = {
  1: { speed: 1, duration: 1, cooldown: 1, reach: 1, punch: 1, slam: 1, flurry: 1 },
  2: { speed: 1.42, duration: 0.73, cooldown: 0.74, reach: 1, punch: 1, slam: 1, flurry: 1 },
  3: { speed: 0.9, duration: 1.2, cooldown: 1.13, reach: 1.26, punch: 1.73, slam: 1.5, flurry: 1.2 },
  4: { speed: 1.23, duration: 0.82, cooldown: 0.85, reach: 1.13, punch: 1.36, slam: 1.29, flurry: 1.6 },
}
export const GEAR_DURATION = 12
export const GEAR_RECHARGE = 5
const GEAR_SWITCH = 0.45
const validGear = (n) => Number.isInteger(n) && n >= 1 && n <= 4
const decay = (time, dt = DT) => (time <= dt + 1e-9 ? 0 : time - dt)
const moveDuration = (p) =>
  moveKit(p.id, p.move).duration *
  (p.move === 'dash' ? 1 : GEARS[p.moveGear].duration) *
  (p.move === 'punch' ? (BY_ID[p.id].punchTime ?? 1) : 1)
const moveRange = (p) =>
  moveKit(p.id, p.move).range * GEARS[p.moveGear].reach * (p.move === 'punch' ? (BY_ID[p.id].reach ?? 1) : 1)

const clamp = (x, lo, hi) => Math.min(hi, Math.max(x, lo))
function fighter(i, selection) {
  const id = validId(selection) ? selection : i ? 'kor' : 'atlas'
  const maxHp = BY_ID[id].hp ?? 100
  return {
    id,
    maxHp,
    target: i ? 0 : 1,
    bossPhase: 0,
    x: i ? 3.15 : -3.15,
    z: i ? -0.28 : 0.28,
    y: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    dx: 0,
    dz: 0,
    hp: maxHp,
    energy: 100,
    gear: 1,
    gearTime: 0,
    gearCooldown: 0,
    gearPulse: 0,
    gearSwitch: 0,
    burn: 0,
    burnTick: 0,
    burnSource: -1,
    slow: 0,
    veil: 0,
    shield: 0,
    shieldTime: 0,
    queuedGear: 0,
    moveGear: 1,
    hurt: 0,
    speed: 0,
    move: '',
    phase: 0,
    reach: 0,
    cooldown: [0, 0, 0, 0],
    combo: 0,
    chain: 0,
    dir: i ? 1 : -1,
    jumping: false,
  }
}
export function newMatch(online = false, ids = ['atlas', 'kor']) {
  return {
    fighters: [fighter(0, ids?.[0]), fighter(1, ids?.[1])],
    score: [0, 0],
    points: [0, 0],
    round: 1,
    remaining: 90,
    mode: online ? 'count' : 'ready',
    delay: online ? 3 : 0,
    winner: -1,
    tick: 0,
    stop: 0,
    serial: 0,
    events: [],
    orbs: [],
    orbId: 0,
  }
}

export const RAID_WAVES = [
  ['kor'],
  ['mira', 'bora'],
  ['lale', 'kaya'],
  ['yosun', 'ayaz'],
  ['kizil', 'sis', 'resif'],
  ['firtina'],
]

const spawnPoints = [
  [[3.15, -0.28]],
  [
    [2.55, -1.08],
    [3.8, 1.1],
  ],
  [
    [1.32, 0.11],
    [3.55, -1.65],
    [4.83, 1.56],
  ],
]

function spawnWave(s) {
  const old = s.fighters[0]
  const player = fighter(0, old.id)
  player.hp = Math.min(player.maxHp, old.hp + 30)
  const wave = RAID_WAVES[s.round - 1]
  const boss = s.round === RAID_WAVES.length
  const enemies = wave.map((id, j) => {
    const p = fighter(j + 1, id === player.id && !boss ? 'atlas' : id)
    const [x, z] = spawnPoints[wave.length - 1][j]
    p.x = x
    p.z = z
    p.maxHp = p.hp = Math.round(p.maxHp * [0.62, 0.64, 0.7, 0.76, 0.66, 2.1][s.round - 1])
    p.bossPhase = boss ? 1 : 0
    p.think = 1.18 + j * 0.58
    p.sequence = 0
    return p
  })
  s.fighters = [player, ...enemies]
  s.enemyDelay = 0
}

export function newRaid(id = 'atlas') {
  const s = newMatch(false, [id, 'kor'])
  s.raid = true
  s.kills = 0
  spawnWave(s)
  return s
}

function emit(s, type, i, value = 0, combo = 0, source) {
  const event = { id: ++s.serial, type, i, value, combo, tick: s.tick }
  if (source !== undefined) event.source = source
  s.events.push(event)
  if (s.events.length > 12) s.events.shift()
}
export const blank = () => ({ x: 0, z: 0, jump: false, action: '', gear: 0 })
export function readInput(raw) {
  if (!raw || typeof raw !== 'object') return blank()
  return {
    x: Number.isFinite(raw.x) ? clamp(raw.x, -1, 1) : 0,
    z: Number.isFinite(raw.z) ? clamp(raw.z, -1, 1) : 0,
    jump: raw.jump === true,
    action: typeof raw.action === 'string' && Object.hasOwn(MOVES, raw.action) ? raw.action : '',
    gear: validGear(raw.gear) ? raw.gear : 0,
  }
}

function updateGear(s, i, request) {
  const p = s.fighters[i]
  p.gearPulse = decay(p.gearPulse, DT / 0.6)
  p.gearSwitch = decay(p.gearSwitch)
  // Both players can choose a form during countdown without spending combat time.
  if (s.mode === 'play' && !s.stop) {
    p.gearTime = decay(p.gearTime)
    p.gearCooldown = decay(p.gearCooldown)
  }
  if (p.gearCooldown) return
  if (validGear(request)) p.queuedGear = request
  if (p.gear !== 1 && !p.gearTime) p.queuedGear = 1
  const next = p.queuedGear
  if (!next || (next !== 1 && p.gearSwitch)) return
  p.queuedGear = 0
  if (next === p.gear) return
  if (next === 1) {
    p.gearTime = 0
    p.gearCooldown = GEAR_RECHARGE
  } else if (p.gear === 1) {
    p.gearTime = GEAR_DURATION
  }
  p.gear = next
  p.gearPulse = 1
  p.gearSwitch = next === 1 ? 0 : GEAR_SWITCH
  emit(s, 'gear', i, next)
}

function constrain(p) {
  let r = Math.hypot(p.x, p.z)
  if (r > LIMIT) {
    p.x *= LIMIT / r
    p.z *= LIMIT / r
  }
}
function control(s, i, input) {
  const p = s.fighters[i],
    other = s.fighters[p.target],
    trait = BY_ID[p.id]
  p.hurt = Math.max(0, p.hurt - DT)
  p.chain = Math.max(0, p.chain - DT)
  if (p.chain === 0) p.combo = 0
  for (let k = 0; k < 4; k++) p.cooldown[k] = Math.max(0, p.cooldown[k] - DT)
  if (!p.move) p.energy = Math.min(100, p.energy + 16 * DT * (trait.regen ?? 1))
  const m = moveKit(p.id, input.action),
    idx = moveKeys.indexOf(input.action),
    gear = GEARS[p.gear]
  const dx = other.x - p.x,
    dz = other.z - p.z,
    d = Math.max(0.001, Math.hypot(dx, dz))
  const len = Math.hypot(input.x, input.z)
  let u = input.x / Math.max(1, len),
    v = input.z / Math.max(1, len)
  if (!p.move && p.hurt <= 0.06 && m && !p.cooldown[idx] && p.energy >= m.cost) {
    p.move = input.action
    // Lock the move's stats so switching mid-windup cannot combine the
    // fastest startup with the heaviest damage on the same attack.
    p.moveGear = p.gear
    p.phase = 0
    p.energy -= m.cost
    p.cooldown[idx] = m.cd * gear.cooldown
    const evade = p.move === 'dash' && len > 0.05
    p.dx = evade ? u / len : dx / d
    p.dz = evade ? v / len : dz / d
    if (p.move === 'dash' && !evade && d < 3) {
      p.dx *= -1
      p.dz *= -1
    }
    p.reach = Math.min(d, moveRange(p))
    if (m.effect === 'barrier' || m.effect === 'shell') {
      p.shield = Math.max(p.shield, m.effect === 'barrier' ? 14 : 7)
      p.shieldTime = m.effect === 'barrier' ? 3 : 2.2
    }
    if (m.effect === 'veil') p.veil = 0.24
    emit(s, p.move, i)
  }
  if (input.jump && !p.jumping && p.y === 0 && !p.hurt && !p.move) {
    p.vy = 9.5 * (trait.jump ?? 1)
    emit(s, 'jump', i)
  }
  p.jumping = input.jump
  p.vy -= 24 * DT
  p.y = Math.max(0, p.y + p.vy * DT)
  if (!p.y) p.vy = 0
  let speed = (p.hurt ? 0 : p.move ? 1.25 : 5.9 * (trait.run ?? 1)) * gear.speed * (p.slow ? 0.62 : 1)
  const dash = p.move === 'dash'
  if (dash) {
    u = p.dx
    v = p.dz
    speed = 16.5 * GEARS[p.moveGear].speed * (trait.dash ?? 1)
  }
  if (p.move === 'flurry' && d > 2.6 && p.phase < 0.48 && !p.hurt && !['piko', 'volta'].includes(p.id)) {
    p.x += (dx / d) * 2.5 * DT
    p.z += (dz / d) * 2.5 * DT
  }
  p.speed = Math.min(1, (Math.hypot(u, v) * speed) / 5.9)
  p.x += (u * speed + p.vx) * DT
  p.z += (v * speed + p.vz) * DT
  p.vx *= 0.895
  p.vz *= 0.895
  constrain(p)
}
const dodging = (p) => p.move === 'dash' || p.veil > 0
const damageScale = (s, i) => (s.raid && i ? (s.fighters[i].bossPhase ? 0.67 : 0.46) : 1)

// Seeds have an independent lifetime. A target can change direction, jump,
// dash through them, or leave the lane after the caster has recovered.
function moveSeeds(s, hits) {
  for (let j = s.orbs.length - 1; j >= 0; j--) {
    const seed = s.orbs[j]
    const distance = Math.min(22 * DT, seed.left)
    seed.x += distance * seed.dx
    seed.z += distance * seed.dz
    seed.left -= distance
    for (let target = 0; target < s.fighters.length; target++) {
      const q = s.fighters[target]
      if (target === seed.i || (s.raid && seed.i && target) || !q.hp || dodging(q)) continue
      if (Math.abs(q.y + 1.15 - seed.y) > 1 || Math.hypot(q.x - seed.x, q.z - seed.z) > 0.72) continue
      hits.push({
        i: seed.i,
        target,
        damage: seed.damage,
        ux: seed.dx,
        uz: seed.dz,
        power: seed.power * (BY_ID[q.id].recoil ?? 1),
        move: seed.move,
      })
      seed.left = 0
      break
    }
    if (seed.left <= 0) s.orbs.splice(j, 1)
  }
}

function tickStatus(s, target, hits) {
  const p = s.fighters[target]
  p.veil = decay(p.veil)
  p.slow = decay(p.slow)
  p.shieldTime = decay(p.shieldTime)
  if (!p.shieldTime) p.shield = 0
  if (!p.burn) return
  p.burn = decay(p.burn)
  p.burnTick = decay(p.burnTick)
  if (p.burnTick === 0) {
    const i = p.burnSource
    hits.push({ i, target, damage: Math.round(2 * damageScale(s, i)), effect: 'emberTick' })
    p.burnTick = p.burn ? 0.5 : 0
  }
  if (!p.burn) p.burnSource = -1
}

function attack(s, i, hits) {
  const p = s.fighters[i],
    q = s.fighters[p.target],
    m = moveKit(p.id, p.move)
  if (!m) return
  const gear = GEARS[p.moveGear],
    trait = BY_ID[p.id],
    range = moveRange(p)
  const before = p.phase
  p.phase += DT / moveDuration(p)
  const x = q.x - p.x,
    z = q.z - p.z,
    d = Math.hypot(x, z) || 0.001
  if (p.move === 'flurry' || (p.move === 'punch' && p.phase < 0.25)) {
    p.reach = Math.min(d, range)
    if (p.move === 'flurry') {
      p.dx = x / d
      p.dz = z / d
    }
  }
  for (const [index, point] of m.hits.entries()) {
    if (before >= point || p.phase < point) continue
    const slam = p.move === 'slam',
      last = index === m.hits.length - 1
    if (slam) emit(s, 'wave', i)
    let power = p.move === 'flurry' ? (last ? 12 : 1.2) : (slam ? 20 : 8) * gear.reach
    if (m.effect === 'surge') power *= 1.65
    if (m.effect === 'pull') power = slam ? -13 : -7
    if (m.effect === 'vortex' && !last) power = -6
    if (m.effect === 'vines' && !last) power = 0
    const raw =
      m.damage * gear[p.move] * (slam ? (trait.slam ?? 1) : 1) +
      (p.move === 'flurry' ? (trait.flurryBonus ?? 0) : 0)
    const damage = Math.round(raw * damageScale(s, i))
    if (m.effect === 'seed') {
      s.orbs.push({
        id: ++s.orbId,
        i,
        x: p.x,
        y: p.y + 1.15,
        z: p.z,
        dx: p.dx,
        dz: p.dz,
        move: p.move,
        gear: p.moveGear,
        left: range,
        damage,
        power,
      })
      continue
    }
    const reach = m.effect === 'vines' ? range * [0.46, 0.75, 1][index] : range
    // Crew members only target slot zero. Player sweeps cover a cone,
    // beams pierce a narrow lane and storm arcs branch off one valid hit.
    const area = s.raid && i === 0 && (slam || m.sweep || m.effect === 'beam')
    const end = area ? s.fighters.length : p.target + 1
    for (let target = area ? 1 : p.target; target < end; target++) {
      const victim = s.fighters[target]
      if (!victim.hp || dodging(victim)) continue
      const dx = victim.x - p.x,
        dz = victim.z - p.z,
        distance = Math.hypot(dx, dz) || 0.001
      const forward = dx * p.dx + dz * p.dz
      const aimed =
        slam ||
        (m.sweep
          ? forward > 0.33 * distance
          : forward > 0 && Math.abs(dz * p.dx - dx * p.dz) < (m.effect === 'beam' ? 0.85 : 1.02) * gear.reach)
      if (!aimed || distance > reach + 0.16) continue
      if (slam ? victim.y > 0.7 : Math.abs(victim.y - p.y) > 1.16) continue
      hits.push({
        i,
        target,
        damage,
        power: power * (BY_ID[victim.id].recoil ?? 1),
        ux: dx / distance,
        uz: dz / distance,
        slam: slam && last,
        move: p.move,
        effect: m.effect,
      })
      if (m.effect === 'chain' && s.raid && !i) {
        for (let k = 1; k < s.fighters.length; k++) {
          const other = s.fighters[k]
          if (
            k === target ||
            !other.hp ||
            dodging(other) ||
            Math.hypot(other.x - victim.x, other.z - victim.z) > 3.1
          )
            continue
          hits.push({ i, target: k, damage: Math.round(damage * 0.5), power: 0, ux: 0, uz: 0, effect: 'arc' })
        }
      }
    }
  }
}

function resolveHits(s, hits) {
  let blooms
  for (const { i, target, damage, power, ux, uz, slam, move, effect } of hits) {
    const p = s.fighters[i],
      q = s.fighters[target]
    if (!q.hp) continue
    const absorbed = Math.min(q.shield, damage)
    q.shield -= absorbed
    if (!q.shield) q.shieldTime = 0
    const dealt = Math.min(q.hp, damage - absorbed)
    if (!dealt) continue
    q.hp -= dealt
    const direct = effect !== 'emberTick'
    if (direct) {
      q.hurt = effect === 'stagger' ? (slam ? 0.52 : 0.29) : slam ? 0.34 : 0.18
      q.vx = ux * power
      q.vz = uz * power
      if (slam) q.vy = effect === 'lift' ? 8.5 : 5.8
      if (effect === 'burn') {
        q.burn = 1.5
        q.burnTick = 0.5
        q.burnSource = i
      }
      if (effect === 'chill' || effect === 'vines') q.slow = slam ? 2 : 0.72
      if (effect === 'focus') p.energy = Math.min(100, p.energy + (slam ? 8 : 3))
      if (effect === 'drain') q.energy = Math.max(0, q.energy - (slam ? 18 : 4))
      if (effect === 'bloom') {
        blooms ??= new Map()
        blooms.set(p, move === 'slam' ? 9 : 2)
      }
      p.combo++
      p.chain = 1.3
      s.stop = Math.max(s.stop, slam ? 5 : damage > 5 ? 2 : 1)
    }
    // Damage over time and shields cannot farm extra combo points.
    const side = s.raid && i ? 1 : i
    s.points[side] += dealt * 10 + (direct ? (p.combo - 1) * 5 : 0) + (q.hp === 0 ? 100 : 0)
    emit(s, 'hit', target, dealt, p.combo, i)
    if (s.raid && !q.hp) {
      if (target !== 0) s.kills++
      q.speed = q.y = q.vy = q.phase = q.gearPulse = q.burn = q.slow = q.veil = 0
      q.move = ''
    }
  }
  // Resolve healing once per contact frame, after all simultaneous impacts.
  // A fatal exchange stays a draw regardless of which player acts first.
  if (blooms)
    for (const [p, amount] of blooms) {
      if (p.hp) p.hp = Math.min(p.maxHp, p.hp + amount)
    }
}

function lockOn(s) {
  const p = s.fighters[0]
  let nearest = Infinity
  for (let j = 1; j < s.fighters.length; j++) {
    const enemy = s.fighters[j]
    if (!enemy.hp) continue
    const distance = (enemy.x - p.x) ** 2 + (enemy.z - p.z) ** 2
    if (distance < nearest) {
      p.target = j
      nearest = distance
    }
  }
}

// Attack timing is staggered across the party. Use the fixed simulation clock
// rather than timers so a pause, hit stop or dropped video frame is harmless.
function raidCommand(s, i, level) {
  const a = blank(),
    p = s.fighters[i],
    target = s.fighters[0]
  if (!p.hp) return a
  const x = target.x - p.x,
    z = target.z - p.z,
    d = Math.hypot(x, z) || 0.001
  const boss = p.bossPhase !== 0
  p.think = decay(p.think, DT * level)
  if (boss) {
    // Fırtına opens at long range, moves into heavy ground slams at 2/3
    // health and closes with fast flurries in the final third.
    const phase = p.hp * 3 <= p.maxHp ? 3 : p.hp * 3 <= p.maxHp * 2 ? 2 : 1
    if (phase > p.bossPhase) {
      p.bossPhase = phase
      p.think = 0.36
      p.sequence = 0
    }
    if (phase >= 2 && p.gear !== phase + 1 && !p.gearCooldown) a.gear = phase + 1
  } else if (s.round >= 3 && p.sequence === 3 && p.gear === 1 && !p.gearCooldown) {
    a.gear = (i + s.round) % 2 ? 2 : 3
  }
  const ranged = boss ? p.bossPhase === 1 : ['ayaz', 'lale', 'sis'].includes(p.id)
  const spacing = ranged ? 4.7 : 2.15 + 0.22 * (i % 3)
  const closing = clamp((d - spacing) * 0.49, -0.22, boss ? 0.76 : 0.55)
  const side = i % 2 ? -1 : 1
  const orbit = side * Math.sin((90 - s.remaining) * 1.35 + i) * (ranged ? 0.39 : 0.17)
  a.x = (x * closing - z * orbit) / d
  a.z = (z * closing + x * orbit) / d
  if (p.move || p.hurt) return a
  if (level > 1 && i === target.target && target.move === 'slam' && target.phase < 0.22 && d < 4.75) {
    a.jump = true
    return a
  }
  if (p.think > 0 || s.enemyDelay > 0) return a

  const turn = p.sequence % 3
  const heavy = p.bossPhase === 2 || ['kaya', 'kizil', 'resif'].includes(p.id)
  const rapid = p.bossPhase === 3 || ['mira', 'yosun'].includes(p.id)
  const kit = KITS[p.id]
  if (d > kit.punch.range * (BY_ID[p.id].reach ?? 1) - 0.15) {
    if (p.cooldown[3] || p.energy < MOVES.dash.cost || s.round === 1) return a
    a.action = 'dash'
  } else if (
    d < (p.bossPhase === 2 ? 5.3 : 3.8) &&
    !p.cooldown[2] &&
    p.energy >= kit.slam.cost &&
    (heavy || turn === 2)
  ) {
    a.action = 'slam'
  } else if (
    d < (p.bossPhase === 3 ? 6.35 : 5.2) &&
    !p.cooldown[1] &&
    p.energy >= kit.flurry.cost &&
    (rapid || turn === 1)
  ) {
    a.action = 'flurry'
  } else if (!p.cooldown[0]) {
    a.action = 'punch'
  } else return a
  p.sequence++
  p.think = boss ? 1.48 - p.bossPhase * 0.17 : 1.63 + i * 0.16 + turn * 0.13
  s.enemyDelay = 0.37
  return a
}

function separate(a, b) {
  if (!a.hp || !b.hp || a.move === 'dash' || b.move === 'dash' || Math.abs(a.y - b.y) >= 1.3) return
  const x = b.x - a.x,
    z = b.z - a.z,
    d = Math.hypot(x, z)
  if (d >= 1.28) return
  const push = (1.28 - d) * 0.5
  const ux = d ? x / d : 1,
    uz = d ? z / d : 0
  a.x -= ux * push
  b.x += ux * push
  a.z -= uz * push
  b.z += uz * push
  constrain(a)
  constrain(b)
}

export function step(s, inputs, level = 1) {
  if (s.mode === 'over') return
  if (s.raid) inputs = [inputs[0] ?? blank()]
  if (s.mode === 'ready') {
    if (!inputs.some((a) => a.x || a.z || a.action || a.jump || validGear(a.gear))) return
    s.mode = 'play'
  }
  s.tick++
  if (s.raid && s.mode === 'play' && !s.stop) {
    lockOn(s)
    s.enemyDelay = decay(s.enemyDelay)
    const difficulty = Number.isFinite(level) ? clamp(level, 0.65, 1.45) : 1
    for (let i = 1; i < s.fighters.length; i++) inputs.push(raidCommand(s, i, difficulty))
  }
  if (s.mode === 'count' || s.mode === 'play') {
    for (let i = 0; i < s.fighters.length; i++) {
      if (s.fighters[i].hp) updateGear(s, i, inputs[i]?.gear)
    }
  }
  if (s.mode === 'count' || s.mode === 'break') {
    if (s.mode === 'break') {
      for (const p of s.fighters) {
        p.gearPulse = decay(p.gearPulse, DT / 0.6)
        p.y = Math.max(0, p.y - 0.1)
        p.hurt = Math.max(0, p.hurt - DT)
        p.speed = 0
        if (p.move) {
          p.phase += DT / moveDuration(p)
          if (p.phase >= 1) {
            p.move = ''
            p.phase = 0
          }
        }
      }
    }
    s.delay -= DT
    if (s.delay <= 0) {
      if (s.mode === 'count') s.mode = 'play'
      else if (s.raid ? s.winner !== 0 || s.round === RAID_WAVES.length : Math.max(...s.score) >= 2)
        s.mode = 'over'
      else {
        s.round++
        if (s.raid) spawnWave(s)
        else s.fighters = s.fighters.map((p, i) => fighter(i, p.id))
        s.winner = -1
        s.remaining = 90
        s.mode = 'count'
        s.delay = 2
        s.stop = 0
      }
    }
    return
  }
  if (s.stop > 0) {
    s.stop--
    return
  }
  s.remaining = Math.max(0, s.remaining - DT)
  const fighters = s.fighters
  const hits = []
  for (let i = 0; i < fighters.length; i++) {
    if (!fighters[i].hp) continue
    tickStatus(s, i, hits)
    control(s, i, inputs[i])
  }
  for (let i = 0; i < fighters.length; i++) {
    for (let j = i + 1; j < fighters.length; j++) separate(fighters[i], fighters[j])
  }
  if (s.raid) lockOn(s)
  const [a, b] = s.fighters
  if (s.orbs.length) moveSeeds(s, hits)
  for (let i = 0; i < fighters.length; i++) if (fighters[i].hp) attack(s, i, hits)
  // All attacks must resolve against the same snapshot of active moves.
  for (const p of s.fighters)
    if (p.phase >= 1) {
      p.phase = 0
      p.move = ''
    }
  resolveHits(s, hits)
  if (s.raid) {
    lockOn(s)
    const cleared = fighters.every((p, i) => !i || p.hp === 0)
    if (!cleared && a.hp && s.remaining) return
    s.winner = cleared && a.hp ? 0 : 1
  } else {
    if (a.hp && b.hp && s.remaining) return
    // At timeout compare remaining health fractions so two untouched
    // fighters draw even when one has a higher maximum health.
    const lead = a.hp * b.maxHp - b.hp * a.maxHp
    s.winner = !lead ? -1 : lead > 0 ? 0 : 1
  }
  if (s.winner >= 0) {
    s.score[s.winner]++
    s.points[s.winner] += 250
  }
  s.mode = 'break'
  s.orbs.length = 0
  s.delay = 2
  emit(s, 'round', s.winner)
}

export function makeBot() {
  let next = 0,
    nextGear = 0,
    action = '',
    at = 0,
    offset = 0,
    lastRound = 0
  return (s, level = 1) => {
    if (s.mode !== 'play') return blank()
    if (s.round !== lastRound) {
      lastRound = s.round
      next = s.tick + 52
      nextGear = 84 - Math.random() * 4
      at = 0
      action = ''
    }
    const [target, p] = s.fighters
    const x = target.x - p.x,
      z = target.z - p.z,
      d = Math.hypot(x, z) || 0.01
    const a = blank()
    if (s.remaining <= nextGear && !p.move && !p.hurt && p.gear === 1 && !p.gearCooldown) {
      a.gear = 2 + Math.floor(Math.random() * 3)
      nextGear = s.remaining - 20 - Math.random() * 8
    }
    if (s.tick >= next && !p.move && !p.hurt) {
      const r = Math.random()
      const kit = KITS[p.id]
      if (d > kit.punch.range * (BY_ID[p.id].reach ?? 1) - 0.1) action = d > 9 && r < 0.52 ? 'dash' : ''
      else if (d < kit.slam.range * 0.82 && !p.cooldown[2] && p.energy >= kit.slam.cost && r < 0.68)
        action = 'slam'
      else if (d < kit.flurry.range * 0.94 && !p.cooldown[1] && p.energy >= kit.flurry.cost && r < 0.6)
        action = 'flurry'
      else action = 'punch'
      offset = (Math.random() - 0.5) * 1.3
      at = s.tick + Math.round(20 / level)
      next = at + Math.round((45 + Math.random() * 45) / level)
    }
    const ranged = p.id === 'piko' || p.id === 'volta'
    let advance = d > (ranged ? 7 : 5) ? 0.82 : d > (ranged ? 5.1 : 2.6) ? 0.36 : -0.24
    if (action && s.tick < at && d < 5) advance = 0.08
    a.x = (x * advance - z * offset) / d
    a.z = (z * advance + x * offset) / d
    if (s.tick === at) a.action = action
    if (target.move === 'slam' && target.phase < 0.18 && level > 1 && !p.move && d < 4) a.jump = true
    if (target.move === 'flurry' && target.phase > 0.32 && level > 1 && !p.cooldown[3]) a.action = 'dash'
    return a
  }
}
