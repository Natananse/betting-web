import { choose, coins, integer, requireRule, sample } from './math.mjs'
export const tables = {}
for (let picks = 1; picks <= 10; picks++) {
  const minHits = Math.ceil(picks / 4)
  const weights = Array.from({ length: picks + 1 }, (_, h) =>
    h < minHits ? 0 : Math.min(180, 3 ** (h - minHits)),
  )
  const mean = weights.reduce(
    (sum, w, h) => sum + (w * choose(picks, h) * choose(40 - picks, 10 - h)) / choose(40, 10),
    0,
  )
  tables[picks] = Object.freeze(weights.map((w) => (w * 0.97) / mean))
}
export default {
  rules: { tables },
  id: 'keno',
  rtp: 0.97,
  description:
    'Pick 1–10 numbers from 40. The server draws 10 different numbers and pays by the number of matches.',
  start({ bet, options, rng }) {
    const { picks } = options
    requireRule(
      Array.isArray(picks) &&
        integer(picks.length, 1, 10) &&
        picks.every((n) => integer(n, 1, 40)) &&
        new Set(picks).size === picks.length,
      'Pick 1 to 10 different numbers from 1 to 40',
    )
    const draw = sample(40, 10, rng, 1),
      hits = picks.filter((n) => draw.includes(n)),
      paytable = tables[picks.length]
    const multiplier = paytable[hits.length]
    return {
      state: {},
      view: { picks, draw, hits, paytable, multiplier },
      done: true,
      payout: coins(bet * multiplier, rng),
    }
  },
}
