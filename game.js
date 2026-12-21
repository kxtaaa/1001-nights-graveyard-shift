import * as THREE from 'three';
import { buildRestaurant, decalTextures, HALL } from './src/world.js';
import {
  createCustomer, createBoss, createChef, createPlatterView, createFistsView, createDishModel,
} from './src/models.js';

/* ============================================================
   1001 NIGHTS — DINNER RUSH
   First-person restaurant service game. Load a nine-plate platter,
   read the bubbles, top every dish correctly, survive the boss,
   or press F to go postal with bare fists.
   ============================================================ */

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;

function angleLerp(a, b, t) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const SERVED_TARGET = 18;
const MAX_WALKOUTS = 5;
const PLATTER_MAX = 9;
const PLAYER_RADIUS = 0.38;
const WALK_SPEED = 5.6;
const SPRINT_SPEED = 7.3;
const EYE = 1.62;
const PREP_RADIUS = 2.55;
const SERVE_RADIUS = 3.5;
const PUNCH_RANGE = 2.6;
const PUNCH_ARC = Math.cos(0.78);
const BEST_KEY = 'nights1001.rush.best';
const SOUND_KEY = 'nights1001.sound';

const GARNISH_NAMES = { honey: 'Honey Garlic', teriyaki: 'Teriyaki', bonito: 'Bonito Flakes', seaweed: 'Seaweed' };
const GARNISH_KEYS = ['honey', 'teriyaki', 'bonito', 'seaweed'];
const GARNISH_SHORT = { honey: 'HONEY', teriyaki: 'TERIYAKI', bonito: 'BONITO', seaweed: 'SEAWEED', sesame: 'SESAME', sauce: 'SAUCE', cup: 'CUP', bowl: 'BOWL' };
const DISHES = {
  takoyaki: { name: 'Takoyaki', short: 'TAKO', fixed: null, sub: 'Pick 2 garnishes' },
  general: { name: 'General Tao', short: 'GEN TAO', fixed: ['sesame'], sub: 'Sesame seeds' },
  popcorn: { name: 'Popcorn Chicken', short: 'POPCORN', fixed: ['honey'], sub: 'Honey garlic' },
  tempura: { name: 'Shrimp Tempura', short: 'TEMPURA', fixed: ['sauce'], sub: 'Tempura sauce' },
  seaweed: { name: 'Seaweed Salad', short: 'SEAWEED', fixed: ['cup'], sub: 'Tiny cup' },
  kimchi: { name: 'Kimchi', short: 'KIMCHI', fixed: ['cup'], sub: 'Tiny cup' },
  miso: { name: 'Miso Soup', short: 'MISO', fixed: ['bowl'], sub: 'Bowl' },
};
const DISH_ORDER = ['takoyaki', 'general', 'popcorn', 'tempura', 'seaweed', 'kimchi', 'miso'];
const ORDER_BAG_BASE = ['takoyaki', 'takoyaki', 'general', 'general', 'popcorn', 'popcorn', 'tempura', 'seaweed', 'kimchi', 'miso'];

function orderKey(dish, garnishes) {
  return dish + '|' + [...garnishes].sort().join('+');
}
function orderSubtitle(dish, garnishes) {
  return dish === 'takoyaki' ? garnishes.map((g) => GARNISH_NAMES[g]).join(' + ') : DISHES[dish].sub;
}
function slotGarnish(dish, garnishes) {
  if (dish === 'takoyaki') return garnishes.map((g) => GARNISH_SHORT[g]).join('+');
  return GARNISH_SHORT[garnishes[0]] || '';
}

function loadBest() {
  try { return Math.max(0, parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0); } catch { return 0; }
}

/* ---------- DOM ---------- */

const ui = {
  stage: $('stage'), canvas: $('game'), hud: $('hud'),
  goreOverlay: $('goreOverlay'), postalOverlay: $('postalOverlay'), flashOverlay: $('flashOverlay'),
  bubbles: $('bubbles'), popups: $('popups'),
  bossShout: $('bossShout'), bossShoutText: $('bossShoutText'),
  servedCount: $('servedCount'), servedGoal: $('servedGoal'),
  walkoutCount: $('walkoutCount'), walkoutGoal: $('walkoutGoal'), scoreValue: $('scoreValue'),
  statWalkout: document.querySelector('.stat-walkout'),
  crosshair: $('crosshair'), hitmarker: $('hitmarker'),
  platterPanel: $('platterPanel'), platterCount: $('platterCount'), platterSlots: $('platterSlots'),
  modeLabel: $('modeLabel'), modeStatus: $('modeStatus'), modeName: $('modeName'), targetCount: $('targetCount'),
  toast: $('toast'), interact: $('interactPrompt'), promptText: $('promptText'),
  keyHint: $('keyHint'), postalBanner: $('postalBanner'),
  prepPanel: $('prepPanel'), prepClose: $('prepClose'), prepPlatter: $('prepPlatter'), prepCount: $('prepCount'),
  prepDump: $('prepDump'), dishGrid: $('dishGrid'), garnishRow: $('garnishRow'), prepOrders: $('prepOrders'),
  startScreen: $('startScreen'), pauseScreen: $('pauseScreen'), endScreen: $('endScreen'),
  startBtn: $('startBtn'), resumeBtn: $('resumeBtn'), restartBtn: $('restartBtn'), againBtn: $('againBtn'),
  pauseBtn: $('pauseBtn'), soundBtn: $('soundBtn'), lockHelper: $('lockHelper'),
  endEyebrow: $('endEyebrow'), endTitle: $('endTitle'), endCopy: $('endCopy'), bossVerdict: $('bossVerdict'),
  finalLabel: [1, 2, 3, 4].map((i) => $('finalLabel' + i)),
  finalValue: [1, 2, 3, 4].map((i) => $('finalValue' + i)),
  bestLine: $('bestLine'),
};

const setText = (el, v) => { if (el && el.textContent !== String(v)) el.textContent = String(v); };

/* ============================================================
   AUDIO — tiny Web Audio synth, no files
   ============================================================ */

let actx = null;
let master = null;
let soundOn = true;
try { soundOn = localStorage.getItem(SOUND_KEY) !== 'off'; } catch { /* ignore */ }
let roomTone = null;

// Background music: "Minyo San Kyoku" by Doug Maxwell / Zac Zinger
// (YouTube Audio Library, free to use). Loops for the whole shift.
const bgm = new Audio('assets/minyo-san-kyoku.m4a');
bgm.loop = true;
bgm.preload = 'auto';
bgm.volume = 0.38;
bgm.muted = !soundOn;

function startBgm() {
  bgm.muted = !soundOn;
  if (bgm.paused) bgm.play().catch(() => {});
}

function ensureAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      actx = new AC();
      master = actx.createGain();
      master.gain.value = soundOn ? 0.85 : 0;
      master.connect(actx.destination);
    } catch { actx = null; master = null; return null; }
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}

function tone({ freq, to = freq, dur = 0.12, type = 'sine', vol = 0.1, delay = 0, attack = 0.006 }) {
  const a = ensureAudio();
  if (!a || !soundOn) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.12, vol = 0.08, freq = 1000, q = 0.8, type = 'bandpass', delay = 0, sweepTo = null, attack = 0.004 }) {
  const a = ensureAudio();
  if (!a || !soundOn) return;
  const t0 = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf;
  const filt = a.createBiquadFilter(); filt.type = type; filt.Q.value = q;
  filt.frequency.setValueAtTime(freq, t0);
  if (sweepTo) filt.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filt); filt.connect(g); g.connect(master);
  src.start(t0); src.stop(t0 + dur + 0.04);
}

function startRoomTone() {
  const a = ensureAudio();
  if (!a || roomTone) return;
  try {
    const len = Math.floor(a.sampleRate * 2.2);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2;
    }
    const src = a.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = a.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 200;
    const g = a.createGain(); g.gain.value = 0.13;
    src.connect(filt); filt.connect(g); g.connect(master); src.start();
    const hum = a.createOscillator(); hum.type = 'sine'; hum.frequency.value = 52;
    const hg = a.createGain(); hg.gain.value = 0.016;
    hum.connect(hg); hg.connect(master); hum.start();
    roomTone = { src, hum };
  } catch { /* ignore */ }
}

const sfx = {
  click() { tone({ freq: 520, to: 440, dur: 0.06, type: 'triangle', vol: 0.06 }); },
  plate() {
    tone({ freq: 880, to: 1320, dur: 0.07, type: 'triangle', vol: 0.07 });
    noise({ dur: 0.05, vol: 0.035, freq: 3200, q: 1, type: 'bandpass', delay: 0.01 });
  },
  garnish() { tone({ freq: 660, to: 880, dur: 0.055, type: 'sine', vol: 0.055 }); },
  denied() {
    tone({ freq: 170, to: 120, dur: 0.14, type: 'square', vol: 0.07 });
    tone({ freq: 130, to: 95, dur: 0.16, type: 'sawtooth', vol: 0.04, delay: 0.03 });
  },
  serve() {
    [660, 880, 1175].forEach((f, i) => tone({ freq: f, dur: 0.15, type: 'triangle', vol: 0.085, delay: i * 0.055 }));
    tone({ freq: 1568, to: 1976, dur: 0.14, type: 'triangle', vol: 0.06, delay: 0.18 });
  },
  walkout() {
    tone({ freq: 420, to: 150, dur: 0.34, type: 'sawtooth', vol: 0.11 });
    tone({ freq: 210, to: 90, dur: 0.36, type: 'square', vol: 0.045, delay: 0.05 });
  },
  bossYell() {
    tone({ freq: 95, to: 60, dur: 0.3, type: 'sawtooth', vol: 0.1 });
    tone({ freq: 140, to: 84, dur: 0.24, type: 'square', vol: 0.032, delay: 0.02 });
  },
  postalStart() {
    tone({ freq: 70, to: 190, dur: 0.55, type: 'sawtooth', vol: 0.22 });
    noise({ dur: 0.7, vol: 0.2, freq: 260, q: 0.6, type: 'lowpass', sweepTo: 2800 });
    tone({ freq: 55, to: 40, dur: 0.85, type: 'sine', vol: 0.22, delay: 0.08 });
  },
  whoosh() {
    noise({ dur: 0.14, vol: 0.11, freq: 950, q: 0.6, type: 'bandpass', sweepTo: 220 });
    tone({ freq: 190, to: 70, dur: 0.12, type: 'sine', vol: 0.05 });
  },
  punchHit(big) {
    noise({ dur: 0.1, vol: big ? 0.22 : 0.15, freq: 700, q: 0.7, type: 'lowpass', sweepTo: 150 });
    tone({ freq: big ? 180 : 230, to: 55, dur: 0.15, type: 'triangle', vol: big ? 0.19 : 0.13 });
    noise({ dur: 0.07, vol: 0.085, freq: 2400, q: 0.9, type: 'bandpass', delay: 0.02 });
  },
  gore() {
    noise({ dur: 0.34, vol: 0.26, freq: 1600, q: 0.6, type: 'bandpass', sweepTo: 180 });
    noise({ dur: 0.26, vol: 0.22, freq: 260, q: 0.7, type: 'lowpass', sweepTo: 70 });
    tone({ freq: 120, to: 34, dur: 0.46, type: 'sawtooth', vol: 0.2 });
    tone({ freq: 60, to: 28, dur: 0.5, type: 'sine', vol: 0.24, delay: 0.03 });
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, dur: 0.28, type: 'triangle', vol: 0.095, delay: i * 0.11 }));
    noise({ dur: 0.5, vol: 0.05, freq: 5200, q: 0.5, type: 'highpass', delay: 0.15 });
  },
  fired() {
    [330, 294, 262, 196].forEach((f, i) => tone({ freq: f, to: f * 0.94, dur: 0.34, type: 'sawtooth', vol: 0.085, delay: i * 0.2 }));
    noise({ dur: 0.4, vol: 0.08, freq: 300, q: 0.6, type: 'lowpass', delay: 0.62 });
  },
};

/* ============================================================
   RENDERER, SCENES, RESTAURANT
   ============================================================ */

const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.autoClear = false;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090706);
scene.fog = new THREE.FogExp2(0x150d0a, 0.011);

const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.05, 80);
camera.rotation.order = 'YXZ';
scene.add(camera);

const world = buildRestaurant(scene);

const viewScene = new THREE.Scene();
const viewCam = new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10);
viewScene.add(new THREE.HemisphereLight(0xffe2c2, 0x1c1210, 1.7));
const viewFill = new THREE.PointLight(0xffd0a0, 3.2, 6, 2);
viewFill.position.set(0.85, 0.5, 0.7);
viewScene.add(viewFill);
const keyLight = new THREE.DirectionalLight(0xffd6aa, 2.8);
keyLight.position.set(1.2, 2.0, 1.4);
viewScene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0xff5a25, 1.5);
rimLight.position.set(-2.0, 0.6, -1.2);
viewScene.add(rimLight);

const platterView = createPlatterView();
viewScene.add(platterView);
const PLATTER_BASE = new THREE.Vector3(0.02, -0.36, -0.84);
platterView.position.copy(PLATTER_BASE);
platterView.rotation.set(1.04, 0, 0);
platterView.scale.setScalar(0.92);
platterView.visible = false;

const fistsView = createFistsView();
fistsView.scale.setScalar(1.06);
viewScene.add(fistsView);
fistsView.visible = false;

/* ---------- full-screen overlays ---------- */

function makeBloodOverlay() {
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 720;
  const x = c.getContext('2d');
  const cols = ['rgba(116,10,8,.94)', 'rgba(164,20,14,.9)', 'rgba(64,4,4,.95)', 'rgba(206,34,24,.84)'];
  for (let i = 0; i < 40; i++) {
    const side = Math.floor(Math.random() * 4);
    let px, py;
    if (side === 0) { px = rand(0, 1280); py = rand(-10, 140); }
    else if (side === 1) { px = rand(0, 1280); py = rand(580, 730); }
    else if (side === 2) { px = rand(-10, 190); py = rand(0, 720); }
    else { px = rand(1090, 1290); py = rand(0, 720); }
    const r = rand(18, 78);
    x.fillStyle = pick(cols);
    for (let k = 0; k < 5; k++) {
      x.beginPath();
      x.ellipse(px + rand(-r, r), py + rand(-r, r) * 0.7, r * rand(0.3, 0.9), r * rand(0.25, 0.8), rand(TAU), 0, TAU);
      x.fill();
    }
    for (let k = 0; k < 10; k++) {
      const a = rand(TAU), d = r * rand(1.1, 2.8);
      x.beginPath();
      x.arc(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.75, rand(1.5, r * 0.2), 0, TAU);
      x.fill();
    }
  }
  return c.toDataURL('image/png');
}
const bloodOverlayURL = makeBloodOverlay();
ui.goreOverlay.style.backgroundImage = `url(${bloodOverlayURL})`;
let goreFadeTimer = 0;
function flashGore(strength, dur = 1.0) {
  ui.goreOverlay.style.transitionDuration = '0.04s';
  ui.goreOverlay.style.opacity = String(clamp(strength, 0, 1));
  clearTimeout(goreFadeTimer);
  goreFadeTimer = setTimeout(() => {
    ui.goreOverlay.style.transitionDuration = `${dur}s`;
    ui.goreOverlay.style.opacity = '0';
  }, 80);
}
function flashScreen(strength, color = '#fff3d6', dur = 0.25) {
  ui.flashOverlay.style.background = `radial-gradient(circle at center, ${color}, transparent 72%)`;
  ui.flashOverlay.style.transitionDuration = '0.03s';
  ui.flashOverlay.style.opacity = String(clamp(strength, 0, 1));
  setTimeout(() => { ui.flashOverlay.style.transitionDuration = `${dur}s`; ui.flashOverlay.style.opacity = '0'; }, 45);
}

/* ============================================================
   COLLISION + PATHFINDING
   ============================================================ */

const COL = world.colliders;

function hitsWorld(x, z, r) {
  if (x < HALL.minX + r + 0.18 || x > HALL.maxX - r - 0.18 || z < HALL.minZ + r + 0.18 || z > HALL.maxZ - r - 0.18) return true;
  for (let i = 0; i < COL.length; i++) {
    const c = COL[i];
    if (c.type === 'circle') {
      const dx = x - c.x, dz = z - c.z, rr = r + c.r;
      if (dx * dx + dz * dz < rr * rr) return true;
    } else {
      const nx = Math.max(c.x0, Math.min(c.x1, x));
      const nz = Math.max(c.z0, Math.min(c.z1, z));
      const dx = x - nx, dz = z - nz;
      if (dx * dx + dz * dz < r * r) return true;
    }
  }
  return false;
}

function resolveCircle(pos, r) {
  for (let it = 0; it < 2; it++) {
    pos.x = clamp(pos.x, HALL.minX + r + 0.18, HALL.maxX - r - 0.18);
    pos.z = clamp(pos.z, HALL.minZ + r + 0.18, HALL.maxZ - r - 0.18);
    for (let i = 0; i < COL.length; i++) {
      const c = COL[i];
      if (c.type === 'circle') {
        let dx = pos.x - c.x, dz = pos.z - c.z;
        const rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.0001;
          if (d2 < 0.00001) { dx = d > 0 ? dx : 1; dz = 0; }
          pos.x = c.x + (dx / d) * rr;
          pos.z = c.z + (dz / d) * rr;
        }
      } else {
        const nx = clamp(pos.x, c.x0, c.x1), nz = clamp(pos.z, c.z0, c.z1);
        const dx = pos.x - nx, dz = pos.z - nz, d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 0.000001) {
            const d = Math.sqrt(d2);
            pos.x = nx + (dx / d) * r;
            pos.z = nz + (dz / d) * r;
          } else {
            const dl = pos.x - c.x0, dr = c.x1 - pos.x, dn = pos.z - c.z0, df = c.z1 - pos.z;
            const m = Math.min(dl, dr, dn, df);
            if (m === dl) pos.x = c.x0 - r;
            else if (m === dr) pos.x = c.x1 + r;
            else if (m === dn) pos.z = c.z0 - r;
            else pos.z = c.z1 + r;
          }
        }
      }
    }
  }
}

function moveEntity(pos, dx, dz, r) {
  pos.x += dx; pos.z += dz;
  resolveCircle(pos, r);
}

const GRID = { cell: 0.42, x0: -10.5, z0: -11.5, cols: 50, rows: 54 };
const GN = GRID.cols * GRID.rows;
const gBlocked = new Uint8Array(GN);
const walkable = [];
const cellX = (i) => GRID.x0 + (i + 0.5) * GRID.cell;
const cellZ = (j) => GRID.z0 + (j + 0.5) * GRID.cell;
for (let j = 0; j < GRID.rows; j++) {
  for (let i = 0; i < GRID.cols; i++) {
    const x = cellX(i), z = cellZ(j);
    if (hitsWorld(x, z, 0.34)) gBlocked[j * GRID.cols + i] = 1;
    else walkable.push(j * GRID.cols + i);
  }
}
function cellOf(x, z) {
  const i = clamp(Math.floor((x - GRID.x0) / GRID.cell), 0, GRID.cols - 1);
  const j = clamp(Math.floor((z - GRID.z0) / GRID.cell), 0, GRID.rows - 1);
  return { i, j };
}
function nearestWalkable(x, z) {
  const { i, j } = cellOf(x, z);
  if (!gBlocked[j * GRID.cols + i]) return { x: cellX(i), z: cellZ(j) };
  let best = null, bd = Infinity;
  for (let rad = 1; rad <= 12 && !best; rad++) {
    for (let dj = -rad; dj <= rad; dj++) {
      for (let di = -rad; di <= rad; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= GRID.cols || nj >= GRID.rows) continue;
        if (gBlocked[nj * GRID.cols + ni]) continue;
        const cx = cellX(ni), cz = cellZ(nj);
        const d = (cx - x) ** 2 + (cz - z) ** 2;
        if (d < bd) { bd = d; best = { x: cx, z: cz }; }
      }
    }
  }
  return best || { x: 0.4, z: 0.2 };
}
function lineWalkable(x1, z1, x2, z2, r = 0.31) {
  const dx = x2 - x1, dz = z2 - z1, dist = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(dist / 0.18));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    if (hitsWorld(x1 + dx * t, z1 + dz * t, r)) return false;
  }
  return true;
}
class MinHeap {
  constructor() { this.a = []; }
  push(f, v) {
    const a = this.a; a.push([f, v]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}
const A_STAR_S = { g: new Float32Array(GN), came: new Int32Array(GN), closed: new Uint8Array(GN) };
function findPath(sx, sz, tx, tz, clearance = 0.31) {
  const s = nearestWalkable(sx, sz), t = nearestWalkable(tx, tz);
  const si = cellOf(s.x, s.z), ti = cellOf(t.x, t.z);
  const start = si.j * GRID.cols + si.i, goal = ti.j * GRID.cols + ti.i;
  if (start === goal) return [{ x: t.x, z: t.z }];
  const { g, came, closed } = A_STAR_S;
  g.fill(Infinity); came.fill(-1); closed.fill(0);
  const heap = new MinHeap();
  const goalI = ti.i, goalJ = ti.j;
  const h = (idx) => {
    const i = idx % GRID.cols, j = (idx / GRID.cols) | 0;
    const di = Math.abs(i - goalI), dj = Math.abs(j - goalJ);
    return Math.max(di, dj) + 0.4142 * Math.min(di, dj);
  };
  g[start] = 0; heap.push(h(start), start);
  let found = false, guard = 0;
  while (heap.size && guard++ < 12000) {
    const [, cur] = heap.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goal) { found = true; break; }
    const ci = cur % GRID.cols, cj = (cur / GRID.cols) | 0;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= GRID.cols || nj >= GRID.rows) continue;
        const nidx = nj * GRID.cols + ni;
        if (gBlocked[nidx] || closed[nidx]) continue;
        if (di && dj && (gBlocked[cj * GRID.cols + ni] || gBlocked[nj * GRID.cols + ci])) continue;
        const step = di && dj ? 1.4142 : 1;
        const ng = g[cur] + step;
        if (ng < g[nidx]) { g[nidx] = ng; came[nidx] = cur; heap.push(ng + h(nidx), nidx); }
      }
    }
  }
  if (!found) return [];
  const cells = [];
  for (let c = goal; c !== -1; c = came[c]) cells.push(c);
  cells.reverse();
  const pts = cells.slice(1).map((c) => ({ x: cellX(c % GRID.cols), z: cellZ((c / GRID.cols) | 0) }));
  if (!pts.length) pts.push({ x: t.x, z: t.z });
  else pts[pts.length - 1] = { x: t.x, z: t.z };
  const out = [];
  let cur = { x: sx, z: sz }, idx = 0;
  while (idx < pts.length) {
    let far = idx;
    for (let j = pts.length - 1; j > idx; j--) {
      if (lineWalkable(cur.x, cur.z, pts[j].x, pts[j].z, clearance)) { far = j; break; }
    }
    out.push(pts[far]); cur = pts[far]; idx = far + 1;
  }
  return out;
}

/* ============================================================
   DECALS, GIBS, GORE
   ============================================================ */

const gm = (color, rough = 0.7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const decalGeo = new THREE.PlaneGeometry(1, 1);
const decalMat = new THREE.MeshBasicMaterial({ map: decalTextures.blood, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const floorDecals = [];
let decalSeq = 0;
function addFloorDecal(x, z, scale = 1, rot = Math.random() * TAU) {
  if (floorDecals.length >= 85) {
    const old = floorDecals.shift();
    scene.remove(old.mesh);
  }
  const m = new THREE.Mesh(decalGeo, decalMat);
  m.rotation.set(-Math.PI / 2, 0, rot);
  m.position.set(clamp(x, -10.5, 10.5), 0.021 + (decalSeq++ % 12) * 0.0007, clamp(z, -11.5, 11.5));
  m.scale.set(scale * rand(0.85, 1.15), scale * rand(0.85, 1.15), 1);
  m.renderOrder = 1;
  scene.add(m);
  floorDecals.push({ mesh: m });
}

const GM = {
  blood: [gm(0xa71610, 0.42), gm(0x7e0c09, 0.5), gm(0xd33625, 0.4), gm(0x590707, 0.5)],
  bone: gm(0xefe6ce, 0.6),
  eye: gm(0xf4f0df, 0.35),
  tooth: gm(0xf0ead6, 0.45),
};
const GG = {
  chunk: new THREE.IcosahedronGeometry(0.075, 0),
  blob: new THREE.SphereGeometry(0.06, 7, 5),
  shard: new THREE.BoxGeometry(0.1, 0.03, 0.05),
  bone: new THREE.BoxGeometry(0.16, 0.035, 0.04),
  limb: new THREE.CapsuleGeometry(0.045, 0.16, 3, 6),
  eye: new THREE.SphereGeometry(0.055, 8, 6),
  tooth: new THREE.BoxGeometry(0.025, 0.04, 0.02),
  drop: new THREE.SphereGeometry(0.032, 6, 4),
};
const gibs = [];
const MAX_GIBS = 260;
function addGib(geo, mat, x, y, z, vx, vy, vz, life, scale = 1, rest = 0.06) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.setScalar(scale);
  m.rotation.set(rand(TAU), rand(TAU), rand(TAU));
  scene.add(m);
  gibs.push({
    mesh: m, vx, vy, vz, life, age: 0, bounces: 0, settled: false, rest, sn: rand(0.5, 1.5),
    spinX: rand(-11, 11), spinY: rand(-11, 11), spinZ: rand(-11, 11),
  });
  while (gibs.length > MAX_GIBS) {
    const old = gibs.shift();
    scene.remove(old.mesh);
  }
}
function spawnGore(x, y, z, nx, nz, count, clothColor = 0x4a4d55, big = false) {
  const clothMat = clothColor instanceof THREE.Material ? clothColor : gm(clothColor, 0.85);
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    let geo, mat, scale = rand(0.7, 1.5);
    if (r < 0.62) { geo = Math.random() < 0.55 ? GG.chunk : GG.blob; mat = pick(GM.blood); }
    else if (r < 0.7) { geo = Math.random() < 0.5 ? GG.limb : GG.bone; mat = Math.random() < 0.5 ? clothMat : GM.bone; scale = rand(0.8, 1.25); }
    else if (r < 0.79) { geo = GG.eye; mat = GM.eye; scale = rand(0.65, 1.0); }
    else if (r < 0.88) { geo = Math.random() < 0.5 ? GG.tooth : GG.bone; mat = Math.random() < 0.5 ? GM.tooth : GM.bone; scale = rand(0.75, 1.15); }
    else if (r < 0.96) { geo = GG.shard; mat = clothMat; scale = rand(0.8, 1.5); }
    else { geo = GG.blob; mat = pick(GM.blood); scale = rand(1.7, 2.6); }
    const sp = big ? 1.3 : 1;
    addGib(geo, mat, x + rand(-0.22, 0.22), Math.max(0.16, y + rand(-0.3, 0.35)), z + rand(-0.22, 0.22),
      nx * rand(1.0, 4.8) * sp + rand(-2.7, 2.7), rand(1.2, 4.6) * sp, nz * rand(1.0, 4.8) * sp + rand(-2.7, 2.7),
      rand(4.5, 8.5), scale, 0.05 * scale + 0.015);
  }
}
function spawnBloodSpray(x, y, z, nx, nz, count) {
  for (let i = 0; i < count; i++) {
    addGib(GG.drop, pick(GM.blood), x + rand(-0.15, 0.15), y + rand(-0.2, 0.25), z + rand(-0.15, 0.15),
      nx * rand(0.6, 2.8) + rand(-1.8, 1.8), rand(0.8, 3.2), nz * rand(0.6, 2.8) + rand(-1.8, 1.8),
      rand(0.7, 1.5), rand(0.4, 0.9), 0.022);
  }
}
function updateGibs(dt) {
  for (let i = gibs.length - 1; i >= 0; i--) {
    const g = gibs[i];
    g.age += dt;
    if (!g.settled) {
      g.vy -= 12 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.position.z += g.vz * dt;
      g.mesh.rotation.x += g.spinX * dt;
      g.mesh.rotation.y += g.spinY * dt;
      g.mesh.rotation.z += g.spinZ * dt;
      if (g.mesh.position.y < g.rest) {
        g.mesh.position.y = g.rest;
        if (g.vy < -1.1 && g.bounces < 2) {
          g.vy *= -0.36; g.vx *= 0.68; g.vz *= 0.68; g.bounces++;
        } else {
          g.settled = true; g.vx = g.vy = g.vz = 0;
        }
      }
    }
    if (g.age > g.life) {
      scene.remove(g.mesh);
      gibs.splice(i, 1);
    }
  }
}
function clearGore() {
  for (const g of gibs) scene.remove(g.mesh);
  gibs.length = 0;
  for (const d of floorDecals) scene.remove(d.mesh);
  floorDecals.length = 0;
}

/* ============================================================
   STATE + SEATS + BUBBLES
   ============================================================ */

const roundSeat = (cx, cz, ang, table) => {
  const s = Math.sin(ang), c = Math.cos(ang);
  return { x: cx + s * 1.07, z: cz + c * 1.07, ry: Math.atan2(-s, -c), table };
};
const rectSeat = (cx, cz, rot, lx, lz, table) => {
  const c = Math.cos(rot), s = Math.sin(rot);
  const ox = lx * c + lz * s, oz = -lx * s + lz * c;
  return { x: cx + ox, z: cz + oz, ry: Math.atan2(-lx, -lz) + rot, table };
};

// 1001 Nuits layout: three booth nooks on the west banquette wall
// (two seats each) and two centre tables inside the room (two seats each).
const SEAT_DEFS = [
  { x: -10.34, z: -4.9, ry: Math.PI / 2, table: 'TABLE 1' },   // booth 1, wall bench
  { x: -8.3, z: -4.9, ry: -Math.PI / 2, table: 'TABLE 1' },    // booth 1, inner bench
  { x: -10.34, z: -2.7, ry: Math.PI / 2, table: 'TABLE 2' },   // booth 2, wall bench
  { x: -8.3, z: -2.7, ry: -Math.PI / 2, table: 'TABLE 2' },    // booth 2, inner bench
  { x: -10.34, z: -0.5, ry: Math.PI / 2, table: 'TABLE 3' },   // booth 3, wall bench
  { x: -8.3, z: -0.5, ry: -Math.PI / 2, table: 'TABLE 3' },    // booth 3, inner bench
  rectSeat(-3.3, -2.0, 0.15, -0.6, 0.97, 'TABLE 4'),           // centre 6-seat, north side
  rectSeat(-3.3, -2.0, 0.15, 0.6, -0.97, 'TABLE 4'),           // centre 6-seat, south side
  rectSeat(2.2, 0.5, -0.08, -0.6, 0.97, 'TABLE 5'),            // centre 6-seat by the bar
  rectSeat(2.2, 0.5, -0.08, 0.6, -0.97, 'TABLE 5'),
];

// Boss walk loop: kitchen front, north aisle, west booth aisle, south aisle,
// east aisle beside the bar, then back to the kitchen.
const BOSS_PATROL = [
  [4.4, -8.0], [0.2, -9.3], [-6.2, -9.2], [-6.35, -4.0], [-6.3, 2.5],
  [-6.1, 6.2], [-4.6, 9.2], [0.2, 9.2], [4.9, 9.0], [6.5, 6.0],
  [6.45, 1.0], [6.4, -4.4], [5.4, -8.2],
];
const BOSS_LINES = [
  'You too slow!!',
  'Hadi Lashkar and Sarah I cannot let you work together again.',
  'Why the fuck u asking me?',
  'Figure it out',
  'Then dont fack up.',
  'MOVE IT!! TABLES ARE WAITING!!',
  'I WANT PLATES FLYING, NOT FEET DRAGGING!!',
  "IF ONE MORE TABLE WALKS OUT, I'M TAKING IT OUT OF YOUR PAY!!",
];
const CHEF_LINES = [
  'BLORP SNIB NORB GLOOP—', 'WOBBA FLIP FLOOP!!', 'KZZT YABBA SNOOT??', 'HNNNGH CHOPPY CHOPPA—',
  'GLOBBLE WOBBLE BIBBIDY—', 'SNORF KLONK PLOP PLOP—', 'WAAAH MAMBO NUM-NUM—', 'BRRRR DINGLE DONGLE??',
  'FIZZLE WIZZLE BOP—', 'MUNCH MUNCH FLIBBERT—', 'SKIB SKIB SKOODLE—', 'WOMP WOMP GULP GULP—',
];

let state = 'title';
let elapsedReal = 0, elapsed = 0, lastTs = performance.now();
const player = { pos: new THREE.Vector3(6.2, 0, -8.7), yaw: -0.76, pitch: -0.02, bob: 0, moveAmt: 0 };
const keys = new Set();
let attackHeld = false, attackKeyHeld = false;
let customers = [], boss = null, chef = null, bag = [], bagIdx = 0;
let platter = [], platterModels = [], takoSel = [], prepOpen = false;
let served = 0, walkouts = 0, score = 0, combo = 0, comboTimer = 0, bestCombo = 1;
let best = loadBest();
let postal = false, postalBannerT = 0, totalTargets = 0, deadTargets = 0, hitStreak = 0;
let punchCd = 0, punchT = 0, punchDur = 0.24, punchSide = 1;
let bossShoutT = 0, bossShoutCd = 2.6, bossLineIdx = 0, lastBossLine = '';
let toastT = 0, prepRefreshT = 0, hintT = 14;
let screenShake = 0, viewKick = 0, slowMoT = 0, pendingEndAt = Infinity, endReason = null, endShown = false, gameOver = false;
let nearPrep = false, nearestCustomer = null, promptKey = '';

function toast(text, dur = 1.8, cls = '') {
  ui.toast.className = 'toast ' + cls;
  setText(ui.toast, text);
  toastT = dur;
  ui.toast.style.animation = 'none';
  void ui.toast.offsetWidth;
  ui.toast.style.animation = '';
}

function popup(text, x, y, z, cls = '') {
  const v = new THREE.Vector3(x, y, z);
  const to = v.clone().sub(camera.position);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  if (to.dot(dir) < 0.2) return;
  v.project(camera);
  if (Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.15) return;
  const w = ui.stage.clientWidth, h = ui.stage.clientHeight;
  const el = document.createElement('div');
  el.className = 'popup ' + cls;
  el.textContent = text;
  el.style.left = `${((v.x * 0.5 + 0.5) * w).toFixed(1)}px`;
  el.style.top = `${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px`;
  ui.popups.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function showHitmarker(isKill) {
  ui.hitmarker.classList.toggle('kill', isKill);
  ui.hitmarker.classList.remove('show');
  void ui.hitmarker.offsetWidth;
  ui.hitmarker.classList.add('show');
}

function bossShout(text, dur = 2.7) {
  setText(ui.bossShoutText, text);
  ui.bossShout.classList.remove('hidden');
  ui.bossShout.style.animation = 'none';
  void ui.bossShout.offsetWidth;
  ui.bossShout.style.animation = '';
  bossShoutT = dur;
  sfx.bossYell();
}
function scheduledBossShout() {
  let line = BOSS_LINES[bossLineIdx % BOSS_LINES.length];
  bossLineIdx++;
  if (line === lastBossLine) { line = BOSS_LINES[bossLineIdx % BOSS_LINES.length]; bossLineIdx++; }
  lastBossLine = line;
  bossShout(line, line.length > 34 ? 3.5 : 2.5);
}

/* ---------- speech bubbles ---------- */

function ensureBubbleEl(ent) {
  if (!ent.bubbleEl) {
    const el = document.createElement('div');
    ui.bubbles.appendChild(el);
    ent.bubbleEl = el;
  }
  return ent.bubbleEl;
}
function showCustomerOrder(c) {
  const el = ensureBubbleEl(c);
  const o = c.order;
  el.className = 'bubble';
  el.innerHTML = `<div class="bubble-table">${c.def.table}</div><div class="dish-name">${DISHES[o.dish].name}</div><div class="dish-garn">${orderSubtitle(o.dish, o.garnishes)}</div><div class="patience"><div class="patience-fill"></div></div>`;
  el.style.display = '';
  el.style.visibility = 'hidden';
  c.bubbleFill = el.querySelector('.patience-fill');
}
function showServedBubble(c, points) {
  const el = ensureBubbleEl(c);
  el.className = 'bubble served';
  el.innerHTML = `<div class="bubble-table">${c.def.table}</div><div class="dish-name">ENJOY!</div><div class="dish-garn">+$${points}${combo > 1 ? ' · x' + combo : ''}</div>`;
  el.style.display = '';
  el.style.visibility = 'hidden';
  c.bubbleFill = null;
}
function hideBubble(ent) { if (ent && ent.bubbleEl) ent.bubbleEl.style.display = 'none'; }
function hideAllBubbles() {
  for (const c of customers) hideBubble(c);
  if (boss) hideBubble(boss);
  if (chef) hideBubble(chef);
}
function clearBubbles() {
  ui.bubbles.innerHTML = '';
  for (const c of customers) { c.bubbleEl = null; c.bubbleFill = null; }
  if (boss) boss.bubbleEl = null;
  if (chef) chef.bubbleEl = null;
}
function createChefBubble() {
  const el = document.createElement('div');
  el.className = 'bubble chef';
  el.style.display = 'none';
  el.textContent = '...';
  ui.bubbles.appendChild(el);
  chef.bubbleEl = el;
  chef.mumbleCd = 0.15;
}

const _bv = new THREE.Vector3(), _bdir = new THREE.Vector3(), _bto = new THREE.Vector3();
function placeBubble(el, x, y, z) {
  if (!el || el.style.display === 'none') return;
  _bv.set(x, y, z);
  _bto.subVectors(_bv, camera.position);
  camera.getWorldDirection(_bdir);
  if (_bto.dot(_bdir) < 0.2) { el.style.visibility = 'hidden'; return; }
  _bv.project(camera);
  if (_bv.x < -1.18 || _bv.x > 1.18 || _bv.y < -1.25 || _bv.y > 1.25) { el.style.visibility = 'hidden'; return; }
  const w = ui.stage.clientWidth, h = ui.stage.clientHeight;
  if (!w || !h) return;
  el.style.visibility = 'visible';
  el.style.transform = `translate3d(${((_bv.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-_bv.y * 0.5 + 0.5) * h - 10).toFixed(1)}px, 0) translate(-50%, -100%)`;
  el.style.zIndex = String(Math.max(1, Math.round(1000 - _bto.length() * 20)));
}
function updateBubblesPositions() {
  if (state === 'title') return;
  for (const c of customers) {
    if (!c.bubbleEl || !c.root.visible) continue;
    const seated = c.state === 'waiting' || c.state === 'eating';
    placeBubble(c.bubbleEl, c.pos.x, seated ? c.seatY + 2.2 * c.scale : 2.18 * c.scale, c.pos.z);
  }
  if (chef && chef.alive && chef.bubbleEl) placeBubble(chef.bubbleEl, chef.pos.x, 2.08 * chef.scale + (chef.jumpY || 0), chef.pos.z);
}

/* ---------- HUD ---------- */

function updateHUD() {
  setText(ui.servedCount, served);
  setText(ui.servedGoal, SERVED_TARGET);
  setText(ui.walkoutCount, walkouts);
  setText(ui.walkoutGoal, MAX_WALKOUTS);
  setText(ui.scoreValue, score.toLocaleString('en-US'));
  if (postal) {
    setText(ui.modeLabel, 'MODE');
    setText(ui.modeStatus, 'NO TURNING BACK');
    setText(ui.modeName, 'BARE HANDS');
    setText(ui.targetCount, `${deadTargets} / ${totalTargets} DOWN`);
  } else {
    setText(ui.modeLabel, 'MODE');
    setText(ui.modeStatus, 'ON THE CLOCK');
    setText(ui.modeName, 'FAST HANDS');
  }
  ui.crosshair.classList.toggle('postal', postal);
}

/* ============================================================
   PLATTER + PREP STATION
   ============================================================ */

function slotHTML(entry) {
  if (!entry) return '<span>·</span>';
  return `<b>${DISHES[entry.dish].short}</b><small>${slotGarnish(entry.dish, entry.garnishes)}</small>`;
}
function renderPlatterUI() {
  const full = platter.length >= PLATTER_MAX;
  const makeSlots = (base) => {
    let html = '';
    for (let i = 0; i < PLATTER_MAX; i++) {
      const e = platter[i];
      const cls = base + (e ? ' filled' : '') + (e && e.dish === 'takoyaki' ? ' tako' : '');
      html += `<div class="${cls}">${slotHTML(e)}</div>`;
    }
    return html;
  };
  ui.platterSlots.innerHTML = makeSlots('platter-slot');
  if (ui.prepPlatter) ui.prepPlatter.innerHTML = makeSlots('prep-slot');
  setText(ui.platterCount, `${platter.length} / ${PLATTER_MAX}`);
  ui.platterCount.classList.toggle('full', full);
  setText(ui.prepCount, `${platter.length}/9`);
}

function rebuildPlatterModels() {
  for (const m of platterModels) platterView.remove(m);
  platterModels = [];
  const slots = platterView.userData.slots;
  for (let i = 0; i < platter.length && i < slots.length; i++) {
    const entry = platter[i];
    const model = createDishModel(entry.dish, entry.garnishes);
    model.scale.setScalar(0.86);
    model.position.copy(slots[i]);
    platterView.add(model);
    platterModels.push(model);
  }
}

function renderPrepOrders() {
  if (!ui.prepOrders) return;
  const list = customers.filter((c) => c.state === 'waiting' && c.order).sort((a, b) => a.patience - b.patience);
  if (!list.length) {
    ui.prepOrders.innerHTML = '<div class="prep-order empty">NO TABLES WAITING — LOAD UP ANYWAY</div>';
    return;
  }
  let html = '';
  for (const c of list) {
    const o = c.order;
    const ratio = c.patience / c.patienceMax;
    html += `<div class="prep-order${o.dish === 'takoyaki' ? ' tako' : ''}${ratio < 0.3 ? ' urgent' : ''}"><span class="po-table">${c.def.table}</span><span class="po-dish">${DISHES[o.dish].name}</span><span class="po-garn">${orderSubtitle(o.dish, o.garnishes)} · ${Math.ceil(c.patience)}s</span></div>`;
  }
  ui.prepOrders.innerHTML = html;
}

function renderPrepMenu() {
  if (!ui.dishGrid) return;
  const takoBtn = ui.dishGrid.querySelector('[data-dish="takoyaki"]');
  if (takoBtn) takoBtn.classList.toggle('blocked', takoSel.length !== 2);
  for (const chip of ui.garnishRow.querySelectorAll('.garnish-chip')) {
    chip.classList.toggle('on', takoSel.includes(chip.dataset.garnish));
  }
}
function renderPrepAll() {
  renderPlatterUI();
  renderPrepMenu();
  renderPrepOrders();
}

function toggleGarnish(g) {
  if (postal) return;
  const i = takoSel.indexOf(g);
  if (i >= 0) takoSel.splice(i, 1);
  else if (takoSel.length >= 2) {
    toast('PICK EXACTLY 2 GARNISHES', 1.2, 'bad');
    sfx.denied();
    return;
  } else takoSel.push(g);
  sfx.garnish();
  renderPrepMenu();
}

function pushDish(dish, garnishes) {
  if (postal) return false;
  if (platter.length >= PLATTER_MAX) {
    toast('PLATTER FULL — 9 PLATES MAX', 1.4, 'bad');
    sfx.denied();
    return false;
  }
  if (dish === 'takoyaki' && (!garnishes || garnishes.length !== 2)) {
    toast('TAKOYAKI NEEDS 2 GARNISHES', 1.4, 'bad');
    sfx.denied();
    return false;
  }
  const gs = dish === 'takoyaki' ? [...garnishes].sort() : [...DISHES[dish].fixed];
  platter.push({ dish, garnishes: gs, key: orderKey(dish, gs) });
  rebuildPlatterModels();
  renderPlatterUI();
  if (prepOpen) { renderPrepMenu(); renderPrepOrders(); }
  sfx.plate();
  return true;
}

function addDish(dish) {
  if (postal || !DISHES[dish]) return;
  if (dish === 'takoyaki') {
    if (takoSel.length !== 2) {
      toast('PICK 2 GARNISHES FOR TAKOYAKI', 1.5, 'bad');
      sfx.denied();
      renderPrepMenu();
      return;
    }
    pushDish('takoyaki', takoSel);
    return;
  }
  pushDish(dish);
}

function clearPlatter() {
  if (postal || !platter.length) return;
  platter = [];
  rebuildPlatterModels();
  renderPlatterUI();
  if (prepOpen) { renderPrepMenu(); renderPrepOrders(); }
  sfx.denied();
}

function openPrep() {
  if (prepOpen || postal || gameOver || state !== 'playing') return;
  prepOpen = true;
  keys.clear();
  attackHeld = false; attackKeyHeld = false;
  ui.prepPanel.classList.remove('hidden');
  ui.lockHelper.classList.add('hidden');
  hidePrompt();
  if (document.pointerLockElement === ui.canvas) document.exitPointerLock();
  prepRefreshT = 0.25;
  setText(ui.promptText, '');
  sfx.click();
  renderPrepAll();
}

function closePrep() {
  if (!prepOpen) return;
  prepOpen = false;
  keys.clear();
  ui.prepPanel.classList.add('hidden');
  sfx.click();
  requestLock();
}

/* ============================================================
   RUN SETUP + SERVICE
   ============================================================ */

function drawOrder() {
  if (!bag.length || bagIdx >= bag.length) {
    bag = shuffle([...ORDER_BAG_BASE]);
    bagIdx = 0;
  }
  const dish = bag[bagIdx++];
  const garnishes = dish === 'takoyaki'
    ? shuffle([...GARNISH_KEYS]).slice(0, 2).sort()
    : [...DISHES[dish].fixed];
  return { dish, garnishes, key: orderKey(dish, garnishes) };
}

function removeOldRun() {
  for (const c of customers) {
    if (c.root) scene.remove(c.root);
  }
  if (boss && boss.root) scene.remove(boss.root);
  if (chef && chef.root) scene.remove(chef.root);
  clearGore();
  ui.bubbles.innerHTML = '';
}

function resetRun() {
  removeOldRun();
  elapsedReal = 0; elapsed = 0; lastTs = performance.now();
  served = 0; walkouts = 0; score = 0; combo = 0; comboTimer = 0; bestCombo = 1;
  postal = false; postalBannerT = 0; totalTargets = 0; deadTargets = 0; hitStreak = 0;
  punchCd = 0; punchT = 0; punchSide = 1;
  bossShoutT = 0; bossShoutCd = 2.6; bossLineIdx = 0; lastBossLine = '';
  toastT = 0; prepRefreshT = 0; hintT = 14;
  screenShake = 0; viewKick = 0; slowMoT = 0; pendingEndAt = Infinity; endReason = null; endShown = false; gameOver = false;
  prepOpen = false; platter = []; takoSel = []; nearPrep = false; nearestCustomer = null; promptKey = '';
  keys.clear(); attackHeld = false; attackKeyHeld = false;

  ui.stage.classList.add('in-game');
  ui.stage.classList.remove('postal');
  ui.hud.classList.remove('hidden');
  ui.toast.classList.add('hidden');
  ui.bossShout.classList.add('hidden');
  ui.interact.classList.add('hidden');
  ui.prepPanel.classList.add('hidden');
  ui.postalBanner.classList.remove('show');
  ui.lockHelper.classList.add('hidden');
  ui.keyHint.classList.remove('fade');
  ui.crosshair.classList.remove('postal');
  ui.goreOverlay.style.opacity = '0';
  ui.flashOverlay.style.opacity = '0';
  ui.endScreen.classList.add('hidden');

  player.pos.set(6.2, 0, -8.7);
  player.yaw = -0.76; player.pitch = -0.02; player.bob = 0; player.moveAmt = 0;

  platterView.visible = true;
  platterView.position.copy(PLATTER_BASE);
  platterView.rotation.set(1.04, 0, 0);
  fistsView.visible = false;
  for (const m of fistsView.userData.blood) m.visible = false;
  rebuildPlatterModels();

  bag = shuffle([...ORDER_BAG_BASE]);
  bagIdx = 0;
  customers = SEAT_DEFS.map((def, i) => {
    const root = createCustomer(i);
    root.rotation.order = 'YXZ';
    scene.add(root);
    const scale = root.scale.x || 1;
    root.visible = false;
    const c = {
      kind: 'customer', idx: i, def, root, ud: root.userData, scale,
      pos: new THREE.Vector3(def.x, 0, def.z), yaw: def.ry, seatY: 0.52 - 0.9 * scale,
      state: 'empty', alive: false, hp: 0, maxHp: 3, staggerT: 0, staggerDur: 0.5, velX: 0, velZ: 0,
      phase: rand(TAU), fleeSpeed: 2.4, jumpY: 0, order: null, patience: 0, patienceMax: 1,
      eatT: 0, spawnAt: 0, bubbleEl: null, bubbleFill: null,
    };
    return c;
  });
  for (const c of customers) seatNewCustomer(c, true);

  const bRoot = createBoss();
  scene.add(bRoot);
  bRoot.rotation.order = 'YXZ';
  boss = {
    kind: 'boss', root: bRoot, ud: bRoot.userData, scale: bRoot.scale.x || 1,
    pos: new THREE.Vector3(world.bossStart.x, 0, world.bossStart.z), yaw: Math.PI / 2,
    hp: 8, maxHp: 8, alive: true, staggerT: 0, staggerDur: 0.6, velX: 0, velZ: 0,
    phase: rand(TAU), patrolIdx: 1, path: [], waitT: 0.5, walkPhase: 0, bubbleEl: null,
  };
  bRoot.position.set(boss.pos.x, 0, boss.pos.z);
  bRoot.rotation.y = boss.yaw;

  const cRoot = createChef();
  scene.add(cRoot);
  cRoot.rotation.order = 'YXZ';
  chef = {
    kind: 'chef', root: cRoot, ud: cRoot.userData, scale: cRoot.scale.x || 1,
    pos: new THREE.Vector3(world.chefPoint.x, 0, world.chefPoint.z), yaw: 1.55,
    hp: 4, maxHp: 4, alive: true, staggerT: 0, staggerDur: 0.5, velX: 0, velZ: 0,
    phase: rand(TAU), jumpY: 0, mumbleCd: 0.15, lineIdx: 0, bubbleEl: null,
  };
  cRoot.position.set(chef.pos.x, 0, chef.pos.z);
  cRoot.rotation.y = chef.yaw;
  createChefBubble();

  renderPrepAll();
  updateHUD();
  updatePrompt();
}

function seatNewCustomer(c, initial = false) {
  if (!initial && (served >= SERVED_TARGET || gameOver)) return;
  c.order = drawOrder();
  c.state = 'waiting';
  c.alive = false; c.hp = 0; c.staggerT = 0; c.velX = 0; c.velZ = 0;
  const t = clamp(served / SERVED_TARGET, 0, 1);
  c.patienceMax = lerp(30, 16, t) * (c.order.dish === 'takoyaki' ? 1.14 : 1);
  c.patience = c.patienceMax;
  c.root.visible = true;
  c.yaw = c.def.ry;
  c.root.position.set(c.pos.x, c.seatY, c.pos.z);
  c.root.rotation.set(0, c.def.ry, 0);
  const ud = c.ud;
  ud.armL.rotation.set(-1.05, 0, 0);
  ud.armR.rotation.set(-1.05, 0, 0);
  ud.legL.rotation.set(0, 0, 0);
  ud.legR.rotation.set(0, 0, 0);
  ud.head.rotation.set(0, 0, 0);
  showCustomerOrder(c);
  if (prepOpen) renderPrepOrders();
}

function walkout(c) {
  if (c.state !== 'waiting') return;
  c.state = 'empty';
  c.root.visible = false;
  hideBubble(c);
  c.patience = 0;
  c.spawnAt = elapsed + rand(0.9, 1.7);
  walkouts++;
  sfx.walkout();
  flashScreen(0.22, '#ff9a70', 0.3);
  popup('WALKED OUT!', c.pos.x, 1.9, c.pos.z, 'red big');
  const table = c.def.table;
  bossShout(pick([`${table} JUST WALKED OUT!!`, `YOU LET ${table} LEAVE?!`, `THAT'S ANOTHER ONE GONE!!`]), 2.8);
  bossShoutCd = 5.2;
  toast(`${table} WALKED OUT`, 1.8, 'bad');
  ui.statWalkout.classList.remove('flash');
  void ui.statWalkout.offsetWidth;
  ui.statWalkout.classList.add('flash');
  updateHUD();
  if (prepOpen) renderPrepOrders();
  if (walkouts >= MAX_WALKOUTS) beginEnd('fired');
}

function serveCustomer(c, idx) {
  platter.splice(idx, 1);
  rebuildPlatterModels();
  renderPlatterUI();
  const ratio = clamp(c.patience / c.patienceMax, 0, 1);
  combo = comboTimer > 0 ? combo + 1 : 1;
  comboTimer = 6.0;
  bestCombo = Math.max(bestCombo, combo);
  const points = 100 + Math.round(ratio * 80) + (combo - 1) * 15;
  score += points;
  served++;
  c.state = 'eating';
  c.eatT = 1.65;
  showServedBubble(c, points);
  sfx.serve();
  flashScreen(0.12, '#ffe6b0', 0.25);
  popup(`+$${points}`, c.pos.x, 1.95, c.pos.z, 'gold');
  updateHUD();
  if (prepOpen) renderPrepOrders();
  if (served >= SERVED_TARGET) { beginEnd('served'); return; }
  if (boss && boss.alive && Math.random() < 0.32) {
    bossShout(pick(['FINALLY! WAS THAT SO HARD?', 'GOOD. DO IT AGAIN. FASTER.', 'THAT ONE TOOK FOREVER!!']), 2.2);
    bossShoutCd = Math.max(bossShoutCd, 4.0);
  }
}

function beginEnd(reason) {
  if (gameOver) return;
  gameOver = true;
  endReason = reason;
  pendingEndAt = elapsedReal + (reason === 'postal' ? 1.5 : 1.0);
  endShown = false;
  if (prepOpen) { prepOpen = false; ui.prepPanel.classList.add('hidden'); }
  keys.clear(); attackHeld = false; attackKeyHeld = false;
  hideAllBubbles();
  hidePrompt();
  ui.prepPanel.classList.add('hidden');
  if (reason === 'postal') slowMoT = Math.max(slowMoT, 0.45);
}

function showEnd(reason) {
  state = 'over';
  gameOver = true;
  keys.clear(); attackHeld = false; attackKeyHeld = false;
  if (document.pointerLockElement === ui.canvas) document.exitPointerLock();
  ui.lockHelper.classList.add('hidden');
  ui.interact.classList.add('hidden');
  ui.toast.classList.add('hidden');
  ui.bossShout.classList.add('hidden');
  ui.prepPanel.classList.add('hidden');
  ui.bubbles.innerHTML = '';
  ui.stage.classList.remove('in-game');

  const prevBest = best;
  const newBest = score > prevBest;
  if (newBest) { best = score; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ } }

  let eyebrow, title, titleCls, copy, verdict, dead = false, labels, values, sound;
  if (reason === 'served') {
    eyebrow = 'RUSH SURVIVED'; title = 'SHIFT SURVIVED'; titleCls = 'win';
    copy = 'You fed the whole room and kept your job. The boss is still screaming, but now it sounds a little like respect.';
    verdict = 'BOSS: STILL SCREAMING';
    labels = ['SERVED', 'SCORE', 'BEST COMBO', 'WALKOUTS'];
    values = [`${served}/${SERVED_TARGET}`, score.toLocaleString('en-US'), `x${bestCombo}`, walkouts];
    sound = sfx.win;
  } else if (reason === 'fired') {
    eyebrow = 'SHIFT OVER'; title = "YOU'RE FIRED"; titleCls = 'kill';
    copy = "Too many tables walked out. You're fired. The boss is writing you up in a language you do not recognize.";
    verdict = 'BOSS: WRITING YOU UP';
    labels = ['SERVED', 'SCORE', 'BEST COMBO', 'WALKOUTS'];
    values = [`${served}/${SERVED_TARGET}`, score.toLocaleString('en-US'), `x${bestCombo}`, walkouts];
    sound = sfx.fired;
  } else {
    eyebrow = 'RUSH TERMINATED'; title = 'WENT POSTAL'; titleCls = 'kill';
    copy = 'The dinner rush is over. So is everybody else. The platter is still on the floor. The boss is not screaming anymore.';
    verdict = 'BOSS: DEAD · CHEF: DEAD · CUSTOMERS: 10/10'; dead = true;
    labels = ['BODIES', 'SCORE', 'SERVED BEFORE', 'BEST COMBO'];
    values = [`${deadTargets} / ${totalTargets}`, score.toLocaleString('en-US'), `${served}`, `x${bestCombo}`];
    sound = sfx.fired;
  }
  setText(ui.endEyebrow, eyebrow);
  setText(ui.endTitle, title);
  ui.endTitle.className = 'panel-title ' + titleCls;
  setText(ui.endCopy, copy);
  setText(ui.bossVerdict, verdict);
  ui.bossVerdict.className = 'boss-verdict' + (dead ? ' dead' : '');
  for (let i = 0; i < 4; i++) { setText(ui.finalLabel[i], labels[i]); setText(ui.finalValue[i], values[i]); }
  setText(ui.bestLine, newBest ? `NEW BEST SCORE: ${best.toLocaleString('en-US')}` : `BEST SCORE: ${best.toLocaleString('en-US')}`);
  ui.endScreen.classList.remove('hidden');
  sound();
}

function startGame() {
  if (state === 'playing') return;
  ensureAudio(); startRoomTone(); startBgm();
  sfx.click();
  ui.startScreen.classList.add('hidden');
  ui.pauseScreen.classList.add('hidden');
  ui.endScreen.classList.add('hidden');
  resetRun();
  state = 'playing';
  lastTs = performance.now();
  requestLock();
}

/* ============================================================
   PROMPTS + INTERACTION + PLAYER MOVEMENT
   ============================================================ */

function hidePrompt() {
  ui.interact.classList.add('hidden');
  promptKey = '';
}

function updatePrompt() {
  if (state !== 'playing' || gameOver || postal || prepOpen) {
    hidePrompt(); nearPrep = false; nearestCustomer = null; return;
  }
  nearPrep = Math.hypot(player.pos.x - world.prepPoint.x, player.pos.z - world.prepPoint.z) < PREP_RADIUS;
  if (nearPrep) {
    nearestCustomer = null;
    if (promptKey !== 'prep') {
      promptKey = 'prep';
      setText(ui.promptText, 'Open the food prep station');
      ui.interact.classList.remove('hidden');
      ui.interact.classList.remove('bad');
    }
    return;
  }
  // Prefer the nearest table whose order is on the platter. Booth seats face
  // each other across a table, so the wall-side guest is farther from the aisle
  // than the inner-bench guest; without this the wall guest could never be chosen.
  let best = null, bd = SERVE_RADIUS, bestHas = false;
  for (const c of customers) {
    if (c.state !== 'waiting' || !c.order) continue;
    const d = Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z);
    if (d >= SERVE_RADIUS) continue;
    const has = platter.some((p) => p.key === c.order.key);
    if (!best || (has && !bestHas) || (has === bestHas && d < bd)) { best = c; bd = d; bestHas = has; }
  }
  nearestCustomer = best;
  if (!best) { hidePrompt(); return; }
  const has = platter.some((p) => p.key === best.order.key);
  const key = `${best.idx}:${has}:${best.order.key}`;
  if (key !== promptKey) {
    promptKey = key;
    setText(ui.promptText, has
      ? `Serve ${DISHES[best.order.dish].name} to ${best.def.table}`
      : `${best.def.table} wants ${DISHES[best.order.dish].name} — not on platter`);
    ui.interact.classList.remove('hidden');
    ui.interact.classList.toggle('bad', !has);
  }
}

function interact() {
  if (state !== 'playing' || gameOver || postal) return;
  if (prepOpen) { closePrep(); return; }
  updatePrompt();
  if (nearPrep) { openPrep(); return; }
  const c = nearestCustomer;
  if (!c) return;
  const idx = platter.findIndex((p) => p.key === c.order.key);
  if (idx < 0) {
    sfx.denied();
    toast(`NO ${DISHES[c.order.dish].name.toUpperCase()} ON THE PLATTER — ${c.def.table} WANTS ${orderSubtitle(c.order.dish, c.order.garnishes).toUpperCase()}`, 2.0, 'bad');
    return;
  }
  serveCustomer(c, idx);
}

function updatePlayer(dt) {
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ix += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) iz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) iz -= 1;
  let mx = 0, mz = 0;
  if (ix || iz) {
    const len = Math.hypot(ix, iz);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    mx = (fx * ix + rx * iz) / len;
    mz = (fz * ix + rz * iz) / len;
  }
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const speed = sprint ? SPRINT_SPEED : WALK_SPEED;
  if (mx || mz) moveEntity(player.pos, mx * speed * dt, mz * speed * dt, PLAYER_RADIUS);
  const moving = ix || iz ? 1 : 0;
  player.moveAmt = lerp(player.moveAmt, moving, 1 - Math.exp(-dt * 10));
  player.bob += dt * (moving ? (sprint ? 12.5 : 10.5) : 1.2);
  const bobY = Math.sin(player.bob) * 0.032 * player.moveAmt;
  const shake = screenShake;
  screenShake = Math.max(0, screenShake - dt * 2.8);
  camera.position.set(player.pos.x, EYE + bobY, player.pos.z);
  camera.rotation.set(
    player.pitch + (Math.random() - 0.5) * shake * 0.05,
    player.yaw + (Math.random() - 0.5) * shake * 0.05,
    Math.sin(player.bob) * 0.006 * player.moveAmt + (Math.random() - 0.5) * shake * 0.03
  );
  camera.fov = lerp(camera.fov, sprint && moving ? 79 : 74, 1 - Math.exp(-dt * 8));
  camera.updateProjectionMatrix();
}

/* ============================================================
   GO POSTAL — BARE FISTS
   ============================================================ */

function aliveTargetsCount() {
  let n = 0;
  for (const c of customers) if (c.alive) n++;
  if (boss && boss.alive) n++;
  if (chef && chef.alive) n++;
  return n;
}

function updateFistsBlood() {
  const marks = fistsView.userData.blood;
  const n = Math.min(marks.length, Math.floor(hitStreak / 2));
  marks.forEach((m, i) => { m.visible = i < n; });
}

function goPostal() {
  if (postal || gameOver || prepOpen || state !== 'playing') return;
  postal = true;
  platter = [];
  takoSel = [];
  rebuildPlatterModels();
  renderPlatterUI();
  platterView.visible = false;
  fistsView.visible = true;
  hidePrompt();
  ui.keyHint.classList.add('fade');
  ui.prepPanel.classList.add('hidden');
  ui.stage.classList.add('postal');

  const px = player.pos.x, pz = player.pos.z;
  for (const c of customers) {
    c.order = null;
    c.state = 'flee';
    c.alive = true;
    c.hp = 3;
    c.maxHp = 3;
    c.staggerT = 0; c.velX = 0; c.velZ = 0;
    c.fleeSpeed = rand(2.05, 2.75);
    c.yaw = Math.atan2(px - c.pos.x, pz - c.pos.z);
    resolveCircle(c.pos, 0.3);
    c.root.visible = true;
    c.root.position.set(c.pos.x, 0, c.pos.z);
    c.root.rotation.set(0, c.yaw, 0);
    c.ud.armL.rotation.set(-0.4, 0, 0);
    c.ud.armR.rotation.set(-0.4, 0, 0);
    c.ud.legL.rotation.set(0, 0, 0);
    c.ud.legR.rotation.set(0, 0, 0);
    hideBubble(c);
  }
  if (boss) {
    boss.hp = 8; boss.maxHp = 8; boss.alive = true; boss.staggerT = 0; boss.velX = 0; boss.velZ = 0;
    boss.path = []; boss.waitT = 0;
    boss.yaw = Math.atan2(px - boss.pos.x, pz - boss.pos.z);
  }
  if (chef) {
    chef.hp = 4; chef.maxHp = 4; chef.alive = true; chef.staggerT = 0; chef.velX = 0; chef.velZ = 0;
    chef.yaw = Math.atan2(px - chef.pos.x, pz - chef.pos.z);
  }
  totalTargets = customers.length + 2;
  deadTargets = 0;
  hitStreak = 0;
  updateFistsBlood();
  punchCd = 0.12; punchT = 0; punchSide = 1;
  attackHeld = false; attackKeyHeld = false;
  bossShout('WHAT THE FUCK ARE YOU DOING?! PUT THOSE HANDS DOWN!!', 3.2);
  sfx.postalStart();
  screenShake = 0.65;
  postalBannerT = 1.9;
  ui.postalBanner.classList.remove('show');
  void ui.postalBanner.offsetWidth;
  ui.postalBanner.classList.add('show');
  updateHUD();
}

function tryPunch() {
  if (!postal || gameOver || punchCd > 0 || state !== 'playing') return;
  punchCd = 0.31;
  punchT = punchDur;
  punchSide *= -1;
  viewKick = 1;
  sfx.whoosh();
  doPunchHit();
}

function doPunchHit() {
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  let best = null, bestScore = Infinity;
  for (const e of [...customers, boss, chef]) {
    if (!e || !e.alive) continue;
    if (e.kind === 'customer' && e.state !== 'flee' && e.state !== 'stagger') continue;
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > PUNCH_RANGE || d < 0.05) continue;
    const dot = (dx * fx + dz * fz) / d;
    if (dot < PUNCH_ARC) continue;
    // Aim first: the most centered target wins; distance only breaks near-ties.
    const s = (1 - dot) * 5 + d * 0.02;
    if (s < bestScore) { bestScore = s; best = e; }
  }
  if (!best) return;
  const dx = best.pos.x - player.pos.x, dz = best.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
  const nx = dx / d, nz = dz / d;
  best.hp -= 1;
  hitStreak++;
  best.yaw = Math.atan2(-dx, -dz);
  best.staggerDur = best.kind === 'boss' ? 0.6 : 0.5;
  best.staggerT = best.staggerDur;
  best.velX = nx * rand(4.8, 6.8);
  best.velZ = nz * rand(4.8, 6.8);
  if (best.kind === 'customer') best.state = 'stagger';
  const fatal = best.hp <= 0;
  showHitmarker(fatal);
  sfx.punchHit(fatal || best.kind !== 'customer');
  screenShake = Math.max(screenShake, fatal ? 0.62 : 0.3);
  flashScreen(fatal ? 0.38 : 0.16, '#ffe8d6', 0.22);
  if (fatal) { killEntity(best, nx, nz); return; }
  spawnBloodSpray(best.pos.x - nx * 0.15, 1.15, best.pos.z - nz * 0.15, nx, nz, 12);
  addFloorDecal(best.pos.x - nx * 0.35 + rand(-0.25, 0.25), best.pos.z - nz * 0.35 + rand(-0.25, 0.25), rand(0.5, 0.85));
  flashGore(0.34, 0.8);
  popup(best.kind === 'boss' ? 'BOSS HIT' : best.kind === 'chef' ? 'CHEF HIT' : pick(['CRUNCH', 'WHAM', 'SMACK']), best.pos.x, 1.85, best.pos.z, 'red');
  updateFistsBlood();
}

function killEntity(e, nx, nz) {
  e.alive = false;
  e.hp = 0;
  e.staggerT = 0;
  e.velX = 0; e.velZ = 0;
  if (e.kind === 'customer') e.state = 'dead';
  if (e.root) scene.remove(e.root);
  hideBubble(e);
  const bossKill = e.kind === 'boss';
  const cy = e.kind === 'customer' ? 1.05 : 1.3;
  const cloth = e.kind === 'customer' ? (e.ud.look ? e.ud.look.shirt : 0x555555) : e.kind === 'chef' ? 0xe9e3d6 : 0x1c1d22;
  spawnGore(e.pos.x, cy, e.pos.z, nx, nz, bossKill ? 48 : 30, cloth, bossKill);
  const pools = bossKill ? 6 : 4;
  for (let i = 0; i < pools; i++) addFloorDecal(e.pos.x + rand(-0.7, 0.7), e.pos.z + rand(-0.7, 0.7), rand(1.2, bossKill ? 3.0 : 2.2), rand(TAU));
  spawnBloodSpray(e.pos.x, cy, e.pos.z, nx, nz, bossKill ? 20 : 12);
  flashGore(bossKill ? 0.86 : 0.62, 1.5);
  flashScreen(0.5, '#ffd2c0', 0.35);
  screenShake = bossKill ? 0.9 : 0.7;
  sfx.gore();
  deadTargets++;
  popup(bossKill ? 'BOSS DOWN' : e.kind === 'chef' ? 'CHEF DOWN' : pick(['SPLAT', 'GONE', 'DEAD']), e.pos.x, 2.0, e.pos.z, 'red big');
  if (bossKill) {
    popup('SHIFT MANAGER TERMINATED', e.pos.x, 2.35, e.pos.z, 'red huge');
    slowMoT = Math.max(slowMoT, 0.75);
    ui.bossShout.classList.add('hidden');
    bossShoutT = 0;
    viewKick = 1.4;
  }
  updateFistsBlood();
  updateHUD();
  if (aliveTargetsCount() === 0) beginEnd('postal');
}

/* ============================================================
   ENTITY UPDATES
   ============================================================ */

function updateService(dt) {
  for (const c of customers) {
    if (c.state === 'waiting') {
      c.patience -= dt;
      const ratio = clamp(c.patience / c.patienceMax, 0, 1);
      const ud = c.ud, t = elapsed + c.phase;
      c.root.position.y = c.seatY + Math.sin(t * 2.2) * 0.006;
      c.root.rotation.set(0, c.def.ry, 0);
      ud.head.rotation.y = Math.sin(t * 0.9) * 0.1 + (ratio < 0.45 ? Math.sin(t * 6) * 0.18 : 0);
      ud.head.rotation.x = Math.sin(t * 1.3) * 0.03;
      ud.armL.rotation.x = -1.05 + Math.sin(t * 2.2) * 0.025;
      ud.armR.rotation.x = -1.05 - Math.sin(t * 2.2) * 0.025;
      if (ratio < 0.3) ud.armL.rotation.x = -1.05 + Math.abs(Math.sin(t * 9)) * 0.07;
      if (c.bubbleEl) {
        c.bubbleEl.classList.toggle('urgent', ratio < 0.28);
        c.bubbleEl.classList.toggle('warn', ratio >= 0.28 && ratio < 0.55);
        if (c.bubbleFill) c.bubbleFill.style.width = `${(ratio * 100).toFixed(1)}%`;
      }
      if (c.patience <= 0) {
        walkout(c);
        if (gameOver) return;
      }
    } else if (c.state === 'eating') {
      c.eatT -= dt;
      const ud = c.ud, t = elapsed + c.phase;
      const chew = Math.abs(Math.sin(t * 10));
      c.root.position.y = c.seatY + chew * 0.018;
      c.root.rotation.set(0, c.def.ry, 0);
      ud.head.rotation.x = -0.06 + Math.sin(t * 9) * 0.06;
      ud.head.rotation.y = 0;
      ud.armL.rotation.x = -1.05 - chew * 0.12;
      ud.armR.rotation.x = -1.05 - chew * 0.12;
      if (c.eatT <= 0) {
        c.state = 'empty';
        c.root.visible = false;
        hideBubble(c);
        c.spawnAt = elapsed + rand(0.5, 1.1);
      }
    } else if (c.state === 'empty') {
      if (!gameOver && served < SERVED_TARGET && elapsed >= c.spawnAt) seatNewCustomer(c);
    }
  }
  if (boss && boss.alive) {
    bossShoutCd -= dt;
    if (bossShoutCd <= 0) {
      scheduledBossShout();
      bossShoutCd = rand(5.4, 6.8);
    }
  }
}

function staggerMove(e, dt) {
  e.staggerT -= dt;
  const k = Math.exp(-dt * 6.5);
  e.velX *= k; e.velZ *= k;
  const ox = e.pos.x, oz = e.pos.z;
  const sp = Math.hypot(e.velX, e.velZ);
  const want = sp * dt;
  moveEntity(e.pos, e.velX * dt, e.velZ * dt, 0.3);
  const moved = Math.hypot(e.pos.x - ox, e.pos.z - oz);
  if (moved < want * 0.4 && want > 0.002) {
    // Blocked behind: slide along walls/tables, biased toward the knockback direction.
    const vdx = e.velX / (sp || 1), vdz = e.velZ / (sp || 1);
    const probe = Math.max(want, 0.05);
    let bux = vdx, buz = vdz, bestScore = -Infinity;
    for (let i = 0; i < 16; i++) {
      const ang = (TAU * i) / 16;
      const ux = Math.cos(ang), uz = Math.sin(ang);
      e.pos.x = ox; e.pos.z = oz;
      moveEntity(e.pos, ux * probe, uz * probe, 0.3);
      const m = Math.hypot(e.pos.x - ox, e.pos.z - oz);
      const score = m + (ux * vdx + uz * vdz) * probe * 0.35;
      if (score > bestScore) { bestScore = score; bux = ux; buz = uz; }
    }
    e.pos.x = ox; e.pos.z = oz;
    moveEntity(e.pos, bux * probe, buz * probe, 0.3);
  }
  const tt = clamp(e.staggerT / e.staggerDur, 0, 1);
  const lean = Math.sin(tt * Math.PI);
  e.root.position.set(e.pos.x, 0.05 * lean, e.pos.z);
  e.root.rotation.set(-0.62 * lean, e.yaw, 0.14 * Math.sin(tt * Math.PI * 2) * tt);
  if (e.ud) {
    e.ud.armL.rotation.x = -0.4 - 1.4 * lean;
    e.ud.armR.rotation.x = -0.4 - 1.4 * lean;
    e.ud.armL.rotation.z = 0.25 * lean;
    e.ud.armR.rotation.z = -0.25 * lean;
  }
  if (e.staggerT <= 0) {
    e.staggerT = 0;
    e.root.rotation.x = 0; e.root.rotation.z = 0;
    if (e.ud) { e.ud.armL.rotation.z = 0; e.ud.armR.rotation.z = 0; }
    if (e.kind === 'customer') e.state = 'flee';
  }
}

function fleeCustomer(c, dt) {
  if (!c.alive) return;
  if (c.staggerT > 0) { staggerMove(c, dt); return; }
  const dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const nx = dx / d, nz = dz / d;
  const ox = c.pos.x, oz = c.pos.z;
  const step = c.fleeSpeed * dt;
  const side = c.idx % 2 ? 1 : -1;
  const cl = Math.hypot(ox, oz) || 1;
  // Try straight away first, then slide along walls, then break for open floor.
  const dirs = [
    [nx, nz], [-nz * side, nx * side], [nz * side, -nx * side],
    [-ox / cl, -oz / cl], [-oz / cl, ox / cl], [oz / cl, -ox / cl],
  ];
  let bestMoved = -1, bestUx = nx, bestUz = nz;
  for (const [ux, uz] of dirs) {
    c.pos.x = ox; c.pos.z = oz;
    moveEntity(c.pos, ux * step, uz * step, 0.3);
    const m = Math.hypot(c.pos.x - ox, c.pos.z - oz);
    if (m > bestMoved) { bestMoved = m; bestUx = ux; bestUz = uz; }
    if (m > step * 0.55) break;
  }
  c.pos.x = ox; c.pos.z = oz;
  moveEntity(c.pos, bestUx * step, bestUz * step, 0.3);
  let moved = Math.hypot(c.pos.x - ox, c.pos.z - oz);
  if (moved < step * 0.8) {
    // Wedged between tables or a wall: scan 16 lanes and take the most open escape.
    const probe = Math.max(step * 2.5, 0.12);
    let bux = bestUx, buz = bestUz, bm = -1;
    for (let i = 0; i < 16; i++) {
      const ang = (TAU * i) / 16;
      const ux = Math.cos(ang), uz = Math.sin(ang);
      c.pos.x = ox; c.pos.z = oz;
      moveEntity(c.pos, ux * probe, uz * probe, 0.3);
      const m = Math.hypot(c.pos.x - ox, c.pos.z - oz);
      if (m > bm) { bm = m; bux = ux; buz = uz; }
    }
    c.pos.x = ox; c.pos.z = oz;
    moveEntity(c.pos, bux * probe, buz * probe, 0.3);
    moved = Math.hypot(c.pos.x - ox, c.pos.z - oz);
  }
  if (moved > 0.001) {
    const ax = (c.pos.x - ox) / moved, az = (c.pos.z - oz) / moved;
    c.yaw = angleLerp(c.yaw, Math.atan2(ax, az), 1 - Math.exp(-dt * 8));
  }
  c.phase += dt * (6 + c.fleeSpeed);
  const run = Math.sin(c.phase);
  const ud = c.ud;
  c.root.position.set(c.pos.x, Math.abs(run) * 0.035, c.pos.z);
  c.root.rotation.set(-0.06, c.yaw, 0);
  ud.legL.rotation.x = run * 0.65;
  ud.legR.rotation.x = -run * 0.65;
  ud.armL.rotation.x = -0.6 - run * 0.5;
  ud.armR.rotation.x = -0.6 + run * 0.5;
  ud.armL.rotation.z = 0.15;
  ud.armR.rotation.z = -0.15;
  ud.head.rotation.set(0, Math.sin(c.phase * 0.5) * 0.18, 0);
}

function updatePostal(dt) {
  punchCd = Math.max(0, punchCd - dt);
  punchT = Math.max(0, punchT - dt);
  if ((attackHeld || attackKeyHeld) && punchCd <= 0 && !gameOver) tryPunch();
  for (const c of customers) {
    if (!c.alive) continue;
    if (c.staggerT > 0) staggerMove(c, dt);
    else fleeCustomer(c, dt);
  }
}

function updateBoss(dt) {
  if (!boss || !boss.alive) return;
  const ud = boss.ud;
  const t = elapsed + boss.phase;
  if (boss.staggerT > 0) { staggerMove(boss, dt); return; }
  if (postal) {
    const desiredYaw = Math.atan2(player.pos.x - boss.pos.x, player.pos.z - boss.pos.z);
    boss.yaw = angleLerp(boss.yaw, desiredYaw, 1 - Math.exp(-dt * 6));
    boss.root.position.set(boss.pos.x, Math.sin(t * 3) * 0.012, boss.pos.z);
    boss.root.rotation.set(0, boss.yaw, 0);
    ud.legL.rotation.x = 0; ud.legR.rotation.x = 0;
    ud.armL.rotation.x = ud.armLBase + Math.sin(t * 4) * 0.05;
    ud.armR.rotation.x = ud.armRBase - Math.sin(t * 3) * 0.08;
    return;
  }
  let moving = false;
  if (!boss.path.length) {
    boss.waitT -= dt;
    if (boss.waitT <= 0) {
      const wp = BOSS_PATROL[boss.patrolIdx % BOSS_PATROL.length];
      boss.path = findPath(boss.pos.x, boss.pos.z, wp[0], wp[1], 0.34);
      if (!boss.path.length) {
        boss.waitT = 1.2;
        boss.patrolIdx = (boss.patrolIdx + 1) % BOSS_PATROL.length;
      }
    }
  } else {
    const p = boss.path[0];
    const dx = p.x - boss.pos.x, dz = p.z - boss.pos.z, dist = Math.hypot(dx, dz);
    const step = 1.25 * dt;
    if (dist <= step + 0.06) {
      boss.pos.x = p.x; boss.pos.z = p.z;
      boss.path.shift();
      if (!boss.path.length) {
        boss.waitT = rand(0.3, 0.9);
        boss.patrolIdx = (boss.patrolIdx + 1) % BOSS_PATROL.length;
      }
    } else {
      const ox = boss.pos.x, oz = boss.pos.z;
      moveEntity(boss.pos, dx / dist * step, dz / dist * step, 0.34);
      boss.yaw = angleLerp(boss.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 8));
      moving = Math.hypot(boss.pos.x - ox, boss.pos.z - oz) > step * 0.3;
      if (!moving) boss.waitT = 0.2;
    }
  }
  boss.walkPhase += dt * (moving ? 7.5 : 0);
  const sw = moving ? Math.sin(boss.walkPhase) : 0;
  ud.legL.rotation.x = sw * 0.42;
  ud.legR.rotation.x = -sw * 0.42;
  ud.armL.rotation.x = ud.armLBase + sw * 0.04;
  ud.armR.rotation.x = ud.armRBase - sw * 0.26;
  boss.root.position.set(boss.pos.x, Math.abs(sw) * 0.02, boss.pos.z);
  boss.root.rotation.set(0, boss.yaw, 0);
}

function updateChef(dt) {
  if (!chef || !chef.alive) return;
  const ud = chef.ud;
  const jt = elapsed * 5.6 + chef.phase;
  const jump = Math.abs(Math.sin(jt)) * 0.16;
  chef.jumpY = jump;
  if (chef.staggerT > 0) {
    chef.staggerT -= dt;
    const k = Math.exp(-dt * 6.5);
    chef.velX *= k; chef.velZ *= k;
    moveEntity(chef.pos, chef.velX * dt, chef.velZ * dt, 0.3);
    const tt = clamp(chef.staggerT / chef.staggerDur, 0, 1);
    const lean = Math.sin(tt * Math.PI);
    chef.root.position.set(chef.pos.x, jump * 0.5 + 0.05 * lean, chef.pos.z);
    chef.root.rotation.set(-0.6 * lean, chef.yaw, 0.12 * Math.sin(tt * Math.PI * 2) * tt);
    ud.armL.rotation.x = -0.4 - 1.5 * lean;
    ud.armR.rotation.x = -0.4 - 1.5 * lean;
    ud.armL.rotation.z = 0.3 * lean;
    ud.armR.rotation.z = -0.3 * lean;
    if (chef.staggerT <= 0) chef.staggerT = 0;
  } else {
    const targetYaw = postal ? Math.atan2(player.pos.x - chef.pos.x, player.pos.z - chef.pos.z) : 1.55;
    chef.yaw = angleLerp(chef.yaw, targetYaw, 1 - Math.exp(-dt * 5));
    chef.root.position.set(chef.pos.x, jump, chef.pos.z);
    chef.root.rotation.set(0, chef.yaw, 0);
    const wave = Math.sin(elapsed * (postal ? 12 : 8) + chef.phase);
    ud.armL.rotation.x = -1.2 + wave * 0.6;
    ud.armR.rotation.x = -1.2 - wave * 0.6;
    ud.armL.rotation.z = 0.5 + wave * 0.25;
    ud.armR.rotation.z = -0.5 + wave * 0.25;
    ud.head.rotation.z = Math.sin(elapsed * 7.7) * 0.12;
    ud.head.rotation.x = Math.sin(elapsed * 6.1) * 0.08;
    ud.legL.rotation.x = Math.sin(jt) * 0.25;
    ud.legR.rotation.x = -Math.sin(jt) * 0.25;
  }
  chef.mumbleCd -= dt;
  if (chef.mumbleCd <= 0) {
    chef.mumbleCd = rand(0.55, 0.95);
    const line = postal
      ? pick(['AAAA! NO NO NO—', 'EEK!! BONK—', 'WHY WHY WHY—', 'MAMA MIA MAMBO—'])
      : CHEF_LINES[chef.lineIdx++ % CHEF_LINES.length];
    if (chef.bubbleEl) { setText(chef.bubbleEl, line); chef.bubbleEl.style.display = ''; }
  }
}

function updateViewModel(dt) {
  if (state === 'title' || state === 'over') {
    platterView.visible = false;
    fistsView.visible = false;
    return;
  }
  viewKick = Math.max(0, viewKick - dt * 4);
  if (platterView.visible) {
    platterView.position.copy(PLATTER_BASE);
    platterView.position.y += Math.sin(player.bob * 2) * 0.013 * player.moveAmt - Math.min(0.05, platter.length * 0.004);
    platterView.position.x += Math.sin(player.bob) * 0.007 * player.moveAmt;
    platterView.rotation.x = 1.04 + Math.sin(player.bob * 2) * 0.013 * player.moveAmt;
    platterView.rotation.z = Math.sin(player.bob) * 0.015 * player.moveAmt;
  }
  if (fistsView.visible) {
    const ud = fistsView.userData;
    const p = punchT > 0 ? 1 - punchT / punchDur : 0;
    const ext = punchT > 0 ? Math.sin(Math.PI * p) : 0;
    const idleX = Math.sin(elapsed * 2.1) * 0.012 + Math.sin(player.bob) * 0.02 * player.moveAmt;
    const idleY = Math.cos(elapsed * 2.6) * 0.01 + Math.cos(player.bob * 2) * 0.015 * player.moveAmt;
    for (const side of [-1, 1]) {
      const arm = side < 0 ? ud.left : ud.right;
      const base = side < 0 ? ud.leftBase : ud.rightBase;
      const active = punchSide === side;
      const e = active ? ext : 0;
      arm.position.set(
        base.pos.x + (active ? -side * 0.1 * e : 0) + idleX * side,
        base.pos.y + 0.055 * e + idleY,
        base.pos.z - 0.28 * e + Math.sin(elapsed * 3.1 + side) * 0.008
      );
      arm.rotation.set(base.rot.x - 0.32 * e + idleY * 1.5, base.rot.y + (active ? side * 0.16 * e : 0), base.rot.z - 0.1 * e);
    }
  }
}

/* ============================================================
   INPUT, POINTER LOCK, BUTTONS
   ============================================================ */

let debugTimeScale = 1;

function requestLock() {
  if (typeof ui.canvas.requestPointerLock !== 'function') return;
  try {
    const p = ui.canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch { /* ignore */ }
}

function toggleSound() {
  soundOn = !soundOn;
  try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch { /* ignore */ }
  if (master) master.gain.value = soundOn ? 0.85 : 0;
  bgm.muted = !soundOn;
  if (soundOn) startBgm();
  setText(ui.soundBtn, soundOn ? 'ON' : 'OFF');
  if (soundOn) { ensureAudio(); sfx.click(); }
}

function togglePause() {
  if (state !== 'playing' || prepOpen || gameOver) return;
  state = 'paused';
  keys.clear();
  attackHeld = false; attackKeyHeld = false;
  hidePrompt();
  if (document.pointerLockElement === ui.canvas) document.exitPointerLock();
  ui.pauseScreen.classList.remove('hidden');
  ui.lockHelper.classList.add('hidden');
  sfx.click();
}

function resumeGame() {
  if (state !== 'paused') return;
  ensureAudio();
  ui.pauseScreen.classList.add('hidden');
  state = 'playing';
  lastTs = performance.now();
  requestLock();
  sfx.click();
  updatePrompt();
}

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === ui.canvas;
  if (locked) {
    ui.lockHelper.classList.add('hidden');
    ui.keyHint.classList.add('fade');
    return;
  }
  attackHeld = false;
  attackKeyHeld = false;
  if (prepOpen || state !== 'playing' || gameOver) return;
  togglePause();
});
document.addEventListener('pointerlockerror', () => { /* helper appears in the update loop */ });

ui.canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing' || gameOver) return;
  if (prepOpen) return;
  if (document.pointerLockElement !== ui.canvas) {
    requestLock();
    ui.lockHelper.classList.add('hidden');
  }
  if (postal && e.button === 0) {
    attackHeld = true;
    tryPunch();
  }
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) attackHeld = false; });

const DISH_KEYS = {
  Digit1: 'takoyaki', Digit2: 'general', Digit3: 'popcorn', Digit4: 'tempura', Digit5: 'seaweed', Digit6: 'kimchi', Digit7: 'miso',
  Numpad1: 'takoyaki', Numpad2: 'general', Numpad3: 'popcorn', Numpad4: 'tempura', Numpad5: 'seaweed', Numpad6: 'kimchi', Numpad7: 'miso',
};
const GARNISH_KEYS_BY_CODE = { KeyZ: 'honey', KeyX: 'teriyaki', KeyC: 'bonito', KeyV: 'seaweed' };

document.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
    if (state === 'playing' || state === 'title') e.preventDefault();
  }
  if (e.repeat) return;

  if (code === 'KeyM') { toggleSound(); return; }
  if (code === 'KeyP') { togglePause(); return; }
  if (code === 'Escape') {
    if (state === 'playing') togglePause();
    return;
  }

  if (state === 'title') {
    if (code === 'Enter' || code === 'Space') { e.preventDefault(); startGame(); }
    return;
  }
  if (state === 'over') {
    if (code === 'Enter' || code === 'Space') { e.preventDefault(); startGame(); }
    return;
  }
  if (state === 'paused') {
    if (code === 'Enter' || code === 'Space') { e.preventDefault(); resumeGame(); }
    return;
  }
  if (state !== 'playing') return;

  if (prepOpen) {
    if (code === 'KeyE' || code === 'Enter' || code === 'Backspace') { e.preventDefault(); closePrep(); return; }
    if (DISH_KEYS[code]) { e.preventDefault(); addDish(DISH_KEYS[code]); return; }
    if (GARNISH_KEYS_BY_CODE[code]) { e.preventDefault(); toggleGarnish(GARNISH_KEYS_BY_CODE[code]); return; }
    if (code === 'Delete') { e.preventDefault(); clearPlatter(); return; }
    return;
  }

  if (code === 'KeyE' || code === 'Enter') { e.preventDefault(); interact(); return; }
  if (code === 'KeyF') { e.preventDefault(); goPostal(); return; }
  if (code === 'Space') {
    e.preventDefault();
    if (postal) { attackKeyHeld = true; tryPunch(); }
    return;
  }
  keys.add(code);
});

document.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') attackKeyHeld = false;
});

window.addEventListener('blur', () => {
  keys.clear();
  attackHeld = false;
  attackKeyHeld = false;
  if (state === 'playing' && !prepOpen && !gameOver) togglePause();
});

document.addEventListener('mousemove', (e) => {
  if (state !== 'playing' || prepOpen || document.pointerLockElement !== ui.canvas) return;
  const mx = clamp(e.movementX || 0, -160, 160);
  const my = clamp(e.movementY || 0, -160, 160);
  player.yaw -= mx * 0.0022;
  player.pitch = clamp(player.pitch - my * 0.0022, -1.15, 1.15);
});

ui.startBtn.addEventListener('click', (e) => { e.stopPropagation(); startGame(); });
ui.againBtn.addEventListener('click', (e) => { e.stopPropagation(); startGame(); });
ui.restartBtn.addEventListener('click', (e) => { e.stopPropagation(); startGame(); });
ui.resumeBtn.addEventListener('click', (e) => { e.preventDefault(); resumeGame(); });
ui.pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePause(); });
ui.soundBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSound(); });
ui.prepClose.addEventListener('click', (e) => { e.stopPropagation(); closePrep(); });
ui.prepDump.addEventListener('click', (e) => { e.stopPropagation(); clearPlatter(); });
ui.dishGrid.addEventListener('click', (e) => {
  e.stopPropagation();
  const btn = e.target.closest ? e.target.closest('.dish-btn') : null;
  if (btn && btn.dataset.dish) addDish(btn.dataset.dish);
});
ui.garnishRow.addEventListener('click', (e) => {
  e.stopPropagation();
  const chip = e.target.closest ? e.target.closest('.garnish-chip') : null;
  if (chip && chip.dataset.garnish) toggleGarnish(chip.dataset.garnish);
});

/* ============================================================
   TITLE + MAIN LOOP + RENDER
   ============================================================ */

function setupTitle() {
  state = 'title';
  removeOldRun();
  customers = []; boss = null; chef = null;
  platter = []; takoSel = []; rebuildPlatterModels();
  ui.bubbles.innerHTML = '';
  ui.stage.classList.remove('in-game', 'postal');
  ui.hud.classList.remove('hidden');
  ui.startScreen.classList.remove('hidden');
  ui.pauseScreen.classList.add('hidden');
  ui.endScreen.classList.add('hidden');
  ui.prepPanel.classList.add('hidden');
  ui.lockHelper.classList.add('hidden');
  ui.toast.classList.add('hidden');
  ui.bossShout.classList.add('hidden');
  ui.interact.classList.add('hidden');
  ui.keyHint.classList.remove('fade');
  ui.crosshair.classList.remove('postal');
  ui.goreOverlay.style.opacity = '0';
  ui.flashOverlay.style.opacity = '0';
  setText(ui.soundBtn, soundOn ? 'ON' : 'OFF');
  renderPlatterUI();
  renderPrepMenu();
  updateHUD();
  camera.fov = 68;
  camera.updateProjectionMatrix();
}

function update(step) {
  if (state === 'playing') {
    elapsedReal += step;
    const activeSlow = slowMoT > 0;
    const dt = step * (activeSlow ? 0.4 : 1);
    elapsed += dt;
    if (activeSlow) slowMoT = Math.max(0, slowMoT - step);
    if (!gameOver) {
      if (postal) {
        updatePostal(dt);
        updateBoss(dt);
        updateChef(dt);
      } else {
        updateService(dt);
        if (!gameOver && boss && boss.alive) updateBoss(dt);
        if (!gameOver) updateChef(dt);
      }
    }
    updatePlayer(dt);
    updateViewModel(dt);
    updatePrompt();
    updateBubblesPositions();
    updateGibs(dt);
    if (toastT > 0) { toastT -= step; if (toastT <= 0) ui.toast.classList.add('hidden'); }
    if (bossShoutT > 0) { bossShoutT -= step; if (bossShoutT <= 0) ui.bossShout.classList.add('hidden'); }
    if (postalBannerT > 0) { postalBannerT -= step; if (postalBannerT <= 0) ui.postalBanner.classList.remove('show'); }
    prepRefreshT -= step;
    if (prepOpen && prepRefreshT <= 0) { prepRefreshT = 0.25; renderPrepOrders(); renderPlatterUI(); }
    updateHUD();
    const showHelper = state === 'playing' && !prepOpen && !gameOver && document.pointerLockElement !== ui.canvas && elapsedReal > 1.6;
    ui.lockHelper.classList.toggle('hidden', !showHelper);
    if (gameOver && elapsedReal >= pendingEndAt && !endShown) { endShown = true; showEnd(endReason); }
  } else if (state === 'title') {
    elapsed += step;
    camera.position.set(
      -0.5 + Math.sin(elapsed * 0.16) * 0.3,
      1.72 + Math.sin(elapsed * 0.5) * 0.02,
      8.5 + Math.cos(elapsed * 0.12) * 0.15
    );
    camera.rotation.set(-0.02 + Math.sin(elapsed * 0.3) * 0.01, 0.18 + Math.sin(elapsed * 0.16) * 0.05, 0);
  } else if (state === 'over') {
    elapsedReal += step;
    updateGibs(step * 0.45);
    updateViewModel(step);
  }
}

function resize() {
  const w = ui.stage.clientWidth || window.innerWidth;
  const h = ui.stage.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  viewCam.aspect = w / h;
  viewCam.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function render() {
  const w = ui.stage.clientWidth || window.innerWidth;
  const h = ui.stage.clientHeight || window.innerHeight;
  renderer.setViewport(0, 0, w, h);
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.render(scene, camera);
  if (state === 'playing' || state === 'paused') {
    const fistMode = fistsView.visible;
    renderer.clearDepth();
    if (fistMode) {
      // Full-screen viewmodel pass: both fists sit in the lower center, DOOM style.
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
      renderer.render(viewScene, viewCam);
    } else {
      const vw = Math.min(w * 0.5, h * 0.72);
      const vh = vw * (h / w);
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, vw, vh);
      renderer.setViewport(0, 0, vw, vh);
      renderer.render(viewScene, viewCam);
      renderer.setScissorTest(false);
    }
  }
}

function frame(ts) {
  requestAnimationFrame(frame);
  let step = (ts - lastTs) / 1000;
  lastTs = ts;
  if (!Number.isFinite(step) || step < 0) step = 0;
  step = Math.min(step, 0.05);
  if (state !== 'paused') update(step);
  render();
}

/* ============================================================
   DEBUG / TEST API + BOOT
   ============================================================ */

function debugForceOrder(idx, dish, garnishes) {
  const c = customers[idx];
  if (!c) return false;
  const gs = dish === 'takoyaki' ? [...(garnishes || [])].sort() : [...DISHES[dish].fixed];
  c.order = { dish, garnishes: gs, key: orderKey(dish, gs) };
  c.patience = c.patienceMax;
  if (c.state === 'waiting') showCustomerOrder(c);
  if (prepOpen) renderPrepOrders();
  return true;
}

window.__nights = {
  get state() { return state; },
  get postal() { return postal; },
  get served() { return served; },
  get walkouts() { return walkouts; },
  get score() { return score; },
  get combo() { return combo; },
  get prepOpen() { return prepOpen; },
  get gameOver() { return gameOver; },
  get endReason() { return endReason; },
  get deadTargets() { return deadTargets; },
  get totalTargets() { return totalTargets; },
  get gibs() { return gibs.length; },
  get decals() { return floorDecals.length; },
  get platter() { return platter.map((p) => ({ dish: p.dish, garnishes: [...p.garnishes], key: p.key })); },
  get takoSel() { return [...takoSel]; },
  get bossShout() { return { text: ui.bossShoutText.textContent, hidden: ui.bossShout.classList.contains('hidden') }; },
  get player() { return { x: player.pos.x, z: player.pos.z, yaw: player.yaw, pitch: player.pitch }; },
  get music() {
    return {
      src: bgm.getAttribute('src'), paused: bgm.paused, time: +bgm.currentTime.toFixed(2), loop: bgm.loop, volume: bgm.volume, muted: bgm.muted,
      readyState: bgm.readyState, duration: Number.isFinite(bgm.duration) ? +bgm.duration.toFixed(1) : null, error: bgm.error ? bgm.error.code : null,
    };
  },
  get boss() { return boss ? { x: boss.pos.x, z: boss.pos.z, hp: boss.hp, alive: boss.alive, yaw: boss.yaw, path: boss.path.length } : null; },
  get chef() {
    return chef ? {
      x: chef.pos.x, z: chef.pos.z, hp: chef.hp, alive: chef.alive, jumpY: chef.jumpY || 0,
      bubble: chef.bubbleEl ? chef.bubbleEl.textContent : '',
      bubbleVisible: !!(chef.bubbleEl && chef.bubbleEl.style.display !== 'none'),
    } : null;
  },
  get customers() {
    return customers.map((c) => ({
      idx: c.idx, table: c.def.table, x: c.pos.x, z: c.pos.z, state: c.state, hp: c.hp, alive: c.alive,
      patience: c.patience, patienceMax: c.patienceMax, order: c.order ? { ...c.order, garnishes: [...c.order.garnishes] } : null,
      bubble: c.bubbleEl ? c.bubbleEl.textContent : null,
      bubbleVisible: !!(c.bubbleEl && c.bubbleEl.style.display !== 'none' && c.root.visible),
    }));
  },
  startGame, goPostal, tryPunch, addDish, toggleGarnish, clearPlatter, openPrep, closePrep, interact, pushDish, showEnd,
  forceOrder: debugForceOrder,
  restart() { if (state === 'playing') state = 'paused'; startGame(); },
  setTimeScale(v) { debugTimeScale = Math.max(0, Number(v) || 1); },
  sim(seconds, step = 1 / 30, doRender = true) {
    let left = seconds;
    while (left > 1e-6) {
      const s = Math.min(step, left);
      update(s * debugTimeScale);
      left -= s;
    }
    updateBubblesPositions();
    if (doRender) render();
    return { state, served, walkouts, score, deadTargets, totalTargets, endReason };
  },
  teleport(x, z, yaw = player.yaw, pitch = player.pitch) {
    player.pos.set(x, 0, z);
    resolveCircle(player.pos, PLAYER_RADIUS);
    player.yaw = yaw; player.pitch = pitch;
    updatePlayer(0);
    render();
    return { x: player.pos.x, z: player.pos.z };
  },
  lookAt(x, z) {
    player.yaw = Math.atan2(-(x - player.pos.x), -(z - player.pos.z));
    updatePlayer(0);
    return player.yaw;
  },
  faceBoss() { if (!boss) return null; this.lookAt(boss.pos.x, boss.pos.z); return { yaw: player.yaw }; },
  faceChef() { if (!chef) return null; this.lookAt(chef.pos.x, chef.pos.z); return { yaw: player.yaw }; },
  faceCustomer(idx) { const c = customers[idx]; if (!c) return null; this.lookAt(c.pos.x, c.pos.z); return { yaw: player.yaw }; },
};

resize();
setupTitle();
requestAnimationFrame(frame);

