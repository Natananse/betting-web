import { coins, requireRule } from './math.mjs'
export default {
  id: 'coinflip',
  rtp: 0.97,
  description: 'Choose heads or tails. A match pays 1.94× the original stake.',
  rules: { sides: ['heads', 'tails'], multiplier: 1.94 },
  start({ bet, options, rng }) {
    const { side } = options
    requireRule(side === 'heads' || side === 'tails', 'Choose heads or tails')
    const result = rng.int(2) === 0 ? 'heads' : 'tails',
      win = side === result,
      multiplier = win ? 1.94 : 0
    return {
      state: {},
      view: { side, result, win, multiplier },
      done: true,
      payout: coins(bet * multiplier, rng),
    }
  },
}
