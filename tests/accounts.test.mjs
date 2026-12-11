import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import { registerAccounts } from '../server/accounts.mjs'
import { createWallet, openDatabase } from '../server/wallet.mjs'

async function fixture(t) {
  const app = express()
  app.use(express.json({ limit: '8kb' }))
  const db = openDatabase()
  const wallet = createWallet(db)
  const clock = { timestamp: Date.UTC(2026, 11, 10, 8) }
  const messages = []
  const account = registerAccounts(app, db, wallet, {
    now: () => clock.timestamp,
    sendOtp: async (payload) => messages.push(payload),
    adminIdentities: ['email:staff@example.test'],
  })
  db.exec(
    'CREATE TABLE rounds(id TEXT PRIMARY KEY,user_id TEXT,game TEXT,status TEXT,stake INTEGER,payout INTEGER,settled_at INTEGER)',
  )
  app.post('/test/play', account.auth, (req, res) => {
    account.allowPlay(req)
    res.json({ ok: true })
  })
  app.use((err, _req, res, _next) => res.status(err.status ?? 500).json({ error: err.message }))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
    db.close()
  })
  const url = 'http://127.0.0.1:' + server.address().port
  function browser() {
    const state = { cookie: '' }
    return {
      state,
      async request(path, method = 'GET', body, headers = {}) {
        const response = await fetch(url + path, {
          method,
          headers: { 'content-type': 'application/json', cookie: state.cookie, ...headers },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
        const cookie = response.headers.get('set-cookie')
        if (cookie) state.cookie = cookie.split(';')[0]
        return { status: response.status, data: await response.json(), cookie }
      },
    }
  }
  const guest = async (client) =>
    (await client.request('/api/auth/guest', 'POST', { ageConfirmed: true })).data
  async function otp(client, email) {
    const challenge = await client.request('/api/auth/otp/request', 'POST', {
      channel: 'email',
      identifier: email,
      ageConfirmed: true,
    })
    return { challengeId: challenge.data.challengeId, code: messages.at(-1).code }
  }
  return { browser, guest, otp, db, clock, messages }
}

test('age gate, guest wallet, favorites, same-origin writes and session revocation', async (t) => {
  const { browser, guest } = await fixture(t)
  const c = browser()
  assert.equal((await c.request('/api/me')).status, 401)
  assert.equal((await c.request('/api/auth/guest', 'POST', { ageConfirmed: false })).status, 400)
  const created = await guest(c)
  assert.equal(created.balance, 10_000)
  assert.equal(created.user.guest, true)
  assert.deepEqual((await guest(c)).user, created.user)
  assert.deepEqual((await c.request('/api/favorites/mines', 'PUT', { favorite: true })).data.games, [
    'mines',
  ])
  assert.equal(
    (
      await c.request(
        '/api/favorites/mines',
        'PUT',
        { favorite: false },
        { origin: 'https://foreign.example' },
      )
    ).status,
    403,
  )
  assert.equal((await c.request('/api/favorites/fake', 'PUT', { favorite: true })).status, 400)
  assert.deepEqual((await c.request('/api/favorites')).data.games, ['mines'])
  const stolenCookie = c.state.cookie
  assert.equal((await c.request('/api/auth/logout', 'POST', {})).status, 200)
  assert.equal((await c.request('/api/me', 'GET', undefined, { cookie: stolenCookie })).status, 401)
})

test('verified account retains guest wallet, rotates session and authenticates from a second device', async (t) => {
  const { browser, guest, otp, clock, db } = await fixture(t)
  const a = browser(),
    b = browser()
  const initial = await guest(a)
  const original = a.state.cookie
  const first = await otp(a, 'player@example.test')
  assert.equal((await b.request('/api/auth/otp/verify', 'POST', first)).status, 401)
  const verified = await a.request('/api/auth/otp/verify', 'POST', first)
  assert.equal(verified.data.user.id, initial.user.id)
  assert.equal(verified.data.user.guest, false)
  assert.notEqual(a.state.cookie, original)
  assert.equal((await b.request('/api/me', 'GET', undefined, { cookie: original })).status, 401)
  assert.equal((await a.request('/api/auth/otp/verify', 'POST', first)).status, 401)
  assert.equal(
    (
      await b.request('/api/auth/otp/request', 'POST', {
        channel: 'email',
        identifier: 'PLAYER@example.test',
        ageConfirmed: true,
      })
    ).status,
    429,
  )
  clock.timestamp += 61_000
  const second = await otp(b, 'PLAYER@example.test')
  const signed = await b.request('/api/auth/otp/verify', 'POST', second)
  assert.equal(signed.data.user.id, initial.user.id)
  assert.equal(db.prepare('SELECT count(*) AS n FROM ledger').get().n, 1)
})

test('Ethiopian phone normalization, attempt cap, and expiry', async (t) => {
  const { browser, messages, clock } = await fixture(t)
  const c = browser()
  const payload = { identifier: '0912345678', channel: 'phone', ageConfirmed: true }
  const request = () => c.request('/api/auth/otp/request', 'POST', payload)
  const { data: first } = await request()
  assert.equal(first.devCode, undefined)
  assert.equal(messages[0].identifier, '+251912345678')
  const wrong = messages[0].code === '000000' ? '000001' : '000000'
  for (let i = 0; i < 5; i++)
    assert.equal(
      (await c.request('/api/auth/otp/verify', 'POST', { challengeId: first.challengeId, code: wrong }))
        .status,
      401,
    )
  assert.equal(
    (
      await c.request('/api/auth/otp/verify', 'POST', {
        challengeId: first.challengeId,
        code: messages[0].code,
      })
    ).status,
    401,
  )
  clock.timestamp += 61_000
  const { data: second } = await request()
  clock.timestamp += 300_001
  assert.equal(
    (
      await c.request('/api/auth/otp/verify', 'POST', {
        challengeId: second.challengeId,
        code: messages[1].code,
      })
    ).status,
    401,
  )
})

test('daily quota and active time are shared by tabs and roll over at Addis midnight', async (t) => {
  const { browser, guest, clock } = await fixture(t)
  clock.timestamp = Date.UTC(2026, 11, 9, 20, 58, 45)
  const a = browser()
  await guest(a)
  assert.equal((await a.request('/api/responsible-play', 'POST', { limitMinutes: 1 })).status, 200)
  clock.timestamp += 45_000
  assert.equal((await a.request('/api/responsible-play')).data.todaySeconds, 45)
  assert.equal((await a.request('/api/responsible-play')).data.todaySeconds, 45)
  clock.timestamp += 15_000
  assert.equal((await a.request('/test/play', 'POST', {})).status, 403)
  clock.timestamp += 30_000
  const next = (await a.request('/api/responsible-play')).data
  assert.equal(next.todaySeconds, 15)
  assert.equal(next.limited, false)
  clock.timestamp += 60 * 60_000
  const resumed = (await a.request('/api/responsible-play')).data
  assert.equal(resumed.todaySeconds, 90)
  assert.equal(resumed.elapsedSeconds, 0)
})

test('authorized administrator can adjust once, restrict access, inspect reports and ranking', async (t) => {
  const { browser, guest, otp, db, clock } = await fixture(t)
  const a = browser(),
    b = browser()
  const player = await guest(b)
  const id = player.user.id
  assert.equal((await b.request('/api/admin/users')).status, 403)
  const login = await a.request('/api/auth/otp/verify', 'POST', await otp(a, 'staff@example.test'))
  assert.equal(login.data.user.role, 'admin')
  const data = { amount: 250, reason: 'Event credit', idempotencyKey: 'test-adjust-1' }
  const path = '/api/admin/users/' + id
  assert.equal((await a.request(path + '/adjust', 'POST', data)).data.balance, 10_250)
  assert.equal((await a.request(path + '/adjust', 'POST', data)).data.balance, 10_250)
  assert.equal((await a.request(path + '/adjust', 'POST', { ...data, amount: 300 })).status, 409)
  assert.equal(
    (
      await a.request(path + '/adjust', 'POST', {
        ...data,
        idempotencyKey: 'test-adjust-2',
        amount: -50_000,
      })
    ).status,
    409,
  )
  assert.equal((await b.request('/api/me')).data.balance, 10_250)
  db.prepare("INSERT INTO rounds VALUES('r',?,'dice','settled',100,195,?)").run(id, clock.timestamp)
  assert.equal((await b.request('/api/leaderboard?period=weekly')).data.entries[0].payout, 195)
  assert.equal((await a.request('/api/admin/stats')).data.games[0].rtp, 1.95)
  assert.ok(Array.isArray((await a.request('/api/admin/rtp')).data.reports))
  assert.equal(
    (await a.request(path + '/ban', 'POST', { banned: true, reason: 'Test restriction' })).status,
    200,
  )
  assert.equal((await b.request('/api/me')).status, 403)
  assert.equal((await b.request('/api/auth/guest', 'POST', { ageConfirmed: true })).status, 403)
  assert.equal((await b.request('/api/leaderboard')).data.entries.length, 0)
  assert.equal(db.prepare('SELECT count(*) AS n FROM admin_audit').get().n, 2)
  assert.throws(() => db.exec('DELETE FROM admin_audit'))
})
