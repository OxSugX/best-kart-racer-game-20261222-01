// DRIFT TAX — race constants and the Taxman's Loop circuit.
// The counts in the title are real and live here: 3 laps, 8 rival karts,
// 12 drift gates, 1 button to spend the bank.

export const LAPS = 3;
export const RIVAL_COUNT = 8;
export const KART_COUNT = RIVAL_COUNT + 1; // 9 karts on the grid
export const GATE_COUNT = 12;
export const CHECKPOINT_COUNT = 6;
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const TRACK_HALF_WIDTH = 78;   // asphalt half-width (world units)
export const WALL_DIST = 118;         // barriers sit this far from centreline
export const BANK_MAX = 100;          // boost bank capacity (%)
export const GATE_BONUS = 14;         // bank paid for a clean drift-gate pass

// Control points of the closed loop: a long start straight, a hairpin,
// a chicane, a fast sweeper, a second hairpin. Catmull-Rom sampled below.
const CONTROL = [
  [0, 900], [520, 900], [980, 860], [1280, 700], [1330, 430],
  [1180, 250], [920, 300], [760, 130], [500, 90], [300, 220],
  [330, 470], [140, 620], [-160, 600], [-360, 420], [-330, 150],
  [-560, -60], [-900, -40], [-1080, 200], [-980, 520], [-700, 700],
  [-380, 820],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const SAMPLES_PER_SEG = 14;
export const CENTERLINE = [];
for (let i = 0; i < CONTROL.length; i++) {
  const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
  const p1 = CONTROL[i];
  const p2 = CONTROL[(i + 1) % CONTROL.length];
  const p3 = CONTROL[(i + 2) % CONTROL.length];
  for (let s = 0; s < SAMPLES_PER_SEG; s++) {
    const [x, y] = catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEG);
    CENTERLINE.push({ x, y });
  }
}
export const TRACK_N = CENTERLINE.length;

// Tangent angle + curvature at every sample (curvature drives AI drift calls).
export const TANGENT = CENTERLINE.map((p, i) => {
  const q = CENTERLINE[(i + 1) % TRACK_N];
  return Math.atan2(q.y - p.y, q.x - p.x);
});
export const CURVATURE = CENTERLINE.map((_, i) => {
  let d = TANGENT[(i + 6) % TRACK_N] - TANGENT[(i - 6 + TRACK_N) % TRACK_N];
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d; // signed heading change over the next stretch
});

// Start/finish sits on the long straight; sample index of control point 1 area.
export const START_IDX = SAMPLES_PER_SEG * 1;

// 6 checkpoints per lap, evenly spaced from the start line. A lap only
// counts when every checkpoint was visited in order — no shortcut credit.
export const CHECKPOINTS = Array.from({ length: CHECKPOINT_COUNT }, (_, i) =>
  Math.floor((START_IDX + (i * TRACK_N) / CHECKPOINT_COUNT) % TRACK_N));

// 12 drift gates: 4 per sector x 3 sectors, biased toward corner apexes.
// Each respawns every lap; passing one sideways pays a flat bank bonus.
export const GATES = Array.from({ length: GATE_COUNT }, (_, i) => {
  const idx = Math.floor((START_IDX + ((i + 0.55) * TRACK_N) / GATE_COUNT) % TRACK_N);
  const p = CENTERLINE[idx];
  return { idx, x: p.x, y: p.y, angle: TANGENT[idx] };
});

export const RIVALS = [
  { name: 'VESK', color: '#e5484d', skill: 0.972, aggression: 0.8 },
  { name: 'MIRA', color: '#f76b15', skill: 0.962, aggression: 0.6 },
  { name: 'OTTO', color: '#ffd60a', skill: 0.952, aggression: 0.5 },
  { name: 'JUNO', color: '#46a758', skill: 0.942, aggression: 0.7 },
  { name: 'PAX', color: '#12a594', skill: 0.932, aggression: 0.4 },
  { name: 'RUE', color: '#0091ff', skill: 0.922, aggression: 0.65 },
  { name: 'SOL', color: '#8e4ec6', skill: 0.912, aggression: 0.45 },
  { name: 'IBIS', color: '#e93d82', skill: 0.902, aggression: 0.55 },
];
export const PLAYER = { name: 'YOU', color: '#00e5ff' };

// Deterministic RNG so grids, rival jitter and decorations never change
// between runs (screenshot states and the dossier stay reproducible).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
