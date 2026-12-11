import './style.css'
import { brandIcon, coin, icon } from './icons'
import { games, byId, originals } from './catalog'
import {
  state,
  dictionary as D,
  t,
  format,
  esc,
  navigate,
  route,
  api,
  request,
  hydrate,
  refresh,
  toast,
  setRecent,
  loadCollections,
} from './shell'

const app = document.querySelector<HTMLElement>('#app')!
const dialog = document.querySelector<HTMLDialogElement>('#modal')!
const libs = ['lobby', 'favorites', 'recent']
let filter = 'all',
  query = '',
  feature = 0,
  menu = false,
  renderId = 0,
  ageNext: (() => Promise<void> | void) | null = null
let gameCleanup: (() => void) | void
const features = ['crash', 'mines', 'dice']
const filterIcons: Record<string, string> = {
  all: 'grid',
  originals: 'gem',
  instant: 'bolt',
  table: 'cards',
  reels: 'reels',
}
const gameName = (id: string) => {
  const g = byId(id)
  return g ? (state.lang === 'am' ? g.am : g.name) : id
}
const nameOf = (key: string) => (D() as Record<string, string>)[key] || key
const clockURL = (path: string) =>
  (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + path
function navigation(id: string, symbol: string) {
  return (
    '<a href="#/' +
    id +
    '" class="nav-item ' +
    (route().split('/')[0] === id ? 'active' : '') +
    '" ' +
    (route() === id ? 'aria-current="page"' : '') +
    '>' +
    icon(symbol) +
    '<span>' +
    nameOf(id) +
    '</span></a>'
  )
}
function updateBalance() {
  const wallet = document.querySelector<HTMLElement>('#top-balance')
  if (wallet) {
    wallet.textContent = format(state.me?.balance ?? 10000)
    wallet.parentElement!.title = state.me ? D().balance : D().starting
  }
  const profile = document.querySelector<HTMLElement>('#profile-title')
  if (profile) profile.textContent = state.me?.user.name || D().guest
}
function shell() {
  const d = D()
  const side =
    '<aside class="sidebar ' +
    (menu ? 'open' : '') +
    '" id="side"><a class="brand" href="#/lobby" aria-label="eat.bet">' +
    brandIcon +
    '<span>eat<span class="brand-dot">.</span>bet</span></a><div class="side-inner"><div class="side-label">' +
    d.play +
    '</div><nav>' +
    navigation('lobby', 'pad') +
    navigation('favorites', 'heart') +
    navigation('recent', 'clock') +
    navigation('leader', 'trophy') +
    '</nav><div class="nav-rule"></div><div class="side-label">' +
    d.personal +
    '</div><nav>' +
    navigation('wallet', 'wallet') +
    navigation('verify', 'shield') +
    navigation('responsible', 'timer') +
    (state.me?.user.role === 'admin' ? navigation('admin', 'settings') : '') +
    '</nav></div><div class="side-bottom"><button class="bonus-card" data-act="bonus"><span class="bonus-art">' +
    icon('gift', 27) +
    '</span><span class="bonus-text"><strong>' +
    d.daily +
    '</strong><small>' +
    d.bonusValue +
    '</small></span>' +
    icon('right', 14) +
    '</button><div class="side-safety"><span class="age-chip">18+</span><div>' +
    d.freeTitle +
    '<small>' +
    d.noCash +
    '</small></div></div></div></aside>'
  const head =
    '<header class="topbar"><a class="mobile-brand brand" href="#/lobby" aria-label="eat.bet">' +
    brandIcon +
    '<span>eat<span class="brand-dot">.</span>bet</span></a><div class="searchbox">' +
    icon('search', 17) +
    '<input id="search" type="search" aria-label="' +
    d.search +
    '" placeholder="' +
    d.search +
    '…" value="' +
    esc(query) +
    '" autocomplete="off"><kbd>/</kbd></div><div class="top-actions"><button class="balance-pill" data-link="wallet">' +
    coin +
    '<strong id="top-balance"></strong>' +
    icon('down', 12) +
    '</button><button class="language" data-act="lang" title="' +
    d.lang +
    '" aria-label="' +
    d.lang +
    '">' +
    icon('globe', 16) +
    '<b>' +
    (state.lang === 'am' ? 'አማ' : 'EN') +
    '</b>' +
    icon('down', 11) +
    '</button><button class="profile" data-link="account" aria-label="' +
    d.account +
    '"><span class="avatar">' +
    icon('user', 16) +
    '</span><span id="profile-title"></span>' +
    icon('down', 11) +
    '</button></div></header>'
  const nav =
    '<nav class="mobile-nav">' +
    [
      ['lobby', 'pad', d.home],
      ['favorites', 'heart', d.favorites],
      ['wallet', 'wallet', d.wallet],
      ['menu', 'menu', d.menu],
    ]
      .map(
        ([k, i, s]) =>
          '<button ' +
          (k === 'menu' ? 'data-act="menu"' : 'data-link="' + k + '"') +
          ' class="' +
          (route() === k ? 'active' : '') +
          '">' +
          icon(i, 20) +
          '<small>' +
          s +
          '</small></button>',
      )
      .join('') +
    '</nav>'
  app.innerHTML =
    side +
    '<button class="scrim ' +
    (menu ? 'open' : '') +
    '" data-act="menu" aria-label="' +
    d.close +
    '"></button><div class="main-frame">' +
    head +
    '<div class="offline" ' +
    (navigator.onLine ? 'hidden' : '') +
    '>' +
    d.offline +
    '</div><main id="content"></main><footer class="foot"><span>eat<span class="brand-dot">.</span>bet</span><a href="/cover-art/" class="cover-art-link">' +
    d.coverArt +
    '</a><span>' +
    d.ageFoot +
    ' <i>·</i> ' +
    d.noCash +
    '</span></footer></div>' +
    nav
  updateBalance()
}
function banner() {
  const d = D(),
    id = features[feature],
    g = byId(id)!
  const name = state.lang === 'am' ? g.am : g.name
  return (
    '<section class="hero hero-' +
    id +
    '" aria-label="' +
    esc(name) +
    '" style="--hero:url(/art/' +
    (id === 'crash' ? 'highland-flight-hero' : id) +
    '.webp)"><div class="hero-inner"><div class="feature-tag">' +
    icon('star', 12) +
    ' ' +
    (id === 'crash' ? d.featuredCrash : d.featured) +
    '</div><h1>' +
    esc(name) +
    '</h1><p>' +
    { crash: d.crashText, mines: d.minesText, dice: d.diceText }[id] +
    '</p><button class="play-btn" data-link="game/' +
    id +
    '">' +
    icon('play', 15) +
    ' ' +
    d.playNow +
    '</button></div><div class="hero-pages">' +
    features
      .map(
        (k, i) =>
          '<button data-slide="' +
          i +
          '" class="' +
          (i === feature ? 'selected' : '') +
          '" aria-label="' +
          esc(gameName(k)) +
          '" aria-pressed="' +
          (i === feature) +
          '"></button>',
      )
      .join('') +
    '</div></section>'
  )
}
function ageStrip() {
  const d = D()
  return state.age
    ? ''
    : '<section class="age-strip"><div><span class="age-chip">18+</span><strong>' +
        d.ageTitle +
        '</strong><span>' +
        d.ageText +
        '</span></div><button data-act="age">' +
        d.confirm +
        ' ' +
        icon('right', 13) +
        '</button></section>'
}
function library() {
  const d = D(),
    p = route().split('/')[0],
    isLobby = p === 'lobby'
  const subset =
    p === 'favorites'
      ? games.filter((g) => state.favorites.has(g.id))
      : p === 'recent'
        ? state.recent.map(byId).filter((g): g is (typeof games)[number] => !!g)
        : games
  const search = query.trim().toLowerCase()
  const result = subset.filter(
    (g) =>
      (filter === 'all' || filter === g.type || (filter === 'originals' && originals.has(g.id))) &&
      (!search ||
        [g.name, g.am, g.id, nameOf(g.type), ...(g.searchTerms ?? [])]
          .join(' ')
          .toLowerCase()
          .includes(search)),
  )
  const filters = ['all', 'originals', 'instant', 'table', 'reels']
  return (
    '<section class="library"><div class="section-head"><div class="section-name"><span class="section-icon">' +
    icon(p === 'favorites' ? 'heart' : p === 'recent' ? 'clock' : 'grid', 21) +
    '</span><h2>' +
    (isLobby ? d.library : nameOf(p)) +
    '</h2></div><span class="count">' +
    result.length +
    ' ' +
    d.games +
    '</span></div><div class="filters" role="group" aria-label="' +
    d.library +
    '">' +
    filters
      .map(
        (k) =>
          '<button class="filter ' +
          (filter === k ? 'selected' : '') +
          '" data-filter="' +
          k +
          '" aria-pressed="' +
          (filter === k) +
          '">' +
          icon(filterIcons[k], 15) +
          nameOf(k) +
          '</button>',
      )
      .join('') +
    '</div>' +
    (result.length
      ? '<div class="game-grid">' +
        result
          .map(
            (g, i) =>
              '<article class="game-card" style="--card-colour:' +
              g.colour +
              '"><a href="#/game/' +
              g.id +
              '" class="card-link" aria-label="' +
              d.open +
              ' ' +
              esc(gameName(g.id)) +
              '"><span class="art-link"><img src="/art/covers/' +
              g.id +
              '.webp" srcset="/art/thumbs/' +
              g.id +
              '.webp 320w, /art/covers/' +
              g.id +
              '.webp 640w" sizes="(max-width: 540px) calc((100vw - 44px) / 3), (max-width: 760px) 155px, 180px" alt="" loading="' +
              (i < 4 ? 'eager' : 'lazy') +
              '" decoding="async" width="400" height="400"><span class="card-play">' +
              icon('play', 20) +
              '</span></span><span class="card-name">' +
              esc(gameName(g.id)) +
              '</span></a><button class="fav ' +
              (state.favorites.has(g.id) ? 'saved' : '') +
              '" data-fav="' +
              g.id +
              '" aria-label="' +
              d.favorites +
              ' · ' +
              esc(gameName(g.id)) +
              '" aria-pressed="' +
              state.favorites.has(g.id) +
              '">' +
              icon('heart', 17) +
              '</button></article>',
          )
          .join('') +
        '</div>'
      : '<div class="empty">' +
        icon(p === 'favorites' ? 'heart' : 'search', 30) +
        '<h3>' +
        d.empty +
        '</h3><p>' +
        (p === 'favorites' && !subset.length
          ? d.favEmpty
          : p === 'recent' && !subset.length
            ? d.recentEmpty
            : d.noSearch) +
        '</p><button class="sub-btn" data-act="clear">' +
        (subset.length ? d.cleared : d.home) +
        '</button></div>') +
    '</section>'
  )
}
function drawLib() {
  const el = document.getElementById('library-slot')
  if (el) el.innerHTML = library()
}
function showDialog(html: string) {
  dialog.innerHTML =
    '<button class="dialog-close" data-act="close" aria-label="' +
    D().close +
    '">' +
    icon('close', 18) +
    '</button>' +
    html
  if (!dialog.open) dialog.showModal()
}
function askAge(next?: () => Promise<void> | void) {
  ageNext = next || null
  const d = D()
  showDialog(
    '<div class="dialog-mark">18+</div><h2>' +
      d.ageModal +
      '</h2><p>' +
      d.ageDetails +
      '</p><div class="dialog-actions"><button class="primary" data-act="agree">' +
      d.confirmAge +
      '</button><button class="sub-btn" data-act="decline">' +
      d.ageDecline +
      '</button></div><div class="feedback" role="status"></div>',
  )
}
async function getSession(next: () => Promise<void> | void) {
  if (!state.age) {
    askAge(next)
    return
  }
  if (!state.me) {
    state.me = await api('/auth/guest', { ageConfirmed: true })
    await loadCollections()
    updateBalance()
  }
  await next()
}
async function render() {
  const token = ++renderId
  if (gameCleanup) {
    gameCleanup()
    gameCleanup = undefined
  }
  menu = false
  shell()
  const content = document.querySelector<HTMLElement>('#content')!,
    p = route(),
    [path, id] = p.split('/'),
    d = D()
  document.title = 'eat.bet · ' + (path === 'game' ? gameName(id) : nameOf(path))
  if (libs.includes(path)) {
    content.innerHTML =
      (path === 'lobby' ? banner() : '') + ageStrip() + '<div id="library-slot">' + library() + '</div>'
    return
  }
  if (!state.ready) {
    content.innerHTML = '<div class="panel muted">' + d.loading + '</div>'
    return
  }
  if (!state.me && !['leader', 'verify'].includes(path)) {
    content.innerHTML =
      '<div class="panel welcome"><div class="dialog-mark">18+</div><h1>' +
      d.ageModal +
      '</h1><p>' +
      d.ageDetails +
      '</p><button class="primary" data-act="age">' +
      d.confirm +
      '</button></div>'
    if (!state.age) askAge(() => render())
    else if (!navigator.onLine) content.innerHTML = '<div class="panel">' + d.offline + '</div>'
    else {
      try {
        await getSession(() => render())
      } catch (e) {
        if (token === renderId)
          content.innerHTML = '<div class="panel">' + esc((e as Error).message) + '</div>'
      }
    }
    return
  }
  if (path === 'game' && byId(id)) {
    setRecent(id)
    content.innerHTML = '<div class="panel muted">' + d.loading + '</div>'
    try {
      const m = await import('./game')
      if (renderId !== token) return
      const cleanup = await m.mountGame(content, id, {
        api,
        userId: state.me!.user.id,
        lang: state.lang,
        navigate,
        refresh,
        format,
        t,
        socketURL: clockURL,
      })
      if (renderId === token) {
        gameCleanup = cleanup
      } else if (cleanup) {
        cleanup()
      }
    } catch (e) {
      if (token === renderId)
        content.innerHTML = '<div class="panel error">' + esc((e as Error).message) + '</div>'
    }
    return
  }
  try {
    const m = await import('./panels')
    if (renderId !== token) return
    await m.mountPanel(content, path, id || '', () => render())
  } catch (e) {
    if (token === renderId)
      content.innerHTML = '<div class="panel error">' + esc((e as Error).message) + '</div>'
  }
}
function changeRoute(path: string) {
  if (!libs.includes(path)) query = ''
  filter = 'all'
  navigate(path)
}
async function action(a: string, el: HTMLElement) {
  const d = D()
  if (a === 'close' || a === 'decline') {
    dialog.close()
    ageNext = null
    if (!state.age && !libs.includes(route().split('/')[0])) navigate('lobby')
    return
  }
  if (a === 'age') {
    askAge(() => render())
    return
  }
  if (a === 'agree') {
    const button = el as HTMLButtonElement
    button.disabled = true
    try {
      state.me = await api('/auth/guest', { ageConfirmed: true })
      state.age = true
      localStorage.setItem('eat.age', '18+')
      await loadCollections()
      updateBalance()
      document.querySelector('.age-strip')?.remove()
      dialog.close()
      const next = ageNext
      ageNext = null
      if (next) await next()
      else await render()
    } catch (e) {
      const box = dialog.querySelector('.feedback')
      if (box) box.textContent = (e as Error).message
      button.disabled = false
    }
    return
  }
  if (a === 'lang') {
    showDialog(
      '<div class="dialog-mark">' +
        icon('globe', 25) +
        '</div><h2>' +
        d.lang +
        '</h2><div class="language-options">' +
        [
          ['en', 'English'],
          ['am', 'አማርኛ'],
        ]
          .map(
            ([id, s]) =>
              '<button data-language="' +
              id +
              '">' +
              s +
              (state.lang === id ? icon('check', 18) : '') +
              '</button>',
          )
          .join('') +
        '</div>',
    )
    return
  }
  if (a === 'menu') {
    menu = !menu
    document.getElementById('side')?.classList.toggle('open', menu)
    document.querySelector('.scrim')?.classList.toggle('open', menu)
    return
  }
  if (a === 'clear') {
    query = ''
    filter = 'all'
    if (!libs.includes(route()) || route() !== 'lobby') changeRoute('lobby')
    else {
      const search = document.querySelector<HTMLInputElement>('#search')
      if (search) search.value = ''
      drawLib()
    }
    return
  }
  if (a === 'bonus') {
    await getSession(async () => {
      const w = await api('/wallet')
      showDialog(
        '<div class="bonus-dialog-art">' +
          coin +
          '</div><h2>' +
          d.daily +
          '</h2><strong class="bonus-number">+' +
          format(w.dailyBonus) +
          '</strong><p>' +
          d.dailyLead +
          ' ' +
          d.noCash +
          '</p><button class="primary" data-act="claim" ' +
          (w.bonusAvailable ? '' : 'disabled') +
          '>' +
          (!w.bonusAvailable ? d.bonusTaken : d.claim) +
          '</button>',
      )
    })
    return
  }
  if (a === 'claim') {
    ;(el as HTMLButtonElement).disabled = true
    try {
      await api('/wallet/bonus', {})
      await refresh()
      dialog.close()
      toast(d.claimDone)
      if (route() === 'wallet') await render()
    } catch (e) {
      ;(el as HTMLButtonElement).disabled = false
      throw e
    }
  }
}
document.addEventListener('click', async (ev) => {
  const el = (ev.target as HTMLElement)?.closest<HTMLElement>(
    '[data-act],[data-link],[data-slide],[data-filter],[data-fav],[data-language]',
  )
  if (!el) return
  try {
    if (el.dataset.act) {
      await action(el.dataset.act, el)
      return
    }
    if (el.dataset.link) {
      changeRoute(el.dataset.link)
      return
    }
    if (el.dataset.slide !== undefined) {
      feature = Number(el.dataset.slide)
      document.querySelector('.hero')!.outerHTML = banner()
      document.querySelector<HTMLButtonElement>(`[data-slide="${feature}"]`)?.focus({ preventScroll: true })
      return
    }
    if (el.dataset.filter) {
      filter = el.dataset.filter
      drawLib()
      document.querySelector<HTMLButtonElement>('.filter.selected')?.focus({ preventScroll: true })
      return
    }
    if (el.dataset.language) {
      state.lang = el.dataset.language === 'am' ? 'am' : 'en'
      localStorage.setItem('eat.lang', state.lang)
      document.documentElement.lang = state.lang
      dialog.close()
      await render()
      return
    }
    const id = el.dataset.fav
    if (id)
      await getSession(async () => {
        const desired = !state.favorites.has(id)
        const fav = await request('/favorites/' + id, 'PUT', { favorite: desired })
        state.favorites = new Set(fav.games)
        drawLib()
        const focusTarget =
          document.querySelector<HTMLButtonElement>(`[data-fav="${id}"]`) ??
          document.querySelector<HTMLButtonElement>('.filter.selected')
        focusTarget?.focus({ preventScroll: true })
        updateBalance()
        document.querySelector('.age-strip')?.remove()
        toast(desired ? D().newFav : D().removedFav)
      })
  } catch (e) {
    toast((e as Error).message)
  }
})
document.addEventListener('input', (ev) => {
  const field = ev.target as HTMLInputElement
  if (field.id !== 'search') return
  query = field.value
  if (!libs.includes(route().split('/')[0])) {
    navigate('lobby')
    setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('#search')
      input?.focus()
      input?.setSelectionRange(query.length, query.length)
    }, 0)
  } else drawLib()
})
document.addEventListener('keydown', (ev) => {
  if (
    ev.key === '/' &&
    !dialog.open &&
    !['INPUT', 'TEXTAREA', 'SELECT'].includes((ev.target as HTMLElement).tagName)
  ) {
    ev.preventDefault()
    document.querySelector<HTMLInputElement>('#search')?.focus()
  }
  if (ev.key === 'Escape' && menu) void action('menu', document.body)
})
dialog.addEventListener('cancel', () => {
  ageNext = null
  if (!state.age && !libs.includes(route().split('/')[0])) navigate('lobby')
})
window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close()
  window.scrollTo(0, 0)
  void render()
})
window.addEventListener('account-update', updateBalance)
function onlineStatus() {
  const el = document.querySelector<HTMLElement>('.offline')
  if (el) el.hidden = navigator.onLine
}
window.addEventListener('online', onlineStatus)
window.addEventListener('offline', onlineStatus)
let heartbeatPending = false
async function heartbeat() {
  if (document.hidden || !state.me || heartbeatPending) return
  const user = state.me.user.id
  heartbeatPending = true
  try {
    const play = await api('/responsible-play', {})
    if (state.me?.user.id === user) {
      state.me.play = play
      window.dispatchEvent(new Event('play-update'))
    }
  } catch {
  } finally {
    heartbeatPending = false
  }
}
setInterval(heartbeat, 30_000)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void heartbeat()
})
document.documentElement.lang = state.lang
void render()
void hydrate().then(() => render())
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('/sw.js').catch(() => {})
