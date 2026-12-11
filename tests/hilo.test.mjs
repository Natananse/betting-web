import test from 'node:test'
import assert from 'node:assert/strict'
import hilo from '../server/games/hilo.mjs'
import { start, act, fixedRng } from './rtp/fixtures.mjs'

test('Hi-Lo charges the edge only once and values later correct choices at conditional fair odds', () => {
  const first = start(hilo, {}, fixedRng([6]))
  assert.throws(() => act(hilo, first, { type: 'cashout' }))
  const correct = act(hilo, first, { type: 'higher' }, fixedRng([8]))
  assert.equal(correct.view.rank, 9)
  assert.ok(Math.abs(correct.view.multiplier - (0.97 * 13) / 6) < 1e-10)
  const next = act(hilo, correct, { type: 'lower' }, fixedRng([2]))
  const paid = act(hilo, next, { type: 'cashout' }).payout
  assert.ok(Math.abs(paid - (((100 * 0.97 * 13) / 6) * 13) / 8) < 1)
})
test('Hi-Lo ties lose, impossible directions are rejected and forced collection terminates play', () => {
  const first = start(hilo)
  assert.throws(() => act(hilo, first, { type: 'lower' }))
  assert.equal(act(hilo, first, { type: 'higher' }).payout, 0)
  let round = start(hilo, {}, fixedRng([11]))
  round = act(hilo, round, { type: 'higher' }, fixedRng([12]))
  for (let i = 0; i < 200 && !round.done; i++) {
    const lower = round.view.rank === 13
    round = act(hilo, round, { type: lower ? 'lower' : 'higher' }, fixedRng([lower ? 0 : 12]))
  }
  assert.equal(round.done, true)
  assert.ok(round.payout >= 100000)
})
