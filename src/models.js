import * as THREE from 'three';

const TAU = Math.PI * 2;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const shadowTex = canvasTex(128, 128, (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,.62)');
  g.addColorStop(0.55, 'rgba(0,0,0,.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
});
const shadowGeo = new THREE.PlaneGeometry(1, 1);

function groundShadow(size, opacity = 0.7) {
  const m = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.scale.set(size, size, 1);
  return m;
}

function std(color, rough = 0.72, metal = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/* ============================================================
   GREMLINS
   ============================================================ */

const GREMLIN_LOOKS = [
  { hoodie: 0xd87b1f, hoodDark: 0x8c4b10, pants: 0x262d48, skin: 0x78b93c, hair: 0x3b2416, acc: 'cap', accColor: 0x265f86, scale: 1.0 },
  { hoodie: 0x6a55b8, hoodDark: 0x43347c, pants: 0x2b2b32, skin: 0x8fcc4a, hair: 0xdfa03a, acc: 'mohawk', accColor: 0x2a76b8, scale: 0.94 },
  { hoodie: 0x2a9a95, hoodDark: 0x1c6764, pants: 0x3d3230, skin: 0x6cab35, hair: 0x1f1b1a, acc: 'beanie', accColor: 0xc2452c, scale: 1.05 },
  { hoodie: 0xc43b52, hoodDark: 0x822435, pants: 0x2f3f5d, skin: 0x9ad356, hair: 0xe0ddc9, acc: 'none', accColor: 0x000000, scale: 0.97 },
  { hoodie: 0x4f8f2d, hoodDark: 0x315c1c, pants: 0x453b37, skin: 0x7dbd42, hair: 0x6b3a1e, acc: 'cap', accColor: 0xa63a2a, scale: 1.08 },
  { hoodie: 0xd9a41f, hoodDark: 0x8d6911, pants: 0x283349, skin: 0x8bc94c, hair: 0x25201d, acc: 'mohawk', accColor: 0xdc3d2d, scale: 0.93 },
  { hoodie: 0x3273c4, hoodDark: 0x1f4982, pants: 0x3a2f2f, skin: 0x73b43a, hair: 0x4a2a15, acc: 'beanie', accColor: 0xdf9d2e, scale: 1.02 },
  { hoodie: 0x9a4fbe, hoodDark: 0x62327b, pants: 0x273140, skin: 0x96d054, hair: 0xe7c74a, acc: 'none', accColor: 0x000000, scale: 0.96 },
  { hoodie: 0xd95d28, hoodDark: 0x8b3a16, pants: 0x2a2d46, skin: 0x7fc142, hair: 0x2d2520, acc: 'cap', accColor: 0x3c8a42, scale: 1.06 },
  { hoodie: 0x2d8c6c, hoodDark: 0x1d5c47, pants: 0x3b3037, skin: 0x90cc4b, hair: 0x7a4a24, acc: 'mohawk', accColor: 0xf2d14a, scale: 0.99 },
];

const GREMLIN_GEOS = {
  torso: new THREE.CapsuleGeometry(0.21, 0.22, 5, 12),
  hood: new THREE.TorusGeometry(0.19, 0.058, 6, 16),
  head: new THREE.SphereGeometry(0.24, 14, 11),
  ear: new THREE.ConeGeometry(0.085, 0.25, 6),
  eyeWhite: new THREE.SphereGeometry(0.064, 10, 8),
  iris: new THREE.SphereGeometry(0.034, 8, 7),
  pupil: new THREE.SphereGeometry(0.016, 6, 5),
  nose: new THREE.ConeGeometry(0.048, 0.14, 6),
  mouth: new THREE.BoxGeometry(0.16, 0.055, 0.035),
  tooth: new THREE.BoxGeometry(0.028, 0.036, 0.025),
  brow: new THREE.BoxGeometry(0.135, 0.034, 0.035),
  leg: new THREE.CapsuleGeometry(0.075, 0.2, 4, 8),
  shoe: new THREE.BoxGeometry(0.15, 0.085, 0.25),
  arm: new THREE.CapsuleGeometry(0.064, 0.2, 4, 8),
  hand: new THREE.SphereGeometry(0.075, 8, 7),
  shaker: new THREE.CylinderGeometry(0.036, 0.032, 0.12, 10),
  shakerCap: new THREE.CylinderGeometry(0.042, 0.04, 0.038, 10),
  spoonHandle: new THREE.CylinderGeometry(0.014, 0.017, 0.34, 7),
  spoonHead: new THREE.BoxGeometry(0.085, 0.11, 0.025),
  capDome: new THREE.SphereGeometry(0.228, 12, 6, 0, TAU, 0, Math.PI / 2),
  capBrim: new THREE.BoxGeometry(0.28, 0.032, 0.19),
  spike: new THREE.ConeGeometry(0.06, 0.2, 6),
  beanieRim: new THREE.TorusGeometry(0.2, 0.04, 6, 16),
  button: new THREE.SphereGeometry(0.022, 6, 5),
};

const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf5f2df });
const irisMat = new THREE.MeshBasicMaterial({ color: 0xffd84a });
const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0e0c0c });
const toothMat = new THREE.MeshStandardMaterial({ color: 0xf3efd9, roughness: 0.5 });
const mouthMat = new THREE.MeshStandardMaterial({ color: 0x1d0d0f, roughness: 0.8 });
const shakerMat = new THREE.MeshStandardMaterial({ color: 0xf5f1e7, roughness: 0.45 });
const shakerCapMat = new THREE.MeshStandardMaterial({ color: 0xb6bec3, roughness: 0.3, metalness: 0.7 });
const spoonMat = new THREE.MeshStandardMaterial({ color: 0xb98652, roughness: 0.7 });

export function createGremlin(index = 0) {
  const look = GREMLIN_LOOKS[index % GREMLIN_LOOKS.length];
  const hoodMat = std(look.hoodie, 0.86);
  const hoodDark = std(look.hoodDark, 0.88);
  const pantsMat = std(look.pants, 0.88);
  const skinMat = std(look.skin, 0.72);
  const skinDark = std(new THREE.Color(look.skin).multiplyScalar(0.72).getHex(), 0.78);
  const shoeMat = std(0x151416, 0.8);
  const hairMat = std(look.hair, 0.86);
  const accMat = std(look.accColor, 0.72);

  const root = new THREE.Group();
  root.add(groundShadow(1.35, 0.66));

  const body = new THREE.Group();
  root.add(body);

  const torso = mesh(GREMLIN_GEOS.torso, hoodMat, 0, 0.58, 0);
  torso.scale.set(1.04, 1, 0.84);
  body.add(torso);

  // hoodie pocket + drawstrings
  const pocket = mesh(new THREE.BoxGeometry(0.2, 0.1, 0.035), hoodDark, 0, 0.52, 0.175);
  body.add(pocket);
  for (const sx of [-0.055, 0.055]) {
    body.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.12, 6), toothMat, sx, 0.74, 0.185));
  }

  // hood ring behind the head
  const hood = mesh(GREMLIN_GEOS.hood, hoodDark, 0, 1.04, 0.04);
  hood.scale.set(1, 1, 0.8);
  body.add(hood);

  const head = new THREE.Group();
  head.position.set(0, 1.04, 0.015);
  body.add(head);

  const skull = mesh(GREMLIN_GEOS.head, skinMat);
  skull.scale.set(1, 0.96, 0.93);
  head.add(skull);

  for (const side of [-1, 1]) {
    const ear = mesh(GREMLIN_GEOS.ear, skinMat, side * 0.3, 0.04, -0.01);
    ear.rotation.z = -side * Math.PI / 2;
    ear.rotation.y = side * 0.2;
    head.add(ear);
    const earTip = mesh(GREMLIN_GEOS.ear, skinDark, side * 0.345, 0.055, -0.01);
    earTip.scale.setScalar(0.55);
    earTip.rotation.z = -side * Math.PI / 2;
    earTip.rotation.y = side * 0.2;
    head.add(earTip);

    const white = mesh(GREMLIN_GEOS.eyeWhite, eyeWhiteMat, side * 0.09, 0.055, 0.195);
    white.scale.set(1, 1.02, 0.56);
    head.add(white);
    const iris = mesh(GREMLIN_GEOS.iris, irisMat, side * 0.085, 0.052, 0.232);
    iris.scale.z = 0.55;
    head.add(iris);
    const pupil = mesh(GREMLIN_GEOS.pupil, pupilMat, side * 0.083, 0.052, 0.252);
    pupil.scale.z = 0.5;
    head.add(pupil);
    const brow = mesh(GREMLIN_GEOS.brow, hoodDark, side * 0.09, 0.135, 0.213);
    brow.rotation.z = side * 0.38;
    head.add(brow);
  }

  const nose = mesh(GREMLIN_GEOS.nose, skinDark, 0, -0.015, 0.265);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1, 0.9, 0.85);
  head.add(nose);

  const mouth = mesh(GREMLIN_GEOS.mouth, mouthMat, 0, -0.105, 0.208);
  head.add(mouth);
  for (let i = -1; i <= 1; i++) {
    head.add(mesh(GREMLIN_GEOS.tooth, toothMat, i * 0.05, -0.088, 0.228));
  }

  // accessory
  if (look.acc === 'cap') {
    const dome = mesh(GREMLIN_GEOS.capDome, accMat, 0, 0.075, -0.015);
    dome.scale.set(1.03, 0.68, 1.02);
    dome.rotation.x = -0.14;
    head.add(dome);
    const brim = mesh(GREMLIN_GEOS.capBrim, accMat, 0, 0.092, -0.255);
    brim.rotation.x = -0.14;
    head.add(brim);
    const dot = mesh(new THREE.SphereGeometry(0.025, 6, 5), hoodDark, 0, 0.235, -0.02);
    head.add(dot);
  } else if (look.acc === 'beanie') {
    const dome = mesh(GREMLIN_GEOS.capDome, accMat, 0, 0.065, -0.01);
    dome.scale.set(1.02, 0.86, 1.02);
    head.add(dome);
    const rim = mesh(GREMLIN_GEOS.beanieRim, hairMat, 0, 0.085, -0.01);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1, 1, 1.5);
    head.add(rim);
    head.add(mesh(new THREE.SphereGeometry(0.05, 7, 6), toothMat, 0, 0.305, -0.01));
  } else if (look.acc === 'mohawk') {
    for (let i = 0; i < 5; i++) {
      const z = 0.15 - i * 0.085;
      const spike = mesh(GREMLIN_GEOS.spike, accMat, 0, 0.245 - Math.abs(i - 2) * 0.012, z);
      spike.rotation.x = -0.28 + i * 0.14;
      spike.scale.y = 0.8 + (i % 2) * 0.35;
      head.add(spike);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const tuft = mesh(GREMLIN_GEOS.spike, hairMat, (i - 1.5) * 0.07, 0.24, 0.02 + (i % 2) * 0.06);
      tuft.scale.y = 0.6;
      tuft.rotation.z = (i - 1.5) * -0.35;
      head.add(tuft);
    }
  }

  // legs
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.105, 0.4, 0);
    const limb = mesh(GREMLIN_GEOS.leg, pantsMat, 0, -0.14, 0);
    limb.scale.z = 0.9;
    leg.add(limb);
    const shoe = mesh(GREMLIN_GEOS.shoe, shoeMat, 0, -0.33, 0.055);
    leg.add(shoe);
    body.add(leg);
    legs.push(leg);
  }

  // arms
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 0.76, 0.01);
    const limb = mesh(GREMLIN_GEOS.arm, hoodMat, 0, -0.17, 0);
    limb.rotation.z = side * -0.16;
    arm.add(limb);
    const cuff = mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.055, 9), hoodDark, side * 0.035, -0.335, 0);
    arm.add(cuff);
    const hand = mesh(GREMLIN_GEOS.hand, skinMat, side * 0.045, -0.4, 0.01);
    arm.add(hand);
    if (side > 0) {
      // salt shaker in the right hand
      const sh = mesh(GREMLIN_GEOS.shaker, shakerMat, side * 0.065, -0.5, 0.07);
      sh.rotation.x = 0.25;
      arm.add(sh);
      const cap = mesh(GREMLIN_GEOS.shakerCap, shakerCapMat, side * 0.068, -0.56, 0.085);
      cap.rotation.x = 0.25;
      arm.add(cap);
    } else {
      // wooden spoon in the left hand
      const spoon = new THREE.Group();
      spoon.position.set(side * 0.085, -0.48, 0.05);
      spoon.rotation.x = -0.55;
      spoon.rotation.z = 0.12;
      spoon.add(mesh(GREMLIN_GEOS.spoonHandle, spoonMat, 0, 0, 0));
      spoon.add(mesh(GREMLIN_GEOS.spoonHead, spoonMat, 0, -0.215, 0));
      arm.add(spoon);
    }
    body.add(arm);
    arms.push(arm);
  }

  root.scale.setScalar(look.scale);
  root.userData = {
    look,
    body,
    head,
    armL: arms[0],
    armR: arms[1],
    legL: legs[0],
    legR: legs[1],
    phase: Math.random() * TAU,
    baseScale: look.scale,
  };
  return root;
}

/* ============================================================
   THE BOSS
   ============================================================ */

export function createBoss() {
  const skin = std(0xd39a73, 0.76);
  const skinDark = std(0xb57d5c, 0.8);
  const white = std(0xe9e5dc, 0.82);
  const pants = std(0x1e2129, 0.86);
  const shoe = std(0x0f0f11, 0.55);
  const hair = std(0x1b1613, 0.86);
  const apron = std(0x25262b, 0.84);
  const dark = std(0x141416, 0.7);
  const gold = std(0xc99b45, 0.3, 0.8);

  const root = new THREE.Group();
  root.add(groundShadow(2.1, 0.74));
  const body = new THREE.Group();
  root.add(body);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.92, 0);
    const limb = mesh(new THREE.CapsuleGeometry(0.115, 0.55, 5, 10), pants, 0, -0.43, 0);
    limb.scale.z = 0.95;
    leg.add(limb);
    leg.add(mesh(new THREE.BoxGeometry(0.21, 0.11, 0.36), shoe, 0, -0.875, 0.07));
    body.add(leg);
    legs.push(leg);
  }

  // big chef-coat torso and belly
  const torso = mesh(new THREE.CapsuleGeometry(0.34, 0.38, 6, 14), white, 0, 1.3, 0);
  torso.scale.z = 0.78;
  body.add(torso);
  const belly = mesh(new THREE.SphereGeometry(0.31, 14, 11), white, 0, 1.07, 0.06);
  belly.scale.set(1.08, 0.96, 0.8);
  body.add(belly);

  // dark apron + neck strap
  const apronFront = mesh(new THREE.BoxGeometry(0.58, 0.7, 0.055), apron, 0, 1.02, 0.315);
  body.add(apronFront);
  body.add(mesh(new THREE.BoxGeometry(0.5, 0.36, 0.04), apron, 0, 1.48, 0.245));
  body.add(mesh(new THREE.BoxGeometry(0.6, 0.05, 0.07), dark, 0, 1.36, 0.32));
  for (const side of [-1, 1]) {
    const strap = mesh(new THREE.BoxGeometry(0.05, 0.42, 0.04), apron, side * 0.18, 1.72, 0.21);
    strap.rotation.x = -0.25;
    strap.rotation.z = side * 0.16;
    body.add(strap);
  }
  for (const sx of [-0.15, 0.15]) {
    for (const sy of [1.56, 1.42, 1.28]) body.add(mesh(GREMLIN_GEOS.button, gold, sx, sy, 0.3));
  }

  // gold BOSS name tag
  const tagTex = canvasTex(256, 96, (c, w, h) => {
    c.fillStyle = '#f2e3b6'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a87a2a'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = '#2b2018'; c.font = 'bold 62px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('BOSS', w / 2, h / 2 + 3);
  });
  const tag = mesh(new THREE.PlaneGeometry(0.21, 0.08), new THREE.MeshBasicMaterial({ map: tagTex, toneMapped: false }), 0.18, 1.6, 0.305);
  tag.rotation.x = -0.12;
  body.add(tag);

  // arms
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.46, 1.62, 0.02);
    const sleeve = mesh(new THREE.CapsuleGeometry(0.11, 0.28, 5, 10), white, 0, -0.2, 0);
    sleeve.rotation.z = side * -0.14;
    arm.add(sleeve);
    const cuff = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.075, 12), white, side * 0.04, -0.4, 0);
    arm.add(cuff);
    const hand = mesh(new THREE.SphereGeometry(0.098, 10, 8), skin, side * 0.055, -0.49, 0.01);
    arm.add(hand);
    arm.rotation.x = side < 0 ? -0.55 : 0.08;
    if (side < 0) {
      const clip = new THREE.Group();
      clip.position.set(side * 0.06, -0.63, 0.09);
      clip.rotation.x = 1.05;
      clip.rotation.z = 0.2;
      clip.add(mesh(new THREE.BoxGeometry(0.28, 0.38, 0.028), std(0x7a5432, 0.7), 0, 0, 0));
      clip.add(mesh(new THREE.PlaneGeometry(0.235, 0.32), std(0xf2ead8, 0.9), 0, 0.01, 0.016));
      clip.add(mesh(new THREE.BoxGeometry(0.16, 0.02, 0.012), std(0x7d7d7d, 0.5, 0.5), 0, 0.13, 0.026));
      arm.add(clip);
    }
    body.add(arm);
    arms.push(arm);
  }

  // neck + head
  const neck = mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.16, 12), skinDark, 0, 1.82, 0.01);
  body.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 2.01, 0.02);
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.255, 16, 13), skin, 0, 0, 0);
  skull.scale.set(1, 1.08, 0.95);
  head.add(skull);
  const hairCap = mesh(new THREE.SphereGeometry(0.26, 16, 8, 0, TAU, 0, Math.PI * 0.55), hair, 0, 0.035, -0.02);
  hairCap.scale.set(1.02, 0.92, 1.0);
  hairCap.rotation.x = -0.15;
  head.add(hairCap);
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.065, 8, 6), skin, side * 0.255, 0.0, 0.0);
    ear.scale.set(0.55, 1, 0.8);
    head.add(ear);
    const white = mesh(GREMLIN_GEOS.eyeWhite, eyeWhiteMat, side * 0.09, 0.035, 0.215);
    white.scale.set(0.85, 0.8, 0.5);
    head.add(white);
    const pupil = mesh(GREMLIN_GEOS.pupil, pupilMat, side * 0.088, 0.03, 0.25);
    pupil.scale.set(0.95, 0.95, 0.5);
    head.add(pupil);
    const brow = mesh(GREMLIN_GEOS.brow, hair, side * 0.095, 0.105, 0.225);
    brow.scale.set(1.05, 1.25, 1.1);
    brow.rotation.z = side * 0.3;
    head.add(brow);
  }
  const nose = mesh(new THREE.SphereGeometry(0.062, 9, 7), skinDark, 0, -0.02, 0.265);
  nose.scale.set(0.95, 1.05, 1.2);
  head.add(nose);
  for (const side of [-1, 1]) {
    const m = mesh(new THREE.BoxGeometry(0.125, 0.04, 0.05), hair, side * 0.065, -0.115, 0.238);
    m.rotation.z = side * -0.22;
    head.add(m);
  }
  head.add(mesh(new THREE.BoxGeometry(0.15, 0.026, 0.035), mouthMat, 0, -0.175, 0.222));
  const chin = mesh(new THREE.SphereGeometry(0.11, 10, 7), skinDark, 0, -0.235, 0.13);
  chin.scale.set(1.15, 0.6, 0.8);
  head.add(chin);

  root.userData = {
    body, head, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1],
    phase: 0,
  };
  return root;
}

/* ============================================================
   FIRST-PERSON BROOM
   ============================================================ */

export function createBroomView() {
  const g = new THREE.Group();
  const handleMat = std(0xb07a45, 0.62);
  const strawA = std(0xd7b268, 0.92);
  const strawB = std(0xb38a41, 0.94);
  const strawC = std(0x8f6a2a, 0.94);
  const bindMat = std(0x9a2a20, 0.55, 0.1);
  const goldMat = std(0xd0a046, 0.3, 0.85);
  const sleeveMat = std(0x1a1c22, 0.9);
  const skinMat = std(0xc98f68, 0.78);

  const rig = new THREE.Group();
  rig.rotation.z = 0.84;
  rig.rotation.x = -0.34;
  g.add(rig);

  rig.add(mesh(new THREE.CylinderGeometry(0.016, 0.022, 1.25, 10), handleMat, 0, 0.6, 0));
  const binding = mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.15, 12), bindMat, 0, 0.93, 0);
  rig.add(binding);
  rig.add(mesh(new THREE.CylinderGeometry(0.07, 0.066, 0.032, 12), goldMat, 0, 0.985, 0));
  rig.add(mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 12), darkRopeMat(), 0, 0.875, 0));

  const bristles = new THREE.Group();
  bristles.position.y = 1.0;
  rig.add(bristles);
  bristles.add(mesh(new THREE.BoxGeometry(0.27, 0.42, 0.07), strawC, 0, 0.22, 0));
  const mats = [strawA, strawB, strawC];
  for (let i = 0; i < 13; i++) {
    for (const layer of [0, 1]) {
      const t = (i - 6) / 6;
      const b = mesh(new THREE.BoxGeometry(0.036, 0.52 + (i % 3) * 0.035, 0.045), mats[(i + layer) % 3], t * 0.3 + (layer ? 0.012 : 0), 0.27, layer ? 0.04 : -0.04);
      b.rotation.z = -t * 0.21;
      bristles.add(b);
    }
  }
  // ragged straw tips
  for (let i = 0; i < 9; i++) {
    const t = (i - 4) / 4;
    const tip = mesh(new THREE.BoxGeometry(0.025, 0.13, 0.04), mats[i % 3], t * 0.37, 0.555, (i % 2 ? 0.035 : -0.035));
    tip.rotation.z = -t * 0.25;
    bristles.add(tip);
  }

  // gripping hand + sleeve (in camera space)
  const hand = mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat, -0.075, 0.18, -0.06);
  hand.scale.set(1, 1.25, 0.95);
  g.add(hand);
  const dir = new THREE.Vector3(-0.075, 0.18, -0.06).sub(new THREE.Vector3(0.32, -0.3, -0.02));
  const len = dir.length();
  const fore = mesh(new THREE.CapsuleGeometry(0.06, len - 0.12, 5, 9), sleeveMat, 0, 0, 0);
  fore.position.copy(new THREE.Vector3(0.32, -0.3, -0.02).addScaledVector(dir, 0.5));
  fore.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.add(fore);

  return g;
}

function darkRopeMat() {
  return std(0x352619, 0.9);
}

/* ============================================================
   SHOTGUN
   ============================================================ */

export function createShotgunModel() {
  const g = new THREE.Group();
  const steel = std(0x3d444b, 0.32, 0.78);
  const steelDark = std(0x24282e, 0.36, 0.76);
  const wood = std(0x8c5630, 0.56, 0.02);
  const woodDark = std(0x512f1c, 0.66);
  const brass = std(0xc9a14c, 0.28, 0.85);

  for (const x of [-0.027, 0.027]) {
    const barrel = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.8, 14), steel, x, 0.0, -0.36);
    barrel.rotation.x = Math.PI / 2;
    g.add(barrel);
    const muzzle = mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.045, 14), steelDark, x, 0.0, -0.755);
    muzzle.rotation.x = Math.PI / 2;
    g.add(muzzle);
    const bore = mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.008, 12), new THREE.MeshBasicMaterial({ color: 0x030303 }), x, 0.0, -0.78);
    bore.rotation.x = Math.PI / 2;
    g.add(bore);
  }
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.018, 0.7), steelDark, 0, 0.033, -0.36));
  g.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), brass, 0, 0.05, -0.735));

  // fore-end / pump
  g.add(mesh(new THREE.BoxGeometry(0.115, 0.085, 0.26), wood, 0, -0.05, -0.34));
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(0.122, 0.088, 0.012), woodDark, 0, -0.05, -0.44 + i * 0.05));

  // receiver and trigger group
  g.add(mesh(new THREE.BoxGeometry(0.11, 0.11, 0.25), steelDark, 0, -0.01, 0.04));
  g.add(mesh(new THREE.BoxGeometry(0.014, 0.04, 0.095), steel, 0.058, 0.012, 0.02));
  const guard = mesh(new THREE.TorusGeometry(0.042, 0.009, 6, 14, Math.PI), steelDark, 0, -0.075, 0.055);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  g.add(guard);
  const trigger = mesh(new THREE.BoxGeometry(0.012, 0.045, 0.014), brass, 0, -0.09, 0.05);
  trigger.rotation.x = 0.25;
  g.add(trigger);

  // wooden stock + rubber butt
  const stock = mesh(new THREE.BoxGeometry(0.088, 0.115, 0.34), wood, 0, -0.065, 0.3);
  stock.rotation.x = 0.14;
  g.add(stock);
  const stockLow = mesh(new THREE.BoxGeometry(0.075, 0.07, 0.26), woodDark, 0, -0.115, 0.33);
  stockLow.rotation.x = 0.24;
  g.add(stockLow);
  const butt = mesh(new THREE.BoxGeometry(0.095, 0.175, 0.045), steelDark, 0, -0.1, 0.48);
  butt.rotation.x = 0.14;
  g.add(butt);

  return g;
}

export function createMuzzleTexture() {
  return canvasTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 120);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.22, 'rgba(255,224,130,.95)');
    g.addColorStop(0.5, 'rgba(255,130,40,.5)');
    g.addColorStop(1, 'rgba(255,80,10,0)');
    c.fillStyle = g;
    for (let i = 0; i < 9; i++) {
      c.save();
      c.rotate((i / 9) * TAU + 0.22);
      c.beginPath();
      c.moveTo(0, -9);
      c.lineTo(i % 2 ? 112 : 76, 0);
      c.lineTo(0, 9);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, 34, 0, TAU); c.fill();
  });
}

