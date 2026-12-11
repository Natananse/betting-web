import test from 'node:test'
import assert from 'node:assert/strict'
import coinflip from '../server/games/coinflip.mjs'
import { start, fixedRng } from './rtp/fixtures.mjs'

test('Coinflip matches either selected side, pays 1.94× and rounds fractional coin stakes without a bias', () => {
  assert.equal(start(coinflip, { side: 'heads' }, fixedRng([0])).payout, 194)
  assert.equal(start(coinflip, { side: 'tails' }, fixedRng([1])).payout, 194)
  assert.equal(start(coinflip, { side: 'heads' }, fixedRng([1])).payout, 0)
  assert.equal(start(coinflip, { side: 'heads' }, fixedRng([0], [0.93]), 1).payout, 2)
  assert.equal(start(coinflip, { side: 'heads' }, fixedRng([0], [0.95]), 1).payout, 1)
  assert.throws(() => start(coinflip, { side: 'edge' }))
})
