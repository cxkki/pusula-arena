import * as T from 'three'

const { sin, cos, PI, min, max, abs, sqrt } = Math
const TAU = 2 * PI
const fract = (x) => x - Math.floor(x)
const noise = (i) => fract(sin(187.51 * i + 71.2) * 497.43)
const colors = [
  null,
  null,
  [0x00b8ce, 0x00f6d5, 0x6cfff5],
  [0xff5010, 0xffae03, 0xffe630],
  [0x4823ff, 0x00aaff, 0xc13cff],
].map((set) => set && set.map((hex) => new T.Color(hex)))

// All strokes, sparks and glows for one fighter share a single draw. The two
// transverse coordinates also work as a radial gradient on a four-point glow.
function makeBrush(scene) {
  const capacity = 1920
  const geo = new T.BufferGeometry()
  function attribute(size, length = capacity, Type = Float32Array) {
    return new T.BufferAttribute(new Type(length * size), size).setUsage(T.DynamicDrawUsage)
  }
  const position = attribute(3)
  const profile = attribute(4)
  const paint = attribute(3)
  const index = attribute(1, capacity * 3, Uint16Array)
  geo.setAttribute('position', position)
  geo.setAttribute('profile', profile)
  geo.setAttribute('paint', paint)
  geo.setIndex(index)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 paint;
      attribute vec4 profile;
      varying vec3 vPaint;
      varying vec4 vProfile;
      void main() {
        vPaint = paint;
        vProfile = profile;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 vPaint;
      varying vec4 vProfile;
      void main() {
        float distanceFromCore = length(vProfile.xy);
        float feather = max(0., 1. - distanceFromCore);
        float halo = feather * feather;
        float ink = smoothstep(.49, .56, feather);
        float hot = smoothstep(.69, .86, feather);
        float opacity = mix(halo, max(ink, feather), min(1., vProfile.w * 1.5));
        gl_FragColor = vec4(mix(vPaint, vec3(1.), hot * vProfile.w), opacity * vProfile.z);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Power trails'
  mesh.visible = false
  mesh.frustumCulled = false
  scene.add(mesh)

  let count = 0,
    indices = 0,
    length = 0
  const path = new Float32Array(64 * 4)
  function point(x, y, z, width) {
    path[length++] = x
    path[length++] = y
    path[length++] = z
    path[length++] = width
  }
  function vertex(x, y, z, u, v, color, alpha, heat) {
    position.setXYZ(count, x, y, z)
    paint.setXYZ(count, color.r, color.g, color.b)
    profile.setXYZW(count++, u, v, alpha, heat)
  }
  function connect() {
    const n = count - 4,
      a = index.array
    a[indices++] = n
    a[indices++] = n + 1
    a[indices++] = n + 2
    a[indices++] = n + 1
    a[indices++] = n + 3
    a[indices++] = n + 2
  }
  function stroke(color, alpha = 1, heat = 1) {
    for (let k = 0; k < length; k += 4) {
      const prev = max(0, k - 4),
        next = min(length - 4, k + 4)
      const dx = path[next] - path[prev]
      const dy = path[next + 1] - path[prev + 1] - 0.2 * (path[next + 2] - path[prev + 2])
      const scale = path[k + 3] / max(0.0001, sqrt(dx * dx + dy * dy))
      const x = path[k],
        y = path[k + 1],
        z = path[k + 2]
      vertex(x - dy * scale, y + dx * scale, z, -1, 0, color, alpha, heat)
      vertex(x + dy * scale, y - dx * scale, z, 1, 0, color, alpha, heat)
      if (k) connect()
    }
    length = 0
  }
  function glow(x, y, z, w, h, color, alpha, floor = false) {
    for (let i = 0; i < 4; i++) {
      const u = (i & 1) * 2 - 1,
        v = i < 2 ? -1 : 1
      vertex(x + u * w, floor ? y : y + v * h, floor ? z + v * h : z, u, v, color, alpha, 0)
    }
    connect()
  }
  function dart(x, y, z, dx, dy, w, color, alpha) {
    point(x - dx, y - dy, z, 0.0001)
    point(x, y, z, w)
    point(x + dx, y + dy, z, 0.0001)
    stroke(color, alpha)
  }
  function flush() {
    geo.setDrawRange(0, indices)
    for (const attr of [position, paint, profile, index]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, attr === index ? indices : count * attr.itemSize)
      attr.needsUpdate = true
    }
    count = indices = 0
  }
  return { mesh, glow, point, stroke, dart, flush }
}

function makeAura(scene, slot) {
  const { mesh, glow, point, stroke, dart, flush } = makeBrush(scene)
  let clock = 0,
    pulse = 0,
    gear = 1,
    vx = 0,
    vz = 0,
    power = 0
  let rim, light, accent
  function orbit(start, sweep, radius, elevation, rise, width, color, opacity) {
    for (let i = 0; i <= 28; i++) {
      const t = i / 28,
        a = start + sweep * t
      const taper = sin(t * PI)
      point(cos(a) * radius, elevation + rise * t, sin(a) * radius * 0.85, width * taper)
    }
    stroke(color, opacity)
  }
  function wind() {
    // Bank a pair of crescent-shaped gusts behind the shoulders. The moving
    // part of the wake follows actual displacement, including strafing.
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1,
        angle = clock * 4 + k * PI
      for (let i = 0; i <= 20; i++) {
        const t = i / 20
        const x = 0.35 + 0.62 * sin(t * 3.34 + 0.1 * sin(angle)) + 0.15 * cos(angle - t * 5)
        const y = 0.2 + t * 1.94 + 0.27 * sin(angle - t * 2.8)
        point(x * side - vx * 0.48 * t, y, -0.2 - 0.35 * t - vz * 0.45 * t, 0.088 * sin(PI * t))
      }
      stroke(k ? light : rim, 0.92)
    }
    for (let k = 0; k < 7; k++) {
      const t = fract(clock * 2.45 + k * 0.418)
      const y = 0.24 + noise(k) * 1.48
      const d = 0.19 + t * 1.1,
        x = (k % 2 ? 1 : -1) * (0.47 + noise(k + 17) * 0.27)
      point(x - vx * d, y, -0.32 - vz * d, 0.001)
      point(x - vx * (d + 0.3), y + 0.086, -0.32 - vz * (d + 0.3), 0.05)
      point(x - vx * (d + 0.96), y + 0.22, -0.32 - vz * (d + 0.96), 0.001)
      stroke(accent, min(1, power + 0.23) * sin(t * PI))
    }
  }
  function flames(storm) {
    for (let j = 0; j < (storm ? 8 : 6); j++) {
      const s = j % 2 ? 1 : -1,
        pair = j >> 1
      const phase = clock * (storm ? 5.2 : 3.8) + j * 2.17
      const h = (pair === 0 ? 2.56 : 1.65 + 0.44 * cos(j)) + 0.23 * sin(phase) + pulse * 0.48
      const base = 0.24 + pair * 0.13
      for (let i = 0; i <= 18; i++) {
        const t = i / 18,
          curve = sin(t * PI)
        const twist = t * 8.4 - phase
        const x = base + 0.39 * curve + 0.16 * t + (0.09 + 0.078 * t) * sin(twist)
        const y = 0.11 + t * h + 0.083 * t * cos(twist)
        const scale = (pair === 0 ? 0.29 : 0.18) * (storm ? 1.12 : 0.77)
        const width = scale * curve * (1.09 - t) * (1 + 0.26 * sin(twist + 2))
        point(s * x - vx * t * 0.46, y, -0.58 + 0.17 * pair, width)
      }
      stroke(pair === 0 ? rim : pair === 1 ? light : accent, pair ? 0.82 : 0.77, pair ? 0.87 : 0.34)
    }
  }
  function lightning() {
    // Each discharge forks in two. Hold a bolt's bends until it fades instead
    // of replacing them with a different random shape every rendered frame.
    for (let k = 0; k < 3; k++) {
      const age = clock * 2.48 + k * 0.367,
        frame = Math.floor(age)
      const visible = min(1, 1.5 * sin(fract(age) * PI) ** 2 + pulse * 0.7)
      if (visible < 0.05) continue
      const side = k === 2 ? (frame % 2 ? 1 : -1) : k ? 1 : -1
      const seed = frame * 19 + k * 71
      const h = 1.49 + noise(seed) * 0.93 + pulse * 0.63
      const base = k === 2 ? 0.54 : 0.81
      let forkX, forkY
      for (let i = 0; i <= 10; i++) {
        const t = i / 10
        const x = side * (base + 0.32 * sin(t * PI) + 0.47 * (noise(seed + i) - 0.52))
        const y = 0.098 + h * (1 - t) + 0.083 * sin(i * 5)
        if (i === 6) {
          forkX = x
          forkY = y
        }
        point(x, y, -0.08, (0.046 + 0.025 * pulse) * (i === 0 || i === 10 ? 0.07 : 1))
      }
      stroke(k === 1 ? light : accent, visible)
      point(forkX, forkY, -0.08, 0.03)
      point(forkX + side * 0.24, forkY - 0.1, -0.08, 0.036)
      point(forkX + side * 0.2, forkY - 0.2, -0.08, 0.023)
      point(forkX + side * 0.48, forkY - 0.43, -0.08, 0.001)
      stroke(light, visible)
    }
  }
  function sparks() {
    const n = gear === 2 ? 11 : gear === 3 ? 22 : 27
    for (let j = 0; j < n; j++) {
      const phase = fract(clock * (0.53 + noise(j + 29) * 0.76) + j * 0.618)
      const a = j * 2.4 + phase * 1.32
      const r = 0.69 + noise(j * 3) * 0.71 + pulse * 0.26
      const x = r * cos(a) - vx * phase * 0.84
      const y = 0.11 + phase * (1.46 + noise(j) * 1.55)
      const z = 0.79 * r * sin(a) - 0.23 - vz * phase * 0.4
      if (z > 0 && abs(x) < 0.57 && y > 0.93) continue
      const size = sin(PI * phase) * (0.033 + noise(j * 2) * 0.043)
      const paint = j % 2 ? light : accent
      const glint = j % 5 === 0
      dart(x, y, z, glint ? 0 : size * 0.5, size * (glint ? 2.2 : 1.45), size, paint, 0.99)
      if (glint) {
        dart(x, y, z, size * 1.48, 0, size * 0.79, paint, 0.95)
        glow(x, y, z, size * 4, size * 4, paint, 0.72)
      }
    }
  }
  function transform() {
    const age = 1 - pulse,
      growth = 1 - pulse * pulse
    const scale = gear === 4 ? 1 : 0.79
    const size = scale * (1.08 + 2.36 * growth)
    orbit(0, TAU, size, 0.11, 0, 0.143 * pulse, light, 0.96)
    orbit(PI, TAU, size * 0.9, 0.15, 0, 0.08 * pulse, accent, 0.9)
    for (let j = 0; j < 19; j++) {
      const a = (TAU * j) / 19 + 0.094 * sin(j * 4)
      const dx = cos(a),
        dy = sin(a)
      const ray = scale * (1.31 + noise(j + 41) * 0.93 + growth * 1.36)
      const start = ray * (0.29 + age * 0.68)
      const width = (0.108 + noise(j + 11) * 0.15) * pulse
      point(start * dx, 1.02 + start * dy, -0.73, 0.001)
      point((start * 0.68 + ray * 0.32) * dx, 1.02 + (start * 0.68 + ray * 0.32) * dy, -0.73, width)
      point(ray * dx, 1.02 + ray * dy, -0.73, 0.001)
      stroke(j % 3 ? light : accent, min(1, pulse * 1.68))
    }
  }
  function update(time, dt, p, reduceMotion) {
    if (!p || !colors[p.gear] || p.hp <= 0) {
      clear()
      return
    }
    const reduced = !!reduceMotion
    clock = slot * 1.48 + (reduced ? 0.66 : time)
    pulse = reduced ? 0 : max(0, min(1, p.gearPulse || 0))
    gear = p.gear
    ;[rim, light, accent] = colors[gear]
    if (mesh.visible && dt > 0 && !reduced) {
      const gain = 1 - Math.exp(-19 * dt)
      const x = p.x - mesh.position.x,
        z = p.z - mesh.position.z
      const k = 1 / max(0.55 * Math.hypot(x, z), 6 * dt)
      vx += (x * k - vx) * gain
      vz += (z * k - vz) * gain
    } else if (reduced) vx = vz = 0
    power = min(1, Math.hypot(vx, vz))
    mesh.visible = true
    mesh.position.set(p.x, p.y, p.z)
    const storm = gear === 4
    const strength = reduced ? 0.46 : storm ? 0.87 : 0.63
    glow(0, 1.22, -0.75, 1.57 + pulse, 2.1 + pulse, rim, strength + 0.25 * pulse)
    glow(0, 0.042, 0, 1.43 + pulse, 1.43 + pulse, light, strength, true)
    for (let side = -1; side <= 1; side += 2) {
      glow(side * 0.56, 1.12, -0.46, 0.71, 1.67, light, strength)
    }
    if (pulse > 0.01) transform()
    if (gear === 2) wind()
    else flames(storm)
    if (storm && !reduced) lightning()
    const spin = clock * (gear === 2 ? 6.1 : 3.47)
    orbit(spin, PI * 1.43, 0.95 + pulse * 0.4, 0.078, 0.38, 0.071, light, 0.96)
    orbit(spin + PI, PI * 1.23, 0.95 + pulse * 0.26, 0.15, 0.81, 0.049, accent, 0.85)
    if (!reduced) sparks()
    flush()
  }
  function clear() {
    mesh.visible = false
    vx = vz = 0
  }
  return { update, clear }
}

export function createPowerEffects(scene) {
  const auras = [makeAura(scene, 0), makeAura(scene, 1)]
  return {
    update(time, dt, fighters, reduceMotion) {
      while (auras.length < fighters.length) auras.push(makeAura(scene, auras.length))
      for (let i = 0; i < auras.length; i++) auras[i].update(time, dt, fighters[i], reduceMotion)
    },
    clear() {
      for (const aura of auras) aura.clear()
    },
  }
}
