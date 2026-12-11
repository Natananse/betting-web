import test from 'node:test'
import assert from 'node:assert/strict'
import plinko from '../server/games/plinko.mjs'
import { start, fixedRng } from './rtp/fixtures.mjs'

test('Plinko returns an auditable path and exact binomial RTP across all 27 tables', () => {
  for (let rows = 8; rows <= 16; rows++)
    for (const risk of ['low', 'medium', 'high']) {
      const right = Math.floor(rows / 2),
        path = Array.from({ length: rows }, (_, i) => Number(i < right))
      const { view } = start(plinko, { rows, risk }, fixedRng(path))
      assert.deepEqual(view.path, path)
      assert.equal(view.bin, right)
      assert.equal(view.multiplier, view.paytable[right])
      const occurrences = Array(rows + 1).fill(0)
      for (let bits = 0; bits < 2 ** rows; bits++) {
        let count = 0,
          mask = bits
        while (mask) {
          mask &= mask - 1
          count++
        }
        occurrences[count]++
      }
      const expected = occurrences.reduce(
        (sum, count, i) => sum + (count * view.paytable[i]) / 2 ** rows,
        0,
      )
      assert.ok(Math.abs(expected - 0.97) < 1e-10)
    }
  assert.throws(() => start(plinko, { rows: 17, risk: 'high' }))
  assert.throws(() => start(plinko, { rows: 8, risk: 'unknown' }))
})
