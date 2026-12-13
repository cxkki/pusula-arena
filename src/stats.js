import { counter } from './totals.js'

const el = (id) => document.getElementById(id)
const formatter = new Intl.NumberFormat('en')
const time = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit', second: '2-digit' })
let pending = false,
  lastGood = ''
async function refresh() {
  if (pending || document.hidden) return
  pending = true
  el('refresh').disabled = true
  document.body.dataset.state = 'loading'
  el('updated').textContent = 'Checking totals…'
  try {
    // Read the player total first to avoid racing a new visitor's first move.
    const players = await counter('players')
    const visitors = await counter('visitors')
    el('visitors').textContent = formatter.format(visitors)
    el('players').textContent = formatter.format(players)
    if (visitors && visitors >= players) {
      const rate = (100 * players) / visitors
      el('rate').textContent = Number(rate.toFixed(1)) + '%'
      el('progress').value = rate
    } else {
      el('rate').textContent = '—'
      el('progress').value = 0
    }
    lastGood = time.format(new Date())
    document.body.dataset.state = 'ready'
    el('updated').textContent = 'Updated ' + lastGood
  } catch {
    document.body.dataset.state = 'error'
    el('updated').textContent = lastGood
      ? 'Offline · last update ' + lastGood
      : 'Totals unavailable · try again'
  } finally {
    pending = false
    el('refresh').disabled = false
  }
}
el('refresh').addEventListener('click', refresh)
document.addEventListener('visibilitychange', refresh)
setInterval(refresh, 60_000)
refresh()
