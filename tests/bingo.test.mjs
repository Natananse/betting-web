import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { WebSocket } from 'ws'
import { createApp } from '../server/app.mjs'
import { bingoGame } from '../server/bingo.mjs'
import { hashSeed, makeRng } from '../server/fairness.mjs'
import { coins } from '../server/games/math.mjs'
import { openDatabase } from '../server/wallet.mjs'

const firstSeed = '3'.repeat(64)
const draw = [2, 43, 11, 47, 61, 18, 58, 50, 74, 69, 42, 48, 65, 72, 45, 37, 64, 30, 32, 57]
const bet = (picks = [2], amount = 100) => ({
  type: 'bet',
  roundId: 1,
  requestId: randomUUID(),
  picks,
  bet: amount,
})
const cancel = ({ id, roundId }) => ({
  type: 'cancel',
  requestId: randomUUID(),
  ticketId: id,
  roundId,
})

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'eat-bingo-'))
  const clock = { ms: Date.UTC(2026, 11, 25, 8) }
  const now = () => clock.ms
  let service,
    origin,
    counter = 3
  function newSeed() {
    const seed = String(counter++).repeat(64)
    return { seed, hash: hashSeed(seed) }
  }
  async function start() {
    service = createApp({
      db: openDatabase(join(dir, 'bingo.sqlite')),
      accountOptions: { now },
      bingoOptions: { now, newSeed },
    })
    service.server.listen(0, '127.0.0.1')
    await once(service.server, 'listening')
    origin = 'http://127.0.0.1:' + service.server.address().port
  }
  await start()
  t.after(async () => {
    await service.close()
    rmSync(dir, { recursive: true, force: true })
  })
  async function restart() {
    await service.close()
    await start()
  }
  function player() {
    let cookie = ''
    async function http(path, body, expected = 200, method = body === undefined ? 'GET' : 'POST') {
      const response = await fetch(origin + '/api/' + path, {
        method,
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify(body),
      })
      const data = await response.json()
      assert.equal(response.status, expected, path + ' ' + JSON.stringify(data))
      if (response.headers.has('set-cookie'))
        cookie = response.headers.get('set-cookie').split(';')[0]
      return data
    }
    return {
      http,
      guest: () => http('auth/guest', { ageConfirmed: true }, 201),
      room: (body, status) => http('bingo', body, status),
      connect: (site = origin) =>
        new WebSocket(origin.replace('http:', 'ws:') + '/ws/bingo', {
          headers: { Cookie: cookie, Origin: site },
        }),
    }
  }
  return { clock, player, restart }
}

test('Bingo returns 97% for every ticket size across all 20 draws', () => {
  // Independent distribution by successive draws without replacement.
  for (let size = 1; size <= 10; size++) {
    let probabilities = [1]
    for (let i = 0; i < 20; i++) {
      const next = Array(size + 1).fill(0)
      probabilities.forEach((probability, hits) => {
        const chance = (size - hits) / (80 - i)
        next[hits] += probability * (1 - chance)
        if (hits < size) next[hits + 1] += probability * chance
      })
      probabilities = next
    }
    const rates = bingoGame.rules.tables[size]
    const mean = rates.reduce((total, multiplier, h) => total + multiplier * probabilities[h], 0)
    assert.ok(Math.abs(mean - 0.97) < 1e-12)
  }
})

test(
  'Bingo streams synchronized draws and private ticket updates to authenticated viewers',
  {
    timeout: 7000,
  },
  async (t) => {
    const { clock, player } = await fixture(t)
    const a = player(),
      b = player()
    await assert.rejects(once(a.connect(), 'open'))
    const { user } = await a.guest()
    await b.guest()
    await assert.rejects(once(a.connect('https://foreign.example'), 'open'))
    const owner = a.connect(),
      guest = b.connect()
    const read = async (socket) => JSON.parse((await once(socket, 'message'))[0])
    const next = () => Promise.all([read(owner), read(guest)])
    const [first, second] = await next()
    assert.deepEqual(first, second)
    assert.deepEqual(first, await a.room())
    const booked = next()
    const ticket = (await a.room(bet())).mine[0]
    const [mine, theirs] = await booked
    assert.deepEqual(mine.mine, [ticket])
    assert.equal(mine.bets[0].mine, true)
    assert.equal(theirs.bets[0].mine, false)
    assert.deepEqual(theirs.mine, [])
    assert.equal(theirs.balance, 10000)
    for (const secret of [firstSeed, ticket.id, user.id, user.name])
      assert.ok(!JSON.stringify(theirs).includes(secret))

    clock.ms += 1000
    const [countdown, watching] = await next()
    assert.deepEqual(countdown, {
      type: 'tick',
      phase: 'betting',
      id: 1,
      now: clock.ms,
      draw: [],
      balance: 9900,
    })
    assert.deepEqual(watching, { ...countdown, balance: 10000 })
    clock.ms = first.startsAt
    const [start, other] = await next()
    assert.deepEqual(start.draw, [2])
    assert.deepEqual(start.mine, [ticket])
    assert.equal(start.now, other.now)
    assert.deepEqual(other.recent, [])
    clock.ms += 1000
    const [ball, shared] = await next()
    assert.deepEqual(ball, {
      type: 'tick',
      phase: 'drawing',
      id: 1,
      now: clock.ms,
      draw: [2, 43],
      balance: 9900,
    })
    assert.deepEqual(shared, { ...ball, balance: 10000 })
    clock.ms = first.endsAt
    const [finished, spectator] = await next()
    assert.equal(finished.history[0].payout, 388)
    assert.deepEqual(spectator.history, [])
    assert.equal(spectator.recent[0].seed, firstSeed)
    assert.ok(!JSON.stringify(spectator).includes(ticket.id))
    clock.ms = first.nextAt
    const [again, publicRoom] = await next()
    assert.equal(again.id, 2)
    assert.deepEqual(again.mine, [])
    assert.equal(again.balance, 10288)
    assert.deepEqual(publicRoom.draw, [])
    const closed = once(owner, 'close')
    await a.http('auth/logout', {})
    assert.equal((await closed)[0], 1008)
    guest.send(JSON.stringify(bet()))
    assert.equal((await once(guest, 'close'))[0], 1008)
  },
)

test('Bingo shares the draw, masks players and reveals the seed only after settlement', async (t) => {
  const { clock, player } = await fixture(t)
  const a = player(),
    b = player()
  await a.room(undefined, 401)
  const { user } = await a.guest()
  await b.guest()
  const { rules } = await a.http('games/bingo/rules')
  assert.equal(rules.drawCount, 20)
  assert.equal(rules.tables[1][1], 3.88)
  assert.deepEqual((await a.http('favorites/bingo', { favorite: true }, 200, 'PUT')).games, [
    'bingo',
  ])
  const initial = await a.room()
  assert.equal(initial.startsAt, clock.ms + 20000)
  assert.equal(initial.hash, hashSeed(firstSeed))
  assert.equal(initial.phase, 'betting')
  assert.deepEqual(initial.draw, [])

  const request = bet()
  const ticket = (await a.room(request)).mine[0]
  const other = await b.room(bet([3], 20))
  assert.equal(other.betCount, 2)
  assert.equal(other.mine.length, 1)
  const publicTicket = other.bets.find((row) => !row.mine)
  assert.match(publicTicket.player, /^\d\*\*\d$/)
  assert.equal(publicTicket.avatar, Number(user.name.slice(-4)) % 6)
  for (const secret of [user.id, user.name, ticket.id, firstSeed])
    assert.ok(!JSON.stringify(other).includes(secret))
  assert.deepEqual((await a.http('recent')).games, ['bingo'])
  await b.room(cancel(ticket), 404)
  await a.http('bingo/1', undefined, 409)
  clock.ms = initial.startsAt
  await a.room(cancel(ticket), 409)
  await a.room(bet([1]), 409)
  assert.deepEqual((await a.room()).draw, [2])
  clock.ms += 3000
  assert.deepEqual((await a.room()).draw, draw.slice(0, 4))
  assert.deepEqual((await b.room()).draw, draw.slice(0, 4))

  clock.ms = initial.endsAt - 1
  const drawing = await a.room()
  assert.deepEqual(drawing.draw, draw)
  assert.equal(drawing.phase, 'drawing')
  assert.equal(drawing.mine[0].payout, null)
  await a.http('bingo/1', undefined, 409)
  clock.ms++
  const finished = await a.room(request)
  assert.equal(finished.phase, 'ended')
  assert.equal(finished.mine[0].payout, 388)
  assert.equal(finished.balance, 10288)
  const missed = await b.room()
  assert.equal(missed.mine[0].payout, 0)
  assert.equal(missed.balance, 9980)
  const proof = await a.http('bingo/1')
  assert.deepEqual(finished.recent, [proof])
  assert.equal(hashSeed(proof.seed), initial.hash)
  assert.deepEqual(proof.draw, draw)
  const history = await a.http('history?game=bingo')
  assert.equal(history.rounds[0].roundId, 1)
  assert.equal(history.rounds[0].status, 'settled')
  assert.equal(history.rounds[0].payout, 388)
  assert.deepEqual(await a.http('history'), history)
  assert.equal((await a.http('leaderboard')).entries[0].game, 'bingo')
  clock.ms = initial.nextAt
  const next = await a.room()
  assert.equal(next.id, 2)
  assert.equal(next.balance, 10288)
  assert.deepEqual(next.mine, [])
  assert.deepEqual(next.history, finished.mine)
  assert.deepEqual(next.draw, [])
  await a.room(bet(), 409)
  assert.deepEqual((await a.room(request)).history, next.history)
})

test('Bingo validates picks and stakes, caps tickets and refunds a cancellation exactly once', async (t) => {
  const { player } = await fixture(t)
  const a = player()
  await a.guest()
  for (const picks of [
    [],
    [0],
    [81],
    [2, 2],
    [2.1],
    ['2'],
    null,
    Array.from({ length: 11 }, (_, i) => i + 1),
  ])
    await a.room(bet(picks), 400)
  for (const value of [0, 10001, 2.5, '5']) await a.room(bet([1], value), 400)
  await a.room({ ...bet(), payout: 1000 }, 400)
  const request = bet([80], 10000)
  const full = await a.room(request)
  assert.equal(full.balance, 0)
  assert.deepEqual((await a.room(request)).mine, full.mine)
  await a.room({ ...request, picks: [1] }, 409)
  await a.room(bet(), 409)
  await a.http('wallet/reset', {}, 409)
  const refund = cancel(full.mine[0])
  assert.equal((await a.room(refund)).balance, 10000)
  assert.equal((await a.room(refund)).balance, 10000)
  assert.deepEqual((await a.room(request)).mine, [])
  assert.deepEqual(
    (await a.http('wallet/ledger')).entries.map((e) => e.delta),
    [10000, -10000, 10000],
  )
  for (let i = 0; i < 5; i++) await a.room(bet([i + 1]))
  await a.room(bet(), 409)
  assert.equal((await a.room()).mine.length, 5)
})

test('Bingo preserves the betting cutoff across restarts and settles an idle ticket once', async (t) => {
  const { clock, player, restart } = await fixture(t)
  const a = player()
  await a.guest()
  const round = await a.room(bet([2, 3], 27))
  const ticket = round.mine[0]
  clock.ms = round.startsAt + 4000
  const started = await a.room()
  clock.ms -= 5000
  await restart()
  await a.room(cancel(ticket), 409)
  assert.deepEqual((await a.room()).draw, started.draw)

  clock.ms = round.nextAt + 90_000
  await restart()
  const expected = coins(
    27 * bingoGame.rules.tables[2][1],
    makeRng(firstSeed, 'bingo', ticket.id, 1),
  )
  assert.equal((await a.http('wallet')).balance, 10000 - 27 + expected)
  await restart()
  const saved = await a.room()
  assert.equal(saved.history[0].payout, expected)
  assert.equal(saved.id, 2)
  assert.equal(
    (await a.http('wallet/ledger')).entries.filter((e) => e.reason === 'payout').length,
    1,
  )
})
