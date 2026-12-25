# eat.bet

A bilingual, mobile-first arcade for adults in Ethiopia. Every balance, wager, ranking and award uses free play coins with no cash value. There are no deposits, purchases, withdrawals or redeemable prizes.

## Run locally

Use Node.js 24.12 or later and npm.

```sh
npm ci
npm run dev
```

Open **http://localhost:5173**, confirm you are at least 18, and choose a game. The development command starts Vite and the Node API together. The API listens on port 3001. A guest starts with 10,000 coins. The daily 1,000-coin bonus resets at midnight in Addis Ababa. An empty wallet with all rounds settled can refill to 10,000.

For the built app and offline shell, run the following commands and open **http://localhost:3001**. Stop the development process first to release the API port.

```sh
npm run build
npm start
```

Production installs require HTTPS for secure session cookies, PWA installation, service workers and Web Crypto. Localhost is a browser secure context. Set `PORT`, `HOST` and `EAT_DB` to override the listener or database location. The default SQLite file is `data/eat-bet.sqlite`. Keep that directory on a persistent volume accessible only to the service account. Run a single Node instance behind a same-origin HTTPS proxy with WebSocket upgrades enabled. The default rate limiter uses the connection IP. Preserve the original Host header on the proxy. Use the SQLite backup API or a consistent SQLite backup when copying a running database.

## Lobby catalog

The lobby uses a local preview catalog in `src/lobby-catalog.ts`. It defines the game titles, cover images, shelf order, categories, and sample wins. The 17 eat.bet originals have playable local routes. Provider titles open a preview while their catalog and launch API are pending.

### Skybound

Open [Skybound](http://localhost:5173/#/game/skybound) from Hot or Crash Games. This original shared flight uses free play coins. The [Aviator tile](http://localhost:5173/#/game/aviator) also opens this local game directly. Two different browser profiles can watch the same round with separate wallets.

Each flight takes bets for eight seconds. Place up to two independent bets. Each panel starts at 4 play coins. Choose **Auto** to set a cash-out multiplier for that bet. The wallet reserves the coins immediately. Cancel a bet before takeoff for a full refund. Once airborne, collect before the flight ends. A new bet during a flight reserves a place on the next flight. The server uses the time it receives a cash-out, so network delays matter. Automatic targets still work while disconnected. After each result there is a three-second pause.

**All Bets** shows the current flight and **Previous** shows the flight before it. **Top** ranks the 20 largest payouts over the last 20 completed flights. **My bets** lists your 20 latest settlements. The picture beside the flight number switches between the red plane and the mountain scenery.

Select **Provably Fair** for the current and next commitments. Click a recent multiplier, a flight number in **My bets**, or a flight in your wallet to check its result once the flight ends. See [the shared flight rules](docs/game-math.md#skybound-shared-flights) and [Skybound artwork](artwork/skybound.md).

### Bingo

Open [Bingo](http://127.0.0.1:5173/#/game/bingo) in **Hot** or **Keno & Spin**. This shared game uses the 80-number board shown in the reference. Choose 1–10 numbers or press **Quick pick** for five. Enter 1–10,000 play coins and choose **Place ticket**. Up to five tickets can enter a draw. Cancel a ticket in **My Tickets** for a full refund during the 20-second countdown.

Everyone sees the same 20 balls, one per second. A five-second results period follows. During a draw, you can prepare a selection for the next round. You still need to submit the ticket when betting opens. **History** lists your settled tickets. **Results** shows completed draws and verification links. See [the Bingo rules and payout math](docs/game-math.md#bingo-shared-draws) and [artwork notes](artwork/bingo.md).

Room chat keeps the last 40 messages in memory until the server restarts. Everyone in the room can read the messages. Players appear under masked aliases.

### Burning Classics

Open the **Burning Classics** card under **Hot** or visit [the game](http://127.0.0.1:5173/#/game/burning-classics). Click the opening graphic to skip it. Choose 1–10,000 play coins and press **Spin**. The server splits the bet across 20 fixed lines. Crowns substitute for fruit or sevens. Three or more bells on the paid spin award eight free spins.

**Skip** jumps to the final result. The entire sequence settles in one wallet transaction. **Paytable** shows the line patterns and prizes. **Bet history** shows the latest spin breakdown and verification links. See the [artwork notes](artwork/burning-classics.md) and [game math](docs/game-math.md#payout-models).

### Buffalo Hold and Win Extreme

Open [Buffalo](http://127.0.0.1:5173/#/game/buffalo) from **Hot** or **Slots**. The full boards show a prize preview. Enter 1–10,000 play coins and choose **Spin** to clear the preview, turn the wheel and collect one to three coins on four boards. Numbered coins pay in units of one twentieth of the bet. The wheel multiplies their sum. Mini, Major and Grand pay 25×, 100× and 1,000× the whole bet separately.

**HOLD** keeps the coins and gives three free respins. Every new coin restores all three tries. **Skip** reveals the same settled round immediately. **Paytable** explains the calculation and coin probabilities. **Bet history** includes a breakdown and a verification link for each spin. The screenshot shows the opening artwork. The [payout model](docs/game-math.md#buffalo-hold-and-win-extreme) and [interactive artwork](artwork/buffalo.md) were designed for this local game.

### Hen Road

Open [Hen Road](http://localhost:5173/#/game/hen-road) from Hot, Crash Games or Originals. The Chicken Road 2 provider preview also links to this local game. Choose a difficulty, set a play-coin bet and select **Place bet**. Tap **Hop** or the gold marker to cross one lane. The traffic is animated scenery. Timing has no effect on the result.

Each hop independently succeeds with a probability of 90% on Easy, 80% on Medium, ⅔ on Hard or 50% on Expert. After any safe hop, choose **Cash out** to collect at the current multiplier or try another hop. A hit pays zero. Clearing all 12 lanes collects automatically. An unfinished crossing resumes when you return to the game.

Open **Fairness & seeds** to see the commitment or set a client seed before playing. Use **Verify** in bet history to check a completed round. See the [payout model](docs/game-math.md#payout-models) and [Hen Road artwork](artwork/hen-road.md).

## Accounts and administration

Guest play works immediately. To exercise phone or email sign-in locally, copy `.env.example` to `.env`, enable `EAT_DEV_OTP=1` and restart the development server on localhost. The account form shows the local test code. Production delivery requires an adapter.

Set `EAT_OTP_WEBHOOK_URL` to your HTTPS adapter and `EAT_OTP_WEBHOOK_TOKEN` to its bearer secret. The server posts JSON such as `{"channel":"phone","identifier":"+251911000000","code":"123456","expiresIn":300}`. The adapter delivers the code using your configured email or SMS service. No external delivery provider is included or contacted by default. A successful first verification links a new identity to the current guest wallet. Signing into an existing identity opens its existing wallet.

To create an administrator, list verified identities in `EAT_ADMIN_IDENTITIES`, for example `email:admin@example.org`, and sign in using the delivery adapter. Administrator privileges require verification through that adapter. Local test codes cannot sign into administrator accounts. The admin panel supports user search, audited signed coin adjustments, bans, observed game statistics, and the saved simulation report.

## Architecture and data

Vite builds a TypeScript client with a small lobby entry point, local fonts and WebP artwork. Each game screen has its own on-demand import. A service worker caches the built shell and static resources. Online APIs supply account data, authoritative game states, wallet operations and settlements. Crash runs a separate flight for each wager and streams live updates by WebSocket. A persisted auto cash-out remains in effect across disconnects and server restarts.

The Node server uses Express, WebSockets, Node crypto and SQLite in WAL mode. Mutations use synchronous `BEGIN IMMEDIATE` transactions. Instant wagers debit, resolve, and credit in the same transaction. Interactive games commit the reserved stake and initial state together. Each subsequent action advances the version exactly once. Extra stakes, final state and final payout commit together. The user can resume an open round after a reload. A daily play-time limit blocks new stakes while allowing an existing round to finish.

| Table | Purpose and constraints |
| --- | --- |
| users, auth_identities | User identities, verified contacts, role, age confirmation, restrictions, limit and recent activity |
| otp_challenges, sessions | Short-lived, attempt-limited OTPs and hashed, rotating session credentials |
| wallets | One integer balance per user with a nonnegative database constraint |
| ledger | Signed delta, resulting balance, reason, unique per-user reference, optional round and actor, timestamp. Database triggers reject updates and deletes |
| fairness_commits | Secret seed, SHA-256 commitment, monotonic nonce, owner and consumption flag. One outstanding commitment per user |
| rounds | User, game, bet, total stake, options, commitment, client seed, private and public states, RNG cursor, version, payout and settlement timestamps |
| requests, actions | Request fingerprints and authenticated action transcripts. Unique request IDs and round versions prevent repeated charges or settlements |
| bingo_rounds, bingo_tickets, bingo_requests | Scheduled draws, tickets, settlements and request IDs |
| skybound_flights, skybound_bets, skybound_requests | Shared schedule, committed outcome, two reserved bets per player per flight, settlements and idempotent actions |
| favorites, play_sessions | Saved games and daily active time across sessions |
| admin_audit | Append-only actor, target, reason, amount, key and timestamp for administrative changes |

### API

All API routes use the `/api` prefix. Send JSON for writes. Browser authentication uses an HTTP-only SameSite cookie. Account-specific reads require a session. Game, wallet, and administrator writes reject cross-site origins.

| Method | Route | Operation |
| --- | --- | --- |
| POST | /auth/guest | Create or resume a confirmed adult guest |
| POST | /auth/otp/request, /auth/otp/verify, /auth/logout | Request a code, verify a code, end a session |
| GET | /me, /wallet, /wallet/ledger | Session and timer, balance and bonus eligibility, latest ledger entries |
| POST | /wallet/bonus, /wallet/reset | Claim a daily bonus or refill an empty wallet |
| GET | /games, /games/:id/rules | Game metadata, public paytables and rules |
| POST | /fairness/commit | Obtain the commitment and nonce before choosing the client seed and wager |
| POST | /rounds | Open an interactive round or settle an instant wager |
| GET | /rounds/:id, /history?game=dice, /recent | Resume a round, list recent bets, or list recently played games |
| POST | /rounds/:id/actions | Apply a versioned game action, including cash-out |
| GET | /rounds/:id/verify | Reveal the settled proof and replay its transcript |
| GET, PUT | /favorites, /favorites/:game | List favourites or set a favourite |
| GET | /leaderboard?period=daily | Daily or weekly largest winning payouts, using Addis Ababa dates |
| GET, POST | /responsible-play | Read the session clock, record activity or update the daily minute limit |
| GET | /admin/users, /admin/stats, /admin/rtp | User search, observed game totals and simulation reports |
| POST | /admin/users/:id/adjust, /admin/users/:id/ban | Audited adjustment or restriction |
| WebSocket | /ws/crash | Authenticated same-origin multiplier and settlement stream |
| GET, POST | /bingo | Read a room snapshot or submit or cancel a ticket |
| GET | /bingo/:id | Read the draw, seed and commitment for a completed round |
| WebSocket | /ws/bingo | Read-only shared calls and personalized ticket updates |
| GET, POST | /bingo-chat | Read messages or post a message or reaction |
| GET, POST | /skybound | Read the current shared flight or place, cancel or collect a bet |
| GET | /skybound/:flightId | Read the seed, commitment and final multiplier after the flight ends |
| WebSocket | /ws/skybound | Authenticated room snapshots on changes and smaller time, multiplier and balance updates in between |

Bingo accepts `{type:"bet",roundId,bet,picks,requestId}` or `{type:"cancel",roundId,ticketId,requestId}` at `/api/bingo`. Use the same request ID and body to retry a lost response. The room stream sends a full snapshot on entry, ticket changes and phase changes. Between changes it sends the elapsed draw and wallet balance each second. Chat accepts `{text}` up to 160 characters or `{like:id}` to toggle a reaction.

Skybound accepts `{type:"bet",flightId,slot,bet,autoCashout,requestId}` at `/api/skybound`. Use slot 1 or 2, with a numeric target or null. For `cancel` or `cashout`, send `{type,flightId,slot,betId,requestId}`. The response includes the user's bets under `mine`, their latest 20 settlements under `history`, and up to 50 current public bets. Full snapshots also include `previous` and `top`. The current and previous flight totals (`betCount`, `paidCount`, `totalPayout`) cover all bets, even when the feed exceeds 50 rows. An identical retry returns current state without applying the action again.

For the 15 individual games a wager posts `{game,bet,options,clientSeed,commitId,requestId}`. A game action posts `{version,action,requestId}`. Retry an interrupted request with the same body and request ID. A changed body with a reused ID, a consumed commitment, and a stale action version return a conflict. Valid stakes range from 1 to 10,000 whole coins. Blackjack takes even stakes for exact 3:2 payouts.

For Hen Road, set `game` to `"hen-road"` and `options` to `{"difficulty":"easy"}`, using `easy`, `medium`, `hard` or `expert`. The supported actions are `{"type":"hop"}` and `{"type":"cashout"}`. The public view reports safe lanes cleared, whether a hit occurred and the current multiplier.

### Fairness

Before the wager, the server generates 32 random bytes and publishes the SHA-256 hash of those bytes. In the individual games the client supplies its own seed. Each game uses an independent commitment. For each block number starting at zero, compute HMAC-SHA256 with the raw seed bytes as the key and the UTF-8 encoding of the following compact JSON array as the message.

```js
JSON.stringify(["eat.bet/v1", gameId, clientSeed, nonce, blockNumber])
```

Read the digest as eight unsigned 32-bit big-endian words in order. An integer draw uses rejection sampling. A fractional draw divides a word by 2³². Server timestamps and accepted actions are part of the interactive transcript. The revealed seed, options, actions, RNG word count, public state and final payout are available on the Verify bet page after settlement.

Download a proof there and independently replay it against the local game implementation. The optional last argument is the commitment you saved before betting.

```sh
node scripts/verify.mjs proof.json
node scripts/verify.mjs proof.json YOUR_SAVED_COMMITMENT
```

## Games and tests

From a running lobby, open a card or visit `http://localhost:5173/#/game/<id>`. Each row links the authoritative game code and mechanical tests. Run `node --test tests/<id>.test.mjs` for a rule suite. The 15 individual engines also support `npm run test:rtp -- <id>` for a million-round simulation.

| Game ID | Source | Tests |
| --- | --- | --- |
| bingo | [Bingo](server/bingo.mjs) | [Draws, ticket refunds and payouts](tests/bingo.test.mjs) · [Chat](tests/bingo-chat.test.mjs) |
| skybound | [Skybound](server/skybound.mjs) | [Shared flights, cash-outs, retries and recovery](tests/skybound.test.mjs) |
| hen-road | [Hen Road](server/games/hen-road.mjs) | [Crossing, hits and collection](tests/hen-road.test.mjs) |
| dice | [Dice](server/games/dice.mjs) | [Thresholds and payout](tests/dice.test.mjs) |
| mines | [Mines](server/games/mines.mjs) | [Tile reveals and collection](tests/mines.test.mjs) |
| crash | [Crash](server/games/crash.mjs) | [Multiplier and settlement timing](tests/crash.test.mjs) |
| plinko | [Plinko](server/games/plinko.mjs) | [Paths, risk and rows](tests/plinko.test.mjs) |
| keno | [Keno](server/games/keno.mjs) | [Draws, selections and paytables](tests/keno.test.mjs) |
| burning-classics | [Burning Classics](server/games/burning-classics.mjs) | [Fruit symbols, crowns and bonus spins](tests/burning-classics.test.mjs) |
| buffalo | [Buffalo Hold and Win Extreme](server/games/buffalo.mjs) | [Wheel outcomes, jackpots and respins](tests/buffalo.test.mjs) · [Browser](tests/browser/buffalo.test.mjs) |
| slots | [Cherry Circuit](server/games/slots.mjs) | [Paylines, wilds and free spins](tests/slots.test.mjs) |
| roulette | [Roulette](server/games/roulette.mjs) | [Inside and outside bets](tests/roulette.test.mjs) |
| blackjack | [Blackjack](server/games/blackjack.mjs) | [Hands, splits, doubles and naturals](tests/blackjack.test.mjs) |
| limbo | [Limbo](server/games/limbo.mjs) | [Targets and boundaries](tests/limbo.test.mjs) |
| hilo | [Hi-Lo](server/games/hilo.mjs) | [Guesses and cash-out](tests/hilo.test.mjs) |
| wheel | [Wheel](server/games/wheel.mjs) | [Segment probabilities](tests/wheel.test.mjs) |
| coinflip | [Coinflip](server/games/coinflip.mjs) | [Sides and odds](tests/coinflip.test.mjs) |

```sh
npm test
npm run test:browser
npm run test:rtp -- --output=reports/rtp.json
```

Browser tests launch Chromium against a temporary, in-memory platform. Install a browser with `npx playwright install chromium` if needed, or point `EAT_CHROMIUM_PATH` at an installed Chrome or Chromium executable. They cover all games on desktop and mobile, the offline lobby, OTP account upgrade, admin reports, interrupted submissions and Crash reconnects.

The server suite tests one million simulated rounds for each of the 15 individual games, plus wallet integrity, server-side action replay, authentication, access controls and the Crash stream. The [math notes](docs/game-math.md) describe the expected RTP, strategies and sampling error. The [RTP report](reports/rtp.json) includes the stake, payout, sample size, estimated error and observed return for each game.

## Source map

```text
server/
  accounts.mjs         Sessions, authentication, limits, favourites, rankings, admin
  wallet.mjs           Database, wallet, atomic ledger postings
  fairness.mjs         Seed commitments, HMAC word stream, replay
  rounds.mjs           Round lifecycle, transcripts, idempotency
  bingo.mjs            Shared draws, tickets, cancellations and settlement
  bingo-chat.mjs       Room messages, presence and reactions
  skybound.mjs         Shared flight clock, room state and reservations
  games/               Individual game engines and public rules
  app.mjs, main.mjs    HTTP routes, Crash WebSocket and process entry point
src/
  main.ts, shell.ts    Lobby, navigation and account state
  panels.ts            Account, wallet, fairness, responsible play and admin screens
  i18n/                Language dictionaries
  game.ts, games/      Lazy game shell and individual renderers
  spin-game.ts         Shared spin controls, intro, seed dialog and result lifecycle
  buffalo/             Bonus wheel, four coin boards, rules and spin history
  burning-classics/    Animated reels, paytable and game styles
  hen-road/            Crossing animation, artwork and controls styling
  bingo/               Number board, ticket feed, chat and draw verification
  skybound/            Shared flight client, animation, tickets and flight verification
public/                Offline shell worker, manifest, local artwork and fonts
scripts/               Development process, proof replay and RTP simulations
tests/                 Rule, integration, fairness and statistical suites
reports/rtp.json       Reproducible simulation results
```
