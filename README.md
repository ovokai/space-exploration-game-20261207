# Starfall Survey — Chart the Kestrel Sector

[![Make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ovokai/space-exploration-game-20261207/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ovokai/space-exploration-game-20261207/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Starfall Survey** is a complete original space exploration game that plays offline in a desktop browser from static files. You fly the survey ship *SS Kestrel* through the unmapped Kestrel Sector: thrust and drift between six beacon worlds and the distant Far Beacon, scan each world to chart it, salvage anomalies for fuel and data, and dodge tumbling asteroids — all before your fuel or the mission clock runs out.

## How to play

- **Thrust:** W / A / S / D or arrow keys — every burn costs fuel, so plan your route.
- **Brake:** Space — bleeds off drift (costs a little fuel).
- **Scan:** hold **E** near a world or anomaly for ~2 seconds to chart it.
- **Waypoint:** click anywhere in space to set a course; click a planet to fly to it.
- **Refuel:** dock at Home Station (slow top-up) or salvage Supply Cache anomalies.
- **Restart:** R · **Mute:** M

## The goal

Chart all 7 beacons (6 worlds + the Far Beacon) to complete the survey. Each world pays data — the further the ring, the richer the find. Anomalies change the plan: a fuel cache can rescue a long burn, a ghost signal can fund the next leg. Run out of fuel, lose your hull to the rocks, or let the 5-minute mission clock expire, and the survey ends.

## What's inside

- `game/index.html` — the game page (canvas, no network, no libraries)
- `game/js/rng.js` — seeded random numbers for a fixed, fair sector
- `game/js/world.js` — sector generation: planets, beacons, anomalies, asteroids
- `game/js/ship.js` — thrust/drift physics, fuel burn, hull impacts
- `game/js/scan.js` — scanning, discoveries and the survey log
- `game/js/audio.js` — synthesized WebAudio bleeps (no audio files)
- `game/js/render.js` — all drawing: ship, planets, HUD, log, minimap
- `game/js/main.js` — state, input, camera and the main loop
- `screenshots/` — real renders of the game in a browser
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server) and play.
