import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Both the app and the API run entirely from fixtures. No request in this
// suite can reach GitHub Pages or change the real counters.
const site = 'https://cxkki.github.io/pusula-arena/'
const release = readFileSync('docs/index.html', 'utf8')
assert.ok(release.includes('navigator.webdriver'))
const fixture = release.replace('navigator.webdriver', 'false')
const stats = readFileSync('docs/stats/index.html', 'utf8')
const totals = { visitors: 0, players: 0 }
const hits = [],
  errors = []
let failing = false
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
async function session(options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1152, height: 648 },
    serviceWorkers: 'block',
    ...options,
  })
  context.setDefaultTimeout(15000)
  context.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)))
  await context.route('**/*', (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const page = url.origin + url.pathname
    if (page === site || page === site + 'stats/' || page === 'https://example.org/pusula-arena/')
      return route.fulfill({
        body: page === site + 'stats/' ? stats : fixture,
        contentType: 'text/html; charset=utf-8',
      })
    if (url.origin === 'https://abacus.jasoncameron.dev') {
      const match = url.pathname.match(/^\/(get|hit)\/cxkki-pusula-arena\/(visitors|players)$/)
      if (!match || url.search || req.headers().referer || req.headers().cookie || req.method() !== 'GET') {
        errors.push('Unexpected request data')
        return route.abort()
      }
      const [, method, key] = match
      const headers = { 'Access-Control-Allow-Origin': '*' }
      if (failing) return route.fulfill({ status: 503, headers, body: 'Unavailable' })
      if (method === 'hit') {
        hits.push(key)
        totals[key]++
      }
      return route.fulfill({ headers, json: { value: totals[key] } })
    }
    errors.push('Unexpected origin or path ' + page)
    return route.abort()
  })
  return context
}
async function number(page, key, n) {
  await page.waitForFunction(
    ([key, n]) => document.querySelector('#publicStats [data-total="' + key + '"]').textContent === String(n),
    [key, n]
  )
}
async function strike(page) {
  await page.keyboard.press('q')
  await page.waitForFunction(() => document.querySelector('#b small').textContent === '89 / 100')
}
async function state(page, expected) {
  await page.waitForFunction((s) => document.body.dataset.state === s, expected)
}
try {
  const desktop = await session()
  const p = await desktop.newPage()
  const report = await desktop.newPage()
  await report.goto(site + 'stats/')
  await state(report, 'ready')
  assert.equal(await report.locator('#rate').textContent(), '—')
  assert.deepEqual(hits, [])
  const second = await desktop.newPage()
  await Promise.all([p.goto(site), second.goto(site)])
  await number(p, 'visitors', 1)
  await number(second, 'visitors', 1)
  await second.close()
  await number(p, 'players', 0)
  assert.ok(await p.locator('#publicStats').isVisible())
  await p.screenshot({ path: 'qa/metrics.png' })
  await p.selectOption('#lang', 'tr')
  await p.locator('#settings').click()
  assert.match(await p.locator('.pauseStats').innerText(), /Ziyaretçi/)
  await p.screenshot({ path: 'qa/pausemetrics.png' })
  await p.locator('#restart').click()
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' })))
  await p.waitForFunction(() => document.querySelector('#b small').textContent === '89 / 100')
  assert.deepEqual(hits, ['visitors'])
  await p.reload()
  await strike(p)
  await number(p, 'players', 1)
  await p.reload()
  await strike(p)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.pauseStats').getAttribute('href'), './stats/')
  await p.close()
  assert.deepEqual(hits, ['visitors', 'players'])
  const mobile = await session({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
  const m = await mobile.newPage()
  await m.goto(site)
  await number(m, 'visitors', 2)
  await report.locator('#refresh').click()
  await state(report, 'ready')
  assert.equal(await report.locator('#rate').textContent(), '50%')
  await report.screenshot({ path: 'qa/statshot.png', fullPage: true })
  await report.setViewportSize({ width: 375, height: 812 })
  await report.screenshot({ path: 'qa/statphone.png', fullPage: true })
  await m.locator('#abilities [data-move="punch"]').tap()
  await number(m, 'players', 2)
  await m.locator('#settings').tap()
  assert.ok(await m.locator('.pauseStats').isVisible())
  await mobile.close()
  failing = true
  await report.locator('#refresh').click()
  await state(report, 'error')
  assert.equal(await report.locator('#rate').textContent(), '50%')
  const offline = await session()
  const o = await offline.newPage()
  await o.goto(site)
  await strike(o)
  assert.equal(await o.locator('#publicStats [data-total="visitors"]').textContent(), '—')
  failing = false
  await o.goto(site + '?no-count')
  await number(o, 'players', 2)
  await strike(o)
  await o.goto('https://example.org/pusula-arena/')
  await strike(o)
  assert.ok(await o.locator('#publicStats').isHidden())
  await offline.close()
  await report.locator('#refresh').click()
  await state(report, 'ready')
  assert.equal(await report.locator('#rate').textContent(), '100%')
  assert.deepEqual(hits, ['visitors', 'players', 'visitors', 'players'])
  assert.deepEqual(errors, [])
  console.log(
    'Counters passed: concurrent tabs, menus, untrusted input, touch, reloads, opt-out, offline, forks and read-only reports.'
  )
} finally {
  await browser.close()
}
