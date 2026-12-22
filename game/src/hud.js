// HUD: position, lap, timers, the TAX BANK meter, minimap, objective
// banner, countdown, wrong-way, pause and the podium with grade.
import { VIEW_W, VIEW_H, LAPS, CENTERLINE, TRACK_N, GATE_COUNT } from './config.js';
import { standings, playerPosition, gradeFor } from './state.js';
import { panel, text, roundRect, fmtTime, ORDINAL } from './draw.js';

const MINI = (() => {
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of CENTERLINE) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = 210, h = 150;
  const s = Math.min(w / (maxX - minX), h / (maxY - minY));
  return { minX, minY, s, w, h, ox: (w - (maxX - minX) * s) / 2, oy: (h - (maxY - minY) * s) / 2 };
})();

export function drawHud(ctx, race, opts) {
  const p = race.player;
  const pos = playerPosition(race);

  // Position + lap (top-left)
  panel(ctx, 18, 16, 196, 96);
  text(ctx, ORDINAL[pos - 1], 36, 52, 46, '#ffd740', 'left', 900);
  text(ctx, `of ${race.karts.length}`, 142, 58, 19, 'rgba(255,255,255,0.75)');
  text(ctx, `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 36, 94, 21, '#fff', 'left', 800);

  // Timers (top-right)
  panel(ctx, VIEW_W - 232, 16, 214, 96);
  text(ctx, fmtTime(race.time), VIEW_W - 36, 46, 32, '#fff', 'right', 800);
  text(ctx, `BEST ${fmtTime(p.bestLap)}`, VIEW_W - 36, 80, 17, 'rgba(255,255,255,0.8)', 'right');
  text(ctx, `LAST ${fmtTime(p.lastLap)}`, VIEW_W - 36, 100, 15, 'rgba(255,255,255,0.55)', 'right');

  // TAX BANK meter (bottom-centre): the whole game in one bar.
  const bw = 520, bx = (VIEW_W - bw) / 2, by = VIEW_H - 74;
  panel(ctx, bx - 14, by - 34, bw + 28, 92);
  text(ctx, 'TAX BANK', bx, by - 14, 17, '#ffd740', 'left', 900);
  const hint = p.boosting ? 'BOOSTING — walls collect!'
    : p.bank >= 8 ? 'Tap SPACE / E to spend it all'
    : 'Hold SHIFT in corners to bank boost';
  text(ctx, hint, bx + bw, by - 14, 16, p.boosting ? '#ff9100' : 'rgba(255,255,255,0.85)', 'right', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, bx, by, bw, 26, 8); ctx.fill();
  const frac = p.boosting ? Math.min(1, p.boostTime / 2.55) : p.bank / 100;
  if (frac > 0) {
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    if (p.boosting) { grad.addColorStop(0, '#ff6d00'); grad.addColorStop(1, '#ffd740'); }
    else { grad.addColorStop(0, '#ffb300'); grad.addColorStop(1, '#ffee58'); }
    ctx.fillStyle = grad;
    roundRect(ctx, bx, by, Math.max(14, bw * frac), 26, 8); ctx.fill();
  }
  text(ctx, p.boosting ? 'SPENDING' : `${Math.round(p.bank)}%`, bx + bw / 2, by + 13, 17, '#1a1200', 'center', 900);
  text(ctx, `Gates ${p.gatesHit}/${GATE_COUNT * LAPS}   Fines ${p.fineCount}`, bx, by + 42, 15, 'rgba(255,255,255,0.7)');

  // Speed (bottom-right)
  text(ctx, `${Math.round(Math.abs(p.speed) * 0.36)}`, VIEW_W - 40, VIEW_H - 58, 40, '#fff', 'right', 900);
  text(ctx, 'km/h', VIEW_W - 40, VIEW_H - 28, 15, 'rgba(255,255,255,0.6)', 'right');

  drawMinimap(ctx, race);

  // Objective banner, first seconds.
  if (race.phase === 'racing' && race.time < race.bannerUntil) {
    panel(ctx, VIEW_W / 2 - 340, 22, 680, 54, 'rgba(62,39,35,0.82)');
    text(ctx, 'Drift corners to bank boost. Walls collect.', VIEW_W / 2, 49, 24, '#ffe082', 'center', 800);
  }
  if (p.wrongWay && race.phase === 'racing') {
    text(ctx, 'WRONG WAY!', VIEW_W / 2, 130, 40, '#ff5252', 'center', 900);
  }
  if (opts.muted) text(ctx, 'MUTED (M)', 36, VIEW_H - 30, 16, 'rgba(255,255,255,0.6)');
  if (opts.touch) drawTouchButtons(ctx, opts.touchState);
}

function drawMinimap(ctx, race) {
  const x = VIEW_W - MINI.w - 18, y = 126;
  panel(ctx, x - 8, y - 8, MINI.w + 16, MINI.h + 16, 'rgba(10,14,24,0.55)');
  ctx.beginPath();
  for (let i = 0; i <= TRACK_N; i += 2) {
    const p = CENTERLINE[i % TRACK_N];
    const mx = x + MINI.ox + (p.x - MINI.minX) * MINI.s;
    const my = y + MINI.oy + (p.y - MINI.minY) * MINI.s;
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  for (const k of race.karts) {
    const mx = x + MINI.ox + (k.x - MINI.minX) * MINI.s;
    const my = y + MINI.oy + (k.y - MINI.minY) * MINI.s;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(mx, my, k.isPlayer ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

function drawTouchButtons(ctx, t) {
  const btn = (x, y, w, h, label, active) => {
    ctx.fillStyle = active ? 'rgba(255,215,64,0.55)' : 'rgba(255,255,255,0.16)';
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    text(ctx, label, x + w / 2, y + h / 2, 19, '#fff', 'center', 800);
  };
  btn(16, VIEW_H - 190, 150, 120, '◀', t.left);
  btn(182, VIEW_H - 190, 150, 120, '▶', t.right);
  btn(VIEW_W - 332, VIEW_H - 190, 150, 120, 'DRIFT', t.drift);
  btn(VIEW_W - 166, VIEW_H - 190, 150, 120, 'GAS', t.gas);
  btn(VIEW_W - 332, VIEW_H - 330, 150, 110, 'BOOST', t.boost);
  btn(VIEW_W - 166, VIEW_H - 330, 150, 110, 'BRAKE', t.brake);
  btn(16, VIEW_H - 330, 150, 110, 'RESPAWN', t.respawn);
}

export function drawCountdown(ctx, race) {
  const n = Math.min(3, Math.ceil(race.countdown));
  panel(ctx, VIEW_W / 2 - 430, 54, 860, 150, 'rgba(10,14,24,0.78)');
  text(ctx, 'DRIFT TAX', VIEW_W / 2, 96, 54, '#ffd740', 'center', 900);
  text(ctx, 'Every corner you drift pays boost. Every wall you kiss collects.',
    VIEW_W / 2, 140, 21, '#fff', 'center', 700);
  text(ctx, 'W/↑ drive · A D steer · hold SHIFT in corners to drift · tap SPACE to spend · P pause · R restart · T respawn · M mute',
    VIEW_W / 2, 172, 16, 'rgba(255,255,255,0.75)', 'center', 600);
  if (n >= 1) text(ctx, String(n), VIEW_W / 2, VIEW_H / 2 - 40, 150, '#fff', 'center', 900);
}

export function drawGo(ctx) {
  text(ctx, 'GO!', VIEW_W / 2, VIEW_H / 2 - 40, 130, '#69f0ae', 'center', 900);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,10,18,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 40, 64, '#fff', 'center', 900);
  text(ctx, 'P / Esc resume · R restart', VIEW_W / 2, VIEW_H / 2 + 22, 22, 'rgba(255,255,255,0.8)', 'center');
}

export function drawPodium(ctx, race) {
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const rows = standings(race);
  const pos = playerPosition(race);
  panel(ctx, VIEW_W / 2 - 360, 56, 720, 560, 'rgba(10,14,24,0.9)');
  text(ctx, pos === 1 ? 'YOU WIN THE TAXMAN\'S LOOP!' : `FINISHED ${ORDINAL[pos - 1]}`,
    VIEW_W / 2, 104, 38, '#ffd740', 'center', 900);
  const p = race.player;
  text(ctx, `Time ${fmtTime(p.finishTime)} · Best lap ${fmtTime(p.bestLap)} · Top bank ${Math.round(p.topBank)}% · Gates ${p.gatesHit} · Fines paid ${p.fineCount}`,
    VIEW_W / 2, 142, 18, 'rgba(255,255,255,0.88)', 'center', 700);
  rows.forEach((k, i) => {
    const y = 186 + i * 40;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(0,229,255,0.16)'; roundRect(ctx, VIEW_W / 2 - 320, y - 18, 640, 36, 8); ctx.fill(); }
    ctx.fillStyle = k.color;
    roundRect(ctx, VIEW_W / 2 - 300, y - 11, 34, 22, 5); ctx.fill();
    text(ctx, ORDINAL[i], VIEW_W / 2 - 248, y, 20, '#fff', 'left', 800);
    text(ctx, k.name, VIEW_W / 2 - 180, y, 20, k.isPlayer ? '#a5f3fc' : '#fff', 'left', 800);
    text(ctx, k.finished ? fmtTime(k.finishTime) : `Lap ${Math.min(k.lap, LAPS)} · gates ${k.gatesHit}`,
      VIEW_W / 2 + 300, y, 18, 'rgba(255,255,255,0.8)', 'right');
  });
  const grade = gradeFor(race);
  text(ctx, `GRADE ${grade}`, VIEW_W / 2 - 160, 576, 34, grade === 'S' ? '#ffd740' : '#fff', 'center', 900);
  text(ctx, 'Press R — one more race', VIEW_W / 2 + 150, 576, 22, '#69f0ae', 'center', 800);
}
