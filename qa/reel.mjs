import { chromium } from 'playwright'
import { build } from 'esbuild'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const calls = {}
for (const name of readdirSync('assets/performances').filter((s) => s.endsWith('.wav'))) {
  calls[name.slice(0, -4)] = readFileSync('assets/performances/' + name)
    .subarray(44)
    .toString('base64')
}
const code = (
  await build({
    entryPoints: ['qa/reel-scene.mjs'],
    bundle: true,
    format: 'iife',
    write: false,
    loader: { '.glb': 'binary', '.png': 'dataurl' },
    define: { __VOICE_PACK__: JSON.stringify(calls) },
  })
).outputFiles[0].text
const dir = mkdtempSync(join(tmpdir(), 'pusula-preview-'))
const video = join(dir, 'video.mp4'),
  audio = join(dir, 'mix.raw')
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--num-raster-threads=2'],
})
let proc
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (err) => console.error(err))
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await p.setContent(
    '<canvas></canvas><div id="hits"></div><div id="tags"></div><div id="error" hidden></div>'
  )
  await p.addScriptTag({ content: code })
  await p.waitForTimeout(380)
  proc = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-threads',
      '2',
      '-f',
      'image2pipe',
      '-framerate',
      '30',
      '-c:v',
      'mjpeg',
      '-i',
      '-',
      '-vf',
      'fade=t=out:st=14.62:d=0.38,format=yuv420p',
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-preset',
      'veryfast',
      '-crf',
      '17',
      video,
    ],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] }
  )
  const finished = once(proc, 'exit')
  for (let i = 0; i < 450; i++) {
    const jpeg = Buffer.from(await p.evaluate((n) => window.frame(n), i), 'base64')
    if (!proc.stdin.write(jpeg)) await once(proc.stdin, 'drain')
    if (i % 90 === 0) console.log(i, '/ 450')
  }
  proc.stdin.end()
  writeFileSync(audio, Buffer.from(await p.evaluate(() => window.mix()), 'base64'))
  if ((await finished)[0] !== 0) throw Error('Video encoding failed')
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      video,
      '-f',
      's16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      audio,
      '-c:v',
      'copy',
      '-af',
      'afade=t=out:st=14.6:d=0.4',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      'Pusula-Arena.mp4',
    ],
    { windowsHide: true }
  )
} finally {
  await browser.close()
  if (proc && proc.exitCode === null) proc.kill()
  rmSync(dir, { recursive: true, force: true })
}
