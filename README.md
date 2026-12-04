# bot-space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/AkmalJ/bot-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/AkmalJ/bot-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**UMBRA VERGE** — a space exploration game ruled by one sentence: *light feeds the ship, dark reveals the ruins.* A dead, folded star — the Eclipser — hangs over the sector, and its shadow sweeps the chart once every six sols. In the light, your sails harvest the starlight that is also your fuel. In the dark, nothing harvests — but the ancient ruins glow, and they can only be found there. Every route is that dilemma, drawn on the map.

64 stars · 192 worlds · 8 planet classes · 60 codex finds · 12 anomalies · 8 ship upgrades · 3 ancient beacons · 1 eclipse · 3 modes of play (3D flight, star chart, surface rover).

## The one rule, as systems

- **The eclipse** (`game/src/eclipseShadow.js`). The umbra is a wedge with real geometry: a bearing, a half-width, a penumbra fringe that pays a trickle (×0.35) and a true dark that pays nothing (×0). Light state is computed per position per second and drives the economy, the HUD, the chart and the surface lighting from the same function.
- **The sector** (`game/src/sectorGeneration.js`). 64 stars in 9 sectors, 192 planets generated from one seed — identical on every run — each with a class, an orbit, painted skin, named sites, and yields. The three beacons always stand on relic worlds in the deep sectors 6–8: the map rewards going further by construction.
- **Flight with drift** (`game/src/flightPhysics.js`). Thrust accelerates along the nose, drag is deliberately weak, the brake costs time and the drift is free — flying is planning. The chase camera trails with lag; the ship (arrow hull, survey ring, folding sail-wings, triple engine bells) is built from named primitives in `game/src/shipModel.js`.
- **A scan that answers** (`game/src/scanPulse.js`). The pulse is a timed ring with a real radius test; every world it touches flashes into the log with its class, yield and story, and pays its data.
- **The chart** (`game/src/chartMap.js`). All 64 stars, the sweeping wedge, your track, anomaly glyphs and beacon bearings — the screen where routes are decided, because fuel is distance and a dark route only spends.
- **Surfaces** (`game/src/surfaceScene.js`). Land (slowly — the game refuses a hot landing), drive the rover under its own headlight, and search sites: salvage and data in the light, codex finds in the dark. Storm giants refuse landing; every other class names its hazard before you commit.
- **The codex** (`game/src/codexEntries.js`). Sixty finds, each earned by an act and each changing a rule — a yield doubles, a hazard is named in advance, a wormhole opens. Finds are levers, not stickers.
- **The voyage's end**. Three beacon plinths, searched in the dark on three relic worlds, light the three beacons — and Beacon III is a door. The ship's log records everything; a find that is not in the log did not happen.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — **W** thrust · **S** brake · **A/D** turn · **E** scan · **F** land / lift off · **TAB** chart · **SPACE** sails open (flight) / search (surface) · **B** trade at Verge Station · **1–8** buy upgrades at the station. The game is plain static files under `game/` (three.js vendored) and plays fully offline. `node main.ts` packages the entry: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `buildDossier`, deterministically.

## How it is built

One file, one job, named for it: `config.js` holds every headline number; `sectorGeneration.js`, `eclipseShadow.js`, `resources.js`, `upgrades.js`, `anomalies.js` and `codexEntries.js` are the rules; `flightScene.js`, `surfaceScene.js`, `planetTextures.js`, `shipModel.js` and `scanPulse.js` are the 3D world; `chartMap.js`, `hud.js` and `headlineBanners.js` are the interface that teaches the game in its own frames; `shots.js` stages the four judged screenshots by setting the real state (Sol 49, codex 54–57/60, two beacons lit) and letting the real renderer draw it.
