import en from './i18n/en'
import am from './i18n/am'
import { apiError } from './i18n/errors'
export type Lang = 'en' | 'am'
export type Me = {
  user: { id: string; name: string; role: string; guest: boolean }
  balance: number
  play: { elapsedSeconds: number; todaySeconds: number; limitMinutes: number | null; limited: boolean }
}
export const state: {
  lang: Lang
  me: Me | null
  ready: boolean
  favorites: Set<string>
  recent: string[]
  age: boolean
} = {
  lang: localStorage.getItem('eat.lang') === 'am' ? 'am' : 'en',
  me: null,
  ready: false,
  favorites: new Set(),
  recent: [],
  age: localStorage.getItem('eat.age') === '18+',
}
export const dictionary = () => (state.lang === 'am' ? am : en)
export const t = (eng: string, amh: string) => (state.lang === 'am' ? amh : eng)
export const format = (n: number) => Number(n).toLocaleString(state.lang === 'am' ? 'am-ET' : 'en-US')
export const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  )
export function navigate(path: string) {
  const value = path.replace(/^#?\/?/, '') || 'lobby'
  if (location.hash !== '#/' + value) location.hash = '/' + value
  else window.dispatchEvent(new HashChangeEvent('hashchange'))
}
export function route() {
  return location.hash.replace(/^#\/?/, '') || 'lobby'
}
export async function request(path: string, method: string, body?: unknown) {
  let r: Response
  try {
    r = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    throw new Error(dictionary().offline)
  }
  const payload = await r.json().catch(() => null)
  if (!r.ok) {
    const message =
      typeof payload?.error === 'string'
        ? payload.error
        : typeof payload?.message === 'string'
          ? payload.message
          : undefined
    throw Object.assign(new Error(apiError(state.lang, r.status, message, path)), { status: r.status })
  }
  if (payload === null)
    throw new Error(
      apiError(state.lang, r.status, 'The service returned an unreadable response. Please reconnect.'),
    )
  return payload
}
export const api = (path: string, body?: unknown) =>
  request(path, body === undefined ? 'GET' : 'POST', body)
let timer: ReturnType<typeof setTimeout>
export function toast(msg: string) {
  const el = document.querySelector<HTMLElement>('#toast')!
  el.textContent = msg
  el.classList.add('visible')
  clearTimeout(timer)
  timer = setTimeout(() => el.classList.remove('visible'), 3600)
}
export function elapsed(seconds: number) {
  let s = Math.max(0, Math.floor(seconds))
  return (
    (s >= 3600 ? Math.floor(s / 3600) + ':' : '') +
    String(Math.floor(s / 60) % 60).padStart(2, '0') +
    ':' +
    String(s % 60).padStart(2, '0')
  )
}
export async function refresh() {
  state.me = await api('/me')
  window.dispatchEvent(new Event('account-update'))
}
export function setRecent(id: string) {
  state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 12)
  if (state.me) localStorage.setItem('eat.recent.' + state.me.user.id, JSON.stringify(state.recent))
}
export async function loadCollections() {
  if (!state.me) return
  try {
    state.recent = JSON.parse(localStorage.getItem('eat.recent.' + state.me.user.id) || '[]')
  } catch {
    state.recent = []
  }
  const [fav, hist] = await Promise.allSettled([api('/favorites'), api('/recent')])
  if (fav.status === 'fulfilled') state.favorites = new Set(fav.value.games)
  if (hist.status === 'fulfilled')
    state.recent = [...new Set<string>([...state.recent, ...hist.value.games])]
}
export async function hydrate() {
  try {
    await refresh()
    state.age = true
    localStorage.setItem('eat.age', '18+')
    await loadCollections()
  } catch (e) {
    if (state.age && (e as any)?.status === 401) {
      try {
        state.me = await api('/auth/guest', { ageConfirmed: true })
        await loadCollections()
      } catch {}
    }
  } finally {
    state.ready = true
  }
}
