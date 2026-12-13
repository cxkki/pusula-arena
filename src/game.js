import { t, upper, populate, difficulty } from './i18n.js'
import { createScoreboard } from './points.js'
import * as T from 'three'
import { createView } from './view.js'
import { createAudio } from './audio.js'
import { newMatch, newRaid, step, makeBot, DT, MOVES, GEARS, GEAR_DURATION, GEAR_RECHARGE } from './rules.js'
import { BY_ID } from './roster.js'
import { moveKit } from './kits.js'
import { emblem } from './emblems.js'
import { selectCrew, portraits, skills } from './selection.js'
import { openDuel } from './peer-duel.js'
import {
  initAudience,
  publicGame,
  renderAudience,
  refreshAudience,
  intent,
  cancelIntent,
  afterStep,
} from './audience.js'

const $ = (q) => document.querySelector(q),
  $$ = (q) => Array.from(document.querySelectorAll(q))
const canvas = $('#arena'),
  hud = $('#hud'),
  overlay = $('#overlay'),
  content = $('#content')
initAudience()
const view = createView(canvas),
  audio = createAudio(),
  timer = new T.Timer()
timer.connect(document)
const keys = new Set(),
  holds = new Map(),
  buttons = $$('#abilities button')
const keymap = { KeyQ: 'punch', KeyE: 'flurry', KeyR: 'slam', ShiftLeft: 'dash', ShiftRight: 'dash' }
const otherMap = { KeyI: 'punch', KeyO: 'flurry', KeyP: 'slam', ShiftRight: 'dash' }
for (const b of buttons) {
  const img = b.querySelector('img')
  img.dataset.original = img.src
}
const secondBar = $('#abilities').cloneNode(true)
secondBar.id = 'second'
secondBar.className = $('#abilities').className = 'skillbar'
secondBar.hidden = true
$('#lower').append(secondBar)
const secondButtons = $$('#second button')
secondButtons.forEach((b, i) => {
  const key = ['I', 'O', 'P', 'Shift'][i]
  b.querySelector('kbd').textContent = key
  b.title = key + ' · ' + b.querySelector('span').textContent
  b.tabIndex = -1
})
const moves = Object.keys(MOVES)
const isFile = location.protocol === 'file:'
// GitHub Pages serves the static game without the Node /duel endpoint.
const isPages = /(?:^|\.)github\.io\.?$/i.test(location.hostname)
let socket = null,
  online = false,
  slot = 0,
  scene = '',
  lastEvent = 0,
  mode = '',
  round = 0,
  acc = 0
let state = newMatch(),
  bot = makeBot(),
  level = 1,
  sound = true,
  reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
let buffer = '',
  bufferTime = 0,
  jump = false,
  stickX = 0,
  stickZ = 0,
  stickId = null
let previous = null,
  receivedAt = 0,
  lastSent = 0,
  toastTimer,
  rematch = false
let shared = false,
  secondBuffer = '',
  secondJump = false,
  secondLife = 0
const gearKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4']
const otherGears = ['Digit7', 'Digit8', 'Digit9', 'Digit0']
const gearNames = ['gear1', 'gear2', 'gear3', 'gear4']
const gearColors = ['#ffcf60', '#54f6f7', '#ff9745', '#cdaaFF']
const gearInput = [0, 0]
let captains = ['atlas', 'kor'],
  chosen = false
const skyNames = ['day', 'sunset', 'night']
let mood = 1
function setMood(n, announce = true) {
  mood = n
  view.setMood(n)
  $('#weather use').setAttribute('href', '#' + ['day', 'sunset', 'night'][n])
  $('#weather').title = t(skyNames[n]) + ' · ' + t('sky') + ' (T)'
  if (announce) toast(t(skyNames[n]))
}
$('#weather').onclick = () => setMood((mood + 1) % 3)
let callTimeout,
  voicesOn = true
function requestGear(i, n, event) {
  if (!canPlay() || state.mode === 'break') return
  if (state.fighters[i].gearCooldown > 0) {
    if (n !== 1) toast(t('recharge', { n: Math.ceil(state.fighters[i].gearCooldown) }))
    return
  }
  intent(event)
  gearInput[i] = n
  audio.unlock()
  sendInput()
}
const gearUI = [0, 1].map((i) => {
  const el = document.createElement('div')
  el.className = 'gears'
  el.innerHTML =
    '<span></span>' +
    gearColors.map((c, i) => `<button data-gear="${i + 1}" style="--power:${c}">${i + 1}</button>`).join('') +
    '<b></b><i></i>'
  const choices = [...el.querySelectorAll('button')]
  choices.forEach((b, j) => (b.onclick = (e) => requestGear(i, j + 1, e)))
  $('#gearControls').append(el)
  return { el, choices, label: el.querySelector('b'), bar: el.querySelector('i') }
})
const board = createScoreboard()
function showGear(number) {
  const el = $('#powerCall')
  if (number < 2) {
    el.hidden = true
    return
  }
  el.style.setProperty('--power', gearColors[number - 1])
  el.textContent = upper(t('gear') + ' ' + number + ' · ' + t(gearNames[number - 1]))
  el.hidden = false
  clearTimeout(callTimeout)
  callTimeout = setTimeout(() => (el.hidden = true), 1050)
}
view.reduceMotion(reduce)
const stats = ['#a', '#b'].map((s) => ({
  portrait: $(s + ' img'),
  name: $(s + ' .name span'),
  badge: $(s + ' em'),
  bar: $(s + ' b'),
  hp: $(s + ' small'),
  status: $(s + ' .statusEffect'),
  lost: $(s + ' .meter i'),
  energy: $(s + ' .energy i'),
}))
function toast(msg) {
  clearTimeout(toastTimer)
  $('#toast').textContent = msg
  $('#toast').hidden = false
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 2600)
}
function message(data) {
  socket?.send(data)
}
function input() {
  const has = (a, b) => Number(keys.has(a) || (!shared && keys.has(b)))
  return {
    x: stickX + has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
    z: stickZ + has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'),
    action: buffer || [...holds.values()].at(-1) || '',
    gear: gearInput[slot],
    jump: jump || keys.has('Space') || keys.has('jump'),
  }
}
function secondInput() {
  const pressed = (k) => Number(keys.has('Arrow' + k))
  const action = secondBuffer || otherMap[Object.keys(otherMap).find((k) => keys.has(k))] || ''
  return {
    x: pressed('Right') - pressed('Left'),
    z: pressed('Down') - pressed('Up'),
    action,
    gear: gearInput[1],
    jump: secondJump || keys.has('Enter'),
  }
}
function sendInput() {
  if (!online) return
  const data = input()
  message({ type: 'input', ...data })
  if (isPages) afterStep(!state.stop, state.mode, data)
  gearInput[slot] = 0
  lastSent = performance.now()
  jump = false
  buffer = ''
}
function clearInput() {
  cancelIntent()
  gearInput.fill(0)
  keys.clear()
  holds.clear()
  jump = false
  buffer = ''
  stickX = 0
  stickZ = 0
  stickId = null
  secondJump = false
  secondBuffer = ''
  $('#stick i').style.transform = ''
  sendInput()
}
const moveDown = (id, action) => {
  holds.set(id, action)
  buffer = action
  bufferTime = 0.18
  sendInput()
}
function canPlay() {
  return !scene && state.mode !== 'over'
}
function togglePause() {
  if (scene) {
    if (!['end', 'left'].includes(scene)) dismiss()
    return
  }
  pause()
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    e.preventDefault()
    if (!e.repeat) togglePause()
    return
  }
  if (e.target?.tagName === 'SELECT' || !canPlay() || e.ctrlKey || e.altKey || e.metaKey) return
  if (!online && !shared && ['KeyC', 'KeyV'].includes(e.code)) {
    if (!e.repeat) choose(e.code === 'KeyV' ? 'raid' : 'practice')
    return
  }
  if (e.code === 'KeyT') {
    e.preventDefault()
    if (!e.repeat) setMood((mood + 1) % 3)
    return
  }
  const pad = /^Numpad[1-4]$/.test(e.code)
  const num = pad ? Number(e.code.slice(-1)) : gearKeys.indexOf(e.code) + 1
  const second = shared && otherGears.indexOf(e.code) + 1
  if (num || second) {
    e.preventDefault()
    if (!e.repeat) requestGear(shared && (second || pad) ? 1 : slot, second || num, e)
    return
  }
  const other = shared && (otherMap[e.code] || e.code === 'Enter')
  if (
    !other &&
    ![
      ...Object.keys(keymap),
      'KeyA',
      'KeyW',
      'KeyS',
      'KeyD',
      'Space',
      'ArrowLeft',
      'ArrowUp',
      'ArrowDown',
      'ArrowRight',
    ].includes(e.code)
  )
    return
  if (e.code === 'Space' && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return
  e.preventDefault()
  if (e.repeat) return
  intent(e)
  audio.unlock()
  keys.add(e.code)
  if (other) {
    if (e.code === 'Enter') secondJump = true
    else {
      secondBuffer = otherMap[e.code]
      secondLife = 0.18
    }
  } else if (keymap[e.code]) moveDown(e.code, keymap[e.code])
  else {
    if (e.code === 'Space') jump = true
    sendInput()
  }
})
window.addEventListener('keyup', (e) => {
  keys.delete(e.code)
  holds.delete(e.code)
  sendInput()
})
window.addEventListener('blur', clearInput)
window.addEventListener('pagehide', disconnect)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !online && !scene && state.mode === 'play') pause()
  audio.suspend(document.hidden || (!!scene && !online))
  clearInput()
})
document.addEventListener('pointerdown', () => audio.unlock(), true)
document.addEventListener('click', (e) => {
  if (e.target.closest('button')) {
    audio.play('click')
    e.target.closest('button').blur()
  }
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerdown', (e) => {
  if (canPlay() && (e.button === 0 || e.button === 2)) {
    intent(e)
    canvas.setPointerCapture(e.pointerId)
    moveDown(e.pointerId, e.button === 2 ? 'dash' : 'punch')
  }
})
buttons.forEach((b) => {
  b.addEventListener('pointerdown', (e) => {
    if (!canPlay()) return
    intent(e)
    b.setPointerCapture(e.pointerId)
    moveDown(e.pointerId, b.dataset.move)
  })
  b.addEventListener('click', (e) => {
    if (!e.detail && canPlay()) {
      intent(e)
      moveDown('keyboard', b.dataset.move)
      holds.delete('keyboard')
    }
  })
})
$('#jump').addEventListener('pointerdown', (e) => {
  if (!canPlay()) return
  intent(e)
  e.currentTarget.setPointerCapture(e.pointerId)
  jump = true
  keys.add('jump')
  sendInput()
})
function release(e) {
  if (e.pointerId === stickId) {
    stickId = null
    stickX = stickZ = 0
    $('#stick i').style.transform = ''
  }
  if (e.target.closest?.('#jump')) keys.delete('jump')
  holds.delete(e.pointerId)
  sendInput()
}
for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, release)
function stick(e) {
  const box = $('#stick').getBoundingClientRect()
  const x = e.clientX - box.x - box.width * 0.5,
    z = e.clientY - box.y - box.height * 0.5
  const radius = box.width * 0.34,
    d = Math.max(radius, Math.hypot(x, z))
  stickX = x / d
  stickZ = z / d
  if ((stickX || stickZ) && canPlay()) intent(e)
  $('#stick i').style.transform = 'translate(' + stickX * radius + 'px,' + stickZ * radius + 'px)'
}
$('#stick').addEventListener('pointerdown', (e) => {
  stickId = e.pointerId
  e.currentTarget.setPointerCapture(e.pointerId)
  stick(e)
})
$('#stick').addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) stick(e)
})
$('#settings').onclick = togglePause
$('#crewPick').onclick = () => choose('practice')
$('#raid').onclick = () => choose('raid')
function choose(kind, side = 0, invitation = '') {
  if (online) return
  selectCrew({
    kind,
    side,
    ids: captains,
    level,
    modal,
    confirm: (ids, difficulty) => {
      captains = ids
      chosen = true
      level = difficulty
      if (kind === 'lobby') return lobby(invitation)
      if (kind === 'pair') return pairHelp()
      if (kind === 'raid') return startRaid()
      practice()
    },
  })
}
function startRaid() {
  disconnect()
  reset(newRaid(captains[0]))
}
$('#duel').onclick = () => (online || (shared && isPages) ? pause() : lobby())
$('#sound').onclick = () => {
  sound = !sound
  audio.setEnabled(sound)
  $('#sound').title = t(sound ? 'mute' : 'unmute')
  $('#sound use').setAttribute('href', sound ? '#speaker' : '#muted')
  $('#sound').setAttribute('aria-label', t(sound ? 'mute' : 'unmute'))
}
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast(t('noFull'))
  }
}
if (!document.fullscreenEnabled) $('#fullscreen').hidden = true
function modal(id, title, html, close = true) {
  scene = id
  clearInput()
  $('#heading').textContent = title
  $('#close').hidden = !close
  content.innerHTML = html
  overlay.dataset.scene = id
  overlay.hidden = false
  overlay.querySelector('section').scrollTop = 0
  hud.inert = true
  audio.suspend(!online && id !== 'end')
}
function hide() {
  scene = ''
  overlay.hidden = true
  hud.inert = false
  audio.suspend(document.hidden)
  timer.reset()
  clearInput()
}
function dismiss() {
  if (!online && socket) disconnect()
  hide()
}
$('#close').onclick = dismiss
overlay.onclick = (e) => {
  if (e.target === overlay && !$('#close').hidden) dismiss()
}
function reset(s = newMatch(false, captains), index = 0, connected = false, localPair = false) {
  cancelIntent()
  state = s
  online = connected
  slot = index
  shared = localPair
  hud.classList.toggle('shared', shared)
  hud.classList.toggle('raid', !!s.raid)
  $('#crewPick').hidden = $('#raid').hidden = online || shared
  secondBar.hidden = !shared
  bot = makeBot()
  acc = 0
  round = 0
  lastEvent = 0
  mode = ''
  previous = null
  rematch = false
  view.clear()
  audio.resetLines()
  $('#powerCall').hidden = true
  gearUI.forEach(({ el, choices }, i) => {
    const active = shared || i === slot
    el.classList.toggle('watch', !active)
    choices.forEach((b) => (b.disabled = !active))
  })
  hide()
  board.reset(s.raid ? 'raid' : shared ? 'shared' : online ? 'network' : 'practice', slot)
  translateHud()
  $('#toast').hidden = true
  updateHud()
}
function translateHud() {
  renderAudience()
  const icon = (name, key, short = '') => {
    const button = $('#' + name)
    button.title = t(key) + short
    button.setAttribute('aria-label', t(key))
  }
  populate($('#lang'), () => {
    translateHud()
    updateHud()
  })
  icon('sound', sound ? 'mute' : 'unmute')
  icon('weather', 'sky', ' (T)')
  icon('settings', 'menu', ' (Esc)')
  icon('fullscreen', 'full')
  icon('jump', 'jump')
  icon('close', 'close')
  icon('crewPick', 'crew', ' (C)')
  icon('raid', 'raidTitle', ' (V)')
  const duelLabel = online || shared ? 'menu' : isPages ? 'onlineVs' : 'duel'
  icon('duel', duelLabel)
  $('#duel').classList.toggle('onlineMode', duelLabel === 'onlineVs')
  $('#arena').setAttribute('aria-label', t('arena'))
  $('#error').textContent = t('error')
  $('#error').dataset.models = t('modelsError')
  $('#crewPick span').textContent = t('crew')
  $('#raid span').textContent = t('raid')
  $('#duel span').textContent = t(duelLabel)
  $('#keys').innerHTML = `<kbd>WASD</kbd> ${t('move')} <kbd>${t('space')}</kbd> ${t('jump')}`
  for (const b of [...buttons, ...secondButtons]) {
    const captain = state.fighters[secondButtons.includes(b) ? 1 : slot].id
    const index = moves.indexOf(b.dataset.move)
    const label = index === 3 ? t('dash') : skills(captain)[index]
    const img = b.querySelector('img')
    img.src = emblem(captain, b.dataset.move) || img.dataset.original
    b.querySelector('span').style.fontSize = label.length >= 12 ? '.84em' : '.93em'
    b.querySelector('span').textContent = label
    b.title = b.querySelector('kbd').textContent + ' · ' + label
    b.setAttribute('aria-label', b.title)
  }
  for (const { el, choices } of gearUI) {
    el.querySelector('span').textContent = upper(t('gear'))
    choices.forEach((b, j) => {
      b.title = t('gear') + ' ' + (j + 1) + ' · ' + t(gearNames[j])
      b.setAttribute('aria-label', b.title)
    })
  }
  stats.forEach(({ badge }, i) => {
    badge.textContent = shared ? t('player', { n: i + 1 }) : t(i === slot ? 'you' : online ? 'foe' : 'cpu')
    badge.classList.toggle('foe', i !== slot)
    stats[i].id = null
  })
  $('#round').textContent = t(state.raid ? 'wave' : 'round', { n: state.round })
  $('#powerCall').hidden = $('#toast').hidden = true
  board.update(state.points, true)
}
function localPair() {
  disconnect()
  reset(newMatch(true, captains), 0, false, true)
}
function pairHelp() {
  modal(
    'pair',
    t('pair'),
    `
    <p>${t('pairHelp')}</p>
    ${pairKeys()}
    <button class="navy" id="pairPick">${t('pairPick')}</button>
    <button class="gold" id="pairStart">${t('startDuel')}</button>
    <button id="back">${t('back')}</button>`
  )
  $('#pairStart').onclick = localPair
  $('#pairPick').onclick = () => choose('pair')
  $('#back').onclick = () => lobby()
}
function pairKeys() {
  const [a, b] = captains.map(skills)
  return `<div class="instructions">
    <div><strong>${BY_ID[captains[0]].name} · ${t('left')}</strong><strong>${BY_ID[captains[1]].name} · ${t('right')}</strong></div>
    <div>WASD · ${t('move')} <span>${t('arrows')}</span></div>
    <div>${t('space')} · ${t('jump')} <span>Enter</span></div>
    <div>Q · ${a[0]} <span>I · ${b[0]}</span></div>
    <div>E · ${a[1]} <span>O · ${b[1]}</span></div>
    <div>R · ${a[2]} <span>P · ${b[2]}</span></div>
    <div>${t('left')} Shift · ${t('dash')} <span>${t('right')} Shift</span></div>
    <div>1 2 3 4 · ${t('gear')} <span>7 8 9 0</span></div>
  </div>`
}
function practice() {
  disconnect()
  reset()
}
function pause() {
  const labels = skills(state.fighters[slot].id)
  modal(
    'pause',
    t(online ? 'menu' : 'pause'),
    `
    <label class="row">${t('language')}<select id="language"></select></label>
    ${board.summary(state.points)}
    ${
      publicGame
        ? `<a class="audience pauseStats" href="./stats/" target="_blank" rel="noopener noreferrer">
      <span>${t('visitors')} <b data-total="visitors">—</b></span>
      <span>${t('players')} <b data-total="players">—</b></span>
      <svg aria-hidden="true"><use href="#externalStats"/></svg></a>`
        : ''
    }
    <p>${t(online ? 'onlineHelp' : shared ? 'pairHelp' : state.raid ? 'raidHelp' : 'soloHelp')}</p>
    <details><summary>${t('controls')}</summary>
    ${
      shared
        ? pairKeys()
        : `<div class="instructions">
      <div><strong>WASD / ${t('arrows')}</strong> ${t('move')}</div>
      <div><strong>${t('space')}</strong> ${t('jump')}</div>
      <div><strong>Q / ${t('leftClick')}</strong> ${labels[0]}</div>
      <div><strong>E</strong> ${labels[1]} · 30 ${t('energy')}</div>
      <div><strong>R</strong> ${labels[2]} · 40 ${t('energy')}</div>
      <div><strong>Shift / ${t('rightClick')}</strong> ${t('dash')} · 15 ${t('energy')}</div>
      <div><strong>1 · ${t('gear1')}</strong> 2 · ${t('gear2')}</div>
      <div><strong>3 · ${t('gear3')}</strong> 4 · ${t('gear4')}</div>
    </div>`
    }
    <p class="gearHelp">${t('gearHelp')}</p>
    </details>
    <p class="scoreHelp">${t('scoreHelp')}</p>
    ${online || shared ? '' : difficulty('level')}
    <label class="row">${t('sky')}<select id="mood">${skyNames.map((name, i) => `<option value="${i}">${t(name)}</option>`).join('')}</select></label>
    <label class="row">${t('reduce')}<input id="reduce" type="checkbox"></label>
    <label class="row">${t('voices')}<input id="voices" type="checkbox"></label>
    <button class="gold" id="resume">${t('resume')}</button>
    <button class="navy" id="restart">${t(online || shared ? 'leave' : 'restart')}</button>
    ${state.raid ? `<button id="leaveRaid">${t('return')}</button>` : ''}`
  )
  refreshAudience()
  populate($('#language'), () => {
    translateHud()
    updateHud()
    pause()
  })
  if (!online && !shared) {
    $('#level').value = String(level)
    $('#level').onchange = (e) => (level = Number(e.target.value))
  }
  $('#reduce').checked = reduce
  $('#mood').value = String(mood)
  $('#mood').onchange = (e) => setMood(Number(e.target.value), false)
  $('#voices').checked = voicesOn
  $('#voices').onchange = (e) => {
    voicesOn = e.target.checked
    audio.setLines(voicesOn)
  }
  $('#reduce').onchange = (e) => {
    reduce = e.target.checked
    view.reduceMotion(reduce)
  }
  $('#resume').onclick = hide
  $('#restart').onclick = state.raid ? startRaid : practice
  if (state.raid) $('#leaveRaid').onclick = practice
}
function lobby(invite = '') {
  if (isPages) {
    const captain = chosen ? BY_ID[captains[0]] : null
    const code = /^[a-f0-9]{6}$/i.test(invite) ? invite.toUpperCase() : ''
    modal(
      'lobby',
      t('onlineVs'),
      `
      <button id="onlinePick">
        <span class="duelFaces">
          ${captain ? '' : `<img alt="" src="${portraits.kor}">`}
          <img alt="" src="${portraits[captain?.id || 'atlas']}">
        </span>
        <span>${t('pick')}</span>
        <strong>${captain ? captain.name : t('auto')}</strong>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m8 4 8 8-8 8" stroke="currentColor" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <p class="peerNote"><svg aria-hidden="true"><use href="#globe"/></svg><span>${t('peerHelp')}</span></p>
      <button class="${code ? 'navy' : 'gold'}" id="quick"><svg aria-hidden="true"><use href="#swords"/></svg>${t('quick')}</button>
      <button class="navy" id="custom"><svg aria-hidden="true"><use href="#lock"/></svg>${t('custom')}</button>
      <form class="row joinRoom">
        <input aria-label="${t('code')}" maxlength="6" minlength="6" pattern="[a-fA-F0-9]{6}" required autocomplete="off" autocapitalize="characters" dir="ltr" spellcheck="false" placeholder="${t('code')}">
        <button class="${code ? 'gold' : 'navy'}" type="submit">${t('join')}</button>
      </form>
      <div class="otherModes">
        <button id="pair">${t('pair')}</button>
        <button id="cancel">${t('bot')}</button>
      </div>`
    )
    const field = $('.joinRoom input')
    field.value = code
    field.oninput = () => {
      const valid = field.validity.valid
      $('#quick').className = valid ? 'navy' : 'gold'
      $('.joinRoom button').className = valid ? 'gold' : 'navy'
    }
    $('.joinRoom').onsubmit = (e) => {
      e.preventDefault()
      connect('code', field.value.toUpperCase())
    }
    $('#quick').onclick = () => connect('quick')
    $('#custom').onclick = () => connect('private')
    $('#onlinePick').onclick = () => choose('lobby', 0, field.value)
    $('#pair').onclick = pairHelp
    $('#cancel').onclick = hide
    if (code) $('.joinRoom button').focus()
    return
  }
  if (isFile) {
    modal(
      'local',
      t('local'),
      `
      <button class="gold" id="pair">${t('pair')}</button>
      <p>${t('hostHelp')}</p>
      <button class="navy" id="host">${t('host')}</button>
      <button class="navy" id="cancel">${t('bot')}</button>`
    )
    $('#host').onclick = () => location.assign('http://127.0.0.1:4173/#duel')
    $('#pair').onclick = pairHelp
    $('#cancel').onclick = hide
    return
  }
  modal(
    'lobby',
    t('duelTitle'),
    `
    <p>${t('duelHelp')}</p>
    <button class="gold" id="quick"><svg><use href="#swords"/></svg>${t('quick')}</button>
    <button class="navy" id="custom">${t('custom')}</button>
    <button class="navy" id="onlinePick">${t('pick')} · ${chosen ? BY_ID[captains[0]].name : t('auto')}</button>
    <button class="navy" id="pair">${t('pair')}</button>
    <form class="row"><input aria-label="${t('code')}" maxlength="6" minlength="6" pattern="[a-fA-F0-9]{6}" required autocomplete="off" placeholder="${t('code')}"><button class="navy" type="submit">${t('join')}</button></form>
    <button id="cancel">${t('bot')}</button>`
  )
  $('#quick').onclick = () => connect('quick')
  $('#onlinePick').onclick = () => choose('lobby')
  $('#pair').onclick = pairHelp
  $('#custom').onclick = () => connect('private')
  $('form').onsubmit = (e) => {
    e.preventDefault()
    connect('code', $('form input').value.trim().toUpperCase())
  }
  $('#cancel').onclick = hide
}
function waitingRoom(kind, code) {
  const quick = kind === 'quick'
  modal(
    'waiting',
    t('waiting'),
    `
    <div class="duelQueue" aria-hidden="true">
      <img alt="" src="${portraits[chosen ? captains[0] : 'atlas']}">
      <svg><use href="#swords"/></svg>
      <span>?</span>
    </div>
    <p>${t(quick ? 'quickHelp' : 'invite')}</p>
    ${
      quick
        ? `<button class="gold" id="custom"><svg aria-hidden="true"><use href="#lock"/></svg>${t('custom')}</button>`
        : `
      <div class="code" id="code" aria-label="${t('code')}"></div>
      <button class="gold" id="copy"><svg aria-hidden="true"><use href="#copyLink"/></svg>${t('copy')}</button>
      <input id="roomLink" aria-label="${t('copy')}" readonly dir="ltr" hidden>`
    }
    <button class="navy" id="cancel">${t('cancel')}</button>`
  )
  $('#cancel').onclick = dismiss
  if (quick) {
    $('#custom').onclick = () => {
      disconnect()
      connect('private')
    }
    return
  }
  $('#code').textContent = code
  const copy = $('#copy')
  const link = $('#roomLink')
  link.value = location.origin + location.pathname + '#' + code
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(link.value)
      copy.textContent = t('copied')
    } catch {
      if (!link.isConnected || scene !== 'waiting') return
      link.hidden = false
      link.focus()
      link.select()
    }
  }
}
function end() {
  const won = state.winner === slot
  const score = state.score[slot] + ' – ' + state.score[1 - slot]
  audio.play(shared || won ? 'victory' : 'defeat')
  if (state.raid) {
    modal(
      'end',
      won ? t('saved') : t('raidOver'),
      `
      <div class="code">${state.kills} / 11</div>
      ${board.summary(state.points, true)}<p>${won ? t('raidWon') : t('reached', { n: state.round }) + ' ' + t(!state.remaining ? 'timeUp' : 'tip')}</p>
      <button class="gold" id="rematch">${t('retry')}</button>
      <button class="navy" id="otherHero">${t('pick')}</button>
      <button id="exit">${t('return')}</button>`,
      false
    )
    $('#rematch').onclick = startRaid
    $('#otherHero').onclick = () => {
      practice()
      choose('raid')
    }
    $('#exit').onclick = practice
    return
  }
  modal(
    'end',
    shared
      ? t('wins', { name: BY_ID[state.fighters[state.winner].id].name })
      : won
        ? t('victory')
        : t('defeat'),
    `
    <div class="code">${score}</div>
    ${board.summary(state.points, true)}<p>${t(shared ? 'duelOver' : won ? 'champion' : 'dodge')}</p>
    <button class="gold" id="rematch">${t('rematch')}</button>
    <button class="navy" id="exit">${online || shared ? t('return') : t('twoPlayers')}</button>`,
    false
  )
  $('#rematch').onclick = () => {
    if (shared) return localPair()
    if (!online) return practice()
    rematch = true
    message({ type: 'again' })
    $('#rematch').disabled = true
    $('#rematch').textContent = t('waiting')
  }
  $('#exit').onclick =
    online || shared
      ? practice
      : () => {
          practice()
          lobby()
        }
}
function disconnect() {
  const old = socket
  socket = null
  online = false
  old?.close()
}
function lost(reason, connectionError = false) {
  disconnect()
  modal(
    'left',
    reason,
    `<p>${t(connectionError ? 'networkHelp' : 'lostHelp')}</p><button class="gold" id="new">${t('newDuel')}</button><button class="navy" id="solo">${t('return')}</button>`,
    false
  )
  $('#new').onclick = () => {
    practice()
    lobby()
  }
  $('#solo').onclick = practice
}
function connect(kind, code) {
  disconnect()
  modal('connecting', t('connecting'), `<button class="navy" id="cancel">${t('cancel')}</button>`)
  $('#cancel').onclick = dismiss
  const captain = chosen ? captains[0] : undefined
  if (isPages) {
    socket = openDuel({ kind, code, captain, emit: receive })
    return
  }
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/duel')
  socket = {
    send(data) {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data))
    },
    close() {
      ws.onclose = ws.onmessage = ws.onerror = ws.onopen = null
      ws.close()
    },
  }
  ws.onopen = () => message({ type: 'join', kind, code, captain })
  ws.onclose = () => lost(t('lost'))
  ws.onmessage = (e) => receive(JSON.parse(e.data))
  function receive(msg) {
    if (msg.type === 'waiting') {
      if (isPages) return waitingRoom(kind, msg.code)
      modal(
        'waiting',
        t('waiting'),
        `
        <p>${t(kind === 'quick' ? 'waitingHelp' : 'invite')}</p>
        <div class="code" id="code"></div>
        <button class="gold" id="copy">${t('copy')}</button>
        <button class="navy" id="cancel">${t('cancel')}</button>`
      )
      $('#code').textContent = msg.code
      $('#copy').onclick = async () => {
        const url = location.origin + location.pathname + '#' + msg.code
        try {
          await navigator.clipboard.writeText(url)
          $('#copy').textContent = t('copied')
        } catch {
          $('#copy').textContent = url
          $('#copy').style.userSelect = 'text'
        }
      }
      $('#cancel').onclick = dismiss
    }
    if (msg.type === 'unavailable') lost(t('unavailable'))
    if (msg.type === 'network' || msg.type === 'lost') lost(t('lost'), true)
    if (msg.type === 'left') lost(t('leftRoom'))
    if (msg.type === 'start') {
      reset(msg.state, msg.slot, true)
      audio.play('start')
    }
    if (msg.type === 'offer' && !rematch && $('#rematch')) $('#rematch').textContent = t('accept')
    if (msg.type === 'snapshot') {
      previous = state
      state = msg.state
      receivedAt = performance.now()
      handleEvents()
      updateHud()
    }
  }
}
function handleEvents() {
  for (const e of state.events) {
    if (e.id <= lastEvent) continue
    view.effect(e, state)
    const actor = state.fighters[e.source ?? e.i]
    audio.play(e.type, e.value, actor?.id, actor?.moveGear)
    if (e.type === 'gear' && (shared || e.i === slot)) showGear(e.value)
    if (e.i === slot || shared || online || e.type === 'gear')
      audio.speak(e, shared || e.i === slot, state.fighters[e.i]?.id)
    lastEvent = e.id
  }
}
function updateHud() {
  board.update(state.points)
  if (mode !== state.mode || round !== state.round) {
    $('#publicStats').hidden = !publicGame || state.mode !== 'ready'
    if (round && round !== state.round) {
      view.clear()
      $('#powerCall').hidden = true
      $('#toast').hidden = true
      audio.resetLines()
    }
    if (state.mode === 'play') audio.play('start')
    if (state.mode === 'over') end()
    mode = state.mode
    round = state.round
    $('#round').textContent = t(state.raid ? 'wave' : 'round', { n: round })
    state.score.forEach((v, i) =>
      $$('#rounds' + i + ' i').forEach((el, j) => el.classList.toggle('win', j < v))
    )
  }
  let banner = ''
  if (mode === 'count') banner = String(Math.max(1, Math.ceil(state.delay)))
  if (mode === 'break')
    banner = t(state.winner === -1 ? 'draw' : state.winner === slot ? 'roundWon' : 'roundLost')
  if (shared && mode === 'break' && state.winner !== -1)
    banner = t('wins', { name: BY_ID[state.fighters[state.winner].id].name })
  if (state.raid && mode === 'break')
    banner =
      state.winner === 0
        ? round === 6
          ? t('victory')
          : t('waveWon')
        : !state.remaining
          ? t('timeUp')
          : t('defeat')
  $('#banner').hidden = !banner
  $('#banner').textContent = banner
  $('#time').textContent = Math.ceil(state.remaining)
  $('#time').style.color = state.remaining <= 10 ? '#ff8b67' : ''
  stats.forEach((s, i) => {
    const p =
      i === 1 && state.raid
        ? state.fighters[state.fighters[0].target] || state.fighters[1]
        : state.fighters[i]
    if (s.id !== p.id) {
      s.id = p.id
      s.name.textContent = upper(BY_ID[p.id].name)
      s.portrait.src = portraits[p.id]
    }
    if (state.raid && i === 1) {
      const alive = state.fighters.slice(1).filter((e) => e.hp > 0).length
      s.badge.textContent = p.bossPhase ? t('phase', { n: p.bossPhase }) : t('enemies', { n: alive })
    }
    s.hp.textContent = p.hp + ' / ' + p.maxHp
    const effect = p.shield ? 'guard' : p.burn ? 'burn' : p.slow ? 'ice' : p.veil ? 'veil' : ''
    s.status.hidden = !effect
    s.status.dataset.effect = effect
    s.status.textContent = p.shield ? '◈ +' + p.shield : p.burn ? '♨' : p.slow ? '❄' : p.veil ? '☁' : ''
    s.bar.style.transform = s.lost.style.transform = 'scaleX(' + p.hp / p.maxHp + ')'
    s.bar.classList.toggle('low', p.hp <= p.maxHp * 0.25)
    s.energy.style.transform = 'scaleX(' + p.energy / 100 + ')'
    const { el, choices, bar, label } = gearUI[i]
    const gear = p.gear || 1
    const cooling = p.gearCooldown > 0
    el.dataset.current = gear
    el.style.setProperty('--accent', cooling ? '#afc3d6' : gearColors[gear - 1])
    el.classList.toggle('cooling', cooling)
    choices.forEach((b, j) => b.setAttribute('aria-pressed', gear === j + 1))
    label.textContent = cooling
      ? '↻ ' + Math.ceil(p.gearCooldown) + 's'
      : gear > 1
        ? Math.ceil(p.gearTime) + 's'
        : ''
    bar.style.transform =
      'scaleX(' +
      (cooling ? 1 - p.gearCooldown / GEAR_RECHARGE : gear > 1 ? p.gearTime / GEAR_DURATION : 1) +
      ')'
  })
  const p = state.fighters[slot]
  $('#combo').hidden = p.combo < 2 || state.mode !== 'play'
  if (p.combo >= 2) $('#combo').textContent = t('hits', { n: p.combo })
  updateAbilities(buttons, p)
  if (shared) updateAbilities(secondButtons, state.fighters[1])
}
function updateAbilities(list, p) {
  list.forEach((b, i) => {
    const m = moveKit(p.id, moves[i]),
      cd = p.cooldown[i]
    b.classList.toggle('tired', p.energy < m.cost)
    b.classList.toggle('pressed', p.move === moves[i])
    b.querySelector('i').style.transform =
      'scaleY(' + Math.min(1, cd / (m.cd * GEARS[p.gear || 1].cooldown)) + ')'
    b.querySelector('b').textContent = cd > 0.05 ? cd.toFixed(1) : ''
  })
}
function renderState() {
  if (!online || !previous || previous.round !== state.round || state.mode !== 'play') return state
  const t = Math.min(1, (performance.now() - receivedAt) / 50)
  const fighters = state.fighters.map((p, i) => {
    const old = previous.fighters[i],
      draw = { ...p }
    for (const k of ['x', 'y', 'z']) draw[k] = old[k] + t * (p[k] - old[k])
    if (old.move === p.move) draw.phase = old.phase + t * (p.phase - old.phase)
    return draw
  })
  return { ...state, fighters }
}
function openInvite() {
  const token = location.hash.slice(1).toUpperCase()
  if (isFile || !/^(?:[A-F0-9]{6}|DUEL|ONLINE)$/.test(token) || socket || shared) return
  history.replaceState(null, '', location.pathname + location.search)
  if (token === 'DUEL') return isPages ? pairHelp() : lobby()
  if (token === 'ONLINE') return lobby()
  if (isPages) lobby(token)
  else connect('code', token)
}
reset()
openInvite()
window.addEventListener('hashchange', openInvite)
let lastFrame = -Infinity,
  forceDraw = true
window.addEventListener('resize', () => (forceDraw = true))
canvas.addEventListener('webglcontextrestored', () => (forceDraw = true))
view.renderer.setAnimationLoop(() => {
  // Avoid running a full 3D scene at monitor refresh rate behind a menu.
  const now = performance.now()
  const hold = !online && scene && scene !== 'end'
  if (!forceDraw && now - lastFrame < (hold ? 240 : state.mode === 'ready' || state.mode === 'over' ? 32 : 7))
    return
  forceDraw = false
  lastFrame = now
  timer.update()
  let dt = Math.min(0.1, timer.getDelta())
  if (online) {
    if (performance.now() - lastSent > 60) sendInput()
  } else if (!scene) {
    acc += dt
    while (acc >= DT) {
      acc -= DT
      const cmd = input(),
        p = state.fighters[0]
      if (!state.stop) {
        if (!p.move && p.hurt <= 0.06 && !p.cooldown[moves.indexOf(buffer)]) buffer = ''
        jump = false
        bufferTime -= DT
        if (bufferTime <= 0) buffer = ''
      }
      const opponent = shared ? secondInput() : state.raid ? null : bot(state, level)
      if (shared && !state.stop) {
        const q = state.fighters[1]
        if (!q.move && q.hurt <= 0.06 && !q.cooldown[moves.indexOf(secondBuffer)]) secondBuffer = ''
        secondJump = false
        secondLife -= DT
        if (secondLife <= 0) secondBuffer = ''
      }
      const activeTick = !state.stop && (state.mode === 'ready' || state.mode === 'play')
      step(state, state.raid ? [cmd] : [cmd, opponent], level)
      afterStep(activeTick, state.mode, cmd, shared ? opponent : null)
      gearInput.fill(0)
    }
    handleEvents()
    updateHud()
  } else if (scene !== 'end') dt = 0
  view.draw(renderState(), dt, shared ? -1 : slot, audio.speaking)
})
