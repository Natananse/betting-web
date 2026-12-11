import test from 'node:test'
import assert from 'node:assert/strict'
import roulette from '../server/games/roulette.mjs'
import { start, fixedRng } from './rtp/fixtures.mjs'

test('Roulette inside and outside positions return 36 stakes per 37 equally likely spins', () => {
  const tickets = [
    { type: 'straight', numbers: [0] },
    { type: 'split', numbers: [0, 3] },
    { type: 'split', numbers: [7, 10] },
    { type: 'street', numbers: [1, 2, 3] },
    { type: 'trio', numbers: [0, 2, 3] },
    { type: 'corner', numbers: [5, 4, 8, 7] },
    { type: 'firstfour', numbers: [0, 1, 2, 3] },
    { type: 'sixline', numbers: [7, 8, 9, 10, 11, 12] },
    ...['red', 'black', 'low', 'high', 'odd', 'even'].map((type) => ({ type })),
    ...['dozen', 'column'].flatMap((type) => [1, 2, 3].map((index) => ({ type, index }))),
  ]
  for (const options of tickets) {
    let paid = 0
    for (let i = 0; i < 37; i++) paid += start(roulette, options, fixedRng([i]), 1).payout
    assert.equal(paid, 36)
  }
  assert.equal(start(roulette, { type: 'even' }).payout, 0)
})
test('Roulette rejects illegal layouts, duplicate numbers and invalid groups', () => {
  for (const options of [
    { type: 'split', numbers: [3, 4] },
    { type: 'split', numbers: [1, 1] },
    { type: 'street', numbers: [0, 1, 2] },
    { type: 'corner', numbers: [0, 1, 3, 4] },
    { type: 'dozen', index: 4 },
    { type: 'sixline', numbers: [3, 4, 5, 6, 7, 8] },
    { type: 'straight', numbers: [37] },
  ])
    assert.throws(() => start(roulette, options))
})
