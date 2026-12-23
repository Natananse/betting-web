import test from 'node:test'
import assert from 'node:assert/strict'
import henRoad from '../server/games/hen-road.mjs'
import { start, act, fixedRng } from './rtp/fixtures.mjs'

const hop = { type: 'hop' }
const collect = { type: 'cashout' }

test('Hen Road validates the difficulty and requires a safe hop before collection', () => {
  for (const difficulty of [undefined, 'normal', 'constructor', ['easy'], 1])
    assert.throws(() => start(henRoad, { difficulty }), { status: 400 })
  const round = start(henRoad, { difficulty: 'easy' })
  assert.deepEqual(round.view, { cleared: 0, hit: false, multiplier: 1 })
  assert.throws(() => act(henRoad, round, collect), { status: 400 })
  assert.throws(() => act(henRoad, round, { type: 'skip' }), { status: 400 })
})

test('Hen Road applies the edge once and collects automatically on the last safe lane', () => {
  assert.equal(henRoad.rules.lanes, 12)
  for (const [difficulty, outcomes] of Object.entries({ easy: 10, medium: 5, hard: 3, expert: 2 })) {
    const { chance, multipliers } = henRoad.rules.difficulties[difficulty]
    assert.equal(chance, (outcomes - 1) / outcomes)
    assert.equal(multipliers.length, 12)
    let round = start(henRoad, { difficulty })
    for (let lane = 1; lane <= 12; lane++) {
      const lost = act(henRoad, round, hop, fixedRng([outcomes - 1]))
      assert.deepEqual(lost.view, { hit: true, cleared: lane - 1, multiplier: 0 })
      assert.equal(lost.done, true)
      assert.equal(lost.payout, 0)

      round = act(henRoad, round, hop, fixedRng([outcomes - 2]))
      const multiplier = multipliers[lane - 1]
      assert.ok(Math.abs(multiplier * chance ** lane - 0.97) < 1e-12)
      assert.deepEqual(round.view, { hit: false, cleared: lane, multiplier })
      assert.equal(round.done, lane === 12)
      if (!round.done) assert.equal(round.payout, 0)
      const paid = round.done ? round : act(henRoad, round, collect)
      assert.equal(paid.done, true)
      assert.deepEqual(paid.view, round.view)
      assert.ok(Math.abs(paid.payout - 100 * multiplier) < 1)
    }
  }
})

test('Hen Road rounds the full multiplier only when coins are collected', () => {
  const round = act(henRoad, start(henRoad, { difficulty: 'medium' }), hop)
  // 100 coins after one medium hop pay 121.25 before stochastic rounding.
  assert.equal(act(henRoad, round, collect, fixedRng([], [0.24])).payout, 122)
  assert.equal(act(henRoad, round, collect, fixedRng([], [0.26])).payout, 121)
})
