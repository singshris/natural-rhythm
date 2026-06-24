// ─── WATER ────────────────────────────────────────────────────────────────────
const WATER_SAMPLE      = 40;
const WATER_MAX_PER_FRAME = 14;

const WATER_PALETTE = [
  '#f4a8c1','#f4a3b5','#f39ea9','#f39a9d','#f29591',
  '#f29085','#f28c79','#f1876d','#f18261','#f17e55',
  '#f07949','#f07440','#f07030',
  '#f5b755','#f4be3f','#f0c530','#e8c528','#dec522','#cfc220','#bcbb24'
];

const WATER_MAX_TRAIL = 350;
const WATER_FADE      = 3.5;
const WATER_BRIGHT    = 185;
const WATER_DIFF      = 6;

let waterShapes = [];
let prevWater   = null;

function stepWater() {
  detectWater();
  noStroke();
  for (const s of waterShapes) {
    fill(s.cr, s.cg, s.cb, s.alpha);
    ellipse(s.x, s.y, s.r * 2, s.r * 2);
  }
  tickFade(waterShapes, WATER_MAX_TRAIL, WATER_FADE, 'water');
}

function detectWater() {
  const vid = vidWater;
  if (!vid || vid.elt.readyState < 2) return;
  vid.loadPixels();
  if (!vid.pixels || !vid.pixels.length) return;
  const vw = vid.width, vh = vid.height;
  if (!vw || !vh) return;

  const cols = Math.floor(vw / WATER_SAMPLE), rows = Math.floor(vh / WATER_SAMPLE);
  const cur = new Float32Array(cols * rows);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const i4 = ((gy * WATER_SAMPLE) * vw + gx * WATER_SAMPLE) * 4;
      cur[gy * cols + gx] = vid.pixels[i4]*0.299 + vid.pixels[i4+1]*0.587 + vid.pixels[i4+2]*0.114;
    }
  }
  if (!prevWater || prevWater.length !== cur.length) { prevWater = cur; return; }

  const rect = vidRect();
  const sx = rect.w / vw, sy = rect.h / vh;
  const brightThresh = map(userSens, 5, 60, WATER_BRIGHT + 25, WATER_BRIGHT - 25);
  const indices = Array.from({length: cur.length}, (_, i) => i);
  partialShuffle(indices);
  let spawned = 0;
  for (let i = 0; i < indices.length && spawned < WATER_MAX_PER_FRAME; i++) {
    const idx = indices[i];
    const gy = (idx / cols) | 0;
    const cy = rect.y + gy * WATER_SAMPLE * sy;
    const MASK_AREA = height/5;
    if (cy < MASK_AREA || cy > height - MASK_AREA) continue;
    const lum = cur[idx];
    if (lum > brightThresh && Math.abs(lum - prevWater[idx]) > WATER_DIFF) {
      const gx = idx % cols;
      const r = map(lum, brightThresh, 255, userSize * 0.3, userSize) * rnd(0.6, 1.4);
      const [cr, cg, cb] = hexToRgb(WATER_PALETTE[rndi(0, WATER_PALETTE.length)]);
      waterShapes.push({
        x: rect.x + gx * WATER_SAMPLE * sx + rnd(-3, 3),
        y: rect.y + gy * WATER_SAMPLE * sy + rnd(-3, 3),
        r, cr, cg, cb, alpha: 255
      });
      spawned++;
    }
  }
  prevWater = cur;
}
