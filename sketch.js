// ─── Config ───────────────────────────────────────────────────────────────────
const SAMPLE    = 8;
const CROP_TOP  = 150;
const MAX_PER_FRAME = { water: 14, shadow: 8, swing: 8 };

// ─── State ────────────────────────────────────────────────────────────────────
let currentMode = 'water';
let vidWater, vidShadow, vidSwing;

let trailStarted = { water: false, shadow: false, swing: false };

let showVideo = false;
let userSens  = 28;
let userSize  = 14;
let refVid;

const VID_SRCS = { water: 'water.MOV', shadow: 'shadow.MOV', swing: 'swing.MOV' };

// ─── Helpers ──────────────────────────────────────────────────────────────────
function hexToRgb(h) {
  return [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
}
function rnd(a, b)  { return a + Math.random() * (b - a); }
function rndi(a, b) { return (a + Math.random() * (b - a)) | 0; }

function partialShuffle(arr) {
  const n = arr.length;
  for (let i = 0; i < Math.min(300, n); i++) {
    const a = rndi(0, n), b = rndi(0, n);
    const t = arr[a]; arr[a] = arr[b]; arr[b] = t;
  }
}

function tickFade(arr, maxTrail, fadeStep, key) {
  if (arr.length <= maxTrail) { trailStarted[key] = false; return; }
  if (!trailStarted[key]) {
    trailStarted[key] = true;
    for (let i = 0; i < arr.length; i++) {
      arr[i].alpha = (i / (arr.length - 1)) * 255;
    }
  }
  for (let i = 0; i < arr.length; i++) arr[i].alpha -= fadeStep;
  let cut = 0;
  while (cut < arr.length && arr[cut].alpha <= 0) cut++;
  if (cut > 0) arr.splice(0, cut);
  if (arr.length > maxTrail * 4) arr.splice(0, arr.length - maxTrail * 4);
}

function polygon(x, y, r, sides) {
  beginShape();
  for (let i = 0; i < sides; i++) {
    const a = TWO_PI * i / sides - HALF_PI;
    vertex(x + cos(a) * r, y + sin(a) * r);
  }
  endShape(CLOSE);
}

// ─── Video helpers ────────────────────────────────────────────────────────────
function makeVid(src) {
  const v = createVideo([src], function() {
    v.size(width, height);
  });
  v.hide();
  v.elt.muted = true;
  v.elt.playsInline = true;
  v.elt.loop = true;
  return v;
}

function playVid(v) { if (v) v.elt.play().catch(() => {}); }
function pauseAllVids() { [vidWater, vidShadow, vidSwing].forEach(v => { if (v) v.elt.pause(); }); }

function activeVid() {
  return { water: vidWater, shadow: vidShadow, swing: vidSwing }[currentMode];
}

function vidRect() {
  return { x: 0, y: 0, w: width, h: height };
}

function updateRefVid(mode) {
  if (!refVid) return;
  refVid.src = VID_SRCS[mode];
  refVid.load();
  refVid.play().catch(() => {});
}

// ─── Setup ────────────────────────────────────────────────────────────────────
function setup() {
  createCanvas(1080/2, 1920/2).parent('stage');
  pixelDensity(1);
  background(0);

  vidWater  = makeVid('water.MOV');
  vidShadow = makeVid('shadow.MOV');
  vidSwing  = makeVid('swing.MOV');

  refVid = document.getElementById('refVid');
  updateRefVid(currentMode);

  vidWater.elt.addEventListener('loadeddata', () => {  if (currentMode === 'water')  playVid(vidWater);  });
  vidShadow.elt.addEventListener('loadeddata', () => { if (currentMode === 'shadow') playVid(vidShadow); });
  vidSwing.elt.addEventListener('loadeddata',  () => { if (currentMode === 'swing')  playVid(vidSwing);  });
  playVid(activeVid());

  document.getElementById('clearBtn').addEventListener('click', () => {
    ({ water: waterShapes, shadow: shadowShapes, swing: swingShapes })[currentMode].length = 0;
    trailStarted[currentMode] = false;
    updateCount();
  });
  document.getElementById('toggleVid').addEventListener('click', e => {
    showVideo = !showVideo;
    e.target.textContent = showVideo ? 'Hide video' : 'Show video';
  });
  document.getElementById('saveBtn').addEventListener('click', () => saveCanvas('nature-study', 'png'));
  document.getElementById('sens').addEventListener('input', e => { userSens = +e.target.value; });
  document.getElementById('size').addEventListener('input', e => { userSize = +e.target.value; });
  document.querySelectorAll('.mode-tab').forEach(btn => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });
}

function setMode(m) {
  pauseAllVids();
  prevWater = prevShadow = prevLeaves = prevLeafMotion = null;
  currentMode = m;
  playVid(activeVid());
  updateRefVid(m);
  document.querySelectorAll('.mode-tab').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  updateCount();
}

// ─── Draw ─────────────────────────────────────────────────────────────────────
function draw() {
  const av = activeVid();
  background(0);
  if (showVideo && av && av.elt.readyState >= 2) {
    const r = vidRect();
    image(av, r.x, r.y, r.w, r.h);
  } else {
    background(243, 239, 230);
  }
  if (currentMode === 'water')  stepWater();
  if (currentMode === 'shadow') stepShadow();
  if (currentMode === 'swing')  stepSwing();
  if (frameCount % 6 === 0) updateCount();
}

// ─── Count ────────────────────────────────────────────────────────────────────
function updateCount() {
  const el = document.getElementById('count');
  if (!el) return;
  const n = ({ water: waterShapes, shadow: shadowShapes, swing: swingShapes })[currentMode].length;
  const label = ({ water: 'circles', shadow: 'shapes', swing: 'arcs' })[currentMode];
  el.textContent = `${n} ${label}`;
}
