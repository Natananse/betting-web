import { dictionary, esc, format, state, t } from '../shell'
import type { Round, View } from '../games/types'
import { landed, sector, type Result } from './machine'

export function instructions(rules: View) {
  const { divisor, weights, respins, respinChance, jackpots, maxInitial } = rules
  const total = weights.reduce((sum: number, [, count]: [unknown, number]) => sum + count, 0)
  return `<h2>${t('Paytable', 'የክፍያ ሰንጠረዥ')}</h2>
    <p>${t(
      `Each spin lands 1–${maxInitial} coins. Add their numbers, multiply by the wheel, then multiply by 1/${divisor} of your bet. All 12 wheel sections are equally likely.`,
      `በአንድ ዙር ከ1 እስከ ${maxInitial} ሳንቲሞች ይወድቃሉ። ቁጥሮቻቸውን ደምረው በመንኮራኩሩ ብዜትና በውርርድዎ 1/${divisor} ያባዙ። ሁሉም 12 ክፍሎች እኩል ዕድል አላቸው።`,
    )}</p>
    <p><b>${t('Example', 'ምሳሌ')}</b> · ${t('Bet 100, land 2 and 4, spin 3×.', '100 ሲወራረዱ 2 እና 4 ወድቀው መንኮራኩሩ 3× ቢሆን።')}
      <br>(2 + 4) × 3 × (100 ÷ ${divisor}) = ${1800 / divisor}</p>
    <p><b>HOLD</b> · ${t(
      `Keep every coin at 1× and get ${respins} free respins. Each has a ${100 * respinChance}% chance to add a coin and reset the count. Stop after ${respins} misses in a row or when all boards are full.`,
      `ሳንቲሞችዎን በ1× ይዘው ${respins} ነጻ ዙሮችን ያገኛሉ። በየዙሩ ሳንቲም የመጨመር ዕድል ${100 * respinChance}% ነው። ሳንቲም ሲጨመር ቆጠራው እንደገና ይጀምራል። ${respins} ተከታታይ ዙሮች ያለ ሳንቲም ሲያልፉ ወይም ሰሌዳዎቹ ሲሞሉ ጉርሻው ያበቃል።`,
    )}</p>
    <p>${t('Jackpots pay separately on your full bet, regardless of the wheel.', 'ጃክፖቶች ከመንኮራኩሩ ውጤት ተለይተው በሙሉ ውርርድዎ ይከፈላሉ።')}
      <br><b>Mini ${jackpots.mini}× · Major ${jackpots.major}× · Grand ${jackpots.grand}×</b></p>
    <details class="bf-odds"><summary>${t('Chance per coin', 'የእያንዳንዱ ሳንቲም ዕድል')}</summary>
      <table class="bf-table"><tbody>${weights.map(([value, count]: [string | number, number]) =>
        `<tr><th>${esc(value)}</th><td>${Number((count * 100 / total).toFixed(5))}%</td></tr>`,
      ).join('')}</tbody></table>
    </details>
    <p>${t('Payouts round to whole coins. The fractional part is the chance of rounding up.', 'የክፍያው ክፍልፋይ ወደ ላይ የመጠጋጋት ዕድልን ይወስናል።')}</p>
    <strong>96% RTP · ${dictionary().noCash}</strong>`
}

export function history(rounds: Round[], rules: View) {
  const d = dictionary()
  const heading = `<h2>${d.history}</h2>`
  if (!rounds.length) return heading + `<p>${d.noHistory}</p>`
  const date = new Intl.DateTimeFormat(state.lang === 'am' ? 'am-ET' : 'en-GB',
    { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  return heading + `<table class="bf-table">
    <thead><tr><th>${d.date}</th><th>${d.bet}</th><th>${d.payout}</th><th></th></tr></thead>
    <tbody>${rounds.slice(0, 12).map(round => {
      const result = round.view as Result
      return `<tr><td>${date.format(round.createdAt)}</td><td>${format(round.bet)}</td><td>${format(round.payout)}</td>
        <td><a href="#/verify/${esc(round.id)}">${t('Verify', 'አረጋግጥ')}</a></td></tr>
        <tr><td colspan="4">${esc(sector(result, rules))} · ${landed(result).map(c => esc(c.value)).join(' + ')}
        · ${format(result.multiplier)}× ${t('total', 'ጠቅላላ')}</td></tr>`
    }).join('')}</tbody></table>`
}
