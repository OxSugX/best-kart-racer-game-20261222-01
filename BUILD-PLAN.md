# Build plan — DRIFT TAX

Title: DRIFT TAX: Every Corner You Drift Pays Boost, Every Wall You Kiss
Collects — 3 Laps, 8 Rival Karts, 12 Drift Gates, 1 Button to Spend It All

One verb: DRIFT. Drifting a corner banks boost ("pays the tax"); spending
it is one button; kissing a wall while boosted collects — the bank empties.
Shareable line: "The corners pay you, the walls fine you."

## Counts (verified in game/src/config.js)

- 3 laps, 8 rival karts (9 total incl. player), 12 drift gates respawning
  each lap, 1 boost button.
- 1 track ("Taxman's Loop": 2 hairpins, 1 chicane, 1 long sweeper),
  6 checkpoints per lap (no shortcut credit).
- 4 screenshot states: ?shot=grid, ?shot=drift, ?shot=boost, ?shot=podium.

## Core loop (fun in 30 seconds)

1. Load -> 3-2-1 countdown (hold accelerate for a launch bank on GO).
2. First corner in ~4 s, first drift gate on its entry: hold Shift while
   steering to drift; smoke, screech, bank meter fills; a clean gate pass
   adds a flat bonus.
3. Tap Space (or E) to spend: boost flame + FOV kick proportional to bank.
   Wall kiss while boosted empties the bank and spins the kart briefly.
4. Position ticker vs 8 rivals, lap timer, best lap; finish = podium with
   time, best lap, top bank, fines paid, grade.
5. R restarts instantly.

## Mechanics

- Top-down canvas 1280x720, camera follows with velocity look-ahead,
  minimap with 9 dots; grass slows hard and pays no bank.
- Drift: steering widens, lateral grip drops, speed bleeds; bank rate
  scales with slip angle and speed; straight-line drift gains nothing.
- Boost: duration = bank, steering tightens so walls are a real risk.
- Rivals: waypoint following, per-kart skill/aggression, rubber-band
  capped +/-6%; rivals drift, bank, spend and pay fines visibly.
- Soft kart-kart push, wall bounce; no elimination, no weapons.
- WebAudio synth only; M mutes. No external assets, no network.
- Input: arrows/WASD, Shift/Space drift/spend contextually, E spends,
  P/Esc pause, R restart, T respawn, M mute; touch pads + buttons.
- Deterministic: seeded RNG, fixed ?shot= states, dossier byte-identical.

## Fairness

- Objective banner first 10 s; position/lap always visible; wrong-way
  indicator; respawn (T) to last checkpoint; never a soft-lock.
- One difficulty, tuned so a first podium is reachable in 2-3 races;
  grade rewards clean banks over raw position alone.

## Tests

- Node playthrough: bank fills on drift, straight/grass drift pays
  nothing, wall kiss empties bank, checkpoints reject shortcut, 3 laps
  finish with standings.
- Dossier: MAKEFUN_OUTPUT_DIR=out node main.ts twice, byte-identical.
- Screenshots: 4 real 1280x720 JPGs from ?shot= states, each <=256 KiB.
