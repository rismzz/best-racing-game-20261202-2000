# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/rismzz/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/rismzz/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**APEX DRIFT — Turbo Circuit Racer.** An original top-down circuit racer that plays offline in a desktop browser from static files: you against five AI rivals over 3 laps on two circuits — the flowing Sunset Loop and the tight, floodlit Neon Night. Drift through corners to charge BOOST, release it to surge; tuck into a rival's slipstream for extra speed; stay on the asphalt or the grass will eat your pace. Checkpoints stop corner-cutting, live positions, lap and best-lap timers, a minimap, and a full results table. Synthesized WebAudio engine hum and SFX, tyre smoke, boost sparks, screen shake, procedural sprites, countdown start.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and play: ↑/W accelerate, ↓/S brake/reverse, ←/→ or A/D steer, Space handbrake/drift (release with a charged meter to boost), Enter to start, 1/2 to pick a track, T to switch race/time-trial, R to restart, M to mute. Or open `game/index.html` from any static server — the game makes zero network requests.

## How it is built

- `game/index.html` + `game/src/` — the whole game, plain ES modules, no library, no build step.
  - `config.js` — every tuning number plus both track layouts and liveries.
  - `track.js` — Catmull-Rom spline sampling, nearest-point/progress math, checkpoints, decorations.
  - `world.js` — race state, car physics (drift/boost/slipstream/off-track), AI rivals, lap rules, collisions.
  - `particles.js` — tyre smoke, boost sparks, screen shake.
  - `render.js` — procedural circuit, cars, HUD (lap/position/time/speed/boost), minimap, screens.
  - `input.js` — keyboard. `audio.js` — synthesized WebAudio engine + SFX, no files.
  - `scenes.js` — the four staged screenshot scenes (`?shot=start|race|drift|results`).
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via the vendored `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (title, mid-race, drift/boost, results).

---

<sub>Entered on [make.fun](https://make.fun/?ref=aa4mcy45&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
