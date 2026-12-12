import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const args = process.argv.slice(2)
  const p = await browser.newPage({
    viewport: { width: Number(args[1]) || 1440, height: Number(args[2]) || 850 },
  })
  p.on('pageerror', (err) => console.error(err))
  p.on('console', (msg) => {
    if (msg.type() !== 'log' || msg.text().length < 400) console.log(msg.type(), msg.text().slice(0, 2000))
  })
  await p.goto(
    args[0]?.startsWith('http') ? args[0] : pathToFileURL(resolve(args[0] || 'Pusula-Arena.html')).href
  )
  await p.waitForTimeout(1100)
  if (['day', 'night'].includes(args[3])) {
    await p.keyboard.press('t')
    if (args[3] === 'day') await p.keyboard.press('t')
    await p.waitForTimeout(3000)
  }
  if (args[3] === 'menu') await p.locator('#duel').click()
  if (args[3] === 'pause') await p.keyboard.press('Escape')
  if (args[3] === 'crew' || args[3] === 'raid') await p.keyboard.press(args[3] === 'crew' ? 'c' : 'v')
  if (args[3] === 'fight') {
    await p.keyboard.down('q')
    await p.waitForTimeout(320)
  }
  await p.screenshot({ path: 'qa/' + (args[4] || 'shot') + '.png', timeout: 15000 })
  console.log(
    await p.evaluate(() => ({
      w: innerWidth,
      h: innerHeight,
      error: document.querySelector('#error:not([hidden])')?.innerText,
    }))
  )
} finally {
  await browser.close()
}
