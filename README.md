# best-arcade-game-20261201

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/ruri08219/best-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/ruri08219/best-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**LUMEN DRIFT** — a single-screen arcade survival shooter. You fly a lone salvage drone inside a storm of wisps: shoot them down, bank the glowing cores they drop, and never let one touch you. A wisp that brushes past without touching pays a NEAR MISS bonus, so the brave pilot who threads the storm scores more than the cautious one. Waves escalate in readable patterns — slow Embers, zigzagging Darts, armoured Bulwarks — while a kill multiplier climbs to x8 and resets the moment you are hit. Score sits at the top, lives as hearts in the corner, the wave number at the left, and game over shows the final score, the wave reached, and exactly what took you down. Restart is instant: press R or click.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network request: `game/index.html` is plain static files (Canvas 2D, WebAudio synth, no libraries). Move with WASD or arrow keys, aim with the mouse, hold Space or click to fire. P pauses, R restarts instantly, M mutes.

## Layout

- `game/index.html` — the page; `game/src/` holds one file per job: `config.js` (tuning + palette), `random.js` (seeded RNG), `input.js` (keyboard + mouse), `world.js` (rules, waves, scoring), `render.js` (drawing + HUD), `audio.js` (synthesised sounds), `shots.js` (screenshot scenes), `main.js` (boot + the one loop)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
- `screenshots/` — real renders of the game's own code (title, mid-play, late-wave action, game over)
- `vendor/makefun-game.ts` — the kit's vendored library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=ruri08&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
