import test from 'node:test'
import assert from 'node:assert/strict'
import blackjack from '../server/games/blackjack.mjs'
import { blackjackReference, optimalAction } from './rtp/blackjack-policy.mjs'
import { start, act, fixedRng } from './rtp/fixtures.mjs'
// 0 = ace, 1..8 = two through nine, 9..12 = ten-valued rank.
const deal = (cards) => start(blackjack, {}, fixedRng(cards))
test('Blackjack peeks, pays 3:2 naturals, pushes tied naturals and conceals the hole card', () => {
  assert.equal(deal([0, 9, 12, 8]).payout, 250)
  assert.equal(deal([0, 9, 12, 0]).payout, 100)
  assert.equal(deal([9, 0, 8, 12]).payout, 0)
  assert.equal(deal([9, 9, 8, 7]).view.dealer.length, 1)
  assert.throws(() => start(blackjack, {}, fixedRng(), 1))
})
test('Blackjack hits, busts, stands on soft 17 and charges additional double stakes', () => {
  assert.equal(act(blackjack, deal([9, 0, 6, 5]), { type: 'stand' }).payout, 100)
  assert.equal(
    act(blackjack, deal([9, 9, 5, 7]), { type: 'hit' }, fixedRng([11])).view.hands[0].outcome,
    'bust',
  )
  const dbl = act(blackjack, deal([4, 9, 5, 7]), { type: 'double' }, fixedRng([11]))
  assert.equal(dbl.extraStake, 100)
  assert.equal(dbl.payout, 400)
  const hit = act(blackjack, deal([2, 9, 3, 7]), { type: 'hit' }, fixedRng([3]))
  assert.throws(() => act(blackjack, hit, { type: 'double' }))
})
test('Split aces receive one card and ordinary winnings, other hands can double after splitting', () => {
  const aces = act(blackjack, deal([0, 9, 0, 8]), { type: 'split' }, fixedRng([9, 8]))
  assert.equal(aces.extraStake, 100)
  assert.equal(aces.payout, 400)
  assert.equal(aces.done, true)
  const split = act(blackjack, deal([7, 9, 7, 8]), { type: 'split' }, fixedRng([2, 9]))
  assert.equal(split.view.hands.length, 2)
  assert.equal(split.view.actions.includes('split'), false)
  const first = act(blackjack, split, { type: 'double' }, fixedRng([9]))
  assert.equal(first.view.active, 1)
  assert.equal(first.extraStake, 100)
  const final = act(blackjack, first, { type: 'stand' })
  assert.equal(final.payout, 400)
})
test('Exact blackjack policy reference reproduces the optimal-return target', () => {
  assert.ok(Math.abs(blackjackReference().rtp - blackjack.rtp) < 1e-10)
  assert.equal(optimalAction(10, [8, 8], true), 'split')
  assert.equal(optimalAction(6, [5, 6], true), 'double')
})
