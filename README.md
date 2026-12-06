# One More Pack: the landing page

A motion landing page for [One More Pack](https://www.roblox.com/games/75599593337434), my card shop game on
Roblox. You rip a pack with the game's real odds, then the page follows your card through the game, and the
background goes with it: the shop at night, the Wild, the Crystal Abyss, then home to the shop.

Live: https://benringia.github.io/one-more-pack-landing/ · How it's built:
https://benringia.github.io/one-more-pack-landing/how-it-moves.html · More of my work:
https://benringia.github.io/projects/

## Run it
Any static server from this folder, for example `python -m http.server 8080`, then open http://localhost:8080/.
The page uses ES modules, so it doesn't run from `file://` (opened that way, it says so at the top).

GitHub Pages publishes the `main` branch as it is: no build step, and `.nojekyll` turns Jekyll off.

## Tests
`node --test` from this folder (Node 22, no packages): the pack odds against the game's numbers, the asset size
budgets, the pure-logic modules, static checks of both pages (what they say and load before any script runs), the cut
font's glyphs, the site's addresses and sitemap, and the link back to the portfolio. `tests/privacy.test.mjs` keeps
private words out of every published file; the words themselves live outside the repo, in `~/.private-terms`, and
the check is skipped where that file doesn't exist.

## Rebuilding the assets
- Images: `python tools/make-images.py <game repo>/assets/ui` (Pillow 11.3+ for AVIF); `--worlds` makes only the
  background's pictures, and `python tools/world-contrast.py` (Pillow and numpy) checks the copy stays readable on
  each of them.
- Trailer: `bash tools/make-video.sh <trailer.mp4> [ffmpeg] [poster second]`.
- Share picture (`img/og.jpg`) and the portfolio's card picture (in the portfolio repo): screenshots of the hero
  at 1200 x 630 and 1280 x 720 without the header's links, the drag hint and the scrollbar; JPEG quality 82, WebP 80.

## Credits
- Art: One More Pack's own card paintings, shop scenes and shop dogs (Pish and Chikin).
- [GSAP](https://gsap.com) 3.15.1 under the GSAP Standard License (`vendor/gsap/`).
- Fonts: Fredoka and Atkinson Hyperlegible Next, SIL Open Font License (`fonts/`).
