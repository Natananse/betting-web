import test from 'node:test'
import assert from 'node:assert/strict'
import dice from '../server/games/dice.mjs'
function roll(direction, chance, value) {
  const draws = [value, 49]
  return dice.start({ bet: 100, options: { direction, chance }, rng: { int: () => draws.shift() } })
}
test('Dice inclusive edges and tails', () => {
  assert.equal(roll('under', 50, 4999).payout, 198)
  assert.equal(roll('under', 50, 5000).payout, 0)
  assert.equal(roll('over', 50, 5000).payout, 198)
  assert.equal(roll('over', 50, 4999).payout, 0)
  assert.throws(() => roll('under', 99, 0))
})
test('Dice million equally weighted rounds return 99% at a 50% chance', () => {
  let paid = 0
  for (let i = 0; i < 1000000; i++) paid += roll('under', 50, i % 10000).payout
  assert.equal(paid / 100000000, 0.99)
})
