import test from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase, createWallet } from '../server/wallet.mjs'
test('opening, settlement rollback, duplicate references, zero payout and immutable ledger', () => {
  const db = openDatabase()
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('u')")
  const w = createWallet(db)
  assert.equal(w.open('u'), 10000)
  assert.equal(w.open('u'), 10000)
  assert.throws(() =>
    w.tx(() => {
      w.post('u', -20, 'bet', 'b')
      w.post('u', -20000, 'bet', 'c')
    }),
  )
  assert.equal(w.balance('u'), 10000)
  w.tx(() => {
    w.post('u', -20, 'bet', 'b')
    w.post('u', 0, 'payout', 'p')
  })
  assert.throws(() => w.post('u', 100, 'payout', 'p'))
  assert.equal(w.balance('u'), 9980)
  assert.throws(() => db.exec('DELETE FROM ledger'))
  assert.throws(() => db.exec('UPDATE ledger SET delta=2'))
  assert.equal(db.prepare('SELECT sum(delta) s FROM ledger').get().s, w.balance('u'))
  db.close()
})
