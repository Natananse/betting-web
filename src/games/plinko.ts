import type { Definition } from './types'
import './boards.css'

const game: Definition = {
  name: ['Plinko', 'ፕሊንኮ'],
  rtp: '97%',
  rules: [
    'Drop one chip through the pegs. The landing pocket sets the multiplier. More risk increases the rewards at the outer pockets.',
    'ቺፑን በመሰናክሎቹ መካከል ያውርዱ። ቺፑ ያረፈበት ቦታ ብዜቱን ይወስናል። ከፍተኛ ስጋት የጠርዝ ቦታዎችን ክፍያ ይጨምራል።',
  ],
  fields: [
    { key: 'rows', label: ['Rows', 'ረድፎች'], type: 'range', min: 8, max: 16, initial: 12 },
    {
      key: 'risk',
      label: ['Risk level', 'የስጋት ደረጃ'],
      type: 'select',
      values: ['low', 'medium', 'high'],
      labels: [
        ['Low', 'ዝቅተኛ'],
        ['Medium', 'መካከለኛ'],
        ['High', 'ከፍተኛ'],
      ],
      initial: 'medium',
    },
  ],
  board(v, _active, o, t) {
    const rows = Number(v.rows ?? o.rows),
      path: number[] = v.path ?? []
    const paytable = v.paytable ?? v.rules?.tables?.[rows + '/' + o.risk]
    let pos = 0
    const pegs = Array.from({ length: rows }, (_, r) => {
      const marked = pos
      if (path.length) pos += path[r]
      return `<div class="gb-pegrow" style="width:${((r + 1) / rows) * 100}%">${Array.from({ length: r + 1 }, (_, j) => `<span style="--step:${100 / (r + 1)}%" class="gb-pegcell ${path.length && j === marked ? 'mark' : ''}"><i></i></span>`).join('')}</div>`
    }).join('')
    const bins = Array.from({ length: rows + 1 }, (_, i) => {
      const multi = paytable?.[i],
        label = multi === undefined ? '·' : Number(multi).toFixed(multi >= 10 ? 0 : 1)
      return `<span class="gb-pocket ${i === v.bin ? 'won' : ''}" style="--h:${314 + (Math.abs(i - rows / 2) / rows) * 90}" title="${multi === undefined ? '' : Number(multi).toFixed(4) + '×'}">${label}</span>`
    }).join('')
    return `<div class="gb-panel"><div class="gb-pegboard" aria-hidden="true">${pegs}</div><div class="gb-pockets">${bins}</div><div class="gb-meta"><span>${t('Landing pocket', 'ያረፈበት ቦታ')} <b>${v.bin === undefined ? '—' : Number(v.bin) + 1}</b></span><span>${t('Multiplier', 'ብዜት')} <b>${v.multiplier === undefined ? '—' : Number(v.multiplier).toFixed(3) + '×'}</b></span></div></div>`
  },
}
export default game
