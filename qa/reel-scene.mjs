// Scripted input for a HUD-free capture. Use the same rule, sound and drawing
// functions as the interactive build, at two simulation steps per video frame.
import { createView } from '../src/view.js'
import { newRaid, step, newMatch, blank } from '../src/rules.js'
import { createAudio } from '../src/audio.js'
let seconds = 0,
  track
window.AudioContext = class extends OfflineAudioContext {
  constructor() {
    super(2, 48000 * 15, 48000)
    track = this
  }
  get currentTime() {
    return seconds
  }
  get state() {
    return 'running'
  }
}
const audio = createAudio()
audio.unlock()
const canvas = document.querySelector('canvas'),
  view = createView(canvas)
let match, serial, clip, start
const cuts = [0, 117, 213, 330]
function runToWave(id, n) {
  const game = newRaid(id)
  while (game.round < n && game.mode !== 'over' && game.tick < 10000)
    step(game, [{ ...blank(), action: 'punch', gear: 4 }], 0.68)
  if (game.round !== n) throw Error('Wave not reached')
  while (game.mode === 'count') step(game, [blank()])
  return game
}
function cut(i) {
  clip = i
  start = cuts[i]
  match = [
    () => newMatch(),
    () => newMatch(false, ['piko', 'volta']),
    () => runToWave('runa', 5),
    () => runToWave('mira', 6),
  ][i]()
  serial = match.serial
  audio.resetLines()
  view.clear()
  view.setMood([1, 0, 1, 2][i])
  for (let j = 0; j < 10; j++) view.draw(match, 0.1, 99)
}
function input(frame) {
  const a = blank(),
    b = blank()
  if (clip === 0) {
    if (frame === 19) a.action = 'punch'
    if (frame === 53) a.gear = 4
    if (frame >= 57 && frame <= 65) a.x = 1
    if (frame === 75) a.action = 'flurry'
    if (frame === 103) b.action = 'punch'
  } else if (clip === 1) {
    if (frame === 4) b.action = 'slam'
    if (frame === 10) a.action = 'punch'
    if (frame === 33) a.action = 'flurry'
    if (frame === 46) b.action = 'punch'
    if (frame === 71) a.action = 'slam'
  } else if (clip === 2) {
    if (frame === 13) a.gear = 2
    if (frame >= 15 && frame <= 27) a.x = 1
    if (frame === 29) a.action = 'slam'
    if (frame === 65) a.action = 'flurry'
    if (frame === 101) a.action = 'punch'
  } else {
    if (frame === 10) a.gear = 4
    if (frame === 34) a.action = 'punch'
    if (frame >= 49 && frame <= 61) a.x = 1
    if (frame === 64) a.action = 'flurry'
    if (frame >= 87 && frame <= 95) a.x = 1
    if (frame === 96) a.action = 'slam'
  }
  return [a, b]
}
window.frame = async (i) => {
  seconds = i / 30
  if (i === 0) await view.sceneReady
  if (cuts.includes(i)) cut(cuts.indexOf(i))
  for (let j = 0; j < 2; j++) step(match, input(i - start), 0.68)
  for (const e of match.events) {
    if (e.id <= serial) continue
    view.effect(e, match)
    audio.play(
      e.type,
      e.value,
      match.fighters[e.source ?? e.i]?.id,
      match.fighters[e.source ?? e.i]?.moveGear
    )
    if (e.i === 0 || (clip === 1 && e.i === 1)) audio.speak(e, true, match.fighters[e.i].id)
    serial = e.id
  }
  view.draw(match, 1 / 30, 99, audio.speaking)
  return canvas.toDataURL('image/jpeg', 0.965).split(',')[1]
}
window.mix = async () => {
  const data = await track.startRendering()
  const a = data.getChannelData(0),
    b = data.getChannelData(1)
  const pcm = new Int16Array(a.length * 2)
  for (let j = 0; j < a.length; j++) {
    pcm[2 * j] = Math.min(1, Math.max(-1, a[j])) * 32767
    pcm[2 * j + 1] = Math.min(1, Math.max(-1, b[j])) * 32767
  }
  return await new Promise((resolve) => {
    const f = new FileReader()
    f.onload = () => resolve(f.result.split(',')[1])
    f.readAsDataURL(new Blob([pcm]))
  })
}
