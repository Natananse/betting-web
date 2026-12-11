import { coins, requireRule } from './math.mjs'
function show(state, done = false) {
  const { history, multiplier, guesses } = state,
    rank = history.at(-1)
  const base = guesses ? multiplier : 0.97
  const higherMultiplier = rank < 13 ? (base * 13) / (13 - rank) : null
  const lowerMultiplier = rank > 1 ? (base * 13) / (rank - 1) : null
  const actions = []
  if (!done) {
    if (higherMultiplier) actions.push('higher')
    if (lowerMultiplier) actions.push('lower')
    if (guesses) actions.push('cashout')
  }
  return { rank, history, multiplier, guesses, higherMultiplier, lowerMultiplier, actions }
}
export default {
  id: 'hilo',
  rtp: 0.97,
  description:
    'Guess whether the next rank is higher or lower. Ace is low, ties lose. Collect after a correct guess. Reaching 1,000× triggers collection.',
  rules: { minimumRank: 1, maximumRank: 13, ties: 'lose', collectionThreshold: 1000 },
  start({ rng }) {
    const state = { history: [1 + rng.int(13)], multiplier: 1, guesses: 0 }
    return { state, view: show(state), done: false, payout: 0 }
  },
  act({ state, action, rng, bet }) {
    const current = show(state)
    requireRule(current.actions.includes(action.type), 'Choose an available prediction or collect')
    if (action.type === 'cashout')
      return { state, view: show(state, true), done: true, payout: coins(bet * state.multiplier, rng) }
    const rank = 1 + rng.int(13),
      higher = action.type === 'higher'
    const win = higher ? rank > current.rank : rank < current.rank
    const multiplier = win ? (higher ? current.higherMultiplier : current.lowerMultiplier) : 0
    const next = { history: [...state.history, rank], guesses: state.guesses + 1, multiplier }
    const done = !win || multiplier >= 1000
    return {
      state: next,
      view: { ...show(next, done), win },
      done,
      payout: done ? coins(bet * multiplier, rng) : 0,
    }
  },
}
