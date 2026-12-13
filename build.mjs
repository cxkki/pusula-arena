import { build } from 'esbuild'
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { ROSTER } from './src/roster.js'
const text = (p) => readFileSync(p, 'utf8')
// Store only the signed 16-bit samples. The browser can play the first line
// immediately, without a network request or an asynchronous audio decoder.
const calls = {}
for (const name of readdirSync('assets/performances').filter((file) => file.endsWith('.wav'))) {
  const wav = readFileSync('assets/performances/' + name)
  if (
    wav.toString('ascii', 36, 40) !== 'data' ||
    wav.readUInt32LE(24) !== 24000 ||
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.readUInt32LE(40) !== wav.length - 44
  )
    throw Error('Expected mono PCM16 24 kHz WAV: ' + name)
  calls[name.slice(0, -4)] = wav.subarray(44).toString('base64')
}
const fontCss = ['lilita-one', 'nunito-sans']
  .map((name, i) =>
    ['latin-ext', 'latin']
      .map((locale) => {
        const file =
          'node_modules/@fontsource/' +
          name +
          '/files/' +
          name +
          '-' +
          locale +
          '-' +
          (i ? 900 : 400) +
          '-normal.woff2'
        return (
          '@font-face{font-family:' +
          (i ? 'Nunito' : 'Lilita') +
          ';font-weight:' +
          (i ? 900 : 400) +
          ';font-display:swap;src:url(data:font/woff2;base64,' +
          readFileSync(file).toString('base64') +
          ') format("woff2");' +
          (locale === 'latin-ext'
            ? 'unicode-range:U+0100-024F;'
            : 'unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+0300-036F,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212;') +
          '}'
        )
      })
      .join('')
  )
  .join('')
const portraits = Object.fromEntries(
  ROSTER.map(({ id }) => {
    const file = { atlas: 'captain', kor: 'rival' }[id] || id
    return [id, 'data:image/svg+xml;base64,' + readFileSync('assets/' + file + '.svg').toString('base64')]
  })
)
const messages = Object.fromEntries(
  readdirSync('src/locales')
    .filter((n) => n.endsWith('.json'))
    .map((n) => [n.slice(0, -5), JSON.parse(text('src/locales/' + n))])
)
const js = (
  await build({
    entryPoints: ['src/game.js'],
    loader: { '.glb': 'binary', '.png': 'dataurl' },
    define: {
      __VOICE_PACK__: JSON.stringify(calls),
      __PORTRAITS__: JSON.stringify(portraits),
      __MESSAGES__: JSON.stringify(messages),
    },
    target: 'es2022',
    write: false,
    format: 'iife',
    bundle: true,
    legalComments: 'inline',
    minify: true,
  })
).outputFiles[0].text
const images = /\[asset:([a-z]+)\]/g
const html = text('src/index.html')
  .replace(
    images,
    (_, name) => 'data:image/svg+xml;base64,' + readFileSync('assets/' + name + '.svg').toString('base64')
  )
  .replace('/*STYLES*/', () => fontCss + text('src/style.css'))
  .replace('/*GAME*/', () => js.replace(/<\/script/gi, '<\\/script'))
  .replace(
    '<!--LICENSES-->',
    () =>
      '<template id="licenses">' +
      [
        'LICENSE',
        'assets/performances/CREDITS.md',
        'node_modules/three/LICENSE',
        'node_modules/peerjs/LICENSE',
        'node_modules/peerjs-js-binarypack/LICENSE',
        'node_modules/@msgpack/msgpack/LICENSE',
        'node_modules/eventemitter3/LICENSE',
        'node_modules/webrtc-adapter/LICENSE.md',
        'node_modules/sdp/LICENSE',
        'node_modules/@fontsource/lilita-one/LICENSE',
        'node_modules/@fontsource/nunito-sans/LICENSE',
      ]
        .map((p) => text(p).replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
        .join('\n\n') +
      '</template>'
  )
writeFileSync('Pusula-Arena.html', html)
mkdirSync('docs', { recursive: true })
writeFileSync('docs/index.html', html)
writeFileSync('docs/.nojekyll', '')
const statsJS = (
  await build({
    entryPoints: ['src/stats.js'],
    target: 'es2022',
    write: false,
    format: 'iife',
    bundle: true,
    minify: true,
  })
).outputFiles[0].text
const statsHTML = text('src/stats.html')
  .replace(
    images,
    (_, name) => 'data:image/svg+xml;base64,' + readFileSync('assets/' + name + '.svg').toString('base64')
  )
  .replace('/*FONTS*/', () => fontCss)
  .replace('/*STATS_APP*/', () => statsJS.replace(/<\/script/gi, '<\\/script'))
  .replace(
    '</body>',
    () =>
      '<template id="licenses">' +
      [
        'LICENSE',
        'node_modules/@fontsource/lilita-one/LICENSE',
        'node_modules/@fontsource/nunito-sans/LICENSE',
      ]
        .map((p) => text(p).replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
        .join('\n\n') +
      '</template></body>'
  )
mkdirSync('docs/stats', { recursive: true })
writeFileSync('docs/stats/index.html', statsHTML)
console.log('Pusula-Arena.html — ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
// Keep the Windows release usable on machines that have Node but no npm cache.
await build({
  entryPoints: ['server.mjs'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  define: { 'import.meta.url': 'entryUrl' },
  external: ['bufferutil', 'utf-8-validate'],
  banner: {
    js:
      '/*\n' +
      text('LICENSE') +
      '\n' +
      text('node_modules/ws/LICENSE') +
      '\n*/\nconst entryUrl=require("node:url").pathToFileURL(__filename).href;',
  },
  outfile: 'duel.cjs',
})
