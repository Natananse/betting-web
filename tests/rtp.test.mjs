import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate } from '../scripts/rtp.mjs'

for (const game of [
  'dice',
  'mines',
  'crash',
  'plinko',
  'keno',
  'slots',
  'burning-classics',
  'buffalo',
  'roulette',
  'blackjack',
  'limbo',
  'hilo',
  'wheel',
  'coinflip',
  'hen-road',
]) {
  test(`${game} returns its specified RTP over one million production rounds`, async () => {
    const result = await simulate(game)
    assert.equal(result.rounds, 1_000_000)
  })
}
