import express from 'express'
import compression from 'compression'
import { WebSocketServer, WebSocket } from 'ws'
import { createServer } from 'node:http'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { registerAccounts } from './accounts.mjs'
import { createWallet, openDatabase, failure } from './wallet.mjs'
import { createRounds, localDay } from './rounds.mjs'
import { createSkybound, skyboundGame } from './skybound.mjs'
import { registerBingoChat } from './bingo-chat.mjs'
import { bingoGame, createBingo } from './bingo.mjs'
import { games } from './games/registry.mjs'
const project = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Only the solo engines in games can accept generic /rounds requests.
const catalog = { ...games, skybound: skyboundGame, bingo: bingoGame }

export function createApp({
  db = openDatabase(),
  accountOptions,
  skyboundOptions,
  bingoOptions,
  rateLimit = 400,
} = {}) {
  const app = express(),
    server = createServer(app),
    wallet = createWallet(db),
    rounds = createRounds(db, wallet)
  app.disable('x-powered-by')
  app.use(compression())
  const bins = new Map()
  function allowed(key, limit) {
    const now = Date.now(),
      b = bins.get(key)
    if (!b || now >= b.until) {
      bins.set(key, { n: 1, until: now + 60000 })
      return true
    }
    return ++b.n <= limit
  }
  const cleanup = setInterval(() => {
    for (const [k, b] of bins) if (Date.now() >= b.until) bins.delete(k)
  }, 60000).unref()
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; media-src 'self'; font-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
    })
    next()
  })
  app.use('/api', (req, res, next) => {
    if (!allowed(req.ip, rateLimit)) {
      res.set('Retry-After', '60')
      return next(failure(429, 'Too many requests. Try again in a minute.'))
    }
    next()
  })
  app.use(express.json({ limit: '12kb', strict: true }))
  const { auth, allowPlay, lookupSession, isSessionActive } = registerAccounts(app, db, wallet, {
    ...accountOptions,
    includeSkybound: true,
    includeBingo: true,
  })
  registerBingoChat(app, auth)
  const bingo = createBingo(db, wallet, bingoOptions)
  app.get('/api/bingo', auth, (req, res) => res.json(bingo.view(req.user.id)))
  app.get('/api/bingo/:id', auth, (req, res) => res.json(bingo.result(Number(req.params.id))))
  app.post('/api/bingo', auth, (req, res) =>
    res.json(bingo.act(req.user.id, req.body, () => allowPlay(req))),
  )
  const skybound = createSkybound(db, wallet, skyboundOptions)
  app.get('/api/skybound', auth, (req, res) => res.json(skybound.frame().view(req.user.id)))
  app.get('/api/skybound/:flightId', auth, (req, res) =>
    res.json(skybound.result(Number(req.params.flightId))),
  )
  app.post('/api/skybound', auth, (req, res) =>
    res.json(skybound.act(req.user.id, req.body, () => allowPlay(req))),
  )
  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.get('/api/games', (_req, res) =>
    res.json({
      games: Object.values(catalog).map(({ id, rtp, description, shared }) => ({
        id, rtp, description, shared,
      })),
    }),
  )
  app.get('/api/games/:id/rules', (req, res) => {
    if (!Object.hasOwn(catalog, req.params.id)) throw failure(404, 'Unknown game')
    res.json({ rules: catalog[req.params.id].rules ?? {} })
  })
  app.get('/api/wallet', auth, (req, res) => {
    const used = db
      .prepare('SELECT 1 FROM ledger WHERE user_id=? AND ref=?')
      .get(req.user.id, 'bonus:' + localDay())
    res.json({ balance: wallet.balance(req.user.id), dailyBonus: 1000, bonusAvailable: !used })
  })
  app.post('/api/wallet/bonus', auth, (req, res) =>
    res.json({ balance: wallet.post(req.user.id, 1000, 'daily bonus', 'bonus:' + localDay()) }),
  )
  app.post('/api/wallet/reset', auth, (req, res) => {
    const id = req.user.id
    const balance = wallet.tx(() => {
      if (wallet.balance(id) !== 0) throw failure(409, 'Reset is available at zero coins')
      if (
        db.prepare("SELECT 1 FROM rounds WHERE user_id=? AND status='active'").get(id) ||
        db.prepare('SELECT 1 FROM skybound_bets WHERE user_id=? AND payout IS NULL').get(id) ||
        db.prepare('SELECT 1 FROM bingo_tickets WHERE user_id=? AND payout IS NULL').get(id)
      )
        throw failure(409, 'Finish your open rounds before resetting')
      const last = db.prepare('SELECT MAX(id) id FROM ledger WHERE user_id=?').get(id)
      return wallet.post(id, 10000, 'reset', 'reset:' + last.id)
    })
    res.json({ balance })
  })
  app.get('/api/wallet/ledger', auth, (req, res) =>
    res.json({
      entries: db
        .prepare(
          'SELECT id,delta,balance,reason,round_id AS roundId,created_at AS createdAt FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 100',
        )
        .all(req.user.id),
    }),
  )
  app.post('/api/fairness/commit', auth, (req, res) => res.json(rounds.commit(req.user.id)))
  app.post('/api/rounds', auth, (req, res) =>
    res.json(rounds.start(req.user.id, req.body, () => allowPlay(req))),
  )
  app.post('/api/rounds/:id/actions', auth, (req, res) =>
    res.json(rounds.act(req.user.id, req.params.id, req.body, () => allowPlay(req))),
  )
  app.get('/api/rounds/:id/verify', auth, (req, res) =>
    res.json(rounds.verify(req.user.id, req.params.id)),
  )
  app.get('/api/rounds/:id', auth, (req, res) =>
    res.json({ round: rounds.pack(rounds.owned(req.params.id, req.user.id)) }),
  )
  app.get('/api/recent', auth, (req, res) =>
    res.json({
      games: db
        .prepare(
          `SELECT game FROM (
          SELECT game,created_at FROM rounds WHERE user_id=?
          UNION ALL SELECT 'skybound',created_at FROM skybound_bets WHERE user_id=?
          UNION ALL SELECT 'bingo',created_at FROM bingo_tickets WHERE user_id=?
        ) GROUP BY game ORDER BY MAX(created_at) DESC`,
        )
        .all(req.user.id, req.user.id, req.user.id)
        .map((row) => row.game),
    }),
  )
  app.get('/api/history', auth, (req, res) => {
    const game = req.query.game
    if (game === 'skybound') return res.json({ rounds: skybound.walletHistory(req.user.id) })
    if (game === 'bingo') return res.json({ rounds: bingo.walletHistory(req.user.id) })
    if (game !== undefined && (typeof game !== 'string' || !Object.hasOwn(games, game)))
      throw failure(400, 'Unknown game')
    const rows = game
      ? db
          .prepare(
            'SELECT * FROM rounds WHERE user_id=? AND game=? ORDER BY created_at DESC,rowid DESC LIMIT 50',
          )
          .all(req.user.id, game)
      : db
          .prepare('SELECT * FROM rounds WHERE user_id=? ORDER BY created_at DESC,rowid DESC LIMIT 50')
          .all(req.user.id)
    const history = rows.map(rounds.pack)
    if (!game) {
      history.push(...skybound.walletHistory(req.user.id))
      history.push(...bingo.walletHistory(req.user.id))
      history.sort((a, b) => b.createdAt - a.createdAt)
    }
    res.json({ rounds: history.slice(0, 50) })
  })
  app.use('/api', (_req, _res, next) => next(failure(404, 'Endpoint not found')))
  const dist = resolve(project, 'dist')
  if (existsSync(resolve(dist, 'index.html'))) {
    app.use('/assets', express.static(resolve(dist, 'assets'), { immutable: true, maxAge: '1y' }))
    app.use(express.static(dist, { maxAge: 0 }))
    app.get('/{*route}', (req, res, next) =>
      req.accepts('html') ? res.sendFile(resolve(dist, 'index.html')) : next(),
    )
  }
  app.use((error, _req, res, _next) => {
    const status = Number(error.status) || 500
    if (status >= 500 && status !== 503) console.error(error)
    res.status(status).json({ error: status >= 500 && status !== 503 ? 'Server error' : error.message })
  })
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256, perMessageDeflate: false })
  server.on('upgrade', (req, socket, head) => {
    const session = lookupSession(req)
    let validOrigin = false
    try {
      validOrigin = new URL(req.headers.origin).host === req.headers.host
    } catch {}
    if (
      !['/ws/crash', '/ws/skybound', '/ws/bingo'].includes(req.url) ||
      !validOrigin ||
      !session ||
      session.user.banned ||
      !allowed('ws:' + req.socket.remoteAddress, 60) ||
      [...wss.clients].filter((c) => c.userId === session.user.id).length >= 4
    ) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.userId = session.user.id
      ws.sessionId = session.session.id
      ws.channel = req.url
      ws.isAlive = true
      ws.on('error', () => ws.terminate())
      ws.on('pong', () => {
        ws.isAlive = true
      })
      ws.on('message', () => ws.close(1008, 'Read-only stream'))
    })
  })
  const heart = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate()
        continue
      }
      ws.isAlive = false
      ws.ping()
    }
  }, 30000).unref()
  function refreshCrash() {
    const rows = db.prepare("SELECT id FROM rounds WHERE game='crash' AND status='active'").all()
    for (const row of rows) {
      const event = rounds.tick(row.id)
      if (!event) continue
      const { userId, ...payload } = event
      const message = JSON.stringify(payload)
      for (const ws of wss.clients)
        if (
          ws.channel === '/ws/crash' &&
          ws.userId === userId &&
          ws.readyState === WebSocket.OPEN &&
          ws.bufferedAmount < 16384
        )
          ws.send(message)
    }
  }
  function refreshRoom(channel, room) {
    const viewers = [...wss.clients].filter(
      (ws) => ws.channel === channel && ws.readyState === WebSocket.OPEN,
    )
    if (!viewers.length) return room.tick()
    const { view, version, second } = room.frame()
    for (const ws of viewers) {
      if (!isSessionActive(ws.sessionId)) ws.close(1008, 'Session ended')
      else if (ws.bufferedAmount >= 16384) ws.roomVersion = undefined
      // Skybound streams every multiplier update. Bingo emits one event per
      // countdown second or ball, plus immediate updates on ticket changes.
      else if (second === undefined || ws.roomVersion !== version || ws.roomSecond !== second) {
        ws.send(JSON.stringify(view(ws.userId, ws.roomVersion)))
        ws.roomVersion = version
        ws.roomSecond = second
      }
    }
  }
  const ticker = setInterval(() => {
    refreshCrash()
    refreshRoom('/ws/skybound', skybound)
    refreshRoom('/ws/bingo', bingo)
  }, 200).unref()
  function close() {
    clearInterval(ticker)
    clearInterval(heart)
    clearInterval(cleanup)
    for (const ws of wss.clients) ws.terminate()
    wss.close()
    return new Promise((resolve) =>
      server.close(() => {
        db.close()
        resolve()
      }),
    )
  }
  return { app, server, db, wallet, rounds, close, refreshCrash }
}
