import { read, save, t, number } from './i18n.js'

// Personal records belong to the local player. A shared keyboard has one
// table for both people. Server-provided point totals are display-only.
const inMemory = new Map()
export function createScoreboard() {
  const boxes = [0, 1].map((i) => {
    const el = document.createElement('div')
    el.id = 'points' + i
    el.className = 'scoreBox'
    el.innerHTML = '<svg><use href="#star"/></svg><span></span><b></b>'
    const gear = document.querySelectorAll('.gears')[i]
    const rail = document.createElement('div')
    rail.className = 'rail'
    gear.replaceWith(rail)
    rail.append(gear, el)
    return { el, label: el.querySelector('span'), count: el.querySelector('b'), value: -1 }
  })
  let key, previous, record, shared, slot, top
  function reset(mode, index) {
    key = 'best:' + mode
    slot = index
    shared = mode === 'shared'
    const stored = Number(read(key))
    record = previous = Math.max(inMemory.get(key) || 0, Number.isSafeInteger(stored) ? stored : 0)
    top = 0
    boxes.forEach(({ el }, i) => (el.hidden = mode === 'raid' && i === 1))
    boxes.forEach((b) => (b.value = -1))
  }
  function update(points, force = false) {
    const pointsHere = shared ? Math.max(...points) : points[slot]
    if (pointsHere > top) {
      top = pointsHere
      if (top > record) {
        const saved = Number(read(key))
        record = Math.max(top, Number.isSafeInteger(saved) ? saved : 0)
        inMemory.set(key, record)
        if (record > saved || !Number.isSafeInteger(saved)) save(key, record)
      }
    }
    boxes.forEach((b, i) => {
      if (b.el.hidden || (!force && b.value === points[i])) return
      b.label.textContent = t('score')
      b.count.textContent = number(points[i])
      if (points[i] > b.value && b.value >= 0)
        b.count.animate([{ transform: 'scale(1.23)', color: '#fff' }, { transform: 'scale(1)' }], {
          duration: 225,
        })
      b.value = points[i]
    })
  }
  function summary(points, finished = false) {
    const row = (label, n) => `<div><span>${label}</span><b>${number(n)}</b></div>`
    const scores = shared
      ? points.map((value, i) => row(t('player', { n: i + 1 }), value)).join('')
      : row(t('score'), points[slot])
    return `<div class="summary">${scores}${row(finished && top > previous && top >= record ? t('newBest') : t('best'), record)}</div>`
  }
  return { update, reset, summary }
}
