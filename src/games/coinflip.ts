import type { Definition } from './types'
import './boards.css'

const game: Definition = {
  name: ['Coinflip', 'ሳንቲም ውርወራ'],
  rtp: '97%',
  rules: [
    'Choose a side. Heads and tails are equally likely. A match returns 1.94× your stake.',
    'አንድ ገጽ ይምረጡ። ፊትና ጀርባ የመውጣት ዕድላቸው እኩል ነው። ከምርጫዎ ጋር ከተመሳሰለ 1.94× ይከፈላል።',
  ],
  fields: [
    {
      key: 'side',
      label: ['Your side', 'የእርስዎ ምርጫ'],
      type: 'select',
      values: ['heads', 'tails'],
      labels: [
        ['Heads', 'ፊት'],
        ['Tails', 'ጀርባ'],
      ],
      initial: 'heads',
    },
  ],
  board(v, _active, o, t) {
    const side = v.result ?? o.side,
      heads = side === 'heads'
    return `<div class="gb-panel"><span class="gb-small">${v.result ? t('Flip result', 'የውርወራ ውጤት') : t('Choose a side', 'አንድ ገጽ ይምረጡ')}</span><div class="gb-token" role="img" aria-label="${heads ? t('Heads', 'ፊት') : t('Tails', 'ጀርባ')}"><span class="gb-token-face ${heads ? 'heads' : 'tails'}">${heads ? '' : '☀'}</span></div><div class="gb-flip-sides"><span class="${heads ? 'selected' : ''}">${t('Heads', 'ፊት')}</span><span class="${heads ? '' : 'selected'}">${t('Tails', 'ጀርባ')}</span></div></div>`
  },
}
export default game
