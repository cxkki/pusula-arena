import * as T from 'three'
import { createScenery } from './scenery.js'
import { createCaptain } from './captain.js'
import { createPowerEffects } from './power-effects.js'
import { createFestival, attachRim } from './festival.js'
import { createImpact } from './impact.js'
import { BY_ID } from './roster.js'
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const { sin, cos, PI, max, min, abs } = Math
const TAU = 2 * PI
export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 0.38, 220)
  const key = new T.DirectionalLight(0xffedce, 2.25)
  key.position.set(-7, 12, 6)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  Object.assign(key.shadow.camera, { left: -12, right: 12, bottom: -12, top: 12, near: 0.1, far: 40 })
  key.shadow.normalBias = 0.023
  key.shadow.bias = -0.00017
  const ambient = new T.HemisphereLight(0xfffbff, 0xffd5bd, 1.76)
  scene.add(key, ambient)
  const festival = createFestival(scene, key, ambient)
  const impact = createImpact(scene)
  const drawScene = createScenery(scene, festival.uniforms)
  const powerEffects = createPowerEffects(scene)
  const actors = []
  function makeActor(i) {
    const shadow = new T.Mesh(
      new T.CircleGeometry(0.65, 32),
      new T.MeshBasicMaterial({ color: 0x5b251b, transparent: true, opacity: 0.26, depthWrite: false })
    )
    shadow.rotation.x = -PI / 2
    shadow.scale.y = 0.74
    scene.add(shadow)
    const glow = new T.Mesh(
      new T.RingGeometry(0.69, 0.755, 48),
      new T.MeshBasicMaterial({
        color: i ? 0xff6532 : 0x1afaf8,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    )
    glow.rotation.x = -PI / 2
    scene.add(glow)
    const tag = document.createElement('div')
    tag.className = 'mark'
    tag.hidden = true
    tag.innerHTML = '<span></span><i><b></b></i>'
    document.getElementById('tags').append(tag)
    return { tag, life: tag.querySelector('b'), shadow, glow, walk: 0, forward: 0, strafe: 0 }
  }
  // Keep only the meshes currently in play. Materials and toon ramps are shared.
  function syncActors(fighters) {
    while (actors.length < fighters.length) actors.push(makeActor(actors.length))
    actors.forEach((actor, i) => {
      const p = fighters[i]
      if (actor.id === p?.id) return
      if (actor.model) {
        actor.model.dispose()
      }
      actor.model = null
      actor.id = p?.id
      actor.shadow.visible = actor.glow.visible = false
      actor.tag.hidden = true
      if (!p) return
      const model = createCaptain(i ? 1 : 0, p.id)
      actor.model = model
      actor.walk = actor.forward = actor.strafe = 0
      actor.tag.firstChild.textContent = BY_ID[p.id].name
      attachRim(model.root, festival.uniforms)
      scene.add(model.root)
    })
  }
  let lastRound = 0,
    trauma = 0,
    elapsed = 0,
    reduce = false,
    follow = V(),
    radius = 10.05,
    elevation = 2.87
  let ratio = 1
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    ratio = min(devicePixelRatio, 1.65, Math.sqrt(2764800 / (innerWidth * innerHeight)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth, innerHeight, false)
  }
  window.addEventListener('resize', resize)
  resize()

  // All transient geometry is shared and bounded, even during a barrage.
  const sphere = new T.OctahedronGeometry(1),
    circle = new T.RingGeometry(0.93, 1, 55),
    particles = []
  const palette = [0xfff9cd, 0xffce33, 0xff6633, 0xffffff, 0x6eeaff, 0x0dcafc, 0x441423]
  for (let i = 0; i < 90; i++) {
    const mesh = new T.Mesh(
      sphere,
      new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false })
    )
    mesh.visible = false
    particles.push({ mesh, life: 0 })
    scene.add(mesh)
  }
  let ptr = 0
  function add(pos, velocity, len, width, duration, color, ring = false) {
    const e = particles[ptr++ % particles.length],
      m = e.mesh
    Object.assign(e, { velocity, len, width, duration, life: duration, ring })
    m.visible = true
    m.position.copy(pos)
    m.material.color.setHex(color)
    m.material.opacity = 1
    m.geometry = ring ? circle : sphere
    if (ring) m.rotation.set(-PI / 2, 0, 0)
    else m.quaternion.setFromUnitVectors(V(0, 1, 0), velocity.clone().normalize())
    return m
  }
  function effect(e, s) {
    impact.effect(e, s, reduce)
    const q = s.fighters[e.i]
    if (!q) return
    const pos = V(q.x, q.y + 1.25, q.z)
    if (e.type === 'hit') {
      const power = e.value > 20 ? 10 : e.value > 6 ? 8 : 6
      trauma = reduce ? 0 : min(0.86, trauma + power * 0.065)
      const v = pos.clone().project(camera),
        tag = document.createElement('span')
      tag.textContent = '−' + e.value
      tag.style.left = (v.x + 1) * 50 + Math.random() * 4 - 2 + '%'
      tag.style.top = (1 - v.y) * 50 - 6 + '%'
      if (e.value > 20) tag.style.color = '#ff7745'
      document.getElementById('hits').append(tag)
      setTimeout(() => tag.remove(), 770)
    }
    if (e.type === 'jump' || e.type === 'dash') {
      add(V(q.x, 0.045, q.z), V(), 1.15, 0, 0.31, 0xcfffff, true)
    }
    if (e.type === 'wave' && !reduce) trauma = max(trauma, 0.36)
  }
  function clear() {
    powerEffects.clear()
    impact.clear()
    lastRound = 0
    trauma = 0
    particles.forEach((p) => {
      p.life = 0
      p.mesh.visible = false
    })
    document.getElementById('hits').replaceChildren()
  }
  function draw(s, dt, slot, speaking) {
    elapsed += dt
    syncActors(s.fighters)
    const group = s.raid && s.fighters.length > 2
    const active = group && s.mode === 'play' ? s.fighters.filter((p) => p.hp > 0) : s.fighters
    const xs = active.map((p) => p.x),
      zs = active.map((p) => p.z)
    const dx = max(...xs) - min(...xs),
      depth = max(...zs) - min(...zs)
    const tallest = max(...active.map((p) => p.y))
    const center = V((max(...xs) + min(...xs)) * 0.5, 0, (max(...zs) + min(...zs)) * 0.5)
    const snap = s.round !== lastRound || s.mode === 'ready'
    const k = snap ? 1 : 1 - Math.exp(-9 * dt)
    lastRound = s.round
    const overlap =
      T.MathUtils.smoothstep(depth, 0.62, 2.4) * (1 - T.MathUtils.smoothstep(abs(dx), 0.15, 2.75))
    const portrait = camera.aspect < 0.93
    const targetRadius = max(
      group ? 10.75 : 10.05,
      ((dx + (group ? 1.42 : 0.7)) * 1.82) / camera.aspect + depth * 0.52,
      6.7 + depth * 1.14
    )
    const up =
      (group ? 3.68 : 2.63) + overlap * (reduce ? 3.8 : 5.7) + depth * (group ? 0.44 : 0.36) + tallest * 0.45
    radius += (targetRadius - radius) * (snap ? 1 : 1 - Math.exp(-(targetRadius > radius ? 16 : 6) * dt))
    elevation += (up - elevation) * (snap ? 1 : 1 - Math.exp(-(reduce ? 3 : 5.5) * dt))
    center.y = (portrait ? 1.65 : 1.51) + tallest * 0.24
    follow.lerp(center, k)
    const lift = max(0, radius - 10.05) * (portrait ? 0.26 : 0.19)
    camera.position.set(follow.x, elevation + lift, follow.z + radius)
    trauma = max(0, trauma - dt * 2.35)
    camera.position.x += trauma ** 2 * 0.21 * sin(elapsed * 113)
    camera.position.y += trauma ** 2 * 0.175 * sin(elapsed * 86)
    // Keep feet above the move buttons when the fighters separate in depth.
    const near = radius + follow.z - max(...zs) - 0.32
    const framing = Math.atan2(camera.position.y, near) - 0.193
    const targetY = min(follow.y, camera.position.y - radius * Math.tan(framing))
    camera.lookAt(follow.x, targetY, follow.z)
    camera.updateMatrixWorld()
    drawScene(elapsed, camera)
    festival.update(elapsed, dt, camera, s.fighters, reduce)
    s.fighters.forEach((p, i) => {
      const actor = actors[i],
        { model, shadow, glow, tag } = actor
      const q = s.fighters[p.target] || s.fighters[i ? 0 : 1]
      const root = model.root
      const dirX = q.x - p.x,
        dirZ = q.z - p.z
      const lock = p.move === 'punch' || p.move === 'flurry'
      const yaw = Math.atan2(lock ? -p.dx : -dirX, lock ? -p.dz : -dirZ)
      const vx = p.x - root.position.x,
        vz = p.z - root.position.z
      if (Math.hypot(vx, vz) > 0.0005) {
        const d = Math.hypot(vx, vz)
        actor.forward = (-vx * sin(yaw) - vz * cos(yaw)) / d
        actor.strafe = (vx * cos(yaw) - vz * sin(yaw)) / d
      }
      root.position.set(p.x, p.y, p.z)
      const diff = yaw - root.rotation.y
      root.rotation.y += Math.atan2(sin(diff), cos(diff)) * (snap || lock ? 1 : 1 - Math.exp(-23 * dt))
      actor.walk += (p.speed - actor.walk) * (snap ? 1 : 1 - Math.exp(-21 * dt))
      const dead = p.hp <= 0
      const target = s.raid && i > 0 && s.fighters[0].target === i
      const boss = !!p.bossPhase
      root.scale.setScalar(boss ? 1.14 : 1)
      actor.fallen = dead ? (actor.fallen || 0) + dt : 0
      root.visible = shadow.visible = !(group && dead && i > 0 && actor.fallen > 1)
      tag.hidden = !(group && i > 0 && !dead)
      if (!tag.hidden) {
        const loc = V(p.x, p.y + 2.63, p.z).project(camera)
        tag.style.left = (loc.x + 1) * 50 + '%'
        tag.style.top = (1 - loc.y) * 50 + '%'
        tag.classList.toggle('locked', target)
        actor.life.style.transform = 'scaleX(' + p.hp / p.maxHp + ')'
      }
      model.update(elapsed, {
        gear: p.gear,
        gearPulse: p.gearPulse,
        speaking: speaking?.(i) || 0,
        speed: dead ? 0 : actor.walk,
        air: p.y > 0.02,
        hurt: p.hurt / 0.18,
        move: dead ? '' : p.move,
        phase: p.phase,
        reach: p.reach,
        ko: dead,
        forward: actor.forward,
        strafe: actor.strafe,
      })
      shadow.position.set(p.x, 0.031, p.z)
      shadow.material.opacity = 0.27 - p.y * 0.086
      glow.position.set(p.x, 0.035, p.z)
      glow.visible = (slot === -1 || i === slot || target) && !dead
      glow.material.opacity = 0.65 + 0.22 * sin(elapsed * 4)
      if (p.move === 'dash' && dt > 0 && !s.stop) {
        for (let j = 0; j < 4; j++)
          add(
            V(
              p.x + (Math.random() - 0.5) * 0.8,
              p.y + 0.13 + Math.random() * 1.47,
              p.z + Math.random() * 0.3
            ),
            V(-p.dx * 4, 0.03, -p.dz * 4),
            0.87,
            0.022,
            0.17,
            palette[3 + (j % 3)]
          )
      } else if (p.speed > 0.83 && !p.y && dt > 0 && Math.random() < 0.3) {
        add(V(p.x, 0.12, p.z), V(-actor.forward, 0.55, 0.3), 0.119, 0.061, 0.32, 0xffe6bd)
      }
    })
    powerEffects.update(elapsed, dt, s.fighters, reduce)
    impact.update(elapsed, dt, s.fighters, reduce, camera, s.orbs)
    for (const e of particles) {
      if (e.life <= 0) continue
      const m = e.mesh
      e.life = max(0, e.life - dt)
      const remain = e.life / e.duration
      m.visible = remain > 0
      m.material.opacity = Math.min(1, 1.8 * remain)
      m.position.addScaledVector(e.velocity, dt * remain)
      if (e.ring) m.scale.setScalar(e.len * (1 - 0.86 * remain ** 2))
      else m.scale.set(e.width * remain, e.len * Math.sqrt(remain), e.width * remain)
    }
    renderer.render(scene, camera)
  }
  return {
    draw,
    clear,
    effect,
    renderer,
    setMood: festival.select,
    sceneReady: festival.ready,
    reduceMotion(v) {
      reduce = v
    },
  }
}
