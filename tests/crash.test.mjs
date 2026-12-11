import test from 'node:test'
import assert from 'node:assert/strict'
import crash from '../server/games/crash.mjs'
import { start, act, fixedRng } from './rtp/fixtures.mjs'

test('Crash keeps the bust private and honors auto targets that a delayed tick crosses', () => {
  const round = start(crash, { autoCashout: 2 }, fixedRng([], [0.6]))
  assert.equal(round.view.bust, undefined)
  assert.equal(act(crash, round, { type: 'tick' }, fixedRng(), 100, 5000).done, false)
  const late = act(crash, round, { type: 'tick' }, fixedRng(), 100, 50_000)
  assert.equal(late.payout, 200)
  assert.equal(late.view.bust, 2.47)
})
test('Crash handles immediate busts, manual collection, late losses, cap and invalid targets', () => {
  assert.equal(start(crash, {}, fixedRng([], [0])).payout, 0)
  const round = start(crash, {}, fixedRng([], [0.6]))
  assert.throws(() => act(crash, round, { type: 'cashout' }))
  assert.equal(act(crash, round, { type: 'cashout' }, fixedRng(), 100, 7000).payout, 201)
  assert.equal(act(crash, round, { type: 'cashout' }, fixedRng(), 100, 50000).payout, 0)
  assert.equal(
    act(crash, start(crash, {}, fixedRng([], [0.99999])), { type: 'tick' }, fixedRng(), 100, 100000)
      .payout,
    100000,
  )
  for (const x of [1, 1.001, '2', 1001]) assert.throws(() => start(crash, { autoCashout: x }))
})
