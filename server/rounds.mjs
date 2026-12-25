import { randomUUID, createHash } from 'node:crypto'
import { newSeed, makeRng, verifyReplay, protocol } from './fairness.mjs'
import { games } from './games/registry.mjs'
import { failure } from './wallet.mjs'

const json = JSON.stringify
const parse = JSON.parse
const token = (value) => typeof value === 'string' && /^[\w-]{12,96}$/.test(value)
const object = (value) => value && typeof value === 'object' && !Array.isArray(value)
const optionsFor = {
  dice: ['direction', 'chance'],
  mines: ['mines'],
  crash: ['autoCashout'],
  plinko: ['rows', 'risk'],
  keno: ['picks'],
  slots: [],
  'burning-classics': [],
  buffalo: [],
  roulette: ['type', 'numbers', 'index'],
  blackjack: [],
  limbo: ['target'],
  hilo: [],
  wheel: [],
  coinflip: ['side'],
  'hen-road': ['difficulty'],
}
function keysAllowed(obj, keys) {
  return object(obj) && Object.keys(obj).every((k) => keys.includes(k))
}
export const localDay = (now = Date.now()) => new Date(now + 10800000).toISOString().slice(0, 10)

export function createRounds(db, wallet) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS fairness_commits(
      nonce INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,user_id TEXT NOT NULL REFERENCES users(id),
      seed TEXT NOT NULL,hash TEXT NOT NULL,used INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_pending_commit ON fairness_commits(user_id) WHERE used=0;
    CREATE TABLE IF NOT EXISTS rounds(
      id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),game TEXT NOT NULL,
      bet INTEGER NOT NULL,stake INTEGER NOT NULL,payout INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('active','settled')),created_at INTEGER NOT NULL,settled_at INTEGER,
      commit_id TEXT UNIQUE NOT NULL REFERENCES fairness_commits(id),client_seed TEXT NOT NULL,
      options_json TEXT NOT NULL,state_json TEXT NOT NULL,public_json TEXT NOT NULL,
      cursor INTEGER NOT NULL,version INTEGER NOT NULL DEFAULT 0
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_per_game ON rounds(user_id,game) WHERE status='active';
    CREATE INDEX IF NOT EXISTS rounds_owner ON rounds(user_id,created_at DESC);
    CREATE INDEX IF NOT EXISTS rounds_settled ON rounds(status,settled_at);
    CREATE TABLE IF NOT EXISTS actions(
      round_id TEXT NOT NULL REFERENCES rounds(id),version INTEGER NOT NULL,body TEXT NOT NULL,at INTEGER NOT NULL,
      PRIMARY KEY(round_id,version)
    );
    CREATE TABLE IF NOT EXISTS requests(
      user_id TEXT NOT NULL,id TEXT NOT NULL,fingerprint TEXT NOT NULL,round_id TEXT NOT NULL REFERENCES rounds(id),
      PRIMARY KEY(user_id,id)
    )
  `)
  function owned(id, userId) {
    const row = db.prepare('SELECT * FROM rounds WHERE id=? AND user_id=?').get(id, userId)
    if (!row) throw failure(404, 'Round not found')
    return row
  }
  function pack(row) {
    const c = db.prepare('SELECT hash,nonce,seed FROM fairness_commits WHERE id=?').get(row.commit_id)
    return {
      id: row.id,
      game: row.game,
      bet: row.bet,
      stake: row.stake,
      payout: row.payout,
      status: row.status,
      view: parse(row.public_json),
      options: parse(row.options_json),
      version: row.version,
      createdAt: row.created_at,
      settledAt: row.settled_at,
      serverSeedHash: c.hash,
      nonce: c.nonce,
      clientSeed: row.client_seed,
      ...(row.status === 'settled' ? { serverSeed: c.seed } : {}),
    }
  }
  function commit(userId) {
    return wallet.tx(() => {
      let row = db.prepare('SELECT * FROM fairness_commits WHERE user_id=? AND used=0').get(userId)
      if (!row) {
        const { seed, hash } = newSeed(),
          id = randomUUID()
        db.prepare(
          'INSERT INTO fairness_commits(id,user_id,seed,hash,created_at) VALUES(?,?,?,?,?)',
        ).run(id, userId, seed, hash, Date.now())
        row = db.prepare('SELECT * FROM fairness_commits WHERE id=?').get(id)
      }
      return { id: row.id, serverSeedHash: row.hash, nonce: row.nonce, protocol }
    })
  }
  function once(userId, body, scope, fn) {
    if (!object(body) || !token(body.requestId)) throw failure(400, 'A unique request ID is required')
    const key = createHash('sha256')
      .update(json([scope, body]))
      .digest('hex')
    return wallet.tx(() => {
      const prior = db
        .prepare('SELECT * FROM requests WHERE user_id=? AND id=?')
        .get(userId, body.requestId)
      if (prior && prior.fingerprint !== key)
        throw failure(409, 'Request ID reused with different input')
      const id = prior?.round_id ?? fn()
      if (!prior)
        db.prepare('INSERT INTO requests VALUES(?,?,?,?)').run(userId, body.requestId, key, id)
      return { round: pack(owned(id, userId)), balance: wallet.balance(userId) }
    })
  }
  function start(userId, body, allowPlay = () => {}) {
    return once(userId, body, 'start', () => {
      const { game, bet, options, clientSeed, commitId } = body
      if (
        !keysAllowed(body, ['requestId', 'game', 'bet', 'options', 'clientSeed', 'commitId']) ||
        typeof game !== 'string' ||
        !Object.hasOwn(games, game) ||
        !Number.isInteger(bet) ||
        bet < 1 ||
        bet > 10000 ||
        !keysAllowed(options, optionsFor[game]) ||
        typeof clientSeed !== 'string' ||
        clientSeed.length < 1 ||
        clientSeed.length > 128 ||
        !token(commitId)
      )
        throw failure(400, 'Invalid game, wager, options or seed')
      if (
        game === 'roulette' &&
        (typeof options.type !== 'string' ||
          (options.numbers !== undefined &&
            (!Array.isArray(options.numbers) ||
              options.numbers.length > 6 ||
              options.numbers.some((n) => !Number.isInteger(n) || n < 0 || n > 36))) ||
          (options.index !== undefined &&
            (!Number.isInteger(options.index) || options.index < 1 || options.index > 3)))
      )
        throw failure(400, 'Invalid roulette selection')
      allowPlay()
      const c = db
        .prepare('SELECT * FROM fairness_commits WHERE id=? AND user_id=? AND used=0')
        .get(commitId, userId)
      if (!c) throw failure(409, 'Commitment already used or missing')
      if (
        db
          .prepare("SELECT id FROM rounds WHERE user_id=? AND game=? AND status='active'")
          .get(userId, game)
      )
        throw failure(409, 'Finish your active round first')
      const id = randomUUID(),
        now = Date.now(),
        rng = makeRng(c.seed, game, clientSeed, c.nonce)
      wallet.post(userId, -bet, 'bet', id + ':bet', id)
      const r = games[game].start({ bet, options, rng, now })
      db.prepare('UPDATE fairness_commits SET used=1 WHERE id=?').run(commitId)
      db.prepare(
        `INSERT INTO rounds(id,user_id,game,bet,stake,payout,status,created_at,settled_at,commit_id,
        client_seed,options_json,state_json,public_json,cursor) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        id,
        userId,
        game,
        bet,
        bet,
        r.done ? r.payout : 0,
        r.done ? 'settled' : 'active',
        now,
        r.done ? now : null,
        commitId,
        clientSeed,
        json(options),
        json(r.state ?? {}),
        json(r.view),
        rng.cursor,
      )
      if (r.done) wallet.post(userId, r.payout, 'payout', id + ':payout', id)
      return id
    })
  }
  function advance(row, action, now, allowPlay) {
    const c = db.prepare('SELECT * FROM fairness_commits WHERE id=?').get(row.commit_id)
    const rng = makeRng(c.seed, row.game, row.client_seed, c.nonce, row.cursor)
    const result = games[row.game].act({
      bet: row.bet,
      options: parse(row.options_json),
      state: parse(row.state_json),
      rng,
      action,
      now,
    })
    if (action.type === 'tick' && !result.done) return { done: false, view: result.view }
    const extra = result.extraStake || 0
    if (extra) {
      if (!Number.isSafeInteger(extra) || extra < 0) throw failure(500, 'Invalid additional wager')
      allowPlay()
      wallet.post(row.user_id, -extra, 'bet', row.id + ':bet:' + row.version, row.id)
    }
    if (result.done) wallet.post(row.user_id, result.payout, 'payout', row.id + ':payout', row.id)
    db.prepare(
      `UPDATE rounds SET stake=stake+?,payout=?,status=?,settled_at=?,state_json=?,public_json=?,
      cursor=?,version=version+1 WHERE id=?`,
    ).run(
      extra,
      result.done ? result.payout : 0,
      result.done ? 'settled' : 'active',
      result.done ? now : null,
      json(result.state ?? {}),
      json(result.view),
      rng.cursor,
      row.id,
    )
    db.prepare('INSERT INTO actions VALUES(?,?,?,?)').run(row.id, row.version + 1, json(action), now)
    return { done: result.done, view: result.view }
  }
  function act(userId, id, body, allowPlay = () => {}) {
    return once(userId, body, id, () => {
      const row = owned(id, userId)
      if (
        !keysAllowed(body, ['requestId', 'version', 'action']) ||
        !object(body.action) ||
        typeof body.action.type !== 'string' ||
        body.action.type === 'tick' ||
        !keysAllowed(body.action, body.action.type === 'reveal' ? ['type', 'index'] : ['type'])
      )
        throw failure(400, 'Invalid action')
      if (row.status !== 'active' || body.version !== row.version)
        throw failure(409, 'Round has already advanced')
      advance(row, body.action, Date.now(), allowPlay)
      return id
    })
  }
  function tick(id, now = Date.now()) {
    return wallet.tx(() => {
      const row = db
        .prepare("SELECT * FROM rounds WHERE id=? AND game='crash' AND status='active'")
        .get(id)
      if (!row) return null
      const r = advance(row, { type: 'tick' }, now, () => {})
      return { id, userId: row.user_id, ...r }
    })
  }
  function verify(userId, id) {
    const row = owned(id, userId)
    if (row.status !== 'settled') throw failure(409, 'The seed is revealed after settlement')
    const r = pack(row)
    const proof = {
      protocol,
      game: r.game,
      serverSeed: r.serverSeed,
      serverSeedHash: r.serverSeedHash,
      clientSeed: r.clientSeed,
      nonce: r.nonce,
      bet: r.bet,
      options: r.options,
      stake: r.stake,
      payout: r.payout,
      startedAt: r.createdAt,
      cursor: row.cursor,
      view: r.view,
      actions: db
        .prepare('SELECT body,at FROM actions WHERE round_id=? ORDER BY version')
        .all(id)
        .map((e) => ({ action: parse(e.body), now: e.at })),
    }
    return { proof, ...verifyReplay(games[row.game], proof) }
  }
  return { commit, start, act, verify, tick, owned, pack }
}
