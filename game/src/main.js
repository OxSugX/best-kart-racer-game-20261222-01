// DRIFT TAX — main loop. Countdown, race, podium; R restarts instantly.
// ?shot=grid|drift|boost|podium poses deterministic screenshot states.
import { VIEW_W, VIEW_H } from './config.js';
import { createRace, respawn } from './state.js';
import { stepKart, collideKarts } from './physics.js';
import { aiInput } from './ai.js';
import { drawTrack } from './render-track.js';
import { Particles, drawKart, emitKartFx } from './render-karts.js';
import { drawHud, drawCountdown, drawGo, drawPause, drawPodium } from './hud.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

let race = createRace(seed);
const particles = new Particles();
const input = new Input(canvas);
const audio = new AudioEngine();
let paused = false;
let goFlash = 0;
let lastBeep = 4;
let shotCam = null;
if (shot) shotCam = setupShot(race, shot, particles);

function restart() {
  race = createRace(seed);
  particles.list.length = 0;
  paused = false;
  goFlash = 0;
  lastBeep = 4;
  if (shot) shotCam = setupShot(race, shot, particles);
}
input.onAction = (action) => {
  audio.ensure();
  if (action === 'pause' && race.phase === 'racing') paused = !paused;
  if (action === 'restart') restart();
  if (action === 'mute') audio.toggleMute();
  if (action === 'respawn' && race.phase === 'racing') respawn(race, race.player);
};
addEventListener('pointerdown', () => audio.ensure(), { once: false });
addEventListener('keydown', () => audio.ensure());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && race.phase === 'racing') paused = true;
});

const cam = { x: race.player.x, y: race.player.y, zoom: 1 };

function update(dt) {
  const playerInput = input.read();
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n < lastBeep && n >= 1) { audio.event('beep'); lastBeep = n; }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      goFlash = 0.9;
      audio.event('go');
      // Launch bonus: holding accelerate through GO pays a small bank.
      if (playerInput.accel) race.player.bank = Math.min(100, race.player.bank + 12);
      for (const k of race.karts) k.lapStart = 0;
    }
    return;
  }
  if (race.phase !== 'racing' || paused) return;
  race.time += dt;
  if (goFlash > 0) goFlash -= dt;

  stepKart(race, race.player, playerInput, dt);
  for (const kart of race.karts) {
    if (kart.isPlayer) continue;
    if (!kart.finished) stepKart(race, kart, aiInput(race, kart, dt), dt);
    else stepKart(race, kart, { steer: 0, accel: false, brake: true, drift: false, spend: false }, dt);
  }
  collideKarts(race.karts);
  for (const kart of race.karts) emitKartFx(particles, kart, dt);
  particles.update(dt);

  for (const ev of race.events) {
    if (ev.kart.isPlayer) {
      audio.event(ev.type);
      if (ev.type === 'fine') status.textContent = 'Wall kiss while boosted: bank collected.';
      if (ev.type === 'gate') status.textContent = 'Drift gate: bank bonus.';
      if (ev.type === 'lap') status.textContent = `Lap ${race.player.lap} of 3.`;
    }
    if (ev.type === 'finish' && ev.kart.isPlayer) {
      race.phase = 'finished';
      status.textContent = 'Race finished. Press R for one more race.';
    }
  }
  race.events.length = 0;
  audio.update(race.player, true);
}

function render(t) {
  const p = race.player;
  if (shotCam) {
    cam.x = shotCam.camX; cam.y = shotCam.camY; cam.zoom = shotCam.zoom;
  } else {
    const lookX = p.x + Math.cos(p.velAngle) * Math.min(150, p.speed * 0.28);
    const lookY = p.y + Math.sin(p.velAngle) * Math.min(110, p.speed * 0.2);
    cam.x += (lookX - cam.x) * 0.08;
    cam.y += (lookY - cam.y) * 0.08;
    cam.zoom += ((p.boosting ? 0.92 : 1) - cam.zoom) * 0.05; // FOV kick
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, cam, race, t);
  particles.draw(ctx);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawHud(ctx, race, { muted: audio.muted, touch: input.touchUsed, touchState: input.touch });
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  if (goFlash > 0 && race.phase === 'racing') drawGo(ctx);
  if (paused) drawPause(ctx);
  if (race.phase === 'finished') drawPodium(ctx, race);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else particles.update(dt * 0.25);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
status.textContent = 'Drift Tax. Drift corners to bank boost; walls collect. Three laps, eight rivals, twelve drift gates.';
