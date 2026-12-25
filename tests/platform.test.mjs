import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { createApp } from '../server/app.mjs'
import { makeRng } from '../server/fairness.mjs'
import { randomUUID } from 'node:crypto'

async function service(t) {
  const s = createApp()
  s.server.listen(0, '127.0.0.1')
  await once(s.server, 'listening')
  const url = 'http://127.0.0.1:' + s.server.address().port
  t.after(() => s.close())
  let cookie
  async function http(path, body, headers = {}) {
    const res = await fetch(url + '/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const c = res.headers.get('set-cookie')
    if (c) cookie = c.split(';')[0]
    return { status: res.status, ...(await res.json()) }
  }
  const guest = await http('/auth/guest', { ageConfirmed: true })
  assert.equal(guest.status, 201)
  return { ...s, http, url, cookie, uid: guest.user.id }
}
test('HTTP retries, ownership, zero reset, daily bonus and ledger reconcile', async (t) => {
  const { http, wallet, uid, db } = await service(t)
  const c = await http('/fairness/commit', {})
  const body = {
    requestId: randomUUID(),
    game: 'dice',
    bet: 100,
    options: { direction: 'under', chance: 50 },
    clientSeed: 'ሙከራ',
    commitId: c.id,
  }
  const bets = await Promise.all(Array.from({ length: 8 }, () => http('/rounds', body)))
  assert.ok(bets.every((b) => b.status === 200 && b.round.id === bets[0].round.id))
  assert.equal((await http('/rounds/' + bets[0].round.id + '/verify')).valid, true)
  const bonus = await Promise.all([http('/wallet/bonus', {}), http('/wallet/bonus', {})])
  assert.deepEqual(bonus.map((x) => x.status).sort(), [200, 409])
  assert.equal((await http('/wallet/reset', {})).status, 409)
  wallet.post(uid, -wallet.balance(uid), 'test adjustment', 'test-empty')
  assert.equal((await http('/wallet/reset', {})).balance, 10000)
  assert.equal((await http('/wallet/ledger')).entries.length, 6)
  assert.equal(
    db.prepare('SELECT sum(delta) n FROM ledger WHERE user_id=?').get(uid).n,
    wallet.balance(uid),
  )
})
test('Mines active round survives reload and duplicate reveals settle only once', async (t) => {
  const { http, db, uid, wallet } = await service(t)
  const c = await http('/fairness/commit', {})
  const b = await http('/rounds', {
    requestId: randomUUID(),
    commitId: c.id,
    game: 'mines',
    bet: 10000,
    clientSeed: 'mines',
    options: { mines: 1 },
  })
  assert.equal(b.round.status, 'active')
  assert.equal(b.round.view.minefield, undefined)
  assert.equal(b.round.serverSeed, undefined)
  assert.equal((await http('/wallet/reset', {})).status, 409)
  assert.equal((await http('/rounds/' + b.round.id + '/verify')).status, 409)
  assert.equal((await http('/history?game=mines')).rounds[0].id, b.round.id)
  // Internal database access supplies a deterministic safe tile for this integration fixture.
  const st = JSON.parse(
    db.prepare('SELECT state_json FROM rounds WHERE id=?').get(b.round.id).state_json,
  )
  const tile = st.minefield[0] === 0 ? 1 : 0
  const path = '/rounds/' + b.round.id + '/actions'
  const reveal = { version: 0, action: { type: 'reveal', index: tile }, requestId: randomUUID() }
  const a = await http(path, reveal)
  assert.equal(a.round.version, 1)
  assert.equal((await http(path, { ...reveal, requestId: randomUUID() })).status, 409)
  const end = { version: 1, action: { type: 'cashout' }, requestId: randomUUID() }
  const results = await Promise.all([http(path, end), http(path, end)])
  assert.equal(results[0].balance, results[1].balance)
  assert.equal(wallet.balance(uid), results[0].round.payout)
  assert.equal((await http('/rounds/' + b.round.id + '/verify')).valid, true)
})
async function verifySpin(t, game, invalidOptions) {
  const { http, url, cookie } = await service(t)
  const { rules } = await http('/games/' + game + '/rules')
  const favorite = await fetch(url + '/api/favorites/' + game, {
    method: 'PUT',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ favorite: true }),
  })
  assert.deepEqual((await favorite.json()).games, [game])
  const commit = await http('/fairness/commit', {})
  const body = {
    game, requestId: randomUUID(), bet: 50, options: {}, clientSeed: game, commitId: commit.id,
  }
  assert.equal((await http('/rounds', { ...body, options: invalidOptions })).status, 400)
  const { round, balance } = await http('/rounds', body)
  assert.equal(round.status, 'settled')
  assert.equal(round.game, game)
  assert.equal(round.stake, body.bet)
  assert.equal(balance, 9950 + round.payout)
  assert.deepEqual(await http('/rounds', body), { status: 200, round, balance })
  assert.deepEqual((await http('/history?game=' + game)).rounds, [round])
  assert.deepEqual((await http('/history?game=slots')).rounds, [])
  assert.deepEqual((await http('/recent')).games, [game])
  assert.equal((await http('/rounds/' + round.id + '/verify')).valid, true)
  return { rules, round }
}
test('Burning Classics has independent history, favorites and verifiable play-coin settlements', async (t) => {
  const { rules } = await verifySpin(t, 'burning-classics', { freeSpins: 8 })
  assert.ok(rules.paytable.seven)
})
test('Buffalo settles the wheel and any HOLD bonus as one verifiable wallet round', async (t) => {
  const { rules, round } = await verifySpin(t, 'buffalo', { index: 3 })
  assert.equal(rules.cells, 60)
  const { index, coins, respins } = round.view
  assert.ok(coins.length >= 1 && coins.length <= rules.maxInitial)
  assert.equal(respins.length > 0, rules.segments[index] === 'hold')
})
test('Hen Road resumes a safe hop and settles duplicate collection requests once', async (t) => {
  const { http, db } = await service(t)
  const { rules } = await http('/games/hen-road/rules')
  assert.equal(rules.difficulties.expert.chance, 0.5)
  const commit = await http('/fairness/commit', {})
  const seed = db.prepare('SELECT seed FROM fairness_commits WHERE id=?').get(commit.id).seed
  let clientSeed = '0'
  while (makeRng(seed, 'hen-road', clientSeed, commit.nonce).int(2) !== 0)
    clientSeed = String(+clientSeed + 1)
  const bet = {
    game: 'hen-road',
    requestId: randomUUID(),
    bet: 100,
    options: { difficulty: 'expert' },
    clientSeed,
    commitId: commit.id,
  }
  const invalid = await http('/rounds', { ...bet, options: { ...bet.options, cleared: 12 } })
  assert.equal(invalid.status, 400)
  const { round, balance } = await http('/rounds', bet)
  assert.equal(balance, 9900)
  const path = '/rounds/' + round.id + '/actions'
  const hop = { version: 0, action: { type: 'hop' }, requestId: randomUUID() }
  await http(path, hop)
  assert.equal((await http(path, hop)).round.version, 1)
  const resumed = (await http('/history?game=hen-road')).rounds[0]
  assert.equal(resumed.serverSeed, undefined)
  assert.equal(resumed.view.cleared, 1)
  const collect = { version: 1, action: { type: 'cashout' }, requestId: randomUUID() }
  const results = await Promise.all([http(path, collect), http(path, collect)])
  assert.ok(results.every(({ balance }) => balance === 10094))
  assert.equal((await http(path, { ...hop, version: 2, requestId: randomUUID() })).status, 409)
  assert.equal((await http('/rounds/' + round.id + '/verify')).valid, true)
})
test('Crash WebSocket streams the server result and auto-settles exactly once', async (t) => {
  const s = await service(t)
  const ws = new WebSocket(s.url.replace('http:', 'ws:') + '/ws/crash', {
    headers: { Cookie: s.cookie, Origin: s.url },
  })
  t.after(() => ws.terminate())
  await once(ws, 'open')
  const c = await s.http('/fairness/commit', {})
  const privateSeed = s.db.prepare('SELECT seed FROM fairness_commits WHERE id=?').get(c.id).seed
  let clientSeed = '0'
  while (makeRng(privateSeed, 'crash', clientSeed, c.nonce).float() < 0.04)
    clientSeed = String(+clientSeed + 1)
  const message = once(ws, 'message')
  const b = await s.http('/rounds', {
    requestId: randomUUID(),
    commitId: c.id,
    game: 'crash',
    bet: 100,
    clientSeed,
    options: { autoCashout: 1.01 },
  })
  assert.equal(b.round.status, 'active')
  let [raw] = await message
  let event = JSON.parse(raw)
  while (!event.done) {
    ;[raw] = await once(ws, 'message')
    event = JSON.parse(raw)
  }
  assert.equal(event.id, b.round.id)
  assert.equal(event.view.cashout, 1.01)
  const proof = await s.http('/rounds/' + event.id + '/verify')
  assert.equal(proof.valid, true)
  assert.equal(proof.computedPayout, 101)
  assert.equal(s.wallet.balance(s.uid), 10001)
  ws.close()
})
test('A failed blackjack double preserves stake, cards, RNG position and balance', async (t) => {
  const s = await service(t)
  const c = await s.http('/fairness/commit', {})
  const secret = s.db.prepare('SELECT seed FROM fairness_commits WHERE id=?').get(c.id).seed
  const engine = (await import('../server/games/blackjack.mjs')).default
  let clientSeed = '0'
  while (engine.start({ bet: 10000, rng: makeRng(secret, 'blackjack', clientSeed, c.nonce) }).done)
    clientSeed = String(+clientSeed + 1)
  const b = await s.http('/rounds', {
    requestId: randomUUID(),
    commitId: c.id,
    game: 'blackjack',
    bet: 10000,
    clientSeed,
    options: {},
  })
  assert.equal(b.status, 200)
  const r = b.round
  assert.equal(r.view.dealer.length, 1)
  const get = () => s.db.prepare('SELECT * FROM rounds WHERE id=?').get(r.id)
  const before = get()
  assert.equal(
    (
      await s.http('/rounds/' + r.id + '/actions', {
        requestId: randomUUID(),
        version: 0,
        action: { type: 'double' },
      })
    ).status,
    409,
  )
  assert.deepEqual(get(), before)
  assert.equal(s.wallet.balance(s.uid), 0)
  const finish = await s.http('/rounds/' + r.id + '/actions', {
    requestId: randomUUID(),
    version: 0,
    action: { type: 'stand' },
  })
  assert.equal(finish.round.status, 'settled')
  assert.equal((await s.http('/rounds/' + r.id + '/verify')).valid, true)
})

test('Persisted Crash flight settles its automatic target once after a server restart', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { openDatabase } = await import('../server/wallet.mjs')
  const directory = mkdtempSync(join(tmpdir(), 'eat-restart-'))
  const file = join(directory, 'test.sqlite')
  let server = createApp({ db: openDatabase(file) })
  try {
    const now = Date.now(),
      user = 'restart-guest'
    server.db
      .prepare(
        'INSERT INTO users(id,name,age_confirmed_at,created_at,last_activity,active_since) VALUES(?,?,?,?,?,?)',
      )
      .run(user, 'Test guest', now, now, now, now)
    server.wallet.open(user)
    const c = server.rounds.commit(user)
    const secret = server.db.prepare('SELECT seed FROM fairness_commits WHERE id=?').get(c.id).seed
    let clientSeed = '0'
    while (makeRng(secret, 'crash', clientSeed, c.nonce).float() < 0.6)
      clientSeed = String(+clientSeed + 1)
    const { round } = server.rounds.start(user, {
      game: 'crash',
      requestId: randomUUID(),
      commitId: c.id,
      clientSeed,
      bet: 200,
      options: { autoCashout: 2 },
    })
    await server.close()
    server = createApp({ db: openDatabase(file) })
    server.rounds.tick(round.id, now + 66000)
    assert.equal(server.wallet.balance(user), 10200)
    assert.equal(server.rounds.tick(round.id, now + 67000), null)
    assert.ok(server.rounds.verify(user, round.id).valid)
  } finally {
    await server.close()
    rmSync(directory, { recursive: true, force: true })
  }
})
