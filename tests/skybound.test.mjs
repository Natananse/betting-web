import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocket } from 'ws'
import { createApp } from '../server/app.mjs'
import { hashSeed } from '../server/fairness.mjs'
import { openDatabase } from '../server/wallet.mjs'

// Known room draws for flight 1 (2.13×) and flight 2 (3.78×).
const firstSeed = '3'.repeat(64)
const secondSeed = '4'.repeat(64)
const bet = (flightId, slot = 1, amount = 100, autoCashout = null) => ({
  requestId: randomUUID(),
  type: 'bet',
  flightId,
  slot,
  bet: amount,
  autoCashout,
})
const action = (type, { id, flightId, slot }) => ({
  requestId: randomUUID(),
  type,
  flightId,
  slot,
  betId: id,
})

async function fixture(t, { persistent = false, first = firstSeed, second = secondSeed } = {}) {
  const clock = { ms: Date.UTC(2026, 11, 10, 8) }
  const now = () => clock.ms
  const seeds = [first, second, '5'.repeat(64), '6'.repeat(64)]
  const newSeed = () => {
    const seed = seeds.shift() ?? clock.ms.toString(16).padStart(64, '0')
    return { seed, hash: hashSeed(seed) }
  }
  const dir = persistent ? mkdtempSync(join(tmpdir(), 'eat-skybound-')) : null
  let service, url
  async function start() {
    service = createApp({
      db: dir ? openDatabase(join(dir, 'game.sqlite')) : openDatabase(),
      accountOptions: { now },
      skyboundOptions: { now, newSeed },
    })
    service.server.listen(0, '127.0.0.1')
    await once(service.server, 'listening')
    url = 'http://127.0.0.1:' + service.server.address().port
  }
  await start()
  t.after(async () => {
    await service.close()
    if (dir) rmSync(dir, { force: true, recursive: true })
  })
  async function restart(at = clock.ms) {
    await service.close()
    clock.ms = at
    await start()
  }
  function client() {
    let cookie = ''
    async function http(path, body, expected = 200, method = body === undefined ? 'GET' : 'POST') {
      const response = await fetch(url + '/api/' + path, {
        method,
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify(body),
      })
      const setCookie = response.headers.get('set-cookie')
      if (setCookie) cookie = setCookie.split(';')[0]
      const data = await response.json()
      assert.equal(response.status, expected, path + ' ' + JSON.stringify(data))
      return data
    }
    return {
      http,
      guest: () => http('auth/guest', { ageConfirmed: true }, 201),
      room: (body, status) => http('skybound', body, status),
      connect: (origin = url) =>
        new WebSocket(url.replace('http:', 'ws:') + '/ws/skybound', {
          headers: { Cookie: cookie, Origin: origin },
        }),
    }
  }
  return { clock, client, restart }
}

test(
  'Skybound shares a flight while keeping seeds, bet IDs, targets and accounts private',
  { timeout: 5000 },
  async (t) => {
    const { client, clock } = await fixture(t)
    const owner = client(),
      observer = client()
    await owner.room(undefined, 401)
    await assert.rejects(once(owner.connect(), 'open'))
    const { user } = await owner.guest()
    await observer.guest()
    assert.deepEqual((await owner.http('favorites/skybound', { favorite: true }, 200, 'PUT')).games, [
      'skybound',
    ])
    await assert.rejects(once(owner.connect('https://foreign.example'), 'open'))
    const flight = await owner.room()
    assert.equal(flight.phase, 'betting')
    assert.equal(flight.startsAt, clock.ms + 8000)
    assert.equal(flight.hash, hashSeed(firstSeed))
    assert.equal(flight.nextHash, hashSeed(secondSeed))
    const booking = await owner.room(bet(flight.id, 1, 200, 1.75))
    const [ticket] = booking.mine
    assert.equal(booking.bets[0].mine, true)
    await observer.room(action('cancel', ticket), 404)
    const socket = observer.connect()
    t.after(() => socket.terminate())
    const read = async () => JSON.parse((await once(socket, 'message'))[0])
    const waiting = await read()
    assert.equal(waiting.id, flight.id)
    assert.equal(waiting.hash, flight.hash)
    assert.equal(waiting.balance, 10000)
    assert.deepEqual(waiting.mine, [])
    assert.equal(waiting.bets.length, 1)
    assert.equal(waiting.betCount, 1)
    assert.equal(waiting.paidCount, 0)
    assert.equal(waiting.totalPayout, 0)
    assert.equal(waiting.previous, null)
    assert.deepEqual(waiting.top, [])
    assert.equal(waiting.bets[0].mine, false)
    assert.equal(waiting.bets[0].bet, 200)
    assert.equal(waiting.bets[0].autoCashout, undefined)
    for (const secret of [user.id, ticket.id, firstSeed, secondSeed])
      assert.ok(!JSON.stringify(waiting).includes(secret))
    clock.ms = flight.startsAt + 5000
    const live = await read()
    assert.equal(live.phase, 'flying')
    assert.equal(live.multiplier, 1.64)
    assert.equal(live.bust, undefined)
    assert.deepEqual(live.recent, [])
    clock.ms += 100
    const tick = await read()
    assert.equal(tick.type, 'tick')
    assert.equal(tick.id, live.id)
    assert.equal(tick.now, clock.ms)
    assert.equal(tick.multiplier, 1.66)
    assert.equal(tick.multiplier, (await owner.room()).multiplier)
    assert.equal(tick.bets, undefined)
    assert.equal(tick.top, undefined)
    assert.equal(tick.previous, undefined)
    await observer.room(action('cashout', ticket), 404)
    const closed = once(socket, 'close')
    socket.send('write')
    assert.equal((await closed)[0], 1008)
    const privateSocket = owner.connect()
    await once(privateSocket, 'open')
    const revoked = once(privateSocket, 'close')
    await owner.http('auth/logout', {})
    assert.equal((await revoked)[0], 1008)
  }
)

test('Skybound totals include bets outside the live feed and rankings use only finished flights', async (t) => {
  const { client, clock } = await fixture(t)
  const owner = client()
  const { user } = await owner.guest()
  const { id, startsAt, mine } = await owner.room(bet(1, 1, 500, 1.5))
  // Push the largest cash-out beyond the 50 most recent public rows.
  for (let i = 0; i < 25; i++) {
    const player = client()
    await player.guest()
    await player.room(bet(id, 1, 100, 1.5))
    await player.room(bet(id, 2, 100, 3))
  }
  clock.ms = startsAt + 5000
  const live = await owner.room()
  assert.equal(live.bets.length, 50)
  assert.equal(live.betCount, 51)
  assert.equal(live.paidCount, 26)
  assert.equal(live.totalPayout, 4500)
  assert.deepEqual(live.top, [])

  clock.ms = startsAt + 8000
  const ended = await owner.room()
  assert.equal(ended.top.length, 20)
  assert.equal(ended.top[0].mine, true)
  assert.equal(ended.top[0].payout, 750)
  assert.equal(ended.top[1].payout, 150)
  assert.equal(ended.paidCount, 26)
  assert.equal(ended.previous, null)

  clock.ms += 3000
  const observer = client()
  await observer.guest()
  const next = await observer.room()
  assert.equal(next.totalPayout, 0)
  assert.deepEqual(next.previous, {
    id, betCount: 51, paidCount: 26, totalPayout: 4500, bets: ended.bets,
  })
  assert.deepEqual(next.top[0], {
    flightId: id, player: user.name, mine: false, slot: 1, bet: 500, cashout: 1.5, payout: 750,
  })
  for (const secret of [user.id, mine[0].id, secondSeed])
    assert.ok(!JSON.stringify(next).includes(secret))
  await observer.room(bet(next.id, 1, 400, 3))
  clock.ms = next.startsAt + 14000
  const latest = await owner.room()
  assert.deepEqual(latest.top.slice(0, 2).map((b) => b.flightId), [next.id, id])
  assert.equal(latest.top[1].mine, true)
  // Once flight 21 ends, the first flight has fallen out of the results window.
  for (let i = 3; i <= 21; i++) {
    clock.ms += 90000
    const boarding = await owner.room()
    assert.equal(boarding.id, i)
  }
  clock.ms += 90000
  const later = await owner.room()
  assert.equal(later.recent.length, 20)
  assert.deepEqual(later.top.map((b) => b.flightId), [next.id])
})

test('Skybound settles two independent slots once, including an auto target exactly at the bust', async (t) => {
  const { client, clock } = await fixture(t)
  const player = client(),
    other = client()
  await player.guest()
  await other.guest()
  const { id, startsAt, hash } = await player.room()
  const body = bet(id)
  const results = await Promise.all([player.room(body), player.room(body)])
  const [ticket] = results[0].mine
  assert.equal(results[1].mine[0].id, ticket.id)
  await player.room({ ...body, bet: 250 }, 409)
  await player.room(bet(id), 409)
  const second = await player.room(bet(id, 2, 200, 2.13))
  assert.equal(second.balance, 9700)
  assert.equal(second.mine.length, 2)
  const [loser] = (await other.room(bet(id, 1, 100, 2.14))).mine
  await player.room(action('cashout', ticket), 409)
  clock.ms = startsAt
  await player.room(action('cashout', ticket), 409)
  clock.ms = startsAt + 5000
  await player.room(action('cancel', ticket), 409)
  await other.room(bet(id, 2), 409)
  const collect = action('cashout', ticket)
  const paid = await player.room(collect)
  assert.equal(paid.balance, 9864)
  assert.equal(paid.history[0].cashout, 1.64)
  // Winning an individual bet cannot expose the outcome of the shared flight.
  await player.http('skybound/' + id, undefined, 409)
  const mixed = (await player.http('history')).rounds
  assert.deepEqual(
    mixed.map((r) => [r.game, r.flightId, r.slot, r.status, r.payout]),
    [
      ['skybound', id, 2, 'active', 0],
      ['skybound', id, 1, 'settled', 164],
    ]
  )
  assert.ok(!JSON.stringify(mixed).includes(firstSeed))
  assert.equal((await player.room(collect)).balance, paid.balance)
  await player.room(action('cashout', ticket), 409)
  // Skip past both targets. Even a delayed tick must credit the eligible one.
  clock.ms = startsAt + 8000
  await other.room(action('cashout', loser), 409)
  const ended = await player.room()
  assert.equal(ended.phase, 'ended')
  assert.equal(ended.balance, 10290)
  assert.deepEqual(ended.history.map((r) => r.payout).sort(), [164, 426])
  const reveal = ended.recent[0]
  assert.equal(reveal.id, id)
  assert.equal(reveal.bust, 2.13)
  assert.equal(reveal.hash, hash)
  assert.equal(hashSeed(reveal.seed), hash)
  assert.ok(!JSON.stringify(ended).includes(secondSeed))
  assert.deepEqual(await other.http('skybound/' + id), reveal)
  await player.http('skybound/' + (id + 1), undefined, 409)
  await player.http('skybound/' + (id + 2), undefined, 404)
  const personal = (await player.http('history?game=skybound')).rounds
  assert.deepEqual(
    personal.map((r) => [r.stake, r.status, r.payout]),
    [
      [200, 'settled', 426],
      [100, 'settled', 164],
    ]
  )
  const lost = await other.room()
  assert.equal(lost.balance, 9900)
  assert.equal(lost.history.length, 1)
  assert.equal(lost.history[0].payout, 0)
  assert.deepEqual((await player.http('recent')).games, ['skybound'])
  const leaderboard = await player.http('leaderboard')
  assert.deepEqual(
    leaderboard.entries.map((entry) => [entry.game, entry.payout]),
    [
      ['skybound', 426],
      ['skybound', 164],
    ]
  )
  assert.deepEqual(
    (await player.http('wallet/ledger')).entries.map((e) => e.delta),
    [426, 164, -200, -100, 10000]
  )
})

test('Skybound queues only the next flight and stale cancellations cannot refund a replacement', async (t) => {
  const { client, clock } = await fixture(t)
  const player = client()
  await player.guest()
  const { id, startsAt, nextHash } = await player.room()
  clock.ms = startsAt + 2500
  await player.room(bet(id), 409)
  await player.room(bet(id + 2), 409)
  const queued = await player.room(bet(id + 1))
  assert.deepEqual(queued.bets, [])
  assert.equal(queued.balance, 9900)
  const cancel = action('cancel', queued.mine[0])
  const refunded = await player.room(cancel)
  assert.equal(refunded.balance, 10000)
  assert.deepEqual(refunded.mine, [])
  assert.deepEqual(refunded.history, [])
  const [replacement] = (await player.room(bet(id + 1, 1, 250))).mine
  assert.equal((await player.room(cancel)).balance, 9750)
  await player.room(action('cancel', queued.mine[0]), 404)
  clock.ms = startsAt + 8000
  assert.equal((await player.room()).phase, 'ended')
  clock.ms += 3000
  const next = await player.room()
  assert.equal(next.phase, 'betting')
  assert.equal(next.id, id + 1)
  assert.equal(next.hash, nextHash)
  assert.equal(next.mine[0].id, replacement.id)
  assert.equal(next.bets[0].bet, 250)
  assert.equal((await player.room(action('cancel', replacement))).balance, 10000)
})

test('Skybound enforces stake bounds, wallet reservations and the daily play limit', async (t) => {
  const { client, clock } = await fixture(t)
  const player = client()
  await player.guest()
  await player.http('responsible-play', { limitMinutes: 1 })
  clock.ms += 59000
  const { id, startsAt } = await player.room()
  for (const bad of [
    { requestId: '' },
    { slot: 0 },
    { slot: 3 },
    { bet: 0 },
    { bet: 1.1 },
    { bet: 10001 },
    { autoCashout: '2' },
    { autoCashout: 1 },
    { autoCashout: 1.001 },
    { autoCashout: 1001 },
    { type: 'tick' },
    { payout: 1000 },
  ])
    await player.room({ ...bet(id), ...bad }, 400)
  const booked = await player.room(bet(id, 1, 10000))
  assert.equal(booked.balance, 0)
  await player.room(bet(id, 2), 409)
  await player.http('wallet/reset', {}, 409)
  clock.ms = startsAt + 5000
  const paid = await player.room(action('cashout', booked.mine[0]))
  assert.equal(paid.balance, 16400)
  await player.room(bet(id + 1), 403)
  assert.equal((await player.http('wallet')).balance, 16400)
})

test('Skybound tracks the same slot in adjacent flights independently', async (t) => {
  const { client, clock } = await fixture(t)
  const player = client()
  await player.guest()
  const { id, startsAt } = await player.room()
  const [first] = (await player.room(bet(id, 1, 100, 1.5))).mine
  clock.ms = startsAt + 1000
  const pair = await player.room(bet(id + 1, 1, 200, 2))
  assert.equal(pair.mine.length, 2)
  const next = pair.mine.find((b) => b.flightId === id + 1)
  await player.room(action('cashout', next), 409)
  clock.ms = startsAt + 5000
  const live = await player.room()
  assert.equal(live.phase, 'flying')
  assert.equal(live.history[0].id, first.id)
  assert.equal(live.balance, 9850)
  assert.deepEqual(live.recent, [])
  assert.ok(!JSON.stringify(live).includes(firstSeed))
  clock.ms = startsAt + 11000
  const waiting = await player.room()
  assert.deepEqual(waiting.mine, [next])
  assert.equal(waiting.previous.bets[0].mine, true)
  clock.ms = waiting.startsAt + 14000
  const ended = await player.room()
  assert.equal(ended.recent[0].bust, 3.78)
  assert.equal(ended.history[0].id, next.id)
  assert.equal(ended.balance, 10250)
})

test('Skybound settles an immediate crash at takeoff and automatically pays the cap', async (t) => {
  const { client, clock, restart } = await fixture(t, {
    persistent: true,
    first: '003b'.repeat(16),
    second: '09f1'.repeat(16),
  })
  const player = client()
  await player.guest()
  const flight = await player.room()
  await player.room(bet(flight.id, 1, 100, 1.01))
  clock.ms = flight.startsAt
  const instant = await player.room()
  assert.equal(instant.phase, 'ended')
  assert.equal(instant.recent[0].bust, 1)
  assert.equal(instant.history[0].payout, 0)
  // A clock correction after a restart must never reopen a revealed flight.
  await restart(flight.startsAt - 1000)
  assert.equal((await player.room()).phase, 'ended')
  await player.room(bet(flight.id, 2), 409)
  await player.room(bet(flight.id + 1, 1, 10))
  clock.ms = flight.startsAt + 3000
  const next = await player.room()
  clock.ms = next.startsAt + 69078
  const capped = await player.room()
  assert.equal(capped.phase, 'ended')
  assert.equal(capped.recent[0].bust, 1000)
  assert.equal(capped.history[0].cashout, 1000)
  assert.equal(capped.balance, 19890)
})

test('Skybound cannot roll back past an accepted cash-out after a restart', async (t) => {
  const { client, clock, restart } = await fixture(t, { persistent: true })
  const player = client()
  await player.guest()
  const { id, startsAt } = await player.room()
  const [ticket] = (await player.room(bet(id))).mine
  clock.ms = startsAt + 1000
  assert.equal((await player.room()).phase, 'flying')
  clock.ms += 4000
  const paid = await player.room(action('cashout', ticket))
  await restart(clock.ms - 2000)
  const resumed = await player.room()
  assert.equal(resumed.multiplier, paid.mine[0].cashout)
  assert.equal(resumed.balance, paid.balance)
})

test('Skybound recovers pending and queued auto cash-outs through restarts without paying twice', async (t) => {
  const { client, restart, clock } = await fixture(t, { persistent: true })
  const player = client()
  await player.guest()
  const flight = await player.room()
  const body = bet(flight.id, 2, 400, 2)
  await player.room(body)
  clock.ms = flight.startsAt + 1000
  await player.room(bet(flight.id + 1, 2, 200, 3))
  await restart(flight.startsAt + 60000)
  const settled = await player.room()
  assert.deepEqual(settled.history.map((b) => b.payout).sort(), [600, 800])
  assert.equal(settled.balance, 10800)
  await restart()
  assert.equal((await player.room(body)).balance, 10800)
  assert.equal((await player.http('wallet/ledger')).entries.length, 5)
})
