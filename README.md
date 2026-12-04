# makefun-space-exploration-game-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/vienridehcm-art/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/vienridehcm-art/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

STARFARER: The Long Dark — a 2D canvas space-exploration game. Chart seven star systems, scan and mine planets, trade at stations, survive pirates and solar storms, and recover Aurora's Heart from the galactic core. Plain static files under `game/`, no build step, no network requests, no external assets — all art is drawn in code and all sound is synthesised with WebAudio.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vckb6aay&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

## The game

You are the captain of the survey ship *Starfarer*, alone in a procedurally generated galaxy of seven star systems. Chart every system, and recover the lost relic **Aurora's Heart** from the galactic core to win.

- **Fly** with real thrust and drift. Every burn spends fuel, and fuel is life.
- **Scan** planets (E) to learn what they hold — ore, fuel, sometimes an artifact signal worth 60 credits.
- **Mine** ore and fuel from planets and asteroids (hold F), then sell at stations.
- **Dock** at stations (D) to buy fuel, sell ore, and fit upgrades: a bigger tank, a long-range scanner, shield plating, a tuned engine.
- **Warp** through jump gates (G) — each jump costs 20 fuel, so a route is a decision.
- **Survive** asteroid fields, solar storms, and pirate raiders that chase and shoot.
- **Chart** the galaxy (M) and watch the discovery log fill with everything you found.

Lose when your hull reaches 0. Run out of fuel far from help and a rescue tug will tow you in — for a price.

## How to play

Serve `game/` with any static server (for example `node serve.ts`, then open http://localhost:8080) and play in desktop Chrome.

| Key | Action |
| --- | --- |
| W / ↑ or S / ↓ | Thrust / brake |
| A / D or ← / → | Turn |
| Space | Fire |
| E | Scan a nearby planet or anomaly |
| F (hold) | Mine a nearby planet or asteroid |
| G | Warp through a nearby jump gate (−20 fuel) |
| D | Dock at a nearby station |
| M | Star chart |
| P / Esc | Pause |
| R | Call a rescue tug when stranded (or restart after game over / win) |
| N | Mute / unmute sound |
| 1–6 / mouse | Trade menu options while docked |
| U | Undock |

## Features

- Seeded procedural galaxy: 7 systems, 2–5 planets each, stations, asteroid fields, anomalies, pirates, solar storms.
- Resources that matter: Fuel, Hull, Credits, Cargo — all on the HUD, all with real consequences.
- Discovery log recording every scan, artifact, bounty, storm and warp.
- Win condition: chart all 7 systems and recover Aurora's Heart at the core. Lose condition: hull 0, or stranded (with a rescue path, never a dead end).
- Screens: title, playing, star chart, trade, pause, game over, win.
- Deterministic screenshot hooks: `?shot=start|play|scan|chart&seed=1` set up each scene (see `shots.json`).

## Files

- `game/index.html` — the page; `game/src/` — one clear job per file: `config.js` (balance), `random.js` (seeded RNG), `audio.js` (WebAudio synth), `world.js` (galaxy generation), `input.js` (keyboard/mouse), `render.js` (all canvas drawing), `main.js` (game loop and rules), `shots.js` (boot + screenshot scenes).
- `main.ts` — hands the game in via `vendor/makefun-game.ts` (`MAKEFUN_OUTPUT_DIR=out node main.ts`).
- `screenshots/` — 4 real renders of the game's own code, 1280×720.

## License

MIT — see `LICENSE`. Original idea, art, sounds and names; nothing copied from any existing game.
