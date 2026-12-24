import test from 'node:test'
import assert from 'node:assert/strict'
import fruit from '../server/games/burning-classics.mjs'
import slots from '../server/games/slots.mjs'
import { fixedRng, start } from './rtp/fixtures.mjs'

test('Burning Classics maps every stop to its own reel and paytable symbols', () => {
  const names = ['cherry', 'lemon', 'plum', 'orange', 'seven', 'wild', 'scatter']
  assert.deepEqual(fruit.rules.symbols, names)
  assert.deepEqual(Object.keys(fruit.rules.paytable), names.slice(0, 5))
  assert.deepEqual(fruit.rules.weights, slots.rules.weights)
  assert.deepEqual(fruit.rules.paylines, slots.rules.paylines)
  assert.equal(fruit.rtp, slots.rtp)
  for (const [i, stop] of [0, 27, 49, 69, 85, 94].entries()) {
    const draws = Array(15).fill(stop)
    const { view, payout } = start(fruit, {}, fixedRng(draws))
    const classic = start(slots, {}, fixedRng(draws))
    const winner = names[Math.min(i, 4)] // Five wilds take the best regular prize.
    assert.deepEqual(view.reels.flat(), Array(15).fill(names[i]))
    assert.equal(view.lines.length, 20)
    assert.ok(view.lines.every(line => line.symbol === winner && line.count === 5))
    assert.equal(view.lines[0].multiplier, fruit.rules.paytable[winner][2])
    assert.equal(payout, classic.payout)
  }
})

test('Three bells award eight spins with no retriggers and crowns substitute on bonus lines', () => {
  const base = [...Array(3).fill(97), ...Array(12).fill(0)]
  const free = [...Array(3).fill([85, 94, 97]).flat(), ...Array(6).fill(94)]
  const draws = [...base, ...Array(8).fill(free).flat()]
  const { view, payout } = start(fruit, {}, fixedRng(draws))
  assert.equal(view.scatters, 3)
  assert.equal(view.bonusSpins.length, 8)
  for (const spin of view.bonusSpins) {
    assert.deepEqual(spin.reels[0], ['seven', 'wild', 'scatter'])
    assert.ok(spin.lines.length > 0 && spin.lines.every(line => line.symbol === 'seven'))
  }
  assert.equal(payout, start(slots, {}, fixedRng(draws)).payout)
})
