import type { Definition } from './types'
const game: Definition = {
  name: ['Dice', 'ዳይስ'],
  rtp: '99%',
  rules: [
    'Roll from 0.00 to 99.99. Choose a direction and your chance of winning.',
    'ከ0.00 እስከ 99.99 ይጣሉ። አቅጣጫና የማሸነፍ ዕድል ይምረጡ።',
  ],
  fields: [
    {
      key: 'direction',
      label: ['Direction', 'አቅጣጫ'],
      type: 'select',
      values: ['under', 'over'],
      labels: [
        ['Under', 'በታች'],
        ['Over', 'በላይ'],
      ],
      initial: 'under',
    },
    {
      key: 'chance',
      label: ['Win chance (%)', 'የድል ዕድል (%)'],
      type: 'range',
      min: 2,
      max: 98,
      initial: 50,
    },
  ],
  board(v, _active, o, t) {
    const n = v.roll ?? 50,
      chance = Number(o.chance ?? 50),
      under = o.direction !== 'over'
    return `<div class="roll-number"><small>${t('Dice roll', 'የዳይስ ውጤት')}</small><strong>${v.roll === undefined ? '••' : Number(v.roll).toFixed(2)}</strong></div>
      <div class="roll-meter" style="--pos:${n}%;--target:${under ? chance : 100 - chance}%;--left:${under ? '#ccff67' : '#3b4050'};--right:${under ? '#3b4050' : '#ccff67'}"><i></i></div>
      <div class="roll-scale"><span>0.00</span><b>${under ? '&lt;' : '≥'} ${(under ? chance : 100 - chance).toFixed(2)}</b><span>99.99</span></div>`
  },
}
export default game
