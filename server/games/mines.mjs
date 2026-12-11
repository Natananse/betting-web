import { requireRule, integer, coins, sample, choose } from './math.mjs'

function display(state, done = false) {
  const { minefield, revealed } = state
  const multiplier = revealed.length
    ? (0.97 * choose(25, revealed.length)) / choose(25 - minefield.length, revealed.length)
    : 1
  return { mines: minefield.length, revealed, multiplier, ...(done ? { minefield } : {}) }
}
export default {
  rules: { tiles: 25, minimumMines: 1, maximumMines: 24, edge: 0.03 },
  id: 'mines',
  rtp: 0.97,
  description: 'Reveal gems on a 25-tile board. Collect after any safe tile. A mine ends the round.',
  start({ options, rng }) {
    requireRule(integer(options.mines, 1, 24), 'Choose 1 to 24 mines')
    const state = { minefield: sample(25, options.mines, rng), revealed: [] }
    return { state, view: display(state), done: false, payout: 0 }
  },
  act({ bet, state, action, rng }) {
    if (action.type === 'cashout') {
      requireRule(state.revealed.length > 0, 'Reveal a gem before collecting')
      const view = display(state, true)
      return { state, view, done: true, payout: coins(bet * view.multiplier, rng) }
    }
    requireRule(
      action.type === 'reveal' &&
        integer(action.index, 0, 24) &&
        !state.revealed.includes(action.index),
      'Choose a covered tile',
    )
    if (state.minefield.includes(action.index))
      return {
        state,
        view: { ...display(state, true), hit: action.index, multiplier: 0 },
        done: true,
        payout: 0,
      }
    const next = { ...state, revealed: [...state.revealed, action.index] }
    const done = next.revealed.length === 25 - state.minefield.length
    const view = display(next, done)
    return { state: next, view, done, payout: done ? coins(bet * view.multiplier, rng) : 0 }
  },
}
