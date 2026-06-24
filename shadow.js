// ─── SHADOW ───────────────────────────────────────────────────────────────────
const SHADOW_THRESH = 100;   // luminance ceiling separating shadow from non-shadow
const SHADOW_SAMPLE = 20;   // video pixels between sample points — controls density

let shadowShapes   = [];
let prevShadow     = null;  // kept for setMode reset in sketch.js
let shadowLastT    = -1;
let shadowInitDone = false;

let soot1, soot2;
let sootTypeGrid = null;  // stable per-cell type assignment, built once

function preload() {
  soot1 = loadImage('soot-1.png');
  soot2 = loadImage('soot-2.png');
}

function stepShadow() {
  const video = vidShadow;
  video.loadPixels();
  const stepSize = 20;
  const cols = Math.ceil(video.width  / stepSize);
  const rows = Math.ceil(video.height / stepSize);

  if (!sootTypeGrid || sootTypeGrid.length !== cols * rows) {
    sootTypeGrid = new Uint8Array(cols * rows);
    for (let i = 0; i < sootTypeGrid.length; i++) {
      sootTypeGrid[i] = Math.random() < 0.5 ? 0 : 1;
    }
  }

  for (let x = 0; x < video.width; x += stepSize) {
    for (let y = 0; y < video.height; y += stepSize) {
      const index = (y * video.width + x) * 4;
      const r = video.pixels[index];
      const g = video.pixels[index + 1];
      const b = video.pixels[index + 2];
      const bright = (r + g + b) / 3;

      if (bright <= SHADOW_THRESH) {
        const cx = Math.floor(x / stepSize);
        const cy = Math.floor(y / stepSize);
        const soot = sootTypeGrid[cy * cols + cx] === 0 ? soot1 : soot2;
        image(soot, x, y, soot.width * 0.12, soot.height * 0.12);
      }
    }
  }
}

