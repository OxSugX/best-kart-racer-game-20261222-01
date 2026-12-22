// Kart sprites drawn in code: body, wheels, cockpit, spoiler, number.
// Drift smoke and boost flames are a simple particle pool.
import { roundRect, text } from './draw.js';

export class Particles {
  constructor() { this.list = []; }
  spawn(x, y, vx, vy, life, size, color, grow = 0) {
    if (this.list.length > 420) this.list.shift();
    this.list.push({ x, y, vx, vy, life, maxLife: life, size, color, grow });
  }
  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.94; p.vy *= 0.94;
      p.size += p.grow * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * 0.55);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function emitKartFx(particles, kart, dt, rng = Math.random) {
  const back = kart.angle + Math.PI;
  if (kart.drifting && kart.speed > 160) {
    for (const side of [-1, 1]) {
      const wx = kart.x + Math.cos(back) * 15 + Math.cos(kart.angle + Math.PI / 2) * side * 13;
      const wy = kart.y + Math.sin(back) * 15 + Math.sin(kart.angle + Math.PI / 2) * side * 13;
      particles.spawn(wx, wy,
        Math.cos(back) * 40 + (rng() - 0.5) * 50,
        Math.sin(back) * 40 + (rng() - 0.5) * 50,
        0.55 + rng() * 0.4, 6 + rng() * 6, '#eceff1', 22);
    }
  }
  if (kart.boosting) {
    particles.spawn(
      kart.x + Math.cos(back) * 24, kart.y + Math.sin(back) * 24,
      Math.cos(back) * (260 + rng() * 160), Math.sin(back) * (260 + rng() * 160),
      0.3, 9 + rng() * 7, rng() < 0.5 ? '#ff9100' : '#ffd740', -14);
  }
}

export function drawKart(ctx, kart, t) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 6, 24, 15, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  // Boost flame (under body, behind)
  if (kart.boosting) {
    const flick = 44 + Math.sin(t * 42 + kart.x) * 12;
    const grad = ctx.createLinearGradient(-20, 0, -20 - flick - 22, 0);
    grad.addColorStop(0, '#fff59d');
    grad.addColorStop(0.4, '#ffb300');
    grad.addColorStop(1, 'rgba(255,61,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-19, -8); ctx.lineTo(-22 - flick - 20, 0); ctx.lineTo(-19, 8);
    ctx.closePath(); ctx.fill();
  }
  // Wheels
  ctx.fillStyle = '#14181d';
  for (const [wx, wy] of [[13, -16], [13, 16], [-14, -17], [-14, 17]]) {
    roundRect(ctx, wx - 7, wy - 5, 14, 10, 3); ctx.fill();
  }
  // Body: long chassis with a tapered nose so heading reads at a glance.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(-22, -13);
  ctx.lineTo(10, -13);
  ctx.quadraticCurveTo(27, -9, 28, 0);
  ctx.quadraticCurveTo(27, 9, 10, 13);
  ctx.lineTo(-22, 13);
  ctx.quadraticCurveTo(-26, 0, -22, -13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, -22, -13, 42, 9, 7); ctx.fill();
  // Nose stripe + side pods
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(ctx, 8, -5, 17, 10, 4); ctx.fill();
  roundRect(ctx, -16, -15, 18, 6, 3); ctx.fill();
  roundRect(ctx, -16, 9, 18, 6, 3); ctx.fill();
  // Spoiler
  ctx.fillStyle = '#14181d';
  roundRect(ctx, -24, -17, 6, 34, 2); ctx.fill();
  // Cockpit + helmet
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.ellipse(-3, 0, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#ffffff' : kart.color;
  ctx.beginPath(); ctx.arc(-4, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#10202b';
  roundRect(ctx, -1, -5, 6, 10, 3); ctx.fill(); // visor
  ctx.restore();

  // Name + bank icon (world-aligned, above the kart)
  const label = kart.isPlayer ? 'YOU' : kart.name;
  text(ctx, label, kart.x, kart.y - 34, 13, kart.isPlayer ? '#a5f3fc' : 'rgba(255,255,255,0.92)', 'center', 800);
  if (kart.bank > 4 || kart.boosting) {
    const w = 40;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, kart.x - w / 2, kart.y - 28, w, 6, 3); ctx.fill();
    ctx.fillStyle = kart.boosting ? '#ff9100' : '#ffd740';
    const frac = kart.boosting ? Math.min(1, kart.boostTime / 2.5) : kart.bank / 100;
    roundRect(ctx, kart.x - w / 2, kart.y - 28, w * frac, 6, 3); ctx.fill();
  }
  if (kart.spinTime > 0) text(ctx, 'FINE!', kart.x, kart.y - 52, 17, '#ff5252', 'center', 900);
}
