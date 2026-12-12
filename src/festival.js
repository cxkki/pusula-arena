import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import dragonFile from '../assets/models/dragon.glb'
import dockFile from '../assets/models/dock.glb'
import { createHorizon } from './horizon.js'

const { sin, cos, PI } = Math
const daylight = new T.Vector3(1, 0, 0),
  dusk = new T.Vector3(0, 1, 0),
  night = new T.Vector3(0, 0, 1)
const moods = [daylight, dusk, night]
const color = (r, g, b) => [r, g, b].map((n) => new T.Color(n))
const mixes = {
  haze: color(0x9fe5ff, 0xffb587, 0x596dc6),
  key: color(0xffefc9, 0xffbb79, 0x72bcff),
  sky: color(0xe4f6ff, 0xffebee, 0x94a4f5),
  ground: color(0xffcdc2, 0xb684ad, 0x8e66bb),
  fill: color(0xfff9f0, 0xffdcae, 0xffc399),
  edge: color(0xfffdcc, 0xffbf55, 0x6eeaff),
}
function tint(dst, colors, w) {
  const [a, b, c] = colors
  dst.setRGB(
    a.r * w.x + b.r * w.y + c.r * w.z,
    a.g * w.x + b.g * w.y + c.g * w.z,
    a.b * w.x + b.b * w.y + c.b * w.z
  )
}
function haloMap() {
  const size = 96,
    buffer = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const d = Math.hypot(((i % size) + 0.5) / 48 - 1, (Math.floor(i / size) + 0.5) / 48 - 1)
    const a = Math.max(0, Math.exp(-5.4 * d * d) - 0.005)
    buffer.set([255, 255, 255, Math.round(a * 255)], i * 4)
  }
  const map = new T.DataTexture(buffer, size, size, T.RGBAFormat)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
function sprite(scene, map, x, y, z, width, height, opacity, color) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      blending: T.AdditiveBlending,
      opacity,
      transparent: true,
      depthWrite: false,
      fog: false,
    })
  )
  s.position.set(x, y, z)
  s.scale.set(width, height, 1)
  s.renderOrder = 2
  scene.add(s)
  return s
}

// Low-frequency curl on each vertex from the exported Blender spine parameter.
// The same coordinate was baked into all of the overlapping scales and fins.
function animateDragon(m, uniforms) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.clockTime = uniforms.clockTime
    shader.uniforms.charge = uniforms.charge
    shader.vertexShader =
      'uniform float clockTime;uniform float charge;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float u=uv.x;
      float wave=sin(u*9.-clockTime*1.72);
      float slow=sin(u*14.-clockTime*2.35);
      float weight=smoothstep(.04,.62,u);
      transformed.y+=weight*(.57*wave+.2*u*slow);
      transformed.x+=weight*.21*sin(u*8.6-clockTime*1.72);
      transformed.z+=weight*.49*cos(u*9.-clockTime*1.72);
      `
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.9);
      outgoingLight+=rim*vec3(.41,.19,.04);
      #include <opaque_fragment>
    `
    )
  }
  m.customProgramCacheKey = () => 'sea-dragon-spine'
}
export function attachRim(model, uniforms) {
  model.traverse((o) => {
    if (!o.material?.isMeshToonMaterial) return
    o.material.onBeforeCompile = (shader) => {
      shader.uniforms.rimLight = uniforms.rimLight
      shader.uniforms.charge = uniforms.charge
      shader.fragmentShader =
        'uniform vec3 rimLight;uniform float charge;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
         float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
         vec3 edge=mix(rimLight,vec3(.25,.68,1.),charge*.7);
         outgoingLight+=smoothstep(.60,.82,rim)*edge*(.47+max(normal.y,0.)*.6);
         outgoingLight+=.073*vColor.rgb;
         #include <opaque_fragment>
        `
        )
    }
    o.material.customProgramCacheKey = () => 'sun-rim'
  })
}

function mist(scene, uniforms) {
  const count = 152,
    geo = new T.BufferGeometry(),
    data = [],
    coords = []
  for (let i = 0; i < count; i++) {
    const r = (j) => T.MathUtils.euclideanModulo(sin(i * 42.83 + j * 47.15) * 341.43, 1)
    data.push(r(0), r(1), r(2), r(3))
    coords.push(0, 0, 0)
  }
  geo.setAttribute('seed', new T.Float32BufferAttribute(data, 4))
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  const mat = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
    attribute vec4 seed;
    uniform vec3 lighting;uniform float clockTime;uniform float resolution;
    varying float alpha;varying vec3 color;
    void main(){
      float t=clockTime;
      vec3 p=vec3(seed.x*30.-15.,mod(seed.y*7.+t*(.13+.28*seed.w),7.),-15.+seed.z*18.);
      p.x+=sin(t*.72+seed.w*64.)+sin(t*.51+seed.x*29.);
      p.z+=.51*cos(t*.57+seed.y*42.);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(resolution*(.024+seed.w*.105)/max(1.,-mv.z),2.,18.);
      float intensity=.48+.42*sin(seed.y*98.+t*2.05)+.1*cos(seed.x*120.+t*7.);
      alpha=intensity*min(1.,.18*lighting.x+.78*lighting.y+lighting.z);
      color=mix(vec3(1.,.51,.068),vec3(.05,.81,1.),step(.78,seed.w)*lighting.z);
    }`,
    fragmentShader: `
    varying float alpha;varying vec3 color;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float d=length(p);
      float shine=pow(max(0.,1.-d),2.);
      float crosslight=(1.-smoothstep(.02,.17,min(abs(p.x),abs(p.y))))*(1.-smoothstep(0.,1.,d));
      gl_FragColor=vec4(color,alpha*(shine+.58*crosslight));
    }`,
  })
  const obj = new T.Points(geo, mat)
  obj.frustumCulled = false
  obj.renderOrder = 1
  scene.add(obj)
  return obj
}
function reflections(scene, uniforms) {
  // Warm pools, clipped to the wood around each of the two brass lantern fixtures.
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float clockTime;uniform vec3 lighting;varying vec2 v;
    void main(){
      float d=length(v-.5);
      float glow=exp(-19.*d*d)*(.92+.08*sin(clockTime*3.1));
      gl_FragColor=vec4(1.,.349,.054,glow*(.17+.46*lighting.z+.17*lighting.y));
    }`,
  })
  for (const s of [-1, 1]) {
    const plane = new T.Mesh(new T.PlaneGeometry(3.1, 3.8), mat)
    plane.rotation.x = -PI / 2
    plane.position.set(5.69 * s, 0.029, -5.27)
    scene.add(plane)
  }
}

export function createFestival(scene, key, ambient) {
  const lighting = dusk.clone()
  const uniforms = {
    lighting: { value: lighting },
    clockTime: { value: 0 },
    rimLight: { value: new T.Color() },
    charge: { value: 0 },
    resolution: { value: innerHeight },
  }
  const drawSky = createHorizon(scene, uniforms)
  const fill = new T.DirectionalLight(0xffedcd, 0.8)
  fill.position.set(3.8, 5.6, 6)
  scene.add(fill)
  const sparks = mist(scene, uniforms)
  reflections(scene, uniforms)
  scene.fog = new T.FogExp2(0xffa87d, 0.013)
  const map = haloMap()
  const glows = []
  for (const s of [-1, 1]) {
    glows.push(sprite(scene, map, s * 5.96, 1.49, -5.12, 2.4, 2.54, 0.56, 0xff5d18))
    glows.push(sprite(scene, map, s * 5.96, 1.49, -5.1, 1.05, 1.28, 0.61, 0xffb54a))
  }
  const beacon = sprite(scene, map, -14.48, 7.58, -43.87, 1.91, 1.91, 0.63, 0xffc85a)
  const loader = new GLTFLoader()
  let serpent
  const reactive = []
  const ready = Promise.all([
    loader.parseAsync(dockFile.buffer, '').then(({ scene: root }) => {
      root.traverse((m) => {
        if (!m.isMesh) return
        m.receiveShadow = true
        m.castShadow = m.name.startsWith('Lantern_')
        if (m.material.name === 'DialAqua' || m.material.name === 'DialAmber') reactive.push(m.material)
        if (m.material.name === 'LanternGlass') m.material.emissiveIntensity = 1.55
      })
      scene.add(root)
    }),
    loader.parseAsync(dragonFile.buffer, '').then(({ scene: root }) => {
      serpent = root
      root.traverse((m) => {
        if (!m.isMesh) return
        m.frustumCulled = false
        m.material.fog = false
        animateDragon(m.material, uniforms)
      })
      root.position.set(1, 4.25, -44)
      root.scale.setScalar(1.02)
      scene.add(root)
    }),
  ]).catch((e) => {
    console.error('Festival models', e)
    document.querySelector('#error').textContent =
      document.querySelector('#error').dataset.models || 'Could not load the harbor models.'
    document.querySelector('#error').hidden = false
  })
  let mood = 1,
    clock = 0
  function update(t, dt, camera, fighters, reduce) {
    clock += dt * (reduce ? 0.2 : 1)
    uniforms.clockTime.value = clock
    uniforms.resolution.value = innerHeight
    const boost = fighters.some((p) => p.gear === 4 && p.hp > 0)
    const pulse = Math.max(...fighters.map((p) => (p.gear > 1 ? p.gearPulse : 0)))
    uniforms.charge.value += ((boost ? 1 : 0) - uniforms.charge.value) * (1 - Math.exp(-dt * 3.8))
    lighting.lerp(moods[mood], 1 - Math.exp(-dt * 4.6))
    const { x: day, y: sunset, z: moon } = lighting
    tint(scene.fog.color, mixes.haze, lighting)
    scene.fog.density = 0.0119 + 0.002 * day + 0.002 * moon
    tint(key.color, mixes.key, lighting)
    key.intensity = 2.16 + 0.63 * sunset + 0.46 * moon
    key.position.set(-6.2 + day * 2, 11.8 - day * 1.4, -9.6 + day * 14)
    tint(ambient.color, mixes.sky, lighting)
    tint(ambient.groundColor, mixes.ground, lighting)
    tint(fill.color, mixes.fill, lighting)
    tint(uniforms.rimLight.value, mixes.edge, lighting)
    ambient.intensity = 1.66 + 0.03 * day - 0.26 * moon
    fill.intensity = 0.27 * day + 0.77 * sunset + 0.81 * moon
    glows.forEach(
      (s, i) =>
        (s.material.opacity =
          (0.28 + sunset * 0.39 + moon * 0.56) * (0.91 + 0.068 * sin(t * 4.57 + i) + 0.021 * cos(t * 11.83)))
    )
    beacon.material.opacity = (0.41 + 0.38 * sin(t * 2.5)) * (1 - day * 0.81)
    for (const m of reactive) m.emissiveIntensity = 0.9 + 0.26 * sin(clock * 1.91) + pulse * 1.9 + moon * 0.31
    sparks.visible = !reduce
    if (serpent) {
      serpent.position.set(
        1.38 + 1.23 * sin(clock * 0.195),
        4.25 + 0.34 * sin(clock * 0.81) + 0.16 * cos(clock * 1.77),
        -44 + 0.87 * cos(clock * 0.48)
      )
      serpent.rotation.set(0.044 * sin(clock * 0.7), 0.074 * sin(clock * 0.39), 0.057 * cos(clock * 1.12))
    }
    drawSky(camera)
  }
  return {
    update,
    uniforms,
    ready,
    select(i) {
      mood = i
    },
  }
}
