import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Monitor the game's digital master bus. No microphone or system capture.
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 840, height: 500 } })
  p.on('pageerror', (e) => errors.push(e.message))
  const transitions = ['totem0', 'omen0', 'strike0', 'strike1', 'strike2'].map(
    (name) => (readFileSync('assets/performances/' + name + '.wav').length - 44) / 2
  )
  await p.addInitScript((effects) => {
    const connect = AudioNode.prototype.connect,
      start = AudioBufferSourceNode.prototype.start
    window.lines = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.sampleRate === 24000 && !effects.includes(this.buffer.length))
        window.lines.push(this.buffer.length)
      return start.apply(this, args)
    }
    AudioNode.prototype.connect = function (node, ...args) {
      if (node instanceof AudioDestinationNode && this instanceof DynamicsCompressorNode) {
        const recorder = this.context.createMediaStreamDestination()
        connect.call(this, recorder)
        const capture = new MediaRecorder(recorder.stream)
        const chunks = []
        capture.ondataavailable = (event) => chunks.push(event.data)
        capture.start()
        window.finish = () =>
          new Promise((resolve) => {
            capture.onstop = async () => resolve([...new Uint8Array(await new Blob(chunks).arrayBuffer())])
            capture.stop()
          })
      }
      return connect.call(this, node, ...args)
    }
  }, transitions)
  await p.goto(pathToFileURL(resolve('Pusula-Arena.html')).href)
  await p.keyboard.down('q')
  await p.waitForTimeout(1040)
  await p.keyboard.up('q')
  assert.equal(await p.evaluate(() => lines.length), 1, 'No repeated shout while holding Q')
  for (const key of ['2', '3', '4']) {
    await p.keyboard.press(key)
    await p.waitForFunction((n) => document.querySelector('.gears').dataset.current === n, key)
    await p.waitForTimeout(935)
  }
  assert.equal(new Set(await p.evaluate(() => lines)).size, 4, 'Four different speech buffers')
  await p.keyboard.press('Escape')
  await p.locator('#voices').uncheck()
  await p.locator('#restart').click()
  await p.keyboard.press('4')
  await p.waitForTimeout(450)
  assert.equal(await p.evaluate(() => lines.length), 4, 'Voice toggle must block voice playback')
  const wav = await p.evaluate(() => window.finish())
  assert.ok(wav.length > 20000)
  writeFileSync('qa/sound-check.webm', Buffer.from(wav))
  assert.deepEqual(errors, [])
  console.log('Voice playback, gear calls, hold suppression and voice-only mute passed')
} finally {
  await browser.close()
}
