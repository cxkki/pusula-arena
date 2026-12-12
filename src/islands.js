import * as THREE from 'three'

// Each island uses a ten-unit coastline in local space. The static landscape,
// architecture, and plants share one mesh with hand-tinted vertex colours.
const TAU = Math.PI * 2
const { sin, cos } = Math
const ink = 0x273148,
  cedar = 0x884331,
  teak = 0xb96438,
  trim = 0xffdc9e
const chalk = 0xfff4da,
  scarlet = 0xe23331,
  sun = 0xffbc2c,
  sea = 0x087d8b
const limestone = [0x795859, 0x996453, 0xbf855e, 0xe3aa74, 0xffce8f]
const slate = [0x283656, 0x3a485e, 0x586776, 0x74828a, 0x96928a]
const moss = [0x216d4e, 0x40953e, 0x80be36, 0xb9dc3d]
const paints = new Map()
const color = (value) => {
  if (typeof value !== 'number') return value
  if (!paints.has(value)) paints.set(value, new THREE.Color(value))
  return paints.get(value)
}
const tint = (value, factor) => color(value).clone().multiplyScalar(factor)
const offset = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z]
const blend = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t)

export function createIsland(kind, radius, seed = 1) {
  const root = new THREE.Group()
  root.name = 'Island / ' + kind
  root.scale.setScalar(radius / 10)
  let state =
    typeof seed === 'number'
      ? seed | 0
      : [...String(seed)].reduce((s, c) => (Math.imul(s, 31) + c.charCodeAt(0)) | 0, 0)
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return (state >>> 0) / 4294967296
  }
  const pick = (array) => array[Math.floor(rand() * array.length)]
  const vertices = [],
    colors = [],
    flags = []
  function point(p, c) {
    vertices.push(...p)
    const { r, g, b } = color(c)
    colors.push(r, g, b)
  }
  function tri(a, b, c, ca, cb = ca, cc = ca) {
    point(a, ca)
    point(b, cb)
    point(c, cc)
  }
  function quad(a, b, c, d, bottom, top = bottom) {
    tri(a, b, c, bottom, bottom, top)
    tri(a, c, d, bottom, top, top)
  }
  function join(a, b, c, shade = 0.84, noise = 0) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      const paint = noise ? tint(c, 1 + noise * (rand() - 0.5)) : c
      quad(a[i], a[j], b[j], b[i], tint(paint, shade), paint)
    }
  }
  function cap(rim, center, c) {
    rim.forEach((v, i) => tri(center, v, rim[(i + 1) % rim.length], c))
  }
  function circle(x, y, z, r, n, start = 0) {
    return Array.from({ length: n }, (_, i) => [
      x + sin(start + (TAU * i) / n) * r,
      y,
      z + cos(start + (TAU * i) / n) * r,
    ])
  }
  function column(x, y, z, bottom, top, h, c, n = 10, shade = 0.8) {
    const rim = circle(x, y + h, z, top, n, Math.PI / n)
    join(circle(x, y, z, bottom, n, Math.PI / n), rim, c, shade)
    if (top) cap(rim, [x, y + h, z], c)
  }
  function plank(a, b, r, c, end = r) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize()
    const l = new THREE.Vector3(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0)
    const w = l.cross(dir).normalize()
    const h = new THREE.Vector3().crossVectors(dir, w)
    const edge = (v, s) =>
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([u, k]) =>
        new THREE.Vector3()
          .fromArray(v)
          .addScaledVector(w, u * s)
          .addScaledVector(h, k * s)
          .toArray()
      )
    const low = edge(a, r),
      high = edge(b, end)
    join(low, high, c)
    quad(...high, c)
  }
  function frame(x, y, z, yaw = 0) {
    const s = sin(yaw),
      c = cos(yaw)
    return (u, v, w) => [x + u * c + w * s, y + v, z + w * c - u * s]
  }
  function box(f, x, y, z, width, height, depth, paint, shade = 0.78) {
    const rim = (h) =>
      [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([u, v]) => f(x + (u * width) / 2, h, z + (v * depth) / 2))
    const top = rim(y + height)
    join(rim(y), top, paint, shade)
    quad(...top, paint)
  }
  const scene = frame(0, 0, 0)
  function flag(x, y, z, height, width, paint) {
    column(x, y, z, 0.045, 0.03, height, cedar, 6)
    column(x, y + height, z, 0.075, 0.05, 0.13, sun, 6)
    const geo = new THREE.PlaneGeometry(width, width * 0.54, 7, 2)
    geo.translate(width / 2, -width * 0.27, 0)
    const cloth = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: paint, side: THREE.DoubleSide }))
    cloth.position.set(x, y + height - 0.04, z)
    cloth.frustumCulled = false
    root.add(cloth)
    flags.push({
      pos: geo.attributes.position,
      base: geo.attributes.position.array.slice(),
      width,
      phase: rand() * TAU,
    })
  }
  function bunting(a, b, count) {
    const string = (t) => offset(blend(a, b, t), 0, -0.38 * sin(Math.PI * t), 0)
    const shades = [scarlet, sun, sea, chalk]
    for (let i = 0; i < count; i++) {
      const p = string(i / count),
        q = string((i + 1) / count)
      plank(p, q, 0.012, cedar)
      tri(blend(p, q, 0.12), offset(blend(p, q, 0.5), 0, -0.36, 0.07), blend(p, q, 0.88), shades[i % 4])
    }
  }

  // Irregular concentric slices form the wet shoreline, sand and turf.
  const beachHeight = (r) => (r < 5 ? 1.17 : 1.17 - (r - 5) * 0.234)
  function beach() {
    const n = kind === 'wild' ? 23 : 36
    const phase = rand() * TAU
    const edges = Array.from(
      { length: n },
      (_, i) => 1 + 0.029 * sin(((TAU * i) / n) * 5 + phase) + 0.038 * (rand() - 0.5)
    )
    const steps = [
      [10.5, -0.8, 0x77b899],
      [10, 0, 0xf3bd75],
      [9.56, 0.12, 0xf5c371],
      [8.35, 0.39, 0xffdf8f],
      [7, 0.69, 0xffe399],
      [6.8, 0.74, 0xbfd652],
      [6, 1, 0x92c736],
      [4.6, 1.18, 0x92cc35],
    ]
    let rim
    for (const [r, y, paint] of steps) {
      const next = edges.map((w, i) => {
        const a = (i * TAU) / n,
          d = r * w * (r < 8 ? 1 + 0.06 * sin(a * 3 + phase) : 1)
        return [sin(a) * d, y + (r > 9 ? 0 : 0.065 * rand()), cos(a) * d]
      })
      if (rim) join(rim, next, paint, 0.97, 0.08)
      rim = next
    }
    cap(rim, [0, 1.24, 0], 0x81bf38)
    for (let i = 0; i < 68; i++) {
      const angle = rand() * TAU,
        r = 7.5 + 2.2 * rand()
      const p = [r * sin(angle), beachHeight(r) + 0.06, r * cos(angle)]
      const k = 0.06 + 0.2 * rand()
      tri(
        offset(p, -k, 0.003, 0),
        offset(p, k, 0, -0.44 * k),
        offset(p, k * 0.25, 0, 0.35 * k),
        pick([0xfff5ba, 0xd79c5a, 0xffe598])
      )
    }
  }
  function mound(x, y, z, r, h, c, stretch = 1) {
    const start = rand()
    const make = (rad, dy) =>
      circle(x, y + dy, z, rad, 6, start).map(([u, v, w]) => [
        u + dy * 0.12,
        v + rand() * h * 0.11,
        z + (w - z) * stretch,
      ])
    const mid = make(r, h * 0.33),
      top = make(0.63 * r, h * 0.83)
    join(make(r * 0.83, -0.24 * h), mid, tint(c, 0.72), 0.52)
    join(mid, top, c, 0.76, 0.27)
    cap(top, [x + h * 0.14, y + h, z], tint(c, 1.16))
  }
  function shrubs(x, y, z, size = 1, count = 4) {
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count,
        r = size * (0.5 + 0.35 * rand())
      mound(
        x + 0.52 * size * sin(a),
        y - 0.12,
        z + 0.57 * size * cos(a),
        r,
        r * (1.1 + 0.58 * rand()),
        pick([0x489e32, 0x69b835, 0x2d953f, 0x89c733])
      )
    }
  }
  function crag(x, y, z, r, h, palette, lean = 0.1, grass = true, width = 1, n = 9) {
    const drift = rand() * TAU
    const edges = Array.from({ length: n }, () => 0.87 + rand() * 0.28)
    const body = [
      [0, 1.08],
      [0.25, 0.98],
      [0.32, 0.91],
      [0.68, 0.87],
      [0.94, 0.7],
    ]
    if (grass) body.push([0.951, 0.76], [1, 0.69])
    let rim
    for (let i = 0; i < body.length; i++) {
      const [t, rad] = body[i]
      const next = edges.map((w, j) => {
        const angle = (j * TAU) / n + drift + 0.09 * t
        const d = r * rad * w * (0.94 + rand() * 0.12)
        return [
          x + sin(angle) * d * width + lean * r * t,
          y + h * t - (i < 5 ? 0.074 : 0.018) * h * rand(),
          z + cos(angle) * d,
        ]
      })
      if (rim) join(rim, next, i < 5 ? palette[i - 1] : moss[i - 5], i === 3 ? 0.76 : 0.88, 0.29)
      rim = next
    }
    cap(rim, [x + lean * r, y + h, z], grass ? moss[2] : palette[4])
  }
  function palm(x, y, z, scale, angle) {
    const bend = 0.55 + rand() * 1.13
    const trunk = (t) => [
      x + sin(angle) * bend * scale * t * (2 - t),
      y + scale * 3.92 * t,
      z + cos(angle) * bend * scale * t * (2 - t),
    ]
    let prev
    for (let i = 0; i <= 8; i++) {
      const r = scale * (0.225 - 0.014 * i)
      const ring = circle(...trunk(i / 8), r, 6)
      if (prev) join(prev, ring, i % 2 ? 0xb76836 : 0xd08b4d, 0.64, 0.14)
      prev = ring
    }
    const top = trunk(1)
    const spin = rand() * TAU
    for (let i = 0; i < 11; i++) {
      const a = spin + i * 2.4,
        base = frame(...top, a)
      const low = i < 6,
        length = scale * (low ? 2.6 : 1.88) * (0.8 + 0.35 * rand())
      const paint = low ? pick([0x149543, 0x269633, 0x388d29]) : pick([0x70ba23, 0x8acb2a, 0x56b633])
      const leaf = (t, sign = 0) => {
        const w = sin(t * Math.PI) * 0.43 * scale
        return base(
          sign * w + 0.13 * t * t,
          scale * (2.9 * t - t * t * (low ? 3.78 : 2.42)) - (sign ? w * 0.5 : 0),
          t * length
        )
      }
      for (const s of [-1, 1]) {
        const shade = tint(paint, s === 1 ? 0.75 : 1.04)
        tri(leaf(0), leaf(0.32, s), leaf(0.32), tint(shade, 0.5), shade, shade)
        quad(leaf(0.32), leaf(0.32, s), leaf(0.63, s), leaf(0.63), shade, tint(shade, 1.3))
        tri(leaf(0.63), leaf(0.63, s), leaf(0.72, s), shade)
        tri(leaf(0.63), leaf(0.78, s), leaf(1), shade, shade, tint(shade, 1.15))
      }
    }
    for (let j = 0; j < 3; j++) {
      mound(
        ...offset(top, 0.21 * scale * sin(j * 2.1), -0.34 * scale, 0.21 * scale * cos(j * 2.1)),
        0.18 * scale,
        0.28 * scale,
        j ? 0x85402a : 0xf99225
      )
    }
  }
  function shoreDetails() {
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.4 + 0.25 * rand()) * TAU) / 14
      const r = 5.8 + rand() * 1.4
      if (cos(a) > 0.94 && kind !== 'wild') continue
      shrubs(sin(a) * r, beachHeight(r) - 0.12, cos(a) * r, 0.62 + 0.61 * rand(), 3)
    }
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.4 + 0.3 * rand()) * TAU) / 9
      if (cos(a) > 0.87) continue
      const r = 8.5 + rand() * 1.4
      const x = sin(a) * r,
        y = beachHeight(r) - 0.13,
        z = cos(a) * r
      const k = rand() * 0.9 + 0.32
      mound(x, y, z, k, 0.96 * k, slate[3], 1.2)
      mound(x + k, y - 0.12, z + k * 0.45, k * 0.58, 0.48 * k, slate[4])
    }
  }

  function lighthouse(x, y, z) {
    column(x, y - 0.45, z, 1.72, 1.44, 0.84, slate[1], 12)
    for (let i = 0; i < 5; i++) {
      const r = 1.37 - i * 0.093
      column(x, y + 0.33 + i * 1.33, z, r, r - 0.093, 1.33, i % 2 ? scarlet : chalk, 14)
      if (!(i % 2)) {
        const win = frame(x, y + 0.35 + i * 1.33, z, i * 0.58 - 0.81)
        box(win, 0, 0.17, r - 0.09, 0.32, 0.65, 0.12, ink)
        box(win, 0, 0.26, r - 0.036, 0.2, 0.44, 0.04, sea)
      }
    }
    const b = y + 6.96
    column(x, b, z, 0.94, 1.38, 0.36, ink, 14)
    column(x, b + 0.35, z, 1.41, 1.41, 0.15, scarlet, 14)
    column(x, b + 0.5, z, 0.82, 0.76, 1.12, sun, 10)
    column(x, b + 1.6, z, 1.01, 1.04, 0.13, ink, 10)
    column(x, b + 1.73, z, 1.06, 0.18, 0.79, scarlet, 10)
    column(x, b + 2.5, z, 0.14, 0.04, 0.59, sun, 7)
    const rail = circle(x, b + 1.02, z, 1.31, 12)
    rail.forEach((v, i) => {
      plank(offset(v, 0, -0.54, 0), v, 0.03, ink)
      plank(v, rail[(i + 1) % rail.length], 0.034, ink)
    })
    for (const p of circle(x, b + 0.48, z, 0.8, 8)) column(...p, 0.057, 0.057, 1.16, ink, 5)
  }
  function home(x, y, z, yaw, w, h, roof) {
    const f = frame(x, y, z, yaw)
    const d = w * 0.83,
      edge = d / 2,
      peak = h + 0.42 * w
    const plaster = pick([0xffefbf, 0xffcf84, chalk, 0xf6c285])
    box(f, 0, -0.52, 0, w + 0.12, 0.68, d + 0.12, slate[2])
    box(f, 0, 0.1, 0, w, h - 0.1, d, plaster)
    for (const s of [-1, 1]) {
      tri(f(-w / 2, h, edge * s), f(w / 2, h, edge * s), f(0, peak, edge * s), plaster)
      for (const side of [-1, 1]) {
        box(f, s * (w / 2 - 0.04), 0.07, side * edge, 0.11, h - 0.06, 0.1, cedar)
        box(f, (s * w) / 2, 0.36, side * d * 0.23, 0.065, 0.57, 0.41, ink)
        box(f, s * (w / 2 + 0.03), 0.41, side * d * 0.23, 0.04, 0.46, 0.32, sea)
      }
      const e = s * (w * 0.5 + 0.19)
      const ridge = (v) => f(0, peak + 0.13, v * (edge + 0.21))
      const eave = (v) => f(e, h - 0.07, v * (edge + 0.21))
      quad(eave(-1), eave(1), ridge(1), ridge(-1), tint(roof, 0.79), roof)
      for (const side of [-1, 1]) plank(eave(side), ridge(side), 0.057, tint(roof, 1.18))
      plank(eave(-1), eave(1), 0.07, tint(roof, 0.6))
      for (let i = 1; i < 5; i++) {
        plank(
          blend(eave(-1), ridge(-1), i / 5),
          blend(eave(1), ridge(1), i / 5),
          0.028,
          tint(roof, i % 2 ? 0.74 : 1.12)
        )
      }
      box(f, 0.31 * w * s, 0.43, edge + 0.02, 0.44, 0.58, 0.12, sea)
      box(f, 0.31 * w * s, 0.5, edge + 0.1, 0.26, 0.44, 0.07, ink)
      box(f, 0.31 * w * s, 0.39, edge + 0.1, 0.49, 0.08, 0.14, cedar)
    }
    box(f, 0, 0.07, edge + 0.04, 0.52, 1.06, 0.13, cedar)
    box(f, 0, 0.11, edge + 0.11, 0.38, 0.88, 0.065, sea)
    box(f, 0, h - 0.1, edge + 0.025, w, 0.12, 0.12, cedar)
    box(f, 0, h + 0.11, edge + 0.05, 0.35, 0.33, 0.09, ink)
    if (h > 2.12)
      for (const s of [-1, 1]) {
        box(f, s * 0.22 * w, h - 0.91, edge + 0.04, 0.48, 0.57, 0.11, ink)
        box(f, s * 0.22 * w, h - 0.81, edge + 0.1, 0.34, 0.41, 0.06, 0x4da2b0)
      }
    box(f, -0.27 * w, h + 0.05, -0.13 * d, 0.34, 0.41 * w, 0.4, plaster)
    box(f, -0.27 * w, peak, -0.13 * d, 0.43, 0.14, 0.49, cedar)
    if (z > 2) {
      for (let k = 0; k < 7; k++) {
        const a = (k / 7 - 0.5) * w,
          b = a + w / 7
        const paint = k % 2 ? chalk : roof
        quad(f(a, 1.18, edge + 0.75), f(b, 1.18, edge + 0.75), f(b, 1.44, edge), f(a, 1.44, edge), paint)
        quad(
          f(a, 1.02, edge + 0.75),
          f(b, 1.02, edge + 0.75),
          f(b, 1.19, edge + 0.75),
          f(a, 1.19, edge + 0.75),
          paint
        )
      }
    }
  }
  function pier() {
    for (let i = 0; i < 18; i++)
      box(scene, 0, 0.76, 6.08 + i * 0.36, 1.85 + 0.08 * rand(), 0.13, 0.34, pick([teak, 0xcd8247, 0xd89553]))
    for (const s of [-1, 1]) {
      box(scene, s * 0.62, 0.55, 9.16, 0.15, 0.24, 6.47, cedar)
      for (let i = 0; i < 4; i++) {
        const z = 6.3 + i * 1.96
        column(s * 0.88, -0.5, z, 0.12, 0.105, 1.89, cedar, 7)
        column(s * 0.88, 1.11, z, 0.13, 0.13, 0.13, trim, 7)
      }
    }
    for (const z of [8.1, 8.78, 11]) {
      box(scene, -0.49, 0.88, z, 0.54, 0.52, 0.55, teak)
      for (const s of [-1, 1]) box(scene, -0.49 + s * 0.2, 0.88, z, 0.07, 0.54, 0.56, cedar)
    }
    flag(0.91, 0.94, 10.21, 2.38, 1.27, sea)
  }
  function port() {
    crag(-4.3, 0.1, -2.35, 3.87, 5.62, limestone, -0.04, true, 1, 12)
    crag(-6.19, 0.12, -0.39, 2.23, 3.69, limestone)
    crag(1.42, 0.12, -3.4, 4.65, 3, limestone, 0.04, true, 1.2, 12)
    lighthouse(-4.53, 5.58, -2.48)
    shrubs(-3.92, 5.51, -0.86, 0.86)
    shrubs(-6.04, 5.45, -2.28, 0.74)
    home(0.07, 2.99, -3.66, -0.14, 2.65, 2.33, 0xca3627)
    home(3.08, 2.96, -3.56, 0.48, 2.17, 1.87, 0xf37428)
    home(-0.82, 1.54, -0.28, -0.16, 2.35, 2.47, 0xe34425)
    home(1.92, 1.47, -0.16, 0.2, 2.4, 2.23, 0xbf3020)
    home(4.79, 1.31, 0.49, 0.63, 2.16, 1.79, 0xf36a21)
    home(-2.51, 1.22, 3.17, 0.27, 2.64, 1.93, 0xed4e28)
    home(2.35, 1.2, 3.29, -0.23, 2.36, 1.82, 0xe33b23)
    for (const [x, z, s, a] of [
      [-5.3, 3.55, 1.2, -1.32],
      [-3.8, 5.14, 0.86, -0.65],
      [5.36, 3.31, 1.43, 1.62],
      [6.53, 1.89, 0.93, 2.3],
      [4.27, -5.02, 1.4, 2.2],
      [-3.81, -6.13, 1.37, -2.3],
    ])
      palm(x, 0.8, z, s, a)
    for (const [x, z] of [
      [-2.6, -5.8],
      [-5.3, 1.3],
      [4.5, 2.6],
      [6.1, -1],
    ])
      shrubs(x, 1, z, 1.23)
    bunting([-2.29, 3.73, 4.49], [2.28, 3.62, 4.55], 12)
    pier()
  }
  function arch() {
    // Radial slices follow a half-ellipse. Vary the wall thickness and shade
    // the inside of the opening so the arch reads from the waterline.
    let rim
    for (let i = 0; i <= 16; i++) {
      const a = (i * Math.PI) / 16
      const radius = 2.12 + (0.5 - rand()) * 0.72
      const next = Array.from({ length: 10 }, (_, j) => {
        const b = ((j + 0.5) * TAU) / 10
        const r = radius * (0.86 + rand() * 0.28)
        return [
          (5 + r * cos(b)) * cos(a),
          0.5 + (10 + r * cos(b)) * sin(a),
          r * sin(b) * 1.36 - 0.65 * sin(a),
        ]
      })
      if (rim) {
        for (let j = 0; j < rim.length; j++) {
          const k = (j + 1) % rim.length
          const p = cos(((j + 1) * TAU) / rim.length)
          const c =
            p > 0.7 && i > 2 && i < 15
              ? j === 9
                ? moss[2]
                : moss[1]
              : limestone[p < -0.8 ? 0 : p < -0.3 ? 1 : p < 0.33 ? 2 : 3]
          quad(rim[j], rim[k], next[k], next[j], tint(c, 0.81 + rand() * 0.26), tint(c, 1 + rand() * 0.15))
        }
      }
      rim = next
    }
    for (const s of [-1, 1]) {
      crag(s * 5.32, 0.33, 0.29, 2.92, 4.93, limestone, -0.12 * s)
      crag(s * 6.43, 0.32, -1.7, 1.73, 6.36, limestone)
      palm(s * 5.23, 0.6, 4.44, 1.08, s * 0.97)
      palm(s * 5.8, 0.8, -3.49, 0.85, s * 2.67)
      shrubs(s * 4.45, 4.89, 1.4, 0.82)
      shrubs(s * 1.74, 11.6, -0.43, 1.03)
    }
    palm(-1.32, 11.9, -0.66, 0.84, -1.49)
    palm(0.82, 11.83, -0.57, 0.6, 1.8)
  }
  function wild() {
    const spin = rand() * TAU
    const count = 4 + Math.floor(3 * rand())
    for (let i = 0; i < count; i++) {
      const a = spin + (i * TAU) / count,
        r = 2.44 + rand() * 3.2
      palm(sin(a) * r, 0.98, cos(a) * r, 1 + rand() * 0.87, a)
    }
    crag(-0.2, 0.5, -0.8, 3.62, 2.21 + rand() * 2.9, limestone)
    shrubs(0.13, 1.03, 2.84, 1.48)
  }
  function spires() {
    const basalt = [0x204566, 0x226178, 0x367382, 0x599a98, 0x7ab5a1]
    const spin = rand() * TAU
    crag(0, -1.8, 0, 7.24, 19 + 10 * rand(), basalt, 0.29, true, 0.93, 10)
    for (let i = 0; i < 6; i++) {
      const a = spin + (TAU * i) / 6
      crag(
        6.6 * sin(a),
        -1.63,
        6.6 * cos(a),
        3.17 + rand() * 1.3,
        5.24 + 13.82 * rand(),
        basalt,
        0.45 * sin(a),
        true,
        0.97,
        8
      )
    }
  }

  if (kind === 'palm') {
    palm(0, 0, 0, 1, Math.PI / 2)
  } else if (kind === 'spires') {
    spires()
  } else {
    beach()
    shoreDetails()
    if (kind === 'port') port()
    else if (kind === 'arch') arch()
    else wild()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = mesh.castShadow = true
  root.add(mesh)
  if (kind === 'palm') {
    geo.computeBoundingBox()
    root.scale.setScalar(radius / geo.boundingBox.max.y)
    root.name = 'Palm'
  }
  function update(time) {
    for (const { pos, base, width, phase } of flags) {
      for (let i = 0; i < pos.count; i++) {
        const t = base[i * 3] / width,
          wave = t * 7 - time * 5 + phase
        pos.setXYZ(i, base[i * 3], base[i * 3 + 1] + 0.082 * t * cos(wave), 0.17 * t * sin(wave))
      }
      pos.needsUpdate = true
    }
  }
  return { root, update }
}

// Local +X is the direction of the lean. Rotate around Y to face the beach.
export function createPalm(height, seed = 1) {
  return createIsland('palm', height, seed).root
}
