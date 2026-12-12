import * as THREE from 'three'

// Horizon's Call. Local bow is -Z, the waterline is y = 0.
const INK = 0x182338,
  NAVY = 0x213c57,
  GOLD = 0xf3a632,
  LIGHT = 0xffdf74
const WOOD = 0x974126,
  OAK = 0xc36a31,
  DARK = 0x562521,
  RED = 0xd63026
const UP = new THREE.Vector3(0, 1, 0)
const TAU = Math.PI * 2
const MAST_Z = -1.42
const point = (p) => new THREE.Vector3(...p)

// The sail artwork is drawn at load time so the model has no network or asset dependencies.
function canvasMap(width, height, paint) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')
  paint(ctx)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function sailArt(c) {
  const ink = '#1c1b27',
    bone = '#fff5da',
    red = '#dd2725',
    gold = '#ffb521'
  const path = (d, color, stroke = false, size = 1) => {
    const shape = new Path2D(d)
    c.fillStyle = color
    c.fill(shape)
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = size
      c.stroke(shape)
    }
  }
  const fill = (color, x, y, w, h) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const weave = c.createLinearGradient(0, 0, 0, 768)
  for (const [t, shade] of [
    [0, '#c28153'],
    [0.09, '#f3d09a'],
    [0.34, '#fff0c8'],
    [0.62, '#fff9df'],
    [0.84, '#ffeabe'],
    [1, '#eab076'],
  ])
    weave.addColorStop(t, shade)
  fill(weave, 0, 0, 1024, 768)
  // Woven panels, reinforced seams and reefing bands.
  for (let x = 0; x < 1024; x += 128) {
    fill('#b466331b', x, 0, 3, 768)
    fill('#ffffff3d', x + 3, 0, 5, 768)
    fill('#ffffff1a', x + 7, 0, 35, 768)
  }
  for (const y of [0, 710]) {
    fill('#942523', 0, y, 1024, 58)
    fill(red, 0, y + 5, 1024, 48)
    fill('#ff5930', 0, y + 11, 1024, 6)
  }
  for (const y of [68, 686]) fill('#cd3323', 0, y, 1024, 12)
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) {
      c.translate(1024, 0)
      c.scale(-1, 1)
    }
    fill('#ad5738', 0, 0, 9, 768)
    fill('#efb36c', 9, 0, 8, 768)
    path(
      'M17 81 L193 116 L61 103 L190 183 L18 115 M17 690 L218 571 L20 645 L269 480 L87 576 L17 589',
      '#c07a4a49'
    )
    path('M26 637 L26 676 L103 676 Z M26 87 L26 128 L103 87 Z', '#c73221')
    path('M140 283 Q149 365 201 377 Q150 384 140 469 Q130 387 81 377 Q130 365 140 283', '#ec9b2b')
    path('M215 424 L224 449 L244 458 L224 465 L215 492 L208 465 L187 458 L208 449', '#ca5321')
    c.restore()
  }

  // Crossed bones, a laughing skull, a single earring and a knotted red headcloth.
  c.save()
  c.translate(512, 398)
  for (const ang of [-0.635, 0.635]) {
    c.save()
    c.rotate(ang)
    path(
      'M -258 -20 Q -291 -90 -328 -45 Q -350 -14 -320 0 Q -352 25 -327 54 Q -287 87 -258 19 L 258 19 Q 294 89 329 43 Q 351 13 319 0 Q 349 -19 326 -50 Q 285 -87 258 -20 Z',
      ink,
      bone,
      8
    )
    c.restore()
  }
  path(
    'M 133 -67 Q 201 -187 282 -135 L 252 -116 Q 222 -77 155 -47 Q 234 -75 277 -34 L 245 -33 L 259 -3 Q 181 -10 142 -43 Z',
    red,
    ink,
    13
  )
  path(
    'M -130 62 C -240 -29 -166 -212 -12 -212 C 153 -216 225 -52 137 52 L 158 89 Q 150 122 104 119 L 104 160 Q 10 238 -108 158 L -106 112 Q -185 124 -155 82 Z',
    ink,
    bone,
    12
  )
  path('M -177 -59 Q -180 -211 -34 -236 Q 96 -256 164 -126 L 169 -67 Q 6 -139 -177 -59', red, ink, 15)
  path('M -168 -113 Q -63 -181 144 -129 Q 7 -149 -173 -79 Z', '#94202c')
  path('M -124 -170 Q -66 -233 28 -210 Q -71 -203 -124 -170', '#ff7950')
  path('M -58 -165 L -51 -180 L -39 -171 L -28 -186 L -19 -168 L -12 -162 L -33 -148 Z', gold)
  path('M -141 -31 L -25 6 C -66 95 -160 57 -141 -31 M 135 -43 Q 158 50 72 44 Q 30 39 24 2 Z', bone)
  path('M -18 66 L -2 31 L 18 63 L 8 72 L -2 65 L -12 72 Z', bone)
  path('M -96 92 Q -26 118 92 87 L 76 147 Q -1 196 -85 145 Z', bone)
  path(
    'M -104 114 Q 4 149 104 107 L 96 120 Q 0 165 -101 126 Z M -6 92 L 6 92 L 8 182 L -6 182 Z M -62 92 L -51 94 L -44 171 L -57 171 Z M 42 95 L 55 95 L 52 169 L 39 169 Z',
    ink
  )
  c.beginPath()
  c.ellipse(-144, 123, 27, 38, -0.35, 0, TAU)
  c.strokeStyle = ink
  c.lineWidth = 24
  c.stroke()
  c.strokeStyle = gold
  c.lineWidth = 13
  c.stroke()
  c.restore()
}

// Bake the single-colour parts into one indexed, vertex-coloured hull. This keeps
// the cost of the ropes, deck trim, lanterns and wheel independent of part count.
function shipwright() {
  const positions = [],
    colors = [],
    indices = [],
    normals = []
  const tint = new THREE.Color()
  const boxGeo = new THREE.BoxGeometry()
  const sphereGeo = new THREE.SphereGeometry(1, 8, 5)
  const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 8)
  const matrix = new THREE.Matrix4(),
    rotation = new THREE.Quaternion()
  const normalMatrix = new THREE.Matrix3(),
    v = new THREE.Vector3()
  function stamp(geo, color, center, size, quaternion = new THREE.Quaternion()) {
    tint.set(color)
    matrix.compose(point(center), quaternion, point(size))
    normalMatrix.getNormalMatrix(matrix)
    const base = positions.length / 3
    const { position, normal } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix)
      positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix)
      normals.push(v.x, v.y, v.z)
      colors.push(tint.r, tint.g, tint.b)
    }
    for (const i of geo.index.array) indices.push(base + i)
  }
  function rod(a, b, radius, color, square = false) {
    const direction = point(b).sub(point(a))
    const length = direction.length()
    rotation.setFromUnitVectors(UP, direction.normalize())
    const r = square ? radius * 2 : radius
    stamp(
      square ? boxGeo : cylinderGeo,
      color,
      point(a).lerp(point(b), 0.5).toArray(),
      [r, length, r],
      rotation
    )
  }
  function panel(a, b, c, d, color) {
    const base = positions.length / 3
    const n = new THREE.Triangle(point(a), point(b), point(c)).getNormal(v)
    tint.set(color)
    for (const p of [a, b, c, d]) {
      positions.push(...p)
      colors.push(tint.r, tint.g, tint.b)
      normals.push(n.x, n.y, n.z)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  return {
    rod,
    panel,
    box: (c, size, color) => stamp(boxGeo, color, c, size),
    bead: (c, size, color) => stamp(sphereGeo, color, c, size),
    finish() {
      const geometry = new THREE.BufferGeometry()
      for (const [name, data] of Object.entries({ position: positions, normal: normals, color: colors }))
        geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, 3))
      geometry.setIndex(indices)
      const m = new THREE.Mesh(
        geometry,
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
        })
      )
      m.name = 'Carved cedar hull'
      m.castShadow = m.receiveShadow = true
      return m
    },
  }
}

function buildHull() {
  const b = shipwright()
  const { rod, panel, box, bead } = b
  // [longitudinal position, half-beam, deck height]. One loft sweeps from
  // upturned prow to the broad quarterdeck, including its stepped bulwarks.
  const stations = [
    [-3.34, 0.06, 1.68],
    [-3.04, 0.51, 1.48],
    [-2.62, 0.83, 1.32],
    [-2.14, 1.06, 1.22],
    [-1.53, 1.22, 1.05],
    [-0.65, 1.32, 0.99],
    [0.22, 1.34, 1],
    [0.91, 1.31, 1.05],
    [1.32, 1.27, 1.48],
    [2.05, 1.22, 1.48],
    [2.77, 1.06, 1.48],
  ]
  const strata = [
    [-0.58, 0.38, DARK],
    [-0.15, 0.81, RED],
    [0.11, 0.93, DARK],
    [0.22, 0.97, WOOD],
    [0.33, 0.985, OAK],
    [0.43, 1, WOOD],
    [0.51, 1.025, DARK],
    [0.54, 1.035, GOLD],
    [0.6, 1.035, NAVY],
    [0.91, 1.02, GOLD],
    [0.95, 1.02, DARK],
    [1, 1, OAK],
    [1.03, 1, GOLD],
  ]
  function shell([z, width, deck], [height, breadth], side) {
    const endTaper = z < -2 ? 0.86 : z > 1 ? -0.56 : 0
    return [side * width * breadth, height * deck, z + endTaper * (1 - breadth)]
  }
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      d = stations[i]
    for (const side of [-1, 1]) {
      for (let j = 1; j < strata.length; j++) {
        const low = strata[j - 1],
          high = strata[j]
        panel(shell(a, low, side), shell(d, low, side), shell(d, high, side), shell(a, high, side), low[2])
      }
      const rail = ([z, w, h], offset) => [side * w, h + offset, z]
      rod(rail(a, 0.04), rail(d, 0.04), 0.063, GOLD)
      rod(rail(a, 0.29), rail(d, 0.29), 0.054, DARK)
      rod(rail(a, 0.33), rail(d, 0.33), 0.045, LIGHT)
      rod(rail(d, 0), rail(d, 0.32), 0.052, WOOD)
      if (i > 3 && i < 10) {
        const x = side * d[1] * 1.025,
          y = d[2] * 0.758
        rod([x - 0.018 * side, y, d[0]], [x + 0.046 * side, y, d[0]], 0.145, GOLD)
        rod([x, y, d[0]], [x + 0.054 * side, y, d[0]], 0.104, INK)
      }
    }
    const plank = ([z, w, h], t) => [w * t, h, z]
    for (let k = -6; k < 6; k++) {
      const u = k / 6,
        v = (k + 1) / 6
      panel(plank(a, u), plank(d, u), plank(d, v), plank(a, v), k % 2 ? 0xe7a352 : 0xd68b43)
    }
  }
  for (const end of [stations[0], stations.at(-1)]) {
    for (let j = 1; j < strata.length; j++) {
      const low = strata[j - 1],
        high = strata[j]
      panel(shell(end, low, 1), shell(end, low, -1), shell(end, high, -1), shell(end, high, 1), low[2])
    }
  }

  // Framed cabin glass, raised transom, golden winged sun and paired lamps.
  box([0, 1.075, 2.8], [2.22, 0.75, 0.12], INK)
  for (const h of [0.72, 1.42, 1.82]) box([0, h, 2.8], [2.38, 0.098, 0.2], GOLD)
  box([0, 1.63, 2.8], [2.21, 0.29, 0.14], NAVY)
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.418
    box([x, 1.085, 2.868], [0.39, 0.53, 0.048], GOLD)
    box([x, 1.085, 2.9], [0.33, 0.46, 0.06], 0x1e8199)
    box([x, 1.159, 2.932], [0.32, 0.27, 0.01], 0x60d6c6)
    box([x, 1.085, 2.944], [0.034, 0.48, 0.016], DARK)
    box([x, 1.16, 2.944], [0.34, 0.038, 0.016], DARK)
  }
  rod([0, 1.575, 2.82], [0, 1.575, 3.02], 0.287, GOLD)
  rod([0, 1.575, 3.02], [0, 1.575, 3.05], 0.201, RED)
  bead([0, 1.575, 3.055], [0.127, 0.145, 0.055], LIGHT)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const y = 1.52 + k * 0.12
      rod([s * 0.15, y, 2.94], [s * (0.66 + 0.19 * k), y + 0.08, 2.94], 0.049, LIGHT)
    }
    const x = s * 1.065
    rod([x, 0.73, 2.86], [x, 1.98, 2.86], 0.072, WOOD)
    rod([x, 1.91, 2.86], [x, 2.23, 2.86], 0.106, 0xffdf66)
    for (const y of [1.93, 2.23]) rod([x, y - 0.035, 2.86], [x, y + 0.035, 2.86], 0.151, INK)
    bead([x, 2.3, 2.86], [0.119, 0.108, 0.119], GOLD)
    rod([s * 0.88, 1.51, 2.28], [s * 0.88, 1.83, 2.28], 0.21, OAK)
    for (const y of [1.55, 1.78]) rod([s * 0.88, y, 2.28], [s * 0.88, y + 0.045, 2.28], 0.221, INK)
  }
  // Raised helm and flared bowsprit.
  box([0, 1.74, 1.42], [0.16, 0.6, 0.18], WOOD)
  const rim = (a) => [0.287 * Math.cos(a), 2 + 0.287 * Math.sin(a), 1.47]
  for (let i = 0; i < 8; i++) {
    const p = rim((i * TAU) / 8)
    rod(p, rim(((i + 1) * TAU) / 8), 0.032, DARK)
    rod([0, 2, 1.47], [p[0] * 1.28, 2 + (p[1] - 2) * 1.28, 1.47], 0.021, GOLD)
  }
  bead([0, 2, 1.47], [0.087, 0.087, 0.076], GOLD)
  rod([0, 1.35, -2.61], [0, 2.34, -4.64], 0.088, WOOD)
  rod([0, 2.225, -4.42], [0, 2.35, -4.66], 0.11, GOLD)
  rod([0, 0.04, -3.27], [0, 1.96, -3.65], 0.153, GOLD)
  bead([0, 1.92, -3.6], [0.265, 0.27, 0.308], LIGHT)
  for (const s of [-1, 1]) {
    bead([s * 0.223, 1.99, -3.73], [0.048, 0.062, 0.066], INK)
    for (let k = 0; k < 3; k++) {
      const y = 1.17 + 0.185 * k
      panel(
        [s * 0.1, y, -3.6],
        [s * 0.105, y + 0.26, -3.63],
        [s * (0.88 + k * 0.13), y + 0.61, -2.94],
        [s * 0.63, y + 0.12, -3.17],
        k % 2 ? GOLD : LIGHT
      )
    }
    rod([s * 0.86, 1.47, -2.51], [0, 2.3, -4.57], 0.021, DARK)
  }
  // Mast, crow's nest, yard and rope shrouds.
  rod([0, 1, MAST_Z], [0, 6.15, MAST_Z], 0.117, WOOD)
  rod([0, 5.84, MAST_Z], [0, 6.7, MAST_Z], 0.063, DARK)
  for (const y of [1.1, 1.25, 2.36, 5.58, 6.48]) rod([0, y, MAST_Z], [0, y + 0.096, MAST_Z], 0.151, GOLD)
  rod([0, 5.75, MAST_Z], [0, 6.03, MAST_Z], 0.369, NAVY)
  for (const y of [5.74, 6.01]) rod([0, y, MAST_Z], [0, y + 0.067, MAST_Z], 0.409, GOLD)
  bead([0, 6.72, MAST_Z], [0.114, 0.114, 0.114], LIGHT)
  rod([-2.47, 5.61, -0.25], [2.47, 5.61, -0.25], 0.084, DARK)
  rod([0, 5.61, MAST_Z], [0, 5.61, -0.23], 0.096, WOOD)
  rod([0, 6.1, MAST_Z], [0, 2.33, -4.64], 0.023, DARK)
  for (const s of [-1, 1]) {
    rod([s * 2.29, 5.61, -0.25], [s * 2.5, 5.61, -0.25], 0.099, GOLD)
    rod([0, 6.01, MAST_Z], [s * 2.35, 5.61, -0.25], 0.024, DARK)
    rod([s * 2.4, 5.61, -0.25], [s * 1.24, 1.45, 1.48], 0.022, DARK)
    rod([s * 2.47, 2.19, -0.19], [s * 1.19, 1.54, 1.96], 0.031, DARK)
    rod([s * 2.47, 2.19, -0.19], [s * 1.04, 1.36, -2.18], 0.023, DARK)
    const ladder = (f, t) => [
      s * (1.21 - 0.9 * t + f * 0.09 * (1 - t)),
      1.23 + t * 4.55,
      MAST_Z + f * 0.55 * (1 - t),
    ]
    for (const f of [-1, 1]) rod(ladder(f, 0), ladder(f, 1), 0.025, DARK)
    for (let i = 1; i < 13; i++) rod(ladder(-1, i / 15), ladder(1, i / 15), 0.018, DARK)
  }
  return b.finish()
}

function cloth(map) {
  return new THREE.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
  })
}

let parts
function buildParts() {
  const foresail = new THREE.BufferGeometry()
  foresail.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 5.46, -1.96, 0.49, 3.39, -2.55, 0, 2.34, -4.42, 0, 1.83, -1.58], 3)
  )
  foresail.setAttribute('uv', new THREE.Float32BufferAttribute([1, 1, 0.6, 0.55, 0, 0, 1, 0], 2))
  // Use consistent winding on the triangular panels for smooth sail lighting.
  foresail.setIndex([0, 1, 2, 1, 3, 2, 1, 0, 3])
  foresail.computeVertexNormals()
  const striped = canvasMap(256, 256, (c) => {
    c.fillStyle = '#fff2ca'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#df2c22'
    c.fillRect(0, 126, 256, 56)
    c.fillRect(0, 219, 256, 37)
  })
  const pennant = canvasMap(512, 96, (c) => {
    c.fillStyle = '#d31b26'
    c.fillRect(0, 0, 512, 96)
    c.fillStyle = '#ff5730'
    c.fillRect(0, 0, 512, 11)
    c.fillStyle = '#fda528'
    c.fillRect(30, 0, 16, 96)
    c.fillStyle = '#8f1b30'
    c.fillRect(0, 83, 512, 13)
  })
  return {
    hull: buildHull(),
    jib: new THREE.Mesh(foresail, cloth(striped)),
    mainMaterial: cloth(canvasMap(1024, 768, sailArt)),
    flagMaterial: cloth(pennant),
  }
}

export function createShip() {
  parts ??= buildParts()
  const root = new THREE.Group()
  root.name = "Horizon's Call"
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.5, 24, 14), parts.mainMaterial)
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.5, 20, 4), parts.flagMaterial)
  sail.name = 'Laughing Corsair'
  flag.name = 'Swallowtail'
  sail.castShadow = true
  root.add(parts.hull.clone(), parts.jib.clone(), sail, flag)
  const sp = sail.geometry.attributes.position,
    fp = flag.geometry.attributes.position
  for (const p of [sp, fp]) p.setUsage(THREE.DynamicDrawUsage)
  function update(time, speed = 0) {
    for (let i = 0; i < sp.count; i++) {
      const x = (i % 25) / 12 - 1,
        t = Math.floor(i / 25) / 14
      const arc = Math.sin(t * Math.PI)
      const pressure = 0.68 + 0.073 * Math.sin(time * 2.3 + x * 3) + speed * 0.072
      sp.setXYZ(
        i,
        x * (2.24 + 0.23 * t - 0.16 * arc),
        5.62 - 3.43 * t + (1 - x * x) * t * 0.198,
        -0.25 + 0.06 * t - arc * (pressure - 0.24 * x * x) + t * 0.036 * Math.sin(x * 13 + time * 3)
      )
    }
    for (let i = 0; i < fp.count; i++) {
      const u = (i % 21) / 20,
        v = Math.floor(i / 21) / 4
      const a = u * 7 - time * (4.25 + 2 * speed)
      const f = u * (1 - 0.25 * (1 - Math.abs(v * 2 - 1)) * u ** 7)
      fp.setXYZ(
        i,
        -2.27 * f,
        6.61 - 0.46 * v + f * (0.13 + 0.15 * Math.sin(a)),
        MAST_Z + f * (1.04 + 0.23 * Math.cos(a + v))
      )
    }
    for (const mesh of [sail, flag]) {
      mesh.geometry.attributes.position.needsUpdate = true
      mesh.geometry.computeVertexNormals()
    }
  }
  update(0)
  sail.geometry.computeBoundingSphere()
  flag.geometry.computeBoundingSphere()
  flag.geometry.boundingSphere.radius += 0.4
  return { root, update }
}
