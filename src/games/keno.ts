import type { Definition } from './types'
import './boards.css'

const game: Definition = {
  name: ['Keno', 'ኬኖ'],
  rtp: '97%',
  rules: [
    'Pick 1–10 numbers from 40. Ten balls are drawn without replacement. The number of matches determines your payout.',
    'ከ40 ቁጥሮች መካከል ከ1–10 ይምረጡ። አሥር የተለያዩ ኳሶች ይወጣሉ። የተመሳሰሉት ብዛት ክፍያዎን ይወስናል።',
  ],
  fields: [
    {
      key: 'picks',
      label: ['Your picks (1–10)', 'የእርስዎ ምርጫዎች (1–10)'],
      type: 'picks',
      initial: [7, 13, 21],
    },
  ],
  board(v, _active, o, t) {
    const draw: number[] = v.draw ?? [],
      hits: number[] = v.hits ?? []
    const picks: number[] = o.picks ?? [],
      table: number[] =
        v.rules?.tables?.[picks.length] ?? (v.picks?.length === picks.length ? v.paytable : []) ?? []
    const balls = Array.from(
      { length: 10 },
      (_, i) =>
        `<span class="gb-ball ${draw[i] === undefined ? 'gb-ball-blank' : hits.includes(draw[i]) ? 'hit' : ''}">${draw[i] ?? '·'}</span>`,
    ).join('')
    const rates = table
      .map(
        (x, i) =>
          `<tr ${draw.length && hits.length === i ? 'class="gb-selected"' : ''}><td>${i}</td><td>${x.toFixed(3)}×</td></tr>`,
      )
      .join('')
    return `<div class="gb-panel"><span class="gb-small">${t('Ten-ball draw', 'የአሥር ኳሶች ዕጣ')}</span><div class="gb-balls">${balls}</div><div class="gb-meta"><span><i class="gb-key"></i> ${t('Matches', 'የተመሳሰሉ')} <b>${draw.length ? hits.length : '—'}</b></span><span>${t('Multiplier', 'ብዜት')} <b>${v.multiplier === undefined ? '—' : Number(v.multiplier).toFixed(3) + '×'}</b></span></div>${table.length ? `<details class="gb-table"><summary>${t('Paytable', 'የክፍያ ሰንጠረዥ')} · ${picks.length} ${t('picks', 'ምርጫዎች')}</summary><table><thead><tr><th>${t('Matches', 'የተመሳሰሉ')}</th><th>${t('Payout multiplier', 'የክፍያ ብዜት')}</th></tr></thead><tbody>${rates}</tbody></table></details>` : ''}</div>`
  },
}
export default game
