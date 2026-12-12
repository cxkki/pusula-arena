// All envelopes live on the Web Audio clock so a dropped video frame won't
// change the rhythm of a flurry. The voice tracks are embedded in the game.
import { moveKit } from './kits.js'
import { GEARS } from './rules.js'
const calls = __VOICE_PACK__
// Per-character performance order is Q, E, R and the three transformations.
// Q alternates takes when the player opens a new attack phrase.
const cast = {
  atlas: ['gale', 1.015, '034251'],
  kor: ['iron', 1.03, '132024'],
  mira: ['dawn', 1.095, '240153'],
  bora: ['gale', 0.944, '530142'],
  lale: ['dawn', 1.04, '140253'],
  kaya: ['iron', 0.852, '213403'],
  yosun: ['dawn', 0.97, '120435'],
  ayaz: ['dusk', 1.055, '021203'],
  kizil: ['iron', 0.956, '214103'],
  sis: ['dusk', 0.864, '201123'],
  resif: ['reef', 1.024, '123120'],
  firtina: ['dawn', 0.9, '041235'],
  runa: ['dawn', 1.015, '214053'],
  piko: ['gale', 1.118, '054123'],
  volta: ['iron', 0.795, '201143'],
}
const voiceKeys = ['punch', 'flurry', 'slam', 'gear2', 'gear3', 'gear4']
export function createAudio() {
  let ctx, output, master, noise, lapTimer, sleepTimer
  const clips = new Map(),
    cooldown = new Map()
  const takes = new Map()
  let talking = null,
    lines = true
  let enabled = true,
    paused = false,
    unlocked = false,
    active = false
  const voices = new Set()
  const last = new Map()
  const random = (lo, hi) => lo + Math.random() * (hi - lo)

  function init() {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    ctx = new Context({ latencyHint: 'interactive' })
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -10
    compressor.knee.value = 6
    compressor.ratio.value = 7
    compressor.attack.value = 0.002
    compressor.release.value = 0.12
    output = ctx.createGain()
    master = ctx.createGain()
    master.gain.value = 0
    output.connect(master)
    master.connect(compressor).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1)
  }

  function getClip(id) {
    if (clips.has(id)) return clips.get(id)
    const bytes = atob(calls[id])
    const buffer = ctx.createBuffer(1, bytes.length / 2, 24000)
    const data = buffer.getChannelData(0)
    const levels = new Float32Array(Math.ceil(data.length / 480))
    for (let i = 0; i < data.length; i++) {
      const sample = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8)
      const value = ((sample << 16) >> 16) / 32768
      data[i] = value
      levels[Math.floor(i / 480)] += (value * value) / 480
    }
    // A soft 20 ms RMS envelope drives the jaw in the same clock as the voice.
    for (let i = 0; i < levels.length; i++) levels[i] = Math.min(1, Math.sqrt(levels[i]) * 3.45)
    const clip = { buffer, levels }
    clips.set(id, clip)
    return clip
  }
  function speaking(i) {
    if (!active || !talking || talking.fighter !== i) return 0
    const index = (ctx.currentTime - talking.begin) * talking.rate * 50
    if (index < 0) return 0
    const low = Math.floor(index),
      mix = index - low
    return (talking.levels[low] || 0) * (1 - mix) + (talking.levels[low + 1] || 0) * mix
  }
  function resetLines() {
    cooldown.clear()
    if (!ctx) return
    const now = ctx.currentTime
    if (talking) {
      talking.gain.gain.setTargetAtTime(0, now, 0.007)
      talking.source.stop(now + 0.035)
      talking = null
    }
    output.gain.cancelScheduledValues(now)
    output.gain.setTargetAtTime(1, now, 0.04)
  }
  function speak(event, local = true, captain) {
    if (!active || !lines) return
    const key = event.type === 'gear' ? 'gear' + event.value : event.type
    const pos = voiceKeys.indexOf(key)
    if (pos < 0) return
    const [bank, pitch, order] = cast[captain] || cast.atlas
    const keyId = event.i + '-' + key
    const alt = (takes.get(keyId) || 0) % 2
    const id = bank + order[pos === 0 && alt ? 3 : pos]
    const now = ctx.currentTime
    const priority = event.type === 'gear' ? 4 : key === 'punch' ? 1 : 2
    const waitFor = local ? (key === 'punch' ? 3.4 : 1.75) : 4
    if ((cooldown.get(keyId) ?? -Infinity) + waitFor > now) return
    if (talking && now < talking.end) {
      if (priority < 4 && (!local || talking.local || talking.priority === 4)) return
      if (!local && talking.local) return
      talking.gain.gain.setTargetAtTime(0, now, 0.007)
      talking.source.stop(now + 0.035)
    }
    cooldown.set(keyId, now)
    takes.set(keyId, alt + 1)
    const { buffer, levels } = getClip(id)
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    const rate = random(0.98, 1.02) * pitch,
      begin = now + 0.007,
      end = begin + buffer.duration / rate
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = (local ? 0.56 : 0.35) * (bank === 'dawn' ? 0.86 : 1)
    source.connect(gain)
    const filter = ctx.createBiquadFilter()
    filter.type = captain === 'volta' ? 'bandpass' : 'peaking'
    filter.frequency.value = captain === 'volta' ? 1020 : 2450
    filter.gain.value = 1.8
    filter.Q.value = captain === 'volta' ? 0.77 : 0.6
    gain.connect(filter).connect(master)
    // Short, quiet reflections give shouts space without obscuring the next line.
    const echo = ctx.createDelay(),
      send = ctx.createGain()
    echo.delayTime.value = captain === 'volta' ? 0.026 : 0.086
    send.gain.value = captain === 'volta' ? 0.53 : priority > 1 ? 0.145 : 0.062
    filter.connect(echo).connect(send).connect(master)
    talking = { source, gain, begin, end, rate, levels, local, priority, fighter: event.i }
    source.onended = () => {
      if (talking?.source === source) talking = null
    }
    output.gain.cancelScheduledValues(now)
    output.gain.setTargetAtTime(0.45, now, 0.013)
    output.gain.setTargetAtTime(1, end - 0.09, 0.09)
    source.start(begin)
  }

  // Tones and filtered air share the same attack / decay and pitch envelopes.
  function voice(type, at, duration, pitch, volume, attack = 0.005, pan = 0, q = 1) {
    const air = type === 'air'
    const source = air ? ctx.createBufferSource() : ctx.createOscillator()
    let node = source
    if (air) {
      source.buffer = noise
      source.loop = true
      node = ctx.createBiquadFilter()
      node.type = 'bandpass'
      node.Q.value = q
      source.connect(node)
    } else source.type = type
    node.frequency.setValueAtTime(pitch[0], at)
    for (let i = 1; i < pitch.length; i++) {
      node.frequency.exponentialRampToValueAtTime(pitch[i], at + (duration * i) / (pitch.length - 1))
    }
    const level = ctx.createGain()
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(volume, at + attack)
    level.gain.exponentialRampToValueAtTime(0.00001, at + duration)
    node.connect(level)
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = pan
      level.connect(p).connect(output)
    } else level.connect(output)
    voices.add(source)
    source.onended = () => voices.delete(source)
    if (air) source.start(at, random(0, 4))
    else source.start(at)
    source.stop(at + duration + 0.005)
  }

  function shore() {
    const t = ctx.currentTime
    const pan = random(-0.65, 0.65)
    voice('air', t, 5.2, [180, 465, 260], 0.081, 1.5, pan, 0.54)
    voice('air', t + 0.7, 4, [680, 1470, 670], 0.037, 0.94, pan * 0.72, 0.6)
    if (Math.random() < 0.095) {
      const f = random(740, 975)
      for (let i = 0; i < 2; i++) {
        const k = f * (1 - i * 0.12)
        voice('triangle', t + i * 0.44, 0.54, [k, k * 1.4, k * 1.33, k * 0.76, k * 0.59], 0.009, 0.18, -pan)
      }
    }
    lapTimer = setTimeout(shore, random(1660, 2450))
  }

  function sync() {
    const on = enabled && unlocked && !paused
    if (on && !ctx) {
      try {
        init()
      } catch {
        ctx = null
      }
    }
    if (!ctx) return
    if (on && ctx.state !== 'running') ctx.resume().catch(() => {})
    if (on === active) return
    active = on
    clearTimeout(sleepTimer)
    clearTimeout(lapTimer)
    const now = ctx.currentTime
    master.gain.setTargetAtTime(on ? 0.83 : 0, now, 0.006)
    if (on) {
      shore()
    } else {
      // Silence future strikes and fanfare notes too, before freezing the clock.
      resetLines()
      for (const source of voices) source.stop(now + 0.032)
      last.clear()
      sleepTimer = setTimeout(() => ctx.suspend().catch(() => {}), 55)
    }
  }

  let strike = 0
  function accent(id, at, level, rate = 1) {
    const src = ctx.createBufferSource(),
      gain = ctx.createGain()
    src.buffer = getClip(id).buffer
    src.playbackRate.value = rate
    gain.gain.value = level
    src.connect(gain).connect(output)
    src.start(at)
    voices.add(src)
    src.onended = () => voices.delete(src)
  }
  function magic(style, at, strength, pan) {
    const air = (pitch, duration = 0.32, vol = 0.16) =>
      voice('air', at, duration, pitch, vol * strength, 0.026, pan, 0.83)
    const note = (pitch, d = 0.23, amp = 0.1, delay = 0, wave = 'sine') =>
      voice(wave, at + delay, d, pitch, amp * strength, 0.009, pan)
    switch (style) {
      case 'ember':
      case 'flare':
        air([150, 900, 175, 70], 0.47, 0.38)
        note([132, 38], 0.35, 0.16)
        if (style === 'flare') note([430, 250, 810], 0.38, 0.078, 0.06, 'triangle')
        break
      case 'current':
        note([1750, 380, 105, 48], 0.3, 0.105, 0, 'triangle')
        note([2040, 470, 104], 0.21, 0.06, 0.02)
        air([6700, 1900, 400], 0.24, 0.19)
        break
      case 'mist':
      case 'wind':
        air(style === 'wind' ? [430, 4500, 280] : [1200, 160, 1840], 0.49, 0.38)
        note([830, 260, 125], 0.18, 0.054, 0.03)
        break
      case 'seed':
      case 'kelp':
        note(style === 'seed' ? [460, 1480, 370] : [620, 178, 370], 0.165, 0.14)
        note([930, 340], 0.12, 0.08, 0.046)
        air([450, 1730, 840], 0.17, 0.23)
        break
      case 'tide':
        air([70, 680, 2840, 120], 0.58, 0.36)
        for (let i = 0; i < 4; i++) note([240 + i * 50, 860 + i * 130], 0.074, 0.039, 0.037 * i)
        break
      case 'frost':
      case 'prism':
      case 'petal':
        for (const [i, tone] of [1, 1.5, 2.4].entries()) {
          const hz = tone * (style === 'frost' ? 1580 : style === 'prism' ? 783 : 528)
          note([hz, hz * 1.075], 0.37, 0.071 / (i + 1), 0.033 * i)
        }
        air([6900, 1780, 960], 0.35, 0.18)
        break
      case 'coral':
      case 'stone':
        note([138, 45, 34], 0.51, 0.27)
        note([226, 84], 0.24, 0.12, 0.038, 'triangle')
        air([430, 110, 730, 75], 0.32, 0.37)
        break
      case 'storm':
        for (let i = 0; i < 5; i++)
          voice('air', at + i * 0.024, 0.12, [7400, 860, 178], 0.16 * strength, 0.002, pan)
        note([240, 55], 0.54, 0.18)
        break
    }
  }
  function play(name, level, captain = 'atlas', gear = 1) {
    if (!active) return
    const t = ctx.currentTime + 0.004
    if (t - (last.get(name) ?? -1) < 0.036) return
    last.set(name, t)
    const k = random(0.93, 1.07)
    const pan = random(-0.18, 0.18)
    const move = moveKit(captain, name)
    const length = move && move.duration * GEARS[gear].duration
    if (move && name !== 'dash' && move.style !== 'stretch') {
      if (name === 'flurry')
        for (const [i, hit] of move.hits.entries()) {
          magic(move.style, t + Math.max(0, hit * length - 0.08), 0.67, i % 2 ? -0.22 : 0.22)
        }
      else if (name === 'slam') {
        voice('air', t, 0.5, [90, 750, 3900], 0.32, 0.17, pan)
        magic(move.style, t + Math.max(0.02, move.hits[0] * length - 0.1), 1.3, pan)
      } else magic(move.style, t + 0.01, 0.97, pan)
      return
    }
    switch (name) {
      case 'gear': {
        if (level === 4) accent('omen0', t, 0.21)
        if (level === 3) accent('totem0', t, 0.21)
        if (level === 1) {
          voice('air', t, 0.44, [1350, 235, 118], 0.34, 0.04)
          voice('sine', t, 0.32, [284, 106, 65], 0.14)
          break
        }
        const bass = level === 3 ? 52 : level === 4 ? 66 : 92
        voice('sine', t, 0.63, [bass * 4, bass, bass * 0.75], 0.43, 0.018)
        voice('air', t, 0.72, [180, 1750, 4600, 310], 0.59, 0.17, -0.16)
        const chords = level === 2 ? [6, 9, 12] : level === 3 ? [2, 3, 4] : [4, 6, 8, 12, 16]
        chords.forEach((f, j) =>
          voice(
            'triangle',
            t + 0.034 * j,
            0.51,
            [bass * f * 0.72, bass * f, bass * f * 1.012],
            0.144 / (1 + j * 0.35),
            0.059,
            (j % 2 ? 1 : -1) * 0.34
          )
        )
        if (level === 4)
          for (let k = 0; k < 6; k++)
            voice('air', t + 0.15 * k, 0.153, [5100, 1600, 230], 0.49, 0.004, k % 2 ? 0.6 : -0.6)
        break
      }
      case 'punch':
        voice('air', t, 0.25, [430, 2900 * k, 930], 0.53, 0.061, pan)
        voice('triangle', t, 0.18, [156 * k, 405 * k, 80], 0.092, 0.035, pan)
        voice('sine', t + 0.066, 0.14, [182, 47], 0.19)
        break
      case 'flurry':
        for (const [i, hit] of move.hits.entries()) {
          const at = t + Math.max(0, length * hit - 0.058)
          voice('air', at, 0.17, [680, random(2200, 3800), 550], 0.44, 0.032, i % 2 ? -0.38 : 0.38)
          voice('triangle', at + 0.022, 0.101, [random(170, 265), 86], 0.091)
        }
        break
      case 'slam':
        voice('air', t, 0.56, [176, 720, 3400], 0.45, 0.32)
        voice('triangle', t, 0.46, [64, 125, 388], 0.105, 0.31)
        break
      case 'wave':
        voice('sine', t, 0.74, [145, 52, 39, 31], 0.62, 0.006)
        voice('air', t, 0.67, [1550, 360, 95], 0.7, 0.011, 0, 0.51)
        voice('air', t + 0.027, 0.9, [510, 2500, 790], 0.23, 0.135, -0.29)
        voice('air', t + 0.046, 0.83, [510, 2100, 655], 0.21, 0.12, 0.29)
        break
      case 'dash':
        voice('air', t, 0.35, [1550, 460, 163], 0.53, 0.031, -0.28, 0.45)
        voice('air', t + 0.044, 0.24, [550, 3160, 490], 0.33, 0.058, 0.28)
        break
      case 'jump':
        voice('air', t, 0.26, [490, 1660, 3200], 0.29, 0.039)
        voice('sine', t, 0.22, [125, 265 * k, 460], 0.086, 0.029)
        break
      case 'hit': {
        const weight = level >= 16 ? 1.12 : level >= 9 ? 0.92 : 0.69
        strike = (strike + 1 + Math.floor(Math.random() * 2)) % 3
        accent('strike' + strike, t, 0.78 * weight, k * (1.3 - weight * 0.49))
        voice('sine', t, 0.21, [194 * k, 76 * k, 50], 0.39 * weight, 0.003, pan)
        voice('air', t, 0.16, [3200 * k, 650, 310], 0.29 * weight, 0.004, pan, 0.71)
        voice('triangle', t + 0.009, 0.23, [430 * k, 91, 61], 0.11 * weight, 0.004, pan)
        break
      }
      case 'round':
      case 'start': {
        const f = name === 'round' ? 658 : 878
        for (const [ratio, amp, length] of [
          [1, 0.17, 1.8],
          [2.019, 0.096, 1.2],
          [2.67, 0.062, 0.86],
          [4.1, 0.043, 0.39],
        ]) {
          voice('sine', t, length, [f * ratio], amp)
        }
        break
      }
      case 'victory':
      case 'defeat': {
        const win = name === 'victory'
        const notes = win ? [392, 523.25, 659.25, 784, 1046.5] : [392, 349.23, 311.13, 196]
        notes.forEach((f, i) => {
          const at = t + i * (win ? 0.113 : 0.181)
          const length = i === notes.length - 1 ? 1.45 : 0.62
          voice('triangle', at, length, [f * 0.99, f], 0.145, 0.017, -0.12)
          voice('sine', at + 0.011, length, [f / 2], 0.16, 0.026, 0.12)
        })
        break
      }
      case 'click':
        voice('sine', t, 0.108, [835, 465], 0.11, 0.002)
        voice('air', t, 0.052, [4200, 1350], 0.083, 0.002)
        break
    }
  }

  return {
    unlock() {
      unlocked = true
      sync()
    },
    setEnabled(value) {
      enabled = !!value
      sync()
    },
    suspend(value) {
      paused = !!value
      sync()
    },
    play,
    speak,
    speaking,
    resetLines,
    setLines(value) {
      lines = value
      if (!lines) resetLines()
    },
  }
}
