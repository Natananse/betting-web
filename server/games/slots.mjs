import { coins } from './math.mjs'
export const symbols = ['ember', 'jade', 'shell', 'bloom', 'sun', 'wild', 'scatter']
export const weights = [27, 22, 20, 16, 9, 3, 3]
export const paytable = [
  [5.41, 12.98, 38.93],
  [6.49, 19.47, 59.48],
  [8.65, 28.12, 88.67],
  [12.98, 47.58, 167.62],
  [27.03, 102.73, 421.75],
]
// Rows are indexed top to bottom. Each array selects one row on each reel.
export const paylines = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 0, 1, 2, 1],
  [1, 2, 1, 0, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 2, 0, 2, 0],
  [2, 0, 2, 0, 2],
  [0, 2, 1, 2, 0],
]
const stops = weights.flatMap((weight, index) => Array(weight).fill(index))
function bestLine(sequence) {
  let best = null
  for (let symbol = 0; symbol < 5; symbol++) {
    let count = 0
    while (count < 5 && (sequence[count] === symbol || sequence[count] === 5)) count++
    const multiplier = paytable[symbol][count - 3]
    if (multiplier && (!best || multiplier > best.multiplier))
      best = { symbol, count, multiplier }
  }
  return best
}
const lookup = Array.from({ length: 7 ** 5 }, (_, key) => {
  const sequence = Array(5)
  for (let i = 4; i >= 0; i--) {
    sequence[i] = key % 7
    key = Math.floor(key / 7)
  }
  return bestLine(sequence)
})
function spin(rng, symbols) {
  const grid = [],
    reels = [],
    lines = []
  let scatters = 0,
    multiplier = 0
  for (let r = 0; r < 5; r++) {
    const reel = [],
      names = []
    for (let h = 0; h < 3; h++) {
      const symbol = stops[rng.int(100)]
      reel.push(symbol)
      names.push(symbols[symbol])
      if (symbol === 6) scatters++
    }
    grid.push(reel)
    reels.push(names)
  }
  for (let i = 0; i < paylines.length; i++) {
    const rows = paylines[i]
    let key = 0
    for (let reel = 0; reel < 5; reel++) key = key * 7 + grid[reel][rows[reel]]
    const win = lookup[key]
    if (win) {
      lines.push({ line: i + 1, ...win, symbol: symbols[win.symbol] })
      multiplier += win.multiplier
    }
  }
  return { reels, lines, scatters, multiplier: multiplier / paylines.length }
}
// Both games share the numeric line lookup. Only the public symbol names differ.
export function createSlots(id, symbols, description) {
  const rules = {
    symbols,
    weights,
    paylines,
    paytable: Object.fromEntries(symbols.slice(0, 5).map((symbol, i) => [symbol, paytable[i]])),
    freeSpins: 8,
    minimumScatters: 3,
    retrigger: false,
  }
  return {
    id,
    rules,
    rtp: 0.960143290655199,
    description,
    start({ bet, rng }) {
      const base = spin(rng, symbols),
        bonusSpins = []
      let multiplier = base.multiplier
      if (base.scatters >= rules.minimumScatters)
        for (let i = 0; i < rules.freeSpins; i++) {
          const free = spin(rng, symbols)
          bonusSpins.push(free)
          multiplier += free.multiplier
        }
      const view = { ...base, baseMultiplier: base.multiplier, bonusSpins, multiplier }
      return { state: {}, view, done: true, payout: coins(bet * multiplier, rng) }
    },
  }
}

export default createSlots(
  'slots',
  symbols,
  'Five reels and 20 fixed paylines. Wilds substitute for regular symbols. Three scatters award eight free spins.',
)
