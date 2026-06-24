// ─── SWING ────────────────────────────────────────────────────────────────────
const SWING_MAX_TRAIL = 180;
const SWING_FADE      = 2.5;
const SWING_THRESH    = 50;

let swingShapes    = [];
let prevLeaves     = null;
let prevLeafMotion = null;

function stepSwing() {
  detectSwing();
  noFill();
  for (const s of swingShapes) {
    stroke(s.cr, s.cg, s.cb, s.alpha);
    strokeWeight(s.weight);
    arc(s.x, s.y, s.r * 2, s.r * 2, s.startA, s.startA + s.sweep);
  }
  tickFade(swingShapes, SWING_MAX_TRAIL, SWING_FADE, 'swing');
}

function detectSwing() {
  const vid = vidSwing;
  if (!vid || vid.elt.readyState < 2) return;
  vid.loadPixels();
  if (!vid.pixels || !vid.pixels.length) return;
  const vw = vid.width, vh = vid.height;
  if (!vw || !vh) return;

  const cols = Math.floor(vw / SAMPLE), rows = Math.floor(vh / SAMPLE);
  const cur = new Uint8Array(cols * rows);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const i4 = ((gy * SAMPLE) * vw + gx * SAMPLE) * 4;
      cur[gy * cols + gx] = (vid.pixels[i4]*0.299 + vid.pixels[i4+1]*0.587 + vid.pixels[i4+2]*0.114) | 0;
    }
  }
  if (!prevLeaves || prevLeaves.length !== cur.length) { prevLeaves = cur; return; }

  const rect = vidRect();
  const sx = rect.w / vw, sy = rect.h / vh;
  const thresh = map(userSens, 5, 60, SWING_THRESH + 20, SWING_THRESH - 15);
  const indices = Array.from({length: cur.length}, (_, i) => i);
  partialShuffle(indices);
  const motionMap = new Uint8Array(cols * rows);
  let spawned = 0;

  for (let i = 0; i < indices.length && spawned < MAX_PER_FRAME.swing; i++) {
    const idx = indices[i];
    const diff = Math.abs(cur[idx] - prevLeaves[idx]);
    if (diff > thresh) {
      motionMap[idx] = 1;
      const gx = idx % cols, gy = (idx / cols) | 0;
      if (rect.y + gy * SAMPLE * sy < CROP_TOP+200) continue;

      let dx = 0;
      if (prevLeafMotion) {
        for (const [dgx, dgy] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
          const nx = gx + dgx, ny = gy + dgy;
          if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && prevLeafMotion[ny * cols + nx]) {
            dx += gx - nx;
          }
        }
      }

      const mx = rect.x + gx * SAMPLE * sx;
      const my = rect.y + gy * SAMPLE * sy;
      const chainLen = userSize * 3 + rnd(userSize * 1.5, userSize * 4);
      const tilt = dx !== 0 ? (dx / Math.abs(dx)) * rnd(0.08, 0.3) : rnd(-0.15, 0.15);
      const sweep = PI / 6 + rnd(0, PI / 5);

      const swingPal = [
        [91,130,155],[70,110,145],[120,160,190],
        [200,175,110],[215,190,140],
        [85,108,80],[108,128,90]
      ];
      const c = swingPal[rndi(0, swingPal.length)];
      swingShapes.push({
        x: mx, y: my - chainLen,
        r: chainLen,
        startA: HALF_PI + tilt - sweep / 2,
        sweep,
        weight: 0.7 + (diff / 255) * 2.2,
        cr: c[0], cg: c[1], cb: c[2], alpha: 255
      });
      spawned++;
    }
  }
  prevLeaves = cur;
  prevLeafMotion = motionMap;
}
