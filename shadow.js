// ─── SHADOW ───────────────────────────────────────────────────────────────────
const SHADOW_THRESH = 120;   // luminance ceiling separating shadow from non-shadow
const SHADOW_SAMPLE = 20;   // video pixels between sample points — controls density

let shadowShapes   = [];
let prevShadow     = null;  // kept for setMode reset in sketch.js
let shadowLastT    = -1;
let shadowInitDone = false;

let soot1, soot2;
let sootTypeGrid = null;
let smoothGrid   = null;

function preload() {
  soot1 = loadImage('soot-1.png');
  soot2 = loadImage('soot-2.png');
}

function stepShadow() {
  const video = vidShadow;
  video.loadPixels();
  const stepSize = 20;
  const cols = Math.ceil(video.width  / stepSize);
  const rows = Math.ceil(video.height / stepSize+8);

  const total = cols * rows;

  if (!sootTypeGrid || sootTypeGrid.length !== total) {
    sootTypeGrid = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      sootTypeGrid[i] = Math.random() < 0.5 ? 0 : 1;
    }
  }
  if (!smoothGrid || smoothGrid.length !== total) {
    smoothGrid = new Array(total).fill(255);
  }

  for (let x = 0; x < video.width; x += stepSize) {
    const cx = floor(x / stepSize);
    for (let y = 0; y < video.height; y += stepSize+8) {
      const cy  = floor(y / stepSize+8);
      const idx = cy * cols + cx;
      const i4  = (y * video.width + x) * 4;

      const bright = (video.pixels[i4] + video.pixels[i4 + 1] + video.pixels[i4 + 2]) / 3;
      smoothGrid[idx] = lerp(smoothGrid[idx], bright, 0.08);

      if (smoothGrid[idx] <= SHADOW_THRESH) {
        const soot = sootTypeGrid[idx] === 0 ? soot1 : soot2;
        const t  = frameCount*0.1;

        const ox = map(noise(cx * 0.3, cy * 0.3, t),       0, 1, -4, 4);
        const oy = map(noise(cx * 0.3 + 100, cy * 0.3 + 100, t), 0, 1, -4, 4);
        image(soot, x + ox, y + oy, soot.width * 0.12, soot.height * 0.12);

      }
    }
  }
}

