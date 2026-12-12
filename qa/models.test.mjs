import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import validator from 'gltf-validator'
import { createCaptain } from '../src/captain.js'
import { ROSTER } from '../src/roster.js'

for (const model of ['dock', 'dragon']) {
  test('Blender export · ' + model + ' is self-contained with complete vertex data', async () => {
    const bytes = readFileSync(new URL('../assets/models/' + model + '.glb', import.meta.url))
    const { info, issues } = await validator.validateBytes(bytes)
    assert.equal(issues.numErrors, 0)
    assert.equal(issues.numWarnings, 0)
    assert.ok(info.totalTriangleCount > 10000 && info.totalTriangleCount <= 40000)
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
    assert.equal(gltf.buffers.length, 1)
    assert.equal(gltf.buffers[0].uri, undefined)
    for (const mesh of gltf.meshes)
      for (const p of mesh.primitives) {
        assert.ok('POSITION' in p.attributes && 'NORMAL' in p.attributes)
        // The dragon's longitudinal coordinate drives body waves in the vertex shader.
        if (model === 'dragon') assert.ok('TEXCOORD_0' in p.attributes)
      }
  })
}
test('Blender cloud mask keeps its 4:1 aspect and alpha channel', () => {
  const data = readFileSync(new URL('../assets/clouds.png', import.meta.url))
  assert.equal(data.readUInt32BE(16), 3072)
  assert.equal(data.readUInt32BE(20), 768)
  assert.equal(data[25], 6)
})
test('Every captain has a portrait, a distinct mesh palette and a stable animated pose', () => {
  const signatures = new Set()
  for (const { id } of ROSTER) {
    const stem = { atlas: 'captain', kor: 'rival' }[id] || id
    const svg = readFileSync(new URL('../assets/' + stem + '.svg', import.meta.url), 'utf8')
    assert.match(svg, /<svg\b/)
    const model = createCaptain(0, id)
    let hash = 0
    model.root.traverse((node) => {
      const colors = node.geometry?.attributes.color
      if (colors) for (const value of colors.array) hash = (Math.imul(hash, 31) + Math.round(value * 255)) | 0
    })
    signatures.add(hash)
    for (const gear of [1, 2, 3, 4]) {
      model.update(1, { gear, gearPulse: 0.1, phase: 0.48, move: 'flurry', reach: 4.7 })
      model.root.updateMatrixWorld(true)
      model.root.traverse((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite), id))
    }
    model.dispose()
  }
  assert.equal(signatures.size, ROSTER.length)
})
