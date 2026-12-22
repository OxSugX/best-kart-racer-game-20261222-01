// Pure race state: laps, checkpoints, drift bank, wall fines, finish.
// No DOM, no canvas — node-testable. Physics moves karts; this file decides
// what the movement means.
import {
  LAPS, RIVALS, PLAYER, CENTERLINE, TANGENT, TRACK_N, START_IDX,
  CHECKPOINTS, GATES, BANK_MAX, GATE_BONUS, mulberry32, clamp,
} from './config.js';

export function gridSlot(slot) {
  // Staggered grid behind the start line, 3 columns. Slot 8 (player) starts
  // last so there is always someone to chase in the first ten seconds.
  const row = Math.floor(slot / 3);
  const col = slot % 3;
  const idx = (START_IDX - 4 - row * 5 + TRACK_N) % TRACK_N;
  const p = CENTERLINE[idx];
  const a = TANGENT[idx];
  const lateral = (col - 1) * 44;
  return {
    x: p.x + Math.cos(a + Math.PI / 2) * lateral,
    y: p.y + Math.sin(a + Math.PI / 2) * lateral,
    angle: a, idx,
  };
}

export function createKart(def, slot, isPlayer) {
  const g = gridSlot(slot);
  return {
    name: def.name, color: def.color, isPlayer, slot,
    skill: def.skill ?? 1, aggression: def.aggression ?? 0.5,
    x: g.x, y: g.y, angle: g.angle, velAngle: g.angle,
    speed: 0, trackIdx: g.idx, distToLine: Math.abs((slot % 3) - 1) * 44,
    lap: 1, nextCheckpoint: 1, // checkpoint 0 is the start line itself
    progress: -4 - Math.floor(slot / 3) * 5, // samples behind the line
    bank: 0, topBank: 0, boostTime: 0, boosting: false,
    drifting: false, driftAngle: 0, spinTime: 0,
    gatesThisLap: new Set(), gatesHit: 0, finesPaid: 0, fineCount: 0,
    lapStart: 0, lastLap: null, bestLap: null,
    finished: false, finishTime: null, wrongWay: false,
    wallCooldown: 0, offTrack: false, aiOffset: 0, aiPhase: 0,
  };
}

export function createRace(seed = 7) {
  const rng = mulberry32(seed);
  const karts = RIVALS.map((def, i) => {
    const k = createKart(def, i, false);
    k.aiOffset = (rng() - 0.5) * 56;
    k.aiPhase = rng() * Math.PI * 2;
    return k;
  });
  karts.push(createKart(PLAYER, 8, true));
  return {
    phase: 'countdown', // countdown -> racing -> finished
    countdown: 3.2, time: 0, seed, karts,
    player: karts[karts.length - 1],
    events: [], // {type, kart, amount} drained by audio/HUD each frame
    bannerUntil: 10,
  };
}

// --- The drift tax itself -------------------------------------------------

// Bank gain while drifting. Straight-line drift pays nothing (anti-farm):
// the kart must actually be sliding sideways, on asphalt, at speed.
export function driftBankGain(kart, dt) {
  if (!kart.drifting || kart.offTrack) return 0;
  const slip = Math.abs(kart.driftAngle);
  if (slip < 0.16) return 0;                    // straight: no pay
  if (kart.speed < 190) return 0;               // crawling: no pay
  const rate = 26 * Math.min(1.6, slip / 0.55) * Math.min(1.25, kart.speed / 420);
  const gain = Math.min(BANK_MAX - kart.bank, rate * dt);
  kart.bank += gain;
  kart.topBank = Math.max(kart.topBank, kart.bank);
  return gain;
}

// One button spends it all: boost duration scales with the banked amount.
export function spendBoost(kart) {
  if (kart.bank < 8 || kart.boosting || kart.finished) return false;
  kart.boostTime = 0.45 + (kart.bank / BANK_MAX) * 2.1;
  kart.boosting = true;
  kart.bank = 0;
  return true;
}

// Kiss a wall while boosted and the collector empties the bank (and the
// boost). Unboosted wall contact is just a bounce — never double-punished.
export function wallKiss(kart) {
  if (kart.wallCooldown > 0) return 0;
  kart.wallCooldown = 0.6;
  if (!kart.boosting && kart.bank <= 0) return 0;
  if (!kart.boosting) return 0; // bank is safe until you spend it
  const fine = kart.boostTime * 40 + 25; // value destroyed, for the podium
  kart.boosting = false;
  kart.boostTime = 0;
  kart.bank = 0;
  kart.spinTime = 0.55;
  kart.finesPaid += fine;
  kart.fineCount += 1;
  return fine;
}

// Passing a drift gate sideways pays a flat bonus, once per gate per lap.
export function passGate(kart, gateIndex) {
  if (kart.gatesThisLap.has(gateIndex)) return 0;
  kart.gatesThisLap.add(gateIndex);
  kart.gatesHit += 1;
  const gain = Math.min(BANK_MAX - kart.bank, GATE_BONUS);
  kart.bank += gain;
  kart.topBank = Math.max(kart.topBank, kart.bank);
  return gain;
}

// --- Position, checkpoints, laps -------------------------------------------

// Nearest centreline sample near the kart's last known index.
export function locate(kart, full = false) {
  let best = kart.trackIdx, bestD = Infinity;
  const range = full ? TRACK_N : 42;
  for (let o = full ? 0 : -range; o <= (full ? TRACK_N - 1 : range); o++) {
    const i = ((kart.trackIdx + o) % TRACK_N + TRACK_N) % TRACK_N;
    const p = CENTERLINE[i];
    const d = (p.x - kart.x) ** 2 + (p.y - kart.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  kart.distToLine = Math.sqrt(bestD);
  return best;
}

// Advance progress/checkpoints/lap from the kart's new centreline index.
// Returns 'lap' | 'finish' | 'checkpoint' | null.
export function updateProgress(race, kart) {
  const prev = kart.trackIdx;
  const idx = locate(kart);
  let delta = idx - prev;
  if (delta > TRACK_N / 2) delta -= TRACK_N;
  if (delta < -TRACK_N / 2) delta += TRACK_N;
  kart.trackIdx = idx;
  if (kart.finished) return null;
  kart.progress += clamp(delta, -8, 8);
  kart.wrongWay = delta < -1 && kart.speed > 60;

  // Checkpoint windows: must visit each in order (anti-shortcut).
  const cpIdx = CHECKPOINTS[kart.nextCheckpoint % CHECKPOINTS.length];
  let cpDelta = idx - cpIdx;
  if (cpDelta > TRACK_N / 2) cpDelta -= TRACK_N;
  if (cpDelta < -TRACK_N / 2) cpDelta += TRACK_N;
  if (Math.abs(cpDelta) <= 5 && delta >= 0) {
    const wasStart = kart.nextCheckpoint % CHECKPOINTS.length === 0;
    kart.nextCheckpoint += 1;
    if (wasStart) {
      // Crossed start/finish with every checkpoint visited: lap counts.
      const lapTime = race.time - kart.lapStart;
      kart.lastLap = lapTime;
      kart.bestLap = kart.bestLap === null ? lapTime : Math.min(kart.bestLap, lapTime);
      kart.lapStart = race.time;
      kart.gatesThisLap.clear(); // gates respawn each lap
      if (kart.lap >= LAPS) {
        kart.finished = true;
        kart.finishTime = race.time;
        return 'finish';
      }
      kart.lap += 1;
      return 'lap';
    }
    return 'checkpoint';
  }
  return null;
}

// Drift-gate proximity check (only pays while actually drifting).
export function checkGates(race, kart) {
  if (!kart.drifting || kart.offTrack) return;
  for (let i = 0; i < GATES.length; i++) {
    if (kart.gatesThisLap.has(i)) continue;
    const g = GATES[i];
    const d2 = (g.x - kart.x) ** 2 + (g.y - kart.y) ** 2;
    if (d2 < 92 * 92) {
      const gain = passGate(kart, i);
      if (gain > 0) race.events.push({ type: 'gate', kart, amount: gain });
    }
  }
}

export function standings(race) {
  return [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
export function playerPosition(race) {
  return standings(race).indexOf(race.player) + 1;
}

// Grade rewards clean banks, not just raw position.
export function gradeFor(race) {
  const p = race.player;
  const pos = playerPosition(race);
  let score = (10 - pos) * 10 + p.gatesHit * 1.5 + p.topBank * 0.25 - p.fineCount * 9;
  if (pos === 1 && p.fineCount === 0) score += 15;
  if (score >= 105) return 'S';
  if (score >= 82) return 'A';
  if (score >= 58) return 'B';
  return 'C';
}

export function respawn(race, kart) {
  // Lap 1 before checkpoint 1: the "last checkpoint" is the start line,
  // which sits AHEAD of the grid — respawning there would teleport the
  // kart forward at speed. Send it back to its own grid slot, stopped.
  if (kart.lap === 1 && kart.nextCheckpoint <= 1) {
    const slot = kart.slot ?? (kart.isPlayer ? 8 : 0);
    const g = gridSlot(slot);
    kart.x = g.x; kart.y = g.y;
    kart.angle = g.angle; kart.velAngle = g.angle;
    kart.speed = 0; kart.trackIdx = g.idx; kart.spinTime = 0;
    kart.progress = -4 - Math.floor(slot / 3) * 5;
    kart.distToLine = Math.abs((slot % 3) - 1) * 44;
    kart.offTrack = false; kart.drifting = false;
    if (kart.isPlayer) race.events.push({ type: 'respawn', kart });
    return;
  }
  const cp = CHECKPOINTS[(kart.nextCheckpoint - 1 + CHECKPOINTS.length) % CHECKPOINTS.length];
  const p = CENTERLINE[cp];
  kart.x = p.x; kart.y = p.y;
  kart.angle = TANGENT[cp]; kart.velAngle = kart.angle;
  kart.speed = 120; kart.trackIdx = cp; kart.spinTime = 0;
  kart.progress = (kart.lap - 1) * TRACK_N + ((cp - START_IDX + TRACK_N) % TRACK_N);
  if (kart.isPlayer) race.events.push({ type: 'respawn', kart });
}
