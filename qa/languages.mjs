import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const issues = []
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (err) => issues.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  await p.goto(pathToFileURL(resolve('Pusula-Arena.html')).href)
  await p.evaluate(() => document.fonts.ready)
  const codes = await p.locator('#lang option').evaluateAll((nodes) => nodes.map((n) => n.value))
  assert.equal(codes.length, 20)
  assert.equal(await p.locator('html').getAttribute('lang'), 'en')
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
    [740, 600],
  ]) {
    await p.setViewportSize({ width, height })
    const errors = await p.evaluate((codes) => {
      const $ = (q) => document.querySelector(q),
        all = (q) => [...document.querySelectorAll(q)]
      const errors = []
      for (const code of codes) {
        const select = $('#lang')
        select.value = code
        select.dispatchEvent(new Event('change'))
        if (document.documentElement.lang !== code) throw Error('wrong lang ' + code)
        function check(query) {
          const rects = all(query)
            .map((node) => node.getBoundingClientRect())
            .filter((r) => r.width > 0)
          for (let i = 0; i < rects.length; i++) {
            const r = rects[i]
            if (r.left < -1 || r.right > innerWidth + 1) errors.push(code + ' cropped ' + query)
            for (const b of rects.slice(i + 1)) {
              if (
                Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 &&
                Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1
              )
                errors.push(code + ' overlap ' + query)
            }
          }
        }
        check('#modes span, #buttons .circle, #abilities button > div')
        check('#abilities span')
        check('.rail')
        for (const id of ['crewPick', 'raid', 'settings', 'duel']) {
          $('#' + id).click()
          if (!$('h1').innerText || $('#content').innerText.includes('undefined'))
            errors.push(code + ' missing ' + id)
          if ($('section').scrollWidth > $('section').clientWidth + 2) errors.push(code + ' dialog ' + id)
          $('#close').click()
        }
      }
      return [...new Set(errors)]
    }, codes)
    if (errors.length) {
      console.log(width, errors)
      issues.push(...errors)
    }
    if (width === 1280 || width === 390) {
      await p.locator('#lang').selectOption(width === 1280 ? 'ar' : 'pl')
      await p.screenshot({ path: 'qa/language' + width + '.png' })
      await p.locator('#raid').click()
      await p.screenshot({ path: 'qa/selection' + width + '.png' })
      await p.keyboard.press('Escape')
    }
  }
  await p.locator('#lang').selectOption('tr')
  await p.reload()
  assert.equal(await p.locator('#lang').inputValue(), 'tr')
  assert.equal(await p.locator('#round').textContent(), '1. RAUNT')
  await p.keyboard.press('q')
  await p.waitForFunction(() => document.querySelector('#points0 b').textContent === '110')
  await p.keyboard.press('Escape')
  await p.locator('#language').selectOption('ja')
  assert.equal(
    await p.locator('#heading').textContent(),
    JSON.parse(readFileSync('src/locales/ja.json')).pause
  )
  await p.reload()
  await p.keyboard.press('Escape')
  assert.deepEqual(await p.locator('.summary b').allTextContents(), ['0', '110'])
  await p.locator('#language').selectOption('en')
  await p.locator('#resume').click()
  await p.keyboard.press('v')
  await p.locator('#applyCrew').click()
  await p.keyboard.press('Escape')
  assert.deepEqual(await p.locator('.summary b').allTextContents(), ['0', '0'])
  assert.deepEqual(issues, [])
  console.log('20 languages at four viewport sizes, language retention and independent mode records passed')
} finally {
  await browser.close()
}
