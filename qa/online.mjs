import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

// Both modes use real WebRTC and public signalling. Automated quick matches
// must never compete with real players, so use a separate namespace in preview.
const live = process.argv.includes('--live')
const site = 'https://cxkki.github.io/pusula-arena/?no-count'
const release = readFileSync('docs/index.html', 'utf8')
const fixture = release.replace('pusula-v1-', 'pusula-test-' + randomUUID() + '-')
assert.ok(fixture !== release, 'Quick-match test needs an isolated queue')
const browsers = [],
  tabs = [],
  errors = []
async function open(mobile) {
  const b = await chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    headless: true,
    args: [
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
    ],
  })
  browsers.push(b)
  const p = await b.newPage(
    mobile
      ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1152, height: 648 } }
  )
  p.setDefaultTimeout(23500)
  tabs.push(p)
  p.on('pageerror', (err) => errors.push(err.message))
  await p.route('https://abacus.jasoncameron.dev/**', (r) => {
    if (!new URL(r.request().url()).pathname.startsWith('/get/')) errors.push('Unexpected stats write')
    return r.fulfill({ json: { value: 0 }, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  if (!live) await p.route(site, (r) => r.fulfill({ body: fixture, contentType: 'text/html; charset=utf-8' }))
  return p
}
async function load(p, hash) {
  const response = await p.goto(site + hash)
  if (live && response)
    assert.equal((await response.text()) === release, true, 'The deployed HTML must match')
  await p.waitForSelector('#quick')
}
const usingBoth = (fn) => Promise.all(tabs.map(fn))
const hp = (id, n) =>
  usingBoth((p) =>
    p.waitForFunction(
      ([id, n]) => document.querySelector('#' + id + ' small').textContent === n + ' / 100',
      [id, n]
    )
  )
async function fight(a, b) {
  await usingBoth((p) =>
    p.waitForFunction(
      () => document.querySelector('#overlay').hidden && document.querySelector('#time').innerText === '89'
    )
  )
  assert.equal(await a.locator('#a em').innerText(), 'YOU')
  assert.equal(await b.locator('#b em').innerText(), 'YOU')
  for (const p of tabs) assert.deepEqual(await p.locator('.name span').allTextContents(), ['LALE', 'KOR'])
  await a.keyboard.press('q')
  await hp('b', 89)
  await b.locator('#abilities [data-move="punch"]').tap()
  await hp('a', 89)
  await a.keyboard.press('4')
  await b.keyboard.press('2')
  await usingBoth((p) =>
    p.waitForFunction(
      () => [...document.querySelectorAll('.gears')].map((e) => e.dataset.current).join('/') === '4/2'
    )
  )
  for (const p of tabs) assert.deepEqual(await p.locator('.scoreBox b').allTextContents(), ['110', '110'])
  console.log('Both browsers agree on roles, captains, two-way hits, scoring and gear.')
}
try {
  const [a, b] = await Promise.all([open(false), open(true)])
  await load(a, '#online')
  await a.screenshot({ path: 'qa/online.png' })
  await a.locator('#onlinePick').click()
  await a.locator('[data-id="lale"]').click()
  await a.locator('#applyCrew').click()
  await a.locator('#custom').click()
  const code = await a.locator('#code').innerText()
  assert.match(code, /^[A-F0-9]{6}$/)
  assert.equal(await a.locator('#roomLink').evaluate((e) => e.value), site.split('?')[0] + '#' + code)
  console.log('Room created')
  await load(b, '#' + code)
  assert.equal(await b.locator('.joinRoom input').evaluate((e) => e.value), code)
  await b.locator('#onlinePick').tap()
  await b.locator('[data-id="kor"]').tap()
  await b.locator('#applyCrew').tap()
  assert.equal(await b.locator('.joinRoom input').evaluate((e) => e.value), code)
  await b.screenshot({ path: 'qa/online-mobile.png' })
  await b.locator('.joinRoom button').tap()
  await fight(a, b)
  await b.locator('#settings').tap()
  await b.locator('#restart').tap()
  await a.waitForSelector('#overlay[data-scene="left"]')
  await a.locator('#solo').click()
  await usingBoth((p) => p.waitForFunction(() => document.querySelector('#b em').textContent === 'BOT'))
  console.log('Leave and return to bot passed')
  if (!live) {
    await b.locator('#duel').tap()
    await b.locator('.joinRoom input').fill(code.toLowerCase())
    await b.locator('.joinRoom button').tap()
    await b.waitForSelector('#overlay[data-scene="left"]')
    assert.equal(await b.locator('#heading').innerText(), 'Room full or closed')
    await b.locator('#solo').tap()
    console.log('Expired code rejected')
    await usingBoth((p) => p.locator('#duel').click())
    await a.locator('#quick').click()
    await a.waitForSelector('#overlay[data-scene="waiting"]')
    await b.locator('#quick').tap()
    await fight(a, b)
    await b.close()
    await a.waitForSelector('#overlay[data-scene="left"]')
    console.log('Isolated quick match and tab close passed')
  }
  assert.deepEqual(errors, [])
  console.log(live ? 'Live private duel passed' : 'Pages preview passed')
} catch (err) {
  console.log('Client errors', errors)
  for (const p of tabs)
    if (!p.isClosed())
      console.log(
        await p.locator('#heading,#a em,#b em,#time,.meter small').allTextContents(),
        await p.locator('#overlay').getAttribute('data-scene')
      )
  throw err
} finally {
  await Promise.all(browsers.map((b) => b.close()))
}
