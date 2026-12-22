# best-kart-racer-game-20261222-01

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/OxSugX/best-kart-racer-game-20261222-01/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/OxSugX/best-kart-racer-game-20261222-01/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

## DRIFT TAX: Every Corner You Drift Pays Boost, Every Wall You Kiss Collects — 3 Laps, 8 Rival Karts, 12 Drift Gates, 1 Button to Spend It All

**The corners pay you, the walls fine you.** A top-down kart racer with one
verb: DRIFT. Slide through a corner and the Tax Bank fills with boost.
Spend it all with one button on the straight. Kiss a wall while boosted
and the collector empties the bank — and your boost with it. Bank longer
for a bigger spend, or spend early before a wall collects? That pricing
decision, every corner, is the game.

![Drift Tax grid](screenshots/1-grid.jpg)
![Drifting a gate, bank filling](screenshots/2-drift.jpg)
![Spending the bank](screenshots/3-boost.jpg)
![Podium](screenshots/4-podium.jpg)

## The race

- **3 laps** of the Taxman's Loop: two hairpins, a chicane, a long sweeper.
- **8 rival karts** (9 on the grid) that drift, bank, spend, and pay fines
  under the same rules. Rubber-banding is capped at ±6% — clean wins.
- **12 drift gates** per lap: pass one sideways for a flat bank bonus.
  They respawn every lap.
- **1 button** spends the whole bank. Boost duration scales with what you
  saved; steering tightens while boosted, so walls stay a real risk.
- 6 checkpoints per lap: shortcuts earn no lap credit. Grass is slow and
  pays no bank. Straight-line drifting pays nothing — no farming.
- Podium with time, best lap, top bank, gates, fines paid, and a grade
  (S/A/B/C) that rewards clean banks, not just raw position.

## How to play

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate (hold through GO for a launch bank) |
| S / ↓ | Brake / reverse |
| A D / ← → | Steer |
| Hold SHIFT (or SPACE) in a corner | Drift — bank boost, chase the gold gates |
| Tap SPACE, or E | Spend the whole bank |
| T | Respawn at last checkpoint |
| P / Esc | Pause |
| R | Restart instantly — one more race |
| M | Mute |

Touch: steer pads bottom-left, DRIFT and GAS bottom-right, BOOST above them.
Sound is pure WebAudio synth — engine, screech, bank chimes, boost whoosh,
wall thud, podium jingle. No samples, no external assets, no network.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Screenshot states are deterministic: `?shot=grid`, `?shot=drift`,
`?shot=boost`, `?shot=podium` (see `shots.json`).

Build the submission dossier (copies `game/` + `screenshots/`, writes
`dossier.json`; two runs are byte-identical):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — static page, canvas only.
- `game/src/config.js` — the real counts (3 laps, 8 rivals, 12 gates),
  track, gates, checkpoints.
- `game/src/state.js` — pure race state: bank, fines, checkpoints, laps,
  finish, grade. Node-testable, no DOM.
- `game/src/physics.js` — drift model, grass, barriers, kart collisions.
- `game/src/ai.js` — rival drivers with capped rubber-banding.
- `game/src/render-track.js`, `render-karts.js`, `hud.js`, `draw.js` —
  circuit, karts, smoke/flames, HUD, minimap, podium.
- `game/src/input.js`, `audio.js`, `shots.js`, `main.js` — keyboard/touch,
  synth audio, screenshot states, game loop.
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts` — submission + local
  server from the make.fun kit starter.
- `BUILD-PLAN.md` — the design plan this was built from.

## License

MIT — see [LICENSE](LICENSE).
