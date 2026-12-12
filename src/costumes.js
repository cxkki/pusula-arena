// All costume geometry is batched together with the underlying head or jacket.
// The build factor changes the cut of the clothing, never gameplay reach.
const gold = 0xffbb33,
  pearl = 0xfff3be,
  ink = 0x141328,
  ice = 0x9cfffd
const { sin, cos, PI } = Math,
  tau = 2 * PI
const sides = [-1, 1]

function look(skin, cloth, dark, scarf, hair, shade, eye, build, flags = {}) {
  return { skin, cloth, dark, scarf, hair, shade, eye, build, ...flags }
}
const styles = {
  mira: look(0xffc19c, 0x964aff, 0x342065, 0xfc90fd, 0x56229f, 0xae56eb, 0xb037ef, 0.87, {
    lashes: true,
    train: true,
  }),
  bora: look(0xdd9057, 0x1956e2, 0x15255d, 0xfff3ce, 0xfffafd, 0xacd7fd, 0x1885ff, 1.08, { stream: true }),
  lale: look(0xffd0ab, 0xff5671, 0x862855, 0xffaf69, 0xf03279, 0xff89af, 0xe33882, 0.82, { lashes: true }),
  kaya: look(0x83432e, 0x393348, 0x191727, 0xffac20, 0x21172a, 0x492c34, 0xff851f, 1.34, { stern: true }),
  yosun: look(0x8f4d36, 0x00c5ad, 0x034e5d, 0xb6f728, 0x008878, 0x23ecd0, 0x19e4b7, 0.91, { lashes: true }),
  ayaz: look(0xebbaa5, 0x173568, 0x131940, 0x45bbf3, 0x61bef4, 0xc3f5ff, 0x129fff, 0.96, {
    stern: true,
    mask: true,
  }),
  kizil: look(0xcc7652, 0x282133, 0x710e39, 0xfb203a, 0xdc0629, 0xff4526, 0xff242e, 1.15, {
    stern: true,
    stream: true,
    train: true,
  }),
  sis: look(0x161124, 0x553494, 0x1d1539, 0xba63ff, 0x43247a, 0x8550d1, 0xca62ff, 0.87, {
    stern: true,
    mask: true,
    glow: true,
    stream: true,
    train: true,
  }),
  resif: look(0x20b3b0, 0x006275, 0x082b44, 0xff8536, 0xfb5629, 0xffaa29, 0xffb800, 1.21),
  firtina: look(0xdba287, 0x191c4a, 0x110e2a, 0x17edfb, 0x292175, 0x504eda, 0x08faff, 0.99, {
    stern: true,
    lashes: true,
    glow: true,
    train: true,
  }),
  runa: look(0x653a96, 0x04ba9d, 0x102e50, 0x53ffed, 0xf8faff, 0xabc4ed, 0x14f4db, 0.86, {
    lashes: true,
    stream: true,
    train: true,
  }),
  piko: look(0x84402d, 0x50c33e, 0x104238, 0xff9f25, 0x8e2141, 0xd93943, 0xcaff32, 0.91, {
    train: true,
  }),
  volta: look(0xd46733, 0x116cbe, 0x102648, 0xffb538, 0x7d3525, 0xf89543, 0x27f8ff, 1.26, {
    mask: true,
  }),
}
export const costume = (id) => (Object.hasOwn(styles, id) ? { ...styles[id], id } : null)

// Tapered locks and braids start at the nape, then sweep out behind the
// shoulders so a turn reads from either side of the arena.
function hairBase(m, c) {
  m.ball(c.hair, 0, 0.129, 0.036, 0.255, 0.17, 0.24)
  m.ball(c.hair, 0, 0.008, 0.135, 0.236, 0.21, 0.157)
  for (const s of sides) {
    m.loft(
      c.hair,
      [
        [-0.149, 0.003, 0.001, s * 0.185, -0.097],
        [0.037, 0.066, 0.094, s * 0.186, -0.055],
        [0.15, 0.073, 0.089, s * 0.168, -0.075],
        [0.249, 0.063, 0.071, s * 0.089, -0.042],
      ],
      true,
      8
    )
  }
}
function fringe(m, c) {
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3
    const y = 0.058 - 0.142 * t * t + 0.016 * sin(i * 3.1)
    m.loft(
      i === 4 ? c.shade : c.hair,
      [
        [y, 0.002, 0.001, t * 0.189 + 0.031, -0.221 + 0.074 * t * t],
        [0.146, 0.075, 0.052, t * 0.177, -0.178 + 0.077 * t * t],
        [0.232, 0.064, 0.048, t * 0.132, -0.099 + 0.052 * t * t],
        [0.285, 0.03, 0.046, t * 0.061, 0.012],
      ],
      true,
      7
    )
  }
}
function mane(m, c) {
  const queen = c.id === 'firtina'
  for (let i = 0; i < 11; i++) {
    const a = PI * (i / 10),
      x = cos(a),
      z = sin(a)
    const y = -0.56 - 0.15 * cos(i * 4.2) - (queen ? 0.237 : 0)
    const w = queen ? 0.099 : 0.061
    m.loft(
      i % 3 === 0 ? c.shade : c.hair,
      [
        [y, 0.008, 0.005, 0.311 * x, 0.425 + 0.32 * z],
        [y + 0.121, w * 0.71, w * 0.75, 0.284 * x + 0.043 * sin(i * 4), 0.266 + 0.295 * z],
        [-0.215, w, w, 0.222 * x, 0.161 + 0.213 * z],
        [0.013, w * 1.1, w * 1.2, 0.219 * x, 0.193 * z + 0.065],
        [0.213, w, w, x * 0.128, 0.115 * z + 0.03],
      ],
      true,
      7
    )
    if (!queen && i % 2 === 0) {
      m.ball(i % 4 ? gold : c.scarf, 0.221 * x, -0.228, 0.161 + 0.214 * z, 0.068, 0.052, 0.068)
    }
  }
}
function star(m, x, y, z, r) {
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    m.rod(i % 2 ? gold : 0xffdd52, [x, y, z], [x + sin(a) * r, y + cos(a) * r, z], r * 0.37, 0.001, true, 5)
  }
  m.ball(pearl, x, y, z - r * 0.34, r * 0.25, r * 0.25, r * 0.1, 0, false)
}
function flower(m, x, y, z, r) {
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    m.ball(
      i % 2 ? 0xffefe3 : 0xffacc2,
      x + r * 0.67 * sin(a),
      y + r * 0.67 * cos(a),
      z,
      r * 0.36,
      r * 0.59,
      r * 0.33,
      -a
    )
  }
  m.ball(gold, x, y, z - r * 0.31, r * 0.42, r * 0.42, r * 0.344, 0, false)
}
function jewel(m, x, y, z, w, h, color) {
  m.loft(
    gold,
    [
      [y - h, 0.001, 0.001, x, z],
      [y, w, w * 0.48, x, z],
      [y + h, 0.001, 0.001, x, z],
    ],
    true,
    5
  )
  m.loft(
    color,
    [
      [y - h * 0.69, 0.001, 0.001, x, z - w * 0.17],
      [y, w * 0.69, w * 0.38, x, z - w * 0.29],
      [y + h * 0.69, 0.001, 0.001, x, z - w * 0.17],
    ],
    false,
    5
  )
}
function crown(m, c) {
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10,
      x = sin(a),
      z = -cos(a),
      h = i === 0 ? 0.524 : i % 2 ? 0.373 : 0.44
    m.loft(
      i % 2 ? gold : 0xffd944,
      [
        [0.111, 0.086, 0.073, x * 0.203, z * 0.209 + 0.012],
        [0.211, 0.106, 0.08, x * 0.221, z * 0.238 + 0.011],
        [h, 0.002, 0.001, x * 0.346, z * 0.315 + 0.06],
      ],
      true,
      5
    )
    m.rod(
      pearl,
      [x * 0.261, 0.209, z * 0.262 + 0.011],
      [x * 0.346, h, z * 0.315 + 0.06],
      0.018,
      0.001,
      false,
      5
    )
  }
  m.loft(
    gold,
    [
      [0.132, 0.279, 0.271],
      [0.209, 0.283, 0.277],
    ],
    true,
    20
  )
  m.loft(
    0xa7432f,
    [
      [0.15, 0.282, 0.274],
      [0.177, 0.284, 0.278],
    ],
    false,
    20
  )
  jewel(m, 0, 0.192, -0.285, 0.092, 0.146, c.scarf)
  for (const s of sides) jewel(m, 0.245 * s, 0.19, -0.137, 0.041, 0.066, c.scarf)
}
function spikes(m, c) {
  const frost = c.id === 'ayaz'
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14,
      x = cos(a),
      z = sin(a)
    const height = 0.357 + 0.082 * cos(i * 4)
    m.loft(
      i % 3 ? c.hair : c.shade,
      [
        [0.054, 0.072, 0.077, x * 0.143, 0.113 * z + 0.041],
        [0.207, 0.099, 0.098, x * 0.161, 0.158 * z + 0.062],
        [height, 0.001, 0.001, x * 0.249 - 0.021, 0.196 * z + (frost ? 0.193 : 0.306)],
      ],
      true,
      7
    )
  }
  if (frost) {
    fringe(m, c)
    m.loft(
      c.shade,
      [
        [-0.081, 0.002, 0.002, -0.021, -0.245],
        [0.127, 0.059, 0.04, 0.031, -0.222],
        [0.244, 0.087, 0.07, 0.111, -0.114],
        [0.323, 0.02, 0.025, 0.146, 0.028],
      ],
      true,
      6
    )
  } else {
    m.loft(
      ink,
      [
        [0.069, 0.263, 0.251],
        [0.174, 0.268, 0.252],
      ],
      true,
      20
    )
    m.rod(gold, [-0.061, 0.132, -0.267], [0.061, 0.132, -0.267], 0.023)
    for (const s of sides) {
      m.ball(ink, s * 0.116, 0.138, -0.203, 0.107, 0.099, 0.087)
      m.hoop(gold, s * 0.116, 0.138, -0.267, 0.087, 0.017)
      m.ball(0x1374ea, s * 0.116, 0.138, -0.264, 0.081, 0.082, 0.038)
      m.ball(ice, s * 0.116, 0.107, -0.293, 0.053, 0.019, 0.01, 0, false)
      m.ball(pearl, s * 0.116 + 0.024, 0.154, -0.302, 0.011, 0.036, 0.008, 0.68, false)
    }
  }
}
function veil(m, c) {
  m.loft(
    c.dark,
    [
      [-0.255, 0.067, 0.067, 0, -0.093],
      [-0.194, 0.153, 0.177, 0, -0.061],
      [-0.124, 0.209, 0.211, 0, -0.051],
      [-0.091, 0.211, 0.196, 0, -0.029],
    ],
    true,
    18
  )
  for (const s of sides) {
    m.rod(c.scarf, [0, -0.106, -0.267], [s * 0.14, -0.143, -0.205], 0.012, 0.003, false)
    m.rod(c.scarf, [s * 0.14, -0.143, -0.205], [s * 0.191, -0.089, -0.155], 0.005, 0.014, false)
    m.rod(c.cloth, [0, -0.177, -0.251], [s * 0.141, -0.19, -0.181], 0.016, 0.005, false)
  }
}
function phantom(m, c) {
  m.loft(
    c.hair,
    [
      [-0.245, 0.126, 0.118, 0, 0.102],
      [-0.103, 0.27, 0.25, 0, 0.117],
      [0.145, 0.305, 0.278, 0, 0.073],
      [0.294, 0.177, 0.169, 0, 0.098],
      [0.46, 0.01, 0.01, 0, 0.322],
    ],
    true,
    12
  )
  for (const s of sides) {
    m.loft(
      c.cloth,
      [
        [-0.265, 0.04, 0.041, s * 0.249, -0.041],
        [-0.07, 0.081, 0.133, s * 0.227, -0.042],
        [0.084, 0.083, 0.176, s * 0.22, -0.064],
        [0.21, 0.091, 0.114, s * 0.141, -0.038],
        [0.335, 0.06, 0.062, s * 0.038, 0.119],
      ],
      true,
      7
    )
    const edge = [
      [s * 0.199, -0.214, -0.089],
      [s * 0.179, 0.03, -0.198],
      [0, 0.128, -0.257],
    ]
    for (let i = 0; i < 2; i++) m.rod(c.scarf, edge[i], edge[i + 1], 0.015)
    m.rod(c.shade, [0, 0.173, -0.167], [s * 0.177, 0.084, -0.127], 0.091, 0.067, true, 7)
  }
  jewel(m, 0, 0.147, -0.252, 0.044, 0.065, c.scarf)
  veil(m, c)
}
function reef(m, c) {
  m.ball(c.skin, 0, 0.074, 0.019, 0.249, 0.194, 0.236)
  m.ball(c.cloth, 0, 0.023, 0.163, 0.24, 0.207, 0.185)
  for (let i = 0; i < 6; i++) {
    const z = -0.149 + 0.091 * i
    m.loft(
      i % 2 ? c.shade : c.hair,
      [
        [0.094, 0.04, 0.079, 0, z],
        [0.201, 0.066, 0.127, 0, z + 0.049],
        [0.478 - 0.021 * i, 0.005, 0.005, 0, z + 0.168],
      ],
      true,
      6
    )
  }
  for (const s of sides) {
    const start = [s * 0.157, 0.166, 0.024],
      mid = [s * 0.289, 0.249, 0.051],
      tip = [s * 0.348, 0.405, 0.159]
    m.rod(c.hair, start, mid, 0.078, 0.052, true, 7)
    m.rod(c.shade, mid, tip, 0.052, 0.009, true, 7)
    m.rod(c.shade, [s * 0.302, 0.297, 0.086], [s * 0.402, 0.335, 0.04], 0.029, 0.003, true, 6)
    for (let i = 0; i < 3; i++) {
      const end = [s * (0.437 - 0.037 * i), 0.145 - 0.134 * i, 0.188]
      m.rod(c.cloth, [s * 0.196, -0.007, 0.03], end, 0.083, 0.003, true, 6)
      m.rod(ice, [s * 0.229, -0.012, -0.038], end, 0.025, 0.003, false, 6)
    }
    for (let i = 0; i < 3; i++)
      m.ball(
        ice,
        s * (0.142 + i * 0.021),
        -0.099 + 0.005 * i,
        -0.168 + 0.026 * i,
        0.013,
        0.012,
        0.013,
        0,
        false
      )
  }
}

// Mount a thin emblem on a front-facing plane or a temple plate. The curved
// inside edge leaves the dark enamel visible through the crescent.
function moon(m, x, y, z, side, radius) {
  const at = (u, v) => [x + (side ? 0 : u * radius), y + v * radius, z + (side ? side * u * radius : 0)]
  let prev
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    const a = 1.05 + t * (tau - 2.1)
    const b = 1.77 + t * (tau - 3.54)
    const outer = at(cos(a), sin(a))
    const inner = at(0.674 + 0.89 * cos(b), 0.976 * 0.89 * sin(b))
    if (i) m.patch(i < 6 ? ice : 0x0ff5df, [prev.outer, outer, inner, prev.inner])
    prev = { outer, inner }
  }
  m.patch(pearl, [at(0.43, 0.55), at(0.59, 0.22), at(0.43, -0.1), at(0.26, 0.22)])
}

function moonDancer(m, c) {
  // A rounded silver cut with a blunt lower edge and a longer asymmetric bang.
  m.ball(c.hair, 0, 0.124, 0.033, 0.278, 0.204, 0.263)
  for (let j = 0; j <= 10; j++) {
    const a = (PI * j) / 10
    const x = cos(a),
      z = sin(a)
    const hem = -0.185 + 0.058 * z + 0.022 * cos(j * 3)
    m.loft(
      j % 3 === 1 ? c.shade : c.hair,
      [
        [hem, 0.022, 0.029, 0.286 * x, 0.077 + z * 0.244],
        [hem + 0.039, 0.066, 0.076, 0.237 * x, 0.069 + z * 0.194],
        [0.038, 0.072, 0.093, 0.214 * x, 0.016 + z * 0.208],
        [0.21, 0.072, 0.072, 0.158 * x, 0.025 + z * 0.134],
        [0.302, 0.02, 0.018, 0.052 * x, 0.024 + z * 0.058],
      ],
      true,
      7
    )
  }
  for (let j = -3; j <= 3; j++) {
    const t = j / 3,
      edge = Math.abs(t)
    const h = edge > 0.9 ? -0.159 : 0.055 + 0.019 * t - 0.01 * cos(j * 4.5)
    m.loft(
      j === -2 || j === 1 ? c.shade : c.hair,
      [
        [h, 0.003, 0.002, t * 0.213 - 0.012, -0.227 + 0.117 * t * t],
        [h + 0.049, 0.047, 0.044, t * 0.196, -0.195 + 0.072 * t * t],
        [0.15, 0.066, 0.059, 0.046 + t * 0.17, -0.172 + 0.107 * t * t],
        [0.251, 0.075, 0.055, 0.051 + t * 0.095, -0.099 + 0.037 * t * t],
        [0.31, 0.02, 0.031, 0.042 + t * 0.056, -0.009],
      ],
      true,
      7
    )
  }
  // The moon appears on the brow and both sides of the head, so the symbol
  // remains visible even when the dancer faces across the screen.
  m.loft(
    c.dark,
    [
      [0.13, 0.286, 0.269, 0, 0.026],
      [0.174, 0.288, 0.269, 0, 0.026],
    ],
    true,
    22
  )
  m.loft(
    gold,
    [
      [0.147, 0.291, 0.272, 0, 0.026],
      [0.159, 0.291, 0.272, 0, 0.026],
    ],
    false,
    22
  )
  m.rod(c.dark, [0, 0.17, -0.216], [0, 0.17, -0.26], 0.088, 0.086, true, 16)
  m.hoop(gold, 0, 0.17, -0.26, 0.084, 0.012)
  moon(m, 0, 0.17, -0.269, 0, 0.069)
  for (const s of sides) {
    m.rod(c.dark, [s * 0.207, 0.063, 0.029], [s * 0.308, 0.063, 0.029], 0.089, 0.091, true, 16)
    m.hoop(gold, s * 0.309, 0.063, 0.029, 0.092, 0.012, 0, PI / 2)
    moon(m, s * 0.314, 0.063, 0.029, s, 0.074)
    m.rod(gold, [s * 0.293, 0.018, 0.028], [s * 0.312, -0.135, 0.011], 0.008)
    jewel(m, s * 0.311, -0.157, 0.014, 0.025, 0.059, c.scarf)
    // Two loops of silk behind the bob hold the trailing ribbons together.
    m.loft(
      c.cloth,
      [
        [0.029, 0.018, 0.032, s * 0.081, 0.281],
        [0.085, 0.081, 0.071, s * 0.166, 0.34],
        [0.151, 0.064, 0.061, s * 0.211, 0.341],
        [0.206, 0.004, 0.003, s * 0.219, 0.392],
      ],
      true,
      7
    )
    m.rod(gold, [s * 0.058, 0.049, 0.294], [s * 0.216, 0.156, 0.396], 0.013, 0.003, false)
  }
  m.ball(gold, 0, 0.061, 0.302, 0.073, 0.072, 0.077)
}

function seedRanger(m, c) {
  const leather = 0x4c1934
  const seam = 0xff9161
  m.ball(c.hair, 0, 0.094, 0.041, 0.311, 0.254, 0.286)
  m.ball(c.hair, 0, -0.013, 0.126, 0.264, 0.216, 0.211)
  m.loft(
    c.shade,
    [
      [0.106, 0.291, 0.251, 0, 0.038],
      [0.196, 0.296, 0.26, 0, 0.04],
      [0.288, 0.217, 0.202, 0, 0.047],
      [0.352, 0.063, 0.076, 0, 0.043],
    ],
    true,
    16
  )
  m.loft(
    leather,
    [
      [0.029, 0.315, 0.295, 0, 0.023],
      [0.117, 0.321, 0.299, 0, 0.021],
    ],
    true,
    20
  )
  m.loft(
    gold,
    [
      [0.05, 0.319, 0.3, 0, 0.02],
      [0.068, 0.322, 0.301, 0, 0.02],
    ],
    false,
    20
  )
  for (const s of sides) {
    // Quilted ear flaps with a brass aviator dial, leather seams and clasps.
    m.loft(
      c.hair,
      [
        [-0.243, 0.046, 0.054, s * 0.257, 0.121],
        [-0.183, 0.074, 0.113, s * 0.236, 0.049],
        [-0.021, 0.067, 0.184, s * 0.236, -0.007],
        [0.12, 0.066, 0.164, s * 0.208, 0.029],
      ],
      true,
      9
    )
    m.rod(seam, [s * 0.281, -0.189, 0.071], [s * 0.268, -0.096, -0.103], 0.014, 0.008, false)
    m.rod(leather, [s * 0.242, -0.027, 0.023], [s * 0.307, -0.027, 0.023], 0.118, 0.113, true, 14)
    m.rod(gold, [s * 0.308, -0.027, 0.023], [s * 0.329, -0.027, 0.023], 0.096, 0.092, false, 14)
    m.rod(c.dark, [s * 0.33, -0.027, 0.023], [s * 0.337, -0.027, 0.023], 0.056, 0.059, false, 12)
    m.rod(c.eye, [s * 0.337, -0.027, 0.023], [s * 0.341, -0.027, 0.023], 0.032, 0.03, false, 8)
    m.ball(c.scarf, s * 0.27, -0.192, 0.085, 0.043, 0.039, 0.037)
    const stripe = [
      [s * 0.096, 0.121, -0.236],
      [s * 0.084, 0.248, -0.17],
      [s * 0.066, 0.326, -0.068],
      [s * 0.045, 0.351, 0.024],
      [s * 0.11, 0.302, 0.201],
      [s * 0.117, 0.16, 0.292],
    ]
    for (let i = 1; i < stripe.length; i++) m.rod(seam, stripe[i - 1], stripe[i], 0.01, 0.01, false, 6)
    // Thick lime lenses, each with a dark rim and a split reflection.
    const x = s * 0.119
    m.ball(leather, x, 0.151, -0.195, 0.122, 0.121, 0.092)
    m.hoop(gold, x, 0.148, -0.26, 0.104, 0.018)
    m.ball(c.dark, x, 0.148, -0.26, 0.094, 0.095, 0.044, 0, false)
    m.ball(0x99db16, x, 0.147, -0.27, 0.088, 0.087, 0.042, 0, false)
    m.ball(c.eye, x, 0.124, -0.304, 0.059, 0.042, 0.011, 0, false)
    m.ball(0xfaffc4, x - 0.022, 0.181, -0.308, 0.012, 0.044, 0.008, -0.53, false)
    m.ball(pearl, x + 0.026, 0.173, -0.312, 0.012, 0.017, 0.007, 0, false)
  }
  m.rod(gold, [-0.04, 0.159, -0.271], [0.04, 0.159, -0.271], 0.022)
  star(m, 0, 0.276, -0.176, 0.079)
  // The silhouette is a cluster of folded leaves, not a helmet spike.
  for (let i = -1; i <= 1; i++) {
    const side = i * 0.171,
      h = i === 0 ? 0.678 : 0.528
    const z = i === 0 ? 0.278 : 0.193
    m.loft(
      i === 0 ? gold : 0xff8a20,
      [
        [0.274, 0.039, 0.042, 0, -0.046],
        [0.371, 0.073, 0.071, side * 0.4, -0.062],
        [h - 0.143, 0.082, 0.107, side * 0.9, z * 0.22],
        [h - 0.057, 0.047, 0.072, side * 1.14, z * 0.69],
        [h, 0.002, 0.003, side * 1.245, z],
      ],
      true,
      6
    )
    m.rod(pearl, [0, 0.303, -0.111], [side * 0.9, h - 0.143, z * 0.22 - 0.103], 0.021, 0.013, false, 5)
    m.rod(pearl, [side * 0.9, h - 0.143, z * 0.22 - 0.103], [side * 1.245, h, z], 0.013, 0.002, false, 5)
  }
}

function clockwork(m, c) {
  const copper = c.skin,
    brass = c.scarf
  // Riveted diving bell with two glass portholes and a slotted voice grille.
  m.loft(
    copper,
    [
      [-0.217, 0.181, 0.17, 0, -0.046],
      [-0.158, 0.23, 0.22, 0, -0.031],
      [0.014, 0.283, 0.255, 0, 0],
      [0.163, 0.267, 0.234, 0, 0.016],
      [0.247, 0.206, 0.191, 0, 0.023],
      [0.306, 0.114, 0.133, 0, 0.018],
      [0.329, 0.049, 0.054, 0, 0.018],
    ],
    true,
    16
  )
  m.loft(
    c.dark,
    [
      [-0.093, 0.262, 0.256, 0, -0.021],
      [0.075, 0.289, 0.27, 0, -0.008],
      [0.138, 0.284, 0.251, 0, 0],
    ],
    true,
    18
  )
  m.loft(
    brass,
    [
      [0.124, 0.293, 0.276, 0, -0.008],
      [0.163, 0.28, 0.252, 0, 0.003],
    ],
    true,
    18
  )
  m.loft(
    c.cloth,
    [
      [0.167, 0.271, 0.244, 0, 0.012],
      [0.259, 0.21, 0.195, 0, 0.025],
      [0.3, 0.142, 0.147, 0, 0.022],
    ],
    true,
    16
  )
  m.loft(
    brass,
    [
      [0.285, 0.139, 0.149, 0, 0.017],
      [0.334, 0.124, 0.119, 0, 0.015],
    ],
    true,
    12
  )
  m.loft(
    c.dark,
    [
      [0.335, 0.11, 0.099, 0, 0.017],
      [0.381, 0.074, 0.071, 0, 0.017],
    ],
    true,
    12
  )
  m.ball(c.eye, 0, 0.385, 0.017, 0.056, 0.032, 0.056, 0, false)
  m.loft(
    c.hair,
    [
      [-0.25, 0.126, 0.12, 0, -0.104],
      [-0.182, 0.187, 0.134, 0, -0.131],
      [-0.094, 0.203, 0.151, 0, -0.104],
    ],
    true,
    12
  )
  m.loft(
    copper,
    [
      [-0.236, 0.134, 0.127, 0, -0.122],
      [-0.178, 0.181, 0.142, 0, -0.141],
      [-0.117, 0.184, 0.146, 0, -0.125],
    ],
    true,
    14
  )
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.042,
      z = -0.283 + i * i * 0.005
    m.rod(ink, [x, -0.213, z], [x, -0.134, z], 0.015, 0.015, false, 6)
    m.rod(c.eye, [x, -0.202, z - 0.014], [x, -0.149, z - 0.014], 0.006, 0.006, false, 5)
  }
  for (const s of sides) {
    const x = s * 0.127
    m.rod(c.hair, [x, 0, -0.156], [x, 0, -0.27], 0.135, 0.136, true, 16)
    m.hoop(brass, x, 0, -0.279, 0.115, 0.023)
    m.ball(0x042953, x, 0, -0.275, 0.101, 0.101, 0.069, 0, false)
    m.ball(0x019de4, x, -0.005, -0.303, 0.086, 0.084, 0.055, 0, false)
    m.ball(c.eye, x, -0.007, -0.327, 0.064, 0.064, 0.041, 0, false)
    m.ball(0xeaffff, x - 0.011, 0.001, -0.361, 0.034, 0.039, 0.013, 0, false)
    m.ball(0xffffff, x + 0.044, 0.035, -0.353, 0.016, 0.018, 0.008, 0, false)
    for (let k = 0; k < 6; k++) {
      const a = (k * tau) / 6,
        u = x + 0.116 * cos(a),
        v = 0.116 * sin(a)
      m.rod(c.hair, [u, v, -0.285], [u, v, -0.305], 0.011, 0.011, false, 6)
    }
    // Pressure valves over the temples and a toothed turning wheel.
    m.rod(c.hair, [s * 0.198, -0.013, 0.053], [s * 0.307, -0.013, 0.053], 0.146, 0.146, true, 12)
    m.rod(brass, [s * 0.294, -0.013, 0.053], [s * 0.339, -0.013, 0.053], 0.126, 0.119, true, 12)
    m.rod(c.dark, [s * 0.338, -0.013, 0.053], [s * 0.355, -0.013, 0.053], 0.092, 0.094, true, 12)
    m.rod(c.eye, [s * 0.353, -0.013, 0.053], [s * 0.359, -0.013, 0.053], 0.055, 0.052, false, 12)
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4
      m.rod(
        brass,
        [s * 0.319, -0.013 + 0.109 * sin(a), 0.053 + 0.109 * cos(a)],
        [s * 0.319, -0.013 + 0.151 * sin(a), 0.053 + 0.151 * cos(a)],
        0.026,
        0.025,
        false,
        5
      )
    }
    m.rod(brass, [s * 0.066, 0.139, -0.255], [s * 0.058, 0.254, -0.177], 0.027, 0.023, true, 6)
    m.rod(brass, [s * 0.058, 0.254, -0.177], [s * 0.052, 0.312, -0.106], 0.023, 0.019, true, 6)
  }
  // A winding key in clear silhouette behind the dome.
  m.rod(c.hair, [0, 0.083, 0.176], [0, 0.204, 0.365], 0.062, 0.039, true, 8)
  m.rod(brass, [0, 0.191, 0.339], [0, 0.282, 0.476], 0.046, 0.043, true, 8)
  for (const s of sides) m.hoop(brass, s * 0.092, 0.282, 0.472, 0.086, 0.023, -0.494)
}

export function headdress(m, c) {
  const { hair, shade, id } = c
  if (id === 'runa') return moonDancer(m, c)
  if (id === 'piko') return seedRanger(m, c)
  if (id === 'volta') return clockwork(m, c)
  if (id === 'sis') return phantom(m, c)
  if (id === 'resif') return reef(m, c)
  if (id === 'kaya' || id === 'kizil') {
    m.ball(id === 'kaya' ? c.skin : ink, 0, 0.099, 0.028, 0.231, 0.173, 0.221)
    for (const s of sides) {
      m.hoop(gold, 0.239 * s, -0.133, 0.008, 0.043, 0.012, 0, 0.4 * s)
      if (id === 'kaya') {
        m.loft(
          hair,
          [
            [-0.254, 0.059, 0.071, s * 0.083, -0.113],
            [-0.172, 0.076, 0.122, s * 0.136, -0.083],
            [-0.093, 0.052, 0.069, s * 0.18, -0.045],
            [0.033, 0.021, 0.065, s * 0.21, 0.01],
          ],
          true,
          7
        )
        m.rod(hair, [0, -0.114, -0.208], [s * 0.14, -0.146, -0.182], 0.021, 0.025, true, 8)
      }
    }
    if (id === 'kaya') {
      m.loft(
        hair,
        [
          [-0.372, 0.038, 0.049, 0, -0.061],
          [-0.236, 0.178, 0.128, 0, -0.114],
          [-0.189, 0.132, 0.11, 0, -0.095],
        ],
        true,
        10
      )
      m.loft(
        gold,
        [
          [-0.345, 0.088, 0.074, 0, -0.079],
          [-0.312, 0.112, 0.096, 0, -0.086],
        ],
        false,
        10
      )
    } else {
      m.ball(ink, 0, 0.007, 0.127, 0.225, 0.205, 0.135)
      for (let i = 0; i < 8; i++) {
        const z = -0.166 + 0.058 * i
        m.loft(
          i % 3 ? hair : shade,
          [
            [0.081, 0.061, 0.071, 0, z],
            [0.268, 0.079, 0.089, 0, z + 0.035],
            [0.494 - i * 0.031, 0.002, 0.002, 0, z + 0.098 + i * 0.031],
          ],
          true,
          7
        )
      }
      for (const s of sides)
        for (let k = 0; k < 2; k++) {
          m.rod(
            shade,
            [s * 0.212, 0.051, 0.003 + k * 0.062],
            [s * 0.21, 0.146, 0.079 + k * 0.062],
            0.017,
            0.006,
            false
          )
        }
    }
    return
  }
  hairBase(m, c)
  if (id === 'bora' || id === 'ayaz') {
    spikes(m, c)
    if (id === 'ayaz') veil(m, c)
    return
  }
  fringe(m, c)
  for (const s of sides) {
    jewel(m, 0.239 * s, -0.139, -0.04, 0.028, 0.069, c.scarf)
    m.ball(gold, 0.229 * s, -0.081, -0.036, 0.025, 0.021, 0.021)
  }
  if (id === 'lale') {
    for (const s of sides) {
      m.hoop(gold, s * 0.189, 0.19, 0.076, 0.102, 0.018, 0.7, s * 0.53)
      m.ball(hair, s * 0.251, 0.229, 0.127, 0.141, 0.129, 0.136)
      m.ball(shade, s * 0.265, 0.274, 0.086, 0.089, 0.057, 0.091, 0.56 * s, false)
      flower(m, s * 0.26, 0.179, -0.017, 0.069)
      m.loft(
        hair,
        [
          [-0.258, 0.003, 0.004, 0.26 * s, 0.193],
          [-0.063, 0.052, 0.073, 0.236 * s, 0.117],
          [0.176, 0.045, 0.089, 0.218 * s, 0.107],
        ],
        true,
        6
      )
    }
  } else if (id === 'mira') {
    m.rod(gold, [0, 0.196, 0.146], [0, 0.297, 0.243], 0.095, 0.087)
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.081
      m.loft(
        j === 1 ? shade : hair,
        [
          [-0.298 + 0.085 * j, 0.002, 0.003, x, 0.681],
          [-0.126, 0.067, 0.057, x, 0.526],
          [0.113, 0.094, 0.107, x, 0.478],
          [0.261, 0.086, 0.119, x, 0.371],
          [0.389, 0.062, 0.088, x * 0.5, 0.262],
          [0.415, 0.001, 0.002, x * 0.5, 0.248],
        ],
        true,
        8
      )
    }
    m.loft(
      gold,
      [
        [0.073, 0.251, 0.227],
        [0.097, 0.256, 0.232],
      ],
      true,
      20
    )
    star(m, 0, 0.131, -0.236, 0.102)
  } else {
    mane(m, c)
    if (id === 'firtina') crown(m, c)
    else flower(m, 0.21, 0.071, -0.134, 0.058)
  }
}

export function cloak(m, c) {
  const { cloth, dark, scarf, id } = c,
    royal = id === 'firtina'
  if (id === 'runa') {
    // Two pairs of silk tails sweep out at different lengths. The hull of
    // each silk panel is thin enough to read as a ribbon in profile.
    for (const s of sides) {
      for (let j = 0; j < 2; j++) {
        const x = s * (0.25 + j * 0.13)
        const end = -0.785 + j * 0.275 + s * 0.069
        const z = 0.923 - j * 0.134
        m.loft(
          j ? scarf : cloth,
          [
            [end, 0.058, 0.019, x * 1.27, z],
            [end + 0.122, 0.117, 0.038, x, z - 0.118],
            [end + 0.221, 0.114, 0.046, x * 0.88, z - 0.177],
            [end + 0.296, 0.087, 0.048, x * 0.71, z - 0.253],
            [end + 0.324, 0.087, 0.056, x * 0.73, z - 0.383],
            [-0.159, 0.064, 0.039, x * 0.83, 0.232],
            [0.002, 0.048, 0.045, s * 0.083, 0.057],
          ],
          true,
          6
        )
        m.rod(
          gold,
          [x - 0.113, end + 0.122, z - 0.118],
          [x + 0.113, end + 0.122, z - 0.118],
          0.019,
          0.016,
          false,
          6
        )
        m.rod(
          pearl,
          [x - 0.103, end + 0.153, z - 0.147],
          [x + 0.103, end + 0.153, z - 0.147],
          0.007,
          0.009,
          false,
          5
        )
      }
    }
    const silk = m.seal()
    silk.position.set(0, 0.419, 0.107)
    return silk
  }
  if (id === 'piko') {
    // Contrasting leaf panels, each with a separate midrib and serrated tip.
    for (let j = -3; j <= 3; j++) {
      const spread = j * 0.158
      const hem = -0.908 + 0.115 * Math.abs(j)
      const z = 0.627 - 0.083 * Math.abs(j)
      m.loft(
        j === 0 ? 0xb9ed26 : j % 2 ? cloth : 0x008965,
        [
          [hem, 0.008, 0.003, spread, z],
          [hem + 0.225, 0.16, 0.045, spread * 0.931, z - 0.155],
          [-0.229, 0.114, 0.057, spread * 0.587, 0.191],
          [0, 0.061, 0.048, spread * 0.389, 0.024],
        ],
        true,
        7
      )
      m.rod(
        j % 2 ? c.eye : gold,
        [spread * 0.53, -0.214, 0.22],
        [spread * 0.933, hem + 0.224, z - 0.115],
        0.013,
        0.013,
        false,
        5
      )
      m.rod(
        j % 2 ? c.eye : gold,
        [spread * 0.933, hem + 0.224, z - 0.115],
        [spread, hem, z],
        0.013,
        0.003,
        false,
        5
      )
    }
    const leaves = m.seal()
    leaves.position.set(0, 0.43, 0.102)
    return leaves
  }
  const hem = royal ? -1.198 : id === 'mira' ? -0.674 : -0.93
  for (let j = -2; j <= 2; j++) {
    const x = 0.152 * j,
      z = 0.46 - 0.066 * Math.abs(j)
    const y = hem + 0.081 * Math.abs(j)
    m.loft(
      j % 2 ? cloth : dark,
      [
        [y, 0.114, 0.023, x * 1.42, z],
        [-0.308, 0.094, 0.061, x * 0.79, 0.141],
        [0.018, 0.098, 0.083, x * 0.76, 0.006],
      ],
      true,
      7
    )
    m.rod(royal ? gold : scarf, [x * 1.42 - 0.105, y, z], [x * 1.42 + 0.105, y, z], 0.019)
    if (royal || id === 'kizil')
      m.rod(
        royal ? gold : scarf,
        [x * 1.42 - 0.109, y + 0.069, z - 0.016],
        [x * 1.42 + 0.109, y + 0.069, z - 0.016],
        0.009
      )
  }
  const mesh = m.seal()
  mesh.position.set(0, 0.43, 0.12)
  return mesh
}

function automatonBody(m, c) {
  const brass = c.scarf,
    copper = c.skin
  m.loft(
    c.dark,
    [
      [0.106, 0.226, 0.173, 0, -0.013],
      [0.242, 0.286, 0.203, 0, -0.006],
      [0.368, 0.312, 0.221],
      [0.46, 0.286, 0.176],
      [0.498, 0.216, 0.148],
    ],
    true,
    14
  )
  m.loft(
    copper,
    [
      [0.125, 0.244, 0.191, 0, -0.013],
      [0.234, 0.284, 0.221, 0, -0.006],
      [0.322, 0.31, 0.222],
    ],
    true,
    14
  )
  m.loft(
    brass,
    [
      [0.146, 0.26, 0.211, 0, -0.013],
      [0.176, 0.274, 0.224, 0, -0.01],
    ],
    false,
    14
  )
  m.loft(
    copper,
    [
      [0.461, 0.2, 0.17],
      [0.546, 0.167, 0.148],
    ],
    true,
    14
  )
  m.loft(
    brass,
    [
      [0.491, 0.2, 0.177],
      [0.523, 0.179, 0.159],
    ],
    false,
    14
  )
  m.rod(c.hair, [0, 0.299, -0.16], [0, 0.299, -0.25], 0.168, 0.171, true, 16)
  m.hoop(brass, 0, 0.299, -0.264, 0.138, 0.027)
  m.rod(ink, [0, 0.299, -0.245], [0, 0.299, -0.272], 0.119, 0.116, false, 16)
  m.ball(0x009de4, 0, 0.299, -0.27, 0.101, 0.101, 0.057, 0, false)
  m.ball(c.eye, 0, 0.299, -0.305, 0.082, 0.082, 0.037, 0, false)
  m.ball(0xe4ffff, 0, 0.299, -0.338, 0.047, 0.047, 0.01, 0, false)
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4,
      x = 0.138 * sin(a),
      y = 0.299 + 0.138 * cos(a)
    m.rod(c.hair, [x, y, -0.269], [x, y, -0.298], 0.014, 0.014, false, 6)
  }
  for (const s of sides) {
    const x = s * 0.311
    m.loft(
      c.hair,
      [
        [0.294, 0.158, 0.205, x],
        [0.375, 0.211, 0.24, x],
        [0.472, 0.18, 0.202, x],
      ],
      true,
      10
    )
    m.loft(
      brass,
      [
        [0.313, 0.192, 0.226, x],
        [0.374, 0.225, 0.257, x],
      ],
      true,
      10
    )
    m.loft(
      c.cloth,
      [
        [0.364, 0.217, 0.254, x],
        [0.468, 0.205, 0.226, x],
        [0.54, 0.139, 0.161, x],
        [0.571, 0.084, 0.093, x],
      ],
      true,
      10
    )
    m.loft(
      copper,
      [
        [0.48, 0.204, 0.223, x],
        [0.53, 0.174, 0.188, x],
        [0.572, 0.108, 0.122, x],
      ],
      true,
      10
    )
    m.loft(
      brass,
      [
        [0.557, 0.139, 0.149, x],
        [0.602, 0.097, 0.107, x],
      ],
      true,
      10
    )
    for (let j = -1; j <= 1; j++) {
      const px = x + j * 0.089,
        z = -0.244 + Math.abs(j) * 0.032
      m.rod(c.dark, [px, 0.413, z + 0.037], [px, 0.413, z - 0.004], 0.021, 0.021, false, 6)
      m.rod(c.eye, [px, 0.413, z - 0.004], [px, 0.413, z - 0.008], 0.011, 0.011, false, 6)
    }
    m.rod(c.dark, [s * 0.425, 0.397, 0], [s * 0.531, 0.397, 0], 0.124, 0.113, true, 12)
    m.rod(brass, [s * 0.522, 0.397, 0], [s * 0.546, 0.397, 0], 0.108, 0.102, false, 12)
    m.rod(c.hair, [s * 0.547, 0.397, 0], [s * 0.563, 0.397, 0], 0.074, 0.074, false, 10)
    m.rod(c.eye, [s * 0.562, 0.397, 0], [s * 0.57, 0.397, 0], 0.047, 0.048, false, 8)
    // The pair of dynamos is visible from the back during a spin.
    m.rod(copper, [s * 0.118, 0.096, 0.199], [s * 0.122, 0.401, 0.214], 0.078, 0.087, true, 10)
    for (let k = 0; k < 3; k++) {
      const y = 0.171 + k * 0.094
      m.rod(
        k === 1 ? c.eye : brass,
        [s * 0.12, y, 0.21],
        [s * 0.12, y + 0.028, 0.21],
        0.087,
        0.087,
        false,
        10
      )
    }
  }
}

export function outfit(m, c) {
  const { cloth, dark, scarf, id } = c
  if (id === 'volta') return automatonBody(m, c)
  if (id === 'runa') {
    m.loft(
      cloth,
      [
        [0.404, 0.198, 0.184],
        [0.462, 0.233, 0.176],
        [0.538, 0.126, 0.112],
      ],
      true,
      16
    )
    for (const s of sides) {
      m.loft(
        scarf,
        [
          [0.37, 0.063, 0.078, s * 0.242, 0.02],
          [0.437, 0.121, 0.156, s * 0.249, 0.006],
          [0.477, 0.097, 0.127, s * 0.232, 0.032],
          [0.534, 0.011, 0.018, s * 0.266, 0.187],
        ],
        true,
        8
      )
      m.rod(gold, [0, 0.386, -0.21], [s * 0.187, 0.473, -0.112], 0.017, 0.026)
      m.ball(gold, s * 0.217, 0.447, -0.123, 0.042, 0.054, 0.037)
      m.rod(scarf, [s * 0.169, 0.414, -0.129], [s * 0.085, 0.129, -0.147], 0.024, 0.012, false)
    }
    // The hem rests on the hips, leaving the legs clear for high kicks.
    m.loft(
      cloth,
      [
        [-0.091, 0.318, 0.202],
        [-0.047, 0.298, 0.192],
        [0.023, 0.257, 0.17],
      ],
      true,
      18
    )
    m.loft(
      dark,
      [
        [-0.101, 0.323, 0.205],
        [-0.071, 0.317, 0.204],
      ],
      false,
      18
    )
    m.loft(
      gold,
      [
        [-0.079, 0.32, 0.206],
        [-0.061, 0.312, 0.202],
      ],
      false,
      18
    )
    for (const s of sides) {
      m.loft(
        scarf,
        [
          [-0.245, 0.024, 0.01, 0.332 * s, 0.431],
          [-0.166, 0.104, 0.074, 0.285 * s, 0.274],
          [-0.042, 0.086, 0.073, 0.233 * s, 0.104],
          [0.047, 0.042, 0.061, 0.182 * s, 0.064],
        ],
        true,
        7
      )
      m.rod(gold, [s * 0.304, -0.165, 0.206], [s * 0.372, -0.165, 0.251], 0.014, 0.016, false, 5)
    }
    m.rod(dark, [0, 0.389, -0.171], [0, 0.389, -0.218], 0.065, 0.069, true, 12)
    m.hoop(gold, 0, 0.389, -0.219, 0.068, 0.011)
    moon(m, 0, 0.389, -0.225, 0, 0.051)
    return
  }
  if (id === 'piko') {
    m.loft(
      scarf,
      [
        [0.374, 0.225, 0.17],
        [0.426, 0.251, 0.207],
        [0.492, 0.211, 0.172],
        [0.537, 0.139, 0.148],
      ],
      true,
      15
    )
    m.loft(
      c.hair,
      [
        [0.425, 0.255, 0.214],
        [0.446, 0.242, 0.201],
      ],
      false,
      15
    )
    for (const s of sides) {
      m.loft(
        cloth,
        [
          [0.36, 0.108, 0.096, s * 0.244, 0.014],
          [0.408, 0.156, 0.162, s * 0.253, 0.009],
          [0.47, 0.155, 0.187, s * 0.234, 0.028],
          [0.534, 0.021, 0.027, s * 0.372, 0.13],
        ],
        true,
        7
      )
      m.rod(c.eye, [s * 0.191, 0.456, -0.125], [s * 0.317, 0.445, -0.097], 0.015, 0.026, false)
      m.rod(gold, [s * 0.186, 0.414, -0.152], [0, 0.357, -0.201], 0.018, 0.016)
      m.rod(c.hair, [s * 0.222, 0.25, 0.127], [s * 0.236, 0.118, 0.139], 0.057, 0.05, true, 7)
    }
    star(m, 0, 0.372, -0.214, 0.082)
    return
  }
  const royal = id === 'firtina',
    armored = id === 'kaya'
  m.loft(scarf, [
    [0.414, 0.159, 0.178, 0, -0.013],
    [0.48, 0.218, 0.193],
    [0.547, 0.167, 0.16],
  ])
  for (const s of sides) {
    if (armored || royal || id === 'kizil') {
      const base = armored ? gold : cloth
      m.loft(
        base,
        [
          [0.359, 0.165, 0.206, s * 0.264, 0],
          [0.465, 0.191, 0.221, s * 0.288, 0.016],
          [0.58, 0.103, 0.106, s * 0.243, 0.012],
        ],
        true,
        10
      )
      m.loft(
        armored ? dark : gold,
        [
          [0.351, 0.176, 0.214, s * 0.273, 0],
          [0.409, 0.197, 0.229, s * 0.28, 0],
        ],
        false,
        10
      )
      for (let k = 0; k < 3; k++) {
        if (royal)
          m.loft(
            gold,
            [
              [0.418, 0.062, 0.123, s * (0.234 + k * 0.041), 0.08],
              [0.672 - k * 0.057, 0.002, 0.003, s * (0.364 + k * 0.078), 0.181],
            ],
            true,
            5
          )
        else m.ball(gold, s * (0.233 + k * 0.057), 0.38, -0.214, 0.017, 0.024, 0.021, 0, false)
      }
    } else if (id === 'lale') {
      m.ball(0xff8c9c, s * 0.266, 0.422, 0.012, 0.171, 0.124, 0.159)
      flower(m, 0.257 * s, 0.419, -0.144, 0.043)
    } else if (id === 'yosun' || id === 'resif') {
      for (let i = 0; i < 3; i++)
        m.loft(
          i % 2 ? cloth : scarf,
          [
            [0.364, 0.086, 0.087, s * (0.197 + i * 0.053), 0.079],
            [0.503 + i * 0.03, 0.004, 0.004, s * (0.307 + i * 0.053), 0.179],
          ],
          true,
          6
        )
    }
    if (royal || armored || id === 'mira')
      m.rod(gold, [0, 0.396, -0.214], [s * 0.211, 0.474, -0.097], 0.015, 0.026)
  }
  if (id === 'ayaz') {
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16
      m.loft(
        j % 2 ? 0xfefbff : 0xb8dcff,
        [
          [0.381, 0.045, 0.052, 0.161 * cos(a), 0.16 * sin(a)],
          [0.471, 0.096, 0.088, 0.211 * cos(a), 0.179 * sin(a)],
          [0.571 + 0.088 * sin(a), 0.004, 0.003, 0.353 * cos(a), 0.279 * sin(a)],
        ],
        true,
        6
      )
    }
  }
  if (id === 'mira') star(m, 0, 0.415, -0.198, 0.066)
  else jewel(m, 0, 0.424, -0.197, 0.052, 0.072, royal ? ice : scarf)
}
