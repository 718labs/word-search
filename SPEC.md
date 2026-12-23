# Word Search — SPEC

718labs client-only game. Zero-build vanilla HTML/CSS/ES modules, no server components.
Live target: https://718labs.github.io/word-search/ (repo 718labs/word-search, Pages main/root).

## Standard
- Mobile-first responsive, modern clean gamey UI modeled on Five Dice / Five Letters / Solitaire.
- Unified Pointer Events: mouse, trackpad, touch, pen share one input path. Drag-select and
  tap-first/tap-last both work. Hover styles gated behind `@media (hover:hover) and (pointer:fine)`.
- PWA from day one: manifest (standalone, 192/512/maskable), sw.js offline precache,
  install button via beforeinstallprompt, iOS Share → Add to Home Screen hint,
  permanent "Install on your phone" section in rules dialog.
- Asset versioning: CSS/JS URLs carry `?v=YYYYMMDD-<tag>` (current `20261223-ws00001`);
  bump the version in index.html, app.js (pwa.js import), and sw.js CACHE/precache together
  on any CSS/JS change.
- Favicons: favicon.ico, favicon-32.png, apple-touch-icon.png (binary, web-upload route).
- `.nojekyll` present.

## Game
- 8 family-safe themed categories (~26 words each): Animals, Food, Nature, Sports, Places,
  Space, Music, School.
- Sizes: Easy 8×8/6 words, Medium 11×11/10, Hard 14×14/14.
- Words placed in all 8 directions (including reversed and diagonals), overlaps allowed on
  matching letters; filler letters random. Seeded RNG (mulberry32) — same seed, same puzzle.
- Selection: drag line snaps to nearest of 8 directions; match forward or reverse;
  found words highlighted per-word color, struck through in word list.
- Timer, hint (flashes first letter, counted), share result.
- Daily: date-seeded puzzle, category/size rotate by date, same for everyone; streak tracked.
- Stats (started/finished/best time/daily streak/hints), save/resume in localStorage
  (stale daily saves discarded), Web Audio sounds with mute, dark/light/felt themes.
- Engine `src/engine.js` pure/DOM-free: generatePuzzle, lineCells, matchSelection, dailyPuzzle.

## Tests
`npm test` — placement validity all sizes/seeds, direction coverage, determinism,
selection matching, daily determinism/rotation, serialize round-trip, PWA wiring, pointer input.
`npm run check` — syntax check all JS.
