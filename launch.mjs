import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const address = 'http://127.0.0.1:4173'
async function running() {
  try {
    const res = await fetch(address + '/health', { signal: AbortSignal.timeout(600), redirect: 'error' })
    return res.ok && (await res.text()) === 'Pusula Arena'
  } catch {
    return false
  }
}
if (!(await running())) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./duel.cjs', import.meta.url))], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: '4173', PUSULA_AUTO_CLOSE: '1' },
    windowsHide: true,
    detached: true,
    stdio: 'ignore',
  })
  child.unref()
  for (let i = 0; i < 32 && !(await running()); i++) await delay(110)
}
if (!(await running())) {
  console.error('Could not start Pusula Arena. Check whether port 4173 is available.')
  process.exitCode = 1
} else console.log('Pusula Arena  ' + address)
