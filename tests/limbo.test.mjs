import test from 'node:test'
import assert from 'node:assert/strict'
import limbo from '../server/games/limbo.mjs'
import { start, fixedRng } from './rtp/fixtures.mjs'

test('Limbo uses an inclusive target, caps the result and rejects invalid precision and ranges', () => {
  const target = 1.94
  assert.equal(start(limbo, { target }, fixedRng([], [0.5])).payout, 194)
  assert.equal(start(limbo, { target }, fixedRng([], [0.499])).payout, 0)
  assert.equal(start(limbo, { target: 1000 }, fixedRng([], [0.999999])).view.result, 1000)
  for (const value of [1, 0.9, 1000.01, 1.011, '2'])
    assert.throws(() => start(limbo, { target: value }))
})
