// These public counters contain just two numbers. No visitor IDs or request
// parameters are generated. Only the canonical game can opt into writes.
const endpoint = 'https://abacus.jasoncameron.dev/'
const namespace = 'cxkki-pusula-arena'

export async function counter(key, increment = false) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 7500)
  try {
    const response = await fetch(endpoint + (increment ? 'hit/' : 'get/') + namespace + '/' + key, {
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      keepalive: increment,
      signal: controller.signal,
    })
    if (!response.ok) throw Error('Counter unavailable')
    const { value } = await response.json()
    if (!Number.isSafeInteger(value) || value < 0) throw Error('Invalid counter')
    return value
  } finally {
    clearTimeout(timer)
  }
}
