import { choose, coins, integer, requireRule } from './math.mjs'
const factors = { low: 1.35, medium: 1.95, high: 3.25 }
const tables = new Map()
for (let rows = 8; rows <= 16; rows++)
  for (const [risk, factor] of Object.entries(factors)) {
    const weights = Array.from({ length: rows + 1 }, (_, i) => factor ** Math.abs(i - rows / 2))
    const mean = weights.reduce((sum, w, i) => sum + (w * choose(rows, i)) / 2 ** rows, 0)
    tables.set(`${rows}/${risk}`, Object.freeze(weights.map((w) => (0.97 * w) / mean)))
  }
export default {
  rules: { tables: Object.fromEntries(tables) },
  id: 'plinko',
  rtp: 0.97,
  description:
    'Drop a chip through 8–16 rows. Risk changes the relative prizes of central and outer pockets.',
  start({ bet, options, rng }) {
    const { risk, rows } = options
    requireRule(
      integer(rows, 8, 16) && typeof risk === 'string' && Object.hasOwn(factors, risk),
      'Choose 8 to 16 rows and a risk level',
    )
    const paytable = tables.get(`${rows}/${risk}`),
      path = []
    let bin = 0
    for (let i = 0; i < rows; i++) {
      const direction = rng.int(2)
      path.push(direction)
      bin += direction
    }
    const multiplier = paytable[bin]
    return {
      state: {},
      view: { rows, risk, path, bin, paytable, multiplier },
      done: true,
      payout: coins(bet * multiplier, rng),
    }
  },
}
