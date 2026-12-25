# Game rules and return to player

All stakes and payouts use whole play coins. RTP is the long-run ratio of total coins paid back, including returned stakes, to total coins staked. A round can pay zero. Individual sessions can differ substantially from the long-run average. House edge is 1 minus RTP.

## Run a game and its tests

Start the platform with `npm install` and `npm run dev`. Select a game from the lobby. The individual games live in `server/games/`. Their mechanical rule tests live in `tests/<game>.test.mjs`. For example, `node --test tests/mines.test.mjs` runs the Mines rule tests, and `npm run test:rtp -- mines` runs one million independent Mines rounds. Use `npm test` to run every server suite, including the fifteen million-round tests. `npm run test:rtp -- --output=reports/rtp.json` regenerates the admin report from the current code.

## Skybound shared flights

[Skybound](../server/skybound.mjs) uses the Crash multiplier and payout thresholds below. Everyone in the room shares a result. The 99% theoretical return for a fixed auto target follows from the chance of reaching a target `x` being approximately `0.99 / x`. Each of the two slots settles independently against that same result. The [room tests](../tests/skybound.test.mjs) use known seeds and a controlled clock. Skybound runs separately from the individual-game simulations.

The server commits to each flight before accepting bets and releases its seed only after the flight ends. Compare the SHA-256 of the raw seed bytes with the published commitment. Compute HMAC-SHA256 with the raw seed as key and the UTF-8 encoding of `JSON.stringify(["eat.bet/v1","skybound","room",flightId,0])` as message, using a numeric flight ID. Read the first four bytes as an unsigned big-endian integer and divide by 2³² to get `u`. The result in hundredths is `max(100, min(100000, floor(99 / (1 − u))))`. A result of 100 ends immediately. Fractional payouts use a separate rounding draw with the bet ID in place of `"room"`. The browser checks the flight result and any saved commitment. This check does not establish when the server received a manual cash-out.

## Bingo shared draws

[Bingo](../server/bingo.mjs) uses 80 balls and draws 20 without replacement. A ticket selects `k` distinct numbers, where `1 ≤ k ≤ 10`. The probability of matching exactly `h` is `C(20,h) × C(60,k−h) / C(80,k)`. Matches below `ceil(k/4)` pay zero. Subsequent weights begin at 1, triple per extra match and cap at 180. The multiplier is the weight times 0.97 divided by the mean weight for that ticket size. This gives every size a theoretical return of 97%. The [room tests](../tests/bingo.test.mjs) check the probabilities and payouts for all ten sizes.

The room publishes the server seed hash before any ball appears. It samples a partial Fisher–Yates shuffle of 1 through 80 using the existing protocol with game `bingo`, client seed `room` and the round ID as nonce. Everyone sees the same sequence. On settlement, a separate stream keyed by the ticket ID in place of `room` rounds fractional payouts to whole coins. **Verify** checks the seed hash and reproduces the entire ordered draw, comparing against a locally recorded commitment when available.

## Simulation method

`scripts/rtp.mjs` invokes the same `start` and `act` functions used in live play. It supplies a fixed-seed xoshiro128** generator with rejection-sampled integers. The live server supplies cryptographic HMAC-SHA256 words instead. The simulation follows a declared strategy for interactive games, charges additional stakes, and plays awarded free spins. The reference stake is 100 coins. Each reported estimate must fall within five estimated standard errors of the theoretical RTP. The random denominator for Blackjack is accounted for using payout minus theoretical RTP times stake as the per-round residual. A simulation checks an implementation against a mathematical target and cannot certify future play results.

When a nonintegral number of coins is due, the server pays the floor plus one extra coin with probability equal to the fractional part. This uses the round's committed random stream and avoids persistent rounding bias at small stakes. Blackjack uses even stakes so all 3:2 payments are exact.

## Source, rules and checks by game

Click a game's implementation to see its server rules, public result, private state and payout calculation. The corresponding rule suite covers boundary conditions. The final column shows the independently seeded production simulation recorded in [the RTP report](../reports/rtp.json).

| Game | Rule tests | Theoretical RTP | Observed in 1,000,000 rounds |
| --- | --- | ---: | ---: |
| [Dice](../server/games/dice.mjs) | [Tests](../tests/dice.test.mjs) | 99.0000% | 99.1968% |
| [Mines](../server/games/mines.mjs) | [Tests](../tests/mines.test.mjs) | 97.0000% | 97.0762% |
| [Crash](../server/games/crash.mjs) | [Tests](../tests/crash.test.mjs) | 99.0000% | 99.0118% |
| [Plinko](../server/games/plinko.mjs) | [Tests](../tests/plinko.test.mjs) | 97.0000% | 97.1048% |
| [Keno](../server/games/keno.mjs) | [Tests](../tests/keno.test.mjs) | 97.0000% | 96.7994% |
| [Burning Classics](../server/games/burning-classics.mjs) | [Tests](../tests/burning-classics.test.mjs) | 96.0143% | 96.2932% |
| [Buffalo Hold and Win Extreme](../server/games/buffalo.mjs) | [Tests](../tests/buffalo.test.mjs) | 96.0000% | 95.7568% |
| [Cherry Circuit](../server/games/slots.mjs) | [Tests](../tests/slots.test.mjs) | 96.0143% | 96.0087% |
| [Roulette](../server/games/roulette.mjs) | [Tests](../tests/roulette.test.mjs) | 97.2973% | 97.1708% |
| [Blackjack](../server/games/blackjack.mjs) | [Tests](../tests/blackjack.test.mjs) | 99.4939% | 99.5416% |
| [Limbo](../server/games/limbo.mjs) | [Tests](../tests/limbo.test.mjs) | 97.0000% | 96.8853% |
| [Hi-Lo](../server/games/hilo.mjs) | [Tests](../tests/hilo.test.mjs) | 97.0000% | 96.9798% |
| [Wheel](../server/games/wheel.mjs) | [Tests](../tests/wheel.test.mjs) | 97.0000% | 97.1224% |
| [Coinflip](../server/games/coinflip.mjs) | [Tests](../tests/coinflip.test.mjs) | 97.0000% | 97.0964% |
| [Hen Road](../server/games/hen-road.mjs) | [Tests](../tests/hen-road.test.mjs) | 97.0000% | 97.0280% |

## Payout models

- **Dice.** There are 10,000 equiprobable hundredths, from 0.00 through 99.99. A winning ticket returns `99 / chancePercent` times the stake. Under includes values below the threshold. Over includes values from its threshold upward.
- **Mines.** A uniform sample without replacement places 1–24 mines among 25 tiles. The probability of revealing `k` gems is `C(25 − mines, k) / C(25, k)`. A collection pays `0.97 / probability` times the stake. The final gem collects automatically.
- **Crash.** A uniform draw `u` sets the last payable cent of multiplier to `min(100000, floor(99 / (1 − u)))`. The clock multiplier is `floor(100 × exp(elapsedMs / 10000)) / 100`, capped at 1,000×. A target of at least 1.01× pays if its cent value is at most the last payable cent. The server checks auto cash-out before loss, including after a delayed tick. Flights reaching the 1,000× cap collect automatically.
- **Plinko.** Each row independently directs the chip left or right with equal probability. Pocket `j` has probability `C(rows, j) / 2^rows`. Each risk level has a symmetric weighting that increases toward either edge. The server scales the table so its binomial-weighted mean is 0.97.
- **Keno.** For `n` picks, a ticket matches exactly `h` numbers with probability `C(n,h) × C(40 − n,10 − h) / C(40,10)`. The paytable weights depend on hit count, then are normalized against these exact probabilities to a mean of 0.97. The rules API returns all ten paytables before play.
- **Cherry Circuit and Burning Classics.** Each of 15 positions independently draws from the seven-symbol weights 27, 22, 20, 16, 9, 3, and 3. Wilds substitute for any regular symbol. Each of the 20 fixed lines pays its highest qualifying left-to-right 3-, 4-, or 5-match on one twentieth of the stake. Three or more scatters award eight independently resolved free spins. Free spins do not retrigger. Exact weighted line enumeration gives base RTP 0.893180305648. The probability of earning eight free spins is 0.009371425985. Their combination returns 0.960143290655.
- **Roulette.** A single number is drawn uniformly from 0–36. Each legal position covering `n` numbers returns `36/n` times the stake on a hit. Zero is green and loses every outside group.
- **Blackjack.** Cards come from an infinite shoe with independent suit/rank draws. The dealer peeks under an ace or ten-value upcard and stands on soft 17. A natural returns 2.5 times the stake, and a tied natural pushes. A pair of equal-value cards can split once. Split aces draw one card, and a split 21 pays ordinary winnings. Any original or split two-card hand can double, with split aces automatically standing. The [independent policy model](../tests/rtp/blackjack-policy.mjs) enumerates the conditional dealer distribution and chooses the action maximizing expected net coins per initial stake. Its house edge per initial stake is 0.570388%, with an average total stake of 1.12693479 units per deal. RTP per total coins staked is 99.493859%. Other player strategies change the return.
- **Limbo.** The result in hundredths is `floor(97 / (1 − u))` clipped to 100–100000. Meeting the chosen target pays that target, from 1.01× through 1,000×.
- **Hi-Lo.** Each draw is uniform among ranks 1–13. Ace is low and ties lose. For current rank `r`, higher succeeds with probability `(13 − r) / 13` and lower with `(r − 1) / 13`. The first correct guess pays 0.97 divided by its probability. Later correct guesses divide the accumulated multiplier by the next success probability. A multiplier reaching 1,000× triggers collection of the full earned amount.
- **Wheel.** The twenty equal sectors have gross multipliers summing to 19.4, yielding 97% RTP.
- **Coinflip.** Either side wins with probability 1/2 and a match returns 1.94 times the stake.
- **Hen Road.** Each hop independently clears a lane with probability `p` of 9/10 on Easy, 4/5 on Medium, 2/3 on Hard or 1/2 on Expert. Timing has no effect. A hit pays zero. After `k` safe hops, collecting pays `0.97 / p^k` times the stake. The chance of reaching that lane is `p^k`, so the expected return is 97% at every lane. Players can collect after any safe hop, and the game collects automatically at lane 12. The simulation uses Medium and collects after four safe hops.

### Buffalo Hold and Win Extreme

One paid round draws a uniform wheel index, then a uniform count of one, two or three coins. Each coin takes a uniformly selected empty cell from the four 5×3 boards. Each value is independently sampled using the [published weights](../server/games/buffalo.mjs), which sum to one million. The paytable displays the probability per coin. Mini, Major and Grand have weights 511, 50 and 1 respectively.

Clockwise from the top, the 12 equal sectors are 1×, 2×, 5×, HOLD, 1×, 3×, 2×, 4×, 1×, 3×, HOLD and 2×. HOLD uses a multiplier of 1 and grants three free respins. Each respin independently succeeds with probability 1/4, adds one coin on success and resets the counter to three. Three consecutive misses or a full board end the bonus.

The payout before rounding is `bet × (wheel × sum of ordinary values / 20 + sum of jackpot multipliers)`. Each Mini adds 25, Major adds 100 and Grand adds 1,000. For example, a bet of 10 with HOLD, a 2 and a Mini pays 251 coins. The server settles and rounds once for the entire sequence.

The ordinary values contribute an average of 4.0255 / 20 and jackpots contribute 0.018775 per coin before the wheel multiplier. For HOLD with n starting coins, the chance of adding at least k more coins is `(1 − (3/4)³)^k` for 1 ≤ k ≤ 60 − n. Summing those probabilities gives the expected number of extra coins. Averaging the resulting awards across all starting counts and sectors gives 96.0000% RTP. The [exact enumeration test](../tests/buffalo.test.mjs) includes the capacity limit.
