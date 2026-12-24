# Burning Classics artwork

All game images and the sound effect live under `public/art/burning-classics/`. The opening uses the user-supplied title and glow, cropped at (737, 395) to 510 × 510 pixels and saved as `intro.png`. The page retains the eat.bet controls.

The playable scene and the lobby poster use built-in Image Gen artwork. The game animates the individual symbols and renders the controls, win values and translated labels in HTML.

## Art direction

- `backdrop.webp` uses a panoramic deep wine background with fire, sparks and suspended gold tokens concentrated along the edges. The center stays dark for the cabinet.
- `portrait.webp` uses a tall composition with smaller coins, narrow flames at the sides and a dark lower edge for footer text.
- `title.webp` uses a single row of reflective gold Roman capitals, ruby insets, symmetric Art Deco wings and a transparent surround.
- `cherry.webp`, `lemon.webp`, `plum.webp`, `orange.webp`, `seven.webp`, `wild.webp` and `scatter.webp` are separate 352-pixel transparent symbols from the same sprite sheet.
- `button.webp` contains only the ruby enamel and gold bezel. The HTML text changes between Spin and Skip in English and Amharic.
- `reels.mp3` is a short mechanical effect from the Sound plugin. It follows the arcade sound switch. Skipping the sequence stops playback.

## Marquee prompt

`frame.webp` has a transparent opening so the same frame can sit over changing reels.

> One standalone premium slot machine game UI asset with a transparent background. A long LANDSCAPE 1.92:1 rectangular frame to surround a reel display. Entire frame seen straight on with flat orthographic projection, exactly horizontal, all four sides and corners fully visible, unbroken. Cinematic, polished 3D vintage casino art. Raised gilded yellow gold chrome rim with exquisite specular gold reflective highlights and a slender inner gold rim. Deep glossy red enamel inlay with a row of small warm marquee incandescent pinlights spaced regularly around the perimeter, just one row. Tiny elegantly detailed gold Art Deco symmetrical corner accents. Slim, simple substantially rectangular with very slightly rounded corners. Be restrained, no objects sticking out of the border. THE FRAME IS COMPLETELY EMPTY, the center cutout covers 94 percent width and 88 percent height of the plate, TRUE TRANSPARENT OPENING. The frame thickness is 5% of image height. Transparent space outside. No solid background. One frame only. No reels, no fruit, no words, no numbers, no icons, NO DIVIDERS, no feet, no buttons, no crown, no environment, no secondary UI. Use entire width of image. High sharpness and intense reflective color.

## Poster prompt

The supplied title was the visual reference. The poster exports to `public/art/covers/burning-classics.webp` at 640 × 640 pixels and `public/art/thumbs/burning-classics.webp` at 320 × 320. Rebuild the gallery ZIP with `python3 scripts/package-cover-art.py` after replacing a cover.

> Create a gorgeous sharp square 1:1 game cover image based on this supplied title design. Keep the overall composition exactly: One big gleaming faceted gemstone ruby red 7 surrounded by a bright polished golden rim. A single rich purple plum with green leaf next to the 7 on its lower left, and a pair of glossy radiant red cherries with green leaf by its lower right. Centered beneath the fruit, crisp highly legible beveled glossy yellow gold Times Roman style capital serif lettering reading exactly “BURNING” above “CLASSICS”, both lines equally wide. Make the fruit and the number shine like the best premium glossy illustrated casino game icons. Background should be a very dark burgundy night punctuated by soft gold flying embers and vivid red and orange flames curling around the left and right edges of the cover. Drop shadow and ruby-red glow behind the objects. Art fills the canvas edge to edge, with 7 at the top and big centered lettering at bottom, 7% safe margin for text on all sides. No other words, no additional numbers, no duplicate smaller fruits. No third party publisher, no watermark, no rounded rectangle. Visually immediate as a small thumbnail.

## Reel symbols

> Use case: stylized-concept. Transparent sprite atlas for an original high-end classic fruit slot game. 2048x1024 wide canvas EXACTLY 4 columns and 2 rows of seven separate isolated arcade icons in a clean aligned grid. Genuinely transparent alpha background, no colored backdrop, no tiles, absolutely no borders, no lines. Each cell is square. Every single symbol is fully visible, standing upright, centered in its cell and fills 84% of that cell with a small clear margin on ALL sides, clear transparent space separating adjacent symbols for cropping. The last cell is empty transparent.
> Top row from left to right:
> 1. a joined pair of luscious ruby red cherries on two green stems that meet at the top with one bright green leaf.
> 2. a single vibrant sunny yellow whole lemon tilted diagonally with a pointed tip and one green leaf.
> 3. a single plump violet purple plum with a soft vertical crease and a single lime green leaf on top.
> 4. one juicy round orange fruit with a small green leaf.
> Bottom row from left to right:
> 1. the large numeral "7" sculpted from vivid faceted crimson red ruby with a thick beveled gold rim in classic slot-machine style.
> 2. a spectacular shiny royal gold crown with red jewels above and directly attached to a short crimson ribbon emblazoned with the word "WILD" in bold huge raised golden serif capitals with deep dark edges, clear and readable.
> 3. a single brilliant domed round solid gold ringing slot-machine bell with a large round golden clapper and an embossed golden star on its face. No letters here.
> 4. empty transparent cell.
> Unified polished casino illustration, richly saturated glossy enamel finish, bold curved outlines and fabulous crisp highlights across all forms, gleaming white reflections top left, dimensional jewel-toned shadows on the objects on bottom right, clean rich contours, punchy luminous colors. Designed to pop at tiny sizes on black reels. All illustrations match one another. Each has a distinct rotund silhouette. NO cast shadows outside, NO glow, NO extra text or numerals, no flourishes, no sparkles outside silhouettes, no scattered elements, no frame, no gradients behind.

## Spin button

> Use case: stylized-concept, game UI sprite.
> A SINGLE empty luxurious slot-machine button on a fully transparent background. Horizontal, width exactly 2.3 times the height, a pleasingly wide capsule or pill with completely rounded semicircular ends and short straight horizontal top and bottom edges. Orthographic front-on, perfectly level. The entire face is a gorgeous smooth deep ruby-red candy enamel surface with a soft curved bright scarlet satin reflection across the upper edge, dramatic dark-crimson bevel shading along the bottom, leaving the middle and lower center plain red with ample space for later lettering. The face is encircled by a substantial thick polished warm golden yellow metallic chrome bezel with glinting bright highlights, varied warm amber reflections, gold rim edges finely beveled like jewelry. Crisp dimensional rendering in a premium classic casino arcade game style. Symmetric, raised glossy and tactile, clean and simple. The entire button silhouette visible in frame, tightly composed, on a truly transparent alpha image. No outside shadow, no drop shadow, no background, no base plate, no screws, no gemstones, no lightbulbs, no streaks across middle, no decoration, no letters, no words, no text, no numerals, no markings, no symbols or icons at all. A BLANK solid red button with a glittering gold rim only.
