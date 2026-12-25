import test from 'node:test'
import assert from 'node:assert/strict'
import { makeRng, hashSeed, verifyReplay, protocol } from '../server/fairness.mjs'

const settings = {
  dice: { direction: 'over', chance: 27 },
  mines: { mines: 3 },
  crash: { autoCashout: 1.65 },
  plinko: { rows: 16, risk: 'high' },
  keno: { picks: [1, 6, 18, 30, 39] },
  slots: {},
  'burning-classics': {},
  buffalo: {},
  roulette: { type: 'split', numbers: [0, 3] },
  blackjack: {},
  limbo: { target: 2.53 },
  hilo: {},
  wheel: {},
  coinflip: { side: 'tails' },
  'hen-road': { difficulty: 'hard' },
}
function decision(game, round, step) {
  if (game === 'crash') return { type: 'tick' }
  if (game === 'hen-road') return { type: step < 3 ? 'hop' : 'cashout' }
  if (game === 'mines') return step < 2 ? { type: 'reveal', index: step } : { type: 'cashout' }
  if (game === 'hilo') return { type: step > 1 ? 'cashout' : round.view.rank > 7 ? 'lower' : 'higher' }
  if (game === 'blackjack') {
    const { actions, hands, active } = round.view
    if (actions.includes('split')) return { type: 'split' }
    if (actions.includes('double') && hands[active].total <= 11) return { type: 'double' }
    return { type: hands[active].total < 16 ? 'hit' : 'stand' }
  }
  throw new Error('Unexpected prompt for another action')
}
for (const [game, options] of Object.entries(settings)) {
  test(`${game} proof replays public result, stake, payout and random cursor after persisted actions`, async () => {
    const engine = (await import(`../server/games/${game}.mjs`)).default
    const seed = '84'.repeat(32),
      clientSeed = 'የሙከራ ዘር',
      startedAt = 1800000000000,
      bet = 46
    for (let nonce = 1; nonce <= 32; nonce++) {
      const rng = makeRng(seed, game, clientSeed, nonce)
      let round = engine.start({ bet, options, rng, now: startedAt }),
        stake = bet,
        cursor = rng.cursor
      const actions = []
      while (!round.done) {
        const entry = {
          action: decision(game, round, actions.length),
          now: startedAt + 1000000 * (actions.length + 1),
        }
        actions.push(entry)
        const resumed = makeRng(seed, game, clientSeed, nonce, cursor)
        round = engine.act({
          bet,
          options,
          state: JSON.parse(JSON.stringify(round.state)),
          rng: resumed,
          ...entry,
        })
        cursor = resumed.cursor
        stake += round.extraStake || 0
      }
      const proof = {
        protocol,
        game,
        serverSeed: seed,
        serverSeedHash: hashSeed(seed),
        clientSeed,
        nonce,
        bet,
        options,
        stake,
        payout: round.payout,
        startedAt,
        cursor,
        view: round.view,
        actions,
      }
      assert.equal(verifyReplay(engine, JSON.parse(JSON.stringify(proof))).valid, true)
      assert.equal(verifyReplay(engine, { ...proof, payout: proof.payout + 1 }).valid, false)
    }
  })
}
