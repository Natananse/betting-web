import test from 'node:test'
import assert from 'node:assert/strict'
import keno, { tables } from '../server/games/keno.mjs'
import { start } from './rtp/fixtures.mjs'

test('Keno draws without replacement and pays by the intersection with distinct user picks', () => {
  const { view, payout } = start(keno, { picks: [1, 3, 40] })
  assert.equal(new Set(view.draw).size, 10)
  assert.deepEqual(view.hits, [1, 3])
  assert.equal(view.multiplier, view.paytable[2])
  assert.ok(Math.abs(payout - 100 * view.multiplier) < 1)
  for (const picks of [[], [0], [41], [3, 3], Array(11).fill(1)])
    assert.throws(() => start(keno, { picks }))
})
test('Keno paytables match exact hypergeometric probabilities for every ticket size', () => {
  // Draw sequentially in an independent probability tree, merging paths by hits.
  for (let picks = 1; picks <= 10; picks++) {
    let mass = [1]
    for (let d = 0; d < 10; d++) {
      const next = Array(mass.length + 1).fill(0)
      mass.forEach((p, h) => {
        const hit = (picks - h) / (40 - d)
        next[h + 1] += p * hit
        next[h] += p * (1 - hit)
      })
      mass = next
    }
    const expected = tables[picks].reduce((sum, m, i) => sum + m * mass[i], 0)
    assert.ok(Math.abs(expected - 0.97) < 1e-10)
  }
})
