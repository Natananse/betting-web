import test from 'node:test'
import assert from 'node:assert/strict'
import buffalo from '../server/games/buffalo.mjs'
import { fixedRng, start } from './rtp/fixtures.mjs'

const { rules } = buffalo

test('All 12 Buffalo slices multiply regular coins and leave jackpots unchanged', () => {
  const segments = [1, 2, 5, 'hold', 1, 3, 2, 4, 1, 3, 'hold', 2]
  assert.deepEqual(rules.segments, segments)
  for (const [i, slice] of segments.entries()) {
    for (const [stop, name, award] of [
      [999438, 'mini', 25],
      [999949, 'major', 100],
      [999999, 'grand', 1000],
    ]) {
      const rng = fixedRng([i, 2, 0, 0, 1, 507126, 2, stop, 1, 2, 3])
      const { view, payout, done } = start(buffalo, {}, rng)
      const factor = slice === 'hold' ? 1 : slice
      assert.equal(done, true)
      assert.equal(view.index, i)
      assert.deepEqual(view.coins.map((coin) => coin.value), [2, 4, name])
      assert.equal(view.respins.length, slice === 'hold' ? 3 : 0)
      assert.equal(view.multiplier, award + (6 * factor) / 20)
      assert.equal(payout, award * 100 + 30 * factor)
    }
  }
  const allJackpots = fixedRng([2, 2, 0, 999438, 0, 999949, 0, 999999])
  assert.equal(start(buffalo, {}, allJackpots).payout, (25 + 100 + 1000) * 100)
})

test('HOLD logs misses, resets the three tries on each coin and only pays held coins once', () => {
  const rng = fixedRng([
    3, 0, 5, 0, // One initial 2.
    1, 2, 0, 5, 999999, // Two misses and a grand.
    3, 0, 5, 999437, // One miss and a 30.
    1, 2, 3,
  ])
  const { view, payout } = start(buffalo, {}, rng)
  assert.deepEqual(view.coins, [{ cell: 5, value: 2 }])
  assert.deepEqual(view.respins, [
    { coin: null, remaining: 2 },
    { coin: null, remaining: 1 },
    { coin: { cell: 59, value: 'grand' }, remaining: 3 },
    { coin: null, remaining: 2 },
    { coin: { cell: 58, value: 30 }, remaining: 3 },
    { coin: null, remaining: 2 },
    { coin: null, remaining: 1 },
    { coin: null, remaining: 0 },
  ])
  assert.equal(payout, 100160)
})

test('HOLD terminates immediately after filling all four boards without duplicates', () => {
  // Unspecified draws default to zero, so every respin adds a 2.
  const { view, payout } = start(buffalo, {}, fixedRng([10, 1]))
  assert.equal(view.respins.length, 58)
  assert.equal(view.respins.at(-1).remaining, 0)
  const coins = [...view.coins, ...view.respins.map((step) => step.coin)]
  assert.deepEqual(
    coins.map((c) => c.cell).sort((a, b) => a - b),
    Array.from({ length: 60 }, (_, i) => i),
  )
  assert.equal(payout, 600)
})

test('Fractional payouts round stochastically once on the entire spin', () => {
  const draws = [0, 1, 0, 0, 0, 0]
  assert.equal(start(buffalo, {}, fixedRng(draws, [0.199]), 1).payout, 1)
  assert.equal(start(buffalo, {}, fixedRng(draws, [0.2]), 1).payout, 0)
})

test('Published Buffalo odds give 96% return including jackpots and capped HOLD resets', () => {
  let regular = 0,
    jackpot = 0,
    total = 0
  for (const [value, weight] of rules.weights) {
    for (const stop of [total, total + weight - 1]) {
      const { view } = start(buffalo, {}, fixedRng([0, 0, 0, stop]))
      assert.equal(view.coins[0].value, value)
    }
    if (typeof value === 'number') regular += (value * weight) / rules.divisor
    else jackpot += rules.jackpots[value] * weight
    total += weight
  }
  assert.equal(total, 1_000_000)
  // After a success the counter resets. P(at least k extra coins) = q^k until full.
  const q = 1 - (1 - rules.respinChance) ** rules.respins
  let expected = 0
  for (let count = 1; count <= rules.maxInitial; count++) {
    let extra = 0
    for (let k = 1; k <= rules.cells - count; k++) extra += q ** k
    for (const segment of rules.segments) {
      expected += segment === 'hold'
        ? (count + extra) * (regular + jackpot)
        : count * (segment * regular + jackpot)
    }
  }
  expected /= rules.maxInitial * rules.segments.length * total
  assert.equal(buffalo.rtp, 0.96)
  assert.ok(Math.abs(expected - buffalo.rtp) < 1e-12)
})
