import { randomUUID } from 'node:crypto'
import { makeRng, newSeed as randomSeed } from './fairness.mjs'
import { choose, coins, integer, sample } from './games/math.mjs'
import { failure } from './wallet.mjs'

const balls = 80,
  drawCount = 20,
  maxTickets = 5
const bettingMs = 20_000,
  ballMs = 1_000,
  pauseMs = 5_000
const rtp = 0.97
const duration = ballMs * drawCount
const token = (value) => typeof value === 'string' && /^[\w-]{12,96}$/.test(value)

// Price each ticket size independently. Counting possible tickets for a fixed
// draw keeps every binomial coefficient within the safe integer range.
const tables = {}
for (let size = 1; size <= 10; size++) {
  const min = Math.ceil(size / 4)
  const weights = Array.from({ length: size + 1 }, (_, hits) =>
    hits < min ? 0 : Math.min(180, 3 ** (hits - min)),
  )
  const mean = weights.reduce(
    (sum, weight, hits) =>
      sum +
      (weight * choose(drawCount, hits) * choose(balls - drawCount, size - hits)) /
        choose(balls, size),
    0,
  )
  tables[size] = weights.map((weight) => (weight * rtp) / mean)
}

export const bingoGame = {
  id: 'bingo',
  shared: true,
  rtp,
  description: 'Pick 1–10 numbers from 80 before the draw. All tickets share the same 20 balls.',
  rules: { tables, bettingMs, ballMs, pauseMs, maxTickets, balls, drawCount },
}

function validate(body) {
  const { type, requestId, roundId, bet, picks, ticketId } = body ?? {}
  const allowed = ['type', 'requestId', 'roundId']
  if (type === 'bet') {
    allowed.push('bet', 'picks')
    if (!integer(bet, 1, 10000)) throw failure(400, 'Bet 1 to 10,000 whole coins')
    if (
      !Array.isArray(picks) ||
      !integer(picks.length, 1, 10) ||
      !picks.every((n) => integer(n, 1, balls)) ||
      new Set(picks).size !== picks.length
    )
      throw failure(400, 'Pick 1 to 10 different numbers from 1 to 80')
  } else if (type === 'cancel' && token(ticketId)) allowed.push('ticketId')
  else throw failure(400, 'Invalid Bingo action')
  if (
    !token(requestId) ||
    !Number.isSafeInteger(roundId) ||
    roundId < 1 ||
    Object.keys(body).some((key) => !allowed.includes(key))
  )
    throw failure(400, 'Invalid Bingo request')
}

const unpack = (row) => ({ ...row, picks: JSON.parse(row.picks) })
const reveal = (row) => ({
  id: row.id,
  startsAt: row.starts_at,
  endsAt: row.starts_at + duration,
  hash: row.hash,
  seed: row.seed,
  draw: JSON.parse(row.draw),
})

export function createBingo(db, wallet, { now = Date.now, newSeed = randomSeed } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bingo_rounds(
      id INTEGER PRIMARY KEY, starts_at INTEGER NOT NULL,
      seed TEXT NOT NULL, hash TEXT NOT NULL, draw TEXT NOT NULL, observed_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS bingo_tickets(
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      round_id INTEGER NOT NULL REFERENCES bingo_rounds(id),
      bet INTEGER NOT NULL CHECK(bet BETWEEN 1 AND 10000), picks TEXT NOT NULL,
      created_at INTEGER NOT NULL, payout INTEGER, settled_at INTEGER
    ) STRICT;
    CREATE INDEX IF NOT EXISTS bingo_feed ON bingo_tickets(round_id,created_at DESC);
    CREATE INDEX IF NOT EXISTS bingo_mine ON bingo_tickets(user_id,round_id);
    CREATE INDEX IF NOT EXISTS bingo_open ON bingo_tickets(round_id) WHERE payout IS NULL;
    CREATE TABLE IF NOT EXISTS bingo_requests(
      user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL, body TEXT NOT NULL,
      PRIMARY KEY(user_id,id)
    ) STRICT;
  `)
  const latest = db.prepare('SELECT * FROM bingo_rounds ORDER BY id DESC LIMIT 1')
  const pending = db.prepare('SELECT round_id FROM bingo_tickets WHERE payout IS NULL LIMIT 1')
  const open = db.prepare('SELECT * FROM bingo_tickets WHERE round_id=? AND payout IS NULL')
  const paid = db.prepare('UPDATE bingo_tickets SET payout=?, settled_at=? WHERE id=?')
  const recordTime = db.prepare('UPDATE bingo_rounds SET observed_at=? WHERE id=?')
  const previous = db.prepare('SELECT * FROM bingo_rounds WHERE id<=? ORDER BY id DESC LIMIT 20')
  const feed = db.prepare(`SELECT t.user_id, u.name, t.picks, t.bet, t.payout
    FROM bingo_tickets t JOIN users u ON u.id=t.user_id WHERE t.round_id=?
    ORDER BY t.created_at DESC,t.rowid DESC LIMIT 50`)
  const totals = db.prepare('SELECT COUNT(*) AS betCount FROM bingo_tickets WHERE round_id=?')
  const tickets = `SELECT id, round_id AS roundId, bet, picks, payout, created_at AS createdAt
    FROM bingo_tickets WHERE user_id=?`
  const mine = db.prepare(tickets + ' AND round_id=? ORDER BY rowid DESC')
  const history = db.prepare(
    tickets + ' AND payout IS NOT NULL ORDER BY round_id DESC,rowid DESC LIMIT 20',
  )
  const requests = db.prepare('SELECT body FROM bingo_requests WHERE user_id=? AND id=?')

  function begin(id, startsAt, at) {
    const { seed, hash } = newSeed()
    const draw = sample(balls, drawCount, makeRng(seed, 'bingo', 'room', id), 1)
    db.prepare(
      `INSERT INTO bingo_rounds(id,starts_at,seed,hash,draw,observed_at)
      VALUES(?,?,?,?,?,?)`,
    ).run(id, startsAt, seed, hash, JSON.stringify(draw), at)
    return latest.get()
  }

  function settle(round) {
    const draw = JSON.parse(round.draw)
    for (const row of open.all(round.id)) {
      const picks = JSON.parse(row.picks)
      const hits = picks.filter((n) => draw.includes(n)).length
      const value = row.bet * tables[picks.length][hits]
      const payout = coins(value, makeRng(round.seed, 'bingo', row.id, round.id))
      wallet.post(row.user_id, payout, 'payout', row.id + ':payout', row.id)
      paid.run(payout, round.starts_at + duration, row.id)
    }
  }

  // No advance reservations. Complete the latest round atomically, then open
  // a fresh countdown if the room was idle for an entire betting window.
  let lastTime = latest.get()?.observed_at ?? 0
  let pendingRound = pending.get()?.round_id
  let revision = 0
  function advance() {
    const at = Math.max(now(), lastTime)
    lastTime = at
    const state = wallet.tx(() => {
      let round = latest.get() ?? begin(1, at + bettingMs, at)
      const end = round.starts_at + duration
      if (at >= end && round.observed_at < end) settle(round)
      if (at >= end + pauseMs) {
        const start = end + pauseMs + bettingMs
        round = begin(round.id + 1, at >= start ? at + bettingMs : start, at)
      }
      const { id, hash, starts_at: startsAt } = round
      const endsAt = startsAt + duration
      const phase = at < startsAt ? 'betting' : at < endsAt ? 'drawing' : 'ended'
      const elapsed = Math.floor((at - startsAt) / ballMs)
      const count = Math.min(drawCount, Math.max(0, elapsed + 1))
      // Once a ball is public, even a restart with a corrected clock must
      // never reopen betting or hide an already announced number.
      if (elapsed >= 0 && round.observed_at < startsAt + elapsed * ballMs) recordTime.run(at, id)
      return {
        id,
        hash,
        now: at,
        startsAt,
        endsAt,
        nextAt: endsAt + pauseMs,
        phase,
        draw: JSON.parse(round.draw).slice(0, count),
      }
    })
    if (state.id !== pendingRound || state.phase === 'ended') pendingRound = undefined
    return state
  }

  let completed
  // A single clock reading drives every viewer. Query the feed once per
  // broadcast, and only when at least one viewer needs a full snapshot.
  function frame(state = advance()) {
    const { id, phase, now, draw, startsAt } = state
    const version = id + '/' + phase + '/' + revision
    const second = Math.floor((now - startsAt) / ballMs)
    let common, bets
    function view(userId, previousVersion) {
      const balance = wallet.balance(userId)
      if (previousVersion === version) return { type: 'tick', phase, id, now, draw, balance }
      if (!common) {
        const last = phase === 'ended' ? id : id - 1
        if (last !== completed?.id) completed = { id: last, recent: previous.all(last).map(reveal) }
        common = { ...state, ...totals.get(id), recent: completed.recent }
        bets = feed.all(id).map(({ name, user_id, ...row }) => {
          const digits = name.slice(-4)
          return {
            user_id,
            ...unpack(row),
            player: digits[0] + '**' + digits[3],
            avatar: Number(digits) % 6,
          }
        })
      }
      return {
        ...common,
        balance,
        bets: bets.map(({ user_id, ...bet }) => ({ ...bet, mine: user_id === userId })),
        mine: mine.all(userId, id).map(unpack),
        history: history.all(userId).map(unpack),
      }
    }
    return { view, version, second }
  }

  function result(id) {
    if (!Number.isSafeInteger(id) || id < 1) throw failure(404, 'Bingo round not found')
    const current = advance()
    if (id > current.id) throw failure(404, 'Bingo round not found')
    if (id === current.id && current.phase !== 'ended')
      throw failure(409, 'The seed is revealed when the draw ends')
    return reveal(db.prepare('SELECT * FROM bingo_rounds WHERE id=?').get(id))
  }

  function act(userId, body, allowPlay) {
    validate(body)
    const { requestId, roundId, type, ticketId, bet, picks } = body
    const input = JSON.stringify(body, Object.keys(body).sort())
    // A rejected late bet may not roll back an independent settlement.
    const state = advance()
    const changed = wallet.tx(() => {
      const prior = requests.get(userId, requestId)
      if (prior) {
        if (prior.body !== input) throw failure(409, 'Request ID reused with different input')
        return
      }
      if (state.id !== roundId || state.phase !== 'betting')
        throw failure(409, 'Betting is closed for this draw')
      if (type === 'bet') {
        allowPlay()
        if (mine.all(userId, roundId).length >= maxTickets)
          throw failure(409, 'You can have up to 5 tickets per draw')
        const id = randomUUID()
        wallet.post(userId, -bet, 'bet', id + ':bet', id)
        db.prepare(
          `INSERT INTO bingo_tickets(id,user_id,round_id,bet,picks,created_at)
          VALUES(?,?,?,?,?,?)`,
        ).run(id, userId, roundId, bet, JSON.stringify(picks), state.now)
      } else {
        const row = db
          .prepare(
            `SELECT bet FROM bingo_tickets
          WHERE id=? AND user_id=? AND round_id=? AND payout IS NULL`,
          )
          .get(ticketId, userId, roundId)
        if (!row) throw failure(404, 'Ticket not found')
        wallet.post(userId, row.bet, 'refund', ticketId + ':refund', ticketId)
        db.prepare('DELETE FROM bingo_tickets WHERE id=?').run(ticketId)
      }
      db.prepare('INSERT INTO bingo_requests(user_id,id,body) VALUES(?,?,?)').run(
        userId,
        requestId,
        input,
      )
      return true
    })
    if (changed) {
      pendingRound = type === 'bet' ? roundId : pending.get()?.round_id
      revision++
    }
    return frame(state).view(userId)
  }

  function tick() {
    if (pendingRound) advance()
  }

  function walletHistory(userId) {
    tick()
    return db
      .prepare(
        `SELECT id, 'bingo' AS game, round_id AS roundId, bet, bet AS stake,
      picks, COALESCE(payout,0) AS payout, created_at AS createdAt, settled_at AS settledAt,
      CASE WHEN payout IS NULL THEN 'active' ELSE 'settled' END AS status
      FROM bingo_tickets WHERE user_id=? ORDER BY round_id DESC,rowid DESC LIMIT 50`,
      )
      .all(userId)
      .map(unpack)
  }

  tick()
  return { view: (userId) => frame().view(userId), frame, act, result, tick, walletHistory }
}
