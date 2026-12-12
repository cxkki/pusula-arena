// Run the shipped HTML offline with keyboard events and a deterministic frame clock.
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--num-raster-threads=2'],
})
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    let time = 0,
      queue = []
    performance.now = () => time
    window.requestAnimationFrame = (f) => queue.push(f)
    window.tick = () => {
      time += 100
      const callbacks = queue
      queue = []
      for (const f of callbacks) f(time)
    }
  })
  await p.goto(pathToFileURL(resolve('Pusula-Arena.html')).href)
  await p.evaluate(async () => {
    await document.fonts.ready
    tick()
    tick()
  })
  await p.keyboard.press('v')
  await p.evaluate(() => {
    document.querySelector('[data-id="mira"]').click()
    document.querySelector('#pickLevel').value = '0.68'
    document.querySelector('#applyCrew').click()
    tick()
  })
  assert.equal(await p.locator('#a .name span').textContent(), 'MIRA')
  await p.keyboard.press('t')
  await p.keyboard.down('q')
  const seen = new Set(),
    phases = new Set()
  let finished = false
  for (let i = 0; i < 850; i++) {
    const state = await p.evaluate(() => {
      const sample = (q) => document.querySelector(q)
      const wave = Number(sample('#round').textContent.split(' ')[1].split('/')[0])
      if (
        sample('.gears').dataset.current === '1' &&
        !sample('.gears').classList.contains('cooling') &&
        sample('#banner').hidden
      ) {
        for (const ev of ['keydown', 'keyup'])
          window.dispatchEvent(new KeyboardEvent(ev, { code: 'Digit4', bubbles: true }))
      }
      tick()
      return {
        wave,
        count: document.querySelectorAll('.mark:not([hidden])').length,
        badge: sample('#b em').textContent,
        playing: sample('#banner').hidden,
        end: sample('#overlay').dataset.scene === 'end',
        round: sample('#round').textContent,
      }
    })
    if (errors.length) throw Error(errors.join('\n'))
    if (state.end) {
      finished = true
      break
    }
    if (state.wave === 6) phases.add(state.badge)
    if (!seen.has(state.wave) && state.playing && state.round === 'WAVE ' + state.wave + '/6') {
      assert.equal(state.count, [0, 0, 2, 2, 2, 3, 0][state.wave])
      assert.equal(await p.locator('#hits span').count(), 0)
      if (state.count) assert.equal(await p.locator('.mark.locked:not([hidden])').count(), 1)
      seen.add(state.wave)
      console.log(state.round, state.badge)
      await p.screenshot({ path: 'qa/wave' + state.wave + '.png' })
    }
  }
  assert.equal(finished, true)
  assert.equal(seen.size, 6)
  assert.equal(phases.size, 3)
  assert.equal(await p.locator('#heading').innerText(), 'Harbor saved!')
  assert.equal(await p.locator('.code').innerText(), '11 / 11')
  const [total, best] = await p.locator('.summary b').allTextContents()
  assert.equal(total, best)
  assert.ok(Number(total.replaceAll(',', '')) > 10000)
  assert.equal(await p.locator('#points0 b').textContent(), total)
  await p.screenshot({ path: 'qa/record.png' })
  await p.keyboard.up('q')
  await p.evaluate(() => {
    document.querySelector('#rematch').click()
    tick()
  })
  assert.equal(await p.locator('#round').innerText(), 'WAVE 1/6')
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    document.querySelector('#leaveRaid').click()
    tick()
  })
  assert.equal(await p.locator('#round').innerText(), 'ROUND 1')
  assert.deepEqual(errors, [])
  console.log('Six waves, three boss phases, victory and return to training passed')
} finally {
  await browser.close()
}
