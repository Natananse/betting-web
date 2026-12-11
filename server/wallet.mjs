import { DatabaseSync } from 'node:sqlite'

export function failure(status, message) {
  return Object.assign(new Error(message), { status })
}

export function openDatabase(path = ':memory:') {
  const db = new DatabaseSync(path)
  db.exec(
    'PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL',
  )
  return db
}

export function createWallet(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wallets (
      user_id TEXT PRIMARY KEY REFERENCES users(id), balance INTEGER NOT NULL DEFAULT 0
      CHECK(balance BETWEEN 0 AND 9007199254740991)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ledger (
      id INTEGER PRIMARY KEY, user_id TEXT NOT NULL REFERENCES wallets(user_id),
      delta INTEGER NOT NULL, balance INTEGER NOT NULL CHECK(balance >= 0), reason TEXT NOT NULL,
      ref TEXT NOT NULL, round_id TEXT, actor TEXT, created_at INTEGER NOT NULL, UNIQUE(user_id,ref)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ledger_user_time ON ledger(user_id,id DESC);
    CREATE TRIGGER IF NOT EXISTS ledger_no_update BEFORE UPDATE ON ledger
    BEGIN SELECT RAISE(ABORT,'Ledger entries are immutable'); END;
    CREATE TRIGGER IF NOT EXISTS ledger_no_delete BEFORE DELETE ON ledger
    BEGIN SELECT RAISE(ABORT,'Ledger entries are immutable'); END;
  `)
  function tx(fn) {
    if (db.isTransaction) return fn()
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  function balance(userId) {
    const row = db.prepare('SELECT balance FROM wallets WHERE user_id=?').get(userId)
    if (!row) throw failure(404, 'Wallet unavailable')
    return row.balance
  }
  function post(userId, delta, reason, ref, roundId = null, actor = null) {
    if (!Number.isSafeInteger(delta)) throw failure(400, 'Invalid coin amount')
    return tx(() => {
      if (db.prepare('SELECT 1 FROM ledger WHERE user_id=? AND ref=?').get(userId, ref))
        throw failure(409, 'Wallet entry already recorded')
      const after = balance(userId) + delta
      if (after < 0) throw failure(409, 'Insufficient play coins')
      if (!Number.isSafeInteger(after)) throw failure(409, 'Wallet limit reached')
      db.prepare('UPDATE wallets SET balance=? WHERE user_id=?').run(after, userId)
      db.prepare(
        'INSERT INTO ledger(user_id,delta,balance,reason,ref,round_id,actor,created_at) VALUES(?,?,?,?,?,?,?,?)',
      ).run(userId, delta, after, reason, ref, roundId, actor, Date.now())
      return after
    })
  }
  function open(userId) {
    return tx(() => {
      const row = db
        .prepare('INSERT INTO wallets(user_id) VALUES(?) ON CONFLICT DO NOTHING')
        .run(userId)
      if (row.changes) return post(userId, 10000, 'opening', 'opening')
      return balance(userId)
    })
  }
  return { open, balance, post, tx }
}
