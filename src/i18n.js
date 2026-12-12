const dictionaries = __MESSAGES__
export const languages = {
  en: 'English',
  tr: 'Türkçe',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  it: 'Italiano',
  pt: 'Português (Brasil)',
  nl: 'Nederlands',
  pl: 'Polski',
  cs: 'Čeština',
  sv: 'Svenska',
  ro: 'Română',
  ru: 'Русский',
  uk: 'Українська',
  ar: 'العربية',
  ja: '日本語',
  ko: '한국어',
  zh: '简体中文',
  id: 'Bahasa Indonesia',
  vi: 'Tiếng Việt',
}
const prefix = 'pusula:'
export function read(key) {
  try {
    return localStorage.getItem(prefix + key)
  } catch {
    return null
  }
}
export function save(key, value) {
  try {
    localStorage.setItem(prefix + key, String(value))
  } catch {
    /* Storage is optional for local files. */
  }
}
let current, fmt
export function setLanguage(code, persist = true) {
  current = Object.hasOwn(languages, code) && Object.hasOwn(dictionaries, code) ? code : 'en'
  fmt = new Intl.NumberFormat(current)
  document.documentElement.lang = current
  document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr'
  document.title = t('title')
  if (persist) save('language', current)
}
export const number = (value) => fmt.format(value)
export const upper = (text) => text.toLocaleUpperCase(current)
export function t(key, values = {}) {
  const label = dictionaries[current][key] ?? dictionaries.en[key]
  if (typeof label !== 'string') throw Error('Missing translation: ' + key)
  return label.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '')
}
export function populate(select, update) {
  select.replaceChildren()
  select.setAttribute('aria-label', t('language'))
  select.title = t('language') + ' · ' + languages[current]
  for (const [code, name] of Object.entries(languages)) {
    if (!dictionaries[code]) continue
    const option = new Option(name, code, false, current === code)
    option.lang = code
    option.dir = 'auto'
    select.add(option)
  }
  select.onchange = () => {
    setLanguage(select.value)
    select.blur()
    update()
  }
}
export function difficulty(id) {
  return `<label class="row">${t('difficulty')}<select id="${id}"><option value="0.68">${t('easy')}</option><option value="1">${t('normal')}</option><option value="1.4">${t('hard')}</option></select></label>`
}
setLanguage(read('language'), false)
