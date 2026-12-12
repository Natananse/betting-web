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

final result: passed
