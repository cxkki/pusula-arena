// Verify captain-specific actions with the production HTML and a controlled clock.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  await p.addInitScript(() => {
    let time = 0,
      queue = []
    performance.now = () => time
    window.requestAnimationFrame = (f) => queue.push(f)
    window.tick = (n) => {
      time += n
      const callbacks = queue
      queue = []
      for (const f of callbacks) f(time)
    }
  })
  await p.goto(pathToFileURL(resolve('Pusula-Arena.html')).href)
  await p.evaluate(async () => {
    await document.fonts.ready
    tick(100)
    tick(100)
  })
  for (const [id, enemy, expected] of [
    ['volta', 'runa', 'Arc Beam|Overdrive|Force Field'],
    ['piko', 'volta', 'Star Seed|Seed Rain|Wild Vines'],
    ['runa', 'piko', 'Crescent|Triple Arc|Whirlwind'],
    ['atlas', 'kor', 'Stretch Punch|Rapid Flurry|Shockwave'],
  ]) {
    await p.keyboard.press('c')
    const names = await p.evaluate(
      ([id, enemy]) => {
        const pick = (key) => document.querySelector('[data-id="' + key + '"]').click()
        pick(id)
        const names = [...document.querySelectorAll('.movesRow span')].map((e) => e.textContent)
        document.querySelector('[data-side="1"]').click()
        pick(enemy)
        document.querySelector('#applyCrew').click()
        tick(100)
        tick(100)
        return names.join('|')
      },
      [id, enemy]
    )
    assert.equal(names, expected)
    const icons = await p.evaluate(async () => {
      const icons = [...document.querySelectorAll('#abilities button')].slice(0, 3)
      await Promise.all(icons.map((b) => b.querySelector('img').decode()))
      return icons.map((b) => b.querySelector('span').textContent).join('|')
    })
    assert.equal(icons, expected)
    await p.keyboard.press(id === 'runa' ? 'r' : 'q')
    await p.evaluate(() => {
      tick(100)
      tick(100)
      tick(100)
      tick(42)
    })
    await p.screenshot({ path: id === 'volta' ? 'specials.png' : 'qa/' + id + '-test.png' })
    if (id === 'volta') assert.equal(await p.locator('#b .meter small').textContent(), '87 / 100')
    if (id === 'piko') {
      assert.equal(await p.locator('#b .meter small').textContent(), '108 / 108')
      await p.evaluate(() => {
        tick(100)
        tick(100)
        tick(100)
      })
      assert.equal(await p.locator('#b .meter small').textContent(), '96 / 108')
    }
  }
  assert.deepEqual(errors, [])
  console.log('Captain icons, action labels, Volta beam, Piko flight time and return to Atlas passed')
} finally {
  await browser.close()
}
