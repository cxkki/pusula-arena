import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const url = 'https://cxkki.github.io/pusula-arena/'
const live = process.argv.includes('--live')
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = [],
    sockets = []
  p.setDefaultTimeout(18000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('websocket', (s) => sockets.push(s.url()))
  await p.route('https://abacus.jasoncameron.dev/**', (route) => {
    if (!new URL(route.request().url()).pathname.startsWith('/get/')) {
      errors.push('Automated checks must not change the public totals')
      return route.abort()
    }
    return live
      ? route.continue()
      : route.fulfill({ json: { value: 0 }, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  if (!live)
    await p.route(url, (route) =>
      route.fulfill({ path: 'docs/index.html', contentType: 'text/html; charset=utf-8' })
    )
  const response = await p.goto(url)
  assert.equal(response.status(), 200)
  assert.ok(
    (await response.body()).equals(readFileSync('docs/index.html')),
    'The published game should match the local bundle'
  )
  assert.equal(await p.locator('meta[property="og:image"]').getAttribute('content'), url + 'card.jpg')
  if (live) {
    const image = await p.request.get(url + 'card.jpg')
    assert.equal(image.status(), 200)
    assert.ok((await image.body()).equals(readFileSync('docs/card.jpg')))
  }
  await p.waitForFunction(() => document.querySelector('#arena').width > 300)
  assert.equal(await p.locator('#error').isVisible(), false)
  await p.keyboard.press('q')
  await p.waitForFunction(() => document.querySelector('#b small').textContent === '89 / 100')
  await p.locator('#raid').click()
  assert.equal(await p.locator('.crewCard').count(), 15)
  await p.locator('[data-id="volta"]').click()
  await p.locator('#applyCrew').click()
  await p.waitForSelector('#hud.raid')
  assert.equal(await p.locator('#a .name span').textContent(), 'VOLTA')
  await p.reload()
  await p.locator('#duel').click()
  assert.ok(await p.locator('#quick').isVisible())
  assert.ok(await p.locator('#custom').isVisible())
  await p.locator('#pair').click()
  await p.locator('#pairStart').click()
  await p.waitForFunction(() => document.querySelector('#time').innerText === '89')
  await p.keyboard.press('i')
  await p.waitForFunction(() => document.querySelector('#a small').textContent === '89 / 100')
  await p.keyboard.press('q')
  await p.waitForFunction(() => document.querySelector('#b small').textContent === '89 / 100')
  await p.keyboard.press('Escape')
  await p.locator('#restart').click()
  await p.goto('about:blank')
  await p.goto(url + '#duel')
  await p.locator('#pairPick').click()
  assert.equal(await p.locator('.crewCard').count(), 15)
  await p.goto('about:blank')
  await p.goto(url + '#online')
  assert.ok(await p.locator('#quick').isVisible())
  await p.goto(url + '#A910B4')
  await p.waitForFunction(() => document.querySelector('.joinRoom input')?.value === 'A910B4')
  if (live) {
    const stats = await p.goto(url + 'stats/')
    assert.equal(stats.status(), 200)
    assert.ok((await stats.body()).equals(readFileSync('docs/stats/index.html')))
    await p.waitForFunction(() => document.body.dataset.state === 'ready')
    console.log('Read-only stats:', await p.locator('#visitors, #players, #rate').allTextContents())
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(sockets, [])
  console.log(
    (live ? 'Public GitHub Pages' : 'Local Pages preview') +
      ' passed. Exact bundle, bot hit, raid, two-player damage, direct duel, 15 captains, zero sockets.'
  )
} finally {
  await browser.close()
}
