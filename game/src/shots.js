// Deterministic screenshot states (?shot=grid|drift|boost|podium).
// Each poses the real race state — same karts, track and HUD — so what the
// cover shows is what the game plays like.
import { CENTERLINE, TANGENT, TRACK_N, START_IDX, GATES } from './config.js';
import { locate } from './state.js';

function place(kart, idx, lateral, speed) {
  const i = ((idx % TRACK_N) + TRACK_N) % TRACK_N;
  const p = CENTERLINE[i], a = TANGENT[i];
  kart.x = p.x + Math.cos(a + Math.PI / 2) * lateral;
  kart.y = p.y + Math.sin(a + Math.PI / 2) * lateral;
  kart.angle = a; kart.velAngle = a;
  kart.speed = speed; kart.trackIdx = i;
  locate(kart, true);
  return kart;
}

export function setupShot(race, name, particles) {
  const p = race.player;
  race.phase = 'racing';
  race.bannerUntil = 0;
  if (name === 'grid') {
    race.phase = 'countdown';
    race.countdown = 2.4;
    race.time = 0;
    // Grid as-is; camera frames the whole field from behind the player.
    return { camX: p.x - 120, camY: p.y - 60, zoom: 0.82 };
  }
  if (name === 'drift') {
    // Player sideways through a gate on a corner, bank 62%, smoke pouring,
    // two rivals close behind.
    const gate = GATES[3];
    place(p, gate.idx - 3, -18, 430);
    p.angle = TANGENT[gate.idx] + 0.62;
    p.velAngle = TANGENT[gate.idx] + 0.08;
    p.drifting = true; p.driftAngle = 0.54; p.bank = 62; p.topBank = 62;
    p.lap = 2; p.gatesHit = 5; p.progress = TRACK_N + gate.idx;
    race.time = 74.3; p.bestLap = 38.6; p.lastLap = 39.2;
    place(race.karts[0], gate.idx - 12, 30, 445).bank = 41;
    race.karts[0].progress = TRACK_N + gate.idx - 9;
    place(race.karts[1], gate.idx - 18, -34, 438).bank = 18;
    race.karts[1].progress = TRACK_N + gate.idx - 15;
    race.karts.slice(2, 8).forEach((k, i) => {
      place(k, gate.idx - 30 - i * 9, (i % 3 - 1) * 40, 420);
      k.progress = TRACK_N + gate.idx - 27 - i * 9;
      k.lap = 2;
    });
    // Pre-seed a smoke trail so the still reads as motion.
    for (let i = 0; i < 46; i++) {
      const back = i * 7;
      particles.spawn(
        p.x - Math.cos(p.velAngle) * back + (Math.sin(i * 7.3) * 16),
        p.y - Math.sin(p.velAngle) * back + (Math.cos(i * 5.1) * 16),
        0, 0, 0.9, 7 + i * 0.55, '#eceff1', 0);
    }
    return { camX: p.x + 60, camY: p.y - 30, zoom: 1.02 };
  }
  if (name === 'boost') {
    // Spending the bank down the start straight: flame out, meter draining,
    // rivals being passed.
    place(p, START_IDX + 16, -26, 720);
    p.boosting = true; p.boostTime = 1.15; p.bank = 0; p.topBank = 88;
    p.lap = 3; p.gatesHit = 26; p.fineCount = 1; p.progress = TRACK_N * 2 + 16;
    race.time = 128.7; p.bestLap = 37.9; p.lastLap = 38.4;
    place(race.karts[0], START_IDX + 22, 34, 512).bank = 55;
    race.karts[0].progress = TRACK_N * 2 + 22;
    place(race.karts[1], START_IDX + 6, 18, 498).bank = 23;
    race.karts[1].progress = TRACK_N * 2 + 6;
    race.karts.slice(2, 8).forEach((k, i) => {
      place(k, START_IDX - 6 - i * 8, (i % 3 - 1) * 42, 470);
      k.progress = TRACK_N * 2 - 6 - i * 8;
      k.lap = 3;
    });
    for (let i = 0; i < 38; i++) {
      particles.spawn(
        p.x - Math.cos(p.angle) * (24 + i * 5),
        p.y - Math.sin(p.angle) * (24 + i * 5) + Math.sin(i * 3.7) * 5,
        0, 0, 0.85, 14 - i * 0.3, i % 3 === 0 ? '#fff59d' : i % 2 ? '#ff9100' : '#ffd740', 0);
    }
    return { camX: p.x + 90, camY: p.y - 10, zoom: 1.02 };
  }
  if (name === 'podium') {
    race.phase = 'finished';
    race.time = 117.4;
    const order = [p, race.karts[0], race.karts[1], race.karts[2], race.karts[3],
      race.karts[4], race.karts[5], race.karts[6], race.karts[7]];
    order.forEach((k, i) => {
      place(k, START_IDX + 10 - i * 6, (i % 3 - 1) * 42, 0);
      k.finished = i < 5;
      k.finishTime = i < 5 ? 117.4 + i * 2.8 : null;
      k.lap = i < 5 ? 3 : 3;
      k.gatesHit = 31 - i * 3;
      k.progress = TRACK_N * 3 - i * 6;
    });
    p.bestLap = 37.9; p.lastLap = 38.1; p.topBank = 94; p.fineCount = 0; p.bank = 22;
    return { camX: p.x, camY: p.y, zoom: 0.95 };
  }
  return null;
}
