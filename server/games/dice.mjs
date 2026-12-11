import { failure } from '../wallet.mjs'
export default {
  id: 'dice',
  rtp: 0.99,
  description:
    'Roll a number from 0.00 to 99.99. Choose over or under and a win chance from 2% to 98%.',
  start({ bet, options, rng }) {
    const { direction, chance } = options
    if (
      !['over', 'under'].includes(direction) ||
      !Number.isInteger(chance) ||
      chance < 2 ||
      chance > 98
    )
      throw failure(400, 'Choose over or under and a whole win chance of 2–98%')
    const roll = rng.int(10000)
    const win = direction === 'under' ? roll < chance * 100 : roll >= 10000 - chance * 100
    const numerator = bet * 99
    const payout = win
      ? Math.floor(numerator / chance) + Number(rng.int(chance) < numerator % chance)
      : 0
    const view = { roll: roll / 100, direction, chance, multiplier: 99 / chance, win }
    return { state: {}, view, done: true, payout }
  },
}
