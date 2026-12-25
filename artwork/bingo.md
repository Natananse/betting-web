# Bingo room assets

The two supplied screenshots establish the dimensions, palette, ball material and loading state. All assets are local. Player names, ticket data, round IDs, draws, timers, wallet values and chat messages are live HTML. The app uses its own header and play coins.

## Images

The built-in Image Gen tool produced the following art under `public/art/bingo/`.

- `hall.webp` adapts the supplied opening background. The prompt retained the charcoal and teal field, the cropped ball marked 80 and the dark ball at the other corner. The original loading text and browser tooltip were removed so the game can display its own translated status.
- `caller.webp` adapts the rings and glow from the supplied draw panel. The prompt removed the counter and all balls. The UI fills those positions from the server clock and the draw.
- `ball.webp` is a transparent blank navy sphere with a teal rim and curved white reflection, based on the supplied number 15 ball. The current and previous numbers use the same material at different sizes.
- `avatar-0.webp` through `avatar-5.webp` come from a 3 × 2 sheet of original flat circular animal portraits. The prompt specified high-contrast pastel fox, bear, rabbit, cat, frog and red panda faces with geometric features and simple dot eyes. Each 90 px export fits both the ticket list and chat.

The lobby poster uses a gold BINGO title above glossy emerald, blue and orange balls numbered 80, 15 and 7 against a teal burst. The 640 px cover lives at `public/art/covers/bingo.webp`. The 320 px version lives at `public/art/thumbs/bingo.webp`. Use `python3 scripts/package-cover-art.py` to refresh the downloadable gallery after replacing a cover.

## Type, icons and sound

The board and tickets use Roboto Condensed Bold from @fontsource/roboto-condensed 5.3.1. The counter uses DSEG7 Classic Bold from dseg 0.46.0. Their licenses are in `public/fonts/`. The graph and circle icons are from Bootstrap Icons 1.13.1, with its MIT license in the asset directory.

Sound generated `ball.mp3` as a close, dry recording of a plastic lottery ball landing in a wooden cup. The effect follows the arcade's sound preference and plays once when the next ball arrives.
