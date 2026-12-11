import test from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase, createWallet } from '../server/wallet.mjs'
import { createRounds } from '../server/rounds.mjs'
import { verifyReplay } from '../server/fairness.mjs'
import dice from '../server/games/dice.mjs'
test('Dice end to end commits before bet, enforces ownership, settles once, replays proof', () => {
  const db = openDatabase()
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('u'),('v')")
  const w = createWallet(db),
    rounds = createRounds(db, w)
  w.open('u')
  const c = rounds.commit('u')
  assert.equal(c.seed, undefined)
  const body = {
    requestId: 'dice-request-001',
    game: 'dice',
    options: { direction: 'over', chance: 48 },
    bet: 100,
    clientSeed: 'guest choice',
    commitId: c.id,
  }
  const { round, balance } = rounds.start('u', body)
  assert.equal(round.status, 'settled')
  assert.equal(balance, 9900 + round.payout)
  assert.equal(round.serverSeedHash, c.serverSeedHash)
  assert.equal(rounds.start('u', body).round.id, round.id)
  assert.throws(() => rounds.start('u', { ...body, requestId: 'another-req-001' }))
  assert.throws(() => rounds.start('u', { ...body, bet: 500 }))
  assert.throws(() => rounds.verify('v', round.id))
  const v = rounds.verify('u', round.id)
  assert.ok(v.valid)
  assert.equal(verifyReplay(dice, { ...v.proof, payout: v.proof.payout + 1 }).valid, false)
  assert.equal(db.prepare('SELECT COUNT(*) n FROM ledger').get().n, 3)
  db.close()
})
