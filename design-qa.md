# Lobby visual verification

Compared the English lobby against the supplied screenshot at 1837 × 930. The Chrome capture used an 1837 × 930 CSS viewport and a device scale factor of 1. Both views show the initial Lobby selection, an empty search field, and the start of the Hot shelf.

| Reference element | Verified desktop placement |
| --- | --- |
| Promotions | Four cards in a 1600 px strip starting at x173, y7 |
| Recent wins | 80 px square thumbnails starting at x200, y172 |
| Category navigation | Top border at y342, with Lobby selected and Endorphina visible |
| Game search | 1550 × 60 px starting at x198, y444 |
| Hot games | 150 px square covers starting at x198, y579 and y777, with 15 px column gaps |

The first comparison showed the category labels accumulating horizontal drift, the coupon illustration sitting low, and long game titles truncating too late. Adjusting the tab gap and font size, the illustration offset, and the caption padding brought those elements into alignment. In the final capture the Endorphina icon starts within one pixel of the reference.

The site uses the source Jost variable font, local provider cover artwork, and the promotional illustrations and win thumbnails visible in the reference. The green selection color is `#33ee8e`, the rail is `#1b1b1b`, and the lobby background is black. Small rasterization differences remain at text and resampled illustration edges. Visible English titles, badges, promotion copy, and win amounts follow the reference.

Also rendered at 1440 × 900 and 390 × 844. The phone layout moves the rail controls to the top and keeps the category and game rows horizontally scrollable. The browser suite checks search, filtering, keyboard access to the drawer, provider previews, the coupon dialog, offline behavior, and local game launches. Provider listings and wins use local preview data pending the games API.

## Local comparison captures

- [Source screenshot](</home/natnael/Pictures/Screenshots/Screenshot From 2026-12-11 19-48-19.png>)
- [Final desktop capture](/tmp/eat-lobby-ui-qa/desktop-final.png)
- [Side-by-side comparison, reference on the left](/tmp/eat-lobby-ui-qa/desktop-final-whole.jpg)
- [Phone capture](/tmp/eat-lobby-ui-qa/mobile-final.png)

# Skybound flight screen

## Findings and fixes

- **P2, fixed — multiplier width.** At 1.71x the first readout measured 229 px wide against roughly 266 px in the reference. Opening the tracking to .01em and sizing the unit at .85em brought the final width to 264 px. The readout stays centered throughout the flight.
- **P2, fixed — player identities and header density.** In the first comparison the full public aliases ended in ellipses. The final table displays the outer digits of each generated alias, marks the viewer as “You” and uses a compact X column with a cash-out accessibility label. The second comparison confirmed those fixes while the multiplier still needed the adjustment above.
- **P2, fixed — small-screen Auto controls.** In the first phone captures the second stake panel grew by 67 px when Auto was selected. Changing the grid to reserve a fixed gap above the stake controls and placing the target below them removed the extra space. The final phone captures show both submit buttons and the target within a 320 × 700 viewport.

## Visual evidence

The supplied desktop screenshot measures 1920 × 1080. The reference crop starts at (63, 150) to exclude the operating system and browser. The rendered desktop and the crop are both 1857 × 930 physical pixels at 1857 × 930 CSS pixels and 1× density. Both show a flight at 1.71x with two manual tickets set to 4.00. The browser test used an isolated room with 18 test bets. The live app shows only actual room activity.

- Full comparison, reference above uses the same scale for both images. The 1327 × 520 stage begins at (520, 163) and the tickets start at y690 in both. The fan meets the lower left corner. The red curve stays connected to the plane. The transparent edges are clean over the dark background.
- Ticket detail at 1× compares the dark panels, selected tab, two-column preset grid, 4.00 stake, green action and their spacing. The action measures 263 × 102 px against about 263 × 100 px in the source. The local DM Sans face and Ethiopic fallback keep the readout and smaller controls legible. Cyan, violet and pink distinguish recent multipliers.
- Empty countdown, early climb, tablet and Amharic with the maximum stake cover additional states. The phone layout places the list below the two tickets.

## Product choices and checks

The eat.bet header, daily bonus, free coins, original Skybound art, fourth **My bets** tab and **Next flight** cue reflect the existing arcade. The mountain scene remains available through the picture next to the flight number.

The local browser connector could not attach to Chrome. The project’s Chromium tests rendered the production build and exercised the lobby link, shared live updates, two stakes, folding, auto and manual cash-outs, cancellation, reload, rankings, prior rounds, verification and language switching. The capture logged the expected unauthenticated session request (HTTP 401) before guest creation. No page exceptions occurred.

All identified P0–P2 items are resolved. No open design questions remain.

# Burning Classics

## Visual checks

The supplied screenshot is 1920 × 1080. Its browser content begins at (63, 150) and measures 1857 × 930. The rendered opening uses the same CSS and physical dimensions at 1× density.

- The full comparison places the reference above the new screen. The 70 px header retains eat.bet branding, play coins, sound and the daily bonus. Both views center the supplied title and glow below the header on #161a20.
- The title detail compares the faceted red seven, plum, cherries and two lines of gold serif lettering at native size. ImageMagick measured zero differing pixels across the 1856 × 860 game area after excluding the one-pixel browser edge and site header.
- The reference ends at the opening screen. The new playable scene places five animated reels in a gold frame with 15 individual symbols. It uses the existing DM Sans and Ethiopic fonts for live values and controls. The paytable explains line bets, wilds and free spins. The [artwork notes](artwork/burning-classics.md) describe the generated assets.

## Findings and fixes

- **P2, fixed — phone artwork.** The initial phone layout distorted coins near the sides. The 390 × 844 portrait uses a dedicated tall background with clear space behind the footer. The 320 × 568 layout fits the five-digit stake, Spin and help controls.
- **P2, fixed — landscape spacing and contrast.** The 844 × 390 layout moves the controls to the right. A darker footer keeps the links legible over the flames. The tablet and laptop keep the controls below the reels.

## Behavior

The project’s Chromium suite covered the production build because the desktop browser connector could not attach. Tests opened the game from the lobby, skipped the opening, set the client seed and stake, changed the sound setting, compared all 15 symbols and wallet totals with the server, and verified a real round from history. A controlled in-memory bonus result exercised eight free spins with two winning lines. Both skipping and watching the whole sequence used one wager each. The Amharic screen also passed with reduced motion. The game logged no console errors or page exceptions.

Set `BC_QA_DIR` to a local screenshot directory when running `npm run test:browser` to refresh the production captures. All 35 browser tests and 79 server tests passed. No P0–P2 findings remain open.

# Bingo

## Source and visual checks

Both supplied images measure 1920 × 1080. Cropping the browser content at (63, 220) gives an 1857 × 860 reference at 1× density. The Chromium suite used the same viewport, first while loading and then at ball 4 of 20. The comparison pairs the reference above the local build, with additional native-size crops of the ball, board and ticket feed.

- The loading comparison preserves the charcoal and teal background, cropped ball marked 80, and centered loading status. The eat.bet header, play coins and translated Bingo name are intentional. Browser tooltips and desktop controls are outside the game.
- The 1375 px room uses 343, 606 and 400 px columns separated by 13 px gaps. The first row of numbers starts 278 px below the header. The 90 px ball and the 36 px previous balls align with the reference. Roboto Condensed and DSEG7 keep the grid and counter distinct. The [artwork notes](artwork/bingo.md) cover the image sources and typography.
- The public feed and chat use real activity. The comparison uses isolated guest tickets and messages to test a busy room. The test seed produced a fourth ball of 47. The reference shows 15. Separate empty-room captures checked the instructions and composer when no one else is present.
- The live board highlights called balls, matches and active selections. The red and blue frequency indicators use actual history after five completed draws. Players can prepare a ticket for the following round while the draw is running.

## Findings and fixes

- **P2, fixed — incoming ball.** The first animation could enter the header while rotating into place. It now starts smaller and lower, with its motion contained inside the caller. The second full comparison and ball crop confirmed clearance.
- **P2, fixed — timing.** The initial polling implementation could display calls at uneven intervals. A read-only stream now sends personalized snapshots on changes and synchronized calls once per second, with HTTP recovery. Two Chromium sessions displayed the same fourth ball.

## Responsive and interaction checks

The 390 × 844 phone view keeps all 80 numbers and the stake controls together above the ticket list and chat. The 320 × 640, 768 × 1024 and 1366 × 768 checks used Amharic and a five-digit stake. All fit without horizontal scrolling.

The browser test exercised lobby navigation, quick pick, the ten-number limit, cancellation, refund, reload, chat, likes, placement lock during a draw, history, results, wallet verification and language switching. The game recorded no console errors. Direct Chrome attachment was unavailable. The project Chromium suite rendered the production app. Set `BINGO_QA_DIR` to a local directory when running `npm run test:browser` to recreate the captures.

All 86 server tests and 36 browser tests passed. No unresolved P0–P2 findings remain.

# Buffalo Hold and Win Extreme

## Reference and scope

The supplied 1920 × 1080 screenshot shows an opening screen. The browser content starts at (63, 220) and measures 1857 × 860. The 70 px header sits above a 1717 × 790 game scene with 70 px side margins. The Chromium test captured this viewport at 1× density. The comparison pairs the supplied page above the local opening, with native-size crops of the title and the right-hand boards.

The horned title, sunset, two angled panels, three tiers of prizes and captions line up in the paired view. The eat.bet navigation, wallet and daily bonus replace the host controls. The live two-second progress indicator advances independently of the screenshot. The opening omits the publisher logo. See [asset sources](artwork/buffalo.md).

The screenshot stops before play. The local game uses a full wheel with sector labels from the server, four straight-on boards and a labeled prize preview. The right side clears on the first spin and shows the actual coin locations. A fixed pointer indicates the winning sector. The [local rules](docs/game-math.md#buffalo-hold-and-win-extreme) define the wheel, bonus and payouts.

## Findings and verification

- **P2, fixed — opening scene.** The first comparison revealed a horizontal seam across the ground below the captions. The revised opening uses ground strips from the supplied scene. A second comparison at 1857 × 860 and a crop of the bottom 147 px confirmed consistent lighting across the join.
- **P2, fixed — wheel lettering.** One HOLD label appeared upside down when the wheel was idle. Both now use the same alignment as the numeric sectors. The captured HOLD result shows an upright label at the pointer. Moving the jackpot panels slightly higher leaves the horns clear.
- **P1, fixed — small screens.** The initial landscape layout made the labels and controls too small at phone width. Portrait mode now stacks a single prize strip, the wheel, the four boards and the controls. The 390 × 844 and 320 × 640 captures show the complete game. The Amharic checks at 768 × 1024, 844 × 390, 320 × 568 and 390 × 844 keep a five-digit stake and Spin in view without horizontal scrolling. The 1366 × 768 laptop retains the side-by-side scene.

The isolated Chromium test covers intro timeout and skip, sound, paytable probabilities, invalid stakes, stake limits, client seed, actual wallet settlement, history verification, lobby reentry and reduced motion. The fixed bonus sequence misses once, adds a Mini, resets the counter and ends after three more misses. It pays 251 on a stake of 10 with one submission. There were no console errors. Direct Chrome attachment was unavailable.

Set `BUFFALO_QA_DIR` when running `npm run test:browser` to save captures. The review used `/tmp/buffalo-qa/` with `comparison.jpg`, `focus.jpg`, `boards.jpg`, `bottom.jpg`, `machine.png`, `hold.png`, `result.png` and the phone and tablet captures. All 94 server tests and 37 browser tests passed. No unresolved P0–P2 findings remain.

final result: passed
