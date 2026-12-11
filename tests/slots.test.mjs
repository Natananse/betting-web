import test from 'node:test'
import assert from 'node:assert/strict'
import slots, { paylines, paytable, weights } from '../server/games/slots.mjs'
import { start, fixedRng } from './rtp/fixtures.mjs'

test('Slots pays each of 20 distinct lines, substitutes wilds and resolves 8 free spins', () => {
  assert.equal(new Set(paylines.map((x) => x.join(''))).size, 20)
  const allWild = start(slots, {}, fixedRng(Array(15).fill(95)))
  assert.equal(allWild.view.lines.length, 20)
  assert.ok(allWild.view.lines.every((l) => l.symbol === 'sun' && l.count === 5))
  assert.equal(allWild.payout, 42175)
  const free = start(slots, {}, fixedRng([...Array(15).fill(99), ...Array(120).fill(0)]))
  assert.equal(free.view.bonusSpins.length, 8)
  assert.equal(free.view.bonusSpins[0].lines.length, 20)
  assert.ok(Math.abs(free.view.multiplier - 8 * 38.93) < 1e-10)
})
test('Slots exhaustive weighted line enumeration plus independent scatter probability verifies 96.0143%', () => {
  let base = 0
  function enter(seq, p) {
    if (seq.length < 5) {
      weights.forEach((w, i) => enter([...seq, i], (p * w) / 100))
      return
    }
    let best = 0
    for (let symbol = 0; symbol < 5; symbol++) {
      const mismatch = seq.findIndex((v) => v !== 5 && v !== symbol),
        n = mismatch < 0 ? 5 : mismatch
      if (n >= 3) best = Math.max(best, paytable[symbol][n - 3])
    }
    base += p * best
  }
  enter([], 1)
  const scatter = 1 - (0.97 ** 15 + 15 * 0.03 * 0.97 ** 14 + 105 * 0.03 ** 2 * 0.97 ** 13)
  assert.ok(Math.abs(base * (1 + 8 * scatter) - slots.rtp) < 1e-10)
})
