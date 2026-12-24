import { randomUUID } from 'node:crypto'
import { makeRng, newSeed as randomSeed } from './fairness.mjs'
import crash, { liveMultiplier } from './games/crash.mjs'
import { coins, integer, targetHundredths } from './games/math.mjs'
import { failure } from './wallet.mjs'

const BOARDING_MS = 8000
const PAUSE_MS = 3000
const CAP = 100000 // Multipliers are stored and compared in hundredths.
const token = (s) => typeof s === 'string' && /^[\w-]{12,96}$/.test(s)

export const skyboundGame = {
  id: 'skybound',
  shared: true,
  rtp: crash.rtp,
  description:
    'Join the shared flight with up to two bets. Cancel before takeoff or cash out before the flight ends. Automatic targets work while disconnected.',
  rules: { ...crash.rules, slots: 2, bettingMs: BOARDING_MS, pauseMs: PAUSE_MS },
}

function validate(body) {
  const { type, requestId, flightId, slot, bet, betId } = body ?? {}
  const allowed = ['type', 'requestId', 'flightId', 'slot']
  if (type === 'bet') allowed.push('bet', 'autoCashout')
  else allowed.push('betId')
  if (
    !['bet', 'cancel', 'cashout'].includes(type) ||
    !token(requestId) ||
    !Number.isSafeInteger(flightId) ||
    flightId < 1 ||
    !integer(slot, 1, 2) ||
    (type === 'bet' ? !integer(bet, 1, 10000) : !token(betId)) ||
    Object.keys(body).some((k) => !allowed.includes(k))
  )
    throw failure(400, 'Invalid flight, stake or action')
  return body.autoCashout == null ? null : targetHundredths(body.autoCashout)
}

// A flight is shared by all players, so its seed stays private until the
// entire flight ends, even when every passenger has already cashed out.
export function createSkybound(db, wallet, { now = Date.now, newSeed = randomSeed } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS skybound_flights(
      id INTEGER PRIMARY KEY, starts_at INTEGER, seed TEXT NOT NULL, hash TEXT NOT NULL,
      bust INTEGER NOT NULL CHECK(bust BETWEEN 100 AND 100000),
      observed_at INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE IF NOT EXISTS skybound_bets(
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      flight_id INTEGER NOT NULL REFERENCES skybound_flights(id),
      slot INTEGER NOT NULL CHECK(slot IN (1,2)), bet INTEGER NOT NULL CHECK(bet BETWEEN 1 AND 10000),
      auto INTEGER, cashout INTEGER, payout INTEGER, created_at INTEGER NOT NULL, settled_at INTEGER,
      UNIQUE(flight_id,user_id,slot)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS skybound_pending ON skybound_bets(flight_id,user_id) WHERE payout IS NULL;
    CREATE INDEX IF NOT EXISTS skybound_feed ON skybound_bets(flight_id,created_at DESC);
    CREATE INDEX IF NOT EXISTS skybound_owner ON skybound_bets(user_id,settled_at DESC);
    CREATE TABLE IF NOT EXISTS skybound_requests(
      user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL, body TEXT NOT NULL,
      PRIMARY KEY(user_id,id)
    ) STRICT;
  `)

  // The next commitment is visible before anyone can reserve a seat on it.
  function prepareFlight(id, startsAt = null) {
    const { seed, hash } = newSeed()
    const u = makeRng(seed, 'skybound', 'room', id).float()
    const bust = Math.max(100, Math.min(CAP, Math.floor(99 / (1 - u))))
    db.prepare('INSERT INTO skybound_flights(id, starts_at, seed, hash, bust) VALUES(?,?,?,?,?)').run(
      id,
      startsAt,
      seed,
      hash,
      bust
    )
  }

  let revision = 0
  function settle(bet, flight, cashout, at) {
    const payout =
      cashout === null
        ? 0
        : coins((bet.bet * cashout) / 100, makeRng(flight.seed, 'skybound', bet.id, flight.id))
    wallet.post(bet.user_id, payout, 'payout', bet.id + ':payout', bet.id)
    db.prepare('UPDATE skybound_bets SET cashout=?,payout=?,settled_at=? WHERE id=?').run(
      cashout,
      payout,
      at,
      bet.id
    )
    revision++
  }

  const current = db.prepare(
    'SELECT * FROM skybound_flights WHERE starts_at IS NOT NULL ORDER BY id DESC LIMIT 1'
  )
  const open = db.prepare('SELECT * FROM skybound_bets WHERE flight_id=? AND payout IS NULL')
  const pending = db.prepare('SELECT 1 FROM skybound_bets WHERE payout IS NULL LIMIT 1')
  const saved = current.get()
  // A restart during a clock correction must not show a lower multiplier
  // than a collection already recorded on this flight.
  let lastTime = saved
    ? Math.max(
        saved.observed_at,
        db.prepare('SELECT MAX(settled_at) AS at FROM skybound_bets WHERE flight_id=?').get(saved.id)
          .at ?? 0
      )
    : 0

  function advance() {
    const at = Math.max(now(), lastTime)
    lastTime = at
    return wallet.tx(() => {
      let flight = current.get()
      if (!flight) {
        prepareFlight(1, at + BOARDING_MS)
        prepareFlight(2)
        flight = current.get()
      }
      while (true) {
        const { id, starts_at: startsAt, bust } = flight
        const live = Math.round(liveMultiplier(startsAt, at) * 100)
        // Like solo Crash, a target equal to the bust pays. The next hundredth
        // ends the flight, except for instant crashes and the mandatory cap.
        const duration =
          bust === 100
            ? 0
            : Math.ceil(crash.rules.growthIntervalMs * Math.log(Math.min(CAP, bust + 1) / 100))
        const endsAt = startsAt + duration
        const phase = at < startsAt ? 'betting' : at < endsAt ? 'flying' : 'ended'
        if (phase !== 'betting') {
          // Checkpoint transitions so a system clock correction, even across
          // restarts, cannot reopen betting on an already revealed outcome.
          if (flight.observed_at < (phase === 'ended' ? endsAt : startsAt))
            db.prepare('UPDATE skybound_flights SET observed_at=? WHERE id=?').run(at, id)
          for (const bet of open.all(id)) {
            if (bet.auto && bet.auto <= live && bet.auto <= bust) settle(bet, flight, bet.auto, at)
            else if (phase === 'ended') settle(bet, flight, bust === CAP ? CAP : null, at)
          }
        }
        if (at < endsAt + PAUSE_MS) {
          return { flight, at, phase, multiplier: phase === 'ended' ? bust : live }
        }
        // Recover a booked flight on its original timeline after downtime.
        // Empty rooms can resume with a fresh countdown instead of backfilling.
        let nextStart = endsAt + PAUSE_MS + BOARDING_MS
        if (at >= nextStart && !open.get(id + 1)) nextStart = at + BOARDING_MS
        db.prepare('UPDATE skybound_flights SET starts_at=? WHERE id=?').run(nextStart, id + 1)
        prepareFlight(id + 2)
        flight = current.get()
      }
    })
  }

  function apply(userId, body, allowPlay, { flight, phase, multiplier, at }) {
    const auto = validate(body)
    const { requestId, type, flightId, slot, bet, betId } = body
    const input = JSON.stringify(body, Object.keys(body).sort())
    wallet.tx(() => {
      const previous = db
        .prepare('SELECT body FROM skybound_requests WHERE user_id=? AND id=?')
        .get(userId, requestId)
      if (previous) {
        if (previous.body !== input) throw failure(409, 'Request ID reused with different input')
        return
      }
      const boarding = phase === 'betting' ? flight.id : flight.id + 1
      if (type === 'bet') {
        if (flightId !== boarding) throw failure(409, 'Betting is closed for this flight')
        allowPlay()
        if (
          db
            .prepare('SELECT 1 FROM skybound_bets WHERE flight_id=? AND user_id=? AND slot=?')
            .get(flightId, userId, slot)
        )
          throw failure(409, 'This slot is already booked')
        const id = randomUUID()
        wallet.post(userId, -bet, 'bet', id + ':bet', id)
        db.prepare(
          'INSERT INTO skybound_bets(id,user_id,flight_id,slot,bet,auto,created_at) VALUES(?,?,?,?,?,?,?)'
        ).run(id, userId, flightId, slot, bet, auto, at)
      } else {
        const ticket = db
          .prepare('SELECT * FROM skybound_bets WHERE id=? AND user_id=?')
          .get(betId, userId)
        if (!ticket) throw failure(404, 'Bet not found')
        if (ticket.slot !== slot || ticket.flight_id !== flightId || ticket.payout !== null)
          throw failure(409, 'Bet is no longer available')
        if (type === 'cancel') {
          if (flightId !== boarding) throw failure(409, 'This flight has already started')
          wallet.post(userId, ticket.bet, 'refund', betId + ':refund', betId)
          db.prepare('DELETE FROM skybound_bets WHERE id=?').run(betId)
        } else {
          if (flightId !== flight.id || phase !== 'flying' || multiplier < 101)
            throw failure(409, 'The flight must reach 1.01× to collect')
          settle(ticket, flight, multiplier, at)
        }
      }
      db.prepare('INSERT INTO skybound_requests(user_id,id,body) VALUES(?,?,?)').run(
        userId,
        requestId,
        input
      )
      revision++
    })
  }

  const details = `SELECT id, flight_id AS flightId, slot, bet, auto/100.0 AS autoCashout,
    cashout/100.0 AS cashout, payout FROM skybound_bets WHERE user_id=?`
  const mine = db.prepare(details + ' AND flight_id IN (?,?) ORDER BY flight_id,slot')
  const history = db.prepare(
    details + ' AND payout IS NOT NULL ORDER BY settled_at DESC,rowid DESC LIMIT 20'
  )
  const publicFields = 'b.user_id, u.name AS player, b.slot, b.bet, b.cashout/100.0 AS cashout, b.payout'
  const feed = db.prepare(`SELECT ${publicFields} FROM skybound_bets b JOIN users u ON u.id=b.user_id
    WHERE b.flight_id=? ORDER BY b.created_at DESC,b.rowid DESC LIMIT 50`)
  const totals = db.prepare(`SELECT COUNT(*) AS betCount, COUNT(cashout) AS paidCount,
    COALESCE(SUM(payout),0) AS totalPayout FROM skybound_bets WHERE flight_id=?`)
  const winners = db.prepare(`SELECT b.flight_id AS flightId, ${publicFields}
    FROM skybound_bets b JOIN users u ON u.id=b.user_id
    WHERE b.flight_id BETWEEN ? AND ? AND b.payout>0
    ORDER BY b.payout DESC,b.flight_id DESC,b.rowid DESC LIMIT 20`)
  const reveals = 'SELECT id, bust/100.0 AS bust, hash, seed FROM skybound_flights'
  const recent = db.prepare(reveals + ' WHERE id<=? ORDER BY id DESC LIMIT 20')
  const next = db.prepare('SELECT hash FROM skybound_flights WHERE id=?')

  // Completed flights cannot change. Refresh their feeds only as a flight ends
  // or the next countdown begins, and apply ownership flags per viewer below.
  let previous = null
  let completed
  function publicBets(rows, userId) {
    return rows.map(({ user_id, ...bet }) => ({ ...bet, mine: user_id === userId }))
  }

  function result(id) {
    if (!Number.isSafeInteger(id) || !next.get(id)) throw failure(404, 'Flight not found')
    const { flight, phase } = advance()
    if (id > flight.id || (id === flight.id && phase !== 'ended'))
      throw failure(409, 'The seed is revealed when the flight ends')
    return db.prepare(reveals + ' WHERE id=?').get(id)
  }

  function walletHistory(userId) {
    tick()
    return db
      .prepare(
        `SELECT id, 'skybound' AS game, flight_id AS flightId, bet, bet AS stake, slot,
      auto/100.0 AS autoCashout, cashout/100.0 AS cashout, COALESCE(payout,0) AS payout,
      CASE WHEN payout IS NULL THEN 'active' ELSE 'settled' END AS status,
      created_at AS createdAt, settled_at AS settledAt FROM skybound_bets
      WHERE user_id=? ORDER BY created_at DESC,rowid DESC LIMIT 50`
      )
      .all(userId)
  }

  // Give a socket a complete snapshot on connection and when a flight,
  // phase or bet changes. Otherwise only the clock and wallet are needed.
  function frame({ flight, phase, multiplier, at } = advance()) {
    const { id, hash, starts_at: startsAt } = flight
    const version = id + '/' + phase + '/' + revision
    let common, bets, prior, top
    function view(userId, previousVersion) {
      const progress = {
        now: at,
        id,
        phase,
        multiplier: multiplier / 100,
        balance: wallet.balance(userId),
      }
      if (previousVersion === version) return { type: 'tick', ...progress }
      // Query room data once across viewers. Private fields are per owner.
      if (!common) {
        const last = phase === 'ended' ? id : id - 1
        if (completed?.id !== last) {
          const flights = recent.all(last)
          const ranked = flights.length ? winners.all(flights.at(-1).id, last) : []
          completed = { id: last, recent: flights, top: ranked }
        }
        if (id > 1 && previous?.id !== id - 1)
          previous = { id: id - 1, ...totals.get(id - 1), bets: feed.all(id - 1) }
        common = {
          startsAt,
          hash,
          nextHash: next.get(id + 1).hash,
          recent: completed.recent,
          ...totals.get(id),
        }
        bets = feed.all(id)
        prior = previous
        top = completed.top
      }
      return {
        ...progress,
        ...common,
        bets: publicBets(bets, userId),
        previous: prior && { ...prior, bets: publicBets(prior.bets, userId) },
        top: publicBets(top, userId),
        mine: mine.all(userId, id, id + 1),
        history: history.all(userId),
      }
    }
    return { version, view }
  }

  function tick() {
    if (pending.get()) advance()
  }

  function act(userId, body, allowPlay) {
    // Independent settlement must survive even if a late action is rejected.
    const state = advance()
    apply(userId, body, allowPlay, state)
    return frame(state).view(userId)
  }

  tick() // Reconcile outstanding stakes before accepting requests on restart.
  return { tick, frame, act, result, walletHistory }
}
