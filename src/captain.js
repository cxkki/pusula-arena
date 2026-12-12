import * as THREE from 'three'
import { technique } from './techniques.js'
import { costume, headdress, outfit, cloak } from './costumes.js'

// Each rigid part is a single vertex-coloured mesh. The ink pass uses the
// original surface normals, so accessories never need their own draw calls.
const V = THREE.Vector3
const vec = (x = 0, y = 0, z = 0) => new V(x, y, z)
const { sin, cos, PI, max, min, sqrt } = Math
const turn = PI * 2
const up = vec(0, 1, 0)
const ink = 0x14162e,
  gold = 0xffb335,
  glint = 0xffef99,
  hide = 0x623034
const white = 0xfffbdf,
  blue = 0x079ddd,
  aqua = 0x26fff5
const steps = new THREE.DataTexture(
  new Uint8Array([33, 33, 33, 49, 115, 171, 234, 255]),
  8,
  1,
  THREE.RedFormat
)
steps.needsUpdate = true
const fill = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps, side: THREE.DoubleSide })
const line = new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide })
const bright = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
const sphere = new THREE.SphereGeometry(1, 14, 9)
const unit = new THREE.Quaternion()
const group = (p) => {
  const g = new THREE.Group()
  p.add(g)
  return g
}

function part(parent, thickness = 0.008) {
  const pos = [],
    colors = [],
    idx = [],
    width = []
  const data = new THREE.Color()
  function add(shape, color, p, q = unit, scale = vec(1, 1, 1), outline = true) {
    const n = pos.length / 3,
      a = shape.attributes.position
    data.setHex(color)
    const v = vec()
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).multiply(scale).applyQuaternion(q).add(p)
      pos.push(v.x, v.y, v.z)
      colors.push(data.r, data.g, data.b)
      width.push(outline ? thickness : 0)
    }
    if (shape.index) for (const i of shape.index.array) idx.push(i + n)
    else for (let i = 0; i < a.count; i++) idx.push(i + n)
  }
  function ball(c, x, y, z, w, h, d, angle = 0, outline = true) {
    add(
      sphere,
      c,
      vec(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(vec(0, 0, 1), angle),
      vec(w, h, d),
      outline
    )
  }
  function rod(c, a, b, r1, r2 = r1, outline = true, n = 10) {
    const start = vec(...a),
      end = vec(...b),
      axis = end.clone().sub(start)
    add(
      new THREE.CylinderGeometry(r2, r1, axis.length(), n),
      c,
      start.lerp(end, 0.5),
      new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()),
      undefined,
      outline
    )
  }
  function hoop(c, x, y, z, r, w, ax = 0, ay = 0) {
    add(
      new THREE.TorusGeometry(r, w, 7, 18),
      c,
      vec(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, 0))
    )
  }
  // An elliptical profile, optionally offset and swept into a lock of hair.
  function loft(c, rings, outline = true, n = 14) {
    const begin = pos.length / 3
    data.setHex(c)
    rings.forEach(([y, w, d, x = 0, z = 0], j) => {
      for (let i = 0; i < n; i++) {
        const a = (i * turn) / n
        pos.push(x + cos(a) * w, y, z + sin(a) * d)
        colors.push(data.r, data.g, data.b)
        width.push(outline ? thickness : 0)
        if (j) {
          const v = begin + (j - 1) * n + i,
            next = begin + (j - 1) * n + ((i + 1) % n)
          idx.push(v, v + n, next, next, v + n, next + n)
        }
      }
    })
    for (let k = 1; k < n - 1; k++) {
      const last = begin + (rings.length - 1) * n
      idx.push(begin, begin + k, begin + k + 1, last, last + k + 1, last + k)
    }
  }
  function patch(c, points) {
    // Tiny, flat decals (emblems, eyelids and embroidery).
    data.setHex(c)
    const n = pos.length / 3
    points.forEach(([x, y, z], i) => {
      pos.push(x, y, z)
      colors.push(data.r, data.g, data.b)
      width.push(0)
      if (i >= 2) idx.push(n, n + i - 1, n + i)
    })
  }
  function seal() {
    const geo = new THREE.BufferGeometry()
    geo.setIndex(idx)
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, fill)
    mesh.castShadow = true
    parent.add(mesh)
    if (thickness) {
      const shell = new THREE.BufferGeometry()
      shell.setIndex(idx.filter((index) => width[index] > 0))
      const normal = geo.attributes.normal.array
      shell.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          pos.map((p, i) => p + normal[i] * width[Math.floor(i / 3)]),
          3
        )
      )
      mesh.add(new THREE.Mesh(shell, line))
    }
    return mesh
  }
  return { ball, rod, loft, hoop, patch, seal }
}

// A single curved layer for the eyes, brows and mouth. The vertices are
// precomputed in pairs so blinks and speech only require a linear blend.
function expression(head, rival, faceZ, style = null) {
  const positions = [],
    targets = [],
    colors = [],
    indices = []
  function band(color, x0, x1, depth, range, n = 14) {
    const tint = new THREE.Color(color)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        x = x0 + (x1 - x0) * u,
        k = positions.length / 3
      const [a, b, c = a, d = b] = range(u, Math.sqrt(max(0, 4 * u * (1 - u))))
      positions.push(x, a, faceZ(x, a) - depth, x, b, faceZ(x, b) - depth)
      targets.push(x, c, faceZ(x, c) - depth, x, d, faceZ(x, d) - depth)
      for (let j = 0; j < 2; j++) colors.push(tint.r, tint.g, tint.b)
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  for (const s of [-1, 1]) {
    const center = rival ? -0.05 : -0.04
    const radius = style?.lashes ? (rival ? 0.035 : 0.051) : rival ? 0.028 : 0.047
    const slope = rival ? 0.027 : 0.014
    for (const rim of [true, false]) {
      const r = radius + (rim ? 0.007 : 0)
      band(
        rim ? (style?.glow ? style.eye : ink) : style?.glow ? 0xf6fdff : 0xffffff,
        s * (rim ? 0.022 : 0.029),
        s * (rim ? 0.18 : 0.17),
        rim ? 0.005 : 0.009,
        (u, v) => {
          const mid = center + slope * (u - 0.5),
            close = mid + 0.008 * v
          return [mid + r * v, mid - r * v * 0.87, close + (rim ? 0.006 : 0), close - (rim ? 0.006 : 0)]
        }
      )
    }
    const pupil = (color, x, y, rx, ry, z) => {
      band(color, s * (x - rx), s * (x + rx), z, (_, v) => [
        center + y + v * ry,
        center + y - v * ry,
        center,
        center,
      ])
    }
    const r = rival ? 0.022 : 0.035
    if (style?.lashes)
      band(ink, s * 0.118, s * 0.196, 0.013, (u, v) => {
        const h = center + slope * 0.4 + radius * (0.86 + 0.25 * u)
        return [h + 0.012 * v, h - 0.012 * v, center + 0.008 * u, center + 0.008 * u]
      })
    pupil(style?.glow ? style.eye : 0x171427, 0.089, 0, r, r * 1.12, 0.013)
    pupil(style?.eye ?? (rival ? 0xe95631 : 0xb86723), 0.089, -r * 0.66, r * 0.72, r * 0.29, 0.016)
    pupil(0xffdb79, 0.089, -r * 0.79, r * 0.36, r * 0.128, 0.018)
    pupil(0xffffff, 0.089 - s * 0.012, r * 0.47, r * 0.37, r * 0.38, 0.02)
    pupil(0xffffff, 0.089 + s * 0.014, -r * 0.17, r * 0.16, r * 0.16, 0.02)
    band(ink, s * 0.015, s * 0.162, 0.01, (u, v) => {
      const low = rival ? -0.021 + u * 0.05 : -0.014 + 0.021 * v + 0.024 * u
      return [low + 0.023 * v, low, low + 0.014 * v - 0.006, low - 0.006]
    })
  }
  const mouthOffset = positions.length
  if (!style?.mask)
    for (const [color, width, z, lip] of [
      [ink, rival ? 0.1 : 0.126, 0.007, 0],
      [0x6a192e, rival ? 0.087 : 0.108, 0.012, 1],
      [0xffffff, rival ? 0.083 : 0.102, 0.017, 2],
      [0xff6961, rival ? 0.052 : 0.067, 0.019, 3],
    ]) {
      band(
        color,
        -width * (style?.lashes ? 0.73 : 1),
        width * (style?.lashes ? 0.73 : 1),
        z,
        (u, v) => {
          const arch = 4 * u * (1 - u),
            top = rival ? -0.128 - 0.008 * arch + 0.012 * (u - 0.5) : -0.114 - 0.017 * arch
          const base = top - (rival ? 0.037 : 0.047) * arch
          if (lip === 0) return [top, base, top + 0.009 * arch, -0.207 * arch + top * (1 - arch)]
          if (lip === 1)
            return [top - 0.007 * arch, base + 0.006 * arch, top, -0.199 * arch + top * (1 - arch)]
          if (lip === 2)
            return [top - 0.007 * arch, base + 0.009 * arch, top - 0.002, top - 0.017 * arch - 0.002]
          return [base + 0.018, base + 0.018, -0.179 + 0.014 * arch, -0.18 - 0.021 * arch]
        },
        20
      )
    }
  const geo = new THREE.BufferGeometry()
  const points = new THREE.Float32BufferAttribute(positions, 3)
  points.setUsage(THREE.DynamicDrawUsage)
  geo.setIndex(indices)
  geo.setAttribute('position', points)
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const mesh = new THREE.Mesh(geo, bright)
  head.add(mesh)
  let lastBlink = 0,
    lastJaw = 0
  return (blink, jaw) => {
    if (blink === lastBlink && jaw === lastJaw) return
    for (let j = 0; j < positions.length; j++) {
      const weight = j < mouthOffset ? blink : jaw
      points.array[j] = positions[j] + (targets[j] - positions[j]) * weight
    }
    points.needsUpdate = true
    lastBlink = blink
    lastJaw = jaw
  }
}

function headModel(p, rival, skin, hair, shade, style) {
  const m = part(p, 0.006)
  const { ball, loft, hoop, rod, patch, seal } = m
  // Chin to hairline. The expression is laid over this same curved profile.
  const face = [
    [-0.236, 0.05, 0.05, 0, -0.078],
    [-0.18, 0.153, 0.143, 0, -0.045],
    [-0.09, 0.205, 0.194, 0, -0.018],
    [0.03, 0.22, 0.21],
    [0.13, 0.207, 0.19],
    [0.205, 0.14, 0.123],
  ]
  loft(skin, face, true, 24)
  const faceZ = (x, y) => {
    const i = max(
      1,
      face.findIndex((r) => r[0] >= y)
    )
    const a = face[i - 1],
      b = face[i],
      t = (y - a[0]) / (b[0] - a[0])
    const interp = (k) => (a[k] || 0) * (1 - t) + (b[k] || 0) * t
    return interp(4) - interp(2) * sqrt(max(0.02, 1 - (x / interp(1)) ** 2))
  }
  function draw(c, pts, depth = 0.006) {
    // Break the patch into short strips to avoid burying it in the cheek.
    const [a, b, d, e] = pts
    const at = (u, v, t) => {
      const x = u[0] + (v[0] - u[0]) * t,
        y = u[1] + (v[1] - u[1]) * t
      return [x, y, faceZ(x, y) - depth]
    }
    for (let j = 0; j < 5; j++)
      patch(c, [at(a, b, j / 5), at(a, b, (j + 1) / 5), at(e, d, (j + 1) / 5), at(e, d, j / 5)])
  }
  for (const s of [-1, 1]) {
    ball(skin, s * 0.219, -0.061, 0.012, 0.046, 0.069, 0.04)
    ball(
      style?.id === 'resif' ? 0x0d5251 : 0xc66747,
      s * 0.238,
      -0.061,
      -0.008,
      0.024,
      0.044,
      0.023,
      0,
      false
    )
    const paint = (c, pts, h) =>
      draw(
        c,
        pts.map(([x, y]) => [x * s, y]),
        h
      )
    if (style?.id === 'kizil') {
      paint(ink, [
        [0.114, -0.089],
        [0.201, -0.047],
        [0.163, -0.143],
        [0.146, -0.111],
      ])
      paint(
        0xf41832,
        [
          [0.108, -0.127],
          [0.193, -0.082],
          [0.18, -0.103],
          [0.11, -0.144],
        ],
        0.011
      )
    } else if (style && !style.lashes) continue
    else if (!rival) {
      for (const x of [0.123, 0.142, 0.16]) {
        paint(0xf07548, [
          [x, -0.093],
          [x + 0.009, -0.092],
          [x, -0.11],
          [x - 0.009, -0.109],
        ])
      }
    } else
      for (const h of [0, 0.028]) {
        paint(0xa32a36, [
          [0.13, -0.106 - h],
          [0.185, -0.071 - h],
          [0.175, -0.095 - h],
          [0.122, -0.116 - h],
        ])
      }
  }
  if (!style?.mask) {
    rod(skin, [0, -0.08, -0.21], [0, -0.104, -0.242], 0.015, 0.009, false, 5)
    rod(0xb75635, [-0.017, -0.103, -0.211], [0, -0.106, -0.239], 0.003, 0.006, false, 4)
  }
  if (style) {
    headdress(m, style)
    seal()
    if (style.id === 'volta') return () => {}
    return expression(p, !!style.stern, faceZ, style)
  }
  if (rival) ball(gold, -0.23, -0.122, -0.006, 0.029, 0.03, 0.021)
  else hoop(gold, 0.23, -0.137, 0.005, 0.041, 0.013, 0, 0.35)

  ball(hair, 0, 0.112, 0.03, 0.255, 0.189, 0.24)
  ball(hair, 0, 0.006, 0.134, 0.24, 0.207, 0.147)
  for (let i = 0; i < 13; i++) {
    const a = (turn * i) / 13,
      x = cos(a),
      z = sin(a)
    const h = (i % 2) * 0.054
    const tint = i % 3 ? hair : shade
    const top = rival ? 0.403 - h + 0.061 * cos(i * 3) : 0.332 - h + 0.076 * sin(i * 1.72)
    loft(
      tint,
      [
        [0.105, 0.085, 0.094, x * 0.137, 0.05 + z * 0.12],
        [0.222, 0.088, 0.087, x * 0.155, 0.043 + z * 0.149],
        [top, 0.003, 0.003, x * (rival ? 0.233 : 0.298) - 0.033, (rival ? 0.163 : 0.231) + 0.219 * z],
      ],
      true,
      6
    )
    if (z > -0.52) {
      const end = rival ? -0.1 : -0.183
      loft(
        !rival && i === 2 ? 0x0dcacc : tint,
        [
          [end - h, 0.002, 0.003, 0.288 * x, (rival ? 0.075 : 0.125) + 0.263 * z],
          [-0.006, 0.091, 0.092, x * 0.177, 0.06 + 0.145 * z],
          [0.144, 0.072, 0.062, 0.157 * x, 0.026 + 0.16 * z],
        ],
        true,
        6
      )
    }
  }
  for (const s of [-1, 1]) {
    loft(
      !rival && s === 1 ? 0x0dccca : hair,
      [
        [-0.076, 0.002, 0.002, 0.18 * s, -0.145],
        [0.095, 0.084, 0.085, s * 0.19, -0.091],
        [0.19, 0.049, 0.043, 0.125 * s, -0.077],
      ],
      true,
      7
    )
  }
  loft(
    rival ? 0xce3032 : hide,
    [
      [0.062, 0.269, 0.268, 0, 0.014],
      [0.153, 0.266, 0.26, 0, 0.013],
    ],
    true,
    24
  )
  loft(
    gold,
    [
      [0.077, 0.272, 0.271, 0, 0.013],
      [0.09, 0.271, 0.27, 0, 0.013],
    ],
    false,
    24
  )
  if (rival) {
    loft(
      0xf9f8ee,
      [
        [0.056, 0.002, 0.003, -0.16, -0.192],
        [0.192, 0.076, 0.067, -0.168, -0.142],
        [0.294, 0.042, 0.044, -0.15, -0.04],
        [0.382, 0.003, 0.001, -0.15, 0.105],
      ],
      true,
      6
    )
    ball(gold, 0, 0.116, -0.26, 0.081, 0.063, 0.018)
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2
      patch(0xaa2635, [
        [0, 0.114, -0.28],
        [0.017 * cos(a - 0.77), 0.114 + 0.017 * sin(a - 0.77), -0.28],
        [0.054 * cos(a), 0.114 + 0.054 * sin(a), -0.28],
        [0.017 * cos(a + 0.77), 0.114 + 0.017 * sin(a + 0.77), -0.28],
      ])
    }
  } else {
    loft(
      0x10dbd8,
      [
        [0.129, 0.026, 0.032, 0.217, -0.141],
        [0.204, 0.068, 0.071, 0.203, -0.087],
        [0.299, 0.045, 0.059, 0.193, 0.025],
        [0.391, 0.003, 0.003, 0.205, 0.157],
      ],
      true,
      6
    )
    rod(gold, [-0.06, 0.126, -0.261], [0.06, 0.126, -0.261], 0.023)
    for (const s of [-1, 1]) {
      ball(hide, s * 0.111, 0.14, -0.216, 0.107, 0.099, 0.063)
      ball(blue, s * 0.111, 0.14, -0.26, 0.083, 0.082, 0.031)
      hoop(gold, s * 0.111, 0.14, -0.267, 0.083, 0.017)
      ball(aqua, s * 0.111, 0.107, -0.286, 0.046, 0.017, 0.007, 0, false)
      ball(white, s * 0.111 + 0.023, 0.162, -0.291, 0.013, 0.036, 0.007, 0.57, false)
      hoop(glint, s * 0.111, 0.14, -0.272, 0.071, 0.004)
    }
    loft(
      0x04cfc1,
      [
        [0.136, 0.055, 0.04, 0.019, 0.25],
        [0.24, 0.058, 0.076, 0.035, 0.206],
        [0.392, 0.002, 0.002, 0.027, 0.168],
      ],
      true,
      6
    )
  }
  seal()
  return expression(p, rival, faceZ)
}

function jacket(p, rival, skin, cloth, dark, scarf, style) {
  const m = part(p)
  const { ball, loft, rod, patch, seal } = m
  loft(cloth, [
    [-0.095, 0.267, 0.164],
    [0.04, 0.201, 0.135],
    [0.17, 0.193, 0.133],
    [0.377, 0.271, 0.17],
    [0.464, 0.251, 0.144],
    [0.509, 0.149, 0.112],
  ])
  loft(style ? dark : skin, [
    [0.109, 0.115, 0.085, 0, -0.073],
    [0.346, 0.175, 0.094, 0, -0.095],
    [0.447, 0.146, 0.11, 0, -0.072],
    [0.526, 0.101, 0.097],
    [0.631, 0.102, 0.097],
  ])
  for (const s of [-1, 1]) {
    const points = [
      [s * 0.096, 0.102, -0.145],
      [s * 0.161, 0.348, -0.149],
      [s * 0.18, 0.462, -0.103],
    ]
    for (let j = 0; j < 2; j++) rod(gold, points[j], points[j + 1], 0.017, 0.017, false)
    patch(dark, [points[2], [s * 0.249, 0.379, -0.106], [s * 0.147, 0.226, -0.151], points[1]])
    for (let j = 0; j < 3; j++)
      ball(gold, s * (0.146 + 0.016 * j), 0.18 + 0.072 * j, -0.124, 0.016, 0.016, 0.012, 0, false)
    rod(ink, [s * 0.243, 0.435, 0], [s * 0.207, 0.387, 0.096], 0.034)
    rod(style ? glint : 0xcb6847, [s * 0.106, 0.35, -0.18], [s * 0.009, 0.321, -0.19], 0.007, 0.004, false)
    ball(gold, 0.193 * s, 0.453, 0.076, 0.092, 0.03, 0.061)
  }
  loft(scarf, [
    [0.009, 0.25, 0.16],
    [0.09, 0.232, 0.153],
  ])
  loft(hide, [
    [0.046, 0.249, 0.164],
    [0.108, 0.228, 0.151],
  ])
  ball(gold, 0, 0.076, -0.155, 0.068, 0.054, 0.024)
  ball(ink, 0, 0.076, -0.178, 0.033, 0.03, 0.01, 0, false)
  ball(glint, -0.147, 0.074, -0.134, 0.013, 0.013, 0.012, 0, false)
  if (style) outfit(m, style)
  else if (rival) {
    for (let i = 0; i < 17; i++) {
      const a = (i * turn) / 17
      loft(
        i % 2 ? 0x383357 : 0x242139,
        [
          [0.399, 0.047, 0.045, 0.147 * cos(a), 0.143 * sin(a)],
          [0.48, 0.081, 0.077, 0.183 * cos(a), 0.144 * sin(a)],
          [0.52 + 0.105 * (1 + sin(a)) * 0.5, 0.002, 0.002, 0.275 * cos(a), 0.212 * sin(a)],
        ],
        true,
        5
      )
    }
    ball(gold, 0, 0.416, -0.211, 0.047, 0.053, 0.026)
  } else {
    loft(scarf, [
      [0.409, 0.158, 0.164, 0, -0.033],
      [0.451, 0.235, 0.219],
      [0.536, 0.206, 0.191],
      [0.565, 0.152, 0.147],
    ])
    ball(0xd22431, 0.014, 0.49, 0.005, 0.212, 0.049, 0.205, 0.18, false)
    ball(scarf, 0.124, 0.504, 0.157, 0.088, 0.076, 0.079)
  }
  // Golden winged compass on the back of the jacket.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const h = 0.338 - j * 0.04
      patch(glint, [
        [s * 0.063, h, 0.174],
        [s * (0.237 - j * 0.037), h + 0.044, 0.112],
        [s * (0.194 - j * 0.027), h, 0.126],
        [s * 0.056, h - 0.036, 0.175],
      ])
    }
  }
  ball(dark, 0, 0.303, 0.151, 0.113, 0.112, 0.034)
  ball(gold, 0, 0.303, 0.164, 0.088, 0.089, 0.03, 0, false)
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2
    patch(rival ? 0xbd2831 : 0x114769, [
      [0, 0.303, 0.197],
      [0.027 * cos(a - 0.77), 0.303 + 0.027 * sin(a - 0.77), 0.197],
      [0.077 * cos(a), 0.303 + 0.077 * sin(a), 0.197],
      [0.027 * cos(a + 0.77), 0.303 + 0.027 * sin(a + 0.77), 0.197],
    ])
  }
  return seal()
}

function limb(p, side, skin, cloth, dark, rival, style) {
  const u = part(p),
    l = part(p),
    f = part(p),
    a = part(p),
    b = part(p),
    c = part(p)
  u.loft(style?.dark ?? 0x252447, [
    [-0.035, 0.13, 0.128],
    [0.23, 0.139, 0.136],
    [0.62, 0.15, 0.145],
    [0.83, 0.123, 0.119],
    [1.08, 0.106, 0.114],
  ])
  u.loft(dark, [
    [0.645, 0.155, 0.145],
    [0.8, 0.162, 0.148],
    [0.873, 0.14, 0.132],
  ])
  u.loft(style?.scarf ?? white, [
    [0.8, 0.16, 0.149],
    [0.945, 0.149, 0.143],
  ])
  l.loft(style?.dark ?? 0x432731, [
    [-0.084, 0.108, 0.107],
    [0.248, 0.116, 0.116],
    [0.828, 0.094, 0.093],
    [1.03, 0.105, 0.1],
  ])
  l.loft(style?.cloth ?? hide, [
    [0.038, 0.128, 0.132],
    [0.2, 0.133, 0.137],
    [0.275, 0.12, 0.126],
  ])
  l.loft(
    gold,
    [
      [0.155, 0.137, 0.141],
      [0.213, 0.137, 0.141],
    ],
    false
  )
  l.loft(hide, [
    [0.652, 0.107, 0.105],
    [0.786, 0.106, 0.106],
  ])
  l.ball(gold, side * 0.102, 0.726, 0, 0.019, 0.079, 0.031)
  f.ball(style?.dark ?? 0x4c2630, 0, 0.102, -0.064, 0.115, 0.103, 0.188)
  f.loft(ink, [
    [0.002, 0.112, 0.187, 0, -0.061],
    [0.066, 0.12, 0.194, 0, -0.061],
  ])
  f.loft(hide, [
    [0.12, 0.115, 0.116],
    [0.188, 0.111, 0.112],
  ])
  f.ball(gold, 0, 0.162, -0.115, 0.038, 0.03, 0.01, 0, false)
  const sleeve = style?.mask || style?.lashes || style?.id === 'kaya'
  a.loft(sleeve ? dark : skin, [
    [-0.024, 0.093, 0.092],
    [0.43, 0.107, 0.105],
    [1.12, 0.089, 0.092],
  ])
  a.loft(cloth, [
    [style?.id === 'kaya' ? -0.02 : -0.19, 0.079, 0.076],
    [0.03, 0.145, 0.134],
    [0.45, 0.154, 0.146],
    [0.58, 0.13, 0.126],
  ])
  a.loft(dark, [
    [0.4, 0.155, 0.146],
    [0.604, 0.154, 0.146],
  ])
  a.loft(
    gold,
    [
      [0.486, 0.157, 0.148],
      [0.553, 0.157, 0.148],
    ],
    false
  )
  b.loft(sleeve ? cloth : skin, [
    [-0.035, 0.084, 0.085],
    [0.06, 0.091, 0.092],
    [0.52, 0.096, 0.095],
    [1, 0.084, 0.084],
  ])
  // The hand's local +Y axis points along the punch.
  c.loft(ink, [
    [-0.22, 0.094, 0.101],
    [-0.145, 0.124, 0.119],
    [-0.055, 0.128, 0.123],
  ])
  c.loft(gold, [
    [-0.204, 0.11, 0.109],
    [-0.159, 0.126, 0.121],
  ])
  c.loft(style?.scarf ?? (rival ? 0x4d3867 : 0xba1b2b), [
    [-0.139, 0.13, 0.126],
    [-0.071, 0.133, 0.127],
  ])
  c.ball(ink, 0, 0.012, 0, 0.147, 0.152, 0.147)
  for (let i = 0; i < 4; i++) {
    const h = (i - 1.5) * 0.064
    c.ball(style?.cloth ?? (rival ? 0x342c51 : 0x372033), h, 0.09, -0.02, 0.051, 0.081, 0.099, 0, false)
    c.ball(gold, h, 0.104, 0.062, 0.025, 0.02, 0.025, 0, false)
  }
  c.ball(0x542a37, -side * 0.101, -0.008, -0.081, 0.067, 0.088, 0.062)
  c.ball(gold, 0, -0.018, 0.143, 0.062, 0.033, 0.012, 0, false)
  if (style?.id === 'volta') {
    b.loft(
      ink,
      [
        [0.06, 0.118, 0.118],
        [0.87, 0.128, 0.128],
      ],
      true,
      10
    )
    for (let i = 0; i < 4; i++) {
      const start = 0.09 + i * 0.194
      b.loft(
        i === 2 ? aqua : 0xf88538,
        [
          [start, 0.139, 0.139],
          [start + 0.135, 0.14, 0.14],
        ],
        false,
        10
      )
      b.loft(
        gold,
        [
          [start, 0.143, 0.143],
          [start + 0.026, 0.143, 0.143],
        ],
        false,
        10
      )
    }
    for (let j = 0; j < 4; j++)
      c.rod(gold, [(j - 1.5) * 0.069, 0.126, -0.08], [(j - 1.5) * 0.069, 0.152, 0.064], 0.047, 0.048, true, 6)
    c.hoop(aqua, 0, 0.044, 0.135, 0.057, 0.015)
  }
  const rig = {
    side,
    thigh: u.seal(),
    shin: l.seal(),
    foot: f.seal(),
    upper: a.seal(),
    lower: b.seal(),
    fist: c.seal(),
  }
  rig.equip = equipment(rig, rival)
  if (style?.lashes || (style?.mask && style.id !== 'volta') || style?.id === 'piko') {
    const h = part(p, 0.004)
    h.loft(
      ink,
      [
        [-0.149, 0.093, 0.083],
        [-0.045, 0.124, 0.068],
        [0.059, 0.121, 0.064],
      ],
      true,
      10
    )
    h.loft(
      gold,
      [
        [-0.157, 0.112, 0.102],
        [-0.11, 0.117, 0.089],
      ],
      true,
      10
    )
    h.ball(style.scarf, 0, 0.004, 0.064, 0.043, 0.041, 0.018)
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.064
      const h1 = 0.176 - 0.03 * Math.abs(j - 1.5)
      h.rod(ink, [x, 0.036, 0], [x * 1.38, h1, 0], 0.035, 0.03, true, 7)
      h.rod(skin, [x * 1.38, h1, 0], [x * 1.44, h1 + 0.051, -0.017], 0.029, 0.017, true, 7)
    }
    h.rod(ink, [-side * 0.071, -0.042, 0], [-side * 0.159, 0.093, -0.064], 0.05, 0.031)
    rig.palm = h.seal()
  }
  return rig
}

// Each piece is built once. Rigid armour sits on the wrist or boot rather
// than inheriting the forearm's elastic scale during a long strike.
function equipment(rig, rival) {
  const edge = rival ? 0xff7832 : 0x11ebe3
  const light = rival ? 0xffed86 : 0xd9fffd
  const cobalt = rival ? 0x4337ce : 0x1548e2
  const dark = rival ? 0x641c39 : 0x142956
  const glow = (mesh) => {
    mesh.material = bright
    mesh.castShadow = false
    return mesh
  }
  const jets = part(rig.foot, 0)
  jets.loft(dark, [
    [0.131, 0.13, 0.136],
    [0.27, 0.14, 0.133],
  ])
  jets.loft(edge, [
    [0.155, 0.145, 0.143],
    [0.246, 0.143, 0.14],
  ])
  jets.loft(light, [
    [0.178, 0.148, 0.146],
    [0.208, 0.148, 0.146],
  ])
  for (let i = 0; i < 2; i++) {
    const h = 0.163 + i * 0.052,
      x = rig.side * 0.102
    jets.loft(
      edge,
      [
        [h, 0.039, 0.09, x, 0.038],
        [h + 0.032, 0.031, 0.083, x, 0.139],
        [h + 0.096 + i * 0.068, 0.004, 0.004, x, 0.326 + i * 0.08],
      ],
      false,
      5
    )
    jets.rod(
      light,
      [x * 1.25, h + 0.016, 0.101],
      [x, h + 0.092 + i * 0.068, 0.321 + i * 0.08],
      0.016,
      0.002,
      false,
      5
    )
  }
  const boots = glow(jets.seal())

  const shell = part(rig.fist, 0.004)
  shell.loft(
    gold,
    [
      [-0.209, 0.142, 0.144],
      [-0.186, 0.157, 0.157],
      [-0.069, 0.162, 0.162],
      [-0.042, 0.149, 0.149],
    ],
    true,
    10
  )
  shell.loft(
    dark,
    [
      [-0.17, 0.162, 0.162],
      [-0.095, 0.164, 0.164],
    ],
    false,
    10
  )
  for (let i = 0; i < 10; i++) {
    const a = (turn * i) / 10,
      x = 0.161 * cos(a),
      z = 0.161 * sin(a)
    shell.ball(glint, x, -0.13, z, 0.013, 0.024, 0.013, 0, false)
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.064
    shell.ball(gold, x, 0.131, -0.016, 0.046, 0.069, 0.092)
    shell.ball(glint, x, 0.171, -0.022, 0.031, 0.034, 0.064, 0, false)
  }
  const brass = shell.seal()
  const power = part(rig.fist, 0)
  power.loft(
    cobalt,
    [
      [-0.178, 0.167, 0.167],
      [-0.083, 0.169, 0.169],
    ],
    false,
    10
  )
  power.loft(
    light,
    [
      [-0.151, 0.171, 0.171],
      [-0.129, 0.171, 0.171],
    ],
    false,
    10
  )
  power.ball(cobalt, 0, 0.002, 0, 0.157, 0.143, 0.157, 0, false)
  for (let i = 0; i < 6; i++) {
    const a = (i * turn) / 6,
      x = cos(a),
      z = sin(a)
    power.rod(gold, [x * 0.161, -0.047, z * 0.161], [x * 0.128, 0.072, z * 0.128], 0.021, 0.014, false, 5)
    power.rod(light, [x * 0.18, -0.034, z * 0.18], [x * 0.151, 0.053, z * 0.151], 0.008, 0.004, false, 5)
    power.rod(edge, [x * 0.166, -0.163, z * 0.166], [x * 0.189, -0.266, z * 0.189], 0.029, 0.001, false, 5)
  }
  const charged = glow(power.seal())
  const wing = part(rig.upper.parent, 0)
  for (let i = 0; i < 3; i++) {
    const x = rig.side * (0.072 + 0.035 * i),
      y = 0.417 - 0.111 * i,
      z = 0.345 + 0.114 * i
    wing.loft(
      cobalt,
      [
        [0, 0.047, 0.042, 0, 0.026],
        [y * 0.41, 0.074, 0.095, x * 0.61, z * 0.52],
        [y, 0.002, 0.003, x, z],
      ],
      false,
      5
    )
    wing.rod(gold, [0, 0.01, 0], [x, y, z], 0.05, 0.006, false, 6)
    wing.rod(light, [x * 0.11, 0.029, -0.027], [x, y + 0.025, z], 0.022, 0.002, false, 6)
  }
  const plumes = glow(wing.seal())
  return (level, t, surge, shoulder) => {
    boots.visible = level === 2
    brass.visible = level >= 3
    charged.visible = plumes.visible = level === 4
    if (boots.visible) boots.scale.setScalar(1 + surge * 0.2 + 0.04 * cos(t * 12))
    if (!plumes.visible) return
    plumes.position.copy(shoulder)
    plumes.position.x += rig.side * 0.075
    plumes.position.y += 0.082 + 0.032 * sin(t * 5 + rig.side)
    plumes.rotation.z = rig.side * (0.19 * sin(t * 4) - 0.11 - surge * 0.24)
    plumes.scale.setScalar(1 + surge * 0.35 + 0.08 * sin(t * 7))
  }
}

function streamer(p, scarf) {
  const n = 14,
    points = new THREE.BufferAttribute(new Float32Array(6 * (n + 1)), 3)
  const geo = new THREE.BufferGeometry(),
    indices = [],
    colors = []
  for (let i = 0; i <= n; i++) {
    const k = 2 * i
    if (i < n) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    const tone = new THREE.Color(i === n - 2 ? gold : scarf)
    colors.push(tone.r, tone.g, tone.b, tone.r, tone.g, tone.b)
  }
  geo.setAttribute('position', points)
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const mesh = new THREE.Mesh(geo, fill)
  p.add(mesh)
  mesh.frustumCulled = false
  let drift = 0
  return (t, speed, dt, boost) => {
    drift += dt * boost * 9
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        a = t * 5 + drift - u * 8,
        w = 0.084 - u * 0.02
      const x = 0.113 + u * (0.29 + 0.12 * sin(a)),
        y = 0.492 + u * (0.072 + 0.159 * speed + 0.09 * cos(a)) - 0.12 * u * u
      const z = 0.143 + u * (0.66 + 0.145 * speed + 0.19 * boost)
      points.setXYZ(i * 2, x - w * cos(a) * 0.5, y - w, z)
      points.setXYZ(i * 2 + 1, x + w * cos(a) * 0.5, y + w, z + u ** 8 * 0.126)
    }
    points.needsUpdate = true
    geo.computeVertexNormals()
  }
}

const ease = (lo, hi, x) => THREE.MathUtils.smoothstep(x, lo, hi)
const pulse = (lo, peak, hi, x) => ease(lo, peak, x) * (1 - ease(peak, hi, x))
function segment(m, start, end, thick = 1) {
  const axis = end.clone().sub(start)
  m.position.copy(start)
  m.scale.set(thick, axis.length(), thick)
  m.quaternion.setFromUnitVectors(up, axis.normalize())
}

export function createCaptain(variant = 0, id = variant ? 'kor' : 'atlas') {
  const style = costume(id)
  const rival = id === 'kor' || (!style && id !== 'atlas' && variant === 1)
  const front = variant === 1 ? -1 : 1
  const skin = style?.skin ?? (rival ? 0xe98a4f : 0xffb874),
    cloth = style?.cloth ?? (rival ? 0xff5d19 : 0x08b8c2)
  const dark = style?.dark ?? (rival ? 0x981e3c : 0x094e70),
    scarf = style?.scarf ?? (rival ? 0xe74023 : 0xff293a)
  const build = style?.build ?? 1
  const breadth = 0.55 + build * 0.45
  const root = new THREE.Group(),
    pose = group(root),
    body = group(pose),
    head = group(body)
  const stream = (style ? style.stream : !rival) && streamer(body, scarf)
  const roll = part(pose)
  roll.ball(style?.dark ?? 0x252447, 0, 0, 0, 0.239 * breadth, 0.146, 0.148)
  const hips = roll.seal()
  head.position.set(0, 0.775, -0.018)
  head.scale.setScalar(1.11)
  const emote = headModel(head, rival, skin, rival ? 0xfffef2 : 0x141b35, rival ? 0xc0cef5 : 0x27355c, style)
  const coat = jacket(body, rival, skin, cloth, dark, scarf, style)
  const mantle = style?.train ? cloak(part(coat, 0.005), style) : null
  const limbs = [-1, 1].map((s) => limb(pose, s, skin, cloth, dark, rival, style))
  const local = (x, y, z) => vec(x, y, z).applyQuaternion(body.quaternion).add(body.position)
  let stride = 0,
    last = 0,
    fall = 0

  function update(t, state = {}) {
    const {
      speed = 0,
      air = false,
      hurt = 0,
      move = '',
      phase = 0,
      reach = 0,
      forward = 1,
      strafe = 0,
      ko = false,
      speaking = 0,
      gear = 1,
      gearPulse = 0,
    } = state
    const dt = min(0.08, max(0, t - last))
    last = t
    fall = ko ? min(1, fall + dt * 2.35) : 0
    const down = ease(0, 1, fall)
    const surge = (1 - down) * pulse(0, 0.68, 1, gearPulse)
    const swift = gear === 2 ? 1 : 0
    const heavy = gear === 3 ? 1 : 0
    const storm = gear === 4 ? 1 : 0
    const strength = 0.6 * heavy + storm
    const gauntlet = 1 + 0.457 * heavy + 0.764 * storm
    const idle = sin(t * 3.48 + variant * PI * 0.54)
    const recoil = ease(0, 0.85, hurt)
    const run = air ? 0 : speed * (1 - recoil)
    stride += dt * (10 + run * 5.2) * run * (1 + 0.19 * swift - 0.06 * heavy + 0.1 * storm)
    const action = technique(id, move, phase, front)
    const slam = !action && move === 'slam',
      dash = move === 'dash' ? sin(phase * PI) ** 0.54 : 0
    const coil = slam ? pulse(0.01, 0.17, 0.33, phase) : 0
    const spin = slam ? pulse(0.11, 0.38, 0.6, phase) : 0
    const smash = slam ? ease(0.42, 0.6, phase) * (1 - ease(0.71, 0.99, phase)) : 0
    const punch = !action && move === 'punch',
      flurry = !action && move === 'flurry'
    const wind = punch ? pulse(0, 0.15, 0.32, phase) : 0
    const cross = punch ? pulse(0.135, 0.35, 0.8, phase) : 0
    const barrage = flurry ? sin(phase * PI * 5) : 0
    const exertion = max(cross, Math.abs(barrage) * 0.86, spin * 0.68, smash, gearPulse, action?.cast || 0)
    emote(
      max(down, pulse(0.0, 0.06, 0.142, (t + 0.6 + variant * 1.6) % 3.24), recoil * 0.86, 0.286 * exertion),
      (1 - down) * min(1, max(speaking, exertion, recoil * 0.7))
    )
    const lean =
      -0.105 -
      0.11 * run -
      0.445 * dash -
      0.24 * cross +
      0.62 * recoil -
      0.55 * smash +
      0.14 * wind -
      0.217 * swift * (1 - dash) +
      0.198 * surge +
      (action?.pitch || 0)
    const twist =
      front * (-0.63 + 0.2 * run - 0.38 * wind + 1.12 * cross + 0.4 * barrage + 0.5 * smash) +
      (action?.yaw || 0)
    const height =
      0.986 +
      0.024 * idle +
      0.042 * run * Math.abs(sin(stride)) -
      0.18 * dash -
      0.16 * coil -
      0.235 * smash -
      0.07 * cross -
      0.105 * recoil -
      0.067 * heavy -
      0.057 * swift +
      0.038 * surge -
      (action?.crouch || 0)
    const offset = -0.09 * cross - 0.024 * run + 0.06 * wind - 0.094 * dash
    pose.rotation.set(1.47 * down, slam ? turn * ease(0.08, 0.57, phase) : action?.spin || 0, 0, 'YXZ')
    pose.position.y = down * 0.265 + (action?.hop || 0)
    body.position.set(front * 0.024 * idle, height, offset)
    body.rotation.set(
      lean,
      twist,
      front * (0.035 - 0.18 * recoil - 0.081 * cross) + (action?.roll || 0),
      'ZXY'
    )
    coat.scale.set(build + 0.277 * strength, 1, breadth + 0.126 * strength)
    if (mantle) {
      mantle.rotation.x =
        -0.063 -
        0.06 * sin(4 * t + variant) -
        0.277 * run -
        0.375 * dash -
        0.34 * spin -
        0.54 * down -
        0.15 * recoil
      mantle.rotation.y =
        0.095 * sin(t * 4.82) + front * (0.53 * cross - 0.29 * wind - 0.46 * spin) - (action?.yaw || 0) * 0.33
      mantle.rotation.z = 0.057 * cos(t * 5.15) - strafe * run * 0.19
    }
    hips.position.copy(body.position)
    hips.rotation.y = twist * 0.61
    head.rotation.set(
      -lean * 0.89 + 0.147 * recoil + 0.045 + 0.084 * exertion,
      front * (-0.65 + 0.32 * cross) - twist,
      -0.04 * idle * front,
      'YXZ'
    )
    stream && stream(t, run + dash + spin + 0.62 * swift + 0.35 * storm, dt, swift + surge + 0.42 * storm)

    for (const l of limbs) {
      const s = l.side,
        near = s * front
      // Plant through the straight return stroke. The raised leg swings
      // forward, including when walking backwards or sideways.
      const swing = (2 / PI) * Math.asin(cos(stride)) * s * run,
        lift = max(0, -sin(stride) * s) * run
      const hip = vec(s * 0.132 * breadth, 0, 0)
        .applyQuaternion(hips.quaternion)
        .add(hips.position)
      const x =
        s * (0.307 - 0.148 * run + 0.102 * smash + 0.069 * dash + 0.09 * heavy + 0.062 * storm) +
        swing * strafe * 0.54
      const z =
        near * (0.25 - 0.218 * run + 0.224 * dash + 0.13 * cross + 0.093 * swift) - swing * forward * 0.6
      const ankle = vec(x, 0.158 + 0.294 * lift + (air ? (near < 0 ? 0.35 : 0.156) : 0), z)
      const kick = action?.foot(ankle, s) || 0
      if (kick > 0) ankle.sub(hip).clampLength(0.13, 0.96).add(hip)
      const knee = hip.clone().lerp(ankle, 0.5)
      const bend = sqrt(max(0.002, 0.193 - hip.distanceToSquared(ankle) * 0.25))
      knee.x += s * bend * (near > 0 ? 0.67 : 0.31) * (1 - run * 0.6)
      knee.z -= bend * (near > 0 ? 0.59 : 1)
      if (air) knee.z -= 0.14
      knee.y += kick * bend * 0.71
      segment(l.thigh, hip, knee, breadth)
      segment(l.shin, knee, ankle, breadth)
      l.foot.position.copy(ankle)
      l.foot.position.y -= 0.158
      l.foot.rotation.set(
        -0.58 * lift - (air ? 0.38 : 0) - kick * 0.62,
        -s * (near > 0 ? 0.99 : 0.21) * (1 - 0.83 * run),
        0,
        'YXZ'
      )

      const hit = punch && near > 0 ? cross : flurry ? max(0, barrage * near) ** 1.35 : 0
      const shoulder = local((0.263 * build + 0.076 * strength) * s, 0.423, 0)
      l.equip(gear, t, surge, shoulder)
      const hand = vec(
        (0.287 * build + 0.109 * strength + 0.247 * surge) * s,
        height + 0.432 - near * 0.077 + 0.035 * idle,
        -0.466 + near * 0.127
      )
      hand.z += 0.24 * swing + 0.38 * wind * near + 0.443 * recoil + 0.488 * dash
      hand.z += 0.236 * surge - 0.174 * strength + 0.31 * swift * near
      hand.y -= 0.125 * run + 0.152 * dash + 0.22 * recoil + 0.201 * swift + 0.104 * heavy + 0.066 * storm
      hand.x += s * (0.17 * recoil + 0.12 * dash)
      if (air) hand.y += near * 0.126
      if (hit > 0)
        hand.lerp(vec(0.017 * s, 1.343 + 0.091 * near, -max(0.91, reach - 0.121 - 0.121 * strength)), hit)
      if (slam) {
        hand.lerp(vec(0.54 * s, 1.55, -0.03), coil)
        hand.lerp(vec(2.07 * s, 1.494 + phase * 0.9, -0.17), spin)
        hand.lerp(vec((0.496 + 0.117 * strength) * s, 0.312 + 0.159 * strength, -0.829), smash)
      }
      action?.arm(hand, shoulder, s)
      hand.lerp(vec(s * 0.571, height - 0.141, -0.035), down)
      const elbow = shoulder.clone().lerp(hand, min(0.448, 0.497 / max(0.01, hand.distanceTo(shoulder))))
      const guard = (1 - hit) * (1 - spin) * (1 - smash)
      elbow.x += s * 0.153 * guard
      elbow.y -= 0.324 * guard
      elbow.z += 0.184 * guard
      if (id !== 'atlas') {
        // Two equal bones and an elbow pole. No other fighter inherits
        // Atlas's elastic reach, even when casting at the edge of the arena.
        const axis = hand.clone().sub(shoulder)
        const distance = min(0.774, max(0.092, axis.length()))
        axis.normalize()
        hand.copy(shoulder).addScaledVector(axis, distance)
        const pole = vec(s * 0.81, -1, 0.59)
        pole.addScaledVector(axis, -pole.dot(axis)).normalize()
        elbow
          .copy(shoulder)
          .lerp(hand, 0.5)
          .addScaledVector(pole, sqrt(0.389 ** 2 - distance ** 2 * 0.25))
      }
      segment(l.upper, shoulder, elbow, build + 0.11 * hit + 0.325 * strength)
      segment(l.lower, elbow, hand, build + 0.17 * hit + 0.205 * smash + 0.63 * strength)
      l.fist.position.copy(hand)
      l.fist.quaternion.setFromUnitVectors(up, hand.clone().sub(elbow).normalize())
      l.fist.scale.setScalar(
        gauntlet * (breadth + 0.114 * surge) + hit * (0.868 + 0.43 * strength) + spin * 0.79 + smash * 1.18
      )
      if (l.palm) {
        const open = gear < 3 && !down
        l.fist.visible = !open
        l.palm.visible = open
        l.palm.position.copy(hand)
        l.palm.quaternion.copy(l.fist.quaternion)
        l.palm.rotateY(-s * 0.56)
      }
    }
  }
  update(0)
  function dispose() {
    // The ink and toon materials are shared across the full roster.
    root.removeFromParent()
    root.traverse((node) => node.geometry?.dispose())
  }
  return { root, update, dispose }
}
