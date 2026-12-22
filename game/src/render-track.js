// The Taxman's Loop: mown grass, kerbs, asphalt, barriers, drift gates,
// start line, and deterministic trackside dressing (trees, tyre stacks).
import { CENTERLINE, TRACK_N, TRACK_HALF_WIDTH, WALL_DIST, GATES, START_IDX, TANGENT, mulberry32 } from './config.js';

// Decorations placed once, seeded: trees and tyre stacks kept off the asphalt.
const DECOR = (() => {
  const rng = mulberry32(20261222);
  const items = [];
  let guard = 0;
  while (items.length < 240 && guard++ < 4000) {
    const x = -1500 + rng() * 3400;
    const y = -500 + rng() * 1900;
    let minD = Infinity;
    for (let i = 0; i < TRACK_N; i += 3) {
      const p = CENTERLINE[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < minD) minD = d;
    }
    if (minD < (WALL_DIST + 46) ** 2) continue;
    items.push({ x, y, r: 16 + rng() * 26, kind: rng() < 0.82 ? 'tree' : 'tyres', tone: rng() });
  }
  return items;
})();

function ribbon(ctx, width, style, dash = null) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK_N; i++) {
    const p = CENTERLINE[i % TRACK_N];
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawTrack(ctx, cam, race, t) {
  // Grass with mowing stripes in world space.
  const x0 = cam.x - 900, y0 = cam.y - 620;
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(x0, y0, 1800, 1240);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = -8; i < 16; i++) {
    if (i % 2 === 0) ctx.fillRect(x0 + i * 150 - ((x0 % 300) + 300) % 300, y0, 150, 1240);
  }
  // Apron, kerbs, asphalt, centre dashes.
  ribbon(ctx, WALL_DIST * 2 + 26, '#8d6e63');
  ribbon(ctx, TRACK_HALF_WIDTH * 2 + 22, '#c62828');
  ribbon(ctx, TRACK_HALF_WIDTH * 2 + 22, '#f5f5f5', [46, 46]);
  ribbon(ctx, TRACK_HALF_WIDTH * 2, '#37474f');
  ribbon(ctx, TRACK_HALF_WIDTH * 2 - 10, '#455a64');
  ribbon(ctx, 5, 'rgba(255,255,255,0.5)', [34, 40]);

  // Start/finish checker strip.
  const sp = CENTERLINE[START_IDX], sa = TANGENT[START_IDX];
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(sa);
  const cols = 8, cell = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
    ctx.fillRect(-cell / 2 + r * cell - cell / 2, -TRACK_HALF_WIDTH + c * cell, cell, cell);
  }
  ctx.restore();

  // Barriers: alternating blocks along both walls.
  for (let i = 0; i < TRACK_N; i += 3) {
    const p = CENTERLINE[i], a = TANGENT[i];
    for (const side of [-1, 1]) {
      const bx = p.x + Math.cos(a + Math.PI / 2) * WALL_DIST * side;
      const by = p.y + Math.sin(a + Math.PI / 2) * WALL_DIST * side;
      if (Math.abs(bx - cam.x) > 950 || Math.abs(by - cam.y) > 650) continue;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a);
      ctx.fillStyle = (i / 3) % 2 ? '#eceff1' : '#d32f2f';
      ctx.fillRect(-17, -7, 34, 14);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-17, 3, 34, 4);
      ctx.restore();
    }
  }

  // Drift gates: glowing arches across the asphalt. Gold = still pays you,
  // dim = already collected this lap.
  const player = race.player;
  GATES.forEach((g, gi) => {
    if (Math.abs(g.x - cam.x) > 950 || Math.abs(g.y - cam.y) > 650) return;
    const collected = player.gatesThisLap.has(gi);
    const pulse = 0.75 + Math.sin(t * 4 + gi) * 0.25;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.globalAlpha = collected ? 0.25 : pulse;
    ctx.fillStyle = collected ? '#90a4ae' : '#ffd740';
    ctx.fillRect(-4, -TRACK_HALF_WIDTH, 8, TRACK_HALF_WIDTH * 2);
    ctx.globalAlpha = 1;
    for (const side of [-1, 1]) {
      ctx.fillStyle = collected ? '#607d8b' : '#ff8f00';
      ctx.beginPath();
      ctx.arc(0, side * (TRACK_HALF_WIDTH + 4), 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8e1';
      ctx.beginPath();
      ctx.arc(0, side * (TRACK_HALF_WIDTH + 4), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!collected) {
      ctx.fillStyle = '#3e2723';
      ctx.font = '800 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0);
    }
    ctx.restore();
  });

  // Trackside dressing.
  for (const d of DECOR) {
    if (Math.abs(d.x - cam.x) > 950 || Math.abs(d.y - cam.y) > 650) continue;
    if (d.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(d.x + 7, d.y + 9, d.r, d.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.tone < 0.5 ? '#1b5e20' : '#2e7d32';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.55, 0, Math.PI * 2); ctx.fill();
    } else {
      for (let s = 0; s < 3; s++) {
        ctx.fillStyle = s % 2 ? '#eceff1' : '#263238';
        ctx.beginPath(); ctx.arc(d.x, d.y - s * 7, 15 - s * 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
