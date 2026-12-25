# Buffalo Hold and Win Extreme artwork

The skippable desktop opening uses the supplied game art starting at (134, 290) in the 1920 × 1080 screenshot. The upper 1717 × 680 area is `public/art/buffalo/intro.webp`. Two strips of ground extend the scene below it. A timed bar covers the original progress indicator. On narrow screens the square lobby poster takes the place of the landscape opening.

## Playable scene

The interactive scene uses separate local images made with built-in Image Gen. The server supplies the coin values, positions, jackpot amounts and wheel sectors. Only the numbered game pieces move. The canyon, title and pointer stay fixed.

- `wheel.webp` is a 950 × 950 circular wheel with twelve blank timber wedges, a brass-studded walnut rim and a gold center. The first sector is centered at noon. Each subsequent center advances 30 degrees clockwise.
- `pointer.webp` is a transparent front-facing gold buffalo head with a downward point below the chin.
- `coin.webp` is a bright gold disk with a ridged edge and space for a live number or jackpot label.
- `frame.webp` is the reusable blue and brass frame behind each five-column, three-row board.
- The poster shows a backlit buffalo above the title plaque in the canyon. `public/art/covers/buffalo.webp` is 640 × 640. `public/art/thumbs/buffalo.webp` is 320 × 320. Run `python3 scripts/package-cover-art.py` to update the downloadable gallery.

The control deck reuses the ruby button and mechanical sound effect from [Burning Classics](burning-classics.md). Each coin uses the short [Bingo](bingo.md) ball effect. The arcade sound switch and Skip stop playback. The Western labels use the Latin face of Alfa Slab One from `@fontsource/alfa-slab-one` 5.3.1, distributed with its [OFL license](../public/fonts/Alfa-Slab-One-OFL.txt).

## Canyon prompt

> Background plate editing. Create a full bleed panoramic 2.17:1 Western desert canyon landscape illustration from this source. REMOVE all overlays, all signage, lettering, frames, logos, numbers, interface elements and wheel, completing the natural environment behind them. Preserve exact style and same layout of orange red sandstone cliffs framing left and right sides at golden sunset, preserve luminous warm yellow and orange pink sky. Place faraway low mesa range under open bright sunset at center. Muted sage bushes on both sides in bottom third. Rocky canyon floor, ground dark warm ochre shading to very dark chocolate in bottom fifth. No signs, text, logo, people, animals, buildings or props. This is an original game backdrop. Rich golden light and realistic detailed, beautifully painted digital landscape, sharp and saturated.

## Title prompt

> Faithfully adapt this supplied title reference into a high-resolution, sharp, isolated transparent asset for a Western game. Preserve exactly the three lines “BUFFALO”, “HOLD AND WIN”, “EXTREME”. Large blocky bold golden western slab serif bevels above and below smaller silver middle row on richly varnished deep crimson wood. Preserve its silhouette and proportions: symmetric curved dark polished buffalo horns on the left and right, small mound of gold nuggets along the top, gilded brass trimmed red plaque, slight 3D shading. Same centered straight front view, no perspective. Very premium and polished, easy to read at small sizes. Wide horizontal 2.7:1 crop, minimal transparent margin around the edges, full horns fully in frame. No extra words or objects, no background, alpha transparency.

## Board prompt

> Create one reusable horizontal empty 5:3 rectangular western slot board frame asset based on the style and palette of these blue boards. One single frame only viewed dead straight on. Width to height 1.67:1, level, no perspective, no skew. Thin detailed beveled dark polished walnut wooden frame with thin shiny gold brass trims, small bright brass corner caps engraved with subtle western motifs and little gold rivets. Solid smooth midnight navy blue ink-blue interior with faint natural painted texture, even light, no decoration across the interior. The frame border is about 4% of the panel height. It is a thin, light picture frame around a big blank deep blue surface where the game will add its own interactive content. REMOVE every original number, divider, grid line, cell, icon, coin and letter. Clear uninterrupted empty deep navy rectangle centered. No banners, horns, jackpots, badges or signs, no text or protruding objects. Transparent outside frame. Edges filled with narrow padding. Sharp highly polished professional arcade game UI asset.
