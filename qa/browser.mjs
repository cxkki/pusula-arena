import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const server = spawn(process.execPath, ['server.mjs'], {
  windowsHide: true,
  env: { ...process.env, PORT: '0', HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const browsers = []
const faults = []
async function open(url, opts = {}) {
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    headless: true,
    args: [
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
    ],
  })
  browsers.push(browser)
  const p = await browser.newPage({ viewport: { width: 980, height: 600 }, ...opts })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (err) => faults.push(err.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') faults.push(msg.text())
  })
  await p.goto(url)
  await p.waitForFunction(() => document.querySelector('#arena').width > 300)
  assert.equal(await p.locator('#error').isVisible(), false)
  return p
}
const hp = (p) => p.locator('.meter small').allTextContents()
const gear = (p, i, n) =>
  p.waitForFunction(([i, n]) => Number(document.querySelectorAll('.gears')[i]?.dataset.current) === n, [i, n])
const waitHp = (p, side, num) =>
  p.waitForFunction(
    ([s, n]) => document.querySelector('#' + s + ' small').textContent === n + ' / 100',
    [side, num]
  )
try {
  const [line] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(6000) })
  const url = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
  const file = pathToFileURL(resolve('Pusula-Arena.html')).href
  const p = await open(file)
  assert.equal(await p.locator('#b em').textContent(), 'BOT')
  for (const name of ['night', 'day', 'sunset']) {
    await p.keyboard.press('t')
    assert.equal(await p.locator('#weather use').getAttribute('href'), '#' + name)
  }
  await p.keyboard.press('q')
  await waitHp(p, 'b', 89)
  await p.keyboard.press('Escape')
  await p.locator('#level').selectOption('1.4')
  await p.locator('#reduce').check()
  await p.locator('#restart').click()
  assert.deepEqual(await hp(p), ['100 / 100', '100 / 100'])
  await p.locator('#sound').click()
  assert.equal(await p.locator('#sound').getAttribute('aria-label'), 'Unmute')
  await p.locator('#duel').click()
  assert.equal(await p.locator('#host').isVisible(), true)
  await p.locator('#pair').click()
  await p.locator('#pairStart').click()
  await p.waitForFunction(() => document.querySelector('#time').innerText === '89')
  await p.screenshot({ path: 'qa/shared.png' })
  await p.keyboard.press('i')
  await waitHp(p, 'a', 89)
  await p.keyboard.press('q')
  await waitHp(p, 'b', 89)
  await p.keyboard.press('3')
  await p.keyboard.press('0')
  await Promise.all([gear(p, 0, 3), gear(p, 1, 4)])
  assert.ok(
    await p.evaluate(() => {
      const gearBar = document.querySelector('.rail:last-child .gears').getBoundingClientRect()
      const buttons = document.querySelector('#buttons').getBoundingClientRect()
      return buttons.top >= gearBar.bottom
    }),
    'Sound and menu buttons must not obscure the second gear selector'
  )
  await p.keyboard.press('Escape')
  await p.locator('#restart').click()
  assert.equal(await p.locator('#b em').textContent(), 'BOT')
  console.log('Both sides on one keyboard passed')
  await p.keyboard.press('c')
  assert.equal(await p.locator('.crewCard').count(), 15)
  await p.locator('.crewCard[data-id="kaya"]').click()
  await p.locator('[data-side="1"]').click()
  await p.locator('.crewCard[data-id="firtina"]').click()
  await p.locator('#applyCrew').click()
  assert.deepEqual(await p.locator('.name span').allTextContents(), ['KAYA', 'FIRTINA'])
  assert.deepEqual(await hp(p), ['112 / 112', '100 / 100'])
  await p.locator('#duel').click()
  await p.locator('#pair').click()
  await p.locator('#pairPick').click()
  await p.locator('.crewCard[data-id="resif"]').click()
  await p.locator('#applyCrew').click()
  await p.locator('#pairStart').click()
  assert.deepEqual(await p.locator('.name span').allTextContents(), ['RESIF', 'FIRTINA'])
  console.log('Roster, captain health, keyboard selection and all sky settings passed')
  console.log('Offline practice, attack, pause, controls, restart, audio and local launcher passed')
  await p.goto(url)
  await p.locator('#duel').click()
  await p.locator('#onlinePick').click()
  await p.locator('[data-id="lale"]').click()
  await p.locator('#applyCrew').click()
  await p.locator('#custom').click()
  const code = await p.locator('#code').innerText()
  assert.match(code, /^[A-F0-9]{6}$/)
  const q = await open(url + '/#' + code)
  await q.waitForFunction(() => document.querySelector('#b em').textContent === 'YOU')
  for (const client of [p, q])
    assert.deepEqual(await client.locator('.name span').allTextContents(), ['LALE', 'KOR'])
  await p.waitForFunction(
    () =>
      document.querySelector('#b em').textContent === 'RIVAL' &&
      document.querySelector('#time').innerText === '89'
  )
  await p.keyboard.press('q')
  await Promise.all([p, q].map((t) => waitHp(t, 'b', 89)))
  for (const client of [p, q])
    assert.deepEqual(await client.locator('.scoreBox b').allTextContents(), ['110', '0'])
  await q.keyboard.press('q')
  await Promise.all([p, q].map((t) => waitHp(t, 'a', 89)))
  for (const client of [p, q])
    assert.deepEqual(await client.locator('.scoreBox b').allTextContents(), ['110', '110'])
  console.log('Private duel, two independent browsers HP:', await hp(p), await hp(q))
  await p.keyboard.press('4')
  await q.keyboard.press('2')
  for (const client of [p, q]) await Promise.all([gear(client, 0, 4), gear(client, 1, 2)])
  console.log('Power levels match in both browser processes')
  await q.close()
  await p.waitForFunction(() => document.querySelector('#heading').innerText === 'Rival left')
  await p.locator('#solo').click()
  assert.equal(await p.locator('#b em').innerText(), 'BOT')
  await p.close()
  console.log('Disconnect and recovery passed')
  const m = await open(file, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
  await m.locator('#abilities [data-move="punch"]').tap()
  await waitHp(m, 'b', 89)
  const stick = await m.locator('#stick').boundingBox()
  assert.ok(stick?.width > 50)
  await m.locator('#jump').tap()
  await m.locator('.rail:first-child .gears [data-gear="4"]').tap()
  await gear(m, 0, 4)
  await m.screenshot({ path: 'qa/touch.png' })
  await m.setViewportSize({ width: 390, height: 844 })
  await m.locator('#settings').tap()
  await m.locator('#restart').tap()
  await m.locator('#raid').tap()
  await m.locator('.crewCard[data-id="ayaz"]').tap()
  await m.screenshot({ path: 'qa/touch-selection.png' })
  await m.locator('#applyCrew').tap()
  assert.equal(await m.locator('#round').textContent(), 'WAVE 1/6')
  assert.equal(await m.locator('#a .name span').textContent(), 'AYAZ')
  await m.screenshot({ path: 'qa/touch-raid.png' })
  assert.equal(await m.locator('#error').isVisible(), false)
  console.log('Touch input, landscape, portrait and resize passed')
  assert.deepEqual(faults, [])
} finally {
  if (faults.length) console.log(faults)
  await Promise.all(browsers.map((b) => b.close()))
  server.kill()
}
