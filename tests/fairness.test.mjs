import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { newSeed, hashSeed, makeRng } from '../server/fairness.mjs'
test('published HMAC encoding, cursor resumption and separation', () => {
  const { seed, hash } = newSeed()
  assert.equal(hashSeed(seed), hash)
  const rng = makeRng(seed, 'dice', 'እድል', 12)
  const word = createHmac('sha256', Buffer.from(seed, 'hex'))
    .update('["eat.bet/v1","dice","እድል",12,0]')
    .digest()
    .readUInt32BE()
  assert.equal(rng.float(), word / 2 ** 32)
  for (let i = 0; i < 17; i++) rng.int(0x81234567)
  const resumed = makeRng(seed, 'dice', 'እድል', 12, rng.cursor)
  assert.equal(rng.float(), resumed.float())
  assert.notEqual(rng.float(), makeRng(seed, 'dice', 'x', 12, rng.cursor - 1).float())
})
