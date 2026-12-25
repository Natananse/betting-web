import { coins as roundCoins } from './math.mjs'

const segments = [1, 2, 5, 'hold', 1, 3, 2, 4, 1, 3, 'hold', 2]
const jackpots = { mini: 25, major: 100, grand: 1000 }
const weights = [
  [2, 507126],
  [4, 246312],
  [6, 120000],
  [8, 60000],
  [10, 32000],
  [12, 16000],
  [14, 8000],
  [16, 4000],
  [20, 3000],
  [24, 2000],
  [30, 1000],
  ['mini', 511],
  ['major', 50],
  ['grand', 1],
]
const totalWeight = weights.reduce((sum, [, weight]) => sum + weight, 0)
const divisor = 20,
  maxInitial = 3,
  respins = 3,
  respinOdds = 4
// Four 5×3 boards in reading order. Cells on each board run left to right, then down.
const cells = Array.from({ length: 60 }, (_, i) => i)

function drawCoin(empty, rng) {
  const index = rng.int(empty.length)
  const cell = empty[index]
  empty[index] = empty[empty.length - 1]
  empty.pop()
  let stop = rng.int(totalWeight)
  for (const [value, weight] of weights) {
    if (stop < weight) return { cell, value }
    stop -= weight
  }
}

export default {
  id: 'buffalo',
  rtp: 0.96,
  description:
    'Each regular coin pays its number × 1/20 of your stake. The wheel multiplies their sum. HOLD pays 1× and gives three respins. Each has a 25% chance to add a coin and reset the counter. The bonus ends after three consecutive misses or when all 60 cells fill. Jackpots pay separately on the full stake.',
  rules: {
    segments,
    jackpots,
    weights,
    divisor,
    cells: cells.length,
    maxInitial,
    respins,
    respinChance: 1 / respinOdds,
  },
  start({ bet, rng }) {
    const index = rng.int(segments.length),
      segment = segments[index],
      empty = cells.slice(),
      initial = 1 + rng.int(maxInitial)
    let regular = 0,
      jackpot = 0
    function reveal() {
      const coin = drawCoin(empty, rng)
      if (typeof coin.value === 'number') regular += coin.value
      else jackpot += jackpots[coin.value]
      return coin
    }
    const coins = Array.from({ length: initial }, reveal)
    const bonus = []
    let remaining = segment === 'hold' ? respins : 0
    while (remaining > 0) {
      const coin = rng.int(respinOdds) === 0 ? reveal() : null
      remaining = coin ? (empty.length ? respins : 0) : remaining - 1
      bonus.push({ coin, remaining })
    }
    const factor = segment === 'hold' ? 1 : segment
    const units = regular * factor + jackpot * divisor
    return {
      state: {},
      view: { index, coins, respins: bonus, multiplier: units / divisor },
      done: true,
      payout: roundCoins((bet * units) / divisor, rng),
    }
  },
}
