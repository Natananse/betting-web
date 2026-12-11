import type { Definition, Translate, View } from './types'
import './boards.css'

const glyphs: Record<string, string> = {
  ember: '♦',
  jade: '⬢',
  shell: '◉',
  bloom: '✿',
  sun: '☀',
  wild: '✦',
  scatter: '★',
}
const labels: Record<string, [string, string]> = {
  ember: ['Ember', 'ፍም'],
  jade: ['Jade', 'አረንጓዴ ዕንቁ'],
  shell: ['Shell', 'ቅርፊት'],
  bloom: ['Bloom', 'አበባ'],
  sun: ['Sun', 'ፀሐይ'],
  wild: ['Wild', 'ተተኪ'],
  scatter: ['Scatter', 'ኮከብ'],
}
const preview = [
  ['jade', 'bloom', 'shell'],
  ['shell', 'sun', 'ember'],
  ['ember', 'wild', 'jade'],
  ['sun', 'bloom', 'scatter'],
  ['jade', 'ember', 'shell'],
]
function reels(spin: View, lines: number[][], t: Translate) {
  const cols: string[][] = spin.reels ?? preview
  const winning: Set<string> = new Set()
  for (const win of spin.lines ?? []) {
    lines[win.line - 1]?.slice(0, win.count).forEach((row, col) => winning.add(col + '-' + row))
  }
  return `<div class="gb-reels">${cols
    .map(
      (col, ci) =>
        `<div class="gb-reel">${col
          .map((s, ri) => {
            const name = Object.hasOwn(labels, s) ? s : 'shell'
            return `<span class="gb-slotcell ${winning.has(ci + '-' + ri) ? 'lit' : ''}" title="${t(...labels[name])}"><i role="img" aria-label="${t(...labels[name])}" class="gb-symbol ${name}">${glyphs[name]}</i></span>`
          })
          .join('')}</div>`,
    )
    .join('')}</div>`
}
const game: Definition = {
  name: ['Slots', 'ስሎትስ'],
  rtp: '96.01%',
  fields: [],
  rules: [
    'Five reels, three rows and 20 fixed paylines. Match 3–5 from the left. Wilds substitute for regular symbols. Three or more scatters award eight free spins with no retriggers.',
    'አምስት ሽክርክሪቶች፣ ሦስት ረድፎችና 20 የክፍያ መስመሮች። ከግራ 3–5 ምልክቶች ያዛምዱ። ተተኪው ማንኛውንም ተራ ምልክት ይወክላል። ሦስትና ከዚያ በላይ ኮከቦች ስምንት ነፃ ዙሮችን ይሰጣሉ። ነፃ ዙሮች ተጨማሪ ነፃ ዙር አይከፍቱም።',
  ],
  board(v, _active, _o, t) {
    const lines: number[][] = v.rules?.paylines ?? []
    const paytable: Record<string, number[]> = v.rules?.paytable ?? {}
    const payouts = Object.entries(paytable)
      .map(
        ([s, pays]) =>
          `<tr><td>${labels[s] ? t(...labels[s]) : '—'}</td>${pays.map((x) => `<td>${Number(x).toFixed(2)}×</td>`).join('')}</tr>`,
      )
      .join('')
    const diagram = lines
      .map(
        (rows, i) =>
          `<span class="gb-line" title="${t('Payline', 'የክፍያ መስመር')} ${i + 1}">${Array.from({ length: 15 }, (_, j) => `<i class="${rows[j % 5] === Math.floor(j / 5) ? 'on' : ''}"></i>`).join('')}</span>`,
      )
      .join('')
    const bonus: View[] = v.bonusSpins ?? []
    return `<div class="gb-panel">${reels(v, lines, t)}<div class="gb-meta"><span>${t('Winning lines', 'አሸናፊ መስመሮች')} <b>${v.lines?.length ?? '—'}</b></span><span>${t('Total multiplier', 'ጠቅላላ ብዜት')} <b>${v.multiplier === undefined ? '—' : Number(v.multiplier).toFixed(2) + '×'}</b></span></div>${bonus.length ? `<details class="gb-table"><summary>${t('Free-spin results', 'የነፃ ዙሮች ውጤት')} · ${bonus.length}</summary><div class="gb-bonus">${bonus.map((s, i) => `<strong>${i + 1} · ${Number(s.multiplier).toFixed(2)}×</strong>${reels(s, lines, t)}`).join('')}</div></details>` : ''}${payouts ? `<details class="gb-table gb-slottable"><summary>${t('Paytable and 20 paylines', 'የክፍያ ሰንጠረዥና 20 መስመሮች')}</summary><p class="gb-small">${t('Multipliers apply to one line, using 1/20 of the bet.', 'ብዜቶች ለአንድ መስመር ብቻ ናቸው። አንዱ መስመር ከውርርዱ 1/20 ይጠቀማል።')}</p><table><thead><tr><th>${t('Symbol', 'ምልክት')}</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>${payouts}</tbody></table><div class="gb-lines">${diagram}</div></details>` : ''}</div>`
  },
}
export default game
