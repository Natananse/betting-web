import type { Definition } from './types'
import './boards.css'

const colors = ['#514b65', '#7f5a79', '#514b65', '#5c867a', '#514b65', '#986755', '#514b65', '#89704f']
const game: Definition = {
  name: ['Wheel', 'ጎማ'],
  rtp: '97%',
  fields: [],
  rules: [
    'Spin the wheel. Its 20 equal sectors pay the marked multiplier.',
    'ጎማውን ያሽከርክሩ። 20 እኩል ክፍሎቹ የተጻፈባቸውን ብዜት ይከፍላሉ።',
  ],
  board(v, _active, _o, t) {
    const segments: number[] = v.segments ?? v.rules?.segments ?? []
    const index = Number(v.index ?? 0),
      size = 360 / (segments.length || 1)
    const colorStops = segments
      .map(
        (_, i) =>
          colors[i % colors.length] +
          ' ' +
          i * size +
          'deg ' +
          ((i + 1) * size - 0.4) +
          'deg,#998779 ' +
          ((i + 1) * size - 0.4) +
          'deg ' +
          (i + 1) * size +
          'deg',
      )
      .join(',')
    const labels = segments
      .map((num, i) => {
        const radians = ((i - index) * size * Math.PI) / 180
        return `<span style="left:${50 + 39 * Math.sin(radians)}%;top:${50 - 39 * Math.cos(radians)}%">${num}×</span>`
      })
      .join('')
    return `<div class="gb-panel"><div class="gb-prizewheel" style="background:${colorStops ? `conic-gradient(from ${-(index + 0.5) * size}deg,${colorStops})` : '#514b65'}">${labels}<b>${v.multiplier === undefined ? '✦' : Number(v.multiplier) + '×'}</b></div><div class="gb-meta"><span>${t('Landed sector', 'ያረፈበት ክፍል')} <b>${v.index === undefined ? '—' : index + 1}</b></span><span>${t('Sectors', 'ክፍሎች')} <b>20</b></span></div></div>`
  },
}
export default game
