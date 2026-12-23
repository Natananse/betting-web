# Hen Road artwork

The built-in image generation tool created the cover with the following prompt.

> Use case: stylized-concept. Asset type: square arcade game cover for an original game.
> Create a polished edge-to-edge square illustration. A bold playful ORIGINAL cartoon white hen with a huge bright red comb, orange open beak, big gleaming eyes and a flying turquoise neckerchief leaps to the right, toward the viewer, across a sunny asphalt road. Close-up, with a cheeky, delighted and determined expression. Farther behind her, a small yellow taxi, green foliage, speed lines and a brilliant blue sky. Exuberant hand-drawn animated film key art with chunky navy outlines and pristine dimensional cel shading, dramatic perspective and sunny rim lighting. Make the hen large and iconic, centered in the upper two thirds. Across the bottom third, add the single title “HEN ROAD” in huge, extremely legible, tightly spaced, bold forward slanted block display type, HEN in white and ROAD in golden yellow with deep navy outline, orange extrusion and shadow. Center title on one line with a small safe margin so it reads clearly as a tiny thumbnail. No other writing, badges, watermarks, UI, logos or borders.

The gallery uses `public/art/covers/hen-road.webp` (640 × 640) and the lobby uses `public/art/thumbs/hen-road.webp` (320 × 320). Run `python3 scripts/package-cover-art.py` to rebuild the downloadable collection.

The game animates its own vector artwork in `src/hen-road/`. The road, vehicles and hen move independently.
