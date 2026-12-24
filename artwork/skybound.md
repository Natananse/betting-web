# Skybound artwork

The default scene uses three locally stored WebP images created with the built-in image generator using the supplied gameplay screenshot as a visual reference.

- `public/art/skybound-rays.webp` is the 2004 × 785 dark background with a fan of charcoal rays and a central blue glow.
- `public/art/skybound-racer.webp` is a transparent 760 × 268 red propeller plane. The canvas chart meets the tail at roughly 9% of its width and 96% of its height.
- `public/art/skybound-title.webp` is the 552 × 130 crimson Skybound wordmark.

The multiplier, countdown and graph are driven by the shared room. The controls and player list remain live HTML in both languages.

## Mountain scenery

The built-in image generation tool created the landscape in `public/art/skybound.webp` from the following prompt.

> Wide panoramic 2.35:1 background for an original arcade flying game. A spectacular twilight alpine valley, layered jagged peaks in luminous lapis, violet and periwinkle, tiny scattered warm golden lights in a distant mountain town at bottom center under misty blue pine forests, inky silhouetted pines at the far lower edges. Upper two thirds open dark indigo to rich ultramarine sky fading to a thin soft peach glow along the horizon with a few tiny distant stars, elegant sweeping wisps of lavender cloud at the edges, and a small warm ivory crescent moon high at the left quarter. Low horizon, mountains concentrated in bottom third, huge clean serene deep blue open space across center. Exquisite stylized game illustration, cinematic, graphic precise shapes with soft atmospheric lighting and fine hand painted detail, modern screenprinted travel poster aesthetic. Edge to edge landscape, no borders, no characters, no flying objects, no aircraft or trails, no text, no UI, no watermarks.

The original aircraft in `public/art/skybound-plane.svg` includes its own propeller animation. The game positions it over the landscape and draws a separate trail. The lobby uses `public/art/covers/skybound.webp` and `public/art/thumbs/skybound.webp`, composed from these assets with the site's Barlow Condensed typeface.
