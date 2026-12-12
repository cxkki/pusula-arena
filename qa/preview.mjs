// Step the production game with a deterministic frame clock to capture a punch.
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
  p.on('pageerror', console.error)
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
  await p.screenshot({ path: 'qa/idle.png' })
  for (const gear of [2, 3, 4]) {
    if (gear === 4) {
      await p.reload()
      await p.evaluate(async () => {
        await document.fonts.ready
        tick(100)
        tick(100)
      })
    }
    await p.keyboard.press(String(gear))
    await p.evaluate(() => {
      tick(90)
      tick(90)
      tick(90)
      tick(90)
      tick(90)
      tick(65)
    })
    await p.waitForTimeout(235)
    await p.screenshot({ path: 'qa/form' + gear + '.png' })
  }
  await p.keyboard.down('q')
  await p.evaluate(() => {
    tick(65)
    tick(71)
    tick(25)
  })
  await p.waitForTimeout(82)
  await p.screenshot({ path: 'preview.png' })
} finally {
  await browser.close()
}
