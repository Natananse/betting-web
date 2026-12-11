import { coins } from './math.mjs'
const segments = Object.freeze([0, 1.2, 0, 2, 0, 1.2, 0, 1.6, 0, 4, 0, 1.2, 0, 2, 0, 1.2, 0, 3, 0, 2])
export default {
  id: 'wheel',
  rtp: 0.97,
  description:
    'Spin a twenty-segment wheel. Each segment is equally likely and pays the marked multiplier.',
  rules: { segments },
  start({ bet, rng }) {
    const index = rng.int(segments.length),
      multiplier = segments[index]
    return {
      state: {},
      view: { segments, index, multiplier },
      done: true,
      payout: coins(bet * multiplier, rng),
    }
  },
}
