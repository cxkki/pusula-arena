import { emblem } from './emblems.js'
import { t, difficulty } from './i18n.js'
import { ROSTER, BY_ID } from './roster.js'
export const portraits = __PORTRAITS__
const $ = (q) => document.querySelector(q)

const titles = {
  practice: ['crew', 'training'],
  raid: ['raidTitle', 'startRaid'],
  pair: ['twoPlayers', 'controls'],
  lobby: ['duelCaptain', 'lobby'],
}
const colors = [
  '#08abba',
  '#ff762b',
  '#8b5fe9',
  '#4196f6',
  '#ef6698',
  '#d09239',
  '#3bcab4',
  '#6ccaf2',
  '#e13e43',
  '#923bb3',
  '#31a8a6',
  '#4658ab',
  '#24bbac',
  '#97c130',
  '#da813e',
]

export function skills(id) {
  if (id === 'atlas') return ['punch', 'flurry', 'slam'].map((k) => t(k))
  return t('moves' + id[0].toUpperCase() + id.slice(1)).split('|')
}
export function selectCrew({ kind, ids, side = 0, level, modal, confirm }) {
  const pair = kind === 'pair'
  const single = kind === 'raid' || kind === 'lobby'
  const choices = ids.slice()
  const [title, action] = titles[kind].map((k) => t(k))
  const labels = pair ? [1, 2].map((n) => t('player', { n })) : [t('hero'), t('opponent')]
  const badges = choices
    .slice(0, single ? 1 : 2)
    .map(
      (_, i) => `
    <button class="pickSlot" data-side="${i}" aria-label="${labels[i]}">
      <img alt=""><span><small>${labels[i]}</small><b></b><em></em></span>
    </button>`
    )
    .join('')
  const grid = ROSTER.map(
    ({ id, name }, i) => `
    <button class="crewCard" data-id="${id}" title="${name} · ${t(id)}" style="--hue:${colors[i]}">
      <img alt="" src="${portraits[id]}"><span>${name}</span><b></b>
    </button>`
  ).join('')
  modal(
    'selection',
    title,
    `
    <div class="picks">${badges}
    ${kind === 'raid' ? `<div class="challenge"><svg><use href="#waves"/></svg><span><strong>${t('challenge')}</strong>${t('finalBoss')}</span></div>` : ''}</div>
    <div class="movesRow"></div>
    <div class="crewGrid">${grid}</div>
    ${kind === 'raid' ? `<p class="raidHelp">${t('raidHelp')}</p>` : ''}
    <div class="applyRow">
    ${kind === 'practice' || kind === 'raid' ? difficulty('pickLevel') : ''}
    <button class="gold" id="applyCrew">${action}</button></div>`
  )
  const slots = [...document.querySelectorAll('.pickSlot')]
  const cards = [...document.querySelectorAll('.crewCard')]
  const select = $('#pickLevel')
  if (select) select.value = String(level)
  function refresh() {
    const current = choices[side]
    $('.movesRow').innerHTML = skills(current)
      .map((name, i) => {
        const move = ['punch', 'flurry', 'slam'][i]
        const img =
          emblem(current, move) ||
          document.querySelector('#abilities [data-move="' + move + '"] img').dataset.original
        return `<div><img src="${img}" alt=""><b>${(pair && side ? 'IOP' : 'QER')[i]}</b><span>${name}</span></div>`
      })
      .join('')
    slots.forEach((s, i) => {
      const p = BY_ID[choices[i]]
      s.setAttribute('aria-pressed', side === i)
      s.querySelector('img').src = portraits[p.id]
      s.querySelector('b').textContent = p.name
      s.querySelector('em').textContent = t(p.id)
    })
    cards.forEach((c) => {
      const match = choices[side] === c.dataset.id
      c.setAttribute('aria-pressed', match)
      c.querySelector('b').textContent = match
        ? '✓'
        : !single && c.dataset.id === choices[1 - side]
          ? pair
            ? 2 - side
            : '•'
          : ''
      c.classList.toggle('alternate', !match && !!c.querySelector('b').textContent)
    })
  }
  slots.forEach(
    (s, i) =>
      (s.onclick = () => {
        side = i
        refresh()
      })
  )
  cards.forEach(
    (c) =>
      (c.onclick = () => {
        choices[side] = c.dataset.id
        refresh()
      })
  )
  $('#applyCrew').onclick = () => confirm(choices, select ? Number(select.value) : level)
  refresh()
}
