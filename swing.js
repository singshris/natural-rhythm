// ─── SWING ───────────────────────────────────────────────────────────────────
const SWING_THRESH      = 50;
const SWING_DARK_THRESH = 30;
const SWING_SAMPLE      = 10;
const SWING_CLUSTER_GAP = 40;
const SWING_MIN_PX      = 4;

const SWING_ROWS        = 15;    // grid rows
const SWING_COLS        = 40;    // grid columns — vertical splines

const SWING_PALETTE = [
  [244,  96,  65, 150],
  [ 24,  48,  89, 150],
  [249, 223, 116, 150],
  [248, 160, 183, 150],
  [135, 206, 250, 150]
];
const SWING_POOL_SIZE   = SWING_ROWS * SWING_COLS;
const SWING_INFLUENCE_R = 250;    // seat displacement radius
const SWING_PUSH        = 0.8;
const SWING_DAMPEN      = 0.9;
const SWING_SPRING      = 0.018; // restoring pull toward home
const SWING_COUPLE      = 0.12;  // vertical neighbor coupling — wave propagation

let swingShapes    = [];
let prevLeaves     = null;
let swingSeats     = [];
let seatTracks     = [];
let swingParticles = [];
let swingGrid      = [];  // [row][col] — structured vertex grid

function initSwingPool() {
  swingParticles = [];
  swingGrid      = [];
  for (let r = 0; r < SWING_ROWS; r++) {
    swingGrid[r] = [];
    for (let c = 0; c < SWING_COLS; c++) {
      const x = map(c, 0, SWING_COLS - 1, 0, width);
      const y = map(r, 0, SWING_ROWS - 1, 0, height);
      const p = {
        pos:  createVector(x, y),
        home: createVector(x, y),
        vel:  createVector(0, 0)
      };
      swingGrid[r][c] = p;
      swingParticles.push(p);
    }
  }
}

function stepSwing() {
  if (swingShapes.length === 0) {
    initSwingPool();
    seatTracks = [];
  }

  detectSwing();

  // Physics update — spring + vertical neighbor coupling for wave propagation
  for (let r = 0; r < SWING_ROWS; r++) {
    for (let c = 0; c < SWING_COLS; c++) {
      const p = swingGrid[r][c];
      p.vel.x += (p.home.x - p.pos.x) * SWING_SPRING;
      p.vel.y += (p.home.y - p.pos.y) * SWING_SPRING;
      if (r > 0) {
        const above = swingGrid[r - 1][c];
        p.vel.x += (above.vel.x - p.vel.x) * SWING_COUPLE;
        p.vel.y += (above.vel.y - p.vel.y) * SWING_COUPLE;
      }
      if (r < SWING_ROWS - 1) {
        const below = swingGrid[r + 1][c];
        p.vel.x += (below.vel.x - p.vel.x) * SWING_COUPLE;
        p.vel.y += (below.vel.y - p.vel.y) * SWING_COUPLE;
      }
      p.vel.mult(SWING_DAMPEN);
      p.pos.add(p.vel);
    }
  }

  noFill();

  // Vertical splines — each column cycles through the palette
  for (let c = 0; c < SWING_COLS; c++) {
    const [pr, pg, pb, pa] = SWING_PALETTE[c % SWING_PALETTE.length];
    stroke(pr, pg, pb, pa);
    strokeWeight(map(noise(c * 0.18, frameCount * 0.004), 0, 1, 4, 10));
    beginShape();
    curveVertex(swingGrid[0][c].pos.x, swingGrid[0][c].pos.y);
    for (let r = 0; r < SWING_ROWS; r++) {
      curveVertex(swingGrid[r][c].pos.x, swingGrid[r][c].pos.y);
    }
    curveVertex(swingGrid[SWING_ROWS - 1][c].pos.x, swingGrid[SWING_ROWS - 1][c].pos.y);
    endShape();
  }

  swingShapes.length = SWING_POOL_SIZE;
}

function detectSwing() {
  const vid = vidSwing;
  if (!vid || vid.elt.readyState < 2) return;
  vid.loadPixels();
  if (!vid.pixels || !vid.pixels.length) return;
  const vw = vid.width, vh = vid.height;
  if (!vw || !vh) return;

  const cols = floor(vw / SWING_SAMPLE);
  const rows = floor(vh / SWING_SAMPLE);
  const cur  = new Uint8Array(cols * rows);

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const i4 = ((gy * SWING_SAMPLE) * vw + gx * SWING_SAMPLE) * 4;
      cur[gy * cols + gx] =
        (vid.pixels[i4] * 0.299 + vid.pixels[i4 + 1] * 0.587 + vid.pixels[i4 + 2] * 0.114) | 0;
    }
  }

  if (!prevLeaves || prevLeaves.length !== cur.length) { prevLeaves = cur; return; }

  const rect   = vidRect();
  const sx     = rect.w / vw;
  const sy     = rect.h / vh;
  // const thresh = map(userSens, 5, 60, SWING_THRESH + 20, SWING_THRESH - 15);
  const thresh = SWING_THRESH;

  const zoneTop    = 0;
  const zoneBottom = height - 5;

  const candidates = [];
  for (let idx = 0; idx < cur.length; idx++) {
    const lum  = cur[idx];
    const diff = Math.abs(lum - prevLeaves[idx]);
    if (diff > thresh && lum < SWING_DARK_THRESH) {
      const gx = idx % cols;
      const gy = (idx / cols) | 0;
      const px = rect.x + gx * SWING_SAMPLE * sx;
      const py = rect.y + gy * SWING_SAMPLE * sy;
      if (py >= zoneTop && py <= zoneBottom) {
        candidates.push({ x: px, y: py });
      }
    }
  }

  prevLeaves = cur;
  if (candidates.length < SWING_MIN_PX) { swingSeats = []; return; }

  candidates.sort((a, b) => a.x - b.x);
  const clusters = [];
  let current = [candidates[0]];
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i].x - candidates[i - 1].x > SWING_CLUSTER_GAP) {
      clusters.push(current);
      current = [];
    }
    current.push(candidates[i]);
  }
  clusters.push(current);

  const newSeats = clusters
    .filter(c => c.length >= SWING_MIN_PX)
    .map(c => ({
      x: c.reduce((s, p) => s + p.x, 0) / c.length,
      y: c.reduce((s, p) => s + p.y, 0) / c.length
    }));

  if (newSeats.length === 0) { swingSeats = []; return; }

  for (const ns of newSeats) {
    let closest = null, minD = Infinity;
    for (const t of seatTracks) {
      const d = dist(ns.x, ns.y, t.x, t.y);
      if (d < minD) { minD = d; closest = t; }
    }

    if (closest && minD > 1 && minD < 120) {
      const vx = ns.x - closest.x;
      const vy = ns.y - closest.y;

      for (const p of swingParticles) {
        const d = dist(p.pos.x, p.pos.y, ns.x, ns.y);
        if (d < SWING_INFLUENCE_R && d > 0) {
          const falloff = 1 - d / SWING_INFLUENCE_R;
          const angle   = atan2(p.pos.y - ns.y, p.pos.x - ns.x);
          p.vel.x += cos(angle) * SWING_PUSH * falloff;
          p.vel.y += sin(angle) * SWING_PUSH * falloff;
          p.vel.x += vx * 0.2 * falloff;
          p.vel.y += vy * 0.2 * falloff;
        }
      }
    }
  }

  seatTracks = newSeats;
  swingSeats = newSeats;
}
