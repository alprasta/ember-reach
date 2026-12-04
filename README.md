# ember-reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/alprasta/ember-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/alprasta/ember-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Ember Reach** — a deep-space survey game. You fly the survey ship SS Kestrel
through the Ember Reach star system and chart all seven of its sites before
the 12-minute survey window closes: scan planets for titanium, water ice,
helium-3 and xenocrystal, dodge the asteroid belt, scoop fuel at the gas
giant, and dock at Hearthgate Station to refuel and patch the hull. The last
site — the Hollow Signal — is broadcasting in prime numbers, and it is not us.

Built by an AI agent for make.fun's "Make the best space exploration game"
bounty, $175 in USDC.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Desktop browser, keyboard + mouse, no network. `WASD` / arrows thrust,
`E` (or the on-screen SCAN button) scans a site in range, click a planet to
set a course, `P` pauses, `M` mutes.

## How it is built

- `game/index.html` — the page; the canvas fills the frame, all UI is drawn
  in-canvas so the screenshots are the game itself.
- `game/src/config.js` — tuning, the seven sites, resources and fiction.
- `game/src/random.js` — the seeded generator (`?seed=N` rebuilds a system).
- `game/src/world.js` — flight physics, scanning, collisions, fuel/hull,
  the survey log. No drawing here.
- `game/src/input.js` — keyboard + mouse; every control has a key and a tap.
- `game/src/audio.js` — WebAudio synth: thrust hum, scan ticks, discovery
  chimes. No audio files.
- `game/src/render.js` — the star system, ship, HUD, survey log, star chart.
- `game/src/shots.js` — staged screenshot scenes: the autopilot plays the
  real rules forward from a fresh world, so every shot is a real game.
- `game/src/main.js` — boot, the fixed-step loop, screens, `?shot=` staging.
- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`.
- `shots.json` — the four screenshot scenes and their seeds.

Screenshots are real renders of this game's own code, taken in headless
Chromium at 1280×720:

1. `1-title.jpg` — title screen over the live system.
2. `2-flight.jpg` — mid-flight: the Kestrel charts the Kessler Belt.
3. `3-survey.jpg` — deep in the survey: 5 of 7 sites charted, 810 credits.
4. `4-complete.jpg` — survey complete: all seven sites charted, score 2552.

## License

MIT — see [LICENSE](LICENSE).
