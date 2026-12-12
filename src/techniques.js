import { moveKit } from './kits.js'

// Each technique is sampled from the referee's phase, not a local clock.
// Hit-stop, slow motion and network corrections therefore move the pose and
// the corresponding brush strokes together.
const { PI, sin, cos, min, max } = Math
const TAU = 2 * PI
const moves = {
  kor: ['highKick', 'wheel', 'axe'],
  mira: ['point', 'conduct', 'summon'],
  bora: ['push', 'paddle', 'geyser'],
  lale: ['twirl', 'scatter', 'blossom'],
  kaya: ['stomp', 'pound', 'quake'],
  yosun: ['lash', 'reel', 'snare'],
  ayaz: ['chill', 'shards', 'freeze'],
  kizil: ['sweep', 'rake', 'rupture'],
  sis: ['veil', 'fade', 'vanish'],
  resif: ['ram', 'fins', 'shell'],
  firtina: ['call', 'thunder', 'ascend'],
  runa: ['crescent', 'dance', 'vortex'],
  piko: ['lob', 'sow', 'sprout'],
  volta: ['beam', 'pulse', 'barrier'],
}
const ease = (lo, hi, x) => {
  const u = min(1, max(0, (x - lo) / (hi - lo)))
  return u * u * (3 - 2 * u)
}
const arch = (lo, peak, hi, t) => ease(lo, peak, t) * (1 - ease(peak, hi, t))
export function beat(hits, t) {
  let k = 0
  while (k < hits.length - 1 && t > (hits[k] + hits[k + 1]) * 0.5) k++
  const hit = hits[k]
  const start = k ? (hits[k - 1] + hit) * 0.5 : 0
  const end = k === hits.length - 1 ? 1 : (hit + hits[k + 1]) * 0.5
  return { hit, k, start, end, travel: ease(start, hit, t), fade: 1 - ease(hit, end, t) }
}

// The rig faces local -Z. Motions below are offsets from the shoulder or
// hip, mirrored only when the actor changes side, never by screen position.
export function technique(id, move, t, front) {
  const slot = move === 'punch' ? 0 : move === 'flurry' ? 1 : move === 'slam' ? 2 : -1
  if (slot < 0 || !Object.hasOwn(moves, id)) return null
  const kind = moves[id][slot]
  const { hits } = moveKit(id, move)
  const { hit, k, start, end, travel, fade } = beat(hits, t)
  const cycle = (t - start) / (end - start),
    index = k % 2 ? -1 : 1
  const cast = travel * fade,
    wind = arch(start, start + (hit - start) * 0.46, hit, t)
  const lift = arch(0, hits[0] * 0.63, hits[0], t)
  const w = ease(0, min(hits[0] * 0.7, 0.18), t) * (1 - ease((1 + hits.at(-1)) * 0.5, 1, t))
  // Finish each turn on the beat so a raised foot always lands forward.
  const twirl = () =>
    TAU *
    (slot === 1
      ? ease(hits[0], hits[1], t) + (hits.length > 2 ? ease(hits.at(-2), hits.at(-1), t) : 0)
      : ease(hits[0], 0.965, t))
  const step = arch(0, 0.39, 0.84, t)
  let crouch = 0,
    pitch = 0,
    yaw = 0,
    roll = 0,
    spin = 0,
    hop = 0
  let kick = 0,
    kickSide = index,
    high = 0,
    heel = 0
  switch (kind) {
    case 'highKick':
    case 'wheel':
    case 'axe':
      kick = kind === 'axe' ? lift : cast
      high = kind === 'axe' ? 1.67 : kind === 'highKick' ? 1.38 : 1.04 + 0.34 * (k % 2)
      heel = kind === 'axe' ? cast : 0
      pitch = 0.54 * kick - 0.24 * heel
      yaw = -0.7 * kick * index
      roll = 0.27 * kick * index
      crouch = 0.15 * heel + 0.08 * wind
      if (kind === 'wheel') spin = twirl()
      break
    case 'crescent':
    case 'dance':
    case 'vortex':
      kick = kind === 'vortex' ? w : cast
      high = kind === 'crescent' ? 1.22 : 0.73 + 0.42 * cast
      spin = kind === 'vortex' ? TAU * ease(0.05, 0.94, t) * 3 : twirl()
      if (kind === 'vortex') kickSide = 1
      roll = 0.36 * cast
      hop = (kind === 'crescent' ? 0.27 : kind === 'vortex' ? 0.45 : 0.2) * step
      pitch = 0.26 * kick
      break
    case 'stomp':
    case 'pound':
    case 'quake':
      kick = kind === 'stomp' ? lift : 0
      high = 0.93
      heel = cast
      pitch = 0.2 * wind - (kind === 'stomp' ? 0.29 : 0.69) * cast
      crouch = 0.29 * cast + 0.042 * w
      yaw = kind === 'pound' ? index * 0.55 * cast : 0.46 * w
      hop = kind === 'quake' ? lift * 0.53 : 0
      break
    case 'sweep':
    case 'rake':
    case 'rupture':
      pitch = -0.39 * cast
      yaw = (1.34 * cast - 0.59 * wind) * index
      crouch = 0.116 * w
      roll = 0.25 * index * cast
      if (kind === 'rupture') spin = TAU * ease(0.07, 0.61, t)
      break
    case 'ram':
    case 'fins':
    case 'shell':
      pitch = kind === 'ram' ? -0.91 * cast + 0.21 * wind : -0.28 * cast
      crouch = 0.22 * wind + 0.16 * cast
      yaw = kind === 'fins' ? 0.95 * cast * index : 0.62 * w
      if (kind === 'shell') hop = 0.31 * lift
      break
    case 'veil':
    case 'fade':
    case 'vanish':
      crouch = 0.265 * cast
      pitch = -0.35 * cast
      roll = -0.24 * index * cast
      spin = kind === 'vanish' ? TAU * ease(0.06, hits[0], t) : twirl()
      break
    case 'twirl':
    case 'scatter':
    case 'blossom':
      spin = kind === 'blossom' ? TAU * ease(0.08, hits[0], t) : twirl()
      kick = 0.7 * step
      kickSide = 1
      high = 0.67
      roll = -0.25 * cast
      hop = 0.33 * step
      break
    case 'point':
    case 'conduct':
    case 'summon':
    case 'call':
    case 'thunder':
    case 'ascend':
      pitch = 0.22 * wind + 0.085 * w - 0.11 * cast
      yaw = 0.51 * index * cast
      hop = (kind === 'ascend' ? 0.69 : kind === 'summon' ? 0.52 : kind === 'conduct' ? 0.27 : 0.104) * step
      roll = 0.12 * index * cast
      if (kind === 'summon') spin = TAU * ease(0.08, 0.55, t)
      break
    case 'beam':
    case 'pulse':
    case 'barrier':
      crouch = 0.123 * w
      yaw = 0.63 * w
      pitch = 0.2 * cast - 0.12 * wind
      break
    case 'chill':
    case 'shards':
    case 'freeze':
      crouch = 0.145 * wind + 0.06 * w
      pitch = -0.144 * cast
      yaw = 0.63 * w - 0.42 * cast * index
      break
    case 'lash':
    case 'reel':
    case 'snare':
      pitch = -0.36 * cast + 0.15 * wind
      yaw = 0.96 * index * (cast - wind)
      roll = 0.21 * sin(cycle * TAU)
      break
    case 'lob':
    case 'sow':
    case 'sprout':
      crouch = 0.165 * wind
      pitch = -0.21 * cast
      yaw = 0.72 * index * (cast - wind)
      hop = kind === 'sprout' ? 0 : 0.22 * cast
      break
    default:
      pitch = -0.24 * cast
      yaw = 0.74 * cast * index
      crouch = 0.136 * wind
      if (kind === 'geyser') hop = 0.38 * step
  }
  function foot(ankle, s) {
    if (s * front !== kickSide) return 0
    const b = kick ** 0.7
    const z = kind === 'stomp' ? -0.37 : high > 1.45 ? -0.51 : -0.97
    ankle.x += (s * 0.16 - ankle.x) * b
    ankle.z += (z - ankle.z) * b - 0.23 * heel
    ankle.y += (high - ankle.y) * b
    return b
  }
  function arm(out, shoulder, s) {
    const near = s * front,
      active = near === index
    let x = 0.39,
      y = -0.27,
      z = -0.26
    const wave = sin(TAU * cycle),
      swing = cos(TAU * cycle)
    switch (kind) {
      case 'highKick':
      case 'wheel':
      case 'axe':
        x = 0.4
        y = 0.06 - 0.38 * kick
        z = active ? 0.48 * kick : -0.38
        break
      case 'crescent':
      case 'dance':
      case 'vortex':
        x = 0.63
        y = near * (0.12 + cast * 0.39)
        z = -0.29 * near
        break
      case 'point':
      case 'conduct':
      case 'summon':
        x = active ? 0.076 : 0.5
        y = kind === 'summon' ? 0.69 : active ? 0.49 - 0.39 * cast : 0.17 + 0.23 * wave
        z = kind === 'summon' ? -0.049 : active ? -0.62 : -0.017
        break
      case 'call':
      case 'thunder':
      case 'ascend':
        x = kind === 'ascend' ? 0.59 : active ? 0.06 : 0.39
        y = kind === 'ascend' ? 0.24 + 0.29 * cast : active ? 0.684 : -0.45
        z = active ? -0.25 * cast : 0.079
        break
      case 'beam':
      case 'pulse':
      case 'barrier':
        x = kind === 'barrier' ? 0.61 * cast : -0.156 + 0.09 * wind
        z = kind === 'barrier' ? -0.35 : kind === 'pulse' && !active ? -0.39 : -0.763 + 0.067 * cast
        y = kind === 'barrier' ? 0.078 : 0.015
        break
      case 'twirl':
      case 'scatter':
      case 'blossom':
        x = 0.54 - 0.4 * wind
        y = 0.39 * near * wave + (kind === 'blossom' ? 0.46 : 0.082)
        z = -0.21 - 0.25 * cast
        break
      case 'stomp':
      case 'pound':
      case 'quake':
        x = 0.17
        y = kind === 'stomp' ? 0.25 - 0.43 * cast : kind === 'pound' && !active ? 0.12 : 0.56 - 1.11 * cast
        z = kind === 'stomp' ? -0.22 : -0.329
        break
      case 'lash':
      case 'reel':
      case 'snare':
        x = active ? 0.44 - 0.61 * cast : 0.33
        y = kind === 'snare' ? 0.52 * cast : active ? 0.35 * wind - 0.114 : 0.23
        z = active ? 0.25 - 0.95 * cast : -0.41
        break
      case 'chill':
      case 'shards':
      case 'freeze':
        x = kind === 'freeze' ? 0.54 : -0.27 + 0.54 * cast
        y = kind === 'freeze' ? 0.5 - 0.71 * cast : 0.2 * near * index
        z = -0.39 - 0.194 * cast
        break
      case 'sweep':
      case 'rake':
      case 'rupture':
        x = active ? 0.54 - 0.93 * cast : 0.4
        z = active ? -0.54 : 0.17
        y = near * 0.3 * swing
        break
      case 'veil':
      case 'fade':
      case 'vanish':
        x = 0.46 - 0.82 * cast
        y = 0.2 * near
        z = -0.33
        break
      case 'ram':
      case 'fins':
      case 'shell':
        x = kind === 'shell' ? -0.25 : 0.51
        y = kind === 'shell' ? 0.21 * near : -0.14 + 0.41 * near * wave
        z = kind === 'ram' ? 0.38 : kind === 'shell' ? -0.38 : active ? -0.44 : 0.38
        break
      case 'lob':
      case 'sow':
      case 'sprout':
        x = active ? 0.22 : 0.39
        y = kind === 'sprout' ? -0.51 + 0.91 * cast : active ? 0.59 - 0.66 * cast : -0.2
        z = active ? 0.164 - 0.84 * cast : -0.27
        break
      default:
        x = kind === 'paddle' ? 0.42 : 0.038
        y = kind === 'geyser' ? -0.49 + 1.04 * cast : kind === 'paddle' ? 0.38 * wave * near : -0.09
        z = kind === 'paddle' && !active ? 0.19 : -0.34 - 0.38 * cast
    }
    const blend = w * (slot === 1 && kind !== 'dance' && kind !== 'scatter' ? 0.26 + 0.74 * cast : 1)
    out.x += (shoulder.x + s * x - out.x) * blend
    out.y += (shoulder.y + y - out.y) * blend
    out.z += (shoulder.z + z - out.z) * blend
  }
  return {
    pitch,
    roll: front * roll,
    yaw: front * yaw,
    spin: front * spin,
    hop,
    crouch,
    cast,
    wind,
    w,
    foot,
    arm,
  }
}
