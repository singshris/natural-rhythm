// ─── SHADOW ───────────────────────────────────────────────────────────────────
const SHADOW_PALETTE = [
  [72,  85,  106],
  [104, 84,  76 ],
  [85,  107, 85 ],
  [120, 100, 130],
  [100, 120, 110],
  [80,  70,  90 ],
];

const SHADOW_DARK      = 40;
const SHADOW_SAMPLE = 20;
let shadowShapes  = [];
let prevShadow    = null;
let shadowLastT   = -1;

function stepShadow() {
  // Clear shapes when the video loops back to the start
  const t = vidShadow ? vidShadow.elt.currentTime : -1;
  if (shadowLastT > 0 && t < shadowLastT - 0.5) shadowShapes.length = 0;
  shadowLastT = t;

  detectShadow();
  noStroke();
  for (const s of shadowShapes) {
    s.x += s.vx; s.y += s.vy;
    s.vx += rnd(-0.12, 0.12); s.vy += rnd(-0.12, 0.12);
    s.vx = constrain(s.vx, -1.2, 1.2);
    s.vy = constrain(s.vy, -1.2, 1.2);
    fill(s.cr, s.cg, s.cb);
    if      (s.type === 0) ellipse(s.x, s.y, s.r * 2, s.r * 2);
    else if (s.type === 1) { rectMode(CENTER); rect(s.x, s.y, s.r * 1.8, s.r * 1.8); rectMode(CORNER); }
    else if (s.type === 2) polygon(s.x, s.y, s.r, 5);
    else                   polygon(s.x, s.y, s.r, 8);
  }
}

function detectShadow() {
  const vid = vidShadow;
  if (!vid || vid.elt.readyState < 2) return;
  vid.loadPixels();
  if (!vid.pixels || !vid.pixels.length) return;
  const vw = vid.width, vh = vid.height;
  if (!vw || !vh) return;

  const cols = Math.floor(vw / SHADOW_SAMPLE), rows = Math.floor(vh / SHADOW_SAMPLE);
  const cur = new Float32Array(cols * rows);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const i4 = ((gy * SHADOW_SAMPLE) * vw + gx * SHADOW_SAMPLE) * 4;
      cur[gy * cols + gx] = vid.pixels[i4]*0.299 + vid.pixels[i4+1]*0.587 + vid.pixels[i4+2]*0.114;
    }
  }

  const rect = vidRect();
  const sx = rect.w / vw, sy = rect.h / vh;
  const darkThresh = map(userSens, 5, 60, SHADOW_DARK + 30, SHADOW_DARK - 20);
  const indices = Array.from({length: cur.length}, (_, i) => i);
  partialShuffle(indices);
  let spawned = 0;
  for (let i = 0; i < indices.length && spawned < MAX_PER_FRAME.shadow; i++) {
    const idx = indices[i];
    const lum = cur[idx];
    if (lum < darkThresh) {
      const prob = map(lum, darkThresh, 0, 0.004, 0.04);
      if (Math.random() < prob) {
        const gx = idx % cols, gy = (idx / cols) | 0;
        const type = rndi(0, 4);
        const r = rnd(userSize * 0.4, userSize * 1.1);
        const c = SHADOW_PALETTE[rndi(0, SHADOW_PALETTE.length)];
        const spd = rnd(0.2, 0.8), ang = rnd(0, Math.PI * 2);
        shadowShapes.push({
          x: rect.x + gx * SHADOW_SAMPLE * sx, y: rect.y + gy * SHADOW_SAMPLE * sy,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          type, r, cr: c[0], cg: c[1], cb: c[2], alpha: 255
        });
        spawned++;
      }
    }
  }
}
