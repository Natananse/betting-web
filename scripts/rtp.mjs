import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { optimalAction, blackjackReference } from '../tests/rtp/blackjack-policy.mjs'

// A reproducible, non-cryptographic xoshiro128** stream for statistical tests.
// Game code receives the same two RNG methods as the production HMAC stream.
function simulationRng(seed) {
  let a = 0x299f31d0,
    b = seed ^ 0xdedbf020,
    c = 0x47d7437d,
    d = 0x123ebab3
  function next() {
    const x = Math.imul(b, 5)
    const y = Math.imul((x << 7) | (x >>> 25), 9) >>> 0
    const t = b << 9
    c ^= a
    d ^= b
    b ^= c
    a ^= d
    c ^= t
    d = (d << 11) | (d >>> 21)
    return y
  }
  for (let i = 0; i < 32; i++) next()
  return {
    float: () => next() / 0x100000000,
    int(n) {
      const limit = 0x100000000 - (0x100000000 % n)
      let x
      do {
        x = next()
      } while (x >= limit)
      return x % n
    },
  }
}
const cases = {
  dice: [{ direction: 'under', chance: 49 }, 'Under, 49% win chance'],
  mines: [{ mines: 5 }, '5 mines, reveal tiles 0 and 1, then collect'],
  crash: [{ autoCashout: 2 }, 'Auto cash-out at 2.00×'],
  plinko: [{ rows: 12, risk: 'medium' }, '12 rows, medium risk'],
  keno: [{ picks: [1, 7, 12, 21, 29, 36] }, '6 fixed picks'],
  slots: [{}, '20 lines, all awarded spins included'],
  roulette: [{ type: 'red' }, 'Red (single-zero wheel)'],
  blackjack: [{}, 'Exact expected-value basic strategy, total stake includes doubles and splits'],
  limbo: [{ target: 3 }, '3.00× target'],
  hilo: [{}, 'Guess the more likely direction once, then collect'],
  wheel: [{}, 'All wheel segments'],
  coinflip: [{ side: 'heads' }, 'Heads'],
  'hen-road': [{ difficulty: 'medium' }, 'Medium, clear four lanes, then collect'],
  'burning-classics': [{}, '20 lines, all awarded spins included'],
  buffalo: [{}, 'All wheel segments, jackpots and HOLD respins included'],
}
export async function simulate(id, rounds = 1_000_000) {
  const engine = (await import(`../server/games/${id}.mjs`)).default
  const [options, strategy] = cases[id]
  const rng = simulationRng(120260001 + Object.keys(cases).indexOf(id))
  const rtp = id === 'blackjack' ? blackjackReference().rtp : engine.rtp
  assert.ok(Math.abs(engine.rtp - rtp) < 0.000001)
  const bet = 100
  let stakeTotal = 0,
    payoutTotal = 0,
    residualSum = 0,
    residualSq = 0
  for (let i = 0; i < rounds; i++) {
    let wager = bet,
      step = 0
    let round = engine.start({ bet, options, rng, now: 0 })
    while (!round.done) {
      let action
      if (id === 'mines') action = step < 2 ? { type: 'reveal', index: step } : { type: 'cashout' }
      else if (id === 'crash') action = { type: 'tick' }
      else if (id === 'hen-road') action = { type: step < 4 ? 'hop' : 'cashout' }
      else if (id === 'hilo')
        action = { type: step === 0 ? (round.view.rank <= 7 ? 'higher' : 'lower') : 'cashout' }
      else if (id === 'blackjack') {
        const { dealer, hands, active, actions } = round.view
        action = {
          type: optimalAction(
            dealer[0].value,
            hands[active].cards.map((c) => c.value),
            actions.includes('split'),
          ),
        }
      } else throw new Error(`Unexpected interactive game: ${id}`)
      round = engine.act({ bet, options, state: round.state, action, rng, now: 1_000_000 })
      wager += round.extraStake || 0
      if (++step > 100) throw new Error('Simulation round did not terminate')
    }
    assert.ok(Number.isSafeInteger(round.payout) && round.payout >= 0)
    stakeTotal += wager
    payoutTotal += round.payout
    const residual = round.payout - rtp * wager
    residualSum += residual
    residualSq += residual * residual
  }
  const actual = payoutTotal / stakeTotal
  const standardError =
    Math.sqrt((residualSq - (residualSum * residualSum) / rounds) / (rounds - 1) / rounds) /
    (stakeTotal / rounds)
  assert.ok(
    Math.abs(actual - rtp) <= 5 * standardError + 1e-9,
    `${id}: ${actual} outside five standard errors of ${rtp}`,
  )
  return {
    game: id,
    rounds,
    bet,
    strategy,
    expected: rtp,
    observed: actual,
    standardError,
    stakeTotal,
    payoutTotal,
  }
}
if (import.meta.main) {
  const args = process.argv.slice(2),
    ids = args.filter((x) => !x.startsWith('--'))
  const output = args.find((x) => x.startsWith('--output='))?.slice(9)
  const report = []
  for (const id of ids.length ? ids : Object.keys(cases)) {
    if (!Object.hasOwn(cases, id)) throw new Error(`Unknown game: ${id}`)
    const row = await simulate(id)
    console.log(
      `${id.padEnd(10)} ${row.rounds.toLocaleString('en-US')} rounds  actual ${(row.observed * 100).toFixed(4)}%  theoretical ${(row.expected * 100).toFixed(4)}%  SE ${(row.standardError * 100).toFixed(4)} pp`,
    )
    report.push(row)
  }
  if (output)
    writeFileSync(
      output,
      JSON.stringify(
        {
          method: 'Seeded xoshiro128**, production engines, five-standard-error acceptance threshold',
          reports: report,
        },
        null,
        2,
      ) + '\n',
    )
}
