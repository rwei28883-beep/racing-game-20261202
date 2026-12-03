// track.js — Ember Coast circuit: centreline spline, kerbs and lap geometry.
// The track is a closed loop sampled from control points with Catmull-Rom
// interpolation. Every other module asks this file where the road is.
export const TRACK_WIDTH = 96;
export const TRACK_HALF = TRACK_WIDTH / 2;

// Control points of the Ember Coast loop (world units, y grows downwards).
// Shape: long start straight, hairpin, fast esses, a tight right-hander,
// a sweeping left, then back onto the straight. Braking points matter.
const CONTROL = [
  [300, 900], [700, 900], [1150, 880], [1500, 830], [1780, 700],
  [1950, 520], [1980, 320], [1850, 170], [1620, 120], [1380, 180],
  [1250, 340], [1080, 420], [900, 380], [760, 240], [700, 90],
  [560, 40], [380, 90], [260, 260], [180, 480], [140, 700],
  [160, 880], [220, 980],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sampled centreline: array of {x, y, angle, curve} where curve is the
// signed turn rate (rad per sample) used for braking zones and kerbs.
export const POINTS = (() => {
  const raw = [];
  const n = CONTROL.length;
  const steps = 24;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < steps; s++) raw.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  return raw.map((p, i) => {
    const prev = raw[(i - 1 + raw.length) % raw.length];
    const next = raw[(i + 1) % raw.length];
    const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    const a2 = Math.atan2(raw[(i + 2) % raw.length][1] - p[1], raw[(i + 2) % raw.length][0] - p[0]);
    return { x: p[0], y: p[1], angle, curve: angleDiff(a2, angle) };
  });
})();

export const POINT_COUNT = POINTS.length;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// World bounds of the whole circuit, for the minimap and camera clamps.
export const BOUNDS = POINTS.reduce((b, p) => ({
  minX: Math.min(b.minX, p.x), maxX: Math.max(b.maxX, p.x),
  minY: Math.min(b.minY, p.y), maxY: Math.max(b.maxY, p.y),
}), { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9 });

// Index of the nearest centreline sample to a world position.
export function nearestPointIndex(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < POINTS.length; i++) {
    const dx = POINTS[i].x - x, dy = POINTS[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

// Signed distance from the centreline (positive = left of travel direction).
export function lateralOffset(x, y, idx) {
  const p = POINTS[idx];
  const dx = x - p.x, dy = y - p.y;
  return -Math.sin(p.angle) * dx + Math.cos(p.angle) * dy;
}

export function isOnTrack(x, y, idx) {
  return Math.abs(lateralOffset(x, y, idx)) <= TRACK_HALF + 6;
}

// Corner severity ahead of a sample: max |curve| over the next k samples.
// AI braking and the red kerb painting both read this.
export function cornerAhead(idx, k = 26) {
  let worst = 0;
  for (let s = 0; s < k; s++) {
    const c = Math.abs(POINTS[(idx + s) % POINTS.length].curve);
    if (c > worst) worst = c;
  }
  return worst;
}

// The start/finish line sits mid-way along the long start straight, where
// the road is straight enough for a five-car grid to sit in clean rows.
// (Sample 0 is on the final corner's exit, which piled the grid up.)
export const START_INDEX = (() => {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < POINTS.length; i++) {
    const dx = POINTS[i].x - 950, dy = POINTS[i].y - 890;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
})();

// Grid slots fan out behind the start line, on the straight.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  // Rows sit 12 samples apart along the straight: enough room for the cars
  // to read as separate rows without stretching the grid around the bend.
  const idx = (START_INDEX - 10 - row * 12 + POINT_COUNT) % POINT_COUNT;
  const p = POINTS[idx];
  // Slot 0 (the player) starts on the racing line; the rest fan out so the
  // opening shot reads as a real five-car grid, not a single file.
  const lane = slot === 0 ? 0 : side * 26;
  const nx = -Math.sin(p.angle) * lane, ny = Math.cos(p.angle) * lane;
  return { x: p.x + nx, y: p.y + ny, angle: p.angle };
}
