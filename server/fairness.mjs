import { createHash, createHmac, randomBytes } from 'node:crypto'
export const protocol = 'eat.bet/v1'
export const hashSeed = (hex) => createHash('sha256').update(Buffer.from(hex, 'hex')).digest('hex')
export function newSeed() {
  const seed = randomBytes(32).toString('hex')
  return { seed, hash: hashSeed(seed) }
}
// Cursor is a count of consumed unsigned 32-bit words, including rejected draws.
export function makeRng(seed, game, clientSeed, nonce, cursor = 0) {
  let block = -1
  let digest
  function word() {
    const n = Math.floor(cursor / 8)
    if (n !== block) {
      digest = createHmac('sha256', Buffer.from(seed, 'hex'))
        .update(JSON.stringify([protocol, game, clientSeed, nonce, n]))
        .digest()
      block = n
    }
    return digest.readUInt32BE((cursor++ % 8) * 4)
  }
  return {
    get cursor() {
      return cursor
    },
    float: () => word() / 0x100000000,
    int(n) {
      if (!Number.isSafeInteger(n) || n < 1 || n > 0x100000000)
        throw new RangeError('Invalid random range')
      const limit = Math.floor(0x100000000 / n) * n
      let x
      do {
        x = word()
      } while (x >= limit)
      return x % n
    },
  }
}

export function verifyReplay(engine, proof) {
  const { serverSeed, serverSeedHash, game, clientSeed, nonce, bet, options, startedAt, actions } =
    proof
  if (hashSeed(serverSeed) !== serverSeedHash)
    return { valid: false, reason: 'Seed commitment differs' }
  const rng = makeRng(serverSeed, game, clientSeed, nonce)
  let result = engine.start({ bet, options, rng, now: startedAt })
  let stake = bet
  for (const entry of actions) {
    if (result.done) return { valid: false, reason: 'Action after settlement' }
    result = engine.act({
      bet,
      options,
      rng,
      now: entry.now,
      state: result.state,
      action: entry.action,
    })
    stake += result.extraStake || 0
  }
  return {
    valid:
      result.done &&
      result.payout === proof.payout &&
      stake === proof.stake &&
      rng.cursor === proof.cursor &&
      JSON.stringify(result.view) === JSON.stringify(proof.view),
    computedPayout: result.payout,
    computedStake: stake,
    computedView: result.view,
    wordsConsumed: rng.cursor,
  }
}
