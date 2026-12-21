import * as THREE from 'three';
import { buildRestaurant, decalTextures, HALL } from './src/world.js';
import {
  createGremlin, createBoss, createBroomView, createShotgunModel, createMuzzleTexture,
} from './src/models.js';

/* ============================================================
   1001 NIGHTS — GRAVEYARD SHIFT
   First-person broom rampage in a restaurant modelled on the
   supplied 1001 Nuits photos. Targets are acid-green gremlins.
   ============================================================ */

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;

const TOTAL_GREMLINS = 10;
const PLAYER_RADIUS = 0.38;
const BEST_KEY = 'nights1001.best';
const SOUND_KEY = 'nights1001.sound';

function angleLerp(a, b, t) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
}

function loadBest() {
  try { return Math.max(0, parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0); } catch { return 0; }
}

/* ---------- DOM ---------- */

const ui = {
  stage: $('stage'), canvas: $('game'),
  goreOverlay: $('goreOverlay'), saltOverlay: $('saltOverlay'), berserkOverlay: $('berserkOverlay'),
  hurtOverlay: $('hurtOverlay'), flashOverlay: $('flashOverlay'),
  gremlinCount: $('gremlinCount'), messCount: $('messCount'), scoreValue: $('scoreValue'),
  ragePanel: $('ragePanel'), rageFill: $('rageFill'), rageStatus: $('rageStatus'),
  weaponPanel: $('weaponPanel'), weaponName: $('weaponName'), ammoValue: $('ammoValue'),
  slotBroom: $('slotBroom'), slotShotgun: $('slotShotgun'),
  crosshair: $('crosshair'), hitmarker: $('hitmarker'),
  bossPanel: $('bossPanel'), bossFill: $('bossFill'),
  toast: $('toast'), interact: $('interactPrompt'), promptText: $('promptText'),
  subtitle: $('subtitle'), keyHint: $('keyHint'), berserkBanner: $('berserkBanner'), popups: $('popups'),
  startScreen: $('startScreen'), pauseScreen: $('pauseScreen'), endScreen: $('endScreen'),
  startBtn: $('startBtn'), resumeBtn: $('resumeBtn'), restartBtn: $('restartBtn'), againBtn: $('againBtn'),
  pauseBtn: $('pauseBtn'), soundBtn: $('soundBtn'), lockHelper: $('lockHelper'),
  endEyebrow: $('endEyebrow'), endTitle: $('endTitle'), endCopy: $('endCopy'), bossVerdict: $('bossVerdict'),
  finalKills: $('finalKills'), finalScore: $('finalScore'), finalCombo: $('finalCombo'), finalMess: $('finalMess'),
  bestLine: $('bestLine'),
};

/* ============================================================
   AUDIO — tiny Web Audio synth, no files
   ============================================================ */

let actx = null;
let master = null;
let soundOn = true;
try { soundOn = localStorage.getItem(SOUND_KEY) !== 'off'; } catch { /* ignore */ }
let roomTone = null;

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
    const filt = a.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 190;
    const g = a.createGain(); g.gain.value = 0.14;
    src.connect(filt); filt.connect(g); g.connect(master); src.start();
    const hum = a.createOscillator(); hum.type = 'sine'; hum.frequency.value = 52;
    const hg = a.createGain(); hg.gain.value = 0.016;
    hum.connect(hg); hg.connect(master); hum.start();
    roomTone = { src, hum };
  } catch { /* ignore */ }
}

const sfx = {
  click() { tone({ freq: 520, to: 440, dur: 0.06, type: 'triangle', vol: 0.06 }); },
  swing(heavy) {
    noise({ dur: heavy ? 0.22 : 0.16, vol: heavy ? 0.15 : 0.1, freq: heavy ? 900 : 1600, q: 0.6, sweepTo: heavy ? 220 : 430 });
    tone({ freq: heavy ? 130 : 210, to: 70, dur: 0.16, type: 'sine', vol: heavy ? 0.07 : 0.035 });
  },
  hit(heavy) {
    noise({ dur: 0.09, vol: heavy ? 0.16 : 0.1, freq: 700, q: 0.7, type: 'lowpass', sweepTo: 180 });
    tone({ freq: heavy ? 190 : 250, to: 62, dur: 0.14, type: 'triangle', vol: 0.15 });
    noise({ dur: 0.06, vol: 0.07, freq: 2300, q: 0.8, type: 'bandpass', delay: 0.02 });
  },
  kill(heavy) {
    noise({ dur: 0.24, vol: 0.2, freq: 820, q: 0.6, type: 'lowpass', sweepTo: 90 });
    tone({ freq: 150, to: 38, dur: 0.28, type: 'sawtooth', vol: 0.14 });
    noise({ dur: 0.12, vol: 0.1, freq: 2600, q: 1.2, type: 'bandpass', delay: 0.035, sweepTo: 700 });
    if (heavy) tone({ freq: 90, to: 30, dur: 0.45, type: 'sine', vol: 0.2, delay: 0.02 });
  },
  splat(dist = 0) {
    const v = clamp(1 / (1 + dist * 0.22), 0.12, 1);
    noise({ dur: 0.18, vol: 0.13 * v, freq: 1900, q: 0.7, type: 'bandpass', sweepTo: 420 });
    tone({ freq: 300, to: 110, dur: 0.1, type: 'sine', vol: 0.07 * v });
  },
  kick(dist = 0) {
    const v = clamp(1 / (1 + dist * 0.2), 0.1, 1);
    noise({ dur: 0.14, vol: 0.14 * v, freq: 420, q: 0.7, type: 'lowpass', sweepTo: 110 });
    for (let i = 0; i < 3; i++) tone({ freq: 280 + i * 190, to: 150, dur: 0.08, type: 'triangle', vol: 0.06 * v, delay: 0.04 + i * 0.045 });
  },
  salt(dist = 0) {
    const v = clamp(1 / (1 + dist * 0.16), 0.12, 1);
    noise({ dur: 0.26, vol: 0.085 * v, freq: 5400, q: 0.5, type: 'highpass' });
    noise({ dur: 0.14, vol: 0.045 * v, freq: 7200, q: 0.6, type: 'highpass', delay: 0.08 });
  },
  laugh(dist = 0) {
    const v = clamp(1 / (1 + dist * 0.3), 0.07, 1) * 0.055;
    const base = rand(560, 760);
    for (let i = 0; i < 4; i++) {
      tone({ freq: base + (i % 2) * 190, to: base + 80 + (i % 2) * 140, dur: 0.085, type: 'square', vol: v, delay: i * 0.105 });
    }
  },
  shotgun() {
    noise({ dur: 0.45, vol: 0.36, freq: 2400, q: 0.5, type: 'lowpass', sweepTo: 70 });
    noise({ dur: 0.12, vol: 0.22, freq: 4200, q: 0.7, type: 'highpass' });
    tone({ freq: 96, to: 28, dur: 0.36, type: 'sine', vol: 0.34 });
    tone({ freq: 220, to: 45, dur: 0.2, type: 'triangle', vol: 0.2 });
    noise({ dur: 0.05, vol: 0.1, freq: 900, q: 1, type: 'bandpass', delay: 0.56 });
    noise({ dur: 0.06, vol: 0.1, freq: 600, q: 1, type: 'bandpass', delay: 0.68 });
  },
  pickup() {
    noise({ dur: 0.06, vol: 0.1, freq: 1500, q: 1.2, type: 'bandpass' });
    tone({ freq: 700, to: 1200, dur: 0.12, type: 'triangle', vol: 0.08, delay: 0.08 });
    noise({ dur: 0.07, vol: 0.11, freq: 1200, q: 1.1, type: 'bandpass', delay: 0.2 });
    tone({ freq: 320, to: 160, dur: 0.16, type: 'sawtooth', vol: 0.06, delay: 0.35 });
  },
  berserkStart() {
    tone({ freq: 70, to: 210, dur: 0.55, type: 'sawtooth', vol: 0.2 });
    tone({ freq: 104, to: 320, dur: 0.55, type: 'square', vol: 0.06 });
    noise({ dur: 0.7, vol: 0.2, freq: 300, q: 0.6, type: 'lowpass', sweepTo: 2800 });
  },
  berserkEnd() {
    tone({ freq: 190, to: 45, dur: 0.55, type: 'sawtooth', vol: 0.12 });
    noise({ dur: 0.5, vol: 0.1, freq: 1200, q: 0.5, type: 'lowpass', sweepTo: 120 });
  },
  bossGrowl() {
    tone({ freq: 82, to: 58, dur: 0.38, type: 'sawtooth', vol: 0.11 });
    tone({ freq: 122, to: 86, dur: 0.32, type: 'square', vol: 0.035, delay: 0.02 });
  },
  bossEnter() {
    tone({ freq: 62, to: 44, dur: 0.8, type: 'sawtooth', vol: 0.18 });
    tone({ freq: 92, to: 68, dur: 0.7, type: 'square', vol: 0.05, delay: 0.08 });
    noise({ dur: 0.5, vol: 0.12, freq: 160, q: 0.5, type: 'lowpass' });
  },
  bossHurt() {
    tone({ freq: 150, to: 82, dur: 0.24, type: 'sawtooth', vol: 0.15 });
    noise({ dur: 0.14, vol: 0.15, freq: 500, q: 0.6, type: 'lowpass' });
  },
  bossDie() {
    tone({ freq: 120, to: 30, dur: 0.85, type: 'sawtooth', vol: 0.22 });
    noise({ dur: 0.75, vol: 0.28, freq: 1200, q: 0.5, type: 'lowpass', sweepTo: 70 });
    tone({ freq: 55, to: 24, dur: 0.9, type: 'sine', vol: 0.3, delay: 0.05 });
  },
  clockOut() {
    [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.1, delay: i * 0.11 }));
  },
  denied() { tone({ freq: 150, to: 110, dur: 0.14, type: 'square', vol: 0.07 }); },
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
scene.fog = new THREE.FogExp2(0x150d0a, 0.012);

const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.05, 80);
camera.rotation.order = 'YXZ';
scene.add(camera);

const world = buildRestaurant(scene);

// weapon / viewmodel scene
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

const broomView = createBroomView();
broomView.scale.setScalar(0.44);
viewScene.add(broomView);
const shotgunView = createShotgunModel();
viewScene.add(shotgunView);
const muzzleTexture = createMuzzleTexture();
const viewFlash = new THREE.Sprite(new THREE.SpriteMaterial({
  map: muzzleTexture, color: 0xfff1c8, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
}));
viewFlash.position.set(0, 0.0, -0.85);
viewFlash.scale.set(0.85, 0.85, 1);
viewFlash.visible = false;
shotgunView.add(viewFlash);

const BROOM_BASE = new THREE.Vector3(0.77, -0.56, -0.5);
const SHOTGUN_BASE = new THREE.Vector3(0.235, -0.255, -0.56);
broomView.position.copy(BROOM_BASE);
shotgunView.position.copy(SHOTGUN_BASE);
shotgunView.rotation.set(0.015, -0.045, 0.015);
shotgunView.visible = false;

// world shotgun hidden under the prep station
const worldGun = createShotgunModel();
worldGun.position.copy(world.gunPoint);
worldGun.position.set(-9.58, 0.425, -4.93);
worldGun.rotation.set(0.0, 0.28, 0.0);
worldGun.scale.setScalar(0.92);
scene.add(worldGun);

const gunGlowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,236,170,.95)'); g.addColorStop(0.3, 'rgba(255,190,90,.5)'); g.addColorStop(1, 'rgba(255,150,50,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const gunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gunGlowTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
gunGlow.position.set(-9.45, 0.48, -4.7);
gunGlow.scale.set(1.0, 1.0, 1);
scene.add(gunGlow);

// muzzle light for the main scene
const muzzleLight = new THREE.PointLight(0xffb35c, 0, 11, 2);
scene.add(muzzleLight);
let muzzleLightT = 0;

// rain of green / red globs is done with pooled meshes in scene
const decalGeo = new THREE.PlaneGeometry(1, 1);
const decalMats = {
  salt: new THREE.MeshBasicMaterial({ map: decalTextures.salt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  goo: new THREE.MeshBasicMaterial({ map: decalTextures.goo, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  blood: new THREE.MeshBasicMaterial({ map: decalTextures.blood, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
};

/* ---------- full-screen overlays ---------- */

function makeSplatOverlay(kind) {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const x = c.getContext('2d');
  const cols = kind === 'goo'
    ? ['rgba(92,158,32,.92)', 'rgba(140,205,62,.86)', 'rgba(52,98,18,.94)', 'rgba(178,232,92,.85)']
    : ['rgba(116,10,8,.94)', 'rgba(164,20,14,.9)', 'rgba(64,4,4,.95)', 'rgba(206,34,24,.84)'];
  for (let i = 0; i < 34; i++) {
    const side = Math.floor(Math.random() * 4);
    let px, py;
    if (side === 0) { px = rand(0, 1280); py = rand(-10, 130); }
    else if (side === 1) { px = rand(0, 1280); py = rand(590, 730); }
    else if (side === 2) { px = rand(-10, 180); py = rand(0, 720); }
    else { px = rand(1100, 1290); py = rand(0, 720); }
    const r = rand(18, 72);
    x.fillStyle = pick(cols);
    for (let k = 0; k < 5; k++) {
      x.beginPath();
      x.ellipse(px + rand(-r, r), py + rand(-r, r) * 0.7, r * rand(0.3, 0.9), r * rand(0.25, 0.8), rand(TAU), 0, TAU);
      x.fill();
    }
    for (let k = 0; k < 9; k++) {
      const a = rand(TAU), d = r * rand(1.1, 2.7);
      x.beginPath();
      x.arc(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.75, rand(1.5, r * 0.19), 0, TAU);
      x.fill();
    }
  }
  return c.toDataURL('image/png');
}

function makeSaltOverlay() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const x = c.getContext('2d');
  const edge = x.createRadialGradient(640, 360, 180, 640, 360, 760);
  edge.addColorStop(0, 'rgba(255,255,255,0)');
  edge.addColorStop(0.72, 'rgba(240,248,255,.14)');
  edge.addColorStop(1, 'rgba(255,255,255,.62)');
  x.fillStyle = edge; x.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 300; i++) {
    const a = rand(TAU), d = Math.pow(Math.random(), 0.5) * 710;
    const px = 640 + Math.cos(a) * d * 1.15, py = 360 + Math.sin(a) * d * 0.8;
    x.save(); x.translate(px, py); x.rotate(rand(TAU));
    const s = rand(0.7, 3.4);
    x.fillStyle = Math.random() > 0.3 ? 'rgba(255,255,255,.82)' : 'rgba(206,234,250,.82)';
    x.fillRect(-s, -s, s * 2, s * 2);
    x.restore();
  }
  return c.toDataURL('image/png');
}

const overlayURL = { goo: makeSplatOverlay('goo'), blood: makeSplatOverlay('blood') };
ui.saltOverlay.style.backgroundImage = `url(${makeSaltOverlay()})`;
let goreFadeTimer = 0;
function flashGore(kind, strength, dur = 1.0) {
  ui.goreOverlay.style.backgroundImage = `url(${overlayURL[kind] || overlayURL.goo})`;
  ui.goreOverlay.style.transitionDuration = '0.04s';
  ui.goreOverlay.style.opacity = String(clamp(strength, 0, 1));
  clearTimeout(goreFadeTimer);
  goreFadeTimer = setTimeout(() => {
    ui.goreOverlay.style.transitionDuration = `${dur}s`;
    ui.goreOverlay.style.opacity = '0';
  }, 70);
}
function flashScreen(strength, color = '#fff3d6', dur = 0.25) {
  ui.flashOverlay.style.background = `radial-gradient(circle at center, ${color}, transparent 72%)`;
  ui.flashOverlay.style.transitionDuration = '0.03s';
  ui.flashOverlay.style.opacity = String(clamp(strength, 0, 1));
  setTimeout(() => { ui.flashOverlay.style.transitionDuration = `${dur}s`; ui.flashOverlay.style.opacity = '0'; }, 45);
}

/* ============================================================
   COLLISION GRID + PATHFINDING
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
  return best || { x: cellX(25), z: cellZ(27) };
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
        if (di && dj) {
          if (gBlocked[cj * GRID.cols + ni] || gBlocked[nj * GRID.cols + ci]) continue;
        }
        const step = di && dj ? 1.4142 : 1;
        const ng = g[cur] + step;
        if (ng < g[nidx]) {
          g[nidx] = ng; came[nidx] = cur;
          heap.push(ng + h(nidx), nidx);
        }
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
  // string-pull smoothing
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

function randomWalkable() {
  const idx = walkable[Math.floor(Math.random() * walkable.length)];
  return { x: cellX(idx % GRID.cols), z: cellZ((idx / GRID.cols) | 0) };
}

/* ============================================================
   STATE
   ============================================================ */

let state = 'title';
let elapsedReal = 0, elapsed = 0, lastTs = performance.now();
const player = {
  pos: new THREE.Vector3(0, 0, 11.34), yaw: 0, pitch: 0.055, vx: 0, vz: 0,
  bob: 0, moveAmt: 0, salted: 0, roll: 0,
};
const keys = new Set();
let attackHeld = false, attackKeyHeld = false;

let swingT = -1, swingDur = 0.3, swingCd = 0, swingHitDone = false, swingDir = 1;
let fireCd = 0, pumpT = 0, viewKick = 0;
let rage = 100, berserk = false, berserkTime = 0, berserkDur = 8.5;
let hasShotgun = false, activeWeapon = 'broom', ammo = 0;
let gremlins = [], boss = null, bossSpawned = false, bossDead = false, bossDecision = 'spared', bossHp = 100;
let gibs = [], floorDecals = [], messGroups = [], messCount = 0, decalSeq = 0;
let score = 0, killed = 0, combo = 0, comboTimer = 0, bestCombo = 1;
let screenShake = 0, slowMo = 0, endPending = null, gameOver = false, pendingBossAt = Infinity;
let subtitleT = 0, toastT = 0, hintT = 0, bossTauntCd = 0, bossLineIdx = 0;
let lastPrompt = '';
let best = loadBest();

/* ============================================================
   DECALS, GIBS, DEBRIS
   ============================================================ */

function addFloorDecal(x, z, type, scale = 1, rot = Math.random() * TAU) {
  if (floorDecals.length >= 58) {
    const old = floorDecals.shift();
    scene.remove(old.mesh);
  }
  const m = new THREE.Mesh(decalGeo, decalMats[type]);
  m.rotation.set(-Math.PI / 2, 0, rot);
  m.position.set(x, 0.022 + (decalSeq++ % 12) * 0.0007, z);
  m.scale.set(scale * rand(0.86, 1.14), scale * rand(0.86, 1.14), 1);
  m.renderOrder = 1;
  scene.add(m);
  floorDecals.push({ mesh: m, type });
  return m;
}

const G_GEO = {
  blob: new THREE.SphereGeometry(0.07, 7, 5),
  chunk: new THREE.IcosahedronGeometry(0.085, 0),
  shard: new THREE.TetrahedronGeometry(0.09),
  bone: new THREE.BoxGeometry(0.16, 0.036, 0.04),
  limb: new THREE.CapsuleGeometry(0.048, 0.13, 3, 6),
  eye: new THREE.SphereGeometry(0.06, 8, 6),
  tooth: new THREE.BoxGeometry(0.03, 0.048, 0.025),
  grain: new THREE.BoxGeometry(0.03, 0.03, 0.03),
  fry: new THREE.BoxGeometry(0.022, 0.022, 0.14),
  paper: new THREE.IcosahedronGeometry(0.085, 0),
  can: new THREE.CylinderGeometry(0.035, 0.035, 0.13, 8),
};
const gm = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const G_MAT = {
  goo: [gm(0x92df3c, 0.45), gm(0x70bd2f, 0.5), gm(0x4d991f, 0.5), gm(0xb9ef66, 0.42)],
  blood: [gm(0xa71610, 0.45), gm(0x7e0c09, 0.5), gm(0xd33625, 0.42), gm(0x590707, 0.5)],
  bone: gm(0xefe6ce, 0.6),
  eye: gm(0xf4f0df, 0.35),
  tooth: gm(0xf0ead6, 0.45),
  coat: gm(0xe9e5dc, 0.82),
  shirt: gm(0x25262b, 0.84),
  pants: gm(0x1e2129, 0.86),
  hoodies: [gm(0xd87b1f, 0.86), gm(0x6a55b8, 0.86), gm(0x2a9a95, 0.86), gm(0xc43b52, 0.86), gm(0xd9a41f, 0.86), gm(0x3273c4, 0.86)],
  grain: gm(0xfbfbff, 0.85, 0.05),
  fry: gm(0xe5b13e, 0.82),
  paper: gm(0xe9dfca, 0.92),
  can: gm(0xb9bdc0, 0.32, 0.8),
  leaf: gm(0x6c9a39, 0.9),
  shard: gm(0xf0ece2, 0.5),
  salt: gm(0xf4fbff, 0.8),
  wood: gm(0xc49a5e, 0.8),
};
const MAX_GIBS = 180;

function addGib(geo, mat, x, y, z, vx, vy, vz, life, kind = 'gib', scale = 1) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(scale);
  mesh.rotation.set(rand(TAU), rand(TAU), rand(TAU));
  scene.add(mesh);
  gibs.push({
    mesh, vx, vy, vz, life, kind, age: 0, bounces: 0, gravity: kind === 'grain' ? 7.5 : 11.5,
    sx: rand(-11, 11), sy: rand(-11, 11), sz: rand(-11, 11),
    invMass: kind === 'bloodGlob' ? 0.4 : 1, baseScale: scale, rest: 0.045 * scale + 0.015, settled: false,
  });
  while (gibs.length > MAX_GIBS) {
    const old = gibs.shift();
    scene.remove(old.mesh);
  }
}

function spawnGore(pos, kind, count, dirX = 0, dirZ = 0, big = false) {
  const goo = kind === 'goo';
  const blobMats = goo ? G_MAT.goo : G_MAT.blood;
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    let geo, mat, scale = rand(0.7, 1.45);
    if (r < 0.62) {
      geo = Math.random() < 0.55 ? G_GEO.chunk : G_GEO.blob;
      mat = pick(blobMats);
    } else if (r < 0.72) {
      geo = Math.random() < 0.5 ? G_GEO.limb : G_GEO.bone;
      mat = goo ? pick(blobMats) : pick([G_MAT.shirt, G_MAT.coat, G_MAT.bone]);
    } else if (r < 0.8) {
      geo = G_GEO.eye; mat = G_MAT.eye; scale = rand(0.7, 1.05);
    } else if (r < 0.88) {
      geo = Math.random() < 0.5 ? G_GEO.tooth : G_GEO.bone; mat = goo ? G_MAT.bone : G_MAT.tooth; scale = rand(0.8, 1.2);
    } else if (r < 0.95) {
      geo = G_GEO.shard; mat = goo ? pick(G_MAT.hoodies) : pick([G_MAT.coat, G_MAT.shirt]); scale = rand(0.8, 1.5);
    } else {
      geo = G_GEO.blob; mat = pick(blobMats); scale = rand(1.6, 2.4);
    }
    const speed = big ? 1.25 : 1;
    const vx = dirX * rand(1.0, 4.8) * speed + rand(-2.7, 2.7);
    const vy = rand(1.0, 4.6) * (big ? 1.25 : 1);
    const vz = dirZ * rand(1.0, 4.8) * speed + rand(-2.7, 2.7);
    addGib(geo, mat, pos.x + rand(-0.22, 0.22), Math.max(0.16, pos.y + rand(-0.28, 0.3)), pos.z + rand(-0.22, 0.22), vx, vy, vz, rand(4.2, 7.5), 'gib', scale);
  }
}

function spawnGrains(x, z, count, colorMat = G_MAT.grain, spread = 0.34, up = 3.2) {
  for (let i = 0; i < count; i++) {
    addGib(G_GEO.grain, colorMat, x + rand(-spread, spread), rand(0.05, 0.2), z + rand(-spread, spread), rand(-1.6, 1.6), rand(0.8, up), rand(-1.6, 1.6), rand(0.7, 1.25), 'grain', rand(0.6, 1.5));
  }
}

function spawnSaltMess(x, z, fx, fz) {
  addFloorDecal(x, z, 'salt', 1.35);
  addFloorDecal(x + fx * 0.45 + rand(-0.25, 0.25), z + fz * 0.45 + rand(-0.25, 0.25), 'salt', 0.95, rand(0.7, 1.5));
  spawnGrains(x + fx * 0.25, z + fz * 0.25, 9, G_MAT.salt, 0.34, 3.4);
  messCount++;
  const fxp = x + fx * 0.55, fzp = z + fz * 0.55;
  if (Math.random() < 0.55) spawnGrains(x + fx * 0.2, z + fz * 0.2, 6, G_MAT.grain, 0.2, 2.4);
  return { x: fxp, z: fzp };
}

function spawnDebrisMess(x, z, fx, fz) {
  const g = new THREE.Group();
  g.position.set(x, 0.03, z);
  const pieces = [
    [G_GEO.paper, G_MAT.paper, 0, 0.07, 0, 0.85, 0.7, 0.85, 0.6],
    [G_GEO.fry, G_MAT.fry, -0.28, 0.03, 0.14, 0.5, 0.5, 0.5, 1.0],
    [G_GEO.fry, G_MAT.fry, -0.16, 0.03, -0.2, 0.3, 0.3, 0.3, 0.85],
    [G_GEO.can, G_MAT.can, 0.26, 0.065, 0.12, 0.25, 0.25, 0.25, 0.95],
    [G_GEO.shard, G_MAT.shard, 0.08, 0.025, -0.3, 0.4, 0.4, 0.4, 0.9],
    [G_GEO.leaf, G_MAT.leaf, -0.36, 0.04, -0.1, 0.65, 0.65, 0.65, 0.55],
    [G_GEO.fry, G_MAT.fry, 0.34, 0.03, -0.16, 0.3, 0.3, 0.3, 0.9],
  ];
  for (const [geo, mat, px, py, pz, sx, sy, sz, s] of pieces) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rand(-0.25, 0.25), rand(TAU), rand(-0.3, 0.3));
    m.scale.set(sx, sy, sz);
    g.add(m);
  }
  scene.add(g);
  messGroups.push(g);
  if (messGroups.length > 14) {
    const old = messGroups.shift();
    scene.remove(old);
  }
  // a few hot pieces still flying
  addGib(G_GEO.paper, G_MAT.paper, x, 0.12, z, fx * rand(1.5, 3.2) + rand(-1, 1), rand(1.4, 3.0), fz * rand(1.5, 3.2) + rand(-1, 1), rand(2.4, 3.8), 'debris', rand(0.6, 0.95));
  addGib(G_GEO.fry, G_MAT.fry, x, 0.12, z, fx * rand(1.8, 3.8) + rand(-1.4, 1.4), rand(1.8, 3.8), fz * rand(1.8, 3.8) + rand(-1.4, 1.4), rand(2.0, 3.2), 'debris', 1);
  addGib(G_GEO.can, G_MAT.can, x, 0.14, z, fx * rand(1.2, 2.8) + rand(-1.2, 1.2), rand(1.6, 3.2), fz * rand(1.2, 2.8) + rand(-1.2, 1.2), rand(2.4, 3.6), 'debris', rand(0.7, 1));
  spawnGrains(x, z, 4, G_MAT.fry, 0.2, 2.2);
  messCount++;
}

function updateGibs(dt) {
  for (let i = gibs.length - 1; i >= 0; i--) {
    const g = gibs[i];
    g.age += dt;
    if (!g.settled) {
      g.vy -= g.gravity * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.position.z += g.vz * dt;
      g.mesh.rotation.x += g.sx * dt;
      g.mesh.rotation.y += g.sy * dt;
      g.mesh.rotation.z += g.sz * dt;
      if (g.mesh.position.y < g.rest) {
        g.mesh.position.y = g.rest;
        if (Math.abs(g.vy) > 1.0 && g.bounces < 2 && g.kind !== 'grain') {
          g.vy = -g.vy * 0.32;
          g.vx *= 0.62; g.vz *= 0.62;
          g.sx *= 0.6; g.sy *= 0.6; g.sz *= 0.6;
          g.bounces++;
        } else {
          g.vy = 0; g.vx = 0; g.vz = 0; g.settled = true;
          if (g.kind === 'grain') g.mesh.rotation.x = 0;
        }
      }
    }
    if (g.kind === 'grain' && g.age > g.life * 0.55) {
      g.mesh.scale.setScalar(Math.max(0.001, g.baseScale * (1 - (g.age - g.life * 0.55) / (g.life * 0.45))));
    }
    if (g.age > g.life) {
      scene.remove(g.mesh);
      gibs.splice(i, 1);
    }
  }
}

/* ============================================================
   HUD HELPERS
   ============================================================ */

function showToast(text, cls = '', dur = 2.3) {
  ui.toast.textContent = text;
  ui.toast.className = `toast ${cls}`.trim();
  void ui.toast.offsetWidth;
  toastT = dur;
}

function showSubtitle(text, cls = '', dur = 2.6) {
  ui.subtitle.textContent = text;
  ui.subtitle.className = `subtitle ${cls}`.trim();
  void ui.subtitle.offsetWidth;
  subtitleT = dur;
}

function hideSubtitle() {
  subtitleT = 0;
  ui.subtitle.className = 'subtitle hidden';
}

function spawnPopup(pos, text, cls = '') {
  const v = new THREE.Vector3(pos.x, pos.y, pos.z).project(camera);
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || v.z > 1 || v.z < -1) return;
  const el = document.createElement('div');
  el.className = `popup ${cls}`.trim();
  el.textContent = text;
  el.style.left = `${clamp((v.x * 0.5 + 0.5) * 100, 4, 96)}%`;
  el.style.top = `${clamp((-v.y * 0.5 + 0.5) * 100, 8, 90)}%`;
  ui.popups.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

function triggerHitmarker(kill = false) {
  ui.hitmarker.classList.remove('show', 'kill');
  void ui.hitmarker.offsetWidth;
  ui.hitmarker.classList.add('show');
  if (kill) ui.hitmarker.classList.add('kill');
}

function flashStat() {
  const el = ui.scoreValue.parentElement;
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}

/* ============================================================
   PLAYER COMBAT
   ============================================================ */

function eyeHeight() {
  return 1.72 + Math.sin(player.bob * 2) * 0.03 * player.moveAmt;
}

function forwardDir() {
  return new THREE.Vector3(-Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch));
}

function tryAttack() {
  if (state !== 'playing' || gameOver) return;
  if (activeWeapon === 'shotgun' && hasShotgun) {
    if (fireCd > 0) return;
    if (ammo > 0) fireShotgun();
    else { sfx.denied(); switchWeapon('broom'); }
    return;
  }
  if (swingCd > 0) return;
  swingT = 0;
  swingHitDone = false;
  swingDur = berserk ? 0.25 : 0.31;
  swingCd = berserk ? 0.21 : 0.35;
  sfx.swing(berserk);
}

function resolveBroomHit() {
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const reach = berserk ? 2.95 : 2.2;
  const cone = Math.cos(berserk ? 1.22 : 0.95);
  let hitAny = false;
  for (const g of gremlins) {
    if (g.dead) continue;
    const dx = g.x - player.pos.x, dz = g.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > reach + 0.25) continue;
    const dot = (dx * fx + dz * fz) / (d || 1);
    if (d < 0.8 || dot >= cone) {
      hitAny = true;
      hitGremlin(g, fx, fz, d);
    }
  }
  if (boss && !bossDead) {
    const dx = boss.x - player.pos.x, dz = boss.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    const dot = (dx * fx + dz * fz) / (d || 1);
    if (d <= reach + 0.55 && (d < 1.1 || dot >= Math.cos(berserk ? 1.05 : 0.78))) {
      hitAny = true;
      damageBoss(berserk ? 26 : 16, 'broom', false, { x: fx, z: fz });
    }
  }
  if (hitAny) screenShake = Math.max(screenShake, berserk ? 0.55 : 0.28);
}

function hitGremlin(g, fx, fz, dist) {
  if (g.dead) return;
  const heavy = berserk;
  g.stun = Math.max(g.stun, 0.27);
  g.action = null;
  g.hurt = 0.25;
  g.knockVx += fx * (heavy ? 7.5 : 5.0);
  g.knockVz += fz * (heavy ? 7.5 : 5.0);
  g.retarget = 0.05;
  g.hp -= heavy ? 3 : 1;
  const chest = { x: g.x, y: 0.78 * g.scale, z: g.z };
  spawnGore(chest, 'goo', heavy ? 13 : 6, fx, fz, heavy);
  spawnPopup({ x: g.x, y: 1.32, z: g.z }, heavy ? 'CRUNCH' : 'THWACK', heavy ? 'goo' : 'beige');
  if (g.hp <= 0) {
    killGremlin(g, heavy ? 'berserk' : 'broom', fx, fz);
    return;
  }
  triggerHitmarker(false);
  sfx.hit(heavy);
  sfx.splat(dist);
  const gain = heavy ? 60 : 25;
  score += gain;
  flashStat();
  spawnPopup({ x: g.x, y: 1.62, z: g.z }, `+${gain}`, 'goo');
  rage = Math.min(100, rage + (berserk ? 3 : 5));
  screenShake = Math.max(screenShake, heavy ? 0.45 : 0.26);
}

function killGremlin(g, cause, fx, fz) {
  if (g.dead) return;
  g.dead = true;
  scene.remove(g.root);
  killed++;
  combo = comboTimer > 0 ? combo + 1 : 1;
  comboTimer = 4.2;
  const mult = Math.min(6, combo);
  bestCombo = Math.max(bestCombo, mult);
  const base = cause === 'shotgun' ? 300 : cause === 'berserk' ? 220 : 150;
  const gain = Math.round(base * mult * (berserk ? 2 : 1));
  score += gain;
  flashStat();
  rage = berserk ? Math.min(100, rage + 7) : Math.min(100, rage + 24);
  const heavy = cause !== 'broom' || berserk;
  const chest = { x: g.x, y: 0.78 * g.scale, z: g.z };
  spawnGore(chest, 'goo', cause === 'shotgun' ? 44 : cause === 'berserk' ? 34 : 22, fx, fz, heavy);
  addFloorDecal(g.x + rand(-0.25, 0.25), g.z + rand(-0.25, 0.25), 'goo', cause === 'shotgun' ? rand(1.9, 2.4) : rand(1.35, 1.8));
  spawnPopup({ x: g.x, y: 1.58, z: g.z }, `+${gain}${mult > 1 ? `  x${mult}` : ''}`, 'gold big');
  const word = cause === 'shotgun'
    ? pick(['OBLITERATED', 'PAINTED THE WALL', 'GIBBED'])
    : cause === 'berserk'
      ? pick(['PULPED', 'MISTED', 'LIQUIDATED', 'SALTED & SERVED'])
      : pick(['SPLAT', 'SQUISHED', 'BROOMED', 'GIBBED']);
  if (combo >= 2 || cause !== 'broom' || Math.random() < 0.4) {
    spawnPopup({ x: g.x, y: 2.0, z: g.z }, word, cause === 'shotgun' ? 'red big' : 'goo big');
  }
  triggerHitmarker(true);
  sfx.kill(heavy);
  flashGore('goo', clamp(0.3 + mult * 0.065, 0, 0.7), 1.15);
  screenShake = Math.max(screenShake, cause === 'shotgun' ? 0.75 : heavy ? 0.6 : 0.4);
  if (killed >= TOTAL_GREMLINS && pendingBossAt === Infinity) {
    pendingBossAt = elapsed + 1.5;
    showToast('FLOOR CLEARED... FOR NOW', '', 2.0);
  }
}

function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = cx - ox, ly = cy - oy, lz = cz - oz;
  const t0 = lx * dx + ly * dy + lz * dz;
  if (t0 < 0) return null;
  const d2 = lx * lx + ly * ly + lz * lz - t0 * t0;
  const r2 = r * r;
  if (d2 > r2) return null;
  const t = t0 - Math.sqrt(r2 - d2);
  return t < 0.15 ? null : t;
}

function fireShotgun() {
  if (ammo <= 0) { switchWeapon('broom'); return; }
  ammo--;
  fireCd = 0.95;
  pumpT = 0.62;
  viewKick = 1;
  sfx.shotgun();
  screenShake = Math.max(screenShake, 0.8);
  flashScreen(0.42, '#ffd58a', 0.35);
  viewFlash.visible = true;
  viewFlash.material.rotation = rand(TAU);
  viewFlash.scale.setScalar(rand(0.78, 1.05));
  muzzleLightT = 0.08;
  const origin = camera.position.clone();
  const base = forwardDir();
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const up = new THREE.Vector3().crossVectors(right, base).normalize();
  muzzleLight.position.copy(origin).addScaledVector(base, 0.9);
  muzzleLight.intensity = 130;

  const targets = [];
  for (const g of gremlins) {
    if (g.dead) continue;
    targets.push({ ref: g, isBoss: false, spheres: [{ x: g.x, y: 0.62 * g.scale, z: g.z, r: 0.47 * g.scale, head: false }, { x: g.x, y: 1.05 * g.scale, z: g.z, r: 0.36 * g.scale, head: true }] });
  }
  if (boss && !bossDead) {
    targets.push({ ref: boss, isBoss: true, spheres: [{ x: boss.x, y: 1.3, z: boss.z, r: 0.64, head: false }, { x: boss.x, y: 2.04, z: boss.z, r: 0.36, head: true }] });
  }
  const hitMap = new Map();
  for (let p = 0; p < 12; p++) {
    const a = rand(TAU), rad = Math.sqrt(Math.random()) * 0.085;
    const dx = base.x + right.x * Math.cos(a) * rad + up.x * Math.sin(a) * rad;
    const dy = base.y + right.y * Math.cos(a) * rad + up.y * Math.sin(a) * rad;
    const dz = base.z + right.z * Math.cos(a) * rad + up.z * Math.sin(a) * rad;
    const len = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / len, ny = dy / len, nz = dz / len;
    let bestT = 17, hitRef = null, hitHead = false;
    for (const tgt of targets) {
      for (const s of tgt.spheres) {
        const t = raySphere(origin.x, origin.y, origin.z, nx, ny, nz, s.x, s.y, s.z, s.r);
        if (t !== null && t < bestT) { bestT = t; hitRef = tgt; hitHead = s.head; }
      }
    }
    if (hitRef) {
      let rec = hitMap.get(hitRef.ref);
      if (!rec) { rec = { tgt: hitRef, body: 0, head: 0 }; hitMap.set(hitRef.ref, rec); }
      rec.body++;
      if (hitHead) rec.head++;
    }
  }

  for (const rec of hitMap.values()) {
    if (rec.tgt.isBoss) {
      const dmg = rec.body * 9 + rec.head * 16;
      damageBoss(dmg, 'shotgun', rec.head >= 4, { x: base.x, z: base.z }, rec.head);
    } else {
      const g = rec.tgt.ref;
      if (!g.dead) killGremlin(g, 'shotgun', base.x, base.z);
    }
  }
  if (hitMap.size === 0) sfx.denied();
  if (ammo <= 0) {
    setTimeout(() => {
      if (state === 'playing' && !gameOver && activeWeapon === 'shotgun' && ammo <= 0) {
        showToast('OUT OF SHELLS', '', 1.4);
        switchWeapon('broom');
      }
    }, 650);
  }
}

function switchWeapon(w) {
  if (w === 'shotgun' && !hasShotgun) { sfx.denied(); return; }
  if (activeWeapon === w) return;
  activeWeapon = w;
  swingT = -1;
  pumpT = 0;
  fireCd = Math.max(fireCd, 0.28);
  sfx.click();
}

function pickupShotgun() {
  if (hasShotgun) return;
  hasShotgun = true;
  ammo = 8;
  worldGun.visible = false;
  gunGlow.visible = false;
  switchWeapon('shotgun');
  fireCd = 0.35;
  sfx.pickup();
  screenShake = 0.24;
  flashScreen(0.25, '#ffcf7a', 0.5);
  showToast('EASTER EGG: 12-GAUGE "EMERGENCY TOOL"', 'shotgun', 3.2);
  showSubtitle('You pulled the shotgun out from under the prep station. HR will never know.', 'gold', 3.2);
  spawnPopup({ x: player.pos.x, y: 1.35, z: player.pos.z - 0.8 }, 'SHOTGUN ACQUIRED', 'gold big');
  rage = Math.min(100, rage + 10);
}

function activateBerserk() {
  if (state !== 'playing' || gameOver || berserk || rage < 100) { if (state === 'playing' && !berserk) sfx.denied(); return; }
  berserk = true;
  berserkTime = 0;
  rage = 100;
  sfx.berserkStart();
  screenShake = Math.max(screenShake, 0.7);
  flashScreen(0.5, '#ff6a2a', 0.45);
  ui.berserkBanner.classList.remove('show');
  void ui.berserkBanner.offsetWidth;
  ui.berserkBanner.classList.add('show');
  showToast('BERSERK UNLEASHED', 'goo', 2.2);
  showSubtitle('BERSERK! Everything in here is a piñata.', 'gold', 2.3);
}

function endBerserk() {
  if (!berserk) return;
  berserk = false;
  rage = 0;
  sfx.berserkEnd();
  showToast('RAGE BURNED OUT', '', 1.8);
  flashScreen(0.16, '#ff3a1a', 0.45);
}

function updateCombat(dt) {
  if ((attackHeld || attackKeyHeld) && swingCd <= 0 && fireCd <= 0 && !gameOver) tryAttack();
  swingCd = Math.max(0, swingCd - dt);
  fireCd = Math.max(0, fireCd - dt);
  pumpT = Math.max(0, pumpT - dt);
  viewKick = Math.max(0, viewKick - dt * 5.6);
  if (swingT >= 0) {
    swingT += dt;
    const p = swingT / swingDur;
    if (!swingHitDone && p >= 0.42) {
      swingHitDone = true;
      resolveBroomHit();
    }
    if (p >= 1) swingT = -1;
  }
  if (berserk) {
    berserkTime += dt;
    rage = Math.max(0, rage - (100 / berserkDur) * dt);
    if (berserkTime >= berserkDur || rage <= 0) endBerserk();
  }
}

/* ============================================================
   GREMLIN AI
   ============================================================ */

const GREMLIN_QUIPS = [
  'Nyah nyah, can\'t catch us!', 'Salt storm incoming!', 'Hehehehehe!', 'Broom boy is maaaad!',
  'More salt! More salt!', 'Look at this mess!', 'You\'ll never mop this up!', 'Wheeeee!',
];

function spawnGremlins() {
  const used = [];
  world.spawnSeeds.forEach((seed, i) => {
    let pos = nearestWalkable(seed[0], seed[1]);
    let tries = 0;
    while (used.some((p) => Math.hypot(p.x - pos.x, p.z - pos.z) < 0.75) && tries++ < 30) {
      const idx = walkable[(i * 53 + tries * 29) % walkable.length];
      pos = { x: cellX(idx % GRID.cols), z: cellZ((idx / GRID.cols) | 0) };
    }
    used.push(pos);
    const root = createGremlin(i);
    scene.add(root);
    const parts = root.userData;
    const g = {
      id: i, root, parts, x: pos.x, z: pos.z, yaw: rand(TAU), scale: parts.baseScale, hp: 2,
      speed: rand(2.65, 3.25), dead: false, path: [], pi: 0, retarget: 0, action: null,
      actionCd: rand(0.9, 2.0), stun: 0, hurt: 0, knockVx: 0, knockVz: 0, quipCd: rand(2, 7),
      bob: rand(TAU), stuck: 0,
    };
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = g.yaw;
    gremlins.push(g);
  });
}

function chooseGremlinTarget(g, pd) {
  const wantFar = pd < 4.2 || Math.random() < 0.35;
  let target = null;
  for (let tries = 0; tries < 10; tries++) {
    const c = randomWalkable();
    const d = Math.hypot(c.x - g.x, c.z - g.z);
    const dp = Math.hypot(c.x - player.pos.x, c.z - player.pos.z);
    if (d < 1.6 || dp < 1.4) continue;
    if (wantFar && dp < Math.max(4.6, pd + 1.8)) continue;
    target = c;
    break;
  }
  if (!target) target = randomWalkable();
  g.path = findPath(g.x, g.z, target.x, target.z, 0.31);
  g.pi = 0;
  g.retarget = pd < 4.5 ? rand(0.85, 1.6) : rand(1.7, 3.0);
  if (!g.path.length) g.retarget = 0.25;
}

function updateGremlin(g, dt) {
  if (g.dead) return;
  g.hurt = Math.max(0, g.hurt - dt);
  g.stun = Math.max(0, g.stun - dt);
  g.actionCd = Math.max(0, g.actionCd - dt);
  g.quipCd = Math.max(0, g.quipCd - dt);
  g.retarget = Math.max(0, g.retarget - dt);

  const pdx = player.pos.x - g.x, pdz = player.pos.z - g.z;
  const pd = Math.hypot(pdx, pdz);

  // knockback from the broom
  if (g.knockVx * g.knockVx + g.knockVz * g.knockVz > 0.001) {
    g.x += g.knockVx * dt;
    g.z += g.knockVz * dt;
    const tmp = { x: g.x, z: g.z };
    resolveCircle(tmp, 0.27);
    g.x = tmp.x; g.z = tmp.z;
    const decay = Math.exp(-7.5 * dt);
    g.knockVx *= decay; g.knockVz *= decay;
  } else { g.knockVx = 0; g.knockVz = 0; }

  let moving = false, targetYaw = g.yaw;

  if (g.stun > 0) {
    g.retarget = Math.min(g.retarget, 0.08);
  } else if (g.action) {
    const a = g.action;
    a.t += dt;
    targetYaw = a.yaw;
    if (!a.spawned && a.t >= a.dur * 0.42) {
      a.spawned = true;
      const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
      if (a.type === 'salt') {
        const spot = spawnSaltMess(g.x + fx * 0.62, g.z + fz * 0.62, fx, fz);
        sfx.salt(pd);
        spawnPopup({ x: g.x, y: 1.5, z: g.z }, 'SALTED!', 'beige');
        if (pd < 5.2 && Math.hypot(spot.x - player.pos.x, spot.z - player.pos.z) < 4.6) {
          player.salted = Math.min(1, player.salted + 0.78);
          screenShake = Math.max(screenShake, 0.12);
        }
        if (pd < 6 && Math.random() < 0.5) sfx.laugh(pd);
      } else {
        spawnDebrisMess(g.x + fx * 0.58, g.z + fz * 0.58, fx, fz);
        sfx.kick(pd);
        spawnPopup({ x: g.x, y: 1.5, z: g.z }, 'KICKED!', 'beige');
        if (pd < 5.2) screenShake = Math.max(screenShake, 0.14);
      }
      if (subtitleT <= 0 && Math.random() < 0.3 && !boss) {
        showSubtitle(`GREMLIN: ${pick(GREMLIN_QUIPS)}`, 'goo', 1.5);
      }
    }
    if (a.t >= a.dur) {
      g.action = null;
      g.actionCd = rand(1.15, 2.4);
      g.retarget = 0;
    }
  } else {
    if (g.retarget <= 0 || !g.path.length || g.pi >= g.path.length) chooseGremlinTarget(g, pd);
    if (g.pi < g.path.length) {
      const node = g.path[g.pi];
      const dx = node.x - g.x, dz = node.z - g.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.16) {
        g.pi++;
      } else {
        const flee = pd < 3.4;
        const spd = g.speed * (flee ? 1.22 : 1);
        targetYaw = Math.atan2(dx, dz);
        const step = Math.min(d, spd * dt);
        const tmp = { x: g.x + (dx / d) * step, z: g.z + (dz / d) * step };
        resolveCircle(tmp, 0.27);
        // stay out of the player's body
        const ox = tmp.x - player.pos.x, oz = tmp.z - player.pos.z;
        const od = Math.hypot(ox, oz);
        if (od < 0.78) {
          tmp.x = player.pos.x + (ox / (od || 1)) * 0.78;
          tmp.z = player.pos.z + (oz / (od || 1)) * 0.78;
          resolveCircle(tmp, 0.27);
        }
        const moved = Math.hypot(tmp.x - g.x, tmp.z - g.z);
        g.x = tmp.x; g.z = tmp.z;
        if (moved < step * 0.25) { g.stuck++; if (g.stuck > 4) { g.stuck = 0; g.retarget = 0; } } else g.stuck = 0;
        moving = true;
      }
    } else {
      g.retarget = 0;
    }
    if (moving && g.actionCd <= 0) {
      const type = Math.random() < 0.56 ? 'salt' : 'kick';
      g.action = {
        type, t: 0, dur: type === 'salt' ? 0.82 : 0.72, spawned: false,
        yaw: pd < 4.6 && Math.random() < 0.62 ? Math.atan2(pdx, pdz) : targetYaw + rand(-0.7, 0.7),
      };
    }
  }

  // soft separation from other gremlins
  for (const o of gremlins) {
    if (o === g || o.dead) continue;
    const sx = g.x - o.x, sz = g.z - o.z;
    const sd = Math.hypot(sx, sz);
    if (sd > 0.001 && sd < 0.55) {
      const push = (0.55 - sd) * 0.5;
      g.x += (sx / sd) * push;
      g.z += (sz / sd) * push;
    }
  }
  const fixed = { x: g.x, z: g.z };
  resolveCircle(fixed, 0.27);
  g.x = fixed.x; g.z = fixed.z;

  if (g.quipCd <= 0 && pd < 10 && subtitleT <= 0 && !boss && state === 'playing') {
    g.quipCd = rand(7, 13);
    sfx.laugh(pd);
    showSubtitle(`GREMLIN: ${pick(GREMLIN_QUIPS)}`, 'goo', 1.6);
  }

  g.yaw = angleLerp(g.yaw, targetYaw, 1 - Math.exp(-(g.action ? 13 : 8) * dt));

  // animation
  const P = g.parts;
  if (moving) {
    g.bob += dt * 10.5 * (g.speed / 3);
    const s = Math.sin(g.bob);
    P.legL.rotation.x = s * 0.9;
    P.legR.rotation.x = -s * 0.9;
    P.armL.rotation.x = -s * 0.58;
    P.armR.rotation.x = s * 0.58;
    P.armR.rotation.z = 0;
    P.body.position.y = Math.abs(Math.sin(g.bob)) * 0.06;
    P.body.rotation.x = -0.09;
    P.body.rotation.z = 0;
  } else if (g.action) {
    const a = g.action, k = clamp(a.t / a.dur, 0, 1), w = Math.sin(k * Math.PI);
    P.body.position.y = w * 0.055;
    if (a.type === 'kick') {
      P.body.rotation.x = 0.2 * w;
      P.legR.rotation.x = -1.4 * w;
      P.legL.rotation.x = 0.28 * w;
      P.armL.rotation.x = 0.75 * w;
      P.armR.rotation.x = 0.75 * w;
      P.armR.rotation.z = 0;
    } else {
      P.body.rotation.x = -0.07 * w;
      P.armR.rotation.x = -2.05 - 0.42 * Math.sin(k * Math.PI * 5) * (k < 0.82 ? 1 : 0.3);
      P.armR.rotation.z = 0.26 * Math.sin(k * Math.PI * 6);
      P.armL.rotation.x = 0.35 * w;
      P.legL.rotation.x *= 0.25;
      P.legR.rotation.x *= 0.25;
    }
    P.body.rotation.z = 0;
  } else {
    P.armL.rotation.x *= 0.86; P.armR.rotation.x *= 0.86; P.armR.rotation.z *= 0.86;
    P.legL.rotation.x *= 0.8; P.legR.rotation.x *= 0.8;
    P.body.position.y = Math.sin(elapsed * 2.5 + g.id) * 0.012;
    P.body.rotation.x *= 0.85; P.body.rotation.z = 0;
  }
  if (g.hurt > 0) {
    const h = g.hurt / 0.25;
    P.body.rotation.z = Math.sin(elapsed * 58) * 0.24 * h;
    P.head.rotation.z = Math.sin(elapsed * 63) * 0.22 * h;
    g.root.scale.setScalar(g.scale * (1 + g.hurt * 0.14));
  } else {
    P.head.rotation.z = 0;
    g.root.scale.setScalar(g.scale);
  }
  g.root.position.set(g.x, 0, g.z);
  g.root.rotation.y = g.yaw;
}

/* ============================================================
   THE BOSS
   ============================================================ */

const BOSS_LINES = [
  'WHERE IS MY FLOOR SHINE?!', 'YOU ARE SO FIRED!', 'THIS IS COMING OUT OF YOUR PAY!',
  'WHO IS GOING TO MOP THIS UP?!', 'I KNEW I SHOULD HAVE LOCKED THE PANTRY!', 'DO YOU KNOW HOW MUCH SALT COSTS?!',
];

function spawnBoss() {
  if (bossSpawned) return;
  bossSpawned = true;
  bossHp = 100;
  bossDead = false;
  const root = createBoss();
  scene.add(root);
  const start = nearestWalkable(world.bossStart.x, world.bossStart.z);
  boss = {
    root, hp: 100, x: start.x, z: start.z, yaw: Math.atan2(player.pos.x - start.x, player.pos.z - start.z),
    path: [], pi: 0, retarget: 0, hurt: 0, stun: 0, bob: 0, phase: 0, speed: 1.42, dead: false, tauntCd: 3.6,
    parts: root.userData,
  };
  root.position.set(boss.x, 0, boss.z);
  root.rotation.y = boss.yaw;
  bossLineIdx = 0;
  ui.bossPanel.classList.remove('hidden');
  ui.bossFill.style.width = '100%';
  sfx.bossEnter();
  screenShake = Math.max(screenShake, 0.45);
  showToast('THE BOSS IS LOOKING FOR YOU', 'boss', 3.2);
  showSubtitle('BOSS: "WHERE IS MY FLOOR SHINE?!"', 'boss', 3.4);
}

function updateBoss(dt) {
  if (!boss || bossDead) return;
  const b = boss, P = b.parts;
  b.hurt = Math.max(0, b.hurt - dt);
  b.stun = Math.max(0, b.stun - dt);
  const dx = player.pos.x - b.x, dz = player.pos.z - b.z;
  const dist = Math.hypot(dx, dz);
  let moving = false, targetYaw = b.yaw;

  if (b.stun <= 0 && dist > 2.9) {
    b.retarget -= dt;
    if (b.retarget <= 0 || !b.path.length || b.pi >= b.path.length) {
      b.path = findPath(b.x, b.z, player.pos.x, player.pos.z, 0.34);
      b.pi = 0;
      b.retarget = rand(0.9, 1.5);
    }
    if (b.pi < b.path.length) {
      const node = b.path[b.pi];
      const ndx = node.x - b.x, ndz = node.z - b.z, nd = Math.hypot(ndx, ndz);
      if (nd < 0.28) {
        b.pi++;
      } else {
        targetYaw = Math.atan2(ndx, ndz);
        const step = Math.min(nd, b.speed * dt);
        const tmp = { x: b.x + (ndx / nd) * step, z: b.z + (ndz / nd) * step };
        resolveCircle(tmp, 0.42);
        const moved = Math.hypot(tmp.x - b.x, tmp.z - b.z);
        b.x = tmp.x; b.z = tmp.z;
        moving = true;
        if (moved < step * 0.25) b.retarget = 0;
      }
    } else b.retarget = 0;
  } else if (dist <= 3.6) {
    targetYaw = Math.atan2(dx, dz);
  }

  const sx = b.x - player.pos.x, sz = b.z - player.pos.z;
  const sd = Math.hypot(sx, sz);
  if (sd > 0.001 && sd < 1.55) {
    b.x = player.pos.x + (sx / sd) * 1.55;
    b.z = player.pos.z + (sz / sd) * 1.55;
  }
  b.yaw = angleLerp(b.yaw, targetYaw, 1 - Math.exp(-7 * dt));

  b.tauntCd -= dt;
  if (b.tauntCd <= 0 && !gameOver) {
    b.tauntCd = rand(3.6, 5.4);
    if (subtitleT <= 0) {
      const line = BOSS_LINES[bossLineIdx++ % BOSS_LINES.length];
      showSubtitle(`BOSS: "${line}"`, 'boss', 3.0);
      sfx.bossGrowl();
    }
  }

  b.phase += dt * (moving ? 5.4 : 1.4);
  if (moving) {
    const s = Math.sin(b.phase);
    P.legL.rotation.x = s * 0.55;
    P.legR.rotation.x = -s * 0.55;
    P.armR.rotation.x = 0.08 - s * 0.34;
    P.armR.rotation.z = 0;
    P.body.position.y = Math.abs(Math.sin(b.phase)) * 0.038;
    P.body.rotation.z = s * 0.028;
    P.body.rotation.x = 0.035;
  } else {
    P.legL.rotation.x *= 0.85; P.legR.rotation.x *= 0.85;
    P.armR.rotation.x = -1.2 + Math.sin(elapsedReal * 5.2) * 0.22;
    P.armR.rotation.z = Math.sin(elapsedReal * 3.1) * 0.12;
    P.body.position.y = Math.sin(elapsedReal * 2.2) * 0.01;
    P.body.rotation.z = 0;
    P.body.rotation.x *= 0.85;
  }
  if (b.hurt > 0) {
    const h = b.hurt / 0.25;
    P.body.rotation.z = Math.sin(elapsed * 52) * 0.06 * h;
    P.head.rotation.z = Math.sin(elapsed * 58) * 0.14 * h;
  } else {
    P.head.rotation.z = 0;
  }
  b.root.position.set(b.x, 0, b.z);
  b.root.rotation.y = b.yaw;
}

function damageBoss(dmg, cause, headshot = false, dir = { x: 0, z: 0 }, headPellets = 0) {
  if (!boss || bossDead) return;
  const b = boss;
  b.hp = Math.max(0, b.hp - dmg);
  b.hurt = 0.25;
  b.stun = Math.max(b.stun, cause === 'broom' ? 0.22 : 0.1);
  bossHp = b.hp;
  ui.bossFill.style.width = `${clamp((b.hp / 100) * 100, 0, 100)}%`;
  const count = clamp(Math.round(dmg * 0.25), 8, 34);
  spawnGore({ x: b.x - dir.x * 0.2, y: 1.75, z: b.z - dir.z * 0.2 }, 'blood', count, dir.x, dir.z, true);
  addFloorDecal(b.x + rand(-0.3, 0.3), b.z + rand(-0.3, 0.3), 'blood', rand(1.0, 1.7) * clamp(dmg / 32, 0.7, 1.7));
  flashGore('blood', clamp(dmg / 90, 0.3, 0.85), 1.2);
  sfx.bossHurt();
  triggerHitmarker(false);
  spawnPopup({ x: b.x, y: 2.35, z: b.z }, `-${Math.round(dmg)}`, 'red big');
  screenShake = Math.max(screenShake, 0.3);
  if (b.hp <= 0) {
    killBoss(cause, headshot, dir, headPellets);
  } else if (cause === 'shotgun' && subtitleT <= 0) {
    showSubtitle(pick(['BOSS: "ARGH! MY PAPERWORK!"', 'BOSS: "YOU ARE SO FIRED!"', 'BOSS: "NOT THE FACE!"']), 'boss', 1.7);
  }
}

function killBoss(cause, headshot, dir, headPellets = 0) {
  if (!boss || bossDead) return;
  bossDead = true;
  boss.dead = true;
  bossHp = 0;
  bossDecision = cause === 'shotgun' ? 'shotgunned' : 'beaten';
  const b = boss;
  scene.remove(b.root);
  ui.bossPanel.classList.add('hidden');
  spawnGore({ x: b.x, y: 1.45, z: b.z }, 'blood', headshot ? 68 : 54, dir.x, dir.z, true);
  if (headshot || cause === 'shotgun') {
    spawnGore({ x: b.x, y: 2.0, z: b.z }, 'blood', 20 + headPellets * 2, dir.x, dir.z, true);
    addGib(G_GEO.chunk, G_MAT.blood, b.x, 2.05, b.z, dir.x * 5.5 + rand(-2, 2), rand(3.2, 5.0), dir.z * 5.5 + rand(-2, 2), 8, 'gib', 3.4);
    addGib(G_GEO.eye, G_MAT.eye, b.x + rand(-0.2, 0.2), 2.15, b.z + rand(-0.2, 0.2), dir.x * 3.5 + rand(-2, 2), rand(2.8, 4.2), dir.z * 3.5 + rand(-2, 2), 8, 'gib', 1.2);
  }
  addFloorDecal(b.x + rand(-0.3, 0.3), b.z + rand(-0.3, 0.3), 'blood', 3.1, rand(TAU));
  addFloorDecal(b.x + rand(-0.55, 0.55), b.z + rand(-0.55, 0.55), 'blood', 2.2, rand(TAU));
  addFloorDecal(b.x + rand(-0.7, 0.7), b.z + rand(-0.7, 0.7), 'blood', 1.5, rand(TAU));
  score += 5000;
  flashStat();
  spawnPopup({ x: b.x, y: 2.4, z: b.z }, headshot ? 'HEADSHOT' : 'BOSS DOWN', 'red huge');
  spawnPopup({ x: b.x, y: 2.95, z: b.z }, '+5000', 'gold huge');
  triggerHitmarker(true);
  flashGore('blood', 1.0, 1.9);
  flashScreen(0.32, '#b00c08', 0.55);
  sfx.bossDie();
  screenShake = 1.25;
  slowMo = 0.42;
  gameOver = true;
  swingT = -1;
  showToast(cause === 'shotgun' ? 'SHIFT MANAGER TERMINATED' : 'BOSS BEATEN WITH A BROOM', 'boss', 3.0);
  showSubtitle(cause === 'shotgun' ? '"Consider your shift... terminated."' : 'You beat the manager with a broom. Someone call HR.', 'boss', 3.0);
  endPending = { at: elapsed + 0.95, type: 'boss' };
}

function clockOut() {
  if (gameOver || !bossSpawned || bossDead) return;
  bossDecision = 'spared';
  gameOver = true;
  swingT = -1;
  sfx.clockOut();
  showToast('CLOCKING OUT', 'gold', 1.6);
  showSubtitle('You clock out. The boss docks your pay for the salt. You keep your teeth. Fair trade.', 'gold', 2.6);
  endPending = { at: elapsed + 0.95, type: 'spared' };
}

/* ============================================================
   PLAYER, CAMERA, VIEWMODEL, INTERACTION
   ============================================================ */

function updatePlayer(dt) {
  const f = ((keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0) - ((keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0);
  const s = ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0) - ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0);
  let speed = berserk ? 6.25 : 4.55;
  if (activeWeapon === 'shotgun' && hasShotgun) speed *= 0.94;
  if (swingT >= 0) speed *= 0.72;
  if (player.salted > 0.45) speed *= 0.82;
  if (gameOver) speed = 0;

  let tvx = 0, tvz = 0;
  if (f || s) {
    const inv = 1 / Math.hypot(f, s);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    tvx = (fx * f + rx * s) * inv * speed;
    tvz = (fz * f + rz * s) * inv * speed;
  }
  const accel = 1 - Math.exp(-14 * dt);
  player.vx += (tvx - player.vx) * accel;
  player.vz += (tvz - player.vz) * accel;
  if (Math.abs(player.vx) + Math.abs(player.vz) > 0.002) {
    player.pos.x += player.vx * dt;
    player.pos.z += player.vz * dt;
    resolveCircle(player.pos, PLAYER_RADIUS);
  }
  const spd = Math.hypot(player.vx, player.vz);
  const targetAmt = clamp(spd / 4.5, 0, 1);
  player.moveAmt += (targetAmt - player.moveAmt) * (1 - Math.exp(-10 * dt));
  player.bob += dt * (berserk ? 12.5 : 9.6) * targetAmt;
  const targetRoll = s * -0.016 * player.moveAmt;
  player.roll += (targetRoll - player.roll) * (1 - Math.exp(-10 * dt));
  player.salted = Math.max(0, player.salted - dt * 0.68);
  ui.saltOverlay.style.opacity = String(clamp(player.salted * 0.64, 0, 0.64));
}

function updateCamera(dt) {
  if (state === 'title') {
    const t = elapsedReal;
    camera.position.set(0.2, 1.95, 11.42);
    camera.rotation.set(0.06 + Math.sin(t * 0.31) * 0.01, Math.sin(t * 0.2) * 0.05 - 0.02, 0, 'YXZ');
    if (Math.abs(camera.fov - 72) > 0.01) { camera.fov = 72; camera.updateProjectionMatrix(); }
    return;
  }
  if (state !== 'playing') return;
  const eye = eyeHeight();
  let sx = 0, sy = 0, sr = 0;
  if (screenShake > 0.001) {
    const k = screenShake * screenShake;
    sx = rand(-1, 1) * 0.03 * k;
    sy = rand(-1, 1) * 0.024 * k;
    sr = rand(-1, 1) * 0.022 * k;
  }
  const recoilPitch = viewKick * 0.055;
  const bz = berserk ? 1 : 0;
  camera.position.set(
    player.pos.x + rand(-1, 1) * 0.014 * screenShake * bz,
    eye + rand(-1, 1) * 0.012 * screenShake,
    player.pos.z,
  );
  camera.rotation.set(
    player.pitch + sy + recoilPitch + (bz ? Math.sin(elapsed * 39) * 0.0035 : 0),
    player.yaw + sx + (bz ? Math.sin(elapsed * 32) * 0.0038 : 0),
    player.roll + sr + (bz ? Math.sin(elapsed * 24) * 0.009 : 0),
    'YXZ',
  );
  const targetFov = berserk ? 87 : (activeWeapon === 'shotgun' && hasShotgun ? 71 : 74);
  camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-9 * dt));
  camera.updateProjectionMatrix();
}

function updateViewModel() {
  const visible = state === 'playing' || state === 'paused';
  const showBroom = activeWeapon === 'broom' || !hasShotgun;
  broomView.visible = visible && showBroom;
  shotgunView.visible = visible && !showBroom;
  if (!visible) { viewFlash.visible = false; return; }

  const bobX = Math.sin(player.bob) * 0.014 * player.moveAmt;
  const bobY = Math.abs(Math.cos(player.bob)) * 0.015 * player.moveAmt;
  const breath = Math.sin(elapsedReal * 1.8) * 0.0045;

  if (showBroom) {
    let sw = 0;
    if (swingT >= 0) sw = Math.sin(clamp(swingT / swingDur, 0, 1) * Math.PI);
    const j = berserk ? Math.sin(elapsedReal * 30) : 0;
    broomView.position.set(
      BROOM_BASE.x + bobX + sw * 0.2 - j * 0.004,
      BROOM_BASE.y + bobY + breath + sw * 0.06,
      BROOM_BASE.z + (berserk ? Math.sin(elapsedReal * 26) * 0.004 : 0),
    );
    broomView.rotation.set(
      -0.1 - sw * 0.18,
      sw * 0.16,
      -0.1 + sw * 0.95 + j * 0.014,
    );
  } else {
    const kick = viewKick;
    const pk = pumpT > 0 ? Math.sin(clamp(1 - pumpT / 0.62, 0, 1) * Math.PI) : 0;
    shotgunView.position.set(
      SHOTGUN_BASE.x + bobX - kick * 0.018 + pk * 0.012,
      SHOTGUN_BASE.y + bobY + breath - kick * 0.032 - pk * 0.05,
      SHOTGUN_BASE.z + kick * 0.17 + pk * 0.035,
    );
    shotgunView.rotation.set(
      0.015 - kick * 0.17 + pk * 0.15,
      -0.045 + pk * 0.09,
      0.015 + pk * 0.3,
    );
  }
}

function getAimTarget() {
  const cam = camera.position;
  const dir = forwardDir();
  let best = null, bestDot = 0.975;
  for (const g of gremlins) {
    if (g.dead) continue;
    const vx = g.x - cam.x, vy = 0.78 - cam.y, vz = g.z - cam.z;
    const d = Math.hypot(vx, vy, vz);
    if (d > 12 || d < 0.2) continue;
    const dot = (vx * dir.x + vy * dir.y + vz * dir.z) / d;
    if (dot > bestDot) { bestDot = dot; best = g; }
  }
  if (boss && !bossDead) {
    for (const [yy, rr] of [[1.3, 0.64], [2.04, 0.36]]) {
      const vx = boss.x - cam.x, vy = yy - cam.y, vz = boss.z - cam.z;
      const d = Math.hypot(vx, vy, vz);
      if (d > 22 || d < 0.2) continue;
      const dot = (vx * dir.x + vy * dir.y + vz * dir.z) / d;
      const limit = 1 - (rr * rr) / (2 * d * d);
      if (dot > limit) return boss;
    }
  }
  return best;
}

function currentPrompt() {
  if (state !== 'playing' || gameOver) return null;
  if (!hasShotgun && Math.hypot(player.pos.x - world.gunPoint.x, player.pos.z - world.gunPoint.z) < 2.15) {
    return { text: 'Pull the shotgun out from under the prep station', egg: true };
  }
  if (bossSpawned && !bossDead && killed >= TOTAL_GREMLINS && player.pos.z > 9.15 && Math.hypot(player.pos.x - world.clockPoint.x, player.pos.z - world.clockPoint.z) < 2.0) {
    return { text: 'Clock out and go home', egg: false };
  }
  return null;
}

function updateInteractionPrompt() {
  const p = currentPrompt();
  const key = p ? `${p.text}|${p.egg}` : '';
  if (key === lastPrompt) return;
  lastPrompt = key;
  if (!p) { ui.interact.classList.add('hidden'); return; }
  ui.promptText.textContent = p.text;
  ui.interact.classList.toggle('egg', p.egg);
  ui.interact.classList.remove('hidden');
}

function useAction() {
  if (state !== 'playing' || gameOver) return;
  const p = currentPrompt();
  if (!p) { sfx.denied(); return; }
  if (p.egg) pickupShotgun();
  else clockOut();
}

/* ============================================================
   HUD REFRESH + EFFECT TIMERS
   ============================================================ */

let lastShotgunLabel = '';

function updateHud() {
  ui.gremlinCount.textContent = String(Math.max(0, TOTAL_GREMLINS - killed));
  ui.messCount.textContent = String(messCount);
  ui.scoreValue.textContent = score.toLocaleString('en-US');

  ui.rageFill.style.width = `${clamp(rage, 0, 100)}%`;
  ui.ragePanel.classList.toggle('ready', !berserk && rage >= 99.5 && state === 'playing');
  ui.ragePanel.classList.toggle('active', berserk);
  ui.rageStatus.textContent = berserk
    ? `ACTIVE ${Math.max(0, berserkDur - berserkTime).toFixed(1)}s`
    : (rage >= 99.5 ? 'READY' : 'CHARGING');

  const sg = activeWeapon === 'shotgun' && hasShotgun;
  ui.weaponPanel.classList.toggle('shotgun', sg);
  ui.weaponPanel.classList.toggle('empty', sg && ammo <= 0);
  ui.slotBroom.classList.toggle('active', !sg);
  ui.slotShotgun.classList.toggle('locked', !hasShotgun);
  ui.slotShotgun.classList.toggle('active', sg && hasShotgun);
  const label = hasShotgun ? '<kbd>2</kbd> 12-GAUGE' : '<kbd>2</kbd> ???';
  if (label !== lastShotgunLabel) { ui.slotShotgun.innerHTML = label; lastShotgunLabel = label; }
  ui.weaponName.textContent = sg ? '12-GAUGE "EMERGENCY TOOL"' : (berserk ? 'BERSERK BROOM' : 'SWEEPING BROOM');
  ui.ammoValue.textContent = sg ? String(ammo) : '∞';

  if (boss && !bossDead) {
    ui.bossPanel.classList.remove('hidden');
    ui.bossFill.style.width = `${clamp((bossHp / 100) * 100, 0, 100)}%`;
  } else {
    ui.bossPanel.classList.add('hidden');
  }

  ui.berserkOverlay.style.opacity = berserk ? String(0.8 + Math.sin(elapsedReal * 8) * 0.09) : '0';
  const aiming = state === 'playing' && !gameOver && getAimTarget();
  ui.crosshair.className = 'crosshair'
    + (aiming ? ' target' : '')
    + (sg ? ' shotgun' : '')
    + (berserk ? ' berserk' : '')
    + ((swingT >= 0 || viewKick > 0.25) ? ' kick' : '');
  updateInteractionPrompt();
}

function updateTimers(dt) {
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) { combo = 0; comboTimer = 0; }
  }
  screenShake = Math.max(0, screenShake - dt * 2.9);
  if (subtitleT > 0) {
    subtitleT -= dt;
    if (subtitleT <= 0) hideSubtitle();
  }
  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) ui.toast.classList.add('hidden');
  }
  muzzleLightT = Math.max(0, muzzleLightT - dt);
  muzzleLight.intensity = muzzleLightT > 0 ? (muzzleLightT / 0.08) * 130 : 0;
  if (muzzleLightT <= 0.04) viewFlash.visible = false;
  ui.hurtOverlay.style.opacity = '0';
}

/* ============================================================
   GAME FLOW
   ============================================================ */

function clearRun() {
  for (const g of gremlins) scene.remove(g.root);
  gremlins = [];
  for (const g of gibs) scene.remove(g.mesh);
  gibs = [];
  for (const d of floorDecals) scene.remove(d.mesh);
  floorDecals = [];
  for (const m of messGroups) scene.remove(m);
  messGroups = [];
  if (boss) scene.remove(boss.root);
  boss = null;
  bossSpawned = false; bossDead = false; bossHp = 100; bossDecision = 'spared'; bossLineIdx = 0;
  killed = 0; score = 0; combo = 0; comboTimer = 0; bestCombo = 1; messCount = 0; decalSeq = 0;
  rage = 100; berserk = false; berserkTime = 0;
  hasShotgun = false; activeWeapon = 'broom'; ammo = 0;
  swingT = -1; swingCd = 0; fireCd = 0; pumpT = 0; viewKick = 0;
  screenShake = 0; slowMo = 0; endPending = null; gameOver = false; pendingBossAt = Infinity;
  player.salted = 0; muzzleLightT = 0; muzzleLight.intensity = 0; viewFlash.visible = false;
  player.pos.set(0, 0, 11.34); player.yaw = 0; player.pitch = 0.055;
  player.vx = 0; player.vz = 0; player.bob = 0; player.moveAmt = 0; player.roll = 0;
  worldGun.visible = true;
  gunGlow.visible = true;
  ui.popups.innerHTML = '';
  ui.toast.className = 'toast hidden';
  ui.subtitle.className = 'subtitle hidden';
  ui.interact.className = 'interact hidden';
  ui.bossPanel.classList.add('hidden');
  ui.ragePanel.classList.remove('ready', 'active');
  ui.berserkBanner.classList.remove('show');
  ui.goreOverlay.style.opacity = '0';
  ui.saltOverlay.style.opacity = '0';
  ui.berserkOverlay.style.opacity = '0';
  ui.flashOverlay.style.opacity = '0';
  ui.keyHint.classList.remove('fade');
  ui.lockHelper.classList.add('hidden');
  lastPrompt = ''; lastShotgunLabel = '';
  subtitleT = 0; toastT = 0; hintT = 0;
  keys.clear();
  attackHeld = false; attackKeyHeld = false;
  camera.fov = 74;
  camera.updateProjectionMatrix();
}

function requestLock() {
  if (state !== 'playing' || gameOver) return;
  try {
    const p = ui.canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch { /* ignore */ }
  setTimeout(() => {
    if (state === 'playing' && !gameOver && document.pointerLockElement !== ui.canvas) {
      ui.lockHelper.classList.remove('hidden');
    }
  }, 380);
}

function startGame() {
  ensureAudio();
  clearRun();
  state = 'playing';
  ui.startScreen.classList.add('hidden');
  ui.pauseScreen.classList.add('hidden');
  ui.endScreen.classList.add('hidden');
  ui.keyHint.classList.remove('fade');
  hintT = 11;
  spawnGremlins();
  lastTs = performance.now();
  startRoomTone();
  updateCamera(0);
  updateViewModel();
  updateHud();
  showToast('CLEAR THE FLOOR', '', 2.6);
  showSubtitle('Ten gremlins. One broom. No witnesses.', 'gold', 3.2);
  requestLock();
}

function pauseGame() {
  if (state !== 'playing' || gameOver) return;
  state = 'paused';
  keys.clear();
  attackHeld = false; attackKeyHeld = false;
  ui.lockHelper.classList.add('hidden');
  ui.pauseScreen.classList.remove('hidden');
  if (document.pointerLockElement === ui.canvas) document.exitPointerLock();
}

function resumeGame() {
  if (state !== 'paused') return;
  ensureAudio();
  ui.pauseScreen.classList.add('hidden');
  state = 'playing';
  lastTs = performance.now();
  requestLock();
}

function showEnd(type) {
  if (state === 'over') return;
  state = 'over';
  keys.clear();
  attackHeld = false; attackKeyHeld = false;
  ui.lockHelper.classList.add('hidden');
  ui.interact.classList.add('hidden');
  ui.berserkOverlay.style.opacity = '0';
  if (document.pointerLockElement === ui.canvas) document.exitPointerLock();

  const spared = type === 'spared';
  const shot = bossDecision === 'shotgunned';
  ui.endEyebrow.textContent = spared ? 'SHIFT COMPLETE' : 'SHIFT TERMINATED';
  ui.endTitle.textContent = spared ? 'CLOCKED OUT' : 'SHIFT TERMINATED';
  ui.endTitle.className = `panel-title ${spared ? 'win' : 'kill'}`;
  ui.endCopy.textContent = spared
    ? 'You walked out with your broom, most of your dignity, and a paycheck that is mostly deductions. The salt will wash out. Eventually.'
    : shot
      ? 'The shift manager is now wall decoration. The security deposit is the least of his problems. Nobody will miss the clipboard.'
      : 'You beat the shift manager to death with a broom. Someone should probably call HR. Or a priest.';
  ui.bossVerdict.textContent = shot
    ? 'BOSS: SHOTGUNNED — 12-GAUGE, UNDER THE PREP STATION'
    : bossDecision === 'beaten'
      ? 'BOSS: BROOM\'D — NO SHOTGUN REQUIRED'
      : 'BOSS: STILL EMPLOYED';
  ui.bossVerdict.className = `boss-verdict${spared ? '' : ' dead'}`;
  ui.finalKills.textContent = `${killed} / ${TOTAL_GREMLINS}`;
  ui.finalScore.textContent = score.toLocaleString('en-US');
  ui.finalCombo.textContent = `x${bestCombo}`;
  ui.finalMess.textContent = String(messCount);
  if (score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ }
  }
  ui.bestLine.textContent = `BEST SCORE: ${best.toLocaleString('en-US')}`;
  ui.endScreen.classList.remove('hidden');
  updateHud();
}

function toggleSound() {
  soundOn = !soundOn;
  try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch { /* ignore */ }
  if (master) master.gain.value = soundOn ? 0.85 : 0;
  ui.soundBtn.textContent = soundOn ? 'ON' : 'OFF';
  ui.soundBtn.classList.toggle('off', !soundOn);
  if (soundOn) { ensureAudio(); startRoomTone(); }
}

/* ============================================================
   INPUT
   ============================================================ */

const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'KeyM') { toggleSound(); return; }
  if (state === 'title') {
    if (code === 'Enter' || code === 'Space') { e.preventDefault(); startGame(); }
    return;
  }
  if (state === 'over') {
    if (code === 'Enter') { e.preventDefault(); startGame(); }
    return;
  }
  if (state === 'paused') {
    if (code === 'Escape' || code === 'KeyP' || code === 'Enter') { e.preventDefault(); resumeGame(); }
    return;
  }
  if (state !== 'playing') return;
  if (MOVE_KEYS.includes(code)) { keys.add(code); e.preventDefault(); return; }
  if (code === 'Space') { e.preventDefault(); attackKeyHeld = true; if (!e.repeat) tryAttack(); return; }
  if (e.repeat) return;
  if (code === 'KeyQ') { activateBerserk(); return; }
  if (code === 'KeyE') { useAction(); return; }
  if (code === 'Digit1') { switchWeapon('broom'); return; }
  if (code === 'Digit2') { if (hasShotgun) switchWeapon('shotgun'); else sfx.denied(); return; }
  if (code === 'KeyP' || code === 'Escape') { pauseGame(); }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') attackKeyHeld = false;
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) attackHeld = false; });

ui.canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing') return;
  if (document.pointerLockElement !== ui.canvas) { if (!gameOver) requestLock(); return; }
  if (e.button === 0) { attackHeld = true; tryAttack(); }
  else if (e.button === 2) activateBerserk();
});

document.addEventListener('mousemove', (e) => {
  if (state !== 'playing' || document.pointerLockElement !== ui.canvas) return;
  player.yaw -= (e.movementX || 0) * 0.0022;
  player.pitch = clamp(player.pitch - (e.movementY || 0) * 0.0022, -1.25, 1.25);
});

document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('wheel', () => {
  if (state === 'playing' && hasShotgun && document.pointerLockElement === ui.canvas) {
    switchWeapon(activeWeapon === 'broom' ? 'shotgun' : 'broom');
  }
}, { passive: true });

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === ui.canvas;
  if (locked) { ui.lockHelper.classList.add('hidden'); return; }
  if (state === 'playing' && !gameOver) pauseGame();
  else ui.lockHelper.classList.add('hidden');
});

window.addEventListener('blur', () => {
  keys.clear();
  attackHeld = false; attackKeyHeld = false;
  if (state === 'playing' && !gameOver) pauseGame();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing' && !gameOver) pauseGame();
});

ui.startBtn.addEventListener('click', () => { ensureAudio(); startGame(); });
ui.resumeBtn.addEventListener('click', () => { ensureAudio(); resumeGame(); });
ui.restartBtn.addEventListener('click', () => { ensureAudio(); startGame(); });
ui.againBtn.addEventListener('click', () => { ensureAudio(); startGame(); });
ui.pauseBtn.addEventListener('mousedown', (e) => e.stopPropagation());
ui.pauseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state === 'playing') pauseGame();
  else if (state === 'paused') resumeGame();
});
ui.soundBtn.addEventListener('mousedown', (e) => e.stopPropagation());
ui.soundBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSound(); });

/* ============================================================
   RESIZE + MAIN LOOP
   ============================================================ */

function resize() {
  const w = ui.canvas.clientWidth, h = ui.canvas.clientHeight;
  if (w < 2 || h < 2) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  viewCam.aspect = w / h;
  viewCam.updateProjectionMatrix();
}

if (window.ResizeObserver) new ResizeObserver(resize).observe(ui.stage);
window.addEventListener('resize', resize);
resize();

function render() {
  renderer.info.reset();
  renderer.clear();
  renderer.render(scene, camera);
  if (state === 'playing' || state === 'paused') {
    renderer.clearDepth();
    renderer.render(viewScene, viewCam);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  elapsedReal += rawDt;

  if (world.dust) {
    world.dust.rotation.y = Math.sin(elapsedReal * 0.1) * 0.025;
    world.dust.position.y = Math.sin(elapsedReal * 0.27) * 0.06;
  }

  if (state === 'title') {
    updateCamera(rawDt);
    updateViewModel();
    render();
    return;
  }

  if (state === 'playing') {
    let dt = rawDt;
    if (slowMo > 0) { slowMo = Math.max(0, slowMo - rawDt); dt = rawDt * 0.36; }
    elapsed += dt;

    updatePlayer(dt);
    updateCombat(dt);

    if (!bossSpawned && killed >= TOTAL_GREMLINS && elapsed >= pendingBossAt) spawnBoss();
    for (const g of gremlins) updateGremlin(g, dt);
    updateBoss(dt);
    updateGibs(dt);
    updateTimers(dt);

    if (endPending && elapsed >= endPending.at) {
      const type = endPending.type;
      endPending = null;
      showEnd(type);
    } else {
      if (hintT > 0) {
        hintT -= rawDt;
        if (hintT <= 0) ui.keyHint.classList.add('fade');
      }
    }

    updateCamera(dt);
    updateViewModel();
    updateHud();
    render();
    return;
  }

  // paused / over: hold the frame
  updateHud();
  updateViewModel();
  render();
}

/* ============================================================
   BOOT
   ============================================================ */

ui.soundBtn.textContent = soundOn ? 'ON' : 'OFF';
ui.soundBtn.classList.toggle('off', !soundOn);
ui.saltOverlay.style.transition = 'none';
ui.bestLine.textContent = `BEST SCORE: ${best.toLocaleString('en-US')}`;

/* Small hook used for automated checks; not shown in the UI. */
window.__nights = {
  get state() { return state; },
  start: startGame,
  pause: pauseGame,
  resume: resumeGame,
  teleport(x, z, yaw = player.yaw, pitch = player.pitch) {
    player.pos.set(x, 0, z); player.yaw = yaw; player.pitch = pitch; player.vx = 0; player.vz = 0;
  },
  swing: tryAttack,
  use: useAction,
  giveShotgun: pickupShotgun,
  setWeapon: switchWeapon,
  fireShotgun() { if (hasShotgun) fireShotgun(); },
  berserk: activateBerserk,
  spawnBoss,
  killAll() { for (const g of gremlins) if (!g.dead) killGremlin(g, 'broom', 0, -1); },
  finishBoss() { if (boss && !bossDead) damageBoss(220, 'shotgun', true, { x: 0, z: -1 }, 5); },
  hideHelper() { ui.lockHelper.classList.add('hidden'); },
  unsalt() { player.salted = 0; ui.saltOverlay.style.opacity = '0'; },
  info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }; },
  aimAt(x, y, z) {
    const dx = x - player.pos.x, dz = z - player.pos.z, dy = y - 1.72;
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.25, 1.25);
  },
  sim(seconds = 1) {
    let left = Math.min(seconds, 30);
    while (left > 0 && state === 'playing') {
      const dt = Math.min(0.05, left);
      left -= dt;
      let step = dt;
      if (slowMo > 0) { slowMo = Math.max(0, slowMo - dt); step = dt * 0.36; }
      elapsed += step;
      updatePlayer(step);
      updateCombat(step);
      if (!bossSpawned && killed >= TOTAL_GREMLINS && elapsed >= pendingBossAt) spawnBoss();
      for (const g of gremlins) updateGremlin(g, step);
      updateBoss(step);
      updateGibs(step);
      updateTimers(step);
      if (endPending && elapsed >= endPending.at) {
        const type = endPending.type;
        endPending = null;
        showEnd(type);
        break;
      }
      updateCamera(step);
      updateHud();
    }
    updateViewModel();
    lastTs = performance.now();
    return this.stats();
  },
  get boss() { return boss ? { x: boss.x, z: boss.z, hp: boss.hp, dead: bossDead, spawned: bossSpawned, decision: bossDecision } : null; },
  get grem() { return gremlins.filter((g) => !g.dead).map((g) => ({ x: g.x, z: g.z, id: g.id })); },
  stats() {
    return {
      state, elapsed: +elapsed.toFixed(1), score, killed, combo, bestCombo, rage: +rage.toFixed(1), berserk,
      hasShotgun, ammo, weapon: activeWeapon, messCount, decals: floorDecals.length, gibs: gibs.length,
      bossSpawned, bossDead, bossHp, bossDecision, prompt: currentPrompt() ? currentPrompt().text : null,
      player: { x: +player.pos.x.toFixed(2), z: +player.pos.z.toFixed(2), yaw: +player.yaw.toFixed(2), pitch: +player.pitch.toFixed(2), salted: +player.salted.toFixed(2) },
    };
  },
};

requestAnimationFrame((t) => { lastTs = t; frame(t); });

