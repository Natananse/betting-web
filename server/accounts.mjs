import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const ADDIS_OFFSET = 3 * 60 * MINUTE
const IDLE_TIMEOUT = 75_000
const COOKIE = 'eat_session'
const GAME_IDS = new Set([
  'dice',
  'mines',
  'crash',
  'skybound',
  'bingo',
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
])

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

function requireFields(body, allowed) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => !allowed.includes(key))
  ) {
    fail(400, 'Invalid request fields.')
  }
}

function identityKey(channel, value) {
  if (typeof value !== 'string' || value.length > 254) fail(400, 'Enter a valid phone number or email.')
  if (channel === 'email') {
    const email = value.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.')
    return 'email:' + email
  }
  if (channel !== 'phone') fail(400, 'Choose phone or email.')
  const phone = value.replace(/[ ()-]/g, '').replace(/^0([79]\d{8})$/, '+251$1')
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) fail(400, 'Enter a phone number with its country code.')
  return 'phone:' + phone
}

function readCookie(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(COOKIE + '='))
  const token = cookie?.slice(COOKIE.length + 1)
  return typeof token === 'string' && /^[a-f\d]{64}$/.test(token) ? digest(token) : null
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex')
}

function dayNumber(ms) {
  return Math.floor((ms + ADDIS_OFFSET) / DAY)
}

function createAlias() {
  const first = ['Amber', 'Jade', 'Copper', 'Indigo', 'Coral', 'Gold', 'Silver', 'Violet']
  const last = ['Falcon', 'Ibex', 'Fox', 'Owl', 'Lynx', 'Crane', 'Wolf', 'Swift']
  return (
    first[randomInt(first.length)] + ' ' + last[randomInt(last.length)] + ' ' + randomInt(1000, 10000)
  )
}

function initialize(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(
      id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
      banned INTEGER NOT NULL DEFAULT 0 CHECK(banned IN (0,1)), age_confirmed_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL, limit_minutes INTEGER CHECK(limit_minutes BETWEEN 1 AND 1440),
      last_activity INTEGER NOT NULL, active_since INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_identities(
      identity TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), verified_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS identities_user ON auth_identities(user_id);
    CREATE TABLE IF NOT EXISTS sessions(
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), started_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS otp_challenges(
      id TEXT PRIMARY KEY, identity TEXT NOT NULL, code_hash TEXT NOT NULL, ip_hash TEXT NOT NULL,
      binding TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0, development INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS otp_identity ON otp_challenges(identity, created_at);
    CREATE INDEX IF NOT EXISTS otp_source ON otp_challenges(ip_hash, created_at);
    CREATE TABLE IF NOT EXISTS favorites(
      user_id TEXT NOT NULL REFERENCES users(id), game TEXT NOT NULL, PRIMARY KEY(user_id, game)
    );
    CREATE TABLE IF NOT EXISTS play_sessions(
      user_id TEXT NOT NULL REFERENCES users(id), day INTEGER NOT NULL, duration_ms INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(user_id, day)
    );
    CREATE TABLE IF NOT EXISTS admin_audit(
      id INTEGER PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(id), target TEXT NOT NULL REFERENCES users(id),
      action TEXT NOT NULL, reason TEXT NOT NULL, amount INTEGER NOT NULL, request_key TEXT,
      created_at INTEGER NOT NULL, UNIQUE(actor,request_key)
    );
    CREATE TRIGGER IF NOT EXISTS admin_audit_no_update BEFORE UPDATE ON admin_audit BEGIN SELECT RAISE(ABORT, 'Immutable audit record'); END;
    CREATE TRIGGER IF NOT EXISTS admin_audit_no_delete BEFORE DELETE ON admin_audit BEGIN SELECT RAISE(ABORT, 'Immutable audit record'); END;
  `)
}

function otpDelivery(options) {
  if (options.sendOtp) return { send: options.sendOtp, development: false }
  const endpoint = process.env.EAT_OTP_WEBHOOK_URL
  const secret = process.env.EAT_OTP_WEBHOOK_TOKEN
  if (endpoint && secret) {
    if (new URL(endpoint).protocol !== 'https:') throw new Error('EAT_OTP_WEBHOOK_URL must use HTTPS.')
    return {
      development: false,
      async send(payload) {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + secret },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(8000),
          redirect: 'error',
        })
        if (!response.ok) throw new Error('Delivery unavailable')
      },
    }
  }
  if (process.env.NODE_ENV !== 'production' && process.env.EAT_DEV_OTP === '1') {
    return { development: true, send: async () => {} }
  }
  return null
}

export function registerAccounts(app, db, wallet, options = {}) {
  initialize(db)
  const now = options.now ?? Date.now
  const pepper = randomBytes(32)
  const delivery = otpDelivery(options)
  const admins = new Set(
    options.adminIdentities ??
      (process.env.EAT_ADMIN_IDENTITIES || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
  )
  const readUser = db.prepare(
    'SELECT *, NOT EXISTS(SELECT 1 FROM auth_identities WHERE user_id = users.id) AS guest FROM users WHERE id=?',
  )
  const addTime = db.prepare(
    'INSERT INTO play_sessions(user_id,day,duration_ms) VALUES(?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET duration_ms=duration_ms+excluded.duration_ms',
  )

  function createUser(ts) {
    const id = randomBytes(16).toString('hex')
    db.prepare(
      'INSERT INTO users(id,name,created_at,age_confirmed_at,last_activity,active_since) VALUES(?,?,?,?,?,?)',
    ).run(id, createAlias(), ts, ts, ts, ts)
    wallet.open(id)
    return id
  }

  function issueSession(userId, ts, oldSessionId = null) {
    if (oldSessionId) db.prepare('DELETE FROM sessions WHERE id=?').run(oldSessionId)
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(ts)
    const token = randomBytes(32).toString('hex')
    db.prepare('INSERT INTO sessions(id,user_id,started_at,expires_at) VALUES(?,?,?,?)').run(
      digest(token),
      userId,
      ts,
      ts + 30 * DAY,
    )
    return token
  }

  function setCookie(req, res, token) {
    res.cookie(COOKIE, token, {
      httpOnly: true,
      secure: req.secure || process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: token ? 30 * DAY : 0,
    })
  }

  function lookupSession(req) {
    const id = readCookie(req)
    const session = id
      ? db.prepare('SELECT * FROM sessions WHERE id=? AND expires_at>?').get(id, now())
      : null
    return session ? { session, user: readUser.get(session.user_id) } : null
  }

  const activeSession = db.prepare(
    'SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>? AND u.banned=0',
  )
  function isSessionActive(id) {
    return Boolean(activeSession.get(id, now()))
  }

  function auth(req, _res, next) {
    const found = lookupSession(req)
    if (!found)
      return next(Object.assign(new Error('Sign in or continue as a guest.'), { status: 401 }))
    if (found.user.banned)
      return next(Object.assign(new Error('This account is restricted.'), { status: 403 }))
    Object.assign(req, found)
    next()
  }

  function admin(req, _res, next) {
    if (req.user.role !== 'admin')
      return next(Object.assign(new Error('Administrator access required.'), { status: 403 }))
    next()
  }

  // Tabs and devices share a single clock. Split the last active interval at Addis Ababa midnight.
  function playStatus(userId) {
    return wallet.tx(() => {
      const ts = now()
      const row = readUser.get(userId)
      const start = row.last_activity
      const end = Math.max(start, Math.min(ts, start + IDLE_TIMEOUT))
      const midnight = (dayNumber(start) + 1) * DAY - ADDIS_OFFSET
      if (end > start) addTime.run(userId, dayNumber(start), Math.min(end, midnight) - start)
      if (end > midnight) addTime.run(userId, dayNumber(end), end - midnight)
      const activeSince = ts - start > IDLE_TIMEOUT ? ts : row.active_since
      db.prepare('UPDATE users SET last_activity=?, active_since=? WHERE id=?').run(
        Math.max(ts, start),
        activeSince,
        userId,
      )
      const duration =
        db
          .prepare('SELECT duration_ms FROM play_sessions WHERE user_id=? AND day=?')
          .get(userId, dayNumber(ts))?.duration_ms ?? 0
      return {
        elapsedSeconds: Math.max(0, Math.floor((ts - activeSince) / 1000)),
        todaySeconds: Math.floor(duration / 1000),
        limitMinutes: row.limit_minutes,
        limited: row.limit_minutes !== null && duration >= row.limit_minutes * MINUTE,
      }
    })
  }

  function allowPlay(req) {
    if (playStatus(req.user.id).limited) fail(403, 'Your daily play-time limit has been reached.')
  }

  function sessionView(userId) {
    const user = readUser.get(userId)
    return {
      user: { id: user.id, name: user.name, role: user.role, guest: Boolean(user.guest) },
      balance: wallet.balance(userId),
      play: playStatus(userId),
    }
  }

  function favorites(userId) {
    return {
      games: db
        .prepare('SELECT game FROM favorites WHERE user_id=? ORDER BY game')
        .all(userId)
        .map((x) => x.game),
    }
  }

  // Cross-site form submissions and credentialed fetches cannot change account or game state.
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
    const origin = req.get('origin')
    if (req.get('sec-fetch-site') === 'cross-site') fail(403, 'Cross-site request rejected.')
    if (origin) {
      let host
      try {
        host = new URL(origin).host
      } catch {
        fail(403, 'Invalid origin.')
      }
      if (host !== req.get('host')) fail(403, 'Cross-site request rejected.')
    }
    if (!req.is('application/json')) fail(415, 'Send an application/json request.')
    next()
  })

  app.get('/api/me', auth, (req, res) => res.json(sessionView(req.user.id)))
  app.post('/api/auth/guest', (req, res) => {
    requireFields(req.body, ['ageConfirmed'])
    if (req.body.ageConfirmed !== true) fail(400, 'You must confirm you are 18 or older.')
    const found = lookupSession(req)
    if (found?.user.banned) fail(403, 'This account is restricted.')
    if (found) return res.json(sessionView(found.user.id))
    const ts = now()
    const { userId, token } = wallet.tx(() => {
      const userId = createUser(ts)
      return { userId, token: issueSession(userId, ts) }
    })
    setCookie(req, res, token)
    res.status(201).json(sessionView(userId))
  })

  app.post('/api/auth/otp/request', async (req, res) => {
    requireFields(req.body, ['identifier', 'channel', 'ageConfirmed'])
    if (req.body.ageConfirmed !== true) fail(400, 'You must confirm you are 18 or older.')
    const identity = identityKey(req.body.channel, req.body.identifier)
    if (!delivery) fail(503, 'Code delivery is unavailable. Guest play is available.')
    if (delivery.development) {
      const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
      if (
        !loopback.includes(req.socket.remoteAddress) ||
        !['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)
      ) {
        fail(503, 'Development codes require localhost.')
      }
    }
    const binding = lookupSession(req)
    if (binding?.user.banned) fail(403, 'This account is restricted.')
    const ts = now()
    const ipHash = createHmac('sha256', pepper)
      .update(req.ip || '')
      .digest('hex')
    const code = String(randomInt(1_000_000)).padStart(6, '0')
    const id = randomBytes(16).toString('hex')
    const codeHash = createHmac('sha256', pepper)
      .update(id + ':' + code)
      .digest('hex')
    wallet.tx(() => {
      db.prepare('DELETE FROM otp_challenges WHERE created_at < ?').run(ts - DAY)
      const context = db
        .prepare(
          'SELECT COUNT(*) AS n, MAX(created_at) AS latest FROM otp_challenges WHERE identity=? AND created_at>?',
        )
        .get(identity, ts - 60 * MINUTE)
      const source = db
        .prepare('SELECT COUNT(*) AS n FROM otp_challenges WHERE ip_hash=? AND created_at>?')
        .get(ipHash, ts - 60 * MINUTE)
      if (context.n >= 5 || (context.latest !== null && ts - context.latest < MINUTE) || source.n >= 20)
        fail(429, 'Please wait before requesting another code.')
      db.prepare('UPDATE otp_challenges SET used=1 WHERE identity=?').run(identity)
      db.prepare(
        'INSERT INTO otp_challenges(id,identity,code_hash,ip_hash,binding,created_at,expires_at,development) VALUES(?,?,?,?,?,?,?,?)',
      ).run(
        id,
        identity,
        codeHash,
        ipHash,
        binding?.session.id ?? null,
        ts,
        ts + 5 * MINUTE,
        delivery.development ? 1 : 0,
      )
    })
    try {
      await delivery.send({
        channel: req.body.channel,
        identifier: identity.slice(identity.indexOf(':') + 1),
        code,
        expiresIn: 300,
      })
    } catch {
      db.prepare('UPDATE otp_challenges SET used=1 WHERE id=?').run(id)
      fail(503, 'Code delivery failed. Try again later.')
    }
    res
      .status(201)
      .json({ challengeId: id, expiresIn: 300, ...(delivery.development ? { devCode: code } : {}) })
  })

  app.post('/api/auth/otp/verify', (req, res) => {
    requireFields(req.body, ['challengeId', 'code'])
    const { challengeId, code } = req.body
    if (
      typeof challengeId !== 'string' ||
      !/^[a-f0-9]{32}$/.test(challengeId) ||
      typeof code !== 'string' ||
      !/^\d{6}$/.test(code)
    )
      fail(400, 'Enter the six-digit code.')
    const binding = lookupSession(req)
    if (binding?.user.banned) fail(403, 'This account is restricted.')
    const ts = now()
    const result = wallet.tx(() => {
      const challenge = db.prepare('SELECT * FROM otp_challenges WHERE id=?').get(challengeId)
      if (
        !challenge ||
        challenge.binding !== (binding?.session.id ?? null) ||
        challenge.expires_at <= ts ||
        challenge.used ||
        challenge.attempts >= 5
      )
        return null
      const expected = createHmac('sha256', pepper)
        .update(challengeId + ':' + code)
        .digest()
      if (!timingSafeEqual(expected, Buffer.from(challenge.code_hash, 'hex'))) {
        db.prepare('UPDATE otp_challenges SET attempts=attempts+1 WHERE id=?').run(challengeId)
        return null
      }
      db.prepare('UPDATE otp_challenges SET used=1 WHERE id=?').run(challengeId)
      const identity = db
        .prepare('SELECT user_id FROM auth_identities WHERE identity=?')
        .get(challenge.identity)
      const id = identity?.user_id ?? (binding?.user.guest ? binding.user.id : createUser(ts))
      const user = readUser.get(id)
      if (user.banned || (challenge.development && user.role === 'admin')) return { denied: true }
      if (!identity)
        db.prepare('INSERT INTO auth_identities VALUES(?,?,?)').run(challenge.identity, id, ts)
      if (!challenge.development && admins.has(challenge.identity))
        db.prepare("UPDATE users SET role='admin' WHERE id=?").run(id)
      return { id, token: issueSession(id, ts, binding?.session.id) }
    })
    if (!result) fail(401, 'Invalid or expired code.')
    if (result.denied) fail(403, 'Account access denied.')
    setCookie(req, res, result.token)
    res.json(sessionView(result.id))
  })

  app.post('/api/auth/logout', (req, res) => {
    requireFields(req.body, [])
    const cookieId = readCookie(req)
    if (cookieId) db.prepare('DELETE FROM sessions WHERE id=?').run(cookieId)
    setCookie(req, res, '')
    res.json({ ok: true })
  })

  app.get('/api/responsible-play', auth, (req, res) => res.json(playStatus(req.user.id)))
  app.post('/api/responsible-play', auth, (req, res) => {
    requireFields(req.body, ['limitMinutes'])
    if (Object.hasOwn(req.body, 'limitMinutes')) {
      const limit = req.body.limitMinutes
      if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 1440))
        fail(400, 'Enter a daily limit from 1 to 1,440 minutes.')
      db.prepare('UPDATE users SET limit_minutes=? WHERE id=?').run(limit, req.user.id)
    }
    res.json(playStatus(req.user.id))
  })
  app.get('/api/favorites', auth, (req, res) => res.json(favorites(req.user.id)))
  app.put('/api/favorites/:game', auth, (req, res) => {
    requireFields(req.body, ['favorite'])
    if (!GAME_IDS.has(req.params.game) || typeof req.body.favorite !== 'boolean')
      fail(400, 'Invalid game or favorite setting.')
    if (req.body.favorite)
      db.prepare('INSERT OR IGNORE INTO favorites VALUES(?,?)').run(req.user.id, req.params.game)
    else
      db.prepare('DELETE FROM favorites WHERE user_id=? AND game=?').run(req.user.id, req.params.game)
    res.json(favorites(req.user.id))
  })

  const outcomes = `SELECT id,user_id,game,stake,payout,settled_at FROM rounds WHERE status='settled'
    ${
      options.includeSkybound
        ? "UNION ALL SELECT id,user_id,'skybound',bet,payout,settled_at FROM skybound_bets WHERE payout IS NOT NULL"
        : ''
    }
    ${
      options.includeBingo
        ? "UNION ALL SELECT id,user_id,'bingo',bet,payout,settled_at FROM bingo_tickets WHERE payout IS NOT NULL"
        : ''
    }`
  app.get('/api/leaderboard', (req, res) => {
    const period = req.query.period ?? 'daily'
    if (!['daily', 'weekly'].includes(period)) fail(400, 'Choose daily or weekly.')
    const today = dayNumber(now())
    // Monday is the start of a local calendar week. Unix day zero was Thursday.
    const start = (today - (period === 'weekly' ? (today + 3) % 7 : 0)) * DAY - ADDIS_OFFSET
    const entries = db
      .prepare(
        `SELECT u.name,r.game,r.payout,r.settled_at AS at FROM (${outcomes}) r
      JOIN users u ON u.id=r.user_id WHERE r.settled_at>=? AND r.payout>r.stake AND u.banned=0
      ORDER BY r.payout DESC,r.settled_at ASC,r.id ASC LIMIT 25`,
      )
      .all(start)
    res.json({ period, entries })
  })

  app.get('/api/admin/users', auth, admin, (req, res) => {
    const search = req.query.search ?? ''
    if (typeof search !== 'string' || search.length > 100) fail(400, 'Invalid search.')
    const users = db
      .prepare(
        `SELECT id,name,banned,role FROM users WHERE instr(lower(name),lower(?))>0 OR id=?
      ORDER BY created_at DESC,id LIMIT 100`,
      )
      .all(search, search)
      .map((user) => ({ ...user, banned: Boolean(user.banned), balance: wallet.balance(user.id) }))
    res.json({ users })
  })

  app.post('/api/admin/users/:id/adjust', auth, admin, (req, res) => {
    requireFields(req.body, ['amount', 'reason', 'idempotencyKey'])
    const { amount, reason, idempotencyKey: key } = req.body
    if (
      !Number.isSafeInteger(amount) ||
      amount === 0 ||
      Math.abs(amount) > 10_000_000 ||
      typeof reason !== 'string' ||
      !reason.trim() ||
      reason.length > 200 ||
      typeof key !== 'string' ||
      !/^[a-zA-Z0-9:_-]{8,128}$/.test(key)
    )
      fail(400, 'Provide an amount, reason, and valid request key.')
    const id = req.params.id
    wallet.tx(() => {
      if (!readUser.get(id)) fail(404, 'Unknown user.')
      const prior = db
        .prepare('SELECT * FROM admin_audit WHERE actor=? AND request_key=?')
        .get(req.user.id, key)
      if (prior) {
        if (prior.target !== id || prior.amount !== amount || prior.reason !== reason)
          fail(409, 'Request key already used for a different adjustment.')
        return
      }
      wallet.post(
        id,
        amount,
        'admin_adjustment',
        'adjust:' + req.user.id + ':' + key,
        null,
        req.user.id,
      )
      db.prepare(
        "INSERT INTO admin_audit(actor,target,action,reason,amount,request_key,created_at) VALUES(?,?,'adjust',?,?,?,?)",
      ).run(req.user.id, id, reason, amount, key, now())
    })
    res.json({ balance: wallet.balance(id) })
  })

  app.post('/api/admin/users/:id/ban', auth, admin, (req, res) => {
    requireFields(req.body, ['banned', 'reason'])
    const { banned, reason } = req.body
    if (
      typeof banned !== 'boolean' ||
      typeof reason !== 'string' ||
      !reason.trim() ||
      reason.length > 200
    )
      fail(400, 'Provide a ban setting and reason.')
    const id = req.params.id
    if (id === req.user.id && banned) fail(400, 'You cannot restrict your own account.')
    wallet.tx(() => {
      const target = readUser.get(id)
      if (!target) fail(404, 'Unknown user.')
      if (Boolean(target.banned) === banned) return
      db.prepare('UPDATE users SET banned=? WHERE id=?').run(Number(banned), id)
      db.prepare(
        "INSERT INTO admin_audit(actor,target,action,reason,amount,created_at) VALUES(?,?,'ban',?,?,?)",
      ).run(req.user.id, id, reason, Number(banned), now())
    })
    res.json({ banned })
  })

  app.get('/api/admin/stats', auth, admin, (_req, res) => {
    const games = db
      .prepare(
        `SELECT game,COUNT(*) AS rounds,SUM(stake) AS wagered,SUM(payout) AS paid,
      1.0*SUM(payout)/NULLIF(SUM(stake),0) AS rtp FROM (${outcomes}) GROUP BY game ORDER BY game`,
      )
      .all()
    res.json({ games })
  })

  app.get('/api/admin/rtp', auth, admin, (_req, res) => {
    let reports = []
    try {
      const report = JSON.parse(
        readFileSync(options.rtpReportFile ?? new URL('../reports/rtp.json', import.meta.url), 'utf8'),
      )
      reports = Array.isArray(report) ? report : report.reports
      if (!Array.isArray(reports)) throw Error('Invalid RTP report')
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
    res.json({ reports })
  })
  return { auth, allowPlay, lookupSession, isSessionActive, playStatus }
}
