import type { Definition } from './types'
import './boards.css'

const game: Definition = {
  name: ['Limbo', 'ሊምቦ'],
  rtp: '99%',
  rules: [
    'Choose a target from 1.01× to 1,000×. Reach or exceed it to collect the target multiplier.',
    'ከ1.01× እስከ 1,000× ግብ ይምረጡ። ውጤቱ ከግቡ ጋር እኩል ወይም ከዚያ በላይ ከሆነ በመረጡት ብዜት ይከፈላል።',
  ],
  fields: [
    {
      key: 'target',
      label: ['Target multiplier', 'የብዜት ግብ'],
      type: 'number',
      min: 1.01,
      max: 1000,
      step: 0.01,
      initial: 2,
    },
  ],
  board(v, _active, o, t) {
    return `<div class="gb-panel"><div class="gb-orbit"><div class="gb-orbit-core"><span class="gb-small">${t('RESULT', 'ውጤት')}</span><b class="gb-mult">${v.result === undefined ? '···' : Number(v.result).toFixed(2) + '×'}</b></div></div><div class="gb-meta">${t('Target', 'ግብ')} <b>≥ ${Number(v.target ?? o.target).toFixed(2)}×</b></div></div>`
  },
}
export default game
