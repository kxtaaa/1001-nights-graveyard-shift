import * as THREE from 'three';

const TAU = Math.PI * 2;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function std(color, rough = 0.75, metal = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function disc(r, h, mat, x = 0, y = 0, z = 0, seg = 22) {
  return mesh(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z);
}

const shadowTex = canvasTex(128, 128, (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,.6)');
  g.addColorStop(0.55, 'rgba(0,0,0,.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
});
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.6, depthWrite: false });
const shadowGeo = new THREE.PlaneGeometry(1, 1);

function groundShadow(size = 1.5) {
  const m = new THREE.Mesh(shadowGeo, shadowMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.022;
  m.scale.set(size, size, 1);
  return m;
}

const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf6f1e4 });
const irisMat = std(0x2a1a10, 0.4);
const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0908 });
const mouthMat = std(0x3a1615, 0.85);
const teethMat = std(0xf2ecd9, 0.45);
const tongueMat = std(0xb83a36, 0.7);
const darkMat = std(0x111113, 0.7);
const shoeMat = std(0x141416, 0.55, 0.05);

/* ============================================================
   CUSTOMERS
   ============================================================ */

const CUSTOMER_LOOKS = [
  { skin: 0xe7b58c, shirt: 0x9c2b2b, pants: 0x23252b, hair: 0x2b1b12, style: 'short', acc: 'glasses', accent: 0xc99b45, scale: 0.98 },
  { skin: 0x8a5a3a, shirt: 0x2a6b8f, pants: 0x2a2a30, hair: 0x120d0a, style: 'bun', acc: 'earrings', accent: 0xe9b65a, scale: 0.95 },
  { skin: 0xf0c9a4, shirt: 0x3d7a4a, pants: 0x3b312a, hair: 0xb26a2c, style: 'long', acc: 'none', accent: 0, scale: 1.0 },
  { skin: 0xc98a5c, shirt: 0xd8a52c, pants: 0x23272f, hair: 0x1c1a18, style: 'short', acc: 'cap', accent: 0x9c2b2b, scale: 1.04 },
  { skin: 0x6b4229, shirt: 0xc9536b, pants: 0x28242c, hair: 0x0e0b0a, style: 'curly', acc: 'glasses', accent: 0xd6d6d6, scale: 0.93 },
  { skin: 0xd39a6a, shirt: 0x5c4b9a, pants: 0x2b2d33, hair: 0x4a3626, style: 'long', acc: 'none', accent: 0, scale: 1.02 },
  { skin: 0xe7b58c, shirt: 0xe8e2d4, pants: 0x34506b, hair: 0x6a6a6a, style: 'bun', acc: 'glasses', accent: 0x222222, scale: 1.0 },
  { skin: 0xa86d43, shirt: 0x2d8f86, pants: 0x1f2128, hair: 0x1a1210, style: 'short', acc: 'cap', accent: 0x2d6b5c, scale: 1.05 },
  { skin: 0xf0c9a4, shirt: 0xd96a2a, pants: 0x2e2f38, hair: 0xe0c060, style: 'long', acc: 'earrings', accent: 0xe9b65a, scale: 0.96 },
  { skin: 0xbf7b50, shirt: 0x6a7f3c, pants: 0x2a2520, hair: 0x2a1c14, style: 'curly', acc: 'none', accent: 0, scale: 1.01 },
];

function addHair(head, look, hairMat) {
  const cap = mesh(new THREE.SphereGeometry(0.152, 16, 8, 0, TAU, 0, Math.PI * 0.56), hairMat, 0, 0.025, -0.005);
  cap.rotation.x = -0.14;
  head.add(cap);
  if (look.style === 'bun') {
    head.add(mesh(new THREE.SphereGeometry(0.062, 10, 8), hairMat, 0, 0.13, -0.1));
    head.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), hairMat, 0, 0.085, -0.145));
  } else if (look.style === 'long') {
    const back = mesh(new THREE.CapsuleGeometry(0.082, 0.25, 4, 10), hairMat, 0, -0.13, -0.095);
    back.scale.set(1.18, 0.92, 0.55);
    head.add(back);
    for (const s of [-1, 1]) {
      const lock = mesh(new THREE.BoxGeometry(0.042, 0.25, 0.085), hairMat, s * 0.133, -0.075, -0.015);
      lock.rotation.z = s * 0.05;
      head.add(lock);
    }
  } else if (look.style === 'curly') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const c = mesh(new THREE.SphereGeometry(0.05, 8, 6), hairMat, Math.cos(a) * 0.105, 0.105 + (i % 3) * 0.028, Math.sin(a) * 0.095 - 0.01);
      head.add(c);
    }
  } else if (look.style === 'cap') {
    const capMat = std(look.accent, 0.85);
    const dome = mesh(new THREE.SphereGeometry(0.153, 16, 8, 0, TAU, 0, Math.PI * 0.5), capMat, 0, 0.035, -0.005);
    dome.rotation.x = -0.08;
    head.add(dome);
    const brim = mesh(new THREE.BoxGeometry(0.21, 0.022, 0.13), capMat, 0, 0.105, 0.14);
    brim.rotation.x = 0.12;
    head.add(brim);
    for (const s of [-1, 1]) head.add(mesh(new THREE.BoxGeometry(0.03, 0.09, 0.07), hairMat, s * 0.137, -0.02, 0.0));
  }
}

export function createCustomer(index = 0) {
  const look = CUSTOMER_LOOKS[index % CUSTOMER_LOOKS.length];
  const skin = std(look.skin, 0.8);
  const skinDark = std(new THREE.Color(look.skin).multiplyScalar(0.82).getHex(), 0.82);
  const shirt = std(look.shirt, 0.86);
  const pants = std(look.pants, 0.88);
  const hairMat = std(look.hair, 0.82);
  const accent = std(look.accent || 0x333333, 0.5, look.acc === 'glasses' ? 0.4 : 0.1);

  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.add(groundShadow(1.5));
  const body = new THREE.Group();
  root.add(body);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.085, 0.9, 0);
    leg.add(mesh(new THREE.CapsuleGeometry(0.075, 0.56, 4, 9), pants, 0, -0.42, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.145, 0.09, 0.25), shoeMat, 0, -0.82, 0.055));
    body.add(leg);
    legs.push(leg);
  }

  const hips = mesh(new THREE.CapsuleGeometry(0.168, 0.1, 4, 10), pants, 0, 0.92, 0);
  hips.scale.z = 0.72;
  body.add(hips);

  const torso = mesh(new THREE.CapsuleGeometry(0.19, 0.28, 5, 12), shirt, 0, 1.18, 0);
  torso.scale.z = 0.72;
  body.add(torso);
  body.add(mesh(new THREE.BoxGeometry(0.32, 0.035, 0.2), darkMat, 0, 0.9, 0));
  // collar
  for (const s of [-1, 1]) {
    const col = mesh(new THREE.BoxGeometry(0.075, 0.075, 0.025), accent, s * 0.055, 1.475, 0.125);
    col.rotation.z = s * 0.45;
    body.add(col);
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.245, 1.42, 0);
    arm.add(mesh(new THREE.CapsuleGeometry(0.057, 0.26, 4, 9), shirt, side * 0.012, -0.22, 0));
    arm.add(mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.045, 10), shirt, side * 0.012, -0.385, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.06, 9, 7), skin, side * 0.016, -0.455, 0.005));
    arm.rotation.x = -0.2;
    body.add(arm);
    arms.push(arm);
  }

  body.add(mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.13, 10), skinDark, 0, 1.54, 0));

  const head = new THREE.Group();
  head.position.set(0, 1.69, 0);
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.145, 16, 13), skin, 0, 0, 0);
  skull.scale.set(1, 1.08, 0.95);
  head.add(skull);

  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.04, 8, 6), skinDark, side * 0.147, -0.005, 0);
    ear.scale.set(0.55, 1, 0.8);
    head.add(ear);
    const white = mesh(new THREE.SphereGeometry(0.034, 10, 8), eyeWhiteMat, side * 0.056, 0.02, 0.127);
    white.scale.set(0.86, 0.9, 0.5);
    head.add(white);
    const iris = mesh(new THREE.SphereGeometry(0.017, 8, 6), irisMat, side * 0.056, 0.018, 0.148);
    iris.scale.set(1, 1, 0.5);
    head.add(iris);
    const brow = mesh(new THREE.BoxGeometry(0.075, 0.018, 0.022), hairMat, side * 0.058, 0.074, 0.142);
    brow.rotation.z = side * -0.14;
    head.add(brow);
  }
  const nose = mesh(new THREE.SphereGeometry(0.023, 8, 6), skinDark, 0, -0.016, 0.15);
  nose.scale.set(1, 0.95, 1.15);
  head.add(nose);
  head.add(mesh(new THREE.BoxGeometry(0.058, 0.014, 0.02), mouthMat, 0, -0.072, 0.138));
  head.add(mesh(new THREE.BoxGeometry(0.075, 0.04, 0.02), skinDark, 0, -0.108, 0.115));

  addHair(head, look, hairMat);

  if (look.acc === 'glasses') {
    for (const side of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(0.039, 0.006, 6, 16), accent, side * 0.056, 0.02, 0.152);
      ring.scale.set(1, 0.9, 1);
      head.add(ring);
    }
    head.add(mesh(new THREE.BoxGeometry(0.032, 0.008, 0.008), accent, 0, 0.025, 0.152));
  } else if (look.acc === 'earrings') {
    for (const side of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.017, 8, 6), accent, side * 0.154, -0.048, 0.0));
  }

  root.scale.setScalar(look.scale);
  root.userData = {
    head, body, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1],
    look, phase: Math.random() * TAU, armBaseX: -1.05,
  };
  return root;
}

/* ============================================================
   THE BOSS
   ============================================================ */

export function createBoss() {
  const skin = std(0xc99662, 0.74);
  const skinDark = std(0xa97a4e, 0.8);
  const hairMat = std(0x0f0d0c, 0.38, 0.05);
  const stubbleMat = std(0x33271f, 0.95, 0, { transparent: true, opacity: 0.5, depthWrite: false });
  const beardMat = std(0x2a201a, 0.92);
  const suit = std(0x16171b, 0.74);
  const shirt = std(0xe9e3d6, 0.82);
  const gold = std(0xc99b45, 0.3, 0.8);

  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.add(groundShadow(1.85));
  const body = new THREE.Group();
  root.add(body);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, 0.98, 0);
    leg.add(mesh(new THREE.CapsuleGeometry(0.088, 0.58, 5, 10), suit, 0, -0.45, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.185, 0.11, 0.35), shoeMat, 0, -0.9, 0.07));
    body.add(leg);
    legs.push(leg);
  }
  const torso = mesh(new THREE.CapsuleGeometry(0.24, 0.32, 6, 14), suit, 0, 1.34, 0);
  torso.scale.z = 0.74;
  body.add(torso);
  // open shirt, lapels, belt
  body.add(mesh(new THREE.BoxGeometry(0.19, 0.3, 0.035), shirt, 0, 1.55, 0.155));
  body.add(mesh(new THREE.BoxGeometry(0.055, 0.25, 0.035), darkMat, 0, 1.56, 0.178));
  for (const s of [-1, 1]) {
    const lapel = mesh(new THREE.BoxGeometry(0.075, 0.36, 0.045), std(0x24262c, 0.7), s * 0.095, 1.54, 0.168);
    lapel.rotation.z = s * 0.28;
    body.add(lapel);
  }
  body.add(mesh(new THREE.BoxGeometry(0.39, 0.045, 0.26), darkMat, 0, 1.0, 0));
  body.add(mesh(new THREE.BoxGeometry(0.07, 0.055, 0.03), gold, 0, 1.0, 0.15));
  for (const sy of [1.28, 1.4]) body.add(mesh(new THREE.SphereGeometry(0.016, 6, 5), gold, 0.02, sy, 0.183));

  const tagTex = canvasTex(256, 80, (c, w, h) => {
    c.fillStyle = '#f2e3b6'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a87a2a'; c.lineWidth = 9; c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#2b2018'; c.font = 'bold 46px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('MANAGER', w / 2, h / 2 + 3);
  });
  const tag = mesh(new THREE.PlaneGeometry(0.19, 0.062), new THREE.MeshBasicMaterial({ map: tagTex, toneMapped: false }), 0.125, 1.47, 0.195);
  body.add(tag);

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.29, 1.64, 0.01);
    arm.add(mesh(new THREE.CapsuleGeometry(0.07, 0.3, 4, 10), suit, side * 0.02, -0.24, 0));
    arm.add(mesh(new THREE.CylinderGeometry(0.066, 0.07, 0.055, 10), shirt, side * 0.02, -0.43, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), skin, side * 0.028, -0.51, 0.01));
    arm.rotation.x = side < 0 ? -0.75 : 0.05;
    arm.rotation.z = side * -0.08;
    if (side < 0) {
      const clip = new THREE.Group();
      clip.position.set(side * 0.03, -0.64, 0.1);
      clip.rotation.x = 1.02;
      clip.add(mesh(new THREE.BoxGeometry(0.26, 0.35, 0.026), std(0x6b4a2d, 0.7)));
      clip.add(mesh(new THREE.PlaneGeometry(0.215, 0.29), shirt, 0, 0.01, 0.016));
      clip.add(mesh(new THREE.BoxGeometry(0.14, 0.018, 0.012), std(0x8a8a8a, 0.5, 0.4), 0, 0.12, 0.026));
      arm.add(clip);
    }
    body.add(arm);
    arms.push(arm);
  }

  body.add(mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.16, 12), skinDark, 0, 1.84, 0.005));
  const head = new THREE.Group();
  head.position.set(0, 2.01, 0.015);
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.168, 18, 14), skin, 0, 0, 0);
  skull.scale.set(1, 1.08, 0.95);
  head.add(skull);

  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.048, 8, 6), skinDark, side * 0.17, 0.0, 0);
    ear.scale.set(0.55, 1, 0.8);
    head.add(ear);
    const white = mesh(new THREE.SphereGeometry(0.038, 10, 8), eyeWhiteMat, side * 0.064, 0.028, 0.145);
    white.scale.set(0.86, 0.56, 0.45);
    head.add(white);
    const iris = mesh(new THREE.SphereGeometry(0.017, 8, 6), pupilMat, side * 0.062, 0.023, 0.168);
    iris.scale.set(1, 1, 0.5);
    head.add(iris);
    const brow = mesh(new THREE.BoxGeometry(0.09, 0.027, 0.032), hairMat, side * 0.064, 0.086, 0.154);
    brow.rotation.z = side * 0.33;
    head.add(brow);
  }
  const nose = mesh(new THREE.SphereGeometry(0.03, 9, 7), skinDark, 0, -0.015, 0.168);
  nose.scale.set(1, 1, 1.18);
  head.add(nose);
  head.add(mesh(new THREE.BoxGeometry(0.088, 0.017, 0.025), mouthMat, 0, -0.086, 0.158));

  // stubble: lower-face shadow, moustache, chin beard, sideburns
  const shade = mesh(new THREE.SphereGeometry(0.166, 16, 10), stubbleMat, 0, -0.058, 0.004);
  shade.scale.set(1.0, 0.62, 0.94);
  head.add(shade);
  const chinBeard = mesh(new THREE.SphereGeometry(0.062, 10, 8), beardMat, 0, -0.148, 0.122);
  chinBeard.scale.set(1.4, 0.56, 0.5);
  head.add(chinBeard);
  for (const side of [-1, 1]) {
    const stache = mesh(new THREE.BoxGeometry(0.06, 0.021, 0.018), beardMat, side * 0.038, -0.062, 0.166);
    stache.rotation.z = side * 0.18;
    head.add(stache);
    const burn = mesh(new THREE.BoxGeometry(0.032, 0.135, 0.07), hairMat, side * 0.155, 0.015, 0.01);
    head.add(burn);
  }

  // long slicked-back hair: tight crown, swept ridges, long back fall
  const cap = mesh(new THREE.SphereGeometry(0.172, 18, 9, 0, TAU, 0, Math.PI * 0.58), hairMat, 0, 0.035, -0.015);
  cap.rotation.x = -0.28;
  cap.scale.set(1.02, 0.95, 1.03);
  head.add(cap);
  for (const [x, z, rz] of [[-0.075, 0.05, 0.22], [0, 0.075, 0], [0.075, 0.05, -0.22]]) {
    const ridge = mesh(new THREE.CapsuleGeometry(0.022, 0.19, 3, 7), hairMat, x, 0.145, z);
    ridge.rotation.x = 0.95;
    ridge.rotation.z = rz;
    head.add(ridge);
  }
  const fall = mesh(new THREE.CapsuleGeometry(0.092, 0.36, 5, 12), hairMat, 0, -0.19, -0.225);
  fall.scale.set(1.25, 0.95, 0.55);
  head.add(fall);
  const tail = mesh(new THREE.CapsuleGeometry(0.062, 0.3, 5, 12), hairMat, 0, -0.56, -0.245);
  tail.scale.set(1.15, 0.95, 0.52);
  head.add(tail);
  const knot = mesh(new THREE.SphereGeometry(0.06, 10, 8), hairMat, 0, -0.37, -0.235);
  knot.scale.set(1.2, 0.8, 0.6);
  head.add(knot);

  root.userData = {
    head, body, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1], phase: 0,
    armLBase: -0.75, armRBase: 0.05, walkPhase: 0,
  };
  return root;
}

/* ============================================================
   CRAZY CHEF
   ============================================================ */

export function createChef() {
  const skin = std(0xf0c4a2, 0.8);
  const skinDark = std(0xd9a37f, 0.84);
  const coat = std(0xf1ece1, 0.86);
  const apron = std(0x25262b, 0.88);
  const pantsMat = std(0x2a2c33, 0.88);
  const redHair = std(0xc6431f, 0.86);
  const redScarf = std(0xa8231d, 0.8);
  const acneRed = std(0xd65243, 0.62);
  const acnePink = std(0xef9a88, 0.7);
  const acnePale = std(0xf6d3bf, 0.65);

  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.add(groundShadow(1.5));
  const body = new THREE.Group();
  root.add(body);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.095, 0.87, 0);
    leg.add(mesh(new THREE.CapsuleGeometry(0.083, 0.48, 4, 9), pantsMat, 0, -0.37, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.155, 0.09, 0.26), shoeMat, 0, -0.78, 0.05));
    body.add(leg);
    legs.push(leg);
  }
  const torso = mesh(new THREE.CapsuleGeometry(0.235, 0.25, 5, 13), coat, 0, 1.17, 0);
  torso.scale.z = 0.85;
  body.add(torso);
  const belly = mesh(new THREE.SphereGeometry(0.215, 12, 10), coat, 0, 1.08, 0.05);
  belly.scale.set(1.04, 0.9, 0.8);
  body.add(belly);
  // dark waist apron
  const apronFront = mesh(new THREE.BoxGeometry(0.43, 0.5, 0.05), apron, 0, 0.72, 0.195);
  body.add(apronFront);
  body.add(mesh(new THREE.BoxGeometry(0.44, 0.055, 0.055), apron, 0, 0.98, 0.2));
  // double-breasted buttons
  for (const sx of [-0.075, 0.075]) {
    for (const sy of [1.06, 1.18, 1.3, 1.42]) body.add(mesh(new THREE.SphereGeometry(0.019, 7, 5), darkMat, sx, sy, 0.217));
  }
  // red neckerchief
  const necker = mesh(new THREE.TorusGeometry(0.098, 0.032, 6, 14), redScarf, 0, 1.49, 0.02);
  necker.rotation.x = Math.PI / 2;
  body.add(necker);
  const knot = mesh(new THREE.ConeGeometry(0.065, 0.15, 5), redScarf, 0, 1.4, 0.18);
  knot.rotation.x = 0.25;
  body.add(knot);

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.275, 1.4, 0.01);
    arm.add(mesh(new THREE.CapsuleGeometry(0.068, 0.2, 4, 9), coat, side * 0.012, -0.16, 0));
    arm.add(mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.055, 10), std(0xd9d2c3, 0.88), side * 0.012, -0.3, 0));
    arm.add(mesh(new THREE.CapsuleGeometry(0.052, 0.16, 4, 9), skin, side * 0.012, -0.4, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.066, 9, 7), skin, side * 0.015, -0.5, 0.015));
    arm.rotation.x = -0.5;
    arm.rotation.z = side * 0.28;
    body.add(arm);
    arms.push(arm);
  }

  body.add(mesh(new THREE.CylinderGeometry(0.066, 0.078, 0.13, 10), skinDark, 0, 1.52, 0));
  const head = new THREE.Group();
  head.position.set(0, 1.67, 0);
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.15, 16, 13), skin, 0, 0, 0);
  skull.scale.set(1, 1.06, 0.95);
  head.add(skull);

  // short messy red hair
  const cap = mesh(new THREE.SphereGeometry(0.157, 16, 9, 0, TAU, 0, Math.PI * 0.52), redHair, 0, 0.035, -0.012);
  cap.rotation.x = -0.12;
  head.add(cap);
  const tufts = [[-0.09, 0.15, 0.03], [-0.035, 0.165, -0.02], [0.03, 0.17, 0.015], [0.09, 0.15, -0.01], [0, 0.14, -0.09], [-0.07, 0.12, -0.075], [0.075, 0.13, -0.07]];
  for (const [x, y, z] of tufts) {
    const t = mesh(new THREE.ConeGeometry(0.035, 0.085, 6), redHair, x, y, z);
    t.rotation.z = x * -2.2;
    t.rotation.x = z * 2.2;
    head.add(t);
  }
  for (const side of [-1, 1]) head.add(mesh(new THREE.BoxGeometry(0.03, 0.095, 0.065), redHair, side * 0.146, 0.0, 0.015));

  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.042, 8, 6), skinDark, side * 0.15, -0.005, 0);
    ear.scale.set(0.55, 1, 0.8);
    head.add(ear);
  }
  // wide, uneven eyes and eye bags
  const whiteL = mesh(new THREE.SphereGeometry(0.041, 10, 8), eyeWhiteMat, -0.058, 0.035, 0.128);
  whiteL.scale.set(0.95, 1.05, 0.5);
  head.add(whiteL);
  const whiteR = mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeWhiteMat, 0.058, 0.03, 0.13);
  whiteR.scale.set(0.95, 1.0, 0.5);
  head.add(whiteR);
  head.add(mesh(new THREE.SphereGeometry(0.013, 7, 5), pupilMat, -0.052, 0.03, 0.148));
  head.add(mesh(new THREE.SphereGeometry(0.012, 7, 5), pupilMat, 0.063, 0.038, 0.148));
  for (const side of [-1, 1]) {
    const bag = mesh(new THREE.BoxGeometry(0.075, 0.018, 0.02), skinDark, side * 0.058, -0.002, 0.136);
    bag.rotation.z = side * -0.12;
    head.add(bag);
    const brow = mesh(new THREE.BoxGeometry(0.078, 0.02, 0.024), redHair, side * 0.058, 0.095, 0.138);
    brow.rotation.z = side * -0.28;
    head.add(brow);
  }
  const nose = mesh(new THREE.SphereGeometry(0.027, 8, 6), skinDark, 0, -0.015, 0.153);
  nose.scale.set(1, 1.05, 1.15);
  head.add(nose);
  // gaping mouth
  const mouth = mesh(new THREE.SphereGeometry(0.045, 10, 8), mouthMat, 0, -0.088, 0.128);
  mouth.scale.set(1.05, 0.78, 0.45);
  head.add(mouth);
  head.add(mesh(new THREE.BoxGeometry(0.05, 0.013, 0.015), teethMat, 0, -0.061, 0.152));
  const tongue = mesh(new THREE.SphereGeometry(0.025, 8, 6), tongueMat, 0, -0.105, 0.142);
  tongue.scale.set(1.15, 0.55, 0.45);
  head.add(tongue);

  // acne on forehead, cheeks and chin
  const spots = [
    [-0.05, 0.118, 0.115, 0.017, 0], [-0.012, 0.135, 0.108, 0.013, 1], [0.045, 0.122, 0.112, 0.02, 0],
    [0.085, 0.095, 0.102, 0.014, 2], [-0.092, 0.085, 0.1, 0.013, 1], [-0.088, -0.028, 0.108, 0.019, 0],
    [-0.06, -0.058, 0.126, 0.014, 2], [0.078, -0.022, 0.112, 0.017, 0], [0.058, -0.06, 0.124, 0.02, 1],
    [0.102, -0.052, 0.095, 0.013, 2], [-0.024, -0.128, 0.1, 0.016, 0], [0.036, -0.115, 0.108, 0.014, 2],
    [0.022, 0.092, 0.128, 0.012, 0], [-0.116, 0.025, 0.085, 0.013, 1], [0.118, 0.04, 0.08, 0.012, 0],
  ];
  const spotMats = [acneRed, acnePink, acnePale];
  for (const [x, y, z, r, m] of spots) {
    const s = mesh(new THREE.SphereGeometry(r, 8, 6), spotMats[m], x, y, z);
    s.scale.set(1, 1, 0.45);
    head.add(s);
  }

  root.scale.setScalar(0.95);
  root.userData = {
    head, body, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1], phase: Math.random() * TAU,
  };
  return root;
}

/* ============================================================
   FIRST-PERSON BARE FISTS
   ============================================================ */

export function createFistsView() {
  const g = new THREE.Group();
  const skin = std(0xd6a078, 0.72);
  const skinDark = std(0xb98560, 0.78);
  const sleeve = std(0x1b1d24, 0.9);
  const cuffMat = std(0xcfc7b8, 0.85);
  const blood = std(0x7e0c09, 0.35);
  const marks = [];

  function makeArm(side) {
    const arm = new THREE.Group();
    const sl = mesh(new THREE.CapsuleGeometry(0.072, 0.3, 5, 12), sleeve, 0, 0, 0.2);
    sl.rotation.x = Math.PI / 2;
    arm.add(sl);
    const cuff = mesh(new THREE.CylinderGeometry(0.066, 0.07, 0.07, 14), cuffMat, 0, -0.005, 0.03);
    cuff.rotation.x = Math.PI / 2;
    arm.add(cuff);
    const fore = mesh(new THREE.CapsuleGeometry(0.058, 0.17, 5, 12), skin, 0, 0, -0.085);
    fore.rotation.x = Math.PI / 2;
    arm.add(fore);
    const fist = mesh(new THREE.SphereGeometry(0.085, 14, 11), skin, 0, 0, -0.21);
    fist.scale.set(1.0, 0.9, 1.12);
    arm.add(fist);
    for (let i = 0; i < 4; i++) {
      const k = mesh(new THREE.SphereGeometry(0.026, 8, 6), skinDark, -0.052 + i * 0.035, 0.035, -0.283);
      k.scale.set(1, 0.8, 0.9);
      arm.add(k);
    }
    const thumb = mesh(new THREE.SphereGeometry(0.034, 9, 7), skin, -side * 0.078, -0.012, -0.2);
    thumb.scale.set(0.9, 1.15, 1);
    arm.add(thumb);
    const spots = [[0.02, 0.058, -0.27, 0.03], [-0.04, 0.012, -0.288, 0.023], [0.046, -0.02, -0.282, 0.021], [-0.012, 0.07, -0.22, 0.019], [0.0, -0.046, -0.245, 0.026]];
    for (const [x, y, z, r] of spots) {
      const m = mesh(new THREE.SphereGeometry(r, 8, 6), blood, x, y, z);
      m.scale.z = 0.45;
      m.visible = false;
      arm.add(m);
      marks.push(m);
    }
    return arm;
  }

  const left = makeArm(-1);
  const right = makeArm(1);
  left.position.set(-0.31, -0.12, -0.6);
  left.rotation.set(0.12, -0.2, -0.14);
  right.position.set(0.31, -0.12, -0.6);
  right.rotation.set(0.12, 0.2, 0.14);
  g.add(left, right);
  g.userData = {
    left, right, blood: marks,
    leftBase: { pos: left.position.clone(), rot: left.rotation.clone() },
    rightBase: { pos: right.position.clone(), rot: right.rotation.clone() },
  };
  return g;
}

/* ============================================================
   DISHES
   ============================================================ */

const DM = {
  plate: std(0xf2ede2, 0.35),
  plateRim: std(0x9a6a45, 0.5),
  white: std(0xf7f2e8, 0.45),
  dark: std(0x26282d, 0.45),
  ball: std(0xb56a2b, 0.48),
  ballDark: std(0x8a4a1d, 0.5),
  sauce: std(0x4a2410, 0.28),
  mayo: std(0xf3e6c4, 0.45),
  honey: std(0xf0b02e, 0.28),
  teriyaki: std(0x9a471a, 0.26),
  bonito: std(0xdfa07a, 0.82),
  seaweed: std(0x214a26, 0.8),
  redSauce: std(0xb0361a, 0.3),
  chunk: std(0xc8491c, 0.42),
  nugget: std(0xd6983a, 0.78),
  sesame: std(0xf3e4bd, 0.6),
  shrimp: std(0xe0a13c, 0.82),
  shrimpTail: std(0xd0452c, 0.6),
  sauceBrown: std(0x5a2c16, 0.3),
  cup: std(0x20282b, 0.5),
  cupRim: std(0xb8b0a4, 0.45),
  cupRed: std(0x3a2220, 0.5),
  green: std(0x4c8f3c, 0.82),
  greenLight: std(0x74ad4c, 0.82),
  kimchi: std(0xd5482a, 0.6),
  kimchiLight: std(0xea6d38, 0.6),
  misoBowl: std(0x7a1c16, 0.36),
  broth: std(0x5f351c, 0.28),
  tofu: std(0xf1e6c8, 0.55),
  scallion: std(0x4f9a3a, 0.7),
};

export function createDishModel(dishId, garnishes = []) {
  const g = new THREE.Group();
  if (dishId === 'takoyaki') {
    g.add(disc(0.085, 0.012, DM.plate, 0, 0.006, 0, 24));
    g.add(disc(0.07, 0.003, DM.plateRim, 0, 0.013, 0, 24));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.35;
      const x = Math.cos(a) * 0.034, z = Math.sin(a) * 0.034;
      g.add(mesh(new THREE.SphereGeometry(0.026, 9, 7), DM.ball, x, 0.037, z));
      const sauce = mesh(new THREE.SphereGeometry(0.016, 7, 5), DM.sauce, x, 0.058, z);
      sauce.scale.set(1.1, 0.28, 1.0);
      g.add(sauce);
    }
    for (const [x, z, ry] of [[-0.025, 0.01, 0.5], [0.024, -0.018, -0.5]]) {
      const drizzle = mesh(new THREE.BoxGeometry(0.007, 0.004, 0.105), DM.mayo, x, 0.062, z);
      drizzle.rotation.y = ry;
      g.add(drizzle);
    }
    if (garnishes.includes('honey')) {
      for (const [x, z] of [[-0.035, -0.025], [0.03, 0.03], [0.035, -0.03], [-0.02, 0.035]]) {
        const d = mesh(new THREE.SphereGeometry(0.014, 7, 5), DM.honey, x, 0.063, z);
        d.scale.set(1.2, 0.3, 0.8);
        g.add(d);
      }
    }
    if (garnishes.includes('teriyaki')) {
      for (const [x, z, ry] of [[-0.035, 0.025, 0.9], [0.035, 0.018, -0.7], [0.0, -0.04, 0.2]]) {
        const r = mesh(new THREE.BoxGeometry(0.018, 0.006, 0.075), DM.teriyaki, x, 0.065, z);
        r.rotation.y = ry;
        g.add(r);
      }
    }
    if (garnishes.includes('bonito')) {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.1 + 0.7, rr = 0.012 + (i % 3) * 0.02;
        const flake = mesh(new THREE.BoxGeometry(0.026, 0.004, 0.032), DM.bonito, Math.cos(a) * rr, 0.069 + (i % 2) * 0.004, Math.sin(a) * rr);
        flake.rotation.set(0.2, a * 2.3, 0.25);
        g.add(flake);
      }
    }
    if (garnishes.includes('seaweed')) {
      for (let i = 0; i < 7; i++) {
        const a = i * 1.7 + 0.2, rr = 0.018 + (i % 3) * 0.02;
        const strip = mesh(new THREE.BoxGeometry(0.008, 0.02, 0.026), DM.seaweed, Math.cos(a) * rr, 0.064, Math.sin(a) * rr);
        strip.rotation.set(0.25, a, 0.3);
        g.add(strip);
      }
    }
  } else if (dishId === 'general') {
    g.add(disc(0.086, 0.02, DM.white, 0, 0.01, 0, 24));
    g.add(disc(0.074, 0.006, DM.redSauce, 0, 0.021, 0, 24));
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399 + 0.4, rr = i === 0 ? 0 : 0.018 + (i % 4) * 0.014;
      g.add(mesh(new THREE.SphereGeometry(0.019, 8, 6), DM.chunk, Math.cos(a) * rr, 0.036 + (i % 2) * 0.006, Math.sin(a) * rr));
    }
    for (let i = 0; i < 24; i++) {
      const a = i * 2.399, rr = 0.008 + ((i * 7) % 55) / 1000;
      g.add(mesh(new THREE.SphereGeometry(0.0045, 5, 4), DM.sesame, Math.cos(a) * rr, 0.059, Math.sin(a) * rr));
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + 0.3;
      const sc = mesh(new THREE.BoxGeometry(0.02, 0.006, 0.008), DM.scallion, Math.cos(a) * 0.045, 0.052, Math.sin(a) * 0.045);
      sc.rotation.y = a;
      g.add(sc);
    }
  } else if (dishId === 'popcorn') {
    g.add(mesh(new THREE.BoxGeometry(0.145, 0.03, 0.095), std(0xe9dfca, 0.9), 0, 0.015, 0));
    for (const z of [-0.032, 0.028]) g.add(mesh(new THREE.BoxGeometry(0.15, 0.032, 0.012), std(0xb73224, 0.85), 0, 0.018, z));
    const pts = [[-0.045, -0.025], [-0.015, -0.028], [0.02, -0.025], [0.048, -0.02], [-0.035, 0.0], [0.0, 0.0], [0.035, 0.002], [-0.048, 0.026], [-0.012, 0.028], [0.022, 0.026], [0.048, 0.03], [0.008, 0.01]];
    for (const [x, z] of pts) g.add(mesh(new THREE.SphereGeometry(0.019, 8, 6), DM.nugget, x, 0.042 + ((x * 100) % 7) * 0.001, z));
    for (const [x, z] of [[-0.03, -0.01], [0.01, 0.018], [0.035, -0.015], [-0.005, -0.028], [0.046, 0.01]]) {
      const d = mesh(new THREE.SphereGeometry(0.016, 7, 5), DM.honey, x, 0.058, z);
      d.scale.set(1.2, 0.35, 0.9);
      g.add(d);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.9;
      g.add(mesh(new THREE.SphereGeometry(0.006, 5, 4), DM.sesame, Math.cos(a) * 0.036, 0.066, Math.sin(a) * 0.022));
    }
  } else if (dishId === 'tempura') {
    const pl = disc(0.082, 0.012, DM.plate, 0, 0.006, 0, 24);
    pl.scale.x = 1.14; pl.scale.z = 0.85;
    g.add(pl);
    for (let i = 0; i < 3; i++) {
      const a = -0.42 + i * 0.42;
      const shrimp = new THREE.Group();
      shrimp.position.set(-0.03 + i * 0.012, 0.032, -0.03 + i * 0.03);
      shrimp.rotation.y = a;
      const bodyMesh = mesh(new THREE.CapsuleGeometry(0.016, 0.065, 4, 8), DM.shrimp, 0, 0, 0);
      bodyMesh.rotation.z = Math.PI / 2;
      shrimp.add(bodyMesh);
      const tail = mesh(new THREE.ConeGeometry(0.019, 0.036, 7), DM.shrimpTail, -0.064, 0, 0);
      tail.rotation.z = -Math.PI / 2;
      shrimp.add(tail);
      g.add(shrimp);
    }
    // tempura sauce container
    g.add(disc(0.027, 0.028, DM.dark, 0.052, 0.026, -0.02, 16));
    g.add(disc(0.021, 0.006, DM.sauceBrown, 0.052, 0.04, -0.02, 16));
    g.add(disc(0.028, 0.004, DM.cupRim, 0.052, 0.041, -0.02, 16));
  } else if (dishId === 'seaweed') {
    g.add(disc(0.04, 0.045, DM.cup, 0, 0.023, 0, 18));
    g.add(disc(0.043, 0.007, DM.cupRim, 0, 0.047, 0, 18));
    g.add(disc(0.034, 0.006, DM.green, 0, 0.046, 0, 16));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.3, rr = 0.012 + (i % 3) * 0.008;
      const strand = mesh(new THREE.BoxGeometry(0.011, 0.052, 0.013), i % 3 ? DM.green : DM.greenLight, Math.cos(a) * rr, 0.07, Math.sin(a) * rr);
      strand.rotation.set((i % 2 ? 0.4 : -0.3), a, (i % 3 - 1) * 0.3);
      g.add(strand);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.8;
      g.add(mesh(new THREE.SphereGeometry(0.005, 5, 4), DM.sesame, Math.cos(a) * 0.02, 0.086, Math.sin(a) * 0.02));
    }
    g.add(mesh(new THREE.BoxGeometry(0.008, 0.006, 0.04), std(0xe58a34, 0.7), 0.02, 0.062, 0.008));
  } else if (dishId === 'kimchi') {
    g.add(disc(0.04, 0.045, DM.cupRed, 0, 0.023, 0, 18));
    g.add(disc(0.043, 0.007, DM.cupRim, 0, 0.047, 0, 18));
    g.add(disc(0.034, 0.006, DM.kimchi, 0, 0.046, 0, 16));
    for (let i = 0; i < 10; i++) {
      const a = i * 2.15, rr = 0.01 + (i % 4) * 0.007;
      const leaf = mesh(new THREE.BoxGeometry(0.017, 0.048, 0.012), i % 2 ? DM.kimchi : DM.kimchiLight, Math.cos(a) * rr, 0.067, Math.sin(a) * rr);
      leaf.rotation.set((i % 3 - 1) * 0.4, a * 1.7, (i % 2 ? 0.3 : -0.25));
      g.add(leaf);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + 0.5;
      g.add(mesh(new THREE.SphereGeometry(0.005, 5, 4), std(0x9c1f14, 0.6), Math.cos(a) * 0.022, 0.075, Math.sin(a) * 0.022));
    }
    g.add(mesh(new THREE.BoxGeometry(0.008, 0.006, 0.03), DM.scallion, -0.014, 0.07, 0.016));
  } else if (dishId === 'miso') {
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.05, 22), DM.misoBowl, 0, 0.025, 0));
    const rimRing = mesh(new THREE.TorusGeometry(0.068, 0.007, 6, 22), DM.cupRim, 0, 0.051, 0);
    rimRing.rotation.x = Math.PI / 2;
    g.add(rimRing);
    g.add(disc(0.061, 0.005, DM.broth, 0, 0.047, 0, 20));
    for (const [x, z] of [[-0.022, -0.012], [0.018, 0.008], [-0.004, 0.026], [0.024, -0.024]]) {
      const tofu = mesh(new THREE.BoxGeometry(0.02, 0.013, 0.02), DM.tofu, x, 0.055, z);
      tofu.rotation.y = x * 8;
      g.add(tofu);
    }
    for (const [x, z] of [[0.0, -0.028], [-0.032, 0.018], [0.034, 0.022], [0.006, 0.006], [-0.014, -0.004]]) {
      const sc = mesh(new THREE.TorusGeometry(0.007, 0.0028, 4, 8), DM.scallion, x, 0.054, z);
      sc.rotation.x = Math.PI / 2;
      g.add(sc);
    }
  }

  g.userData = { dishId, garnishes: [...garnishes] };
  return g;
}

/* ============================================================
   NINE-PLATE PLATTER VIEWMODEL
   ============================================================ */

export function createPlatterView() {
  const g = new THREE.Group();
  const dark = std(0x1f2126, 0.5, 0.45);
  const rim = std(0x8c9199, 0.32, 0.8);
  const mat = std(0x5b211b, 0.8);
  const slotMat = std(0x2a1512, 0.7);

  const lower = disc(0.435, 0.022, dark, 0, -0.018, 0, 48);
  lower.scale.z = 0.68;
  g.add(lower);
  const tray = disc(0.42, 0.024, rim, 0, 0, 0, 48);
  tray.scale.z = 0.68;
  g.add(tray);
  const matDisc = disc(0.385, 0.008, mat, 0, 0.014, 0, 48);
  matDisc.scale.z = 0.66;
  g.add(matDisc);
  for (const side of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.032, 0.15), dark, side * 0.455, 0.002, 0));
    const grip = mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 10), rim, side * 0.495, 0.002, 0);
    grip.rotation.x = Math.PI / 2;
    g.add(grip);
  }
  const slots = [];
  for (const z of [-0.155, 0, 0.155]) {
    for (const x of [-0.235, 0, 0.235]) {
      g.add(disc(0.052, 0.005, slotMat, x, 0.021, z, 20));
      slots.push(new THREE.Vector3(x, 0.027, z));
    }
  }
  g.userData = { slots };
  return g;
}

