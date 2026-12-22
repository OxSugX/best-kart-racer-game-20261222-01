// Kart movement: arcade drift model. Heading and velocity direction are
// separate; drifting drops lateral grip so the kart slides, and the slip
// angle between them is what the bank pays for.
import { TRACK_HALF_WIDTH, WALL_DIST, CENTERLINE, clamp, angleLerp, angleDiff } from './config.js';
import { driftBankGain, wallKiss, spendBoost, updateProgress, checkGates, locate } from './state.js';

export const BASE_MAX_SPEED = 505;
const ACCEL = 340;
const BRAKE = 520;
const DRAG = 0.55;

export function stepKart(race, kart, input, dt) {
  if (kart.wallCooldown > 0) kart.wallCooldown -= dt;
  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += dt * 9;
    kart.speed = Math.max(0, kart.speed - 420 * dt);
  }

  const wantDrift = input.drift && Math.abs(input.steer) > 0.15 && kart.speed > 150;
  kart.drifting = wantDrift && kart.spinTime <= 0;

  // Steering: wider while drifting, tighter (riskier) while boosted.
  const steerRate = kart.drifting ? 2.55 : kart.boosting ? 1.55 : 2.05;
  // Floor keeps low-speed / nose-to-wall steering alive; sign flips in
  // reverse so steering while backing up actually turns the kart.
  const speedFactor = clamp(Math.abs(kart.speed) / 260, 0.25, 1) * (kart.speed < 0 ? -1 : 1);
  if (kart.spinTime <= 0) kart.angle += input.steer * steerRate * speedFactor * dt;

  // Velocity direction chases heading; grip is low while drifting = slide.
  const grip = kart.drifting ? 1.7 : 7.5;
  kart.velAngle = angleLerp(kart.velAngle, kart.angle, clamp(grip * dt, 0, 1));
  kart.driftAngle = angleDiff(kart.angle, kart.velAngle);

  // Spend: one button, only when not already boosting.
  if (input.spend && spendBoost(kart)) {
    race.events.push({ type: 'boost', kart });
  }
  if (kart.boosting) {
    kart.boostTime -= dt;
    if (kart.boostTime <= 0) { kart.boosting = false; kart.boostTime = 0; }
  }

  // Speed: engine, brake/reverse, grass drag, boost shove.
  const rubber = kart.rubber ?? 1;
  let maxSpeed = BASE_MAX_SPEED * kart.skill * rubber;
  if (kart.boosting) maxSpeed += 235;
  if (kart.offTrack) maxSpeed = Math.min(maxSpeed, 215);
  if (input.accel) kart.speed += ACCEL * (kart.boosting ? 1.9 : 1) * dt;
  if (input.brake) kart.speed -= (kart.speed > 10 ? BRAKE : 190) * dt;
  if (!input.accel && !input.brake) kart.speed -= kart.speed * DRAG * dt;
  if (kart.drifting) kart.speed -= kart.speed * 0.16 * dt; // drift bleeds 8%-ish
  if (kart.offTrack) kart.speed -= kart.speed * 1.15 * dt;  // grass is slow
  kart.speed = clamp(kart.speed, -130, maxSpeed);

  kart.x += Math.cos(kart.velAngle) * kart.speed * dt;
  kart.y += Math.sin(kart.velAngle) * kart.speed * dt;

  // Where are we relative to the asphalt?
  locate(kart);
  kart.offTrack = kart.distToLine > TRACK_HALF_WIDTH;

  // Barriers: push back inside, bleed speed, and collect the tax if boosted.
  if (kart.distToLine > WALL_DIST) {
    const c = CENTERLINE[kart.trackIdx];
    const dx = kart.x - c.x, dy = kart.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    kart.x = c.x + (dx / d) * WALL_DIST;
    kart.y = c.y + (dy / d) * WALL_DIST;
    // Bleed + fine only on impact; sustained contact (nose-to-wall,
    // scraping) must not cut speed every frame or the kart soft-locks.
    const impact = kart.wallCooldown <= 0;
    const fine = wallKiss(kart);
    if (impact) {
      kart.speed *= 0.42;
      race.events.push({ type: fine > 0 ? 'fine' : 'wall', kart, amount: fine });
    }
    kart.velAngle = angleLerp(kart.velAngle, kart.angle, 0.65);
  }

  const gain = driftBankGain(kart, dt);
  if (gain > 0 && kart.isPlayer) race.events.push({ type: 'bank', kart, amount: gain });
  checkGates(race, kart);
  const ev = updateProgress(race, kart);
  if (ev === 'lap' || ev === 'finish') race.events.push({ type: ev, kart });
}

// Soft kart-kart push: nobody gets eliminated, nobody ghosts through.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 34;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
        const slower = Math.min(a.speed, b.speed);
        a.speed = slower + (a.speed - slower) * 0.55;
        b.speed = slower + (b.speed - slower) * 0.55;
      }
    }
  }
}
