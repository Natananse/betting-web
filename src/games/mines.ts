import type { Definition } from './types'
import './boards.css'

const game: Definition = {
  name: ['Mines', 'ማዕድን'],
  rtp: '97%',
  rules: [
    'Choose 1–24 mines and reveal a tile. Collect after any gem. A mine ends the round.',
    'ከ1–24 ፈንጂዎች ይምረጡና ሳጥን ይክፈቱ። ዕንቁ ካገኙ በኋላ ሳንቲሞቹን መውሰድ ይችላሉ። ፈንጂ ዙሩን ያበቃል።',
  ],
  fields: [
    { key: 'mines', label: ['Mine count', 'የፈንጂዎች ብዛት'], type: 'range', min: 1, max: 24, initial: 3 },
  ],
  board(v, active, o, t) {
    const found: number[] = v.revealed ?? [],
      mines: number[] = v.minefield ?? []
    const tiles = Array.from({ length: 25 }, (_, i) => {
      const kind = found.includes(i) ? 'gem' : mines.includes(i) ? 'mine' : 'covered'
      const label =
        kind === 'gem'
          ? t('Gem', 'ዕንቁ')
          : kind === 'mine'
            ? t('Mine', 'ፈንጂ')
            : t('Covered tile', 'የተዘጋ ሳጥን')
      const symbol =
        kind === 'gem' ? '<i class="gb-gem"></i>' : kind === 'mine' ? '<i class="gb-mine"></i>' : '·'
      return `<button class="${kind} ${v.hit === i ? 'hit' : ''}" data-action="reveal" data-index="${i}" aria-label="${label} ${i + 1}" ${active && kind === 'covered' ? '' : 'disabled'}>${symbol}</button>`
    }).join('')
    return `<div class="gb-panel"><div class="gb-meta"><span><i class="gb-key"></i> ${t('Gems', 'ዕንቁዎች')} <b>${found.length}</b></span><span>${t('Mines', 'ፈንጂዎች')} <b>${Number(v.mines ?? o.mines)}</b></span><b>×${Number(v.multiplier ?? 1).toFixed(2)}</b></div><div class="gb-minegrid">${tiles}</div></div>`
  },
  actions(v, t) {
    return v.revealed?.length ? [['cashout', t('Collect coins', 'ሳንቲሞችን ውሰድ')]] : []
  },
}
export default game
