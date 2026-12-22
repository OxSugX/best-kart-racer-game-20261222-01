// Rival drivers: follow the centreline with a personal racing line, drift
// the sharp corners (banking boost like you), spend on straights, and
// occasionally kiss a wall and pay the same tax. Rubber-banding is capped
// at +/-6% so a clean race wins and a sloppy one loses.
import { CENTERLINE, TRACK_N, CURVATURE, clamp, angleDiff } from './config.js';

export function aiInput(race, kart, dt) {
  const lookAhead = 7 + Math.round(kart.speed / 55);
  const targetIdx = (kart.trackIdx + lookAhead) % TRACK_N;
  const c = CENTERLINE[targetIdx];
  // Racing line: personal offset, wandering slowly, pulled in for corners.
  const wander = Math.sin(race.time * 0.35 + kart.aiPhase) * 16;
  const cornerPull = clamp(-CURVATURE[targetIdx] * 55, -34, 34);
  const offset = clamp(kart.aiOffset + wander + cornerPull, -52, 52);
  const tx = c.x + Math.cos(Math.atan2(c.y - kart.y, c.x - kart.x) + Math.PI / 2) * offset * 0.4;
  const ty = c.y + Math.sin(Math.atan2(c.y - kart.y, c.x - kart.x) + Math.PI / 2) * offset * 0.4;

  const desired = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = angleDiff(desired, kart.angle);
  const steer = clamp(diff * 2.4, -1, 1);

  // Corner speed discipline by skill; aggression brakes later.
  const aheadCurve = Math.abs(CURVATURE[(kart.trackIdx + 10) % TRACK_N]);
  const cornerSpeed = 505 * kart.skill * clamp(1.12 - aheadCurve * (1.55 - kart.aggression * 0.5), 0.42, 1);
  const accel = kart.speed < cornerSpeed;
  const brake = kart.speed > cornerSpeed + 95;

  // Drift sharp corners to bank boost; spend it when the road straightens.
  const drift = aheadCurve > 0.34 && Math.abs(steer) > 0.35 && kart.speed > 240;
  const spend = !drift && aheadCurve < 0.12 && kart.bank > 34 && !kart.boosting;

  // Rubber-band vs the player, hard-capped.
  const gap = race.player.progress - kart.progress;
  kart.rubber = clamp(1 + gap * 0.0016, 0.94, 1.06);

  return { steer, accel, brake, drift, spend };
}
