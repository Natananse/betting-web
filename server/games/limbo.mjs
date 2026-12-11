import { coins, targetHundredths } from './math.mjs'
export default {
  id: 'limbo',
  rtp: 0.97,
  description: 'Choose a target from 1.01× to 1,000×. Match or exceed it to receive the chosen payout.',
  rules: { minimum: 1.01, maximum: 1000, increment: 0.01 },
  start({ bet, options, rng }) {
    const cents = targetHundredths(options.target)
    const roll = Math.max(100, Math.min(100000, Math.floor(97 / (1 - rng.float()))))
    const win = roll >= cents,
      multiplier = win ? cents / 100 : 0
    return {
      state: {},
      view: { target: cents / 100, result: roll / 100, win, multiplier },
      done: true,
      payout: coins(bet * multiplier, rng),
    }
  },
}
