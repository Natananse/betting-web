import { requireRule, coins, targetHundredths } from './math.mjs'
const CAP = 100000
export function liveMultiplier(startedAt, now) {
  return Math.min(CAP, Math.floor(100 * Math.exp(Math.max(0, now - startedAt) / 10000))) / 100
}
function view(state, multiplier) {
  return { startedAt: state.startedAt, autoCashout: state.auto ? state.auto / 100 : null, multiplier }
}
function settle(state, cashout, bet, rng) {
  const bust = Math.max(1, state.bust / 100)
  return {
    state,
    view: { ...view(state, cashout || bust), bust, cashout },
    done: true,
    payout: coins(bet * cashout, rng),
  }
}
export default {
  rules: { minimum: 1.01, maximum: 1000, increment: 0.01, growthIntervalMs: 10000 },
  id: 'crash',
  rtp: 0.99,
  description:
    'Collect before the flight ends. Automatic targets pay even when disconnected. The flight caps at 1,000×.',
  start({ options, rng, now, bet }) {
    const auto = options.autoCashout == null ? 0 : targetHundredths(options.autoCashout)
    const state = { startedAt: now, bust: Math.min(CAP, Math.floor(99 / (1 - rng.float()))), auto }
    if (state.bust < 101) return settle(state, 0, bet, rng)
    return { state, view: view(state, 1), done: false, payout: 0 }
  },
  act({ bet, state, rng, action, now }) {
    requireRule(['tick', 'cashout'].includes(action.type), 'Choose cash-out')
    const current = Math.round(liveMultiplier(state.startedAt, now) * 100)
    if (state.auto && current >= state.auto && state.bust >= state.auto)
      return settle(state, state.auto / 100, bet, rng)
    if (current > state.bust) return settle(state, 0, bet, rng)
    if (current === CAP) return settle(state, CAP / 100, bet, rng)
    if (action.type === 'cashout') {
      requireRule(current >= 101, 'The flight must reach 1.01× to collect')
      return settle(state, current / 100, bet, rng)
    }
    return { state, view: view(state, current / 100), done: false, payout: 0 }
  },
}
