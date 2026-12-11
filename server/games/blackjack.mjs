import { requireRule } from './math.mjs'
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const suits = ['spades', 'hearts', 'diamonds', 'clubs']
const deck = Array.from({ length: 52 }, (_, i) => ({
  rank: ranks[i % 13],
  suit: suits[Math.floor(i / 13)],
  value: Math.min(10, (i % 13) + 1),
}))
const draw = (rng) => deck[rng.int(52)]
function total(cards) {
  let raw = 0,
    ace = false
  for (const card of cards) {
    raw += card.value
    if (card.value === 1) ace = true
  }
  return raw + (ace && raw <= 11 ? 10 : 0)
}
function allowed(state) {
  if (state.active === -1) return []
  const hand = state.hands[state.active],
    actions = ['hit', 'stand']
  if (hand.cards.length === 2) {
    actions.push('double')
    if (state.hands.length === 1 && hand.cards[0].value === hand.cards[1].value) actions.push('split')
  }
  return actions
}
function show(state) {
  const done = state.active === -1,
    dealer = done ? state.dealer : state.dealer.slice(0, 1)
  return {
    dealer,
    dealerTotal: total(dealer),
    hands: state.hands.map((h) => ({ ...h, total: total(h.cards) })),
    active: state.active,
    actions: allowed(state),
  }
}
function finish(state, rng) {
  const natural =
    state.hands.length === 1 && state.hands[0].cards.length === 2 && total(state.hands[0].cards) === 21
  const dealerNatural = state.dealer.length === 2 && total(state.dealer) === 21
  if (!natural && !dealerNatural && state.hands.some((h) => total(h.cards) <= 21)) {
    while (total(state.dealer) < 17) state.dealer.push(draw(rng))
  }
  let payout = 0
  const dealer = total(state.dealer)
  for (const hand of state.hands) {
    const player = total(hand.cards)
    if (natural && !dealerNatural) {
      hand.outcome = 'blackjack'
      hand.payout = hand.stake * 2.5
    } else if (player > 21 || (dealerNatural && !natural) || (dealer <= 21 && dealer > player)) {
      hand.outcome = player > 21 ? 'bust' : 'loss'
      hand.payout = 0
    } else if (dealer > 21 || player > dealer) {
      hand.outcome = 'win'
      hand.payout = 2 * hand.stake
    } else {
      hand.outcome = 'push'
      hand.payout = hand.stake
    }
    payout += hand.payout
  }
  state.active = -1
  return { state, view: show(state), done: true, payout }
}
function nextHand(state, rng) {
  do {
    state.active++
  } while (state.active < state.hands.length && total(state.hands[state.active].cards) >= 21)
  return state.active === state.hands.length ? finish(state, rng) : pending(state)
}
function pending(state) {
  return { state, view: show(state), done: false, payout: 0 }
}
export default {
  id: 'blackjack',
  rtp: 0.9949385890297355,
  description:
    'Infinite shoe, dealer stands on soft 17 and peeks for blackjack. Natural blackjack pays 3:2. Double on two cards, including after one split. Split aces take one card.',
  rules: {
    minimumBet: 2,
    betIncrement: 2,
    naturalProfit: 1.5,
    standSoft17: true,
    dealerPeek: true,
    infiniteShoe: true,
    maxHands: 2,
    doubleAfterSplit: true,
    splitAcesDraw: 1,
  },
  start({ bet, rng }) {
    requireRule(bet >= 2 && bet % 2 === 0, 'Use an even blackjack stake of at least 2 coins')
    const player = draw(rng),
      up = draw(rng),
      second = draw(rng),
      hole = draw(rng)
    const state = {
      dealer: [up, hole],
      hands: [{ cards: [player, second], stake: bet, outcome: null }],
      active: 0,
    }
    if (total(state.hands[0].cards) === 21 || total(state.dealer) === 21) return finish(state, rng)
    return pending(state)
  },
  act({ state, action, rng, bet }) {
    requireRule(allowed(state).includes(action.type), 'Choose an available blackjack action')
    const hand = state.hands[state.active]
    switch (action.type) {
      case 'stand':
        return nextHand(state, rng)
      case 'hit':
        hand.cards.push(draw(rng))
        return total(hand.cards) >= 21 ? nextHand(state, rng) : pending(state)
      case 'double':
        hand.stake += bet
        hand.cards.push(draw(rng))
        return { ...nextHand(state, rng), extraStake: bet }
      case 'split': {
        const [first, second] = hand.cards
        state.hands = [first, second].map((card) => ({
          cards: [card, draw(rng)],
          stake: bet,
          outcome: null,
        }))
        state.active = -1
        return { ...(first.value === 1 ? finish(state, rng) : nextHand(state, rng)), extraStake: bet }
      }
    }
  },
}
