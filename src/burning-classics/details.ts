import { dictionary, esc, format, state, t } from '../shell'
import type { Round, View } from '../games/types'
import { symbol, type Result } from './reels'

export function instructions(rules: View) {
  const prizes = Object.entries(rules.paytable) as [string, number[]][]
  return `<h2>${t('Paytable', 'የክፍያ ሰንጠረዥ')}</h2>
    <p>${t(
      'Your bet is split across 20 lines. Match at least three symbols from the left. Each line pays its highest match times the line bet.',
      'ውርርድዎ በ20 መስመሮች ይከፈላል። ከግራ ጀምሮ ቢያንስ ሦስት ምልክቶችን ያዛምዱ። በእያንዳንዱ መስመር ከፍተኛው ብዜት በመስመሩ ውርርድ ተባዝቶ ይከፈላል።',
    )}</p>
    <table class="bc-paytable">
      <thead><tr><th>${t('Symbol', 'ምልክት')}</th><th>3</th><th>4</th><th>5</th></tr></thead>
      <tbody>${prizes.reverse().map(([name, rates]) =>
        `<tr><th>${symbol(name)}</th>${rates.map(rate => `<td>${format(rate)}×</td>`).join('')}</tr>`,
      ).join('')}</tbody>
    </table>
    <div class="bc-special">${symbol('wild')}${t('Crowns replace fruit or sevens.', 'ዘውዶች ፍራፍሬን ወይም ሰባትን ይተካሉ።')}</div>
    <div class="bc-special">${symbol('scatter')}${t(
      'Three or more bells anywhere on a paid spin award eight free spins. Free spins cannot trigger more.',
      'በተከፈለበት ዙር ሦስት ወይም ከዚያ በላይ ደወሎች ስምንት ነጻ ዙሮችን ይሰጣሉ። ነጻ ዙሮች ተጨማሪ ነጻ ዙሮችን አይሰጡም።',
    )}</div>
    <details class="bc-lines"><summary>${t('20 paylines', '20 መስመሮች')}</summary>
      <div>${rules.paylines.map((line: number[], i: number) =>
        `<span>${i + 1}<small>${Array.from({length: 15}, (_, cell) =>
          `<i class="${line[cell % 5] === Math.floor(cell / 5) ? 'on' : ''}"></i>`,
        ).join('')}</small></span>`,
      ).join('')}</div>
    </details>
    <p>${t('Payouts round to whole coins, with the fraction giving the chance of rounding up.', 'የክፍያው ክፍልፋይ ወደ ላይ የመጠጋጋት ዕድልን ይወስናል።')}</p>
    <strong>96.01% RTP · ${dictionary().noCash}</strong>`
}

function breakdown(result: Result) {
  const rows = [result, ...result.bonusSpins].map((spin, i) => {
    const title = i ? t('Free spin', 'ነጻ ዙር') + ' ' + i : t('Base spin', 'ዋና ዙር')
    const lines = spin.lines.map(win => win.line).join(', ')
    return `<div>${title} · ${format(i ? spin.multiplier : result.baseMultiplier)}×
      ${lines ? `<small>${t('Lines', 'መስመሮች')} ${lines}</small>` : ''}</div>`
  })
  return `<details class="bc-breakdown"><summary>${t('Last spin', 'የመጨረሻ ዙር')} · ${format(result.multiplier)}×</summary>${rows.join('')}</details>`
}

export function history(rounds: Round[]) {
  const d = dictionary()
  const heading = `<h2>${d.history}</h2>`
  if (!rounds.length) return heading + `<p>${d.noHistory}</p>`
  return heading + breakdown(rounds[0].view as Result) + `<table class="bc-history">
    <thead><tr><th>${d.date}</th><th>${d.bet}</th><th>${d.payout}</th><th></th></tr></thead>
    <tbody>${rounds.slice(0, 12).map(round =>
      `<tr><td>${new Date(round.createdAt).toLocaleString(state.lang === 'am' ? 'am-ET' : 'en-GB',
        { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
        <td>${format(round.bet)}</td><td>${format(round.payout)}</td>
        <td><a href="#/verify/${esc(round.id)}">${t('Verify', 'አረጋግጥ')}</a></td></tr>`,
    ).join('')}</tbody></table>`
}
