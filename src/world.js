import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export const HALL = { minX: -11, maxX: 11, minZ: -12, maxZ: 12, height: 4.55 };
export const COLLIDERS = [];
const TAU = Math.PI * 2;
let maxAniso = 8;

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
    c.fillStyle = '#8b7d6d';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const r = rr(2, 65);
      const shade = rr(0, 1);
      c.fillStyle = shade > 0.55
        ? `rgba(225,205,176,${rr(0.012, 0.055)})`
        : `rgba(36,27,20,${rr(0.015, 0.07)})`;
      c.beginPath();
      c.ellipse(rr(0, w), rr(0, h), r, r * rr(0.35, 1), rr(0, TAU), 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `rgba(45,32,24,${rr(0.05, 0.16)})`;
      c.lineWidth = rr(0.6, 1.6);
      c.beginPath();
      let px = rr(0, w);
      let py = rr(0, h);
      c.moveTo(px, py);
      for (let k = 0; k < 5; k++) {
        px += rr(-50, 50);
        py += rr(20, 75);
        c.lineTo(px, py);
      }
      c.stroke();
    }
    // warm light pools baked softly into the floor
    for (const [x, y, r] of [[200, 300, 330], [720, 690, 360], [820, 180, 260]]) {
      const g = c.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, 'rgba(255,224,170,.16)');
      g.addColorStop(1, 'rgba(255,224,170,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // seamless orange-red expansion grid (two diagonal families)
    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        c.save();
        c.translate(ox, oy);
        c.lineCap = 'butt';
        for (const dir of [1, -1]) {
          c.strokeStyle = 'rgba(255,104,52,.2)';
          c.lineWidth = 20;
          c.beginPath();
          c.moveTo(-10, 512 - dir * 10);
          c.lineTo(1034, 512 + dir * 1022);
          c.stroke();
          c.strokeStyle = 'rgba(206,76,42,.82)';
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(-10, 512 - dir * 10);
          c.lineTo(1034, 512 + dir * 1022);
          c.stroke();
          c.strokeStyle = 'rgba(255,170,110,.26)';
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(-10, 510 - dir * 10);
          c.lineTo(1034, 510 + dir * 1022);
          c.stroke();
        }
        c.restore();
      }
    }
  }, 5.24, 5.72);
}

function marbleTexture() {
  return texture(512, 512, (c, w, h) => {
    c.fillStyle = '#eeeae0';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      c.fillStyle = `rgba(${tr() > 0.5 ? '255,255,255' : '150,150,150'},${rr(0.015, 0.07)})`;
      c.beginPath();
      c.ellipse(rr(0, w), rr(0, h), rr(20, 110), rr(8, 50), rr(0, TAU), 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 13; i++) {
      c.strokeStyle = `rgba(105,105,110,${rr(0.08, 0.23)})`;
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
      c.strokeStyle = 'rgba(150,128,100,.13)';
      c.lineWidth = rr(4, 13);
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
  });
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
  });
}

function brickTexture() {
  const tex = texture(512, 512, (c, w, h) => {
    c.fillStyle = '#171210';
    c.fillRect(0, 0, w, h);
    const rows = 12, bh = h / rows, bw = w / 5;
    for (let r = 0; r < rows; r++) {
      for (let col = -1; col < 6; col++) {
        const x = col * bw + (r % 2 ? bw / 2 : 0) + 3;
        const y = r * bh + 3;
        const v = rr(-14, 14);
        c.fillStyle = `rgb(${48 + v},${40 + v},${35 + v})`;
        c.fillRect(x, y, bw - 6, bh - 6);
        c.fillStyle = 'rgba(255,230,200,.035)';
        c.fillRect(x, y, bw - 6, 2);
      }
    }
  }, 3.4, 2.2);
  return tex;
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

function signTexture() {
  const tex = texture(1024, 320, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.save();
    roundRect(c, 6, 6, w - 12, h - 12, 58);
    c.clip();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff7e8');
    g.addColorStop(0.55, '#ffe9c7');
    g.addColorStop(1, '#f5cf9e');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(180,120,60,.28)';
    c.lineWidth = 2;
    for (let y = 12; y < h; y += 8) {
      for (let x = 14 + (y % 16 ? 7 : 0); x < w; x += 14) {
        c.beginPath();
        c.arc(x, y, 0.9, 0, TAU);
        c.fill();
      }
    }
    c.restore();
    c.strokeStyle = '#c8552b';
    c.lineWidth = 8;
    roundRect(c, 12, 12, w - 24, h - 24, 52);
    c.stroke();
    c.strokeStyle = 'rgba(120,48,24,.55)';
    c.lineWidth = 3;
    roundRect(c, 25, 25, w - 50, h - 50, 42);
    c.stroke();

    // round 1001 seal
    const cx = 172, cy = 160, R = 92;
    c.fillStyle = 'rgba(255,245,224,.8)';
    c.strokeStyle = '#b64b27';
    c.lineWidth = 5;
    c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill(); c.stroke();
    c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, R - 11, 0, TAU); c.stroke();
    c.fillStyle = '#b64b27';
    for (let i = 0; i < 11; i++) {
      c.beginPath();
      c.arc(cx - 40 + i * 8, cy - 38 - Math.sin((i / 10) * Math.PI) * 12, 3.4, 0, TAU);
      c.fill();
    }
    c.beginPath(); c.arc(cx, cy - 52, 4, 0, TAU); c.fill();
    c.font = 'bold 56px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('1001', cx, cy + 14);
    c.font = 'bold 13px Arial, sans-serif';
    spacedText(c, 'NUITS', cx, cy + 58, 4);

    c.fillStyle = '#1c1511';
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = 'bold 112px Georgia, serif';
    c.fillText('1001 NUITS', 298, 158);
    c.fillStyle = '#3c2a1e';
    c.font = 'bold 31px Arial, sans-serif';
    spacedText(c, 'CUISINE ASIATIQUES', 638, 226, 5.6);
    c.strokeStyle = 'rgba(120,60,30,.45)';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(342, 192); c.lineTo(930, 192); c.stroke();
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function tvTexture() {
  const tex = texture(640, 360, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#113349');
    g.addColorStop(0.55, '#1d6078');
    g.addColorStop(1, '#4c2418');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const rg = c.createRadialGradient(w * 0.42, h * 0.5, 10, w * 0.42, h * 0.5, 250);
    rg.addColorStop(0, 'rgba(255,205,120,.4)');
    rg.addColorStop(1, 'rgba(255,140,70,0)');
    c.fillStyle = rg;
    c.fillRect(0, 0, w, h);
    // stylised plated dishes
    for (const [x, y, r] of [[160, 215, 72], [360, 235, 82], [525, 190, 58]]) {
      c.fillStyle = '#f6eddc';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.fillStyle = 'rgba(50,35,25,.25)';
      c.beginPath(); c.arc(x + 6, y + 8, r, 0, TAU); c.fill();
      c.fillStyle = '#f6eddc';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.fillStyle = ['#c94625', '#e4a032', '#6f9b38'][Math.round(x) % 3];
      c.beginPath(); c.arc(x, y, r * 0.55, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,235,180,.65)';
      c.beginPath(); c.arc(x - r * 0.15, y - r * 0.12, r * 0.2, 0, TAU); c.fill();
    }
    c.fillStyle = '#ffe7b4';
    c.font = 'bold 42px Georgia, serif';
    c.textAlign = 'center';
    c.fillText('1001 NUITS', w / 2, 74);
    c.font = 'bold 17px Arial, sans-serif';
    c.fillStyle = 'rgba(255,238,205,.8)';
    spacedText(c, 'BON APPETIT', w / 2, 104, 5);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function toiletSignTexture() {
  return texture(256, 256, (c, w, h) => {
    c.fillStyle = '#0e0d0c';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d9c9ad';
    c.lineWidth = 5;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#f4ead6';
    // dress figure
    c.beginPath(); c.arc(78, 68, 13, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(78, 84); c.lineTo(50, 154); c.lineTo(106, 154); c.closePath(); c.fill();
    c.fillRect(66, 154, 8, 34); c.fillRect(84, 154, 8, 34);
    // trouser figure
    c.beginPath(); c.arc(180, 68, 13, 0, TAU); c.fill();
    c.fillRect(164, 84, 32, 54);
    c.fillRect(164, 138, 12, 50); c.fillRect(184, 138, 12, 50);
    c.fillStyle = 'rgba(244,234,214,.8)';
    c.font = 'bold 20px Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText('TOILETTES', w / 2, 226);
  });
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
    c.beginPath(); c.ellipse(w / 2, h / 2 + 8, 110, 82, 0, 0, TAU); c.fill();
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
   RESTAURANT
   ============================================================ */

export function buildRestaurant(scene) {
  COLLIDERS.length = 0;
  const R = makeRng(77123);
  const rnd = (a, b) => a + (b - a) * R();

  /* ---------- materials ---------- */
  const M = {
    floor: new THREE.MeshStandardMaterial({ map: concreteTexture(), roughness: 0.82, metalness: 0.06 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.95 }),
    charcoal: new THREE.MeshStandardMaterial({ color: 0x1c1c21, roughness: 0.86 }),
    charcoalLight: new THREE.MeshStandardMaterial({ color: 0x2a2726, roughness: 0.85 }),
    wallStone: new THREE.MeshStandardMaterial({ color: 0x524a42, roughness: 0.92 }),
    tile: new THREE.MeshStandardMaterial({ color: 0x62686e, roughness: 0.5, metalness: 0.36 }),
    brick: new THREE.MeshStandardMaterial({ map: brickTexture(), roughness: 0.92 }),
    woodBeam: new THREE.MeshStandardMaterial({ map: woodTexture('#6c4026', '#3b1f12', '#9b643c'), roughness: 0.66 }),
    woodLight: new THREE.MeshStandardMaterial({ map: woodTexture('#b78654', '#7d5732', '#dab481'), roughness: 0.62 }),
    woodPanel: new THREE.MeshStandardMaterial({ map: woodTexture('#754a2e', '#442615', '#a06c45'), roughness: 0.7 }),
    woodDark: new THREE.MeshStandardMaterial({ map: woodTexture('#362217', '#1c100a', '#563521'), roughness: 0.76 }),
    woodBar: new THREE.MeshStandardMaterial({ map: woodTexture('#161416', '#0a090a', '#2b2628'), roughness: 0.5, metalness: 0.2 }),
    redMetal: new THREE.MeshStandardMaterial({ color: 0xa9151d, roughness: 0.33, metalness: 0.28 }),
    redMetalDark: new THREE.MeshStandardMaterial({ color: 0x7d0e14, roughness: 0.45, metalness: 0.2 }),
    blackMetal: new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.42, metalness: 0.62 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x8d9691, roughness: 0.45, metalness: 0.45 }),
    blueGray: new THREE.MeshStandardMaterial({ color: 0x7b8a94, roughness: 0.5, metalness: 0.38 }),
    grayPanel: new THREE.MeshStandardMaterial({ color: 0x62676a, roughness: 0.64, metalness: 0.14 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc99b45, roughness: 0.28, metalness: 0.86 }),
    goldDark: new THREE.MeshStandardMaterial({ color: 0x8f6a2a, roughness: 0.36, metalness: 0.8 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xbfc5c8, roughness: 0.2, metalness: 0.9 }),
    stainless: new THREE.MeshStandardMaterial({ color: 0x9ea5a9, roughness: 0.3, metalness: 0.82 }),
    marble: new THREE.MeshStandardMaterial({ map: marbleTexture(), roughness: 0.3, metalness: 0.02 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe2e2, transparent: true, opacity: 0.15, roughness: 0.06, metalness: 0.05, side: THREE.DoubleSide, depthWrite: false }),
    glassCase: new THREE.MeshPhysicalMaterial({ color: 0xd8ecec, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.08, side: THREE.DoubleSide, depthWrite: false }),
    storefront: new THREE.MeshStandardMaterial({ color: 0x0b2230, emissive: 0x07131d, emissiveIntensity: 0.8, roughness: 0.08, metalness: 0.75 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.35 }),
    plateRim: new THREE.MeshStandardMaterial({ color: 0x9a6a45, roughness: 0.5 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0x55524f, roughness: 0.45 }),
    ceramicLight: new THREE.MeshStandardMaterial({ color: 0xb8b0a4, roughness: 0.5 }),
    napkin: new THREE.MeshStandardMaterial({ color: 0xf4eee1, roughness: 0.9 }),
    water: new THREE.MeshStandardMaterial({ color: 0xb7d3dc, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.42, depthWrite: false }),
    chairGray: new THREE.MeshStandardMaterial({ color: 0x666a6e, roughness: 0.9 }),
    chairYellow: new THREE.MeshStandardMaterial({ color: 0xd6ae12, roughness: 0.82 }),
    chairRed: new THREE.MeshStandardMaterial({ color: 0x9f1d22, roughness: 0.56 }),
    chairBlack: new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.56 }),
    boothRed: new THREE.MeshStandardMaterial({ color: 0x8f171d, roughness: 0.55 }),
    mirror: new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.08, metalness: 0.95 }),
    tv: new THREE.MeshBasicMaterial({ map: tvTexture(), toneMapped: false }),
    sign: new THREE.MeshBasicMaterial({ map: signTexture(), transparent: true, toneMapped: false }),
    toiletSign: new THREE.MeshBasicMaterial({ map: toiletSignTexture(), toneMapped: false }),
    flowerLeaf: new THREE.MeshStandardMaterial({ color: 0x26351e, roughness: 0.95 }),
    fixture: new THREE.MeshBasicMaterial({ color: 0xffe3b4, toneMapped: false }),
    redPaint: new THREE.MeshStandardMaterial({ color: 0x96261f, roughness: 0.78 }),
    fry: new THREE.MeshStandardMaterial({ color: 0xe5b13e, roughness: 0.8 }),
    shakerWhite: new THREE.MeshStandardMaterial({ color: 0xf6f2e9, roughness: 0.4 }),
    shakerTop: new THREE.MeshStandardMaterial({ color: 0xaeb6bb, roughness: 0.3, metalness: 0.75 }),
  };

  const shadowTex = blobTexture();
  const glowTex = glowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.72, depthWrite: false });
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffd9a2, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false });
  const flashGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffe8be, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });

  /* ---------- small builders ---------- */
  const addCol = (x0, x1, z0, z1) => COLLIDERS.push({ type: 'box', x0, x1, z0, z1 });
  const addCircleCol = (x, z, r) => COLLIDERS.push({ type: 'circle', x, z, r });

  function box(parent, w, h, d, material, x, y, z, o = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx;
    if (o.ry) m.rotation.y = o.ry;
    if (o.rz) m.rotation.z = o.rz;
    parent.add(m);
    return m;
  }

  function cyl(parent, rt, rb, h, material, x, y, z, seg = 20) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function plane(parent, w, h, material, x, y, z, rx = 0, ry = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    parent.add(m);
    return m;
  }

  function blobShadow(parent, x, z, sx, sz, opacity = 0.66) {
    const mat = opacity === 0.66 ? shadowMat : shadowMat.clone();
    if (opacity !== 0.66) mat.opacity = opacity;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.014, z);
    m.scale.set(sx, sz, 1);
    parent.add(m);
    return m;
  }

  const glowSprites = [];
  function glowSprite(parent, x, y, z, size, material = glowMat) {
    const s = new THREE.Sprite(material);
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    parent.add(s);
    glowSprites.push(s);
    return s;
  }

  /* ============================================================
     FLOOR, WALLS, CEILING
     ============================================================ */

  // floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 24, 1, 1), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0);
  scene.add(floor);

  // red entrance triangle in front of the host stand (photo 3)
  const triShape = new THREE.Shape();
  triShape.moveTo(-1.15, 0);
  triShape.lineTo(1.15, 0);
  triShape.lineTo(0, -1.25);
  triShape.closePath();
  const tri = new THREE.Mesh(new THREE.ShapeGeometry(triShape), M.redPaint);
  tri.rotation.x = -Math.PI / 2;
  tri.position.set(0, 0.012, 9.18);
  scene.add(tri);

  // outer wall backing
  box(scene, 0.2, 4.7, 24.2, M.charcoal, -11.08, 2.3, 0);
  box(scene, 0.2, 4.7, 24.2, M.charcoal, 11.08, 2.3, 0);
  box(scene, 22.4, 4.7, 0.2, M.charcoal, 0, 2.3, 12.08);
  box(scene, 22.4, 4.7, 0.2, M.woodDark, 0, 2.3, -12.08);
  addCol(-12, -10.8, -12.2, 12.2);
  addCol(10.8, 12, -12.2, 12.2);
  addCol(-12, 12, -12.2, -11.76);
  addCol(-12, 12, 11.76, 12.2);

  // dark ceiling slab
  box(scene, 22.1, 0.1, 24.1, M.ceiling, 0, 4.57, 0);

  // downlight data: [x, z, y]
  const fixtureSpots = [];
  const addSpot = (x, z, y = 4.28, scale = 1) => fixtureSpots.push({ x, z, y, scale });

  // raw timber beams across the main hall / corridor
  for (const z of [-5.8, -3.5, -1.2, 1.1, 3.4, 5.7, 7.75]) {
    box(scene, 13.4, 0.34, 0.28, M.woodBeam, 4.35, 4.3, z);
  }
  for (const x of [-2.1, 2.55, 5.55, 8.8, 10.86]) {
    box(scene, 0.28, 0.32, 13.7, M.woodBeam, x, 4.32, 1.0);
  }
  for (const z of [-3.3, -0.9, 1.5, 3.9, 6.3]) {
    addSpot(-0.6, z, 4.05, 0.75);
    addSpot(1.0, z, 4.05, 0.75);
    addSpot(4.2, z, 4.08, 0.8);
    addSpot(7.2, z, 4.08, 0.8);
    addSpot(9.9, z, 4.08, 0.8);
  }

  // wooden slat ceiling above the sushi bar (photo 8)
  for (let i = 0; i < 15; i++) {
    const x = -10.95 + i * 0.255;
    box(scene, 0.1, 0.15, 10.3, M.woodLight, x, 4.2, 6.62);
  }
  for (let z = 2.2; z < 11.5; z += 1.55) {
    addSpot(-10.1, z, 4.07, 0.85);
    addSpot(-8.2, z, 4.07, 0.85);
  }

  // wooden slat ceiling above the red/pink dining room (photo 1)
  for (let i = 0; i < 35; i++) {
    const x = -10.9 + i * 0.255;
    if (x > -2.1) break;
    box(scene, 0.1, 0.15, 5.35, M.woodLight, x, 4.22, -9.02);
  }
  for (let z = -11.0; z < -6.5; z += 1.35) {
    addSpot(-9.9, z, 4.08, 0.8);
    addSpot(-7.5, z, 4.08, 0.8);
    addSpot(-5.1, z, 4.08, 0.8);
    addSpot(-2.8, z, 4.08, 0.8);
  }

  // light fixtures (emissive discs + glow sprites)
  for (const s of fixtureSpots) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * s.scale, 0.085 * s.scale, 0.035, 14), M.blackMetal);
    ring.position.set(s.x, s.y + 0.06, s.z);
    scene.add(ring);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.062 * s.scale, 14), M.fixture);
    disk.rotation.x = Math.PI / 2;
    disk.position.set(s.x, s.y + 0.035, s.z);
    scene.add(disk);
    glowSprite(scene, s.x, s.y - 0.06, s.z, 1.05 * s.scale);
  }

  // real lights (kept to a small number)
  scene.add(new THREE.HemisphereLight(0xffe0c2, 0x22140f, 1.12));
  scene.add(new THREE.AmbientLight(0xffcf9e, 0.34));
  const realLights = [
    [0, 3.9, 9.2, 0xffc47a, 26, 9],
    [5.7, 4.0, 0.5, 0xffc78a, 58, 15],
    [6.2, 4.0, -8.2, 0xffc07a, 52, 13],
    [0.1, 4.0, 0.6, 0xffd09a, 34, 12],
    [-9.0, 3.8, 6.8, 0xffb668, 30, 9],
    [-7.2, 4.0, -8.6, 0xffc1a4, 46, 11],
    [-9.2, 3.4, -2.8, 0xdfe8ff, 22, 7],
    [-6.6, 2.7, -10.6, 0xffb7d0, 22, 7],
  ];
  for (const [x, y, z, color, intensity, distance] of realLights) {
    const l = new THREE.PointLight(color, intensity, distance, 2);
    l.position.set(x, y, z);
    scene.add(l);
  }

  /* ---------- coffered wood ceiling over the main dining room (photos 2 & 5) ---------- */
  {
    const x0 = 3.25, x1 = 10.86, z0 = -11.72, z1 = -4.56;
    const nx = 4, nz = 4;
    const cw = (x1 - x0) / nx, cd = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const cx = x0 + cw * (i + 0.5);
        const cz = z0 + cd * (j + 0.5);
        box(scene, cw - 0.18, 0.04, cd - 0.18, M.woodDark, cx, 4.505, cz);
        box(scene, cw - 0.76, 0.055, cd - 0.76, M.woodPanel, cx, 4.46, cz);
        box(scene, cw - 0.25, 0.05, cd - 1.05, M.woodLight, cx, 4.485, cz);
        box(scene, cw - 1.05, 0.05, cd - 0.25, M.woodLight, cx, 4.487, cz);
        for (const zz of [cz - cd / 2 + 0.11, cz + cd / 2 - 0.11]) {
          box(scene, cw - 0.14, 0.14, 0.1, M.woodBeam, cx, 4.39, zz);
        }
        for (const xx of [cx - cw / 2 + 0.11, cx + cw / 2 - 0.11]) {
          box(scene, 0.1, 0.14, cd - 0.14, M.woodBeam, xx, 4.39, cz);
        }
        addSpot(cx, cz, 4.34, 0.82);
      }
    }
    for (let i = 0; i <= nx; i++) {
      box(scene, 0.28, 0.34, z1 - z0 + 0.28, M.woodBeam, x0 + i * cw, 4.33, (z0 + z1) / 2);
    }
    for (let j = 0; j <= nz; j++) {
      box(scene, x1 - x0 + 0.28, 0.34, 0.28, M.woodBeam, (x0 + x1) / 2, 4.33, z0 + j * cd);
    }
  }

  /* ---------- red corrugated wall + mirrors (photo 1) ---------- */
  function corrugatedWallX(x, z0, z1, height) {
    const len = z1 - z0, mid = (z0 + z1) / 2;
    box(scene, 0.08, height, len, M.redMetalDark, x, height / 2, mid);
    const step = 0.104, n = Math.floor((len - 0.08) / step);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, height - 0.16, 0.062), M.redMetal, n);
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      d.position.set(x + 0.06, height / 2 + 0.015, z0 + 0.06 + i * step);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
    box(scene, 0.1, 0.15, len, M.blackMetal, x + 0.03, 0.075, mid);
  }

  corrugatedWallX(-10.94, -11.76, -6.2, 4.26);

  function framedMirror(z, y = 2.72, w = 0.86, h = 1.12) {
    const x = -10.86;
    box(scene, 0.07, h, w, M.goldDark, x, y, z);
    box(scene, 0.09, h - 0.2, w - 0.2, M.gold, x + 0.01, y, z);
    box(scene, 0.1, h - 0.36, w - 0.36, M.mirror, x + 0.02, y, z);
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M.gold);
        bead.position.set(x + 0.06, y + sy * (h / 2 - 0.13), z + sz * (w / 2 - 0.13));
        scene.add(bead);
      }
    }
    const bar = box(scene, 0.12, 0.045, w - 0.26, M.mirror, x + 0.03, y, z);
    bar.rotation.x = 0.015;
  }
  framedMirror(-8.15, 2.72, 0.9, 1.16);
  framedMirror(-10.35, 2.72, 0.9, 1.16);

  /* ---------- pink flower wall (photos 1, 4, 5, 6) ---------- */
  function flowerWall(cx, z, width, height, rows = 11, cols = 96) {
    box(scene, width + 0.1, height, 0.08, new THREE.MeshStandardMaterial({ color: 0x28151a, roughness: 1 }), cx, height / 2, z - 0.04);
    const count = rows * cols;
    const leafGeo = new THREE.SphereGeometry(0.14, 6, 4);
    const leaves = new THREE.InstancedMesh(leafGeo, M.flowerLeaf, Math.floor(count * 0.28));
    const dummy = new THREE.Object3D();
    for (let i = 0; i < leaves.count; i++) {
      dummy.position.set(cx - width / 2 + R() * width, 0.1 + R() * (height - 0.2), z + 0.03 + R() * 0.08);
      dummy.scale.setScalar(0.75 + R() * 0.85);
      dummy.rotation.set(R() * TAU, R() * TAU, R() * TAU);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
    scene.add(leaves);

    const palette = ['#f2b3c7', '#f8cbd8', '#e98ca9', '#f7dfd2', '#d66c90', '#ffd8df', '#c85a80', '#f0a2b8', '#fff0e4'];
    const geo = new THREE.SphereGeometry(0.098, 7, 5);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
    const flowers = new THREE.InstancedMesh(geo, mat, count);
    const col = new THREE.Color();
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const jx = (R() - 0.5) * (width / cols) * 0.9;
        const jy = (R() - 0.5) * (height / rows) * 0.8;
        dummy.position.set(cx - width / 2 + 0.09 + (c + 0.5) * ((width - 0.18) / cols) + jx, 0.13 + (r + 0.5) * ((height - 0.26) / rows) + jy, z + 0.15 + R() * 0.13);
        const s = 0.72 + R() * 0.72;
        dummy.scale.set(s, s * (0.82 + R() * 0.35), s * (0.72 + R() * 0.3));
        dummy.rotation.set(R() * TAU, R() * TAU, R() * TAU);
        dummy.updateMatrix();
        flowers.setMatrixAt(idx, dummy.matrix);
        col.set(palette[Math.floor(R() * palette.length)]);
        flowers.setColorAt(idx, col);
        idx++;
      }
    }
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    scene.add(flowers);
    // a dark service hatch low in the wall, like photo 1
    box(scene, 0.5, 0.62, 0.08, M.blackMetal, cx - 2.2, 0.95, z + 0.2);
  }
  flowerWall(-6.5, -11.86, 9.1, 4.28);

  /* ---------- ribbed wood back wall with restroom door (photo 5) ---------- */
  {
    box(scene, 12.86, 4.3, 0.08, M.woodPanel, 4.57, 2.15, -11.96);
    const xStart = -1.8, xEnd = 10.8, step = 0.128;
    const n = Math.floor((xEnd - xStart) / step);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.068, 4.2, 0.05), M.woodLight, n);
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      d.position.set(xStart + i * step, 2.13, -11.9);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
    box(scene, 12.8, 0.16, 0.1, M.blackMetal, 4.55, 0.08, -11.88);
    // restroom door
    box(scene, 1.32, 2.52, 0.12, M.woodDark, 8.5, 1.26, -11.82);
    box(scene, 1.04, 2.28, 0.09, M.woodPanel, 8.5, 1.15, -11.76);
    box(scene, 0.62, 0.86, 0.03, M.woodDark, 8.5, 1.72, -11.7);
    plane(scene, 0.42, 0.42, M.toiletSign, 8.5, 2.24, -11.7);
    cyl(scene, 0.028, 0.028, 0.2, M.gold, 8.92, 1.06, -11.68, 10).rotation.x = Math.PI / 2;
  }

  /* ---------- black steel and glass partition (photo 5) ---------- */
  {
    const x = -2.02, z0 = -11.76, z1 = -7.0, segs = 4;
    const len = z1 - z0, sl = len / segs, mid = (z0 + z1) / 2;
    for (let i = 0; i <= segs; i++) {
      box(scene, 0.1, 4.22, 0.1, M.blackMetal, x, 2.11, z0 + i * sl);
    }
    box(scene, 0.12, 0.14, len + 0.1, M.blackMetal, x, 4.2, mid);
    box(scene, 0.09, 0.9, len, M.blackMetal, x, 0.45, mid);
    for (const y of [0.93, 2.16, 3.22]) box(scene, 0.1, 0.075, len, M.blackMetal, x, y, mid);
    for (let i = 0; i < segs; i++) {
      const zc = z0 + (i + 0.5) * sl;
      for (const [ya, yb] of [[1.0, 2.1], [2.24, 3.17], [3.3, 4.1]]) {
        box(scene, 0.022, yb - ya, sl - 0.1, M.glass, x, (ya + yb) / 2, zc);
      }
      box(scene, 0.055, 0.9, 0.045, M.blackMetal, x, 0.45, zc);
    }
    addCol(x - 0.12, x + 0.12, z0, z1 + 0.04);
  }

  /* ---------- blue-gray half-wall beside the corridor (photos 6 & 7) ---------- */
  {
    const x = 1.6, z0 = -4.9, z1 = 6.1, segs = 5;
    const len = z1 - z0, sl = len / segs;
    for (let i = 0; i <= segs; i++) {
      const z = z0 + i * sl;
      box(scene, 0.17, 1.5, 0.17, M.blueGray, x, 0.75, z);
      box(scene, 0.23, 0.07, 0.23, M.blueGray, x, 1.52, z);
    }
    for (let i = 0; i < segs; i++) {
      const zc = z0 + (i + 0.5) * sl;
      box(scene, 0.1, 0.9, sl - 0.12, M.grayPanel, x, 0.55, zc);
      box(scene, 0.13, 0.13, sl, M.blueGray, x, 0.065, zc);
      box(scene, 0.12, 0.12, sl, M.blueGray, x, 1.04, zc);
      box(scene, 0.11, 0.03, sl - 0.12, M.blueGray, x, 0.55, zc);
      box(scene, 0.11, 0.9, 0.035, M.blueGray, x, 0.55, zc);
      box(scene, 0.13, 0.085, sl, M.blueGray, x, 1.43, zc);
      box(scene, 0.025, 0.31, sl - 0.16, M.glassCase, x, 1.22, zc);
    }
    addCol(x - 0.14, x + 0.14, z0 - 0.05, z1 + 0.05);
  }

  /* ---------- right wall: brick + TV, wood panels (photo 7) ---------- */
  box(scene, 0.05, 4.3, 7.3, M.brick, 10.965, 2.15, 3.45);
  box(scene, 0.05, 4.3, 4.8, M.woodDark, 10.965, 2.15, 9.5);
  box(scene, 0.05, 4.3, 11.6, M.woodPanel, 10.965, 2.15, -6.0);
  box(scene, 0.08, 0.16, 23.8, M.blackMetal, 10.95, 0.08, 0);
  box(scene, 0.09, 1.13, 1.97, M.blackMetal, 10.88, 2.78, 3.5);
  plane(scene, 1.82, 1.0, M.tv, 10.825, 2.78, 3.5, 0, -Math.PI / 2);
  box(scene, 0.16, 0.07, 1.4, M.blackMetal, 10.84, 2.14, 3.5);
  glowSprite(scene, 10.6, 2.78, 3.5, 3.4);

  /* ---------- left wall surfaces ---------- */
  box(scene, 0.05, 4.25, 7.0, M.tile, -10.965, 2.125, -2.1);
  box(scene, 0.07, 0.1, 7.0, M.stainless, -10.94, 2.68, -2.1);
  box(scene, 0.05, 4.3, 10.4, M.charcoal, -10.965, 2.15, 6.6);
  box(scene, 0.08, 0.16, 23.8, M.blackMetal, -10.94, 0.08, 0);

  /* ---------- front storefront (behind the player) ---------- */
  {
    box(scene, 14.3, 3.8, 0.05, M.storefront, 0, 2.08, 11.95);
    for (const x of [-7.15, -5.35, -3.55, -1.78, 1.78, 3.55, 5.35, 7.15]) {
      box(scene, 0.11, 4.0, 0.14, M.blackMetal, x, 2.03, 11.87);
    }
    box(scene, 14.4, 0.18, 0.2, M.blackMetal, 0, 4.02, 11.87);
    box(scene, 14.4, 0.16, 0.18, M.blackMetal, 0, 0.1, 11.87);
    box(scene, 14.4, 0.075, 0.14, M.blackMetal, 0, 2.68, 11.87);
    for (const x of [-0.13, 0.13]) {
      const h = cyl(scene, 0.025, 0.025, 0.6, M.chrome, x, 1.3, 11.8, 10);
      h.rotation.x = 0;
    }
    plane(scene, 3.9, 1.22, M.sign, 0, 3.62, 11.77, 0, Math.PI);
    glowSprite(scene, 0, 3.62, 11.5, 4.8, flashGlowMat);
  }

  /* ============================================================
     HOST STAND + 1001 NUITS SIGN (photo 3)
     ============================================================ */
  {
    const z = 8.7;
    box(scene, 3.58, 0.87, 0.68, M.woodDark, 0, 0.56, z);
    for (let i = 0; i < 6; i++) {
      box(scene, 3.54, 0.13, 0.045, i % 2 ? M.woodLight : M.woodPanel, 0, 0.195 + i * 0.143, z + 0.36);
    }
    box(scene, 3.64, 0.14, 0.76, M.blueGray, 0, 0.07, z);
    box(scene, 3.96, 0.075, 1.0, M.blackMetal, 0, 1.075, z);
    box(scene, 3.98, 0.025, 1.02, M.blueGray, 0, 1.03, z);

    // POS terminals + counter clutter
    for (const px of [-0.98, 0.92]) {
      box(scene, 0.28, 0.05, 0.24, M.blackMetal, px, 1.14, z - 0.02);
      box(scene, 0.08, 0.24, 0.08, M.blackMetal, px, 1.28, z - 0.04);
      const scr = box(scene, 0.48, 0.33, 0.05, M.blackMetal, px, 1.49, z - 0.01, { rx: -0.22 });
      scr.rotation.y = px < 0 ? 0.16 : -0.16;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.26), new THREE.MeshBasicMaterial({ color: px < 0 ? 0x1d3944 : 0x24303b, toneMapped: false }));
      sm.position.set(px, 1.492, z + 0.022);
      sm.rotation.set(-0.22, px < 0 ? 0.16 : -0.16, 0);
      scene.add(sm);
    }
    cyl(scene, 0.06, 0.05, 0.22, M.ceramicLight, -0.22, 1.22, z + 0.05, 14);
    cyl(scene, 0.05, 0.05, 0.03, M.plate, -0.22, 1.34, z + 0.05, 14);
    box(scene, 0.26, 0.015, 0.34, M.napkin, 0.34, 1.12, z + 0.14, { ry: 0.3 });
    box(scene, 0.12, 0.05, 0.18, M.blackMetal, 0.64, 1.14, z + 0.18, { ry: -0.2 });

    // gray metal frame + glass grid
    for (const px of [-1.85, -0.92, 0, 0.92, 1.85]) {
      const outer = px === -1.85 || px === 1.85;
      box(scene, outer ? 0.095 : 0.055, 3.22, outer ? 0.095 : 0.055, M.frame, px, 2.72, z - 0.04);
    }
    box(scene, 3.84, 0.11, 0.11, M.frame, 0, 4.33, z - 0.04);
    for (const y of [1.17, 2.0, 2.86]) box(scene, 3.8, 0.06, 0.06, M.frame, 0, y, z - 0.04);
    const spans = [[-1.8, -0.97, 0.8], [-0.87, -0.05, 0.79], [0.05, 0.87, 0.79], [0.97, 1.8, 0.8]];
    for (const [xa, xb, w] of spans) {
      const cx = (xa + xb) / 2;
      box(scene, w, 0.76, 0.022, M.glassCase, cx, 1.585, z - 0.04);
      box(scene, w, 0.79, 0.022, M.glassCase, cx, 2.43, z - 0.04);
      if (Math.abs(cx) > 0.6) box(scene, w, 1.3, 0.022, M.glassCase, cx, 3.56, z - 0.04);
    }

    // glowing sign
    box(scene, 2.7, 0.93, 0.11, M.blackMetal, 0, 3.56, z - 0.09);
    box(scene, 2.6, 0.83, 0.12, new THREE.MeshBasicMaterial({ color: 0xffe3b0, toneMapped: false }), 0, 3.56, z - 0.02);
    plane(scene, 2.62, 0.82, M.sign, 0, 3.56, z + 0.05);
    box(scene, 0.035, 0.5, 0.035, M.frame, 0, 4.08, z - 0.04);
    glowSprite(scene, 0, 3.56, z - 0.2, 3.8, flashGlowMat);

    // contact shadow + collision
    blobShadow(scene, 0, z + 0.1, 5.2, 2.3, 0.55);
    addCol(-1.98, 1.98, 8.22, 9.2);
  }

  /* ============================================================
     SUSHI BAR (photos 6 & 8)
     ============================================================ */
  {
    const bx = -9.85, z0 = 2.15, z1 = 10.9, len = z1 - z0, mid = (z0 + z1) / 2;
    box(scene, 1.0, 1.04, len, M.woodBar, bx, 0.52, mid);
    box(scene, 1.04, 0.12, len, M.blackMetal, bx, 0.06, mid);
    box(scene, 1.2, 0.065, len + 0.18, M.blackMetal, bx, 1.07, mid);
    for (let i = 0; i < 6; i++) {
      box(scene, 0.035, 0.94, 0.035, M.charcoalLight, -9.33, 0.55, z0 + 0.15 + i * 1.7);
    }
    box(scene, 0.035, 0.03, len - 0.2, M.charcoalLight, -9.33, 0.97, mid);
    addCircleCol(bx, mid, 0);
    COLLIDERS.pop();
    addCol(-10.7, -9.2, z0 - 0.12, z1 + 0.1);
    blobShadow(scene, -9.2, mid, 1.8, len + 1.0, 0.5);

    // slatted feature wall behind the bar
    box(scene, 0.06, 2.95, 5.75, M.woodBeam, -10.92, 2.74, 6.55);
    const n = 44;
    const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 2.82, 0.068), M.woodLight, n);
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      d.position.set(-10.87, 2.74, 3.72 + i * 0.131);
      d.updateMatrix();
      slats.setMatrixAt(i, d.matrix);
    }
    slats.instanceMatrix.needsUpdate = true;
    scene.add(slats);
    box(scene, 0.1, 0.1, 5.82, M.blackMetal, -10.84, 1.28, 6.55);
    box(scene, 0.1, 0.1, 5.82, M.blackMetal, -10.84, 4.2, 6.55);

    // wall TV on the slat panel
    box(scene, 0.09, 1.08, 1.86, M.blackMetal, -10.8, 2.96, 6.8);
    plane(scene, 1.72, 0.95, M.tv, -10.745, 2.96, 6.8, 0, Math.PI / 2);
    glowSprite(scene, -10.4, 2.96, 6.8, 3.2);

    // glass display case
    const cz = 9.28;
    box(scene, 0.84, 0.12, 2.06, M.blackMetal, bx, 1.16, cz);
    box(scene, 0.8, 0.5, 2.0, M.glassCase, bx, 1.47, cz);
    for (const sx of [-0.41, 0.41]) {
      for (const sz of [-1.0, 1.0]) box(scene, 0.035, 0.56, 0.035, M.blackMetal, bx + sx, 1.46, cz + sz);
    }
    box(scene, 0.86, 0.035, 2.06, M.blackMetal, bx, 1.74, cz);
    for (let i = 0; i < 5; i++) {
      cyl(scene, 0.11, 0.11, 0.018, M.plate, bx - 0.06, 1.24, cz - 0.72 + i * 0.36, 14);
      const food = cyl(scene, 0.065, 0.065, 0.03, [M.fry, M.chairRed, new THREE.MeshStandardMaterial({ color: 0xd98a3c, roughness: 0.7 })][i % 3], bx - 0.06, 1.27, cz - 0.72 + i * 0.36, 10);
      food.scale.z = 0.7;
    }

    // stacked plates, cups and menus
    for (const [px, pz, cnt] of [[-10.12, 3.3, 8], [-10.1, 4.05, 6], [-9.85, 10.5, 4]]) {
      for (let i = 0; i < cnt; i++) cyl(scene, 0.15, 0.15, 0.014, M.plate, px, 1.115 + i * 0.018, pz, 18);
    }
    for (let i = 0; i < 4; i++) cyl(scene, 0.045, 0.04, 0.1, M.ceramicLight, -9.55 + (i % 2) * 0.11, 1.155, 5.05 + Math.floor(i / 2) * 0.12, 12);
    box(scene, 0.25, 0.03, 0.36, M.napkin, -9.52, 1.12, 5.85, { ry: 0.2 });
    box(scene, 0.25, 0.03, 0.36, M.woodLight, -9.5, 1.15, 5.84, { ry: 0.32 });
    // double desk lamp
    cyl(scene, 0.09, 0.11, 0.035, M.chrome, -10.05, 1.12, 7.06, 16);
    for (const [dx, tilt] of [[-0.16, -0.42], [0.16, 0.42]]) {
      const arm = cyl(scene, 0.018, 0.018, 0.68, M.chrome, -10.05 + dx * 0.4, 1.45, 7.06, 8);
      arm.rotation.z = tilt;
      const arm2 = cyl(scene, 0.016, 0.016, 0.38, M.chrome, -10.05 + dx, 1.8, 7.06, 8);
      arm2.rotation.z = -tilt * 0.55;
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.15, 14, 1, true), M.blackMetal);
      shade.position.set(-10.05 + dx * 1.55, 1.95, 7.06);
      shade.rotation.z = tilt * 0.25;
      scene.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), M.fixture);
      bulb.position.set(-10.05 + dx * 1.55, 1.89, 7.06);
      scene.add(bulb);
      glowSprite(scene, -10.05 + dx * 1.55, 1.86, 7.06, 1.1, flashGlowMat);
    }
    // leaning folding chairs at the far end
    for (let i = 0; i < 2; i++) {
      const c = box(scene, 0.44, 0.04, 0.42, M.blackMetal, -8.95 + i * 0.13, 0.52, 2.38, { rz: 0.2 });
      c.rotation.y = 0.25;
    }
  }

  /* ============================================================
     KITCHEN NOOK + PREP STATION (shotgun hiding spot)
     ============================================================ */
  {
    box(scene, 0.22, 4.3, 1.72, M.tile, -7.1, 2.15, -4.76);
    box(scene, 0.22, 4.3, 2.34, M.tile, -7.1, 2.15, 0.07);
    box(scene, 0.22, 1.64, 2.9, M.charcoal, -7.1, 3.47, -2.5);
    addCol(-7.24, -6.96, -5.65, -3.88);
    addCol(-7.24, -6.96, -1.12, 1.26);

    box(scene, 3.88, 2.35, 0.045, M.stainless, -9.0, 2.28, -5.63);
    box(scene, 3.5, 0.05, 0.34, M.stainless, -9.1, 2.22, -5.43);
    box(scene, 3.5, 0.05, 0.34, M.stainless, -9.1, 3.25, -5.43);

    // pots and bowls on the back shelf
    for (const [px, r, h] of [[-10.2, 0.2, 0.32], [-9.55, 0.16, 0.26], [-8.25, 0.22, 0.36]]) {
      cyl(scene, r, r * 0.94, h, M.stainless, px, 2.25 + h / 2, -5.42, 20);
      cyl(scene, r + 0.012, r + 0.012, 0.025, M.chrome, px, 2.25 + h + 0.015, -5.42, 20);
    }
    for (let i = 0; i < 4; i++) cyl(scene, 0.15, 0.15, 0.016, M.plate, -9.1, 3.29 + i * 0.02, -5.4, 18);
    // hanging pan rail
    box(scene, 2.7, 0.055, 0.07, M.blackMetal, -9.4, 3.72, -5.58);
    for (let i = 0; i < 4; i++) {
      const pan = cyl(scene, 0.17 - i * 0.018, 0.17 - i * 0.018, 0.035, M.blackMetal, -10.35 + i * 0.62, 3.22, -5.5, 20);
      pan.rotation.x = Math.PI / 2;
      box(scene, 0.035, 0.4, 0.035, M.blackMetal, -10.35 + i * 0.62, 3.55, -5.55);
    }

    // stainless prep table
    const tx = -9.56, tz = -4.96;
    box(scene, 2.32, 0.075, 0.94, M.stainless, tx, 0.955, tz);
    box(scene, 2.2, 0.05, 0.78, M.stainless, tx, 0.33, tz);
    box(scene, 2.22, 0.05, 0.05, M.stainless, tx, 0.75, tz - 0.42);
    for (const lx of [tx - 1.08, tx + 1.08]) {
      for (const lz of [tz - 0.4, tz + 0.4]) box(scene, 0.065, 0.92, 0.065, M.stainless, lx, 0.47, lz);
    }
    addCol(-10.78, -8.34, -5.64, -4.4);
    blobShadow(scene, tx, tz, 3.2, 1.7, 0.6);

    // butcher block, veg board, knife block, bowl, stock pot
    box(scene, 0.86, 0.045, 0.52, M.woodLight, -10.05, 1.015, tz - 0.02);
    box(scene, 0.56, 0.04, 0.4, new THREE.MeshStandardMaterial({ color: 0x51683f, roughness: 0.7 }), -9.48, 1.012, tz + 0.04);
    for (let i = 0; i < 4; i++) box(scene, 0.04, 0.2, 0.035, M.chrome, -9.52 + i * 0.065, 1.12, tz - 0.15, { rx: -0.24 });
    box(scene, 0.32, 0.07, 0.14, M.woodDark, -9.52, 1.04, tz - 0.12, { rx: -0.15 });
    cyl(scene, 0.19, 0.15, 0.15, M.stainless, -8.9, 1.07, tz - 0.08, 20);
    cyl(scene, 0.24, 0.24, 0.34, M.stainless, -8.64, 1.17, tz - 0.22, 24);
    cyl(scene, 0.25, 0.25, 0.025, M.chrome, -8.64, 1.35, tz - 0.22, 24);

    // sticky note on the front edge
    const note = new THREE.MeshBasicMaterial({
      map: texture(256, 192, (c, w, h) => {
        c.fillStyle = '#f1dc63'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#b79c27'; c.fillRect(0, h - 10, w, 10);
        c.fillStyle = '#1d1710'; c.font = 'bold 35px Arial, sans-serif'; c.textAlign = 'center';
        c.fillText('PLATE IT', w / 2, 58);
        c.fillText('OR ELSE', w / 2, 100);
        c.font = 'bold 23px Arial, sans-serif';
        c.fillText('(9 MAX)', w / 2, 140);
        c.font = 'bold 17px Arial, sans-serif'; c.fillStyle = '#6f2a1b';
        c.fillText('— MGMT', w / 2, 170);
      }),
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    note.map.wrapS = note.map.wrapT = THREE.ClampToEdgeWrapping;
    plane(scene, 0.25, 0.19, note, -8.62, 0.865, tz + 0.48);

    // garnish tubs: honey garlic, teriyaki, bonito flakes, seaweed
    const tubColors = [0xe6a52c, 0x7a3a17, 0xe0a98f, 0x2f5a2b];
    tubColors.forEach((color, i) => {
      const gx = -10.18 + i * 0.32, gz = -4.6;
      cyl(scene, 0.058, 0.05, 0.075, M.stainless, gx, 1.04, gz, 14);
      cyl(scene, 0.05, 0.05, 0.03, new THREE.MeshStandardMaterial({ color, roughness: 0.62 }), gx, 1.075, gz, 14);
      cyl(scene, 0.06, 0.06, 0.014, M.blackMetal, gx, 1.105, gz, 14);
    });
    const prepSignTex = texture(512, 128, (c, w, h) => {
      c.fillStyle = '#17110d'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c99b45'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = '#ffd166'; c.font = 'bold 66px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('FOOD PREP', w / 2, h / 2 + 4);
    });
    prepSignTex.wrapS = prepSignTex.wrapT = THREE.ClampToEdgeWrapping;
    plane(scene, 2.3, 0.44, new THREE.MeshBasicMaterial({ map: prepSignTex, toneMapped: false }), -9.3, 4.02, -5.56);
  }

  /* ============================================================
     CHAIRS, TABLES AND PLACE SETTINGS
     ============================================================ */
  const CG = {
    seat: new THREE.BoxGeometry(0.46, 0.075, 0.46),
    back: new THREE.CapsuleGeometry(0.225, 0.17, 4, 10),
    leg: new THREE.BoxGeometry(0.034, 0.46, 0.034),
    plateRim: new THREE.CylinderGeometry(0.148, 0.138, 0.009, 20),
    plate: new THREE.CylinderGeometry(0.124, 0.116, 0.012, 20),
    napkin: new THREE.BoxGeometry(0.17, 0.005, 0.085),
    stick: new THREE.BoxGeometry(0.011, 0.008, 0.19),
    cup: new THREE.CylinderGeometry(0.044, 0.036, 0.09, 14),
    glass: new THREE.CylinderGeometry(0.043, 0.034, 0.115, 12, 1, true),
    waterGlass: new THREE.CylinderGeometry(0.036, 0.03, 0.075, 12),
    pitcher: new THREE.CylinderGeometry(0.078, 0.07, 0.26, 16, 1, true),
    pitcherWater: new THREE.CylinderGeometry(0.066, 0.061, 0.16, 14),
    tray: new THREE.BoxGeometry(0.4, 0.022, 0.15),
    bottle: new THREE.CylinderGeometry(0.025, 0.028, 0.15, 10),
    sri: new THREE.CylinderGeometry(0.022, 0.024, 0.13, 10),
    shaker: new THREE.CylinderGeometry(0.021, 0.024, 0.078, 10),
    shakerTop: new THREE.CylinderGeometry(0.023, 0.023, 0.025, 10),
    knob: new THREE.SphereGeometry(0.028, 8, 6),
  };
  const sriMat = new THREE.MeshStandardMaterial({ color: 0xc2391f, roughness: 0.4 });
  const sriCap = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.45 });
  const soyMat = new THREE.MeshStandardMaterial({ color: 0x23140e, roughness: 0.22, metalness: 0.1 });
  const ringGeo = new THREE.TorusGeometry(0.073, 0.007, 6, 16);

  function makeChair(style) {
    const g = new THREE.Group();
    const isWood = style === 'red' || style === 'black';
    const seatMat = style === 'yellow' ? M.chairYellow : style === 'red' ? M.chairRed : style === 'black' ? M.chairBlack : M.chairGray;
    const backMat = isWood ? M.chairBlack : seatMat;
    const frameMat = isWood ? M.chairBlack : M.woodDark;
    const seat = new THREE.Mesh(CG.seat, seatMat);
    seat.position.y = 0.475;
    g.add(seat);
    const back = new THREE.Mesh(CG.back, backMat);
    back.position.set(0, 0.86, -0.215);
    back.scale.z = 0.34;
    g.add(back);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(CG.leg, frameMat);
        leg.position.set(sx * 0.19, 0.238, sz * 0.19);
        if (sz < 0) leg.rotation.x = -0.07;
        g.add(leg);
      }
      box(g, 0.035, 0.3, 0.035, frameMat, sx * 0.19, 0.76, -0.215, { rx: 0.13 });
    }
    box(g, 0.035, 0.035, 0.4, frameMat, 0, 0.22, 0.0);
    return g;
  }

  function placeSetting(root, x, topY, z, ry = 0) {
    const g = new THREE.Group();
    g.position.set(x, topY, z);
    g.rotation.y = ry;
    const rim = new THREE.Mesh(CG.plateRim, M.plateRim); rim.position.y = 0.006; g.add(rim);
    const pl = new THREE.Mesh(CG.plate, M.plate); pl.position.y = 0.015; g.add(pl);
    const nap = new THREE.Mesh(CG.napkin, M.napkin); nap.position.set(0.02, 0.027, 0.0); nap.rotation.y = 0.28; g.add(nap);
    for (let i = 0; i < 2; i++) {
      const st = new THREE.Mesh(CG.stick, i ? M.chairBlack : M.woodDark);
      st.position.set(0.035 + i * 0.024, 0.037, 0.0);
      st.rotation.y = 0.24;
      g.add(st);
    }
    const cup = new THREE.Mesh(CG.cup, M.ceramic); cup.position.set(-0.245, 0.047, -0.03); g.add(cup);
    const gl = new THREE.Mesh(CG.glass, M.glass); gl.position.set(0.225, 0.06, -0.035); g.add(gl);
    const w = new THREE.Mesh(CG.waterGlass, M.water); w.position.set(0.225, 0.041, -0.035); g.add(w);
    root.add(g);
  }

  function centerpiece(root, x, topY, z, ry = 0) {
    const g = new THREE.Group();
    g.position.set(x, topY, z);
    g.rotation.y = ry;
    const tray = new THREE.Mesh(CG.tray, M.woodLight); tray.position.set(-0.13, 0.012, 0); g.add(tray);
    const soy = new THREE.Mesh(CG.bottle, soyMat); soy.position.set(-0.28, 0.098, -0.005); g.add(soy);
    const soyCap = new THREE.Mesh(CG.shakerTop, M.gold); soyCap.position.set(-0.28, 0.184, -0.005); g.add(soyCap);
    const sri = new THREE.Mesh(CG.sri, sriMat); sri.position.set(-0.2, 0.088, 0.012); g.add(sri);
    const sriT = new THREE.Mesh(CG.shakerTop, sriCap); sriT.position.set(-0.2, 0.166, 0.012); g.add(sriT);
    const s1 = new THREE.Mesh(CG.shaker, M.shakerWhite); s1.position.set(-0.105, 0.062, -0.015); g.add(s1);
    const s1t = new THREE.Mesh(CG.shakerTop, M.shakerTop); s1t.position.set(-0.105, 0.113, -0.015); g.add(s1t);
    const s2 = new THREE.Mesh(CG.shaker, M.ceramic); s2.position.set(-0.04, 0.062, 0.014); g.add(s2);
    const s2t = new THREE.Mesh(CG.shakerTop, M.gold); s2t.position.set(-0.04, 0.113, 0.014); g.add(s2t);
    // water pitcher
    const pit = new THREE.Mesh(CG.pitcher, M.glass); pit.position.set(0.16, 0.132, 0.02); g.add(pit);
    const wat = new THREE.Mesh(CG.pitcherWater, M.water); wat.position.set(0.16, 0.086, 0.02); g.add(wat);
    const rim = new THREE.Mesh(ringGeo, M.chrome); rim.rotation.x = Math.PI / 2; rim.position.set(0.16, 0.262, 0.02); g.add(rim);
    root.add(g);
  }

  function roundTable(x, z, angles, styles, r = 1.24) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    scene.add(root);
    blobShadow(scene, x, z, 3.7, 3.7, 0.62);
    cyl(root, 0.36, 0.38, 0.035, M.blackMetal, 0, 0.02, 0, 26);
    cyl(root, 0.055, 0.068, 0.72, M.blackMetal, 0, 0.39, 0, 16);
    cyl(root, 0.685, 0.685, 0.032, M.gold, 0, 0.733, 0, 42);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.67, 0.058, 46), [M.marble, M.marble, M.gold]);
    top.position.y = 0.777;
    root.add(top);
    const topY = 0.806;
    angles.forEach((a, i) => placeSetting(root, Math.sin(a) * 0.34, topY, Math.cos(a) * 0.34, a + Math.PI));
    centerpiece(root, 0, topY, 0, 0.35);
    angles.forEach((a, i) => {
      const ch = makeChair(styles[i % styles.length]);
      ch.position.set(Math.sin(a) * 1.07, 0, Math.cos(a) * 1.07);
      ch.rotation.y = a + Math.PI;
      root.add(ch);
    });
    addCircleCol(x, z, r);
  }

  function rectTable(x, z, rot, styles, r = 1.32) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    root.rotation.y = rot;
    scene.add(root);
    blobShadow(scene, x, z, 3.8, 2.7, 0.62);
    box(root, 1.96, 0.06, 0.92, M.marble, 0, 0.778, 0);
    box(root, 2.02, 0.028, 0.97, M.gold, 0, 0.741, 0);
    box(root, 1.74, 0.075, 0.62, M.blackMetal, 0, 0.69, 0);
    for (const sx of [-0.62, 0.62]) {
      box(root, 0.075, 0.66, 0.52, M.blackMetal, sx, 0.36, 0);
      box(root, 0.11, 0.045, 0.8, M.blackMetal, sx, 0.024, 0);
    }
    const topY = 0.808;
    placeSetting(root, -0.43, topY, 0.265, Math.PI);
    placeSetting(root, 0.43, topY, 0.265, Math.PI);
    placeSetting(root, -0.43, topY, -0.265, 0);
    placeSetting(root, 0.43, topY, -0.265, 0);
    centerpiece(root, 0, topY, 0, 0);
    if (styles.length >= 6) {
      placeSetting(root, 0.72, topY, 0.265, Math.PI);
      placeSetting(root, 0.72, topY, -0.265, 0);
    }
    const spots = [
      { x: -0.46, z: 0.95, ry: Math.PI },
      { x: 0.46, z: 0.95, ry: Math.PI },
      { x: -0.46, z: -0.95, ry: 0 },
      { x: 0.46, z: -0.95, ry: 0 },
      { x: 1.38, z: 0, ry: -Math.PI / 2 },
      { x: -1.38, z: 0, ry: Math.PI / 2 },
    ];
    for (let i = 0; i < Math.min(6, styles.length); i++) {
      const ch = makeChair(styles[i]);
      ch.position.set(spots[i].x, 0, spots[i].z);
      ch.rotation.y = spots[i].ry;
      root.add(ch);
    }
    addCircleCol(x, z, r);
  }

  function booth(z) {
    const x = 10.55;
    box(scene, 0.52, 0.42, 1.92, M.woodDark, x + 0.08, 0.21, z);
    box(scene, 0.64, 0.14, 2.02, M.boothRed, x - 0.02, 0.5, z);
    box(scene, 0.18, 1.04, 2.04, M.boothRed, x + 0.23, 0.99, z);
    const roll = cyl(scene, 0.095, 0.095, 2.04, M.boothRed, x + 0.21, 1.53, z, 14);
    roll.rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      box(scene, 0.64, 0.012, 0.028, M.boothRed, x - 0.02, 0.573, z - 0.82 + i * 0.41);
      for (let j = 0; j < 3; j++) {
        const btn = new THREE.Mesh(CG.knob, M.boothRed);
        btn.position.set(x + 0.13, 0.68 + j * 0.27, z - 0.8 + i * 0.4);
        btn.scale.setScalar(0.9);
        scene.add(btn);
        const dk = new THREE.Mesh(CG.knob, M.blackMetal);
        dk.position.set(x + 0.165, 0.68 + j * 0.27, z - 0.8 + i * 0.4);
        dk.scale.set(0.35, 0.35, 0.35);
        scene.add(dk);
      }
    }
    addCol(10.08, 10.9, z - 1.04, z + 1.04);
  }

  /* ---------- tables: red/pink room (photo 1) ---------- */
  roundTable(-9.25, -7.55, [0.35, 2.35, 4.35], ['yellow', 'gray', 'gray']);
  roundTable(-9.25, -10.15, [0.6, 2.6, 4.6], ['gray', 'yellow', 'gray']);
  roundTable(-4.6, -9.3, [0.55, 2.1, 3.65, 5.2], ['gray', 'yellow', 'gray', 'yellow']);

  /* ---------- tables: between bar and corridor (photos 6 & 7) ---------- */
  roundTable(-4.65, 0.45, [0.4, 2.5, 4.6], ['yellow', 'gray', 'yellow']);
  roundTable(-4.3, -3.25, [0.2, 2.3, 4.4], ['gray', 'gray', 'yellow']);

  /* ---------- tables: main dining room (photos 2, 4, 5, 7) ---------- */
  rectTable(4.7, 3.5, 0.12, ['gray', 'gray', 'gray', 'gray']);
  rectTable(8.45, 3.6, -0.1, ['gray', 'gray', 'gray', 'gray']);
  rectTable(4.85, -0.4, 0.02, ['gray', 'red', 'gray', 'gray']);
  rectTable(8.5, -1.25, 0.06, ['red', 'gray', 'gray', 'red']);
  rectTable(5.25, -6.15, 0.03, ['gray', 'gray', 'gray', 'gray']);
  rectTable(8.2, -6.4, -0.04, ['gray', 'red', 'gray', 'red']);
  rectTable(6.2, -9.9, 0.04, ['red', 'gray', 'red', 'gray']);

  booth(3.6);
  booth(-1.25);

  /* ---------- flower barrel and a lonely red chair at the half-wall (photos 6 & 7) ---------- */
  {
    const px = 2.15, pz = 6.6;
    const potMat = new THREE.MeshStandardMaterial({ color: 0x686a6b, roughness: 0.96 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x38572b, roughness: 0.9 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe8577f, roughness: 0.72 });
    const pinkLight = new THREE.MeshStandardMaterial({ color: 0xf6a9bd, roughness: 0.76 });
    cyl(scene, 0.35, 0.29, 0.92, potMat, px, 0.46, pz, 22);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 8, 24), potMat);
    rim.rotation.x = Math.PI / 2; rim.position.set(px, 0.92, pz); scene.add(rim);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.025, 6, 24), M.woodLight);
    rope.rotation.x = Math.PI / 2; rope.position.set(px, 0.24, pz); scene.add(rope);
    blobShadow(scene, px, pz, 1.7, 1.7, 0.55);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.399 + 0.4;
      const reach = 0.24 + (i % 4) * 0.11;
      const topX = px + Math.cos(a) * reach;
      const topZ = pz + Math.sin(a) * reach;
      const topY = 1.32 + (i % 5) * 0.12;
      const stem = cyl(scene, 0.016, 0.02, topY - 0.86, leafMat, (px + topX) / 2, 0.86 + (topY - 0.86) / 2, (pz + topZ) / 2, 6);
      stem.rotation.z = -Math.cos(a) * reach * 0.9;
      stem.rotation.x = Math.sin(a) * reach * 0.9;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 5), leafMat);
      leaf.position.set(px + Math.cos(a) * reach * 0.8, 1.08 + (i % 3) * 0.14, pz + Math.sin(a) * reach * 0.8);
      leaf.scale.set(1.2, 0.42, 0.7);
      leaf.rotation.y = a;
      scene.add(leaf);
      for (let k = 0; k < 3; k++) {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 5), k === 1 ? pinkLight : pinkMat);
        bloom.position.set(topX + Math.cos(a + k * 2.1) * 0.1, topY + (k - 1) * 0.08, topZ + Math.sin(a + k * 2.1) * 0.1);
        scene.add(bloom);
      }
    }
    addCircleCol(px, pz, 0.5);
    const chair = makeChair('red');
    chair.position.set(2.95, 0, 6.88);
    chair.rotation.y = -1.2;
    scene.add(chair);
  }

  /* ---------- floating dust motes ---------- */
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(280 * 3);
  for (let i = 0; i < 280; i++) {
    dustPos[i * 3] = rnd(-10.6, 10.6);
    dustPos[i * 3 + 1] = rnd(0.35, 4.2);
    dustPos[i * 3 + 2] = rnd(-11.5, 11.5);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xffdfb0, size: 0.028, transparent: true, opacity: 0.42, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  scene.add(dust);

  // Collapse all static opaque meshes that share a material into single draw calls.
  batchStatic(scene);

  return {
    colliders: COLLIDERS,
    prepPoint: new THREE.Vector3(-8.9, 1.0, -4.85),
    chefPoint: new THREE.Vector3(-9.35, 0, -3.0),
    bossStart: new THREE.Vector3(-6.0, 0, -2.55),
    dust,
  };
}
