import type { Definition, View } from './types'
import './boards.css'

const inside = ['straight', 'split', 'street', 'corner', 'sixline', 'trio', 'firstfour']
const kinds: Record<string, [string, string]> = {
  red: ['Red', 'ቀይ'],
  black: ['Black', 'ጥቁር'],
  odd: ['Odd', 'ጎዶሎ'],
  even: ['Even', 'ሙሉ'],
  low: ['Low · 1–18', 'ዝቅተኛ · 1–18'],
  high: ['High · 19–36', 'ከፍተኛ · 19–36'],
  dozen: ['Dozen', 'ደርዘን'],
  column: ['Column', 'ዓምድ'],
  straight: ['Straight · 1 number', 'አንድ ቁጥር'],
  split: ['Split · 2 numbers', 'ጥንድ · 2 ቁጥሮች'],
  street: ['Street · 3 numbers', 'ረድፍ · 3 ቁጥሮች'],
  corner: ['Corner · 4 numbers', 'ጥግ · 4 ቁጥሮች'],
  sixline: ['Six line · 6 numbers', 'ሁለት ረድፎች · 6 ቁጥሮች'],
  trio: ['Zero trio', 'ባለዜሮ ሦስትዮሽ'],
  firstfour: ['First four', 'የመጀመሪያዎቹ አራት'],
}
const numbers = {
  key: 'numbers',
  label: ['Inside numbers', 'የውስጥ ቁጥሮች'] as [string, string],
  type: 'numbers' as const,
  initial: [17],
  visible: (o: View) => inside.includes(o.type),
}
const index = {
  key: 'index',
  label: ['Group number', 'የቡድን ቁጥር'] as [string, string],
  type: 'select' as const,
  values: [1, 2, 3],
  initial: 1,
  visible: (o: View) => o.type === 'dozen' || o.type === 'column',
}
const game: Definition = {
  name: ['Roulette', 'ሩሌት'],
  rtp: '97.30%',
  rules: [
    'Choose one inside position or outside group on a single-zero table. Zero loses outside bets. For inside bets, select the numbers on the table or enter them separated by commas.',
    'ባለአንድ ዜሮ ጠረጴዛ ላይ የውስጥ ቦታ ወይም የውጪ ቡድን ይምረጡ። ዜሮ በውጪ ውርርድ ያስሸንፋል። ለውስጥ ውርርድ ቁጥሮቹን ከጠረጴዛው ይምረጡ ወይም በኮማ ለይተው ያስገቡ።',
  ],
  fields: [
    {
      key: 'type',
      label: ['Bet position', 'የውርርድ ቦታ'],
      type: 'select',
      values: Object.keys(kinds),
      labels: Object.values(kinds),
      initial: 'red',
    },
    numbers,
    index,
  ],
  board(v, _active, o, t) {
    const reds: number[] = v.rules?.red ?? [],
      chosen: number[] = inside.includes(o.type) ? (o.numbers ?? []) : []
    const cells = [0, ...Array.from({ length: 12 }, (_, i) => [i * 3 + 3, i * 3 + 2, i * 3 + 1]).flat()]
      .map((n) => {
        const klass = n === 0 ? 'green' : reds.includes(n) ? 'red' : 'black'
        return `<button ${inside.includes(o.type) ? `data-roulette-number="${n}" aria-pressed="${chosen.includes(n)}"` : 'disabled'} class="${klass} ${v.number === n ? 'landed' : ''} ${chosen.includes(n) ? 'chosen' : ''}">${n}</button>`
      })
      .join('')
    const type = Object.hasOwn(kinds, o.type) ? o.type : 'red'
    return `<div class="gb-panel"><div class="gb-wheel-disc"><b class="${['red', 'black', 'green'].includes(v.color) ? v.color : ''}">${v.number === undefined ? '·' : Number(v.number)}</b></div><div class="gb-felt">${cells}</div><div class="gb-meta"><span>${t(...kinds[type])}</span>${v.rules?.returns?.[type] ? `<span>${t('Winning return', 'የድል ክፍያ')} <b>${Number(v.rules.returns[type])}×</b></span>` : ''}</div></div>`
  },
}
export default game
