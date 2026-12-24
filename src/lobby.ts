import './lobby.css'
import symbols from './lobby-icons.svg?url&no-inline'
import { crashRows, hotRows, lobbyCatalog, lobbyCategories, lobbyWins, popularRows, type LobbyTile } from './lobby-catalog'
import { byId } from './catalog'
import { icon } from './icons'
import { dictionary, esc, state, t } from './shell'

const categoryLabels: Record<string, [string, string]> = {
  lobby: ['Lobby', 'አዳራሽ'],
  hot: ['Hot', 'ተወዳጅ'],
  popular: ['Popular', 'በብዛት የሚጫወቱ'],
  'crash-games': ['Crash Games', 'የክራሽ ጨዋታዎች'],
  'popular-slots': ['Popular Slots', 'ተወዳጅ ስሎቶች'],
  slots: ['Slots', 'ስሎቶች'],
  'keno-and-spin': ['Keno and Spin', 'ኬኖ እና ማዞሪያ'],
  inout: ['InOut', 'InOut'],
  new: ['New', 'አዲስ'],
  originals: ['Originals', 'ኦሪጂናል'],
  endorphina: ['Endorphina', 'Endorphina'],
  'pragmatic-play': ['Pragmatic Play', 'Pragmatic Play'],
  foxi: ['Foxi', 'Foxi'],
  playson: ['Playson', 'Playson'],
  'booming-games': ['Booming Games', 'Booming Games'],
  plinko: ['Plinko', 'ፕሊንኮ'],
}
const symbolNames: Record<string, string> = {
  'popular-slots': 'slots', plinko: 'inout', endorphina: 'originals',
  'pragmatic-play': 'originals', foxi: 'originals', playson: 'originals', 'booming-games': 'originals',
}
const categoryName = (key: string) => categoryLabels[key] ? t(...categoryLabels[key]) : key
const glyph = (key: string, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${key === 'games' || key === 'help' ? 'currentColor' : 'none'}" stroke="${key === 'help' ? 'none' : 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="${symbols}#${symbolNames[key] ?? key}"/></svg>`
const displayName = (tile: LobbyTile) => (state.lang === 'am' && tile.launchId && byId(tile.launchId)?.am) || tile.title

function promoTiles() {
  return [
    { key: 'coupon', label: t('COUPON', 'ኩፖን'), eyebrow: t('BONUS', 'ጉርሻ') },
    { key: 'wheel', label: t('Spin & Win', 'አዙረው ይሸለሙ'), description: t('Spin to win rewards', 'ሽልማት ለማግኘት ያዙሩ') },
    { key: 'shamo', label: t('Shamo Giveaway', 'የሻሞ ሽልማት'), description: t('Mystery boxes · win ETB', 'የምሥጢር ሳጥኖች · ብር ያሸንፉ') },
    { key: 'crown', label: t('EXPLORER', 'ኤክስፕሎረር'), eyebrow: t('VIP CLUB', 'ቪአይፒ ክለብ') },
  ]
}

function promotions(offset: number) {
  const tiles = promoTiles()
  const cards = tiles.map((_, index) => {
    const tile = tiles[(index + offset) % tiles.length]
    const tag = tile.key === 'coupon' ? `<span class="promo-ribbon">${t('EXCLUSIVE', 'ልዩ')}</span>`
      : tile.key === 'crown' ? `<span class="promo-new">${t('NEW', 'አዲስ')}</span>` : ''
    return `<button class="promo-card" data-promo="${tile.key}">
      <img class="promo-picture" src="/lobby/promos/${tile.key}.webp" alt="">
      <span class="promo-copy">${tile.eyebrow ? `<em>${tile.eyebrow}</em>` : ''}<strong>${tile.label}</strong>${tile.description ? `<small>${tile.description}</small>` : ''}</span>${tag}
    </button>`
  }).join('')
  return cards + `<button type="button" class="promo-next" data-lobby-action="next-promo" aria-label="${t('Next promotion', 'ቀጣይ ማስታወቂያ')}">${glyph('next', 24)}</button>`
}

function wins() {
  const cards = [...lobbyWins, ...lobbyWins].map((win, i) =>
    `<button type="button" class="win-card" data-tile="${esc(win.game.id)}" ${i >= lobbyWins.length ? 'tabindex="-1" aria-hidden="true"' : `aria-label="${esc(win.game.title + ' · ' + win.player + ' · ' + win.amount)}"`}>
      <img class="win-cover" src="${esc(win.image)}" width="80" height="80" alt="">
      <span class="win-user"><i style="background:${esc(win.color)}">${esc(win.player[0].toUpperCase())}</i><span>${esc(win.player)}</span></span>
      <strong class="win-value">${esc(win.amount)}</strong></button>`).join('')
  return `<section class="wins-section" aria-labelledby="wins-title"><div class="lobby-inner">
    <h2 id="wins-title" title="${t('Sample results from the preview catalog', 'ከሙከራ ካታሎጉ የተወሰዱ የናሙና ውጤቶች')}">${t('RECENT BIG WINS', 'የቅርብ ጊዜ ትልልቅ አሸናፊዎች')}</h2>
    <div class="wins-track" tabindex="0" role="group" aria-labelledby="wins-title">${cards}</div></div></section>`
}

function categories() {
  const buttons = ['lobby', ...lobbyCategories].map(key =>
    `<button type="button" data-category="${esc(key)}" aria-pressed="${key === 'lobby'}">${glyph(key)}${esc(categoryName(key))}</button>`).join('')
  return `<nav class="category-bar" aria-label="${t('Game categories', 'የጨዋታ ምድቦች')}"><div class="lobby-wide">
    <button class="category-arrow" data-scroll="-1" aria-label="${t('Previous categories', 'ያለፉት ምድቦች')}">${glyph('back')}</button>
    <div class="category-track">${buttons}</div>
    <button class="category-arrow" data-scroll="1" aria-label="${t('More categories', 'ተጨማሪ ምድቦች')}">${glyph('next')}</button>
  </div></nav>`
}

// The Aviator listing is an alternate entry to the local Skybound room.
const launchRoute = (tile: LobbyTile) => tile.id === 'aviator' ? tile.id : tile.launchId

function tileCard(tile: LobbyTile) {
  const name = esc(displayName(tile))
  const picture = tile.launchId
    ? `src="${esc(tile.image)}" srcset="/art/thumbs/${esc(tile.launchId)}.webp 320w, ${esc(tile.image)} 640w" sizes="150px"`
    : `src="${esc(tile.image)}"`
  const face = `<span class="shelf-cover"><img ${picture} width="150" height="150" loading="lazy" decoding="async" alt="">${tile.isNew ? `<span class="new-badge">${t('NEW', 'አዲስ')}</span>` : ''}</span>
    <span class="shelf-caption">${name}</span>`
  const route = launchRoute(tile)
  if (!route) return `<article class="shelf-card"><button type="button" data-tile="${esc(tile.id)}" title="${name}">${face}</button></article>`
  const link = `<a href="#/game/${esc(route)}" title="${name}">${face}</a>`
  if (!tile.launchId) return `<article class="shelf-card">${link}</article>`
  const saved = state.favorites.has(tile.launchId)
  return `<article class="shelf-card" data-local-game="${esc(tile.launchId)}">${link}
    <button type="button" class="shelf-fav" data-fav="${esc(tile.launchId)}" aria-pressed="${saved}" aria-label="${esc(dictionary().favorites)} · ${name}">${icon('heart', 15)}</button></article>`
}

function shelf(key: string, rows: LobbyTile[][], expanded = false, title = categoryName(key)) {
  return `<section class="shelf${expanded ? ' expanded' : ''}"><div class="shelf-head"><h2>${glyph(key)}${esc(title)}</h2>
    ${expanded ? '' : `<button type="button" data-view-all="${esc(key)}">${t('View All', 'ሁሉንም ይመልከቱ')}</button>`}</div>
    <div class="shelf-track" tabindex="0" role="group" aria-label="${esc(title)}">${rows.map(row => `<div class="shelf-row">${row.map(tileCard).join('')}</div>`).join('')}</div></section>`
}

function drawerLinks() {
  const d = dictionary()
  const links = [['lobby', d.home], ['favorites', d.favorites], ['recent', d.recent], ['leader', d.leader], ['wallet', d.wallet], ['account', d.account], ['verify', d.verify], ['responsible', d.responsible]]
  if (state.me?.user.role === 'admin') links.push(['admin', d.admin])
  return links.map(([id, label]) => `<a href="#/${id}" data-drawer-link>${esc(label)}</a>`).join('')
}

type LobbyActions = {
  showDialog: (html: string) => void
  initialQuery: string
}

export function mountLobby(root: HTMLElement, actions: LobbyActions) {
  const d = dictionary()
  let selected = 'lobby'
  let search = actions.initialQuery
  let promoOffset = 0
  root.innerHTML = `<div class="lobby-shell">
    <aside class="lobby-rail" aria-label="${d.menu}">
      <button class="rail-toggle" type="button" data-lobby-action="drawer" aria-haspopup="dialog" aria-label="${d.menu}">${glyph('next', 30)}</button>
      <button type="button" class="rail-games" data-category="lobby" aria-label="${d.games}">${glyph('games', 25)}</button>
      <button type="button" class="rail-help" data-lobby-action="help" aria-label="${t('Help', 'እርዳታ')}">${glyph('help', 25)}</button>
    </aside>
    <dialog class="lobby-drawer" aria-labelledby="lobby-menu-title"><div class="drawer-head"><strong id="lobby-menu-title">${d.menu}</strong><button type="button" data-lobby-action="close-drawer" aria-label="${d.close}">${icon('close')}</button></div><nav>${drawerLinks()}</nav><button type="button" data-act="lang">${d.lang}</button></dialog>
    <main class="lobby-main">
      <div class="offline" ${navigator.onLine ? 'hidden' : ''}>${d.offline}</div>
      <div class="lobby-wide promo-strip" role="region" aria-label="${t('Promotions', 'ማስታወቂያዎች')}">${promotions(0)}</div>
      ${wins()}${categories()}
      <div class="lobby-inner catalog-body"><label class="lobby-search">${glyph('search', 32)}
        <input type="search" id="lobby-search" placeholder="${t('Find a Game', 'ጨዋታ ይፈልጉ')}" aria-label="${t('Find a Game', 'ጨዋታ ይፈልጉ')}" autocomplete="off" value="${esc(search)}"></label>
        <div id="lobby-shelves"></div>
        <footer class="lobby-tools"><a class="cover-art-link" href="/cover-art/">${d.coverArt}</a>
          <button type="button" data-act="lang">${d.lang}</button><a href="#/wallet">${d.wallet}</a><a href="#/responsible">${d.responsible}</a>
          ${state.age ? '<span>18+</span>' : `<button type="button" data-act="age">18+ · ${d.confirm}</button>`}
          <small>${t('Preview catalog · Sample wins · Play coins have no cash value.', 'የሙከራ ካታሎግ · የናሙና ውጤቶች · የጨዋታ ሳንቲሞች የገንዘብ ዋጋ የላቸውም።')}</small>
        </footer></div>
    </main><button type="button" class="lobby-support" data-lobby-action="help" aria-label="${t('Support', 'ድጋፍ')}"><img src="/lobby/support.webp" alt="" width="60" height="60"></button>
  </div>`

  const shelves = root.querySelector<HTMLElement>('#lobby-shelves')!
  const categoryTrack = root.querySelector<HTMLElement>('.category-track')!
  const drawer = root.querySelector<HTMLDialogElement>('.lobby-drawer')!
  const field = root.querySelector<HTMLInputElement>('#lobby-search')!
  function drawShelves() {
    const term = search.trim().toLocaleLowerCase()
    if (!term && selected === 'lobby') {
      shelves.innerHTML = shelf('hot', hotRows) + shelf('popular', popularRows) + shelf('crash-games', crashRows)
        + shelf('originals', [lobbyCatalog.filter(tile => tile.launchId)])
      return
    }
    const matches = lobbyCatalog.filter(tile => {
      if (selected !== 'lobby' && !tile.categories.includes(selected)) return false
      const game = tile.launchId ? byId(tile.launchId) : undefined
      return [tile.title, game?.am, ...(game?.searchTerms ?? [])].some(value => value?.toLocaleLowerCase().includes(term))
    })
    shelves.innerHTML = matches.length
      ? shelf(selected === 'lobby' ? 'search' : selected, [matches], true, selected === 'lobby' ? t('Search results', 'የፍለጋ ውጤቶች') : categoryName(selected))
      : `<div class="lobby-empty"><h2>${d.empty}</h2><p>${d.noSearch}</p><button data-category="lobby">${d.cleared}</button></div>`
  }
  function choose(key: string) {
    selected = key
    search = field.value = ''
    for (const btn of categoryTrack.querySelectorAll<HTMLButtonElement>('button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.category === key))
    }
    drawShelves()
  }
  function showTile(tile: LobbyTile) {
    const route = launchRoute(tile)
    if (route) { location.hash = '/game/' + route; return }
    const original = tile.localGameId && byId(tile.localGameId)
    const relatedLink = original
      ? `<a class="primary" href="#/game/${esc(original.id)}">${t('Play local game', 'የአካባቢ ጨዋታ ይጫወቱ')} · ${esc(state.lang === 'am' ? original.am : original.name)}</a>`
      : ''
    actions.showDialog(`<img class="lobby-dialog-cover" src="${esc(tile.image)}" width="150" height="150" alt="">
      <h2>${esc(displayName(tile))}</h2><p>${t('Game preview. Play will be available when the provider is connected.', 'የጨዋታ ቅድመ ዕይታ። አቅራቢው ሲገናኝ መጫወት ይቻላል።')}</p><div class="dialog-actions">${relatedLink}<button class="sub-btn" data-act="close">${d.close}</button></div>`)
  }
  function showPromo(key: string) {
    const tile = promoTiles().find(p => p.key === key)
    if (!tile) return
    const copy: Record<string, string> = {
      coupon: t('Visit the daily bonus to claim free play coins.', 'ነፃ የጨዋታ ሳንቲሞችን ለመቀበል የዕለቱን ጉርሻ ይመልከቱ።'),
      wheel: t('Try Prism Wheel with play coins.', 'ፕሪዝም መንኮራኩርን በጨዋታ ሳንቲሞች ይሞክሩ።'),
      shamo: t('Giveaway preview. Entries and rewards are currently unavailable.', 'የሽልማቱ ቅድመ ዕይታ። በአሁኑ ጊዜ ምዝገባ እና ሽልማቶች አይገኙም።'),
      crown: t('VIP Club preview. Membership details will appear when the provider is connected.', 'የቪአይፒ ክለብ ቅድመ ዕይታ። አቅራቢው ሲገናኝ የአባልነት ዝርዝር ይታያል።'),
    }
    const action = key === 'coupon' ? `<button class="primary" data-act="bonus">${d.daily}</button>`
      : key === 'wheel' ? `<button class="primary" data-link="game/wheel">${d.playNow}</button>`
      : `<button class="sub-btn" data-act="close">${d.close}</button>`
    actions.showDialog(`<img class="lobby-dialog-promo" src="/lobby/promos/${tile.key}.webp" alt=""><h2>${tile.label}</h2><p>${copy[key]}</p>${action}`)
  }

  function onClick(event: MouseEvent) {
    const el = (event.target as Element).closest<HTMLElement>('button,a')
    if (event.target === drawer) { drawer.close(); return }
    if (!el) return
    if (drawer.open) drawer.close()
    if (el.matches('a[href="#/lobby"]')) {
      choose('lobby')
      window.scrollTo(0, 0)
    }
    const data = el.dataset
    if (data.category || data.viewAll) {
      const clearing = el.closest('.lobby-empty') !== null
      choose(data.category || data.viewAll!)
      if (clearing) field.focus()
      if (el.classList.contains('rail-games')) window.scrollTo(0, 0)
      if (data.viewAll) {
        categoryTrack.querySelector<HTMLElement>(`[data-category="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        field.scrollIntoView({block:'start'})
        field.focus({preventScroll:true})
      }
    } else if (data.tile) {
      const tile = lobbyCatalog.find(game => game.id === data.tile)
      if (tile) showTile(tile)
    } else if (data.promo) {
      showPromo(data.promo)
    } else if (data.scroll) {
      const backwards = Number(data.scroll) < 0
      const atStart = categoryTrack.scrollLeft < 1
      const atEnd = categoryTrack.scrollLeft + categoryTrack.clientWidth >= categoryTrack.scrollWidth - 1
      const distance = Math.round(categoryTrack.clientWidth * 0.75)
      const target = backwards && atStart ? categoryTrack.scrollWidth : (!backwards && atEnd ? 0 : categoryTrack.scrollLeft + Number(data.scroll) * distance)
      categoryTrack.scrollTo({left:target, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
    } else if (data.lobbyAction === 'drawer') {
      drawer.showModal()
    } else if (data.lobbyAction === 'next-promo') {
      promoOffset = (promoOffset + 1) % promoTiles().length
      root.querySelector<HTMLElement>('.promo-strip')!.innerHTML = promotions(promoOffset)
      root.querySelector<HTMLElement>('.promo-next')!.focus({preventScroll:true})
    } else if (data.lobbyAction === 'help') {
      actions.showDialog(`<h2>${t('Help & support', 'እርዳታ እና ድጋፍ')}</h2><p>${t('Provider titles and recent wins are previews. Games in Originals are available to play with free coins.', 'የአቅራቢዎች ጨዋታዎች እና የቅርብ ጊዜ ድሎች ቅድመ ዕይታ ናቸው። ኦሪጂናል ጨዋታዎችን በነፃ ሳንቲሞች ይጫወቱ።')}</p>
        <div class="dialog-actions"><a class="sub-btn" href="#/responsible">${d.responsible}</a><a class="sub-btn" href="#/account">${d.account}</a></div>`)
    }
  }
  field.addEventListener('input', () => { search = field.value; drawShelves() })
  root.addEventListener('click', onClick)
  drawShelves()
  return {
    refreshSession() {
      drawer.querySelector('nav')!.innerHTML = drawerLinks()
      if (state.age) {
        const ageButton = root.querySelector('.lobby-tools [data-act="age"]')
        if (ageButton) ageButton.outerHTML = '<span>18+</span>'
      }
      for (const btn of shelves.querySelectorAll<HTMLButtonElement>('[data-fav]')) {
        btn.setAttribute('aria-pressed', String(state.favorites.has(btn.dataset.fav!)))
      }
    },
    destroy() {
      if (drawer.open) drawer.close()
      root.removeEventListener('click', onClick)
    },
  }
}
