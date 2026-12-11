// Independent infinite-shoe expected-value model. Every outcome is measured in
// initial-stake units. Dealer hole cards are conditioned on the American peek.
const ranks = Array.from({ length: 10 }, (_, i) => [i + 1, (i === 9 ? 4 : 1) / 13])
const total = (raw, hasAce) => raw + (hasAce && raw <= 11 ? 10 : 0)
const average = (outcomes) =>
  outcomes.reduce(
    (acc, [weight, value]) => ({
      net: acc.net + weight * value.net,
      wager: acc.wager + weight * value.wager,
    }),
    { net: 0, wager: 0 },
  )
const dealerCache = new Map()
function dealerFinish(raw, ace) {
  const value = total(raw, ace)
  if (value >= 17) return Array.from({ length: 6 }, (_, i) => Number(i === Math.min(value, 22) - 17))
  const key = raw * 2 + Number(ace)
  if (!dealerCache.has(key)) {
    const probabilities = Array(6).fill(0)
    for (const [card, weight] of ranks) {
      const next = dealerFinish(raw + card, ace || card === 1)
      next.forEach((p, i) => {
        probabilities[i] += weight * p
      })
    }
    dealerCache.set(key, probabilities)
  }
  return dealerCache.get(key)
}
const probabilityOfNatural = (up) => (up === 1 ? 4 / 13 : up === 10 ? 1 / 13 : 0)
const dealers = {}
for (const [up] of ranks) {
  const probabilities = Array(6).fill(0)
  for (const [hole, p] of ranks) {
    if (up + hole === 11 && (up === 1 || hole === 1)) continue
    dealerFinish(up + hole, up === 1 || hole === 1).forEach((value, i) => {
      probabilities[i] += (value * p) / (1 - probabilityOfNatural(up))
    })
  }
  dealers[up] = probabilities
}
function stand(up, hand) {
  if (hand > 21) return { net: -1, wager: 1 }
  const net = dealers[up].reduce((sum, p, i) => sum + p * (i === 5 ? 1 : Math.sign(hand - (i + 17))), 0)
  return { net, wager: 1 }
}
const policies = new Map()
function best(up, raw, ace, canDouble, pair) {
  const key = (((up * 40 + raw) * 2 + Number(ace)) * 2 + Number(canDouble)) * 11 + pair
  if (policies.has(key)) return policies.get(key)
  const value = total(raw, ace)
  let choice = { action: 'stand', ...stand(up, value) }
  function consider(action, result) {
    if (result.net > choice.net + 1e-12) choice = { action, ...result }
  }
  if (value < 21) {
    consider(
      'hit',
      average(ranks.map(([card, p]) => [p, best(up, raw + card, ace || card === 1, false, 0)])),
    )
    if (canDouble) {
      const doubled = average(
        ranks.map(([card, p]) => [p, stand(up, total(raw + card, ace || card === 1))]),
      )
      consider('double', { net: 2 * doubled.net, wager: 2 })
    }
    if (pair) {
      const split = average(
        ranks.map(([card, p]) => [
          p,
          pair === 1 ? stand(up, total(1 + card, true)) : best(up, pair + card, card === 1, true, 0),
        ]),
      )
      consider('split', { net: 2 * split.net, wager: 2 * split.wager })
    }
  }
  policies.set(key, choice)
  return choice
}
export function optimalAction(up, cards, allowSplit) {
  const raw = cards.reduce((a, b) => a + b, 0)
  const pair = allowSplit && cards.length === 2 && cards[0] === cards[1] ? cards[0] : 0
  return best(up, raw, cards.includes(1), cards.length === 2, pair).action
}
export function blackjackReference() {
  let net = 0,
    wager = 0
  for (const [c1, p1] of ranks)
    for (const [c2, p2] of ranks)
      for (const [up, p3] of ranks) {
        const p = p1 * p2 * p3,
          peek = probabilityOfNatural(up)
        if (total(c1 + c2, c1 === 1 || c2 === 1) === 21) {
          net += p * (1 - peek) * 1.5
          wager += p
        } else {
          const result = best(up, c1 + c2, c1 === 1 || c2 === 1, true, c1 === c2 ? c1 : 0)
          net += p * ((1 - peek) * result.net - peek)
          wager += p * ((1 - peek) * result.wager + peek)
        }
      }
  return { rtp: 1 + net / wager, edgePerInitialStake: -net, averageStake: wager }
}
