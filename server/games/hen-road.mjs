import { coins, requireRule } from './math.mjs'

const lanes = 12
const rtp = 0.97

// Exactly one of the equally likely outcomes is a hit on each independent hop.
function difficulty(outcomes) {
  const chance = (outcomes - 1) / outcomes
  const multipliers = Array.from({ length: lanes }, (_, i) => rtp / chance ** (i + 1))
  return { outcomes, chance, multipliers }
}
const difficulties = {
  easy: difficulty(10),
  medium: difficulty(5),
  hard: difficulty(3),
  expert: difficulty(2),
}

export default {
  id: 'hen-road',
  rtp,
  description:
    'Hop across 12 lanes. Collect after any safe hop or finish for automatic collection. A hit ends the round with zero coins.',
  rules: { lanes, difficulties },
  start({ options }) {
    const { difficulty } = options
    requireRule(
      typeof difficulty === 'string' && Object.hasOwn(difficulties, difficulty),
      'Choose a difficulty',
    )
    return {
      state: { difficulty, cleared: 0 },
      view: { cleared: 0, hit: false, multiplier: 1 },
      done: false,
      payout: 0,
    }
  },
  act({ bet, state, action, rng }) {
    const { difficulty, cleared } = state
    const { outcomes, multipliers } = difficulties[difficulty]
    const collect = action.type === 'cashout'
    requireRule(collect || action.type === 'hop', 'Invalid action')
    requireRule(!collect || cleared > 0, 'Cross a lane before collecting')

    const hit = !collect && rng.int(outcomes) === outcomes - 1
    const next = collect || hit ? cleared : cleared + 1
    const multiplier = hit ? 0 : multipliers[next - 1]
    const done = collect || hit || next === lanes
    return {
      state: { difficulty, cleared: next },
      view: { cleared: next, hit, multiplier },
      done,
      payout: done ? coins(bet * multiplier, rng) : 0,
    }
  },
}
