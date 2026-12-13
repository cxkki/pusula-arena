import { counter } from './totals.js'
import { number, t } from './i18n.js'

export const publicGame =
  location.origin === 'https://cxkki.github.io' && /^\/pusula-arena\/(index\.html)?$/.test(location.pathname)
const record = publicGame && !navigator.webdriver && !new URLSearchParams(location.search).has('no-count')
const totals = { visitors: null, players: null }
const format = (key) => (totals[key] === null ? '—' : number(totals[key]))
const marker = (key) => 'pusula:audience:1:' + key
let started = false,
  played = false,
  pending = false,
  lastRead = 0

export function renderAudience() {
  if (!publicGame) return
  const label =
    t('gameStats') +
    ' · ' +
    t('visitors') +
    ' ' +
    format('visitors') +
    ' · ' +
    t('players') +
    ' ' +
    format('players')
  for (const link of document.querySelectorAll('.audience')) {
    link.title = label
    link.setAttribute('aria-label', label)
    for (const output of link.querySelectorAll('[data-total]')) {
      output.textContent = format(output.dataset.total)
    }
  }
}

function show(key, value) {
  // A read started before an increment may complete after that increment.
  totals[key] = Math.max(value, totals[key] ?? 0)
  renderAudience()
}
function read(key) {
  counter(key)
    .then((value) => show(key, value))
    .catch(() => {})
}

async function once(key) {
  // A local flag and a same-origin lock prevent repeated visits, reloads and
  // simultaneous tabs from counting the same browser more than once.
  const flag = marker(key)
  async function send() {
    if (localStorage.getItem(flag)) return false
    localStorage.setItem(flag, '1')
    try {
      show(key, await counter(key, true))
      return true
    } catch {
      localStorage.removeItem(flag)
      return false
    }
  }
  try {
    return await (navigator.locks ? navigator.locks.request(flag, send) : send())
  } catch {
    // When storage is denied, show the public totals without inflating them.
    return false
  }
}

let visit
function visible() {
  if (document.visibilityState !== 'visible' || document.prerendering || started) return
  started = true
  document.removeEventListener('visibilitychange', visible)
  document.removeEventListener('prerenderingchange', visible)
  lastRead = Date.now()
  visit = record ? once('visitors') : Promise.resolve(false)
  visit.then((changed) => {
    if (!changed) read('visitors')
  })
  read('players')
}
export function initAudience() {
  if (!publicGame) return
  document.addEventListener('visibilitychange', visible)
  document.addEventListener('prerenderingchange', visible)
  visible()
}
export function refreshAudience() {
  renderAudience()
  if (!publicGame || !started || Date.now() - lastRead < 30000) return
  lastRead = Date.now()
  read('visitors')
  read('players')
}
export function intent(e) {
  if (record && !played && e.isTrusted && !document.hidden) pending = true
}
export function cancelIntent() {
  pending = false
}
function activeCommand(c) {
  return c && (c.x || c.z || c.gear || c.jump || c.action)
}
export function afterStep(wasActive, mode, first, second) {
  if (!pending || !started || !wasActive || mode !== 'play' || document.hidden) return
  if (!(activeCommand(first) || activeCommand(second))) return
  pending = false
  played = true
  visit.then(async () => {
    try {
      // Only count players whose visit was counted. A blocked request or
      // disabled storage must never interrupt the game.
      if (localStorage.getItem(marker('visitors'))) await once('players')
    } catch {
      /* Optional storage. */
    }
  })
}
