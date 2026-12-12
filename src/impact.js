import * as T from 'three'
import { GEARS, MOVES } from './rules.js'
import { moveKit } from './kits.js'
import { beat } from './techniques.js'

const { sin, cos, PI, min, max, abs, floor, sqrt } = Math
const TAU = 2 * PI
const smooth = (lo, hi, x) => T.MathUtils.smoothstep(x, lo, hi)
const pulse = (a, b, c, t) => smooth(a, b, t) * (1 - smooth(b, c, t))
const random = (seed) => {
  const n = sin(seed * 158.57 + 3.4) * 9657.33
  return n - floor(n)
}
const white = new T.Color(0xfffef3)
const sun = new T.Color(0xffeb78)
const ink = new T.Color(0x371837)
const element = {
  ember: [0xb60d32, 0xff5322, 0xffca22],
  prism: [0x6220d9, 0xc45aff, 0xff9aff],
  tide: [0x1435bd, 0x0981ff, 0x38f9ff],
  petal: [0xbf1053, 0xff4791, 0xffb3c9],
  stone: [0x43273b, 0xbe5621, 0xffd12a],
  kelp: [0x064533, 0x00b06d, 0xcdff57],
  frost: [0x1350d2, 0x37bcff, 0xd5fcff],
  flare: [0x370524, 0xdb0635, 0xff6058],
  mist: [0x1e0a4b, 0x7325c8, 0xf26aff],
  coral: [0x015486, 0x00c5c6, 0xff7626],
  storm: [0x211498, 0x6443ff, 0x2fffff],
  wind: [0x00676e, 0x00d9a7, 0xdcffdb],
  seed: [0x9e273e, 0x56b811, 0xd7ff2c],
  current: [0x09368d, 0x13baff, 0xffcd46],
}
for (const name of Object.keys(element)) element[name] = element[name].map((hex) => new T.Color(hex))
const palette = [
  null,
  [0xb83418, 0xff8d11, 0xffdd42],
  [0x005aab, 0x00cdda, 0x61ffdc],
  [0x93182b, 0xff4a08, 0xffb321],
  [0x32119a, 0x672cff, 0x00eaff],
].map((row) => row && row.map((color) => new T.Color(color)))

// The same strip can be a hairline arc, a tapered ray, an ink-edged tear
// in the deck, or a soft radial glow. Only its active prefix is uploaded.
function makeStrokes(scene) {
  const capacity = 24576
  const geo = new T.BufferGeometry()
  function attribute(name, size) {
    const data = new T.BufferAttribute(new Float32Array(size * capacity), size)
    geo.setAttribute(name, data.setUsage(T.DynamicDrawUsage))
    return data
  }
  const position = attribute('position', 3)
  const outer = attribute('rim', 3)
  const inner = attribute('heart', 3)
  const profile = attribute('shape', 4)
  const index = new T.BufferAttribute(new Uint16Array(capacity * 3), 1).setUsage(T.DynamicDrawUsage)
  geo.setIndex(index)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    vertexShader: `
      attribute vec3 rim,heart;
      attribute vec4 shape;
      varying vec3 edge,hot;
      varying vec4 coord;
      void main(){
        edge=rim; hot=heart; coord=shape;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 edge,hot;
      varying vec4 coord;
      void main(){
        float r = length(coord.xy);
        float falloff = max(0.,1.-r);
        float a = coord.z;
        vec3 c;
        if(coord.w<0.){
          a *= falloff*falloff;
          c = mix(edge,hot,falloff*falloff);
        }else{
          float aa=clamp(fwidth(r),.018,.22);
          float core = 1.-smoothstep(coord.w-aa,coord.w+aa,r);
          c = mix(edge,hot,core);
          a *= 1.-smoothstep(.88-aa,1.,r);
        }
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, material)
  mesh.name = 'Combat ink'
  mesh.frustumCulled = false
  mesh.renderOrder = 8
  mesh.visible = false
  scene.add(mesh)

  const right = new T.Vector3(1, 0, 0),
    up = new T.Vector3(0, 1, 0),
    normal = new T.Vector3()
  const path = new Float32Array(128 * 4)
  let count = 0,
    indices = 0,
    size = 0
  function begin(camera) {
    if (camera) {
      right.set(1, 0, 0).applyQuaternion(camera.quaternion)
      up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    }
    normal.crossVectors(right, up)
    count = indices = size = 0
  }
  function point(x, y, z, width) {
    path[size++] = x
    path[size++] = y
    path[size++] = z
    path[size++] = width
  }
  function strip(edge, core, alpha, heat = 0.6, flat = false) {
    if (size < 8 || alpha < 0.005 || count + size / 2 > capacity) {
      size = 0
      return
    }
    for (let i = 0; i < size; i += 4) {
      const prev = max(0, i - 4),
        next = min(i + 4, size - 4)
      const dx = path[next] - path[prev],
        dy = path[next + 1] - path[prev + 1],
        dz = path[next + 2] - path[prev + 2]
      const sx = flat ? dz : normal.y * dz - normal.z * dy
      const sy = flat ? 0 : normal.z * dx - normal.x * dz
      const sz = flat ? -dx : normal.x * dy - normal.y * dx
      const scale = path[i + 3] / max(0.00001, sqrt(sx * sx + sy * sy + sz * sz))
      for (let j = -1; j <= 1; j += 2) {
        position.setXYZ(
          count,
          path[i] + j * scale * sx,
          path[i + 1] + j * scale * sy,
          path[i + 2] + j * scale * sz
        )
        outer.setXYZ(count, edge.r, edge.g, edge.b)
        inner.setXYZ(count, core.r, core.g, core.b)
        profile.setXYZW(count++, j, heat < 0 ? (i ? 1 : -1) : 0, alpha, heat)
      }
      if (i) {
        const k = count - 4
        index.array[indices++] = k
        index.array[indices++] = k + 1
        index.array[indices++] = k + 2
        index.array[indices++] = k + 1
        index.array[indices++] = k + 2
        index.array[indices++] = k + 3
      }
    }
    size = 0
  }
  function glow(x, y, z, r, color, alpha, flat = false) {
    const axis = flat ? { x: 0, y: 0, z: 1 } : up
    point(x - r * axis.x, y - r * axis.y, z - r * axis.z, r)
    point(x + r * axis.x, y + r * axis.y, z + r * axis.z, r)
    strip(color, color, alpha, -1, flat)
  }
  function flush() {
    mesh.visible = indices > 0
    geo.setDrawRange(0, indices)
    if (!indices) return
    for (const attr of [position, outer, inner, profile, index]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, attr === index ? indices : count * attr.itemSize)
      attr.needsUpdate = true
    }
  }
  return { point, strip, glow, begin, flush, right, up, normal }
}

export function createImpact(scene) {
  const { point, strip, glow, begin, flush, right, up, normal } = makeStrokes(scene)
  const events = []
  const center = new T.Vector3()

  // Follow the same extension curves as the rig, even on a missed punch
  // or when the simulation pauses briefly on contact.
  function punch(p, time, reduce) {
    const multi = p.move === 'flurry',
      step = multi ? floor(p.phase * 5) : 0
    const phase = multi ? p.phase * 5 - step : p.phase
    const reach = multi ? sin(PI * phase) ** 1.35 : pulse(0.135, 0.35, 0.8, phase)
    if (!(reach > 0.09)) return
    const gear = p.moveGear || p.gear || 1
    const [rim, tone, light] = palette[gear]
    const storm = gear === 4
    const power = gear === 3 ? 0.6 : storm ? 1 : 0
    const direction = step % 2 ? -1 : 1
    const dx = p.dx,
      dz = p.dz
    const travel = 0.45 + (max(0.91, p.reach - 0.121 - power * 0.121) - 0.45) * reach
    const y = p.y + 1.343 + 0.091 * direction * reach
    const r = 0.205 + power * 0.133 + reach * (0.178 + power * 0.08)
    const alpha = reduce ? 0.48 : 0.93 * smooth(0.09, 0.53, reach)
    const x = p.x + travel * dx,
      z = p.z + travel * dz
    const swirl = direction * (phase * (multi ? 5.4 : 7.7) + step)
    const count = reduce ? 1 : storm ? 5 : 3
    // Inside edge curls around the knuckles, outer tip tears back along the arm.
    for (let j = 0; j < count; j++) {
      const main = j < 2
      const extent = main ? 1 : 0.56
      const angle = swirl + j * (main ? PI : 2.4)
      const length = min(travel * 0.87, main ? 3.5 : 2.7) * (main ? 1 : 0.63)
      for (let i = 0; i <= 28; i++) {
        const u = i / 28,
          a = angle + direction * extent * (u * 4.68 - u * u * 1.6)
        const curve = r * (0.84 + 0.27 * sin(u * PI) + 0.57 * u)
        const d = r * (0.54 - u * 0.91) - length * u * u
        const offset = cos(a) * curve
        const width = (main ? 0.111 : 0.033) * (1 + 0.4 * power) * sin(PI * u) ** 0.77 * (1.34 - u)
        point(x + d * dx - dz * offset, y + sin(a) * curve, z + d * dz + dx * offset, width)
      }
      strip(main ? tone : light, white, alpha, main ? 0.48 : 0.77)
    }
    if (reduce) return
    // Curl speed lines into a long spiral. A discharge rides each storm trail.
    for (let j = 0; j < (storm ? 7 : 4); j++) {
      const bolt = storm && j < 2
      const a = swirl * 0.32 + (TAU * (j + 0.21)) / (storm ? 7 : 4)
      const len = max(0.01, travel - 0.55)
      const start = 0.38 + (bolt ? 0.04 : random(j + step) * 0.45) * len
      const end = travel - r * (bolt ? 0.39 : 0.89 + random(j + 4) * 0.7)
      if (end <= start) continue
      const seed = floor(time * 18) * 47 + 13 * j
      for (let k = 0; k <= 14; k++) {
        const f = k / 14,
          b = a + f * direction * 1.68
        const d = start + (end - start) * f
        const radial = r * (0.57 + 0.32 * f + (bolt ? 0.74 * (random(seed + k) - 0.26) : 0.03 * sin(f * PI)))
        const offset = cos(b) * radial
        point(
          p.x + d * dx - dz * offset,
          y + sin(b) * radial,
          p.z + d * dz + dx * offset,
          (bolt ? 0.067 : 0.036) * sin(f * PI) ** 0.54
        )
      }
      strip(bolt ? rim : tone, bolt ? light : white, alpha * 0.91, bolt ? 0.56 : 0.68)
    }
    glow(x, y, z, r * 1.84, light, 0.57 * reach)
  }

  function spin(p, reduce) {
    const t = p.phase,
      power = pulse(0.095, 0.38, 0.61, t)
    if (power < 0.01) return
    const [rim, tone, light] = palette[p.moveGear || p.gear || 1]
    const angle = Math.atan2(p.dz, p.dx) - TAU * smooth(0.08, 0.57, t)
    const r = 0.54 + power * 1.7
    const fall = smooth(0.42, 0.6, t)
    for (let j = 0; j < (reduce ? 2 : 6); j++) {
      const front = angle + (j % 2 ? PI / 2 : -PI / 2)
      const layer = j >> 1
      for (let k = 0; k <= 33; k++) {
        const f = k / 33,
          b = front + f * (2.5 - 0.3 * layer) + layer * 0.1
        const radius = r * (1 - 0.59 * f * f) + 0.125 * layer
        const y = 1.48 + 0.38 * power - 0.54 * f + 0.13 * layer - 1.6 * fall * (1 - f)
        point(
          p.x + cos(b) * radius,
          p.y + y,
          p.z + sin(b) * radius,
          sin(f * PI) ** 0.73 * power * (layer ? 0.031 : 0.117)
        )
      }
      strip(layer ? light : tone, layer === 2 ? rim : white, reduce ? 0.41 : 0.77, layer ? 0.61 : 0.46)
    }
  }

  // Screen-oriented details are still projected in 3D and occluded properly
  // by other fighters. A high camera angle should not flatten a hit into a line.
  function mark(x, y, width) {
    point(
      center.x + x * right.x + y * up.x,
      center.y + x * right.y + y * up.y,
      center.z + x * right.z + y * up.z,
      width
    )
  }
  function spark(x, y, r, angle, edge, opacity) {
    for (let j = 0; j < 2; j++) {
      const a = angle + (j * PI) / 2,
        dx = cos(a) * r,
        dy = sin(a) * r
      mark(x - dx, y - dy, 0)
      mark(x, y, 0.213 * r)
      mark(x + dx, y + dy, 0)
      strip(edge, white, opacity, 0.69)
    }
  }
  function ring(x, y, z, r, tilt, edge, core, alpha, w = 0.042, n = 38, a0 = 0, sweep = TAU) {
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        a = a0 + t * sweep
      point(
        x + r * cos(a),
        y + sin(a) * r * sin(tilt),
        z + r * sin(a) * cos(tilt),
        w * (sweep === TAU ? 1 : sin(PI * t))
      )
    }
    strip(edge, core, alpha)
  }
  function gem(x, y, z, r, edge, tint, alpha, angle = 0, petals = 0) {
    center.set(x, y, z)
    if (!petals) {
      mark(-sin(angle) * r, -cos(angle) * r, 0)
      mark(0, 0, r * 0.44)
      mark(sin(angle) * r, cos(angle) * r, 0)
      strip(edge, tint, alpha, 0.51)
      return
    }
    for (let j = 0; j < petals; j++) {
      const a = angle + (j * TAU) / petals
      mark(0, 0, r * 0.1)
      mark(r * 0.55 * cos(a), r * 0.55 * sin(a), r * 0.296)
      mark(r * cos(a), r * sin(a), 0)
      strip(edge, tint, alpha, 0.58)
    }
    spark(0, 0, r * 0.46, angle, sun, alpha)
  }
  function bolt(x, y, z, x2, y2, z2, w, edge, tint, alpha, seed) {
    for (let i = 0; i <= 14; i++) {
      const u = i / 14,
        jitter = sin(PI * u) * w * 5.7
      point(
        x + (x2 - x) * u + jitter * (random(seed + i) - 0.5),
        y + (y2 - y) * u + jitter * (random(seed + i + 77) - 0.5),
        z + (z2 - z) * u + jitter * (random(seed + i + 33) - 0.5),
        w * (0.57 + 0.43 * random(seed + i))
      )
    }
    strip(edge, tint, alpha, 0.58)
  }
  function sprout(x, z, height, tilt, colors, opacity, leaves = true) {
    const [rim, tone, light] = colors
    let mid = x
    for (let j = 0; j <= 12; j++) {
      const u = j / 12
      const cx = x + tilt * u + sin(u * 6) * 0.085
      if (j === 6) mid = cx
      point(cx, 0.038 + u * height, z, 0.113 * (1 - u * 0.81))
    }
    strip(rim, tone, opacity)
    for (const s of [-1, 1]) {
      point(mid, height * 0.47, z, 0.014)
      point(mid + s * 0.2, height * 0.58, z, 0.083)
      point(mid + s * 0.32, height * 0.77, z, 0)
      strip(tone, light, opacity)
    }
    if (leaves) gem(x + tilt, height, z, 0.151, tone, light, opacity, 0.3, 5)
  }
  // Keep the projectile centre at the authoritative simulation position.
  function seedOrb(o, time, reduced) {
    const [rim, tone, light] = element.seed
    const { x, y, z, dx, dz } = o
    const r = o.move === 'flurry' ? 0.175 : 0.267
    const a = reduced ? 0 : time * 8 + o.id
    glow(x, y, z, r * 3.8, light, 0.79)
    for (let j = -1; j <= 1; j++) {
      for (let k = 0; k <= 14; k++) {
        const u = k / 14,
          d = u * (j ? 1.09 : 1.67)
        const h = j * r * (1 - u)
        point(
          x - dx * d - dz * h * sin(a + u * 4),
          y + h * cos(a + u * 4),
          z - dz * d + dx * h * sin(a + u * 4),
          r * (j ? 0.28 : 0.65) * (1 - u)
        )
      }
      strip(j ? tone : light, white, reduced ? 0.36 : 0.87)
    }
    gem(x, y, z, r * 1.49, rim, light, 1, a, 5)
    ring(x, y, z, r * 1.25, 1.11, tone, white, 0.94, 0.037, 20)
  }

  function strike(p, m, time, reduced) {
    const { style, hits } = m
    const [rim, tone, light] = element[style]
    const { k, start, end, travel, fade } = beat(hits, p.phase)
    const cycle = (p.phase - start) / (end - start),
      series = p.move === 'flurry',
      sign = k % 2 ? -1 : 1
    const drive = travel * fade
    if (drive < 0.003) return
    const a = reduced ? 0.56 : 0.975,
      glowAlpha = a * fade
    const d = max(0.85, p.reach),
      lead = 0.39 + (d - 0.39) * travel
    const y0 = p.y,
      dx = p.dx,
      dz = p.dz,
      x = p.x + lead * dx,
      z = p.z + lead * dz
    const y = y0 + 1.23 + (series ? 0.131 * sign : 0)
    const power = (series ? 0.77 : 1) * (p.moveGear === 3 ? 1.23 : 1)
    const emit = (f, h, w, size) => point(p.x + f * dx - w * dz, h, p.z + f * dz + w * dx, size)
    const seed = 17 * k + floor(reduced ? 0 : time * 13)
    const radius = power * drive
    const fan = (tilt, r, w, arc, main = tone, core = white) => {
      for (let j = 0; j <= 32; j++) {
        const u = j / 32,
          b = (u - 0.5) * arc
        const u1 = r * sin(b)
        emit(lead - r * (1 - cos(b)) * 0.83, y + u1 * sin(tilt), u1 * cos(tilt), w * sin(PI * u) ** 0.73)
      }
      strip(main, core, glowAlpha, 0.54)
    }
    // Chained moves alternate direction on every contact. Some originate
    // overhead, others coil around the caster before sweeping through the lane.
    if (series) {
      const rot = cycle * TAU * sign
      const tx = p.x + dx * d,
        tz = p.z + dz * d
      if (style === 'frost') {
        for (let j = 0; j < 5; j++) {
          const f = d - 0.51 * j,
            u = travel ** (1 + j * 0.35)
          const h = y + (0.36 * j + 2.35) * (1 - u) - 0.92 * u
          const off = 0.36 * sin(j * 3.86 + sign)
          const origin = max(0.41, f)
          emit(origin - 0.55, h + 1.79, off, 0)
          emit(origin - 0.39, h + 1.11, off, 0.194 * drive)
          emit(origin, h, off, 0.004)
          strip(rim, tone, glowAlpha)
          emit(origin - 0.32, h + 1.14, off, 0.067 * drive)
          emit(origin, h, off, 0)
          strip(light, white, glowAlpha)
          gem(
            p.x + origin * dx - off * dz,
            h,
            p.z + origin * dz + off * dx,
            0.28 * drive,
            tone,
            white,
            a,
            rot + j,
            6
          )
        }
        ring(tx, y0 + 0.173, tz, 0.95 * drive, 0, tone, white, a, 0.07)
        return
      }
      if (style === 'coral' || style === 'stone') {
        for (let j = -1; j <= 1; j++) {
          const ux = x + dz * 0.47 * j,
            uz = z - dx * 0.47 * j
          const h = y + (j ? 0.15 : 0.31) + 0.87 * sin(PI * travel)
          if (style === 'stone') {
            // Fragments form a basalt cluster with a hot, cracked heart.
            gem(ux, h, uz, 0.65 * drive, rim, tone, glowAlpha, rot + j, 7)
            gem(ux, h, uz, 0.41 * drive, tone, light, glowAlpha, -rot)
          } else {
            for (let i = 0; i < 5; i++) {
              const v = (i - 2) * 0.41 + 0.22 * rot
              emit(lead - 0.53, h - 0.35, j * 0.44, 0.027)
              emit(lead - 0.32, h + 0.36 * sin(v), j * 0.44 + 0.21 * cos(v), 0.103 * drive)
              emit(lead + 0.23, h + 0.73 * sin(v), j * 0.44 + 0.5 * cos(v), 0)
              strip(rim, i % 2 ? tone : light, glowAlpha)
            }
          }
          emit(0.44, y0 + 0.23, j * 0.28, 0.016)
          emit(lead * 0.63, y + 0.54 * sin(PI * travel), j * 0.54, 0.067 * drive)
          emit(lead, h, j * 0.47, 0.11 * drive)
          strip(tone, light, glowAlpha)
        }
        ring(x, y0 + 0.064, z, 1.05 * drive, 0, tone, light, glowAlpha, 0.061)
        return
      }
      if (style === 'ember' || style === 'wind' || style === 'flare') {
        const h = y0 + (style === 'ember' ? 0.78 : 1.04)
        ring(p.x, h, p.z, 1.26 * drive, 0.32 * sign, tone, light, glowAlpha, 0.143, 38, rot, 5.1)
        ring(
          p.x,
          h + 0.22,
          p.z,
          1.46 * drive,
          0.34 * sign,
          light,
          white,
          glowAlpha,
          0.041,
          38,
          rot + 0.4,
          4.91
        )
        if (style === 'wind') {
          for (let j = 0; j < 3; j++)
            fan(sign * (0.24 + j * 0.14), 1.71 + j * 0.27, 0.113, 2.52, j === 1 ? light : tone)
          return
        }
        if (style === 'flare') {
          for (let side of [-1, 1]) {
            emit(0.43, y + 0.67 * side, 0.36 * side, 0)
            emit(lead * 0.81, y + 0.22 * side, 0, 0.117 * drive)
            emit(lead, y - 0.61 * side, -0.51 * side, 0)
            strip(rim, light, glowAlpha)
          }
        }
      } else if (style === 'storm') {
        bolt(
          p.x + 0.17 * dx,
          y0 + 2.08,
          p.z + 0.17 * dz,
          tx,
          y + 1.53,
          tz,
          0.124 * drive,
          tone,
          light,
          glowAlpha,
          seed + 7
        )
      } else if (style === 'kelp' || style === 'petal' || style === 'seed') {
        for (let j = 0; j < 5; j++) {
          const f = style === 'seed' ? 0.37 : 0.36 + ((lead - 0.36) * (j + 1)) / 6
          const v = rot + j * 2.39
          const r = style === 'seed' ? 0.56 : 0.71
          gem(
            p.x + f * dx - dz * r * sin(v),
            y + r * cos(v),
            p.z + f * dz + dx * r * sin(v),
            0.32 * drive,
            tone,
            light,
            a,
            v,
            style === 'petal' ? 5 : 0
          )
        }
      } else if (style === 'tide') {
        for (let j = 0; j < 3; j++) {
          ring(
            x - 0.21 * j * dx,
            y + 0.4 * j,
            z - 0.21 * j * dz,
            (0.59 + j * 0.14) * drive,
            0.41 * sign,
            tone,
            white,
            a,
            0.095,
            31,
            rot + j,
            4.93
          )
        }
      } else if (style === 'mist') {
        glow(x, y, z, 1.49 * drive, rim, a)
        center.set(x, y, z)
        for (const s of [-1, 1]) {
          mark(0.057 * s, 0, 0)
          mark(0.21 * s, 0.047, 0.097 * drive)
          mark(0.51 * s, 0.22, 0)
          strip(light, white, a)
        }
      } else if (style === 'current') {
        for (let j = 0; j < 4; j++) {
          const f = 0.48 + ((lead - 0.48) * (j + 1)) / 4
          ring(
            p.x + dx * f,
            y,
            p.z + dz * f,
            0.41 * drive,
            1.43,
            tone,
            light,
            glowAlpha,
            0.042,
            6,
            rot + j * 0.61
          )
        }
      } else if (style === 'prism') {
        for (let j = -1; j <= 1; j += 2) {
          const h = y + 1.09
          const ox = p.x + dx * 0.42 - dz * j * 0.74,
            oz = p.z + dz * 0.42 + dx * j * 0.74
          gem(ox, h, oz, 0.35 * drive, tone, white, glowAlpha, rot, 5)
          point(ox, h, oz, 0.012)
          emit(lead * 0.62, h - 0.21, 0.52 * j, 0.084 * drive)
          emit(lead, y, 0, 0)
          strip(rim, light, glowAlpha)
        }
      }
    }
    if (style === 'seed') {
      const charge = 0.23 * power * fade
      gem(p.x + 0.51 * dx, y, p.z + 0.51 * dz, charge, rim, light, a, cycle * 5, 5)
      return
    }
    if (style === 'storm') {
      const h = series ? 4.3 : 6.1
      glow(x, y, z, 1.02 * radius, light, a * 0.7)
      const x2 = p.x + d * dx,
        z2 = p.z + d * dz
      const v = y + h * (1 - travel)
      bolt(x2 + 0.59 * sign, y + h, z2, x2, v - 0.32, z2, 0.204 * power, tone, white, glowAlpha, seed)
      bolt(
        x2 + 0.61 * sign,
        y + h,
        z2,
        x2 - 0.07,
        v - 0.76,
        z2 + 0.1,
        0.061 * power,
        light,
        white,
        glowAlpha,
        seed + 20
      )
      for (let i = 0; i < 3; i++) {
        bolt(
          x2 + 0.15,
          y + 2.68,
          z2,
          x2 + sign * (i - 1) * 0.86,
          y + 1.33 - i * 0.34,
          z2 + (i - 1) * 0.44,
          0.053,
          rim,
          light,
          a * drive,
          seed + 4 * i
        )
      }
      ring(x2, y0 + 0.065, z2, 0.83 * drive, 0.14, tone, white, a, 0.085)
      return
    }
    if (style === 'current' || style === 'prism') {
      const prism = style === 'prism'
      const rot = cycle * TAU
      const speed = prism ? travel : smooth(0.275, 1, travel)
      const lineLength = 0.56 + max(0, d - 0.56) * speed
      const startX = p.x + 0.63 * dx,
        startZ = p.z + 0.63 * dz
      const height = y + (prism ? 0.41 : 0)
      glow(startX, height, startZ, 0.78 * power, tone, a)
      if (prism) gem(startX, height, startZ, 0.42 * power, rim, light, a, rot, 5)
      else ring(startX, height, startZ, 0.36 * power, 1.33, tone, white, a, 0.054, 6, rot)
      for (let j = -1; j <= 1; j++) {
        for (let i = 0; i <= 24; i++) {
          const u = i / 24,
            f = 0.61 + (lineLength - 0.61) * u
          const h = sin(PI * u) * power
          const offset = j * h * (0.197 + 0.165 * sin(11 * u + rot))
          emit(
            f,
            height + (y - height) * u + offset,
            offset * cos(9 * u + rot),
            (0.031 + h * (j ? 0.017 : 0.139)) * power
          )
        }
        strip(j ? light : rim, j ? white : tone, glowAlpha, 0.74)
      }
      if (!prism)
        bolt(
          startX,
          height,
          startZ,
          p.x + dx * lineLength,
          y,
          p.z + dz * lineLength,
          0.079,
          tone,
          white,
          glowAlpha,
          seed
        )
      else {
        for (let i = 0; i < 5; i++) {
          const f = (lead * (i + 1)) / 6
          gem(
            p.x + dx * f,
            y + 0.217 + 0.37 * sin(rot + i * 3),
            p.z + dz * f,
            0.24 * radius,
            tone,
            white,
            a,
            rot + i * 0.76
          )
        }
      }
      glow(p.x + lineLength * dx, y, p.z + lineLength * dz, 0.69 * radius, light, a)
      return
    }
    if (style === 'kelp') {
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i <= 36; i++) {
          const u = i / 36,
            phase = u * 12 - sign * cycle * 8 + j * PI
          const h = sin(PI * u) * 0.58 * power
          emit(0.43 + (lead - 0.43) * u, y + h * sin(phase), h * cos(phase), 0.117 * power * (1 - u * 0.68))
        }
        strip(rim, j ? light : tone, glowAlpha, 0.65)
      }
      for (let j = 0; j < 3; j++)
        ring(
          x,
          y - 0.49 + j * 0.39,
          z,
          radius * (0.61 - j * 0.066),
          0.18 * sign,
          tone,
          light,
          glowAlpha,
          0.061,
          18
        )
      return
    }
    if (style === 'stone' || style === 'frost' || style === 'coral') {
      const ice = style === 'frost',
        reef = style === 'coral'
      const n = 8
      for (let j = 0; j < n; j++) {
        const u = (j + 1) / n,
          f = 0.5 + (d - 0.5) * u
        const visible = smooth(u - 0.29, u + 0.01, travel) * fade
        const h = visible * (0.63 + 0.97 * u + 0.367 * sin(j * 4)) * (ice ? 1.35 : 1)
        if (h < 0.005) continue
        const w = ice ? 0.199 : reef ? 0.164 : 0.373
        const tip = reef ? f + 0.07 : ice ? f + 0.59 : f + 0.18
        const base = y0 + 0.032,
          side = sign * sin(5 * j) * 0.22
        emit(f, base, side, w * 0.85)
        emit(f + 0.033, base + h * 0.38, side, w)
        emit(tip, base + h, side, ice ? 0.004 : reef ? 0.084 : 0.224)
        strip(rim, reef ? tone : ice ? light : tone, a * fade, 0.72)
        emit(f + 0.08, base, side + 0.061, 0.067)
        emit(tip, base + h, side + 0.061, 0.017)
        strip(tone, ice ? white : light, glowAlpha, 0.5)
        if (reef) {
          for (const s of [-1, 1]) {
            emit(f, base + h * 0.31, side, 0.072)
            emit(f + s * 0.21, base + h * 0.45, side + s * 0.12, 0.063)
            emit(f + s * 0.23, base + h * 0.78, side + s * 0.14, 0.028)
            strip(rim, light, glowAlpha)
          }
        }
        const tx = p.x + dx * tip,
          tz = p.z + dz * tip
        if (!reduced)
          gem(
            tx,
            base + h * (1.13 + 0.28 * random(j)),
            tz,
            0.139 * visible,
            rim,
            ice ? white : light,
            a,
            cycle * 4 + j
          )
      }
      glow(x, y0 + 0.24, z, 1.2 * radius, light, 0.56 * glowAlpha)
      return
    }
    if (style === 'petal') {
      for (let j = 0; j < (reduced ? 6 : 20); j++) {
        const angle = cycle * 7 + j * 2.39
        const u = (j + 1) / 21
        const offset = sin(PI * u) * power * 0.91
        const s = cos(angle) * offset,
          f = 0.54 + u * (lead - 0.54)
        gem(
          p.x + dx * f - dz * s,
          y + sin(angle) * offset,
          p.z + dz * f + dx * s,
          0.224 * radius,
          rim,
          j % 2 ? light : tone,
          a,
          angle
        )
      }
      gem(x, y, z, 0.71 * radius, tone, white, a, cycle * 4, 5)
      return
    }
    if (style === 'tide') {
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i <= 28; i++) {
          const u = i / 28,
            h = sin(u * PI * 0.72) * power
          const foam = 0.22 * sin(8 * u - 6 * cycle + j * 0.56) * sin(u * PI)
          emit(
            0.35 + u * (lead - 0.35),
            y0 + 0.18 + 0.21 * j + 0.87 * u * u + foam,
            0.2 * sin(u * 8 + j),
            (0.207 - 0.023 * j) * h
          )
        }
        strip(j === 3 ? light : rim, j === 3 ? white : tone, glowAlpha, 0.69)
      }
      for (let j = 0; j < 12; j++) {
        const f = 0.24 * random(j),
          v = drive * (0.21 + 0.53 * random(j + 18))
        gem(x - dx * f, y + 0.43 + v, z - dz * f, 0.14 * radius, light, white, a, 0.12 * j)
      }
      return
    }
    if (style === 'ember') {
      glow(x, y, z, 1.43 * radius, tone, a * 0.81)
      for (let j = 0; j < 7; j++) {
        const angle = (j * TAU) / 7 + cycle * 4
        const length = min(lead * 0.88, 1.2 + 1.7 * random(j))
        for (let i = 0; i <= 18; i++) {
          const u = i / 18,
            r = (0.33 - 0.22 * u) * power,
            h = 0.131 * sin(9 * u + j + cycle * 6)
          emit(
            lead - length * u,
            y + r * sin(angle) + h + u * u * 0.51,
            r * cos(angle),
            (0.15 + 0.06 * sin(j)) * power * (1 - u)
          )
        }
        strip(j % 2 ? rim : tone, j % 2 ? tone : light, glowAlpha, 0.63)
      }
      fan(1.38 * sign, 0.87 * power, 0.145, 3.54, light)
      return
    }
    if (style === 'wind') {
      fan(sign * (1.15 + 0.51 * cycle), 1.48 * power, 0.188, 3.26)
      fan(sign * (1.29 + 0.48 * cycle), 1.72 * power, 0.047, 3.51, light)
      fan(0.31 * sign, 1.28 * power, 0.098, 2.77, rim, light)
    } else if (style === 'flare') {
      for (let j = -1; j <= 1; j++) {
        fan(sign * 0.76 + j * 0.27, 1.41 * power + j * 0.21, 0.161, 3.53, rim, tone)
        fan(-sign * 1.28 + j * 0.23, 1.33 * power + j * 0.18, 0.049, 3.12, tone, white)
      }
    } else if (style === 'mist') {
      for (let i = 0; i < 8; i++) {
        const u = i / 8,
          f = 0.49 + u * (lead - 0.49)
        glow(p.x + dx * f, y + 0.19 * sin(i + cycle * 10), p.z + dz * f, 0.7 * radius, rim, 0.8 * glowAlpha)
      }
      fan(-sign * 1.55, 1.09 * power, 0.313, 4.7, rim, tone)
      fan(sign * 1.4, 0.85 * power, 0.074, 3.98, tone, light)
    }
    if (!reduced)
      for (let j = 0; j < 7; j++) {
        const u = (j + 0.37) / 8,
          h = sin(j * 3.91 + cycle * 5) * power * 0.53
        emit(0.49 + (lead - 0.49) * u, y + h, 0, 0.002)
        emit(0.63 + (lead - 0.49) * u, y + h * 0.89, 0, 0.048)
        emit(0.91 + (lead - 0.49) * u, y + h * 0.81, 0, 0.002)
        strip(tone, light, glowAlpha)
      }
  }

  function hit(e, reduce) {
    const t = e.age / e.duration,
      decay = 1 - t,
      fade = 1 - smooth(0.22, 0.96, t)
    const [rim, tone, light] = element[e.style] || palette[e.gear]
    const storm = e.gear === 4,
      big = e.damage > 20
    const scale = (e.damage < 10 ? 0.63 : big ? 1.08 : 0.93) * (storm ? 1.11 : 1) * (reduce ? 0.57 : 1)
    const grow = scale * (0.47 + 0.53 * (1 - decay ** 4))
    const drift = scale * (1 - decay ** 2)
    center.set(e.x, e.y, e.z).addScaledVector(normal, storm ? 0.58 : 0.42)
    const { x, y, z } = center
    const seed = e.id * 37
    glow(x, y, z, 1.34 * scale, tone, fade * (reduce ? 0.2 : 0.8))
    const count = reduce ? 6 : storm ? 18 : 13
    for (let j = 0; j < count; j++) {
      const a = (TAU * (j + 0.58 * random(j + seed))) / count + seed * 0.529
      const dx = cos(a),
        dy = sin(a)
      const outer = grow * (0.69 + 0.87 * random(seed + j + 29)) * (j % 3 === 0 ? 1.32 : 1)
      const start = outer * t ** 1.4
      const width = (j % 3 === 0 ? 0.143 : 0.071) * scale * decay
      const mid = start * 0.74 + outer * 0.26
      mark(start * dx, start * dy, 0)
      mark(mid * dx, mid * dy, width)
      mark(outer * dx, outer * dy, 0)
      strip(j % 2 ? tone : rim, j % 3 ? light : white, reduce ? 0.55 * fade : fade, j % 3 ? 0.48 : 0.72)
    }
    if (reduce) return
    // Two tapered brush strokes rotating in opposite directions.
    for (let j = 0; j < 3; j++) {
      const dir = j === 1 ? -1 : 1
      for (let k = 0; k <= 26; k++) {
        const u = k / 26,
          a = e.id * 1.32 + j * 2.7 + dir * (t * 2.85 + u * 2.76)
        const r = (0.73 + 0.18 * j) * grow * (1 - 0.34 * u)
        mark(cos(a) * r, sin(a) * r, (j === 2 ? 0.04 : 0.103) * scale * decay * sin(PI * u) ** 0.71)
      }
      strip(j === 2 ? light : tone, white, 0.94 * fade, 0.72)
    }
    if (storm) {
      // The bends are stable for the whole pulse, with narrow branches
      // splitting off the longest rays.
      for (let j = 0; j < 5; j++) {
        const a = seed + (j * TAU) / 5,
          dx = cos(a),
          dy = sin(a)
        for (let i = 0; i <= 9; i++) {
          const u = i / 9,
            d = (0.16 + 1.67 * u) * grow,
            h = 0.42 * (random(seed + 11 * j + i) - 0.5) * grow
          const bx = dx * d - dy * h,
            by = dy * d + dx * h
          mark(bx, by, 0.073 * decay * (1 - u * 0.97))
        }
        strip(rim, light, fade, 0.55)
      }
    }
    const core = scale * decay ** 2
    glow(x, y, z, core * 0.84, sun, fade)
    for (let j = 0; j < 4; j++) {
      const a = j * PI * 0.25 + 0.1 + seed * 0.4
      const r = core * (j % 2 ? 0.46 : 0.73)
      mark(-cos(a) * r, -sin(a) * r, 0)
      mark(0, 0, core * 0.234)
      mark(cos(a) * r, sin(a) * r, 0)
      strip(white, white, fade, 0.73)
    }
    for (let j = 0; j < 8; j++) {
      const a = seed + j * 2.4,
        r = scale * 0.54 + drift * (0.63 + 0.94 * random(j + seed))
      const w = scale * (j % 3 ? 0.088 : 0.178) * sin(PI * t) ** 0.54
      spark(cos(a) * r, sin(a) * r - 0.34 * t * t, w, 0.13 + sin(a) * 0.35, j % 2 ? light : white, fade)
    }
  }

  function charge(p, m, time, reduce) {
    const [rim, tone, light] = element[m.style]
    const { x, y, z, phase } = p
    const peak = m.hits[0],
      spin = phase * TAU
    const b = smooth(0, peak * 0.71, phase) * (1 - smooth(peak, 0.98, phase))
    const size = GEARS[p.moveGear || 1].reach * m.range
    if (b < 0.001) return
    const a = reduce ? 0.4 : 0.87
    ring(x, 0.075, z, size * 0.95, 0.001, tone, light, 0.41 * b, 0.024)
    if (m.style === 'wind') {
      const progress = smooth(0.03, 0.24, phase) * (1 - smooth(0.82, 1, phase))
      for (let j = 0; j < (reduce ? 2 : 6); j++) {
        for (let i = 0; i <= 49; i++) {
          const f = i / 49,
            ang = spin * 3 + j * 2.39 + f * TAU * 1.41
          const h = f * 3.2 - 0.11 + 0.16 * (j % 3)
          const r = (0.95 + f * f * size * 0.48 + 0.21 * (j % 3)) * progress
          point(x + r * cos(ang), h, z + r * sin(ang), progress * (j % 2 ? 0.057 : 0.156) * sin(PI * f))
        }
        strip(j % 2 ? light : tone, white, a * 0.85)
      }
    } else if (m.style === 'storm' || m.style === 'prism') {
      const h = y + 2.34 + 0.67 * b
      glow(x, h, z, 1.56 * b, tone, a)
      ring(x, h, z, b * 0.71, 0.35, tone, light, a, 0.061, 18)
      gem(x, h, z, 0.578 * b, tone, white, a, spin, m.style === 'storm' ? 0 : 5)
      if (!reduce)
        for (let j = 0; j < 4; j++) {
          const angle = spin + (j * PI) / 2
          const tx = x + cos(angle) * 1.02,
            tz = z + sin(angle) * 1.02
          if (m.style === 'storm')
            bolt(tx, h - 0.6, tz, x, h, z, 0.074, tone, white, b, 15 * j + floor(time * 13))
          else gem(tx, h - 0.37, tz, 0.214 * b, rim, light, a, spin + j)
        }
    } else {
      for (let j = 0; j < (reduce ? 1 : 3); j++) {
        const s = spin + (j * TAU) / 3,
          r = 0.83 + 0.41 * b
        ring(x, y + 0.61, z, r, 0.57, rim, light, b * a, 0.102, 21, s, 3.8)
      }
      if (m.style === 'seed') gem(x, y + 2.47, z, 0.52 * b, tone, light, a, spin, 5)
    }
  }
  function detonate(e, reduced) {
    const { style, x, z, age, duration } = e
    const colors = element[style]
    const [rim, tone, light] = colors
    const t = age / duration,
      open = 1 - (1 - min(1, t * 1.93)) ** 3
    const a = (1 - smooth(0.28, 0.99, t)) * (reduced ? 0.39 : 0.95)
    const amp = a * smooth(0, 0.14, t)
    const radius = 0.17 + e.range * open
    glow(x, 0.078, z, radius, tone, a * 0.54, true)
    ring(x, 0.08, z, radius, 0, tone, light, a, 0.112, 60)
    if (style === 'wind') return
    const n = reduced ? 5 : style === 'seed' ? 10 : 14
    const rot = t * TAU
    if (style === 'current' || style === 'mist' || style === 'flare') {
      for (let j = 0; j < 3; j++) {
        const up = j % 2 ? 1 : -1
        ring(
          x,
          0.37 + j * 0.17,
          z,
          radius * (0.67 + j * 0.09),
          0.16 * up,
          tone,
          j === 2 ? light : white,
          a,
          0.096,
          43,
          j + rot * up,
          4.87
        )
      }
    }
    for (let i = 0; i < n; i++) {
      const a0 = (i * TAU) / n + e.id
      const seed = i + e.id * 29
      const offset = random(seed),
        gain = 0.63 + 0.33 * offset
      const r = radius * gain
      const dx = cos(a0),
        dz = sin(a0),
        tx = x + r * dx,
        tz = z + r * dz
      const h = amp * (1.14 + offset * 1.17)
      if (style === 'kelp' || style === 'seed') {
        sprout(tx, tz, h * 0.83, dx * 0.32, colors, a, style === 'seed')
        for (let j = 0; j <= 16; j++) {
          const u = j / 16,
            offset = 0.17 * sin(u * 13 + i)
          point(
            x + u * dx * r - offset * dz,
            0.065 + abs(offset),
            z + u * dz * r + offset * dx,
            0.09 * (1 - u * 0.66)
          )
        }
        strip(rim, tone, a)
      } else if (style === 'prism') {
        const f = t * TAU + i * 0.39
        gem(tx, h, tz, 0.4 * amp, tone, white, a, f, i % 2 ? 0 : 5)
        point(tx, 0.05, tz, 0.002)
        point(tx, 0.44 * h, tz, 0.144)
        point(tx, h, tz, 0.046)
        strip(tone, light, 0.85 * a)
      } else if (style === 'petal') {
        gem(tx, 0.56 * h, tz, 0.62 * amp, tone, i % 2 ? light : white, a, rot, 5)
        for (let j = 0; j < 4; j++)
          gem(
            tx + sin(j * 3.7) * 0.46,
            0.36 * h + j * amp * 0.41,
            tz + 0.28 * cos(j),
            0.264 * a,
            rim,
            light,
            a,
            rot - j
          )
      } else if (style === 'storm' || style === 'current') {
        if (i % 2) continue
        const electric = style === 'current'
        bolt(
          electric ? x : tx + dx * 0.53,
          electric ? 1.27 : 5 + offset,
          electric ? z : tz,
          tx,
          0.31,
          tz,
          0.149,
          rim,
          light,
          a,
          seed
        )
        bolt(tx - 0.51, electric ? 1 : 4, tz - 0.07, tx, 0.12, tz, 0.06, tone, white, a, seed + 43)
        gem(tx, 0.124, tz, 0.348 * amp, light, white, a, rot, 6)
      } else if (style === 'ember') {
        for (let k = 0; k < 2; k++) {
          for (let j = 0; j <= 17; j++) {
            const u = j / 17
            point(
              tx + u * u * dx * 0.4 + 0.14 * sin(u * 7 - rot + i + k),
              0.02 + h * u,
              tz + 0.33 * u * dz,
              amp * (1 - u) * (k ? 0.244 : 0.409)
            )
          }
          strip(k ? tone : rim, k ? sun : tone, a)
        }
      } else if (style === 'frost' || style === 'coral') {
        const reef = style === 'coral'
        const vx = tx + dx * h * 0.28,
          vz = tz + dz * h * 0.28
        point(tx, 0.046, tz, 0.22 * amp)
        point(tx + dx * 0.21, 0.44 * h, tz + dz * 0.21, 0.273 * amp)
        point(vx, h, vz, reef ? 0.053 : 0.001)
        strip(rim, reef ? tone : light, a, 0.69)
        if (reef) {
          for (const s of [-1, 1]) {
            point(tx + dx * 0.14, 0.25 * h, tz + dz * 0.14, 0.1)
            point(tx + dx * 0.23 + 0.28 * s, 0.53 * h, tz + dz * 0.23, 0.085)
            point(vx + s * 0.26, 0.774 * h, vz, 0.025)
            strip(rim, light, a, 0.71)
          }
        } else gem(vx, h, vz, amp * 0.213, tone, white, a, rot, 6)
      } else if (style === 'tide') {
        for (let j = 0; j <= 16; j++) {
          const u = j / 16,
            f = sin(u * 2.36) * 0.63
          point(tx + dx * f, 0.054 + h * u, tz + dz * f, 0.276 * amp * (1 - u * 0.77))
        }
        strip(rim, tone, a)
        glow(tx + dx * 0.43, h, tz + dz * 0.43, 0.49 * amp, white, a)
        gem(tx + dx * 0.44, h, tz + dz * 0.44, 0.205 * amp, light, white, a, rot)
      } else if (style === 'mist') {
        glow(tx, h * 0.53, tz, 1.16 * amp, rim, 0.83 * a)
        if (i % 2) {
          for (const s of [-1, 1]) {
            point(tx + s * 0.018, h * 0.5, tz, 0)
            point(tx + s * 0.103, h * 0.52, tz, 0.039)
            point(tx + s * 0.235, h * 0.52 + 0.067, tz, 0)
            strip(tone, white, a)
          }
        }
      } else if (style === 'flare') {
        point(x + dx * 0.62, 0.22, z + dz * 0.62, 0.003)
        point(tx * 0.76 + x * 0.24, 0.44 * h, tz * 0.76 + z * 0.24, 0.15 * amp)
        point(tx, h, tz, 0.003)
        strip(rim, tone, a)
      }
    }
  }
  function condition(p, time, reduced) {
    const { x, y, z } = p
    const clock = reduced ? 0.52 : time
    if (p.shield > 0) {
      const [rim, tone, light] = p.id === 'resif' ? element.coral : element.current
      const strength = min(1, (p.shieldTime ?? 1) * 2)
      ring(x, y + 1.11, z, 1.24, PI * 0.48, tone, light, 0.79 * strength, 0.052, 12, clock * 0.45)
      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6 + clock * 0.81
        ring(
          x + 0.93 * cos(angle),
          y + 0.77 + 0.12 * sin(angle * 4),
          z + 0.93 * sin(angle),
          0.371,
          1.47,
          rim,
          light,
          0.8 * strength,
          0.032,
          6
        )
      }
    }
    if (p.veil > 0) {
      const opacity = min(1, p.veil * 12)
      for (let j = 0; j < 3; j++) {
        glow(
          x + sin(j * 4 + clock * 3) * 0.51,
          y + 0.62 + j * 0.36,
          z + 0.32,
          1,
          element.mist[0],
          opacity * 0.48
        )
        ring(
          x,
          y + 0.38 + j * 0.54,
          z,
          0.83,
          0.31,
          element.mist[1],
          element.mist[2],
          0.76 * opacity,
          0.08,
          18,
          j + clock * 7,
          4.41
        )
      }
    }
    if (p.slow > 0)
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 5 + clock
        gem(
          x + 0.49 * cos(a),
          y + 0.261,
          z + 0.39 * sin(a),
          0.18 * min(1, p.slow * 4),
          element.frost[1],
          white,
          0.82,
          clock
        )
      }
    if (p.burn > 0)
      for (let j = 0; j < 6; j++) {
        const a = (j * TAU) / 6,
          h = (clock * 1.92 + j * 0.37) % 1
        gem(
          x + 0.34 * cos(a),
          y + 0.19 + h,
          z + 0.34 * sin(a),
          0.21 * (1 - h),
          element.ember[1],
          sun,
          0.95,
          0.23 * sin(clock + j)
        )
      }
  }
  function wave(e, reduce) {
    const t = e.age / e.duration,
      expand = 1 - (1 - min(1, t * 1.77)) ** 3
    const [rim, tone, light] = element[e.style] || palette[e.gear]
    const fade = 1 - smooth(0.24, 0.97, t)
    const size = e.range || MOVES.slam.range * GEARS[e.gear].reach
    const x = e.x,
      z = e.z
    const alpha = reduce ? 0.41 : 0.96
    glow(x, 0.043, z, 3.8, tone, alpha * fade, true)
    if (e.style === 'stone') {
      const columns = reduce ? 7 : 12
      for (let j = 0; j < columns; j++) {
        const angle = (TAU * j) / columns + e.id
        const dx = cos(angle),
          dz = sin(angle)
        const noise = random(j + e.id)
        const r = size * (0.63 + 0.24 * noise) * expand
        const tx = x + dx * r,
          tz = z + dz * r
        const h = (1.1 + noise) * smooth(0.019, 0.19, t) * fade
        const vx = tx + dx * h * 0.38,
          vz = tz + dz * h * 0.38
        point(tx, 0.042, tz, 0.45 * fade)
        point(vx, 0.86 * h, vz, 0.321 * fade)
        point(vx, h, vz, 0.221 * fade)
        strip(rim, tone, alpha * fade)
        point(tx, 0.035, tz, 0.023 * fade)
        point(tx + 0.16 * dx, h * 0.45, tz + 0.16 * dz, 0.066 * fade)
        point(vx, h, vz, 0.02 * fade)
        strip(tone, light, alpha * fade)
        gem(vx, h * 1.24, vz, 0.211 * fade, rim, light, alpha * fade, angle + t * 9)
      }
    }
    // Forked cracks remain pinned to the wood, with a bright centre that
    // cools before the dark seam recedes.
    for (let j = 0; j < (reduce ? 6 : 14); j++) {
      const seed = e.id * 37 + j * 19,
        a = j * 2.4 + random(seed) * 0.23
      const dx = cos(a),
        dz = sin(a)
      const extent = size * (0.35 + 0.47 * random(seed + 1))
      const shown = min(10, expand * 14)
      let bx, bz
      for (let i = 0; i <= Math.ceil(shown); i++) {
        const f = min(i, shown) / 10
        const h = 0.46 * (random(seed + i + 5) - 0.5) * sin(PI * f)
        const u = x + dx * f * extent - dz * h,
          v = z + dz * f * extent + dx * h
        if (u * u + v * v > 89) break
        if (i === 4) {
          bx = u
          bz = v
        }
        point(u, 0.039, v, (0.119 - 0.11 * f) * fade)
      }
      strip(ink, t < 0.36 ? light : tone, fade * alpha, 0.52, true)
      if (bx === undefined) continue
      point(bx, 0.04, bz, 0.053 * fade)
      point(bx + dx * 0.42 - dz * 0.27, 0.04, bz + dz * 0.42 + dx * 0.27, 0.031 * fade)
      point(bx + dx * 0.69 - dz * 0.62, 0.04, bz + dz * 0.69 + dx * 0.62, 0)
      strip(ink, light, alpha * fade, 0.39, true)
    }
    for (let j = 0; j < (reduce ? 1 : 3); j++) {
      const r = 0.16 + size * expand * (1 - 0.097 * j)
      const opacity = 1 - smooth(0.17, 0.65, t)
      for (let i = 0; i <= 80; i++) {
        const a = (TAU * i) / 80
        const h = (0.058 + 0.21 * j + 0.13 * sin(5 * a + j) * j) * expand
        point(x + cos(a) * r, h + 0.039, z + sin(a) * r, opacity * (j === 0 ? 0.12 : 0.046))
      }
      strip(j === 2 ? light : tone, white, alpha * opacity, 0.61)
    }
    if (reduce) return
    for (let j = 0; j < 30; j++) {
      const a = j * 2.4 + e.id,
        v = random(j + e.id)
      const d = (0.45 + v * 3.1) * sqrt(t)
      const f = min(1, t * (1.04 + random(j + 23 + e.id) * 0.79))
      const y = f * (1 - f) * (2.18 + v * 4.6)
      const bx = x + d * cos(a),
        bz = z + d * sin(a)
      const width = (j % 3 ? 0.04 : 0.105) * (1 - f)
      point(bx - 0.15 * cos(a), y - 0.26 * (1 - 2 * f), bz - 0.15 * sin(a), 0)
      point(bx, y, bz, width)
      point(bx + 0.086 * cos(a), y + 0.13 * (1 - 2 * f), bz + 0.086 * sin(a), 0)
      strip(j % 3 ? tone : ink, j % 3 ? white : rim, fade, 0.52)
    }
  }

  function effect(e, state, reduced) {
    if (e.type !== 'hit' && e.type !== 'wave') return
    const who = state.fighters[e.i],
      attacker = e.type === 'hit' ? state.fighters[e.source ?? (e.i ? 0 : 1)] : who
    if (!who || !attacker) return
    const dx = who.x - attacker.x,
      dz = who.z - attacker.z
    const shift = e.type === 'hit' ? 0.31 / max(0.001, Math.hypot(dx, dz)) : 0
    const gear = attacker.moveGear || attacker.gear || 1
    const kit = moveKit(attacker.id, 'slam')
    const style = kit.style
    const stage = beat(kit.hits, attacker.phase).k
    const range = kit.range * GEARS[gear].reach * (style === 'seed' ? [0.46, 0.75, 1][stage] : 1)
    if (events.length === 8) events.shift()
    events.push({
      id: e.id || 0,
      type: e.type,
      damage: e.value,
      gear,
      style,
      range,
      reduced,
      x: who.x - dx * shift,
      y: who.y + 1.34,
      z: who.z - dz * shift,
      age: 0,
      duration: e.type === 'wave' ? (kit.hits.length > 1 ? 0.39 : 0.71) : e.value < 10 ? 0.19 : 0.332,
    })
  }
  function update(time, dt, fighters, reduced, camera, orbs = []) {
    begin(camera)
    for (const orb of orbs) seedOrb(orb, time, reduced)
    for (const p of fighters) {
      if (p.hp <= 0) continue
      condition(p, time, reduced)
      const kit = moveKit(p.id, p.move)
      if (kit && kit.style !== 'stretch') {
        if (p.move === 'punch' || p.move === 'flurry') strike(p, kit, time, reduced)
        if (p.move === 'slam') charge(p, kit, time, reduced)
        continue
      }
      if (p.move === 'punch' || p.move === 'flurry') punch(p, time, reduced)
      if (p.move === 'slam') spin(p, reduced)
    }
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i]
      e.age += dt
      if (e.age >= e.duration) {
        events.splice(i, 1)
        continue
      }
      const draw = e.type === 'wave' ? (e.style === 'stretch' || e.style === 'stone' ? wave : detonate) : hit
      draw(e, reduced || e.reduced)
    }
    flush()
  }
  function clear() {
    events.length = 0
    begin()
    flush()
  }
  return { effect, update, clear }
}
