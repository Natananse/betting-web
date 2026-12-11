import type { Definition } from './types'
import './boards.css'

const rank = (n: number) =>
  ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][n] ?? '·'
const game: Definition = {
  name: ['Hi-Lo', 'ከፍ ዝቅ'],
  rtp: '97%',
  fields: [],
  rules: [
    'Predict a strictly higher or lower rank. Aces are low. Ties lose. Collect after a correct call. Reaching 1,000× automatically collects.',
    'የሚቀጥለው ካርድ ከፍ ወይም ዝቅ እንደሚል ይገምቱ። ኤስ ዝቅተኛው ነው። እኩል ከወጣ ያስሸንፋል። በትክክል ከገመቱ በኋላ ይሰብስቡ። 1,000× ሲደርስ በራስ-ሰር ይሰበሰባል።',
  ],
  board(v, _active, _o, t) {
    const number = rank(v.rank),
      history: number[] = v.history ?? []
    return `<div class="gb-panel"><span class="gb-small">${t('Current rank', 'አሁን ያለው ደረጃ')}</span><div class="gb-rank"><small>${number}</small><strong>${number}</strong><small>${number}</small></div>${
      history.length > 1
        ? `<div class="gb-rank-history" aria-label="${t('Drawn ranks', 'የወጡ ደረጃዎች')}">${history
            .slice(-10)
            .map((x) => '<span>' + rank(x) + '</span>')
            .join('')}</div>`
        : ''
    }<div class="gb-meta"><span>${t('Guesses', 'ግምቶች')} <b>${Number(v.guesses ?? 0)}</b></span><span>${t('Multiplier', 'ብዜት')} <b>${Number(v.multiplier ?? 1).toFixed(2)}×</b></span></div></div>`
  },
  actions(v, t) {
    const labels: Record<string, string> = {
      higher: t('Higher', 'ከፍ') + ' ↑  ' + Number(v.higherMultiplier).toFixed(2) + '×',
      lower: t('Lower', 'ዝቅ') + ' ↓  ' + Number(v.lowerMultiplier).toFixed(2) + '×',
      cashout: t('Collect coins', 'ሳንቲሞችን ውሰድ'),
    }
    return (v.actions ?? [])
      .filter((a: string) => Object.hasOwn(labels, a))
      .map((a: string) => [a, labels[a]])
  },
}
export default game
