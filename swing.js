// ─── SWING ───────────────────────────────────────────────────────────────────
const SWING_THRESH      = 50;    // frame-diff threshold
const SWING_DARK_THRESH = 80;    // max luminance to qualify as the black seat
const SWING_TRAIL_MAX   = 100;   // max trail positions
const SWING_SAMPLE = 40;
let swingShapes    = [];   // length kept in sync with trail for count / clear
let prevLeaves     = null;
let prevLeafMotion = null;

let swingTrail = [];   // {x, y} centroid positions in p5 canvas coordinates

function stepSwing() {
  // Honour the clear button: if swingShapes was zeroed externally, wipe trail
  if (swingShapes.length === 0) swingTrail.length = 0;

  detectSwing();

  noStroke();
  for (let i = 0; i < swingTrail.length; i++) {
    const pos = swingTrail[i];
    const sz  = (3 * i) / 2;   // grows with trail age

    // RGB equivalents of HSB(250→300, 100%, 100%):
    //   HSB 250° → RGB(43,  0, 255)  blue-violet  (oldest, i=0)
    //   HSB 300° → RGB(255, 0, 255)  magenta      (newest, i=max)
    const n     = Math.max(swingTrail.length - 1, 1);
    const cr    = Math.round(map(i, 0, n, 43, 255));
    const alpha = map(i, 0, n, 80, 220);
    fill(cr, 0, 255, alpha);
    ellipse(pos.x, pos.y, sz, sz);
  }

  // Keep swingShapes.length in sync so count display reflects trail length
  swingShapes.length = swingTrail.length;
}

function detectSwing() {
  const vid = vidSwing;
  if (!vid || vid.elt.readyState < 2) return;
  vid.loadPixels();
  if (!vid.pixels || !vid.pixels.length) return;
  const vw = vid.width, vh = vid.height;
  if (!vw || !vh) return;

  const cols = Math.floor(vw / SWING_SAMPLE);
  const rows = Math.floor(vh / SWING_SAMPLE);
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
  const thresh = map(userSens, 5, 60, SWING_THRESH + 20, SWING_THRESH - 15);

  const motionMap = new Uint8Array(cols * rows);
  let sumX = 0, sumY = 0, count = 0;

  for (let idx = 0; idx < cur.length; idx++) {
    const lum  = cur[idx];
    const diff = Math.abs(lum - prevLeaves[idx]);

    // Only accept pixels that are BOTH in motion AND dark (the black seat)
    if (diff > thresh && lum < SWING_DARK_THRESH) {
      motionMap[idx] = 1;
      const gx = idx % cols;
      const gy = (idx / cols) | 0;
      const cy = rect.y + gy * SWING_SAMPLE * sy;
      if (cy < CROP_TOP) continue;
      sumX += rect.x + gx * SWING_SAMPLE * sx;
      sumY += cy;
      count++;
    }
  }

  prevLeaves     = cur;
  prevLeafMotion = motionMap;

  if (count > 0) {
    swingTrail.push({ x: sumX / count, y: sumY / count });
    if (swingTrail.length > SWING_TRAIL_MAX) swingTrail.shift();
  }
}
