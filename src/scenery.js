import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createIsland, createPalm } from './islands.js'
import { createShip } from './ship.js'

const { PI, sin, cos } = Math,
  TAU = 2 * PI
function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
function canvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}
const SEA = -1.24
function wood() {
  const rnd = random(14)
  return canvas(2048, 2048, (c, w, h) => {
    c.fillStyle = '#6b3627'
    c.fillRect(0, 0, w, h)
    const row = 58,
      colors = ['#d58c4f', '#cc7c42', '#e6a362', '#da8d4a', '#d88744', '#e9a160', '#edaa67', '#da8f4e']
    for (let y = -12; y < h; y += row) {
      for (let x = -rnd() * 550; x < w;) {
        const len = Math.floor(366 + rnd() * 279)
        c.fillStyle = colors[Math.floor(rnd() * colors.length)]
        c.beginPath()
        c.roundRect(x + 1.6, y, len - 3, row - 2.6, 4)
        c.fill()
        c.fillStyle = 'rgba(255,225,164,.57)'
        c.fillRect(x + 4, y, len - 9, 2.5)
        c.fillStyle = 'rgba(112,47,24,.29)'
        c.fillRect(x + 6, y + row - 6, len - 12, 3.8)
        for (let i = 0; i < 34; i++) {
          const u = x + rnd() * (len - 50),
            v = y + 5 + rnd() * (row - 12),
            l = Math.min(len + x - u - 6, rnd() * 230 + 15)
          c.fillStyle = rnd() > 0.5 ? '#7d32121f' : '#ffe6b734'
          c.beginPath()
          c.moveTo(u, v)
          c.bezierCurveTo(u + l * 0.35, v + 4, u + l * 0.78, v - 3, u + l, v)
          c.lineTo(u + l * 0.5, v + rnd() * 4.6)
          c.fill()
        }
        for (const u of [x + 12, x + len - 12])
          for (const v of [y + 10, y + row - 14]) {
            c.fillStyle = '#f6c68f'
            c.beginPath()
            c.arc(u, v + 1.5, 3.5, 0, TAU)
            c.fill()
            c.fillStyle = '#723f2e'
            c.beginPath()
            c.arc(u, v, 3, 0, TAU)
            c.fill()
          }
        x += len
      }
    }
  })
}
function deck(scene) {
  const map = wood()
  const floor = new T.Mesh(
    new T.CircleGeometry(9.55, 96),
    new T.MeshStandardMaterial({ map, roughness: 0.76, color: 0xe0d4dd })
  )
  floor.rotation.x = -PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  const rnd = random(14),
    geos = []
  const V = (x, y, z) => new T.Vector3(x, y, z)
  function add(g, color, x, y, z, rot) {
    if (rot) g.applyQuaternion(rot)
    g.translate(x, y, z)
    const v = new T.Color(color),
      n = g.attributes.position.count,
      cs = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) v.toArray(cs, i * 3)
    g.setAttribute('color', new T.BufferAttribute(cs, 3))
    g.deleteAttribute('uv')
    geos.push(g.index ? g.toNonIndexed() : g)
  }
  function bar(a, b, r, color, r2 = r, n = 8) {
    const dir = b.clone().sub(a),
      center = a.clone().add(b).multiplyScalar(0.5)
    add(
      new T.CylinderGeometry(r2, r, dir.length(), n),
      color,
      center.x,
      center.y,
      center.z,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize())
    )
  }
  function post(x, z, h = 1) {
    bar(V(x, -1.7, z), V(x, h, z), 0.18, 0x895034, 0.185, 10)
    bar(V(x, h, z), V(x, h + 0.018, z), 0.174, 0xe2a262)
    bar(V(x, h - 0.16, z), V(x, h - 0.06, z), 0.199, 0x404052)
    for (let j = 0; j < 4; j++)
      bar(V(x, h - 0.4 + j * 0.056, z), V(x, h - 0.35 + j * 0.056, z), 0.209, 0xeec482, 0.209, 12)
  }
  function line(a, b, bend, thick = 0.032) {
    const mid = a.clone().lerp(b, 0.5)
    mid.y -= bend
    let path = new T.QuadraticBezierCurve3(a, mid, b)
    add(new T.TubeGeometry(path, 15, thick, 6, false), 0xb1713e, 0, 0, 0)
    return path
  }
  let prev
  for (let i = -6; i <= 6; i++) {
    const a = (PI * i) / 11,
      x = 9.31 * sin(a),
      z = -9.31 * cos(a),
      p = V(x, 0.69, z)
    post(x, z, 0.92 + rnd() * 0.17)
    if (prev) line(prev, p, 0.49, 0.038)
    prev = p
  }
  for (const s of [-1, 1]) {
    const x = 8.15 * s,
      z = -4.38
    bar(V(x, -1.65, z), V(x, 5.25, z), 0.084, 0x91522d, 0.071)
    bar(V(x, 5.13, z), V(x, 5.32, z), 0.103, 0xffbd3d)
    const path = line(V(x, 5.02, z), V(s * 6.46, 3.68, -9.6), 1.25, 0.017)
    for (let j = 0; j < 9; j++) {
      const p = path.getPoint(0.07 + j * 0.105),
        q = path.getPoint(0.15 + j * 0.105),
        r = p.clone().lerp(q, 0.5)
      r.y -= 0.53 + 0.12 * rnd()
      r.x += 0.12
      const g = new T.BufferGeometry().setFromPoints([p, q, r])
      g.computeVertexNormals()
      add(g, [0xf34632, 0xffc532, 0x23a2b5, 0xfff1bf][j % 4], 0, 0, 0)
    }
    const palm = createPalm(6.15, s + 54)
    palm.position.set(s * 9.15, -1.56, -6.9)
    if (s === 1) palm.rotation.y = PI
    scene.add(palm)
    const rock = new T.Mesh(
      new T.DodecahedronGeometry(1.7, 0),
      new T.MeshStandardMaterial({ color: 0xb99772, flatShading: true })
    )
    rock.position.set(s * 9.4, -1.65, -6.9)
    rock.scale.set(1.2, 0.65, 1.15)
    scene.add(rock)
  }
  function barrel(x, z, scale) {
    const point = (h) => V(x, h * scale, z)
    for (let j = 0; j < 12; j++) {
      const ang = (j * TAU) / 12
      const profile = [V(0.39, 0, 0), V(0.46, 0.3, 0), V(0.46, 0.76, 0), V(0.39, 1.06, 0)].map(
        (p) => new T.Vector2(p.x * scale, p.y * scale)
      )
      add(
        new T.LatheGeometry(profile, 2, ang, 0.511),
        [0x92502d, 0xbc6c3a, 0x99512f, 0xcd783b][j % 4],
        x,
        0,
        z
      )
    }
    for (const a of [0.13, 0.84]) bar(point(a), point(a + 0.09), 0.455 * scale, 0x343546, 0.455 * scale, 14)
    bar(point(1.02), point(1.06), 0.395 * scale, 0xdf9556, 0.395 * scale, 14)
    bar(point(1.05), point(1.07), 0.323 * scale, 0xac5c34, 0.323 * scale, 14)
  }
  function box(x, z, u) {
    add(new T.BoxGeometry(u, u, u), 0xbe6e37, x, u / 2, z)
    for (const k of [-1, 1]) {
      add(new T.BoxGeometry(u * 1.03, u * 0.108, u * 1.03), 0xe59a50, x, u * (0.5 + 0.45 * k), z)
      add(new T.BoxGeometry(u * 0.1, u, u * 1.04), 0xf2ae66, x + k * 0.444 * u, u / 2, z)
    }
    add(
      new T.BoxGeometry(1.16 * u, u * 0.106, 0.064),
      0xe9a75c,
      x,
      u / 2,
      z + 0.522 * u,
      new T.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.7854)
    )
  }
  barrel(-6.83, -4.23, 0.95)
  barrel(-7.65, -3.32, 0.75)
  box(-7.76, -4.27, 0.89)
  box(7.46, -4.27, 1.06)
  box(7.46, -4.27, 0.72)
  barrel(6.53, -3.93, 0.93)
  const mesh = new T.Mesh(
    mergeGeometries(geos),
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9 })
  )
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  const hull = new T.Mesh(
    new T.CylinderGeometry(9.54, 9.33, 1.85, 96),
    new T.MeshStandardMaterial({ color: 0x7d4230 })
  )
  hull.position.y = -0.945
  scene.add(hull)
}
// Cabin glass and port windows are baked into the same meshes as the walls.
// Mark their vertices once, so the evening light needs no extra draws.
function windowLights(root, uniforms, paint) {
  const glass = paint.map((c) => new T.Color(c))
  const color = new T.Color()
  root.traverse((o) => {
    const colors = o.geometry?.getAttribute('color')
    if (!colors || !o.material?.isMeshLambertMaterial) return
    const window = new Float32Array(colors.count)
    let found = false
    for (let i = 0; i < colors.count; i++) {
      color.fromBufferAttribute(colors, i)
      if (
        glass.some(
          (c) => Math.abs(color.r - c.r) + Math.abs(color.g - c.g) + Math.abs(color.b - c.b) < 0.0001
        )
      ) {
        window[i] = 1
        found = true
      }
    }
    if (!found) return
    o.geometry.setAttribute('pane', new T.BufferAttribute(window, 1))
    o.material.onBeforeCompile = (shader) => {
      shader.uniforms.lighting = uniforms.lighting
      shader.vertexShader =
        'attribute float pane; varying float windowLight;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        windowLight=pane;
      `
        )
      shader.fragmentShader =
        'varying float windowLight; uniform vec3 lighting;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight=mix(outgoingLight,vec3(2.,.91,.145),windowLight*(lighting.z+.17*lighting.y));
        #include <opaque_fragment>
      `
        )
    }
    o.material.customProgramCacheKey = () => 'evening-windows'
  })
}
export function createScenery(scene, uniforms) {
  deck(scene)
  const updates = []
  for (const [kind, x, z, r, seed] of [
    ['port', -11.05, -43, 6.6, 931],
    ['arch', 41, -57, 8.5, 410],
    ['wild', -22, -18, 6.6, 123],
    ['wild', 23, -23, 6, 86],
    ['spires', -45, -58, 11, 176],
    ['spires', 29, -106, 4.2, 7],
    ['spires', -22, -103, 2.4, 654],
    ['spires', 70, -38, 12, 12],
    ['spires', -80, -25, 19, 18],
  ]) {
    const a = createIsland(kind, r, seed)
    a.root.position.set(x, SEA, z)
    if (kind === 'port') {
      a.root.scale.x *= 1.14
      windowLights(a.root, uniforms, [0x087d8b])
    }
    scene.add(a.root)
    updates.push(a.update)
  }
  const boat = createShip()
  windowLights(boat.root, uniforms, [0x60d6c6, 0x1e8199])
  boat.root.scale.setScalar(1.16)
  boat.root.position.set(7.51, SEA, -21.5)
  boat.root.rotation.y = -0.58
  scene.add(boat.root)
  const gulls = []
  for (let i = 0; i < 8; i++) {
    const bird = new T.Group()
    for (const s of [-1, 1]) {
      const g = new T.BufferGeometry().setFromPoints([
        new T.Vector3(0, 0, 0),
        new T.Vector3(s * 0.53, 0.22, -0.1),
        new T.Vector3(s * 0.94, 0.08, 0.17),
        new T.Vector3(s * 0.44, 0.13, 0.15),
      ])
      g.setIndex([0, 1, 3, 1, 2, 3])
      const wing = new T.Mesh(
        g,
        new T.MeshBasicMaterial({ side: T.DoubleSide, color: i % 2 ? 0x305067 : 0xfffdf5 })
      )
      bird.add(wing)
    }
    scene.add(bird)
    gulls.push(bird)
  }
  return (t, camera) => {
    for (const update of updates) update(t)
    boat.update(t, 0.1)
    boat.root.position.y = SEA + 0.115 * sin(t * 1.3)
    boat.root.rotation.z = 0.035 * sin(t * 1.43)
    boat.root.rotation.x = 0.025 * sin(t * 1.17)
    gulls.forEach((g, i) => {
      const a = i * 16 + t * 0.105
      g.position.set(sin(a) * 19, 4.8 + (i % 4) * 1.12 + 0.55 * sin(a * 3), -42 + 12 * cos(a * 1.36))
      g.rotation.y = 0.33 * sin(a)
      g.children[0].rotation.z = 0.28 * sin(t * 4 + i)
      g.children[1].rotation.z = -g.children[0].rotation.z
    })
  }
}
