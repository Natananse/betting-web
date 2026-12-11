import test from 'node:test'
import assert from 'node:assert/strict'
import wheel from '../server/games/wheel.mjs'
import { start, fixedRng } from './rtp/fixtures.mjs'

test('Wheel exact enumeration returns 97% and each selected segment determines its payout', () => {
  let paid = 0
  for (let i = 0; i < 20; i++) {
    const { view, payout } = start(wheel, {}, fixedRng([i]))
    assert.equal(view.index, i)
    assert.equal(payout, 100 * view.segments[i])
    paid += payout
  }
  assert.equal(paid / 2000, 0.97)
})
