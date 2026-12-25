import { icon } from '../icons'
import { dictionary, esc, format, state, t } from '../shell'
import type { PublicBet, Room, Rules, Ticket } from './room'

export type Section = 'game' | 'history' | 'results' | 'rates'
export type Filter = 'all' | 'mine' | 'bets'

export function sidebar() {
  const help = t('How to play', 'አጨዋወት')
  const pay = t('Paytable', 'የክፍያ ሰንጠረዥ')
  return `<aside class="bi-side">
    <div class="bi-account"><a href="#/wallet" title="${dictionary().balance}"><b data-coins></b> ${dictionary().coins}</a>
      <span data-round></span>
      <button data-help title="${help}" aria-label="${help}">${icon('menu', 25)}</button>
    </div>
    <nav class="bi-tabs" aria-label="${t('Ticket options', 'የትኬት አማራጮች')}">
      <button data-section="game">${icon('play', 23)}${t('Game', 'ጨዋታ')}</button>
      <button data-section="history">${icon('history', 23)}${t('History', 'ታሪክ')}</button>
      <button data-section="results">${icon('check', 23)}${t('Results', 'ውጤቶች')}</button>
      <button data-section="rates" aria-label="${pay}" title="${pay}"><span class="bi-chart"></span></button>
    </nav>
    <progress class="bi-progress" max="20" value="0" aria-label="${t('Round progress','የዙሩ ሂደት')}"></progress>
    <div class="bi-filters">
      <button data-filter="all">${t('All', 'ሁሉም')} <span></span></button>
      <button data-filter="mine">${t('My Tickets', 'ትኬቶቼ')} <span></span></button>
      <button data-filter="bets">${t('My Bets', 'ውርርዶቼ')} <span></span></button>
    </div>
    <div class="bi-feed"></div>
  </aside>`
}

function slots(picks: number[], draw: number[]) {
  return `<div class="bi-slots">${Array.from({length: 10}, (_, i) =>
    `<span class="${draw.includes(picks[i]) ? 'bi-hit' : ''}">${picks[i] ?? ''}</span>`,
  ).join('')}</div>`
}

function ticket(item: Ticket | PublicBet, draw: number[], cancel = false) {
  const isPublic = 'player' in item
  const own = !isPublic || item.mine
  const avatar = isPublic ? item.avatar : Number(state.me!.user.name.slice(-4)) % 6
  const name = own ? t('You', 'እርስዎ') : esc(item.player)
  const heading = isPublic ? name : `${name} · #${item.roundId}`
  const status = item.payout === null
    ? `<span class="bi-wait">${t('Waiting', 'በመጠበቅ ላይ')}</span>`
    : `<span class="${item.payout ? 'bi-paid' : ''}">${dictionary().payout} ${format(item.payout)}</span>`
  return `<article class="bi-ticket">
    <div><img alt="" src="/art/bingo/avatar-${avatar}.webp">${heading}
      ${cancel && !isPublic ? `<button data-cancel-ticket="${esc(item.id)}">${t('Cancel', 'ሰርዝ')}</button>` : ''}
      ${!isPublic && item.payout !== null ? `<a href="#/verify/bingo-${item.roundId}">${t('Verify', 'አረጋግጥ')} ${icon('shield', 15)}</a>` : ''}
    </div>
    ${slots(item.picks, draw)}
    <footer><span>${dictionary().bet} ${format(item.bet)}</span>${status}</footer>
  </article>`
}

function rateRows(rules: Rules, size: number) {
  return rules.tables[size].map((rate, hits) =>
    `<div><span>${hits}</span><b>${rate ? format(rate) + '×' : '0'}</b></div>`,
  ).join('')
}

function draft(picks: number[], rules: Rules) {
  const label = t('Your ticket', 'የእርስዎ ትኬት')
  return `<div class="bi-draft">
    <div>${icon('cards', 21)} ${label}<strong>${picks.length} / 10</strong></div>
    ${slots(picks, [])}
    <p>${t('Choose 1–10 numbers or use Quick pick. Each round draws 20 balls.', 'ከ1–10 ቁጥሮች ይምረጡ ወይም ፈጣን ምርጫን ይጠቀሙ። በየዙሩ 20 ኳሶች ይወጣሉ።')}</p>
    ${picks.length ? rates(rules, picks.length) : ''}
  </div>`
}

function rates(rules: Rules, size: number) {
  return `<div class="bi-rates">
    <header><span>${t('Matches', 'ተዛማጆች')}</span><span>${t('Multiplier', 'ብዜት')}</span></header>
    ${rateRows(rules, size)}
  </div>`
}

function archive(room: Room, list: Ticket[]) {
  return list.map(item => ticket(item, room.recent.find(r => r.id === item.roundId)?.draw ?? [])).join('')
    || `<p class="bi-empty">${dictionary().noHistory}</p>`
}

function feed(room: Room, rules: Rules, section: Section, filter: Filter, picks: number[], size: number) {
  if (section === 'rates') return `<div class="bi-rates-panel">
    <h2>${t('Paytable', 'የክፍያ ሰንጠረዥ')}</h2>
    <p>${t('Numbers per ticket', 'በትኬት የሚመረጡ ቁጥሮች')}</p>
    <div class="bi-sizes">${Object.keys(rules.tables).map(key =>
      `<button data-size="${key}" aria-pressed="${Number(key) === size}">${key}</button>`,
    ).join('')}</div>${rates(rules, size)}
    <p>${t('Rates are rounded for display. Payouts include the stake.', 'ብዜቶች ለዕይታ ተጠጋግተዋል። ክፍያዎች ውርርዱን ያካትታሉ።')}</p>
    ${room.recent.length >= 5 ? `<p>${t('In the last', 'ባለፉት')} ${room.recent.length} ${t('draws', 'ዕጣዎች')}</p>
      <p class="bi-more">${t('Most frequent', 'ብዙ ጊዜ የወጡ')}</p>
      <p class="bi-less">${t('Least frequent', 'ጥቂት ጊዜ የወጡ')}</p>
      <p>${t('Past draws do not change the odds.', 'ያለፉ ዕጣዎች ዕድሉን አይቀይሩም።')}</p>` : ''}
  </div>`
  if (section === 'results') return room.recent.map(result => `<article class="bi-result">
    <header>#${result.id}<a href="#/verify/bingo-${result.id}">${icon('shield', 16)} ${dictionary().check}</a></header>
    <div>${result.draw.map(n => `<b>${n}</b>`).join('')}</div>
  </article>`).join('') || `<p class="bi-empty">${t('Results appear after the first draw.', 'ከመጀመሪያው ዕጣ በኋላ ውጤቶች ይታያሉ።')}</p>`
  if (section === 'history') return archive(room, room.history)
  if (filter === 'bets') {
    const stake = room.mine.reduce((sum, item) => sum + item.bet, 0)
    return `<div class="bi-round-summary">${t('Total bet', 'ጠቅላላ ውርርድ')} <b>${format(stake)} ${dictionary().coinUnit}</b></div>` +
      (room.mine.map(item => `<article class="bi-ticket">
        <div>${dictionary().bet} ${format(item.bet)} · ${item.picks.filter(n => room.draw.includes(n)).length} / ${item.picks.length} ${t('matches', 'ተዛማጆች')}</div>
        ${slots(item.picks, room.draw)}
        ${rates(rules, item.picks.length)}
      </article>`).join('') || draft(picks, rules))
  }
  if (filter === 'mine') return room.mine.map(item => ticket(item, room.draw, room.phase === 'betting')).join('') || draft(picks, rules)
  return room.bets.map(item => ticket(item, room.draw)).join('') || draft(picks, rules)
}

const lastFeed = new WeakMap<HTMLElement, string>()

export function renderSidebar(side: HTMLElement, room: Room, rules: Rules, section: Section,
    filter: Filter, picks: number[], size: number, locked: boolean) {
  side.querySelector('[data-round]')!.textContent = 'ID: ' + room.id
  side.querySelector('[data-coins]')!.textContent = format(room.balance)
  side.querySelector('progress')!.value = room.phase === 'betting'
    ? 20 - Math.ceil((room.startsAt - room.now) / 1000) : room.draw.length
  side.querySelectorAll('button[data-section]').forEach(b =>
    b.setAttribute('aria-pressed', String(b.getAttribute('data-section') === section)))
  side.querySelector<HTMLElement>('.bi-filters')!.hidden = section !== 'game'
  side.querySelectorAll('button[data-filter]').forEach(b => {
    const key = b.getAttribute('data-filter')
    b.setAttribute('aria-pressed', String(key === filter))
    b.querySelector('span')!.textContent = String(key === 'all' ? room.betCount : room.mine.length)
  })
  const panel = side.querySelector<HTMLElement>('.bi-feed')!
  const html = feed(room, rules, section, filter, picks, size)
  if (lastFeed.get(panel) !== html) {
    lastFeed.set(panel, html)
    const previous = panel.scrollTop
    panel.innerHTML = html
    panel.scrollTop = previous
  }
  panel.querySelectorAll<HTMLButtonElement>('[data-cancel-ticket]').forEach(b => b.disabled = locked)
}

export function help(room?: Room) {
  return `<h2>${t('How to play Bingo', 'ቢንጎን እንዴት መጫወት ይቻላል')}</h2><p>${t(
    'Pick 1–10 numbers from 80. Quick pick chooses five for you. Place up to five tickets of 1–10,000 play coins each before the countdown ends. Cancel under My Tickets before the draw for a full refund.',
    'ከ80 ቁጥሮች ውስጥ ከ1 እስከ 10 ይምረጡ። ፈጣን ምርጫ አምስት ይመርጣል። ጊዜው ሳያልቅ እያንዳንዳቸው ከ1–10,000 ሳንቲሞች የሆኑ እስከ አምስት ትኬቶች ያስገቡ። ዕጣው ከመውጣቱ በፊት በትኬቶቼ ሥር ከሰረዙ ሙሉው ይመለሳል።',
  )}</p><p>${t(
    'Everyone shares the same 20 balls. Green marks show matches. The paytable lists the multiplier for each match count. A fractional payout rounds up with probability equal to its fraction. Check previous draws under Results.',
    'ሁሉም ተጫዋቾች ተመሳሳይ 20 ኳሶችን ያያሉ። አረንጓዴ ምልክቶች ተዛማጆችን ያሳያሉ። የክፍያ ሰንጠረዡ ብዜቱን ያሳያል። የክፍያው ክፍልፋይ ወደ ላይ የመጠጋጋት ዕድልን ይወስናል። ያለፉትን ዕጣዎች በውጤቶች ስር ይመልከቱ።',
  )}</p>${room ? `<p>#${room.id} · ${dictionary().hash}<code class="bi-hash">${esc(room.hash)}</code></p>` : ''}
    <strong>97% RTP · ${dictionary().noCash}</strong>`
}
