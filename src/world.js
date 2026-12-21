import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export const HALL = { minX: -11, maxX: 11, minZ: -12, maxZ: 12, height: 4.55 };
export const COLLIDERS = [];
const TAU = Math.PI * 2;
let maxAniso = 8;

/* ============================================================
   1001 NUITS — DINING ROOM
   Modeled on the Google photosphere of 1001 Nuits Cuisine
   Asiatique: charcoal painted-brick wall with steel-framed
   mirrors, long red tufted banquettes, white marble tables,
   black spindle chairs with red seats, curved timber ceiling
   arches, a bright glass entrance, and a bar with pop-art
   panels. The kitchen pass and prep station sit on the north
   wall behind the dining room.
   ============================================================ */

/* ---------- deterministic helpers ---------- */

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tr = makeRng(1001);
const rr = (a, b) => a + (b - a) * tr();

function texture(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = maxAniso;
  return t;
}

function roundRect(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function spacedText(c, text, cx, y, spacing) {
  const widths = [];
  let total = 0;
  for (const ch of text) {
    const w = c.measureText(ch).width;
    widths.push(w);
    total += w + spacing;
  }
  total -= spacing;
  let x = cx - total / 2;
  const prev = c.textAlign;
  c.textAlign = 'left';
  let i = 0;
  for (const ch of text) {
    c.fillText(ch, x, y);
    x += widths[i++] + spacing;
  }
  c.textAlign = prev;
}

/* ---------- procedural textures ---------- */

function concreteTexture() {
  return texture(1024, 1024, (c, w, h) => {
    c.fillStyle = '#726860';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      const r = rr(2, 65);
      const shade = rr(0, 1);
      c.fillStyle = shade > 0.55
        ? `rgba(214,198,180,${rr(0.012, 0.05)})`
        : `rgba(28,24,22,${rr(0.015, 0.065)})`;
      c.beginPath();
      c.ellipse(rr(0, w), rr(0, h), r, r * rr(0.35, 1), rr(0, TAU), 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 16; i++) {
      c.strokeStyle = `rgba(40,34,30,${rr(0.04, 0.12)})`;
      c.lineWidth = rr(0.6, 1.4);
      c.beginPath();
      let px = rr(0, w);
      let py = rr(0, h);
      c.moveTo(px, py);
      for (let k = 0; k < 4; k++) {
        px += rr(30, 110);
        py += rr(-30, 30);
        c.lineTo(px, py);
      }
      c.stroke();
    }
    // warm light pools baked into the polished concrete
    for (const [x, y, r] of [[820, 240, 360], [250, 340, 300], [900, 760, 300]]) {
      const g = c.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, 'rgba(255,216,166,.14)');
      g.addColorStop(1, 'rgba(255,216,166,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // cool daylight spill from the glass entrance (canvas bottom = south wall)
    {
      const g = c.createRadialGradient(410, 980, 10, 410, 980, 330);
      g.addColorStop(0, 'rgba(196,228,240,.34)');
      g.addColorStop(0.5, 'rgba(170,210,220,.14)');
      g.addColorStop(1, 'rgba(170,210,220,0)');
      c.fillStyle = g;
      c.fillRect(60, 640, 700, 384);
    }
    // thin red neon reflections curving across the floor, as in the photosphere
    c.save();
    c.lineCap = 'round';
    const arcs = [
      [170, 790, 280, -0.4, 0.9, 0.7],
      [800, 560, 340, 2.2, 4.6, 0.62],
      [430, 930, 230, 3.6, 5.2, 0.8],
      [60, 450, 310, 0.2, 2.2, 0.5],
      [950, 900, 260, 3.0, 4.4, 0.55],
      [420, 120, 260, 2.6, 4.8, 0.45],
    ];
    for (const [x, y, r, a0, a1, alpha] of arcs) {
      const layers = [
        [11, `rgba(255,72,42,${0.2 * alpha})`, 18],
        [4.8, `rgba(228,56,36,${0.68 * alpha})`, 10],
        [1.6, `rgba(255,160,120,${0.48 * alpha})`, 2],
      ];
      for (const [lw, col, blur] of layers) {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.shadowColor = 'rgba(255,60,30,.75)';
        c.shadowBlur = blur;
        c.beginPath();
        c.ellipse(x, y, r, r * 0.72, 0.3, a0, a1);
        c.stroke();
      }
    }
    c.restore();
  }, 1, 1);
}

function charcoalBrickTexture(repeatX = 2.8, repeatY = 2.0) {
  return texture(512, 512, (c, w, h) => {
    c.fillStyle = '#101114';
    c.fillRect(0, 0, w, h);
    const rows = 10, bh = h / rows, cols = 4, bw = w / cols;
    for (let r = 0; r < rows; r++) {
      for (let k = -1; k <= cols; k++) {
        const x = k * bw + (r % 2 ? bw / 2 : 0) + 2;
        const y = r * bh + 2;
        const ww = bw - 4, hh = bh - 4;
        const v = rr(-7, 8);
        c.fillStyle = `rgb(${43 + v},${45 + v},${51 + v})`;
        c.fillRect(x, y, ww, hh);
        const g = c.createLinearGradient(x, y, x, y + hh);
        g.addColorStop(0, 'rgba(255,255,255,.075)');
        g.addColorStop(0.25, 'rgba(255,255,255,.012)');
        g.addColorStop(1, 'rgba(0,0,0,.22)');
        c.fillStyle = g;
        c.fillRect(x, y, ww, hh);
        if (tr() < 0.14) {
          c.fillStyle = 'rgba(255,255,255,.04)';
          c.fillRect(x + 4, y + 4, ww - 8, 3);
        }
        for (let s = 0; s < 3; s++) {
          c.fillStyle = `rgba(${tr() > 0.5 ? '8,9,11' : '104,106,110'},${rr(0.04, 0.1)})`;
          c.fillRect(x + rr(0, ww - 8), y + rr(0, hh - 4), rr(3, 18), rr(1, 2.6));
        }
      }
    }
  }, repeatX, repeatY);
}

function marbleTexture() {
  return texture(512, 512, (c, w, h) => {
    c.fillStyle = '#f0ede6';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(${tr() > 0.5 ? '255,255,255' : '150,150,154'},${rr(0.015, 0.06)})`;
      c.beginPath();
      c.ellipse(rr(0, w), rr(0, h), rr(20, 100), rr(8, 46), rr(0, TAU), 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 12; i++) {
      c.strokeStyle = `rgba(98,100,108,${rr(0.08, 0.24)})`;
      c.lineWidth = rr(0.7, 2.6);
      c.beginPath();
      let px = rr(-40, w);
      let py = rr(-20, h);
      c.moveTo(px, py);
      for (let k = 0; k < 7; k++) {
        const nx = px + rr(35, 105);
        const ny = py + rr(-70, 70);
        c.quadraticCurveTo(px + rr(10, 50), py + rr(-55, 55), nx, ny);
        px = nx;
        py = ny;
      }
      c.stroke();
    }
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = 'rgba(160,140,118,.12)';
      c.lineWidth = rr(4, 12);
      c.beginPath();
      let px = rr(0, w);
      let py = rr(0, h);
      c.moveTo(px, py);
      for (let k = 0; k < 4; k++) {
        px += rr(-80, 80);
        py += rr(30, 90);
        c.lineTo(px, py);
      }
      c.stroke();
    }
  }, 1, 1);
}

function woodTexture(base, dark, light) {
  return texture(512, 512, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 190; i++) {
      const x = rr(0, w);
      c.strokeStyle = tr() > 0.48 ? dark : light;
      c.globalAlpha = rr(0.04, 0.2);
      c.lineWidth = rr(0.6, 4.5);
      c.beginPath();
      c.moveTo(x, -10);
      c.bezierCurveTo(x + rr(-18, 18), h * 0.33, x + rr(-18, 18), h * 0.66, x + rr(-14, 14), h + 10);
      c.stroke();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = dark;
      c.globalAlpha = 0.25;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(rr(40, w - 40), rr(40, h - 40), rr(6, 20), rr(12, 36), rr(-0.2, 0.2), 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
  }, 1, 1);
}

function blobTexture() {
  return texture(256, 256, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.62)');
    g.addColorStop(0.45, 'rgba(0,0,0,.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

function glowTexture() {
  return texture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,244,214,1)');
    g.addColorStop(0.18, 'rgba(255,223,164,.9)');
    g.addColorStop(0.5, 'rgba(255,165,85,.28)');
    g.addColorStop(1, 'rgba(255,140,60,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

/* ---- mirrors: painted reflections of the rest of the room ---- */

function mirrorTexture(kind) {
  return texture(768, 384, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#171316');
    bg.addColorStop(0.55, '#2a1f1c');
    bg.addColorStop(1, '#493a30');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    if (kind === 0) {
      // reflection of the dining room: red drapes, red booths, white marble tables
      for (const [x, ww] of [[42, 92], [152, 54], [w - 176, 88], [w - 74, 52]]) {
        const g = c.createLinearGradient(x, 0, x + ww, 0);
        g.addColorStop(0, '#761014');
        g.addColorStop(0.5, '#c52328');
        g.addColorStop(1, '#590a0e');
        c.fillStyle = g;
        c.fillRect(x, 48, ww, h - 150);
        for (let k = 0; k < 6; k++) {
          c.fillStyle = 'rgba(0,0,0,.18)';
          c.fillRect(x + 6 + k * (ww / 6), 48, 3, h - 150);
        }
      }
      c.fillStyle = '#202226';
      c.fillRect(0, 110, w, 70);
      for (const [x, y, ww, hh] of [[88, 252, 150, 70], [330, 242, 150, 80], [560, 252, 150, 70]]) {
        c.fillStyle = '#8d1a22';
        c.fillRect(x, y, ww, hh);
        c.fillStyle = '#f0ede6';
        c.fillRect(x + 8, y - 34, ww - 16, 22);
        c.fillStyle = 'rgba(0,0,0,.35)';
        c.fillRect(x + 8, y - 12, ww - 16, 6);
        c.fillStyle = '#1b1c20';
        c.fillRect(x - 6, y + hh, ww + 12, 24);
      }
      for (let i = 0; i < 7; i++) {
        const lx = 70 + i * 100, ly = 60 + (i % 2) * 20;
        const g = c.createRadialGradient(lx, ly, 2, lx, ly, 38);
        g.addColorStop(0, 'rgba(255,224,170,.95)');
        g.addColorStop(0.3, 'rgba(255,190,110,.5)');
        g.addColorStop(1, 'rgba(255,170,80,0)');
        c.fillStyle = g;
        c.fillRect(lx - 40, ly - 40, 80, 80);
      }
    } else {
      // reflection of the bright glass entrance, green 1001 logo and plants
      c.fillStyle = '#1a1c20';
      c.fillRect(0, 0, w, h);
      const bright = c.createLinearGradient(0, 50, 0, h);
      bright.addColorStop(0, '#e9f7ff');
      bright.addColorStop(0.5, '#c4e9f4');
      bright.addColorStop(1, '#9fc7b4');
      c.fillStyle = bright;
      c.fillRect(70, 70, w - 190, h - 150);
      for (let i = 0; i < 18; i++) {
        c.fillStyle = `rgba(${30 + tr() * 30},${100 + tr() * 60},${40 + tr() * 30},.85)`;
        c.beginPath();
        c.ellipse(120 + tr() * (w - 300), h - 140 + tr() * 30, 22 + tr() * 26, 12 + tr() * 18, tr() * 3, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#141518';
      for (const x of [70, (70 + w - 120) / 2, w - 120]) c.fillRect(x - 7, 66, 14, h - 140);
      c.fillRect(60, 66, w - 120, 12);
      c.fillRect(60, h - 86, w - 120, 12);
      c.strokeStyle = '#31b56b';
      c.lineWidth = 7;
      c.beginPath();
      c.arc(170, h / 2 - 10, 44, 0, TAU);
      c.stroke();
      c.fillStyle = '#31b56b';
      c.font = 'bold 38px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('1001', 170, h / 2 - 8);
      c.font = 'bold 34px Arial, sans-serif';
      c.fillText('1001 NUITS', w / 2 + 70, h / 2 - 30);
      c.font = 'bold 15px Arial, sans-serif';
      spacedText(c, 'CUISINE ASIATIQUE', w / 2 + 70, h / 2 + 2, 4);
    }
    // glass sheen
    const sh = c.createLinearGradient(0, 0, w, h * 0.7);
    sh.addColorStop(0, 'rgba(255,255,255,.16)');
    sh.addColorStop(0.25, 'rgba(255,255,255,0)');
    sh.addColorStop(0.7, 'rgba(255,255,255,.06)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sh;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(140,165,185,.12)';
    c.fillRect(0, 0, w, h);
  }, 1, 1);
}

function entryGlassTexture() {
  return texture(384, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#f6fcff');
    g.addColorStop(0.45, '#d8eef8');
    g.addColorStop(0.72, '#b7d8c6');
    g.addColorStop(1, '#8ea896');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = 'rgba(255,255,255,.18)';
      c.beginPath();
      c.ellipse(tr() * w, 40 + tr() * 180, 50 + tr() * 80, 18 + tr() * 26, 0, 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 26; i++) {
      c.fillStyle = `rgba(${40 + tr() * 35},${102 + tr() * 48},${58 + tr() * 30},${0.35 + tr() * 0.35})`;
      c.beginPath();
      c.ellipse(tr() * w, h * 0.64 + tr() * h * 0.28, 28 + tr() * 46, 20 + tr() * 38, tr() * 3, 0, TAU);
      c.fill();
    }
    c.fillStyle = 'rgba(70,82,88,.5)';
    c.fillRect(0, h * 0.88, w, h * 0.12);
    c.fillStyle = 'rgba(40,48,54,.55)';
    c.fillRect(30, h * 0.8, 120, 40);
    const sh = c.createLinearGradient(0, 0, w, h);
    sh.addColorStop(0, 'rgba(255,255,255,.35)');
    sh.addColorStop(0.3, 'rgba(255,255,255,0)');
    c.fillStyle = sh;
    c.fillRect(0, 0, w, h);
  }, 1, 1);
}

function entryLogoTexture() {
  const tex = texture(640, 320, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = '#2fc070';
    c.lineWidth = 12;
    c.beginPath();
    c.arc(96, 150, 66, 0, TAU);
    c.stroke();
    c.lineWidth = 4;
    c.beginPath();
    c.arc(96, 150, 52, 0, TAU);
    c.stroke();
    c.fillStyle = '#36c877';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 54px Georgia, serif';
    c.fillText('1001', 96, 152);
    c.font = 'bold 88px Arial, sans-serif';
    c.textAlign = 'left';
    c.fillText('1001 NUITS', 196, 132);
    c.font = 'bold 30px Arial, sans-serif';
    c.fillStyle = '#43d488';
    spacedText(c, 'CUISINE ASIATIQUE', 444, 214, 5);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function popArtTexture(seed) {
  const palettes = [
    ['#e1271f', '#f5c518', '#1e6fd9', '#f58fb3', '#f4efe2', '#151515'],
    ['#1e88d8', '#e8362a', '#f7d24a', '#f7a3b8', '#f7f2e6', '#111111'],
    ['#f0c31b', '#e23b2e', '#2767c9', '#f28bb0', '#f5f0e2', '#141414'],
    ['#e94836', '#f2b21c', '#2b8bc9', '#f08cae', '#f7f3ea', '#101010'],
  ];
  const pal = palettes[seed % palettes.length];
  return texture(384, 384, (c, w, h) => {
    c.fillStyle = pal[4];
    c.fillRect(0, 0, w, h);
    for (let by = 0; by < 2; by++) {
      for (let bx = 0; bx < 2; bx++) {
        const x0 = bx * w / 2, y0 = by * h / 2;
        c.fillStyle = pal[(seed + bx + by * 2) % 3];
        c.fillRect(x0 + 6, y0 + 6, w / 2 - 12, h / 2 - 12);
        c.strokeStyle = pal[5];
        c.lineWidth = 7;
        c.strokeRect(x0 + 6, y0 + 6, w / 2 - 12, h / 2 - 12);
        const cx = x0 + w / 4, cy = y0 + h / 4;
        const mode = (bx + by + seed) % 3;
        if (mode === 0) {
          c.fillStyle = pal[(seed + bx * 2 + by + 3) % 4];
          c.beginPath();
          c.arc(cx, cy, w * 0.16, 0, TAU);
          c.fill();
          c.strokeStyle = pal[5];
          c.lineWidth = 6;
          c.stroke();
          c.fillStyle = pal[5];
          c.beginPath(); c.arc(cx - 11, cy - 8, 6, 0, TAU); c.fill();
          c.beginPath(); c.arc(cx + 11, cy - 8, 6, 0, TAU); c.fill();
        } else if (mode === 1) {
          c.fillStyle = pal[5];
          c.beginPath();
          c.moveTo(cx, cy - w * 0.15);
          c.lineTo(cx + w * 0.17, cy + w * 0.14);
          c.lineTo(cx - w * 0.17, cy + w * 0.14);
          c.closePath();
          c.fill();
          c.fillStyle = pal[4];
          c.beginPath();
          c.arc(cx, cy + w * 0.06, w * 0.055, 0, TAU);
          c.fill();
        } else {
          c.fillStyle = pal[3];
          c.beginPath();
          c.ellipse(cx, cy, w * 0.17, h * 0.09, seed % 2 ? 0.5 : -0.5, 0, TAU);
          c.fill();
          c.fillRect(cx - w * 0.19, cy + h * 0.11, w * 0.38, h * 0.035);
          c.fillStyle = pal[5];
          c.fillRect(cx - w * 0.12, cy - h * 0.15, w * 0.24, h * 0.04);
        }
      }
    }
    c.strokeStyle = pal[5];
    c.lineWidth = 10;
    c.strokeRect(5, 5, w - 10, h - 10);
  }, 1, 1);
}

function foodPosterTexture(seed) {
  return texture(320, 400, (c, w, h) => {
    c.fillStyle = '#16171a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f1ece0';
    c.fillRect(12, 12, w - 24, h - 24);
    const px = w / 2, py = h * 0.46;
    c.fillStyle = '#d8d2c5';
    c.beginPath(); c.arc(px, py, 105, 0, TAU); c.fill();
    c.fillStyle = '#f4f0e7';
    c.beginPath(); c.arc(px, py, 92, 0, TAU); c.fill();
    const kind = seed % 3;
    if (kind === 0) {
      for (const [dx, dy, col] of [[-36, -24, '#f15a2b'], [22, -30, '#f0c52e'], [38, 18, '#e56a7c'], [-18, 26, '#4b9b4a'], [0, 0, '#e8b04c']]) {
        c.fillStyle = '#1d2a22';
        c.beginPath(); c.arc(px + dx, py + dy, 28, 0, TAU); c.fill();
        c.fillStyle = '#f5f1e6';
        c.beginPath(); c.arc(px + dx, py + dy, 22, 0, TAU); c.fill();
        c.fillStyle = col;
        c.beginPath(); c.arc(px + dx, py + dy, 11, 0, TAU); c.fill();
      }
    } else if (kind === 1) {
      c.fillStyle = '#a3281e';
      c.beginPath(); c.arc(px, py + 6, 84, 0, Math.PI); c.fill();
      c.fillRect(px - 84, py - 8, 168, 22);
      c.fillStyle = '#d99a3c';
      c.beginPath(); c.ellipse(px, py - 4, 78, 30, 0, 0, TAU); c.fill();
      c.fillStyle = '#f5e3b8';
      c.beginPath(); c.ellipse(px - 24, py - 12, 28, 18, 0, 0, TAU); c.fill();
      c.fillStyle = '#79a14b';
      c.beginPath(); c.arc(px + 24, py - 10, 9, 0, TAU); c.fill();
      c.beginPath(); c.arc(px + 40, py - 2, 7, 0, TAU); c.fill();
      c.fillStyle = '#e0612a';
      c.beginPath(); c.ellipse(px + 10, py - 20, 22, 10, 0, 0, TAU); c.fill();
    } else {
      c.fillStyle = '#c33a1c';
      for (const [dx, dy, r] of [[-30, -14, 30], [10, -30, 26], [36, 2, 28], [-4, 22, 30], [-42, 26, 22], [22, 38, 24]]) {
        c.beginPath(); c.arc(px + dx, py + dy, r, 0, TAU); c.fill();
      }
      c.fillStyle = '#e9a73a';
      for (const [dx, dy, r] of [[-24, -10, 12], [14, -22, 10], [28, 8, 11], [-2, 20, 12]]) {
        c.beginPath(); c.arc(px + dx, py + dy, r, 0, TAU); c.fill();
      }
      c.fillStyle = '#5a9a3b';
      for (const [dx, dy] of [[-10, -28], [46, -22], [6, 48]]) {
        c.beginPath(); c.ellipse(px + dx, py + dy, 12, 6, 0.5, 0, TAU); c.fill();
      }
    }
    c.fillStyle = '#1a1512';
    c.textAlign = 'center';
    c.font = 'bold 34px Georgia, serif';
    c.fillText(['SUSHI', 'RAMEN', 'TAO SPECIAL', 'IZAKAYA', 'NOODLES', 'DUMPLINGS'][seed % 6], w / 2, h - 72);
    c.fillStyle = '#8d5a33';
    c.font = 'bold 16px Arial, sans-serif';
    spacedText(c, '1001 NUITS', w / 2, h - 38, 4);
  }, 1, 1);
}

function saltTexture() {
  const tex = texture(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const a = rr(0, TAU), d = Math.pow(tr(), 0.7) * 190;
      const size = rr(1.2, 4.8);
      c.save();
      c.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d * 0.8);
      c.rotate(rr(0, TAU));
      c.fillStyle = i % 4 === 0 ? 'rgba(208,234,246,.95)' : 'rgba(255,255,255,.96)';
      c.fillRect(-size, -size, size * 2, size * 2);
      c.restore();
    }
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, 92);
    g.addColorStop(0, 'rgba(255,255,255,.98)');
    g.addColorStop(0.5, 'rgba(244,250,255,.75)');
    g.addColorStop(1, 'rgba(230,244,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(w / 2, h / 2 + 8, 110, 82, 0, 0, TAU);
    c.fill();
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function splatTexture(base, dark, light) {
  const tex = texture(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = base;
    for (let i = 0; i < 14; i++) {
      const a = rr(0, TAU), d = rr(0, 48);
      c.beginPath();
      c.ellipse(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, rr(18, 48), rr(14, 36), rr(0, TAU), 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 22; i++) {
      const a = rr(0, TAU), d = rr(45, 116);
      c.beginPath();
      c.ellipse(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, rr(2.5, 10), rr(2.5, 8), a, 0, TAU);
      c.fill();
    }
    c.fillStyle = dark;
    for (let i = 0; i < 10; i++) {
      const a = rr(0, TAU), d = rr(0, 50);
      c.beginPath();
      c.ellipse(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, rr(8, 22), rr(6, 16), rr(0, TAU), 0, TAU);
      c.fill();
    }
    c.fillStyle = light;
    for (let i = 0; i < 9; i++) {
      const a = rr(0, TAU), d = rr(5, 60);
      c.beginPath();
      c.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, rr(1.5, 4.5), 0, TAU);
      c.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export const decalTextures = {
  salt: saltTexture(),
  goo: splatTexture('rgba(96,158,34,.92)', 'rgba(48,92,14,.9)', 'rgba(176,232,92,.85)'),
  blood: splatTexture('rgba(112,10,8,.94)', 'rgba(62,4,4,.92)', 'rgba(190,28,20,.85)'),
};

/* ============================================================
   STATIC BATCHING
   ============================================================ */

function batchStatic(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (Array.isArray(o.material) || !o.material) return;
    const m = o.material;
    if (m.transparent || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) return;
    if (o.renderOrder !== 0) return;
    const src = o.geometry;
    if (!src || !src.attributes.position) return;
    if (src.morphAttributes && Object.keys(src.morphAttributes).length) return;
    let g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {};
    let b = buckets.get(m);
    if (!b) { b = { geos: [], sources: [] }; buckets.set(m, b); }
    b.geos.push(g);
    b.sources.push(o);
  });
  for (const [mat, b] of buckets) {
    if (b.sources.length < 2) {
      for (const g of b.geos) g.dispose();
      continue;
    }
    const merged = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    for (const s of b.sources) {
      if (s.parent) s.parent.remove(s);
      s.geometry.dispose();
    }
  }
}

/* ============================================================
   SCENE BUILD
   ============================================================ */

export function buildRestaurant(scene) {
  const root = new THREE.Group();
  scene.add(root);
  COLLIDERS.length = 0;
  maxAniso = scene.userData ? (scene.userData.maxAniso || 8) : 8;

  const boxCol = (x0, x1, z0, z1) => COLLIDERS.push({ type: 'box', x0, x1, z0, z1 });
  const circCol = (x, z, r) => COLLIDERS.push({ type: 'circle', x, z, r });

  /* ---------- materials ---------- */
  const M = {
    floor: new THREE.MeshStandardMaterial({ map: concreteTexture(), roughness: 0.4, metalness: 0.1 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0x0e0d0e, roughness: 0.95 }),
    charcoal: new THREE.MeshStandardMaterial({ color: 0x25272d, roughness: 0.92 }),
    charcoalDark: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 }),
    brick: new THREE.MeshStandardMaterial({ map: charcoalBrickTexture(2.6, 2.0), roughness: 0.95 }),
    brickPillar: new THREE.MeshStandardMaterial({ map: charcoalBrickTexture(0.7, 1.7), roughness: 0.95 }),
    wallBlue: new THREE.MeshStandardMaterial({ color: 0x3b4a57, roughness: 0.9 }),
    woodBeam: new THREE.MeshStandardMaterial({ map: woodTexture('#8a5630', '#5b351a', '#b17c4a'), roughness: 0.7 }),
    woodWarm: new THREE.MeshStandardMaterial({ map: woodTexture('#b98552', '#7f5228', '#d9ad77'), roughness: 0.62 }),
    woodDark: new THREE.MeshStandardMaterial({ map: woodTexture('#3d281c', '#22140c', '#5a3c26'), roughness: 0.72 }),
    woodBlack: new THREE.MeshStandardMaterial({ color: 0x18130f, roughness: 0.8 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x961a22, roughness: 0.46 }),
    leatherDark: new THREE.MeshStandardMaterial({ color: 0x68101a, roughness: 0.52 }),
    leatherBtn: new THREE.MeshStandardMaterial({ color: 0x5c0d15, roughness: 0.4 }),
    marble: new THREE.MeshStandardMaterial({ map: marbleTexture(), roughness: 0.26, metalness: 0.04 }),
    marbleTop: new THREE.MeshStandardMaterial({ map: marbleTexture(), roughness: 0.24, metalness: 0.04 }),
    chairBlack: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.55 }),
    chairRed: new THREE.MeshStandardMaterial({ color: 0x9e2229, roughness: 0.55 }),
    blackMetal: new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.42, metalness: 0.6 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc1944f, roughness: 0.32, metalness: 0.85 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x99a1a8, roughness: 0.3, metalness: 0.85 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x4e555c, roughness: 0.42, metalness: 0.7 }),
    frameBlue: new THREE.MeshStandardMaterial({ color: 0x59718a, roughness: 0.5, metalness: 0.45 }),
    mirror1: new THREE.MeshBasicMaterial({ map: mirrorTexture(0), color: 0xa8b2b8 }),
    mirror2: new THREE.MeshBasicMaterial({ map: mirrorTexture(1), color: 0xb2bac0 }),
    entryGlassPane: new THREE.MeshBasicMaterial({ map: entryGlassTexture(), toneMapped: false }),
    entryLogo: new THREE.MeshBasicMaterial({ map: entryLogoTexture(), transparent: true, toneMapped: false, depthWrite: false }),
    glass: new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.15, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
    plate: new THREE.MeshStandardMaterial({ color: 0xf2efe7, roughness: 0.32 }),
    plateBlue: new THREE.MeshStandardMaterial({ color: 0x1d2c46, roughness: 0.4 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.35 }),
    ceramicDark: new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.5 }),
    cutlery: new THREE.MeshStandardMaterial({ color: 0xbcc2c7, roughness: 0.28, metalness: 0.85 }),
    napkin: new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.85 }),
    fixture: new THREE.MeshBasicMaterial({ color: 0xffe7c2, toneMapped: false }),
    ledWarm: new THREE.MeshBasicMaterial({ color: 0xffd9a2, toneMapped: false }),
    redRib: new THREE.MeshBasicMaterial({ color: 0xb5201c, toneMapped: false }),
    redRibDark: new THREE.MeshStandardMaterial({ color: 0x3a0c0b, roughness: 0.8 }),
    stripRed: new THREE.MeshBasicMaterial({ color: 0xff4a30, toneMapped: false }),
    shade: new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.5, metalness: 0.4 }),
    plugBlack: new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.6 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9 }),
    rangeHood: new THREE.MeshStandardMaterial({ color: 0x70767d, roughness: 0.4, metalness: 0.7 }),
  };
  const artMats = [0, 1, 2, 3].map((i) => new THREE.MeshBasicMaterial({ map: popArtTexture(i), toneMapped: false }));
  const posterMats = [0, 1, 2, 4].map((i) => new THREE.MeshBasicMaterial({ map: foodPosterTexture(i), color: 0xd6d0c4 }));
  const glassTint = new THREE.MeshStandardMaterial({ color: 0xbfd8dc, transparent: true, opacity: 0.3, roughness: 0.06, metalness: 0.1, depthWrite: false });

  /* ---------- small builders ---------- */
  const box = (w, h, d, mat, x, y, z, ry = 0, parent = root) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    parent.add(m);
    return m;
  };
  const cyl = (rt, rb, h, mat, x, y, z, seg = 14, parent = root) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const plane = (w, h, mat, x, y, z, ry = 0, rx = 0, parent = root) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0, 'YXZ');
    parent.add(m);
    return m;
  };
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity: 0.55, depthWrite: false });
  const blobShadow = (w, d, x, z, parent = root, opacity = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), opacity === 1 ? blobMat : blobMat.clone());
    if (opacity !== 1) m.material.opacity = 0.55 * opacity;
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.014, z);
    m.renderOrder = 1;
    parent.add(m);
    return m;
  };
  const glowMats = new Map();
  const glowSprite = (x, y, z, scale, color = 'warm', parent = root, opacity = 0.85) => {
    let mat = glowMats.get(color);
    if (!mat) {
      const tint = color === 'red' ? 0xff5a3a : color === 'cool' ? 0xd8eeff : 0xffc98a;
      mat = new THREE.SpriteMaterial({ map: glowTexture(), color: tint, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
      glowMats.set(color, mat);
    }
    const s = new THREE.Sprite(mat);
    s.position.set(x, y, z);
    s.scale.setScalar(scale);
    parent.add(s);
    return s;
  };

  // rounded slab: top surface ends at y = 0, base at y = -thick (+bevel)
  const roundedSlabGeo = (w, d, thick, radius, bevel = 0.012) => {
    const hw = w / 2, hd = d / 2, rad = Math.min(radius, hw - 0.01, hd - 0.01);
    const s = new THREE.Shape();
    s.moveTo(-hw + rad, -hd);
    s.lineTo(hw - rad, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + rad);
    s.lineTo(hw, hd - rad);
    s.quadraticCurveTo(hw, hd, hw - rad, hd);
    s.lineTo(-hw + rad, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - rad);
    s.lineTo(-hw, -hd + rad);
    s.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: thick, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5,
    });
    g.rotateX(-Math.PI / 2);
    g.computeBoundingBox();
    g.translate(0, -g.boundingBox.max.y, 0);
    return g;
  };
  const roundedSlab = (w, d, thick, radius, mat, x, topY, z, ry = 0, parent = root) => {
    const m = new THREE.Mesh(roundedSlabGeo(w, d, thick, radius), mat);
    m.position.set(x, topY, z);
    m.rotation.y = ry;
    parent.add(m);
    return m;
  };

  /* ============================================================
     SHELL: floor, ceiling, perimeter walls
     ============================================================ */

  // polished concrete floor
  {
    const g = new THREE.PlaneGeometry(22.4, 24.4);
    const floor = new THREE.Mesh(g, M.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    root.add(floor);
  }
  // ceiling slab
  box(22.4, 0.12, 24.4, M.ceiling, 0, 4.6, 0);

  // perimeter structural boxes (also colliders)
  box(0.2, 4.6, 24.4, M.charcoalDark, -11.0, 2.3, 0);
  box(0.2, 4.6, 24.4, M.charcoalDark, 11.0, 2.3, 0);
  box(22.4, 4.6, 0.2, M.charcoalDark, 0, 2.3, -12.0);
  box(22.4, 4.6, 0.2, M.charcoalDark, 0, 2.3, 12.0);
  boxCol(-12, -10.8, -13, 13);
  boxCol(10.8, 12, -13, 13);
  boxCol(-12, 12, -13, -11.78);
  boxCol(-12, 12, 11.78, 13);

  /* ---------- curved timber ceiling arches ---------- */
  const archZ = [-9.3, -5.2, -1.1, 3.0, 7.1, 10.6];
  for (const z of archZ) {
    const segs = 16;
    const halfW = 10.95;
    const yEnd = 4.02, yMid = 4.4;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = -halfW + t * 2 * halfW;
      const s = Math.sin(Math.PI * t);
      pts.push(new THREE.Vector3(x, yEnd + (yMid - yEnd) * Math.pow(s, 0.8), z));
    }
    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[i + 1];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b) + 0.05;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, 0.34), M.woodBeam);
      m.position.copy(mid);
      m.rotation.z = ang;
      root.add(m);
    }
    // small brass-ish shoe plates at the wall ends
    box(0.34, 0.3, 0.42, M.steelDark, -halfW, yEnd - 0.05, z);
    box(0.34, 0.3, 0.42, M.steelDark, halfW, yEnd - 0.05, z);
    // recessed downlights along the arch
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const x = -halfW + t * 2 * halfW;
      const y = yEnd + (yMid - yEnd) * Math.pow(Math.sin(Math.PI * t), 0.8) - 0.16;
      cyl(0.07, 0.07, 0.03, M.fixture, x, y, z, 10);
      glowSprite(x, y - 0.05, z, 0.9, 'warm', root, 0.5);
    }
  }
  // thin black slat strips between arches (open ceiling slats)
  for (const z of [-7.3, -3.1, 0.9, 5.0, 8.9]) {
    for (let k = 0; k < 5; k++) {
      box(5.5 - k * 0.4, 0.05, 0.09, M.ceiling, -3.4 + k * 0.05, 4.48 - k * 0.02, z + k * 0.24);
    }
  }

  /* ============================================================
     WEST WALL — charcoal painted brick, LED ledge, mirrors,
     fire alarm pillar, red tufted banquettes
     ============================================================ */

  // painted brick face (behind the booths)
  box(0.1, 4.3, 11.9, M.brick, -10.8, 2.15, -0.4);
  box(0.2, 0.3, 11.9, M.charcoalDark, -10.83, 4.42, -0.4);
  // dark wainscot + timber ledge with warm LED strip under it
  box(0.2, 0.86, 11.9, M.charcoalDark, -10.75, 0.43, -0.4);
  box(0.36, 0.085, 11.9, M.woodDark, -10.66, 0.9, -0.4);
  box(0.035, 0.03, 11.5, M.ledWarm, -10.62, 0.847, -0.4);
  for (let i = 0; i < 7; i++) {
    glowSprite(-10.5, 0.86, -5.6 + i * 1.72, 2.0, 'warm', root, 0.4);
  }
  // wall above brick up to ceiling already dark; add dark base skirting
  box(0.12, 0.12, 11.9, M.charcoalDark, -10.69, 0.06, -0.4);

  // brick pillar with red fire-alarm bell between the two mirrors
  box(0.42, 4.3, 0.72, M.brickPillar, -10.56, 2.15, -0.7);
  box(0.46, 0.09, 0.78, M.charcoalDark, -10.55, 0.045, -0.7);
  {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.075, 20), new THREE.MeshStandardMaterial({ color: 0xc41f1a, roughness: 0.4, metalness: 0.3 }));
    bell.rotation.z = Math.PI / 2;
    bell.position.set(-10.3, 2.5, -0.7);
    root.add(bell);
    cyl(0.055, 0.055, 0.03, M.blackMetal, -10.255, 2.5, -0.7, 12).rotation.z = Math.PI / 2;
    box(0.06, 0.17, 0.12, new THREE.MeshStandardMaterial({ color: 0xb01c18, roughness: 0.45 }), -10.31, 1.98, -0.7);
    box(0.04, 0.06, 0.16, M.steelDark, -10.33, 1.9, -0.7);
  }

  // mirror builder on the west wall (mirror faces +x)
  const wallMirror = (zc, yc, w, h, frameMat, glassMat) => {
    box(0.05, h + 0.2, w + 0.2, frameMat, -10.735, yc, zc);      // backing / frame
    box(0.07, h + 0.06, w + 0.06, M.charcoalDark, -10.7, yc, zc); // inner lip
    plane(w - 0.14, h - 0.14, glassMat, -10.655, yc, zc, Math.PI / 2);
    // subtle outer highlight trim
    box(0.035, 0.03, w + 0.2, frameMat, -10.695, yc + h / 2 + 0.085, zc);
    box(0.035, 0.03, w + 0.2, frameMat, -10.695, yc - h / 2 - 0.085, zc);
  };
  wallMirror(-3.35, 2.52, 3.2, 1.62, M.steel, M.mirror1); // large steel-framed mirror
  wallMirror(1.55, 2.58, 2.7, 1.5, M.frameBlue, M.mirror2); // blue-grey framed mirror near entrance

  // framed menu boards / small framed food photos on the brick near the pillar
  for (const [zc, pm] of [[-1.95, posterMats[1]], [-1.95, null]]) {
    if (!pm) continue;
    box(0.05, 0.78, 0.6, M.blackMetal, -10.72, 2.66, zc);
    plane(0.52, 0.7, pm, -10.69, 2.66, zc, Math.PI / 2);
  }

  /* ---------- red tufted booth banquettes along the west wall ---------- */
  // Shared block collider: wall bench + tables + inner benches
  boxCol(-11, -7.55, -6.0, 5.0);

  const buttonGeo = new THREE.SphereGeometry(0.024, 8, 6);
  const buttonMesh = (x, y, z, parent, mat = M.leatherBtn) => {
    const b = new THREE.Mesh(buttonGeo, mat);
    b.position.set(x, y, z);
    b.scale.set(0.55, 1, 1);
    parent.add(b);
  };

  const boothNook = (zc, index) => {
    const g = new THREE.Group();
    root.add(g);
    const len = 2.12;

    // --- wall-side banquette (faces +x) ---
    box(0.66, 0.34, len, M.woodBlack, -10.52, 0.19, zc, 0, g);
    box(0.7, 0.15, len + 0.02, M.leather, -10.51, 0.42, zc, 0, g);
    box(0.14, 0.78, len, M.leather, -10.73, 0.86, zc, 0, g);
    box(0.2, 0.05, len + 0.06, M.woodBlack, -10.72, 1.27, zc, 0, g);
    // tuft buttons on wall-side back (facing +x)
    for (let r = 0; r < 3; r++) {
      for (let k = -2; k <= 2; k++) {
        buttonMesh(-10.645, 0.6 + r * 0.25, zc + k * 0.36 + (r % 2 ? 0.09 : 0), g);
      }
    }
    // vertical channel seams on seat cushion
    for (let k = -2; k <= 2; k++) box(0.015, 0.145, 0.03, M.leatherDark, -10.155, 0.42, zc + k * 0.36, 0, g);

    // --- inner banquette (faces -x, high tufted back to the aisle) ---
    box(0.68, 0.34, len, M.woodBlack, -8.3, 0.19, zc, 0, g);
    box(0.72, 0.15, len + 0.02, M.leather, -8.31, 0.42, zc, 0, g);
    // back height kept at shoulder height so seated guests stay visible from the aisle
    box(0.14, 0.66, len, M.leather, -7.92, 0.8, zc, 0, g);
    box(0.2, 0.06, len + 0.08, M.woodBlack, -7.92, 1.16, zc, 0, g);
    box(0.03, 0.64, len + 0.02, M.leatherDark, -7.845, 0.8, zc, 0, g);
    for (let r = 0; r < 3; r++) {
      for (let k = -2; k <= 2; k++) {
        buttonMesh(-7.825, 0.59 + r * 0.2, zc + k * 0.36 + (r % 2 ? 0.09 : 0), g, M.leatherBtn);
      }
    }
    for (let k = -2; k <= 2; k++) box(0.015, 0.145, 0.03, M.leatherDark, -8.675, 0.42, zc + k * 0.36, 0, g);

    // --- black low divider fins with vertical vent slits at both nook ends ---
    for (const side of [-1, 1]) {
      if (side === 1 && index === 4) continue; // last nook only needs its outer end
      if (side === -1 && index > 0) continue; // shared boundary built by previous nook
      const zf = zc + side * (len / 2);
      box(2.42, 1.16, 0.06, M.charcoalDark, -8.92, 0.58, zf, 0, g);
      box(2.48, 0.06, 0.1, M.woodBlack, -8.92, 1.2, zf, 0, g);
      for (let s = 0; s < 5; s++) {
        box(0.035, 0.2, 0.066, M.steelDark, -9.85 + s * 0.13, 0.24, zf, 0, g);
      }
      box(0.05, 0.3, 0.07, M.woodDark, -7.72, 1.02, zf, 0, g);
    }

    // --- white marble booth table on a black base ---
    const tx = -9.42;
    roundedSlab(1.44, 0.98, 0.05, 0.09, M.marbleTop, tx, 0.8, zc, 0, g);
    box(0.08, 0.7, 0.42, M.blackMetal, tx, 0.4, zc, 0, g);
    box(0.7, 0.05, 0.5, M.blackMetal, tx, 0.06, zc, 0, g);
    box(0.82, 0.07, 0.08, M.blackMetal, tx, 0.71, zc - 0.32, 0, g);
    box(0.82, 0.07, 0.08, M.blackMetal, tx, 0.71, zc + 0.32, 0, g);
    // brass edge strip under marble
    box(1.4, 0.022, 1.0, M.brass, tx, 0.747, zc, 0, g).scale.set(0.985, 1, 0.94);
    blobShadow(2.3, 1.7, tx, zc, g, 0.85);

    // --- table settings for two ---
    for (const s of [-1, 1]) {
      const sx = tx + s * 0.38;
      const glassX = tx + s * 0.58;
      // placemat / charger
      cyl(0.14, 0.14, 0.008, M.plateBlue, sx, 0.806, zc + s * 0.02, 24, g);
      cyl(0.108, 0.095, 0.018, M.plate, sx, 0.82, zc + s * 0.02, 22, g);
      // folded napkin + chopsticks/cutlery
      box(0.06, 0.018, 0.17, M.napkin, sx + s * 0.19, 0.812, zc, 0, g);
      box(0.012, 0.008, 0.2, M.cutlery, sx + s * 0.19, 0.825, zc, 0, g);
      box(0.012, 0.008, 0.2, M.woodWarm, sx + s * 0.215, 0.825, zc, 0, g);
      // water glass
      cyl(0.034, 0.028, 0.12, glassTint, glassX, 0.868, zc - s * 0.24, 12, g);
    }
    // condiment caddy / centerpiece
    cyl(0.052, 0.06, 0.1, M.ceramicDark, tx, 0.855, zc, 12, g);
    cyl(0.016, 0.016, 0.12, M.plateBlue, tx + 0.09, 0.865, zc + 0.03, 8, g);
    cyl(0.014, 0.014, 0.11, M.plateBlue, tx + 0.09, 0.86, zc - 0.05, 8, g);
    cyl(0.03, 0.024, 0.11, M.ceramicDark, tx - 0.1, 0.86, zc - 0.03, 10, g);
  };

  const boothZ = [-4.9, -2.7, -0.5, 1.7, 3.9];
  boothZ.forEach((zc, i) => boothNook(zc, i));

  // tall black planter/pole lights at the booth run ends
  cyl(0.16, 0.19, 0.5, M.charcoalDark, -7.62, 0.25, -6.12, 14);
  cyl(0.05, 0.05, 0.16, M.blackMetal, -7.62, 0.58, -6.12, 10);
  glowSprite(-7.62, 0.78, -6.12, 0.9, 'warm', root, 0.5);

  /* ============================================================
     CENTER DINING — white marble tables, black spindle chairs
     with red seat cushions
     ============================================================ */

  const spindleChair = (parent, lx, lz, ry) => {
    const c = new THREE.Group();
    c.position.set(lx, 0, lz);
    c.rotation.y = ry;
    parent.add(c);
    for (const [sx, sz] of [[-0.19, 0.17], [0.19, 0.17], [-0.17, -0.17], [0.17, -0.17]]) {
      const leg = cyl(0.02, 0.026, 0.47, M.chairBlack, sx, 0.235, sz, 8, c);
      leg.rotation.x = sz > 0 ? 0.07 : -0.07;
      leg.rotation.z = sx > 0 ? -0.05 : 0.05;
    }
    box(0.47, 0.045, 0.44, M.chairBlack, 0, 0.455, 0.01, 0, c);
    box(0.42, 0.065, 0.4, M.chairRed, 0, 0.505, 0.02, 0, c);
    const lip = cyl(0.036, 0.036, 0.42, M.chairRed, 0, 0.495, 0.222, 10, c);
    lip.rotation.z = Math.PI / 2;
    for (const sx of [-0.2, 0.2]) {
      const post = box(0.045, 0.64, 0.045, M.chairBlack, sx, 0.77, -0.215, 0, c);
      post.rotation.x = -0.1;
    }
    const rail = box(0.46, 0.085, 0.06, M.chairBlack, 0, 1.07, -0.255, 0, c);
    rail.rotation.x = -0.1;
    const rail2 = box(0.43, 0.035, 0.04, M.chairBlack, 0, 0.72, -0.222, 0, c);
    rail2.rotation.x = -0.1;
    for (const sx of [-0.14, -0.07, 0, 0.07, 0.14]) {
      const sp = cyl(0.011, 0.011, 0.33, M.chairBlack, sx, 0.895, -0.24, 6, c);
      sp.rotation.x = -0.1;
    }
    return c;
  };

  const centerSetting = (g, lx, lz, len, wid) => {
    const sx = Math.max(-(len / 2 - 0.27), Math.min(len / 2 - 0.27, lx * 0.62));
    const sz = Math.max(-(wid / 2 - 0.2), Math.min(wid / 2 - 0.2, lz * 0.62));
    const ry = Math.atan2(-lx, -lz);
    let nx = -lx, nz = -lz;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const px = -nz, pz = nx;
    cyl(0.135, 0.135, 0.008, M.plateBlue, sx, 0.806, sz, 20, g);
    cyl(0.102, 0.09, 0.017, M.plate, sx, 0.819, sz, 20, g);
    box(0.055, 0.016, 0.165, M.napkin, sx + px * 0.19, 0.812, sz + pz * 0.19, ry, g);
    box(0.012, 0.008, 0.19, M.cutlery, sx + px * 0.215, 0.826, sz + pz * 0.215, ry, g);
    box(0.012, 0.008, 0.19, M.woodWarm, sx + px * 0.238, 0.826, sz + pz * 0.238, ry, g);
    cyl(0.032, 0.026, 0.115, glassTint, sx - px * 0.18 + nx * 0.07, 0.865, sz - pz * 0.18 + nz * 0.07, 12, g);
  };

  const centerTable = (x, z, rot, len, wid, chairs) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    root.add(g);
    roundedSlab(len, wid, 0.05, 0.16, M.marbleTop, 0, 0.8, 0, 0, g);
    // black double pedestal base
    for (const s of [-1, 1]) {
      const px = s * len * 0.27;
      box(0.12, 0.7, 0.4, M.blackMetal, px, 0.4, 0, 0, g);
      box(0.38, 0.055, 0.66, M.blackMetal, px, 0.065, 0, 0, g);
      box(0.05, 0.024, wid * 0.86, M.brass, px, 0.752, 0, 0, g);
    }
    box(0.07, 0.07, 0.08, M.blackMetal, -len * 0.1, 0.12, 0, 0, g);
    box(0.07, 0.07, 0.08, M.blackMetal, len * 0.1, 0.12, 0, 0, g);
    blobShadow(len + 2.0, wid + 2.3, 0, 0, g, 0.85);
    for (const [lx, lz] of chairs) {
      spindleChair(g, lx, lz, Math.atan2(-lx, -lz));
      centerSetting(g, lx, lz, len, wid);
    }
    // caddy / centerpiece
    cyl(0.05, 0.058, 0.095, M.ceramicDark, 0, 0.852, 0, 12, g);
    cyl(0.015, 0.015, 0.115, M.plateBlue, 0.085, 0.862, 0.025, 8, g);
    cyl(0.013, 0.013, 0.105, M.plateBlue, 0.085, 0.858, -0.045, 8, g);
    cyl(0.028, 0.022, 0.105, M.ceramic, -0.095, 0.857, -0.02, 10, g);
    circCol(x, z, len / 2 + 0.2);
  };

  const fourTop = (x, z, rot) => centerTable(x, z, rot, 1.8, 0.95, [[-0.42, 0.88], [0.42, 0.88], [-0.42, -0.88], [0.42, -0.88]]);
  const sixTop = (x, z, rot) => centerTable(x, z, rot, 2.4, 1.05, [[-0.6, 0.97], [0.6, 0.97], [-0.6, -0.97], [0.6, -0.97], [-1.48, 0], [1.48, 0]]);

  sixTop(-3.3, -2.0, 0.15);   // TABLE 4 (customers)
  fourTop(-3.1, 3.1, -0.08);  // TABLE 2 side
  fourTop(1.9, -4.6, 0.05);
  sixTop(2.2, 0.5, -0.08);    // TABLE 5 (customers)
  fourTop(-2.8, 7.5, 0.06);   // near the entrance
  fourTop(3.9, 3.4, 0.08);    // beside the bar
  sixTop(-2.2, -7.4, 0.05);   // north dining room
  fourTop(-8.5, 7.5, 0.04);   // south-west corner

  /* ============================================================
     BAR — dark slatted counter, brass foot rail, red stools,
     back shelves with bottles, pop-art panels above
     ============================================================ */

  boxCol(7.25, 11.0, 0.8, 6.65);
  {
    const bar = new THREE.Group();
    root.add(bar);
    // counter base + vertical wood slats on the room-facing front
    box(0.58, 1.04, 5.4, M.charcoalDark, 7.82, 0.52, 3.72, 0, bar);
    for (let i = 0; i < 15; i++) {
      box(0.04, 0.94, 0.075, M.woodDark, 7.5, 0.5, 1.14 + i * 0.37, 0, bar);
    }
    box(0.86, 0.075, 5.64, M.woodBlack, 7.82, 1.115, 3.72, 0, bar);
    box(0.035, 0.02, 5.56, M.brass, 7.4, 1.085, 3.72, 0, bar);
    const rail = cyl(0.028, 0.028, 5.2, M.brass, 7.43, 0.27, 3.72, 10, bar);
    rail.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) box(0.09, 0.27, 0.06, M.blackMetal, 7.43, 0.135, 1.3 + i * 1.6, 0, bar);
    blobShadow(1.5, 6.4, 7.75, 3.72, bar, 0.7);

    // bar stool builder (faces the counter, +x)
    for (const z of [1.85, 2.95, 4.05, 5.15]) {
      const st = new THREE.Group();
      st.position.set(7.15, 0, z);
      bar.add(st);
      cyl(0.2, 0.22, 0.04, M.blackMetal, 0, 0.03, 0, 16, st);
      cyl(0.03, 0.036, 0.68, M.blackMetal, 0, 0.38, 0, 10, st);
      const fr = cyl(0.03, 0.03, 0.42, M.brass, 0, 0.27, 0, 8, st);
      fr.rotation.z = Math.PI / 2;
      cyl(0.205, 0.2, 0.035, M.chairBlack, 0, 0.7, 0, 18, st);
      cyl(0.2, 0.21, 0.09, M.chairRed, 0, 0.76, 0, 18, st);
      for (const sz of [-0.17, 0.17]) cyl(0.016, 0.016, 0.23, M.chairBlack, -0.16, 0.86, sz, 8, st);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 16, Math.PI), M.chairBlack);
      hoop.position.set(-0.16, 0.96, 0);
      hoop.rotation.y = Math.PI / 2;
      st.add(hoop);
      blobShadow(0.8, 0.8, 0, 0, st, 0.8);
    }

    // back bar wall + cabinets
    box(0.04, 2.7, 6.7, M.wallBlue, 10.72, 2.25, 3.85, 0, bar);
    box(0.5, 0.92, 5.2, M.charcoalDark, 10.5, 0.46, 3.7, 0, bar);
    for (let i = 0; i < 5; i++) {
      box(0.04, 0.78, 0.86, M.woodDark, 10.23, 0.48, 1.58 + i * 1.06, 0, bar);
      cyl(0.02, 0.02, 0.16, M.brass, 10.2, 0.6, 1.84 + i * 1.06, 8, bar).rotation.z = Math.PI / 2;
    }
    box(0.6, 0.06, 5.3, M.woodBlack, 10.5, 0.95, 3.7, 0, bar);
    // bottles, glassware on shelves
    const bottleMats = [0x2f5a3a, 0x6a3c14, 0x8a2a22, 0x2c4c6a, 0xb98b3a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.18, metalness: 0.1 }));
    for (const sy of [1.62, 2.14]) {
      box(0.34, 0.045, 4.9, M.woodDark, 10.54, sy, 3.7, 0, bar);
      box(0.035, 0.02, 4.8, M.ledWarm, 10.38, sy - 0.03, 3.7, 0, bar);
      for (let i = 0; i < 14; i++) {
        const bz = 1.42 + i * 0.35;
        if (tr() < 0.32) {
          for (let k = 0; k < 3; k++) cyl(0.036 - k * 0.004, 0.03, 0.09, M.ceramic, 10.48, sy + 0.075 + k * 0.03, bz, 10, bar);
        } else {
          const h = rr(0.22, 0.32);
          const mat = bottleMats[Math.floor(tr() * bottleMats.length)];
          const base = sy + 0.024;
          cyl(0.042, 0.05, h, mat, 10.48, base + h / 2, bz, 10, bar);
          cyl(0.016, 0.022, 0.1, mat, 10.48, base + h + 0.05, bz, 8, bar);
          box(0.085, 0.07, 0.085, M.paper, 10.48, base + h * 0.5, bz, 0, bar);
        }
      }
    }
    // standing bottles / glasses on the back counter
    for (let i = 0; i < 6; i++) {
      cyl(0.04, 0.047, 0.24, bottleMats[i % bottleMats.length], 10.45, 1.1, 1.5 + i * 0.82, 10, bar);
      cyl(0.015, 0.02, 0.09, bottleMats[i % bottleMats.length], 10.45, 1.26, 1.5 + i * 0.82, 8, bar);
    }

    // pop-art panels above the shelves
    for (let i = 0; i < 4; i++) {
      const zc = 1.85 + i * 1.12;
      box(0.05, 1.0, 1.06, M.blackMetal, 10.69, 3.05, zc, 0, bar);
      plane(1.0, 0.86, artMats[i], 10.655, 3.05, zc, -Math.PI / 2, 0, bar);
      cyl(0.012, 0.012, 0.3, M.brass, 10.5, 3.66, zc, 8, bar).rotation.z = Math.PI / 2.4;
      glowSprite(10.42, 3.6, zc, 1.3, 'warm', bar, 0.55);
    }

    // pendant lamps over the counter
    for (const z of [1.9, 3.72, 5.5]) {
      cyl(0.012, 0.012, 1.5, M.blackMetal, 7.78, 3.55, z, 6, bar);
      const dome = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.22, 18, 1, true), M.shade);
      dome.position.set(7.78, 2.72, z);
      bar.add(dome);
      cyl(0.13, 0.13, 0.02, M.shade, 7.78, 2.63, z, 16, bar);
      cyl(0.05, 0.05, 0.035, M.fixture, 7.78, 2.61, z, 12, bar);
      glowSprite(7.78, 2.54, z, 1.6, 'warm', bar, 0.78);
    }
    // a few glasses and a menu holder on the bar counter
    for (let i = 0; i < 4; i++) cyl(0.034, 0.028, 0.12, glassTint, 7.86, 1.215, 2.25 + i * 0.85, 10, bar);
    box(0.16, 0.24, 0.035, M.blackMetal, 7.95, 1.27, 3.45, 0.2, bar);
    box(0.14, 0.2, 0.012, M.paper, 7.95, 1.275, 3.43, 0.2, bar);
  }

  /* ---------- south-east red banquette under the food posters ---------- */
  boxCol(8.25, 11.0, 6.95, 10.75);
  {
    const g = new THREE.Group();
    root.add(g);
    // long tufted bench along the east wall, facing -x
    box(0.66, 0.34, 3.7, M.woodBlack, 10.46, 0.19, 8.85, 0, g);
    box(0.7, 0.15, 3.72, M.leather, 10.45, 0.42, 8.85, 0, g);
    box(0.14, 0.8, 3.7, M.leather, 10.74, 0.88, 8.85, 0, g);
    box(0.2, 0.05, 3.76, M.woodBlack, 10.72, 1.3, 8.85, 0, g);
    for (let r = 0; r < 3; r++) {
      for (let k = -4; k <= 4; k++) buttonMesh(10.665, 0.62 + r * 0.26, 8.85 + k * 0.4 + (r % 2 ? 0.1 : 0), g);
    }
    // wood-slat wall panel behind the bench
    box(0.06, 1.5, 3.9, M.wallBlue, 10.72, 2.3, 8.85, 0, g);
    for (const [zc, pm] of [[7.75, posterMats[0]], [8.85, posterMats[2]], [9.95, posterMats[3]]]) {
      box(0.05, 1.1, 0.9, M.blackMetal, 10.68, 2.52, zc, 0, g);
      plane(0.82, 1.0, pm, 10.645, 2.52, zc, -Math.PI / 2, 0, g);
      glowSprite(10.45, 3.15, zc, 1.2, 'warm', g, 0.4);
    }
    // two marble tables with spindle chairs facing the bench
    for (const zc of [7.85, 9.9]) {
      roundedSlab(1.05, 0.95, 0.05, 0.1, M.marbleTop, 9.42, 0.79, zc, 0, g);
      box(0.08, 0.68, 0.38, M.blackMetal, 9.42, 0.4, zc, 0, g);
      box(0.62, 0.055, 0.5, M.blackMetal, 9.42, 0.065, zc, 0, g);
      blobShadow(1.8, 1.8, 9.42, zc, g, 0.8);
      for (const sx of [9.1, 9.74]) {
        cyl(0.13, 0.13, 0.008, M.plateBlue, sx, 0.796, zc, 20, g);
        cyl(0.1, 0.09, 0.016, M.plate, sx, 0.808, zc, 20, g);
        box(0.16, 0.014, 0.055, M.napkin, sx, 0.802, zc + 0.19, 0, g);
        box(0.19, 0.008, 0.012, M.cutlery, sx, 0.815, zc + 0.215, 0, g);
      }
      cyl(0.045, 0.052, 0.09, M.ceramicDark, 9.42, 0.84, zc - 0.22, 10, g);
      cyl(0.03, 0.026, 0.11, glassTint, 9.2, 0.855, zc - 0.26, 10, g);
      spindleChair(g, 8.62, zc, Math.PI / 2);
      spindleChair(g, 8.62, zc + 0.01, Math.PI / 2).visible = false;
    }
  }

  /* ============================================================
     OPEN KITCHEN / FOOD PREP PASS (north-east wall)
     ============================================================ */

  const prepSignTex = texture(640, 128, (c, w, h) => {
    c.fillStyle = '#12221b';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c7a253';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#ffd35a';
    c.font = 'bold 70px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    spacedText(c, 'FOOD PREP', w / 2, h / 2 + 2, 10);
  });
  prepSignTex.wrapS = prepSignTex.wrapT = THREE.ClampToEdgeWrapping;
  const prepSignMat = new THREE.MeshBasicMaterial({ map: prepSignTex, toneMapped: false });
  const stickyTex = texture(256, 192, (c, w, h) => {
    c.fillStyle = '#f4e07a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.14)';
    c.fillRect(0, h - 16, w, 16);
    c.fillStyle = '#c9b356';
    c.fillRect(78, 0, 100, 26);
    c.fillStyle = '#a81f1f';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 64px Arial, sans-serif';
    c.fillText('9 MAX', w / 2, h / 2 + 18);
    c.font = 'bold 22px Arial, sans-serif';
    c.fillText('ON THE PLATTER', w / 2, 62);
  });
  stickyTex.wrapS = stickyTex.wrapT = THREE.ClampToEdgeWrapping;
  const stickyMat = new THREE.MeshBasicMaterial({ map: stickyTex, toneMapped: true });

  boxCol(4.2, 10.95, -11.8, -10.35);
  {
    const k = new THREE.Group();
    root.add(k);
    // stainless splash wall behind the line
    box(6.6, 2.5, 0.06, M.steel, 7.55, 1.45, -11.72, 0, k);
    box(6.6, 0.07, 0.08, M.steelDark, 7.55, 2.72, -11.7, 0, k);
    for (let i = 0; i < 4; i++) box(0.04, 2.45, 0.05, M.steelDark, 4.9 + i * 1.75, 1.45, -11.68, 0, k);
    // dark wall above the splashback
    box(6.6, 1.6, 0.04, M.charcoalDark, 7.55, 3.58, -11.74, 0, k);
    // stainless back shelves with pots, bowls and pans
    for (const sy of [2.0, 2.65]) {
      box(5.9, 0.045, 0.42, M.steelDark, 7.6, sy, -11.46, 0, k);
      box(5.8, 0.02, 0.035, M.ledWarm, 7.6, sy - 0.035, -11.26, 0, k);
      for (let i = 0; i < 9; i++) {
        const px = 4.95 + i * 0.65;
        if ((i + (sy > 2.2 ? 0 : 3)) % 3 === 0) {
          cyl(0.13, 0.11, 0.2, M.steel, px, sy + 0.125, -11.46, 14, k);
          cyl(0.135, 0.135, 0.025, M.steelDark, px, sy + 0.235, -11.46, 14, k);
        } else if ((i + (sy > 2.2 ? 1 : 0)) % 3 === 1) {
          cyl(0.11, 0.07, 0.09, M.ceramic, px, sy + 0.068, -11.46, 14, k);
          cyl(0.1, 0.065, 0.085, M.ceramic, px + 0.02, sy + 0.15, -11.46, 14, k);
        } else {
          cyl(0.1, 0.1, 0.06, M.plate, px, sy + 0.052, -11.46, 14, k);
          cyl(0.09, 0.09, 0.045, M.plateBlue, px, sy + 0.1, -11.46, 14, k);
        }
      }
    }
    // hanging pan rail
    const panRail = cyl(0.022, 0.022, 2.5, M.blackMetal, 5.9, 3.3, -11.28, 8, k);
    panRail.rotation.z = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const px = 4.95 + i * 0.48;
      cyl(0.012, 0.012, 0.2, M.blackMetal, px, 3.2, -11.28, 6, k);
      const pan = cyl(0.15 - (i % 2) * 0.03, 0.15 - (i % 2) * 0.03, 0.035, i % 2 ? M.steel : M.steelDark, px, 2.98, -11.28, 16, k);
      pan.rotation.x = Math.PI / 2;
      const hnd = box(0.035, 0.24, 0.03, M.blackMetal, px, 3.08, -11.42, 0, k);
      hnd.rotation.x = 0.2;
    }
    // range hood over the cook line
    box(2.0, 0.5, 1.05, M.rangeHood, 5.45, 3.55, -11.15, 0, k);
    box(1.9, 0.05, 0.95, M.steelDark, 5.45, 3.28, -11.15, 0, k);
    box(1.8, 0.025, 0.04, M.fixture, 5.45, 3.25, -10.82, 0, k);
    glowSprite(5.45, 3.18, -10.95, 1.7, 'warm', k, 0.45);
    // pass counter: stainless top over dark cabinets with wood slats
    box(6.3, 0.07, 0.8, M.steel, 7.55, 0.965, -10.72, 0, k);
    box(6.2, 0.86, 0.64, M.charcoalDark, 7.55, 0.45, -10.72, 0, k);
    for (let i = 0; i < 20; i++) box(0.045, 0.8, 0.045, M.woodDark, 4.6 + i * 0.31, 0.46, -10.385, 0, k);
    box(6.3, 0.05, 0.05, M.steelDark, 7.55, 0.9, -10.37, 0, k);
    box(6.0, 0.05, 0.5, M.steelDark, 7.55, 0.22, -10.72, 0, k);
    // stacked plates, stock pot, cutting board, bowls on the pass
    for (let i = 0; i < 7; i++) cyl(0.12, 0.1, 0.02, i % 2 ? M.plate : M.plateBlue, 8.95, 1.012 + i * 0.021, -10.75, 18, k);
    cyl(0.16, 0.15, 0.26, M.steel, 10.1, 1.13, -10.8, 18, k);
    cyl(0.17, 0.17, 0.03, M.steelDark, 10.1, 1.275, -10.8, 18, k);
    cyl(0.03, 0.03, 0.05, M.blackMetal, 10.1, 1.31, -10.8, 8, k);
    box(0.56, 0.03, 0.36, M.woodWarm, 9.45, 1.015, -10.68, 0.12, k);
    box(0.03, 0.01, 0.24, M.cutlery, 9.5, 1.035, -10.66, 0.5, k);
    box(0.05, 0.025, 0.16, M.woodWarm, 9.36, 1.035, -10.68, -0.4, k);
    for (let i = 0; i < 4; i++) {
      cyl(0.085, 0.05, 0.075, M.ceramic, 5.02 + i * 0.3, 1.038, -10.46, 14, k);
      cyl(0.07, 0.04, 0.055, M.ceramicDark, 5.02 + i * 0.3, 1.04, -10.46, 12, k);
    }
    // order ticket rail
    box(1.1, 0.02, 0.02, M.steelDark, 6.6, 1.78, -10.42, 0, k);
    for (let i = 0; i < 4; i++) box(0.1, 0.14, 0.008, M.paper, 6.2 + i * 0.24, 1.69, -10.4, 0, k);
    // heat lamps hanging above the pass
    for (const hx of [5.2, 7.0, 8.8]) {
      cyl(0.012, 0.012, 2.1, M.blackMetal, hx, 3.42, -10.72, 6, k);
      const dome = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.17, 16, 1, true), M.shade);
      dome.position.set(hx, 2.37, -10.72);
      k.add(dome);
      cyl(0.045, 0.045, 0.03, M.fixture, hx, 2.29, -10.72, 10, k);
      glowSprite(hx, 2.23, -10.72, 1.25, 'warm', k, 0.7);
    }
    // FOOD PREP sign, sticky note, blob
    plane(2.4, 0.48, prepSignMat, 8.05, 3.88, -11.7, 0, 0, k);
    glowSprite(8.05, 3.88, -11.5, 1.8, 'warm', k, 0.35);
    plane(0.26, 0.2, stickyMat, 7.2, 0.84, -10.33, 0, 0, k);
    blobShadow(7.0, 1.7, 7.55, -10.2, k, 0.8);
  }

  /* ============================================================
     RED-LIT RIBBED ALCOVE (north wall, between dining and kitchen)
     ============================================================ */

  boxCol(1.15, 3.75, -12, -11.02);
  {
    const g = new THREE.Group();
    root.add(g);
    box(2.9, 3.5, 0.1, M.redRibDark, 2.45, 1.75, -11.86, 0, g);
    for (let i = 0; i < 15; i++) {
      box(0.075, 3.15, 0.11, i % 5 === 2 ? M.stripRed : M.redRib, 1.42 + i * 0.155, 1.66, -11.78, 0, g);
    }
    box(2.75, 0.14, 0.28, M.blackMetal, 2.45, 3.34, -11.74, 0, g);
    box(2.75, 0.06, 0.05, M.stripRed, 2.45, 3.24, -11.62, 0, g);
    box(2.6, 0.1, 0.62, M.charcoalDark, 2.45, 0.05, -11.5, 0, g);
    box(2.4, 0.07, 0.42, M.charcoalDark, 2.45, 0.035, -11.09, 0, g);
    // timber slat canopy over the alcove
    for (let i = 0; i < 5; i++) box(2.95, 0.075, 0.085, M.woodWarm, 2.45, 4.1, -11.72 + i * 0.23, 0, g);
    for (let i = 0; i < 3; i++) glowSprite(1.9 + i * 0.55, 1.75, -11.6, 2.1, 'red', g, 0.5);
  }

  /* ============================================================
     GLASS ENTRANCE (south wall), host stand, plant, grid divider
     ============================================================ */

  {
    const g = new THREE.Group();
    root.add(g);
    // bright daylight glass (covers doors + sidelights + transom)
    plane(4.5, 3.5, M.entryGlassPane, -2.0, 1.78, 11.87, Math.PI, 0, g);
    // black aluminium storefront framing
    for (const fx of [-4.3, -3.65, -2.0, -0.35, 0.3]) {
      box(fx === -2.0 || fx === -4.3 || fx === 0.3 ? 0.14 : 0.09, 3.6, 0.14, M.blackMetal, fx, 1.8, 11.8, 0, g);
    }
    box(4.76, 0.16, 0.16, M.blackMetal, -2.0, 3.56, 11.8, 0, g);
    box(4.6, 0.15, 0.15, M.blackMetal, -2.0, 0.075, 11.8, 0, g);
    box(3.4, 0.1, 0.12, M.blackMetal, -2.0, 2.5, 11.8, 0, g);
    box(3.4, 0.07, 0.1, M.blackMetal, -2.0, 2.38, 11.8, 0, g);
    // door pull handles
    for (const hx of [-2.12, -1.88]) {
      cyl(0.022, 0.022, 0.62, M.steel, hx, 1.25, 11.68, 10, g);
      for (const hy of [1.0, 1.5]) box(0.03, 0.03, 0.1, M.steel, hx, hy, 11.73, 0, g);
    }
    // green 1001 NUITS decal on the glass
    plane(2.55, 1.28, M.entryLogo, -2.0, 2.0, 11.72, Math.PI, 0, g);
    plane(0.7, 0.36, M.entryLogo, -3.98, 2.1, 11.72, Math.PI, 0, g);
    glowSprite(-2.0, 2.1, 11.4, 4.5, 'cool', g, 0.32);
    blobShadow(5.2, 2.0, -2.0, 10.75, g, 0.5);
  }

  // host stand with POS tablet and menu
  {
    const g = new THREE.Group();
    root.add(g);
    box(0.55, 1.05, 0.42, M.charcoalDark, 0.9, 0.525, 10.65, 0, g);
    box(0.66, 0.05, 0.52, M.woodBlack, 0.9, 1.075, 10.65, 0, g);
    box(0.5, 0.035, 0.015, M.ledWarm, 0.9, 0.84, 10.432, 0, g);
    box(0.02, 0.16, 0.02, M.blackMetal, 0.9, 1.17, 10.64, 0, g);
    box(0.3, 0.21, 0.025, M.blackMetal, 0.9, 1.32, 10.63, 0.12, g);
    box(0.26, 0.17, 0.01, new THREE.MeshBasicMaterial({ color: 0x9fd7e8, toneMapped: true }), 0.9, 1.32, 10.614, 0.12, g);
    box(0.2, 0.26, 0.03, M.woodDark, 0.62, 1.23, 10.66, -0.25, g);
    box(0.17, 0.22, 0.01, M.paper, 0.615, 1.235, 10.643, -0.25, g);
    blobShadow(1.1, 0.9, 0.9, 10.65, g, 0.8);
    boxCol(0.58, 1.22, 10.4, 10.9);
  }

  // big leafy plant by the entrance (no pink flowers)
  {
    const g = new THREE.Group();
    root.add(g);
    const px = -4.95, pz = 10.5;
    cyl(0.34, 0.27, 0.56, M.charcoalDark, px, 0.28, pz, 18, g);
    cyl(0.3, 0.3, 0.03, M.leatherDark, px, 0.565, pz, 16, g);
    const leafA = new THREE.MeshStandardMaterial({ color: 0x2c6a3a, roughness: 0.7 });
    const leafB = new THREE.MeshStandardMaterial({ color: 0x3e8449, roughness: 0.7 });
    const leafGeo = new THREE.SphereGeometry(1, 8, 6);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + rr(-0.25, 0.25);
      const tilt = rr(0.35, 1.05), L = rr(0.75, 1.35);
      const dir = new THREE.Vector3(Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt));
      const leaf = new THREE.Mesh(leafGeo, i % 2 ? leafA : leafB);
      leaf.scale.set(0.135, 0.024, L * 0.5);
      leaf.position.set(px + dir.x * L * 0.62, 0.56 + dir.y * L * 0.62, pz + dir.z * L * 0.62);
      leaf.rotation.set(-tilt, a, 0, 'YXZ');
      g.add(leaf);
    }
    blobShadow(1.5, 1.5, px, pz, g, 0.8);
    circCol(px, pz, 0.45);
  }

  // free-standing black steel-and-glass grid partition near the entrance
  {
    const g = new THREE.Group();
    root.add(g);
    const zP = 9.92, x0 = 2.15, x1 = 5.45, top = 4.2, cols = 4, rows = 4, w = x1 - x0;
    plane(w - 0.08, top - 0.2, M.glass, (x0 + x1) / 2, top / 2 + 0.04, zP, 0, 0, g);
    box(w + 0.12, 0.12, 0.12, M.blackMetal, (x0 + x1) / 2, top, zP, 0, g);
    box(w + 0.12, 0.16, 0.14, M.blackMetal, (x0 + x1) / 2, 0.08, zP, 0, g);
    for (let i = 0; i <= cols; i++) box(0.085, top, 0.11, M.blackMetal, x0 + i * (w / cols), top / 2, zP, 0, g);
    for (let r = 1; r < rows; r++) box(w, 0.06, 0.09, M.blackMetal, (x0 + x1) / 2, r * (top / rows), zP, 0, g);
    for (let i = 0; i < cols; i++) box(w / cols - 0.1, 0.56, 0.045, M.charcoalDark, x0 + (i + 0.5) * (w / cols), 0.36, zP, 0, g);
    // warm backlight behind the glass
    for (let i = 0; i < 3; i++) glowSprite(x0 + 0.5 + i * 1.15, 2.9, zP - 0.1, 1.8, 'warm', g, 0.35);
    blobShadow(w + 0.5, 0.8, (x0 + x1) / 2, zP, g, 0.6);
    boxCol(2.1, 5.5, 9.84, 10.0);
  }

  /* ============================================================
     WALL DECOR — posters and panels on the remaining dark walls
     ============================================================ */

  // north wall, west of the red alcove
  box(9.4, 3.9, 0.06, M.charcoal, -5.75, 2.0, -11.74);
  box(9.4, 0.1, 0.08, M.woodDark, -5.75, 1.02, -11.7);
  for (const [px, pm] of [[-8.4, posterMats[1]], [-6.7, posterMats[0]], [-4.0, posterMats[2]]]) {
    box(0.95, 1.16, 0.05, M.blackMetal, px, 2.55, -11.7);
    plane(0.86, 1.06, pm, px, 2.55, -11.67, 0);
  }
  glowSprite(-6.5, 3.25, -11.4, 1.4, 'warm', root, 0.4);

  // west wall north of the booths (brick + timber ledge)
  box(0.1, 4.3, 5.6, M.brick, -10.8, 2.15, -9.15);
  box(0.2, 0.86, 5.6, M.charcoalDark, -10.75, 0.43, -9.15);
  box(0.36, 0.085, 5.6, M.woodDark, -10.66, 0.9, -9.15);
  box(0.035, 0.03, 5.3, M.ledWarm, -10.62, 0.847, -9.15);
  // waiter sideboard against the west wall, north corner
  box(0.56, 0.95, 1.5, M.charcoalDark, -10.42, 0.475, -9.4);
  box(0.64, 0.055, 1.6, M.woodWarm, -10.42, 0.975, -9.4);
  for (let i = 0; i < 8; i++) cyl(0.1, 0.09, 0.024, i % 2 ? M.plate : M.plateBlue, -10.42, 1.015 + i * 0.025, -9.95, 16);
  for (let i = 0; i < 3; i++) cyl(0.035, 0.03, 0.11, glassTint, -10.42, 1.06, -8.95 + i * 0.18, 10);
  box(0.4, 0.5, 0.06, M.blackMetal, -10.425, 1.55, -9.4);
  plane(0.34, 0.44, posterMats[3], -10.39, 1.55, -9.4, Math.PI / 2);
  blobShadow(1.0, 1.9, -10.35, -9.4, root, 0.7);

  // west wall south of the booths (brick, LED ledge, framed food photos)
  box(0.1, 4.3, 6.3, M.brick, -10.8, 2.15, 8.65);
  box(0.2, 0.86, 6.3, M.charcoalDark, -10.75, 0.43, 8.65);
  box(0.36, 0.085, 6.3, M.woodDark, -10.66, 0.9, 8.65);
  box(0.035, 0.03, 6.0, M.ledWarm, -10.62, 0.847, 8.65);
  for (const [pz, pm] of [[7.2, posterMats[0]], [9.1, posterMats[3]]]) {
    box(0.05, 1.16, 0.95, M.blackMetal, -10.72, 2.55, pz);
    plane(0.86, 1.06, pm, -10.69, 2.55, pz, Math.PI / 2);
  }
  glowSprite(-10.3, 3.4, 8.2, 2.0, 'warm', root, 0.3);

  // south wall flanks
  box(5.9, 3.9, 0.06, M.wallBlue, -7.5, 2.0, 11.74);
  for (const [px, pm] of [[-9.7, posterMats[2]], [-7.9, posterMats[0]], [-6.1, posterMats[1]]]) {
    box(0.95, 1.16, 0.05, M.blackMetal, px, 2.55, 11.7);
    plane(0.86, 1.06, pm, px, 2.55, 11.67, Math.PI);
  }
  box(4.6, 3.9, 0.06, M.charcoal, 8.3, 2.0, 11.74);
  for (const [px, pm] of [[6.9, posterMats[1]], [8.9, posterMats[2]]]) {
    box(0.95, 1.16, 0.05, M.blackMetal, px, 2.55, 11.7);
    plane(0.86, 1.06, pm, px, 2.55, 11.67, Math.PI);
  }
  box(0.06, 3.4, 6.2, M.wallBlue, 10.74, 2.0, -8.3);
  for (const pz of [-10.2, -8.4, -6.6]) {
    box(0.05, 1.16, 0.95, M.blackMetal, 10.7, 2.55, pz);
    plane(0.86, 1.06, posterMats[1], 10.67, 2.55, pz, -Math.PI / 2);
  }

  /* ============================================================
     LIGHTS
     ============================================================ */

  const lights = new THREE.Group();
  scene.add(lights);
  lights.add(new THREE.HemisphereLight(0xffe2c6, 0x1c1411, 1.05));
  lights.add(new THREE.AmbientLight(0xffd6b4, 0.28));
  const pointLight = (color, intensity, dist, x, y, z) => {
    const l = new THREE.PointLight(color, intensity, dist, 1.8);
    l.position.set(x, y, z);
    lights.add(l);
    return l;
  };
  pointLight(0xe4f1ff, 30, 10, -2.0, 3.2, 10.0);   // daylight from the entrance
  pointLight(0xffcf9c, 46, 15, -0.4, 3.9, 1.2);    // centre dining
  pointLight(0xffc890, 38, 13, -0.6, 3.9, -7.0);   // north dining
  pointLight(0xffb978, 30, 10, -6.9, 3.6, -0.6);   // booths north
  pointLight(0xffbe86, 26, 10, -6.6, 3.6, 7.0);    // booths south
  pointLight(0xffc27a, 34, 9.5, 8.7, 3.5, 3.6);    // bar
  pointLight(0xffc27a, 24, 8, 8.4, 3.4, 9.0);      // east banquette
  pointLight(0xffd2a0, 34, 9, 7.6, 3.3, -10.2);    // kitchen pass
  pointLight(0xff3a24, 22, 6.5, 2.45, 2.5, -10.5); // red alcove glow

  // soft warm wall-wash glows on the brick and behind the boothes
  for (const z of [-4.4, -2.2, 0.0, 2.2, 4.4]) glowSprite(-10.3, 3.6, z, 2.2, 'warm', root, 0.28);

  /* ---------- dust motes ---------- */
  const dustCount = 260;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = rr(-10.2, 10.2);
    dustPos[i * 3 + 1] = rr(0.4, 4.2);
    dustPos[i * 3 + 2] = rr(-11.2, 11.2);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xffd9b0, size: 0.035, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  /* ---------- merge the static meshes ---------- */
  batchStatic(root);

  return {
    colliders: COLLIDERS,
    prepPoint: new THREE.Vector3(7.4, 1.0, -9.85),
    chefPoint: new THREE.Vector3(8.0, 0, -11.15),
    bossStart: new THREE.Vector3(4.4, 0, -8.0),
    dust,
  };
}


