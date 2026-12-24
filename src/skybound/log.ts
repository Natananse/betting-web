import { dictionary, esc, format, t } from '../shell'
import { icon } from '../icons'
import type { PublicBet, Room } from './room'

export function betLog() {
  const d = dictionary()
  return `<section class="sb-log" aria-label="${t('Bets', 'ውርርዶች')}">
    <div class="sb-tabs">
      <button data-tab="live" aria-pressed="true">${t('All Bets', 'ሁሉም')}</button>
      <button data-tab="previous" aria-pressed="false">${t('Previous', 'ያለፈው')}</button>
      <button data-tab="top" aria-pressed="false">${t('Top', 'ከፍተኛ')}</button>
      <button data-tab="mine" aria-pressed="false">${t('My bets', 'ውርርዶቼ')}</button>
    </div>
    <div class="sb-summary"></div>
    <div class="sb-rows"></div>
    <footer>
      <button data-fair disabled>${icon('shield', 16)}${t('Provably Fair', 'ፍትሃዊነት')}</button>
      <a href="#/responsible" title="${d.responsible}">18+ · ${d.freeTitle}</a>
    </footer>
  </section>`
}

// Display just the outer digits of the public alias, e.g. 6**1.
function maskedPlayer(name: string) {
  const suffix = name.match(/(\d)\d\d(\d)$/)
  return suffix ? suffix[1] + '**' + suffix[2] : esc(name)
}

function coins(value: number) {
  return format(value) + (value < 1000 ? '.00' : '')
}

function betRow(bet: PublicBet | Room['history'][number] | Room['top'][number], room: Room) {
  const name = 'player' in bet ? (bet.mine ? t('You', 'እርስዎ') : maskedPlayer(bet.player)) : ''
  let owner = name
  if ('flightId' in bet) {
    const label = (name ? name + ' ' : '') + '#' + bet.flightId
    // An early cash-out is visible before the server reveals the result.
    owner = bet.flightId < room.id || room.phase === 'ended'
      ? `<button data-flight="${bet.flightId}">${label}</button>`
      : label
  }
  const payoutClass = bet.payout && bet.payout >= 1000000 ? 'sb-paid sb-large' : bet.payout ? 'sb-paid' : ''
  return `<tr class="${bet.payout ? 'sb-won' : ''}">
    <td>${owner}</td><td>${coins(bet.bet)}</td>
    <td>${bet.cashout ? bet.cashout.toFixed(2) + 'x' : ''}</td>
    <td class="${payoutClass}">${bet.payout === null ? '' : coins(bet.payout)}</td>
  </tr>`
}

export function renderLog(panel: HTMLElement, room: Room) {
  const d = dictionary()
  const tab = panel.querySelector<HTMLElement>('[aria-pressed="true"]')!.dataset.tab
  const flight = tab === 'previous' ? room.previous : room
  const personal = tab === 'mine'
  const ranked = tab === 'top'
  const entries = personal ? room.history : ranked ? room.top : flight?.bets ?? []
  const count = personal || ranked ? entries.length : flight?.betCount ?? 0
  const paid = personal || ranked ? entries.filter(b => b.payout).length : flight?.paidCount ?? 0
  const payout = personal || ranked
    ? entries.reduce((sum, b) => sum + (b.payout ?? 0), 0)
    : flight?.totalPayout ?? 0
  const title = personal ? t('Last 20 bets', 'የመጨረሻ 20 ውርርዶች')
    : ranked ? t('Top wins · Last 20 flights', 'ከፍተኛ ድሎች · የመጨረሻ 20 በረራዎች')
    : flight ? t('Flight', 'በረራ') + ' #' + flight.id : ''
  const summary = panel.querySelector<HTMLElement>('.sb-summary')!
  summary.innerHTML = `<span>${title}</span><strong>${format(payout)}.00</strong>
    <span>${format(paid)}/${format(count)} ${t('Bets', 'ውርርዶች')}</span>
    <span>${t('Total win', 'ጠቅላላ ድል')}</span>
    <progress value="${paid}" max="${Math.max(1, count)}" aria-label="${t('Cashed out', 'የተሰበሰበ')}"></progress>`
  const rows = panel.querySelector<HTMLElement>('.sb-rows')!
  const empty = personal ? d.noHistory
    : ranked ? t('No wins in recent flights.', 'በቅርብ በረራዎች ምንም ድል የለም።')
    : tab === 'previous' ? t('No bets on the previous flight.', 'ባለፈው በረራ ውርርድ የለም።')
    : t('No bets on this flight yet.', 'በዚህ በረራ እስካሁን ውርርድ የለም።')
  rows.innerHTML = `<table>
    <thead><tr><th>${personal ? t('Flight', 'በረራ') : d.name}</th>
      <th>${d.bet}</th><th aria-label="${t('Cash-out', 'መሰብሰቢያ')}">X</th><th>${t('Win', 'ድል')}</th></tr></thead>
    <tbody>${entries.map(bet => betRow(bet, room)).join('')}</tbody></table>
    ${entries.length ? '' : `<p>${empty}</p>`}`
}
