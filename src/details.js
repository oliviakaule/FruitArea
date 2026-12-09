// Ekstra detaljer: buede glastårne, kupler, broer, buskede træer, margueritter, vand med krusninger, skyer og fly.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- Glastårne ----------
function facadeTexture(tint) {
  return canvasTexture(256, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, h, w * 0.3, 0);
    grd.addColorStop(0, tint[0]); grd.addColorStop(0.55, tint[1]); grd.addColorStop(1, '#f2fbff');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // vinduesrækker og lodrette sprosser
    for (let y = 0; y < h; y += 10) { g.fillStyle = 'rgba(20,70,140,0.28)'; g.fillRect(0, y, w, 2); }
    for (let x = 0; x < w; x += 24) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x, 0, 2, h); }
    // skrå lysrefleks
    g.globalCompositeOperation = 'lighter';
    const s = g.createLinearGradient(0, 0, w, h * 0.4);
    s.addColorStop(0.35, 'rgba(255,255,255,0)'); s.addColorStop(0.5, 'rgba(255,255,255,0.35)'); s.addColorStop(0.62, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  });
}
const tints = [['#1c6fd8', '#6cc4ff'], ['#2a86e0', '#9fe0ff'], ['#1557b8', '#5fb8f5'], ['#2a9ad0', '#b5f0ff']];
const facades = tints.map(facadeTexture);

function towerGeometry(kind, r, h) {
  if (kind === 'taper') return new THREE.CylinderGeometry(r * 0.55, r, h, 32, 8);
  if (kind === 'round') return new THREE.CylinderGeometry(r, r, h, 32, 8);
  if (kind === 'ellipse') { const g = new THREE.CylinderGeometry(r, r, h, 32, 8); g.scale(1, 1, 0.6); return g; }
  // 'curve': buet profil som et sejl
  const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(r * (1 - 0.65 * t * t) + 0.01, t * h - h / 2)); }
  return new THREE.LatheGeometry(pts, 36);
}

function makeTower(kind, r, h, white) {
  const tex = pick(facades).clone(); tex.needsUpdate = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(Math.max(1, Math.round(r / 3)), h / 40);
  const mat = new THREE.MeshPhysicalMaterial({ map: tex, metalness: 0.35, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 });
  const t = new THREE.Group();
  const body = new THREE.Mesh(towerGeometry(kind, r, h), mat);
  body.position.y = h / 2; body.castShadow = true;
  t.add(body);
  for (let b = 1; b < 4; b++) if (Math.random() < 0.6) {
    const y = (h * b) / 4, rr = kind === 'taper' ? r * (1 - 0.45 * b / 4) : kind === 'curve' ? r * (1 - 0.65 * (b / 4) ** 2) : r;
    const band = new THREE.Mesh(new THREE.TorusGeometry(rr * 1.01, 0.25, 6, 40), white);
    band.rotation.x = Math.PI / 2; band.position.y = y; if (kind === 'ellipse') band.scale.set(1, 0.6, 1);
    t.add(band);
  }
  if (Math.random() < 0.5) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.5, rand(10, 22), 12), white);
    spire.position.y = h + 6; t.add(spire);
  }
  // indgang: glasdør og lille baldakin
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3, 0.3), new THREE.MeshPhysicalMaterial({ color: 0x9fdcff, roughness: 0.02, metalness: 0.5, clearcoat: 1 }));
  door.position.set(0, 1.5, (kind === 'ellipse' ? r * 0.6 : r) + 0.05);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 2), white);
  canopy.position.set(0, 3.3, (kind === 'ellipse' ? r * 0.6 : r) + 0.8);
  t.add(door, canopy);
  return t;
}

// Glasbyen: tårne man kan gå imellem, kupler, springvand og gangbroer
export function addDistrict(scene, city, groundAt) {
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf7fcff, roughness: 0.15, clearcoat: 1 });
  const domeMat = new THREE.MeshPhysicalMaterial({ color: 0xcff0ff, transmission: 0.85, thickness: 0.5, roughness: 0.02, clearcoat: 1, transparent: true });
  const colliders = [], towers = [];
  const place = (x, z, r, h, kind) => {
    const t = makeTower(kind, r, h, white);
    t.position.set(x, groundAt(x, z) - 0.2, z);
    t.lookAt(city.x, t.position.y, city.z);
    scene.add(t);
    colliders.push({ x, z, r: kind === 'ellipse' ? r * 0.8 : r });
    towers.push({ x, z, r, kind, obj: t });
    return t;
  };
  place(city.x, city.z - 6, 9, 140, 'curve'); // det store midtertårn
  [[24, 6], [44, 9], [60, 11]].forEach(([rad, n], ring) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.4;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.35) continue; // gade mod syd (mod stien)
      const x = city.x + Math.cos(a) * rad, z = city.z + Math.sin(a) * rad;
      place(x, z, rand(3.5, 6), rand(35, 95) * (1.2 - ring * 0.2), pick(['taper', 'round', 'ellipse', 'curve', 'curve']));
    }
  });
  // springvand på pladsen
  const fx = city.x, fz = city.z + 14, fy = groundAt(fx, fz);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, 0.8, 48), white); basin.position.set(fx, fy + 0.4, fz);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.1, 48), new THREE.MeshPhysicalMaterial({ color: 0x40b8ff, roughness: 0, clearcoat: 1, emissive: 0x0a62c0, emissiveIntensity: 0.3 }));
  pool.position.set(fx, fy + 0.8, fz);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.5, 5, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, transmission: 0.7, transparent: true, opacity: 0.7, roughness: 0 }));
  jet.position.set(fx, fy + 3.3, fz);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 16), domeMat); orb.position.set(fx, fy + 6.3, fz);
  scene.add(basin, pool, jet, orb);
  colliders.push({ x: fx, z: fz, r: 5.4 });
  // glaskupler
  [[-52, 52], [54, 50], [-72, -22], [72, -26]].forEach(([dx, dz]) => {
    const x = city.x + dx, z = city.z + dz, r = rand(5, 7);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.position.set(x, groundAt(x, z) - 0.1, z);
    scene.add(dome);
    colliders.push({ x, z, r });
  });
  // gangbroer i luften mellem ringene
  const tubeMat = new THREE.MeshPhysicalMaterial({ color: 0xe8f8ff, transmission: 0.6, roughness: 0.05, clearcoat: 1, transparent: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const p1 = new THREE.Vector3(city.x + Math.cos(a) * 24, 22, city.z + Math.sin(a) * 24);
    const p2 = new THREE.Vector3(city.x + Math.cos(a + 0.5) * 44, 30, city.z + Math.sin(a + 0.5) * 44);
    const mid = p1.clone().lerp(p2, 0.5); mid.y += 8;
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p1, mid, p2), 30, 0.9, 10), tubeMat));
  }
  // lygtepæle med lysende kugler langs pladsen
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 4, 8), lampGeo = new THREE.SphereGeometry(0.35, 16, 8);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xcff4ff, emissiveIntensity: 1.5 });
  for (let i = 0; i < 40; i++) {
    const rr = i % 2 ? 30.6 : 38.4, a = (Math.floor(i / 2) / 20) * Math.PI * 2 + (i % 2) * 0.08;
    const x = city.x + Math.cos(a) * rr, z = city.z + Math.sin(a) * rr, y = groundAt(x, z);
    const pole = new THREE.Mesh(poleGeo, white); pole.position.set(x, y + 2, z);
    const lamp = new THREE.Mesh(lampGeo, lampMat); lamp.position.set(x, y + 4.2, z);
    scene.add(pole, lamp);
  }
  return { colliders, towers };
}

// Fjern skyline langt ude
export function addFarSkyline(scene) {
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf7fcff, roughness: 0.15, clearcoat: 1 });
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + rand(-0.05, 0.05), r = rand(320, 380);
    const t = makeTower(pick(['taper', 'round', 'curve']), rand(6, 11), rand(40, 110), white);
    t.position.set(Math.cos(a) * r, 7, Math.sin(a) * r);
    scene.add(t);
  }
}

// ---------- Buskede træer (instanserede, så der kan være mange) ----------
function treeVariant() {
  const greens = [0x3fbf2a, 0x5ad43a, 0x7fe24f, 0x2fa52a].map((c) => new THREE.Color(c));
  const trunkParts = [new THREE.CylinderGeometry(0.18, 0.32, 2.4, 8).translate(0, 1.2, 0)];
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2;
    const br = new THREE.CylinderGeometry(0.06, 0.12, 1.2, 6);
    br.rotateX(Math.sin(a) * 0.7); br.rotateZ(-Math.cos(a) * 0.7); br.translate(Math.cos(a) * 0.35, 2.3, Math.sin(a) * 0.35);
    trunkParts.push(br);
  }
  const crownParts = [];
  for (let k = 0; k < 18; k++) {
    const g = new THREE.IcosahedronGeometry(rand(0.45, 0.75), 1);
    const a = Math.random() * Math.PI * 2, d = rand(0, 1.4);
    g.translate(Math.cos(a) * d, 3 + rand(-0.5, 1.3) - d * 0.3, Math.sin(a) * d);
    const col = pick(greens), arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) arr.set([col.r, col.g, col.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    crownParts.push(g);
  }
  return { trunk: mergeGeometries(trunkParts), crown: mergeGeometries(crownParts) };
}
export function addTrees(scene, spots) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.8 });
  const crownMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0xd9ffb0) });
  const variants = [treeVariant(), treeVariant(), treeVariant()];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  variants.forEach((v, vi) => {
    const mine = spots.filter((_, i) => i % 3 === vi);
    const tr = new THREE.InstancedMesh(v.trunk, trunkMat, mine.length), cr = new THREE.InstancedMesh(v.crown, crownMat, mine.length);
    tr.castShadow = cr.castShadow = true;
    mine.forEach(([x, y, z, sc], i) => {
      m.compose(p.set(x, y - 0.1, z), q.setFromAxisAngle(up, rand(0, 6.28)), s.set(sc * 1.25, sc * 1.75, sc * 1.25));
      tr.setMatrixAt(i, m); cr.setMatrixAt(i, m);
    });
    scene.add(tr, cr);
  });
}

// ---------- Blomster og græs ----------
function daisyGeometry() {
  const parts = [];
  for (let i = 0; i < 10; i++) {
    const p = new THREE.SphereGeometry(0.06, 6, 4);
    p.scale(1, 0.25, 2.2);
    p.translate(0, 0, 0.13);
    p.rotateY((i / 10) * Math.PI * 2);
    parts.push(p);
  }
  return mergeGeometries(parts);
}
export function addFlowers(scene, spots) {
  const dand = spots.filter((_, i) => i % 3 === 0), dais = spots.filter((_, i) => i % 3 === 1);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.14, 1),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: 1, sheenColor: new THREE.Color(0xffffff), transparent: true, opacity: 0.92 }), dand.length);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.025, 1, 5), new THREE.MeshStandardMaterial({ color: 0x5cbf3a }), dand.length);
  dand.forEach(([x, y, z], i) => {
    const h = rand(0.35, 0.75);
    m.compose(p.set(x, y + h / 2, z), q.identity(), s.set(1, h, 1)); stem.setMatrixAt(i, m);
    m.compose(p.set(x, y + h, z), q.identity(), s.setScalar(rand(0.8, 1.2))); puff.setMatrixAt(i, m);
  });
  const petals = new THREE.InstancedMesh(daisyGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), dais.length);
  const centers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffc81e, emissive: 0x804000, emissiveIntensity: 0.2 }), dais.length);
  dais.forEach(([x, y, z], i) => {
    const h = rand(0.15, 0.35);
    q.setFromEuler(e.set(rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3)));
    m.compose(p.set(x, y + h, z), q, s.setScalar(rand(0.9, 1.4))); petals.setMatrixAt(i, m);
    m.compose(p.set(x, y + h + 0.02, z), q, s.set(1, 0.6, 1)); centers.setMatrixAt(i, m);
  });
  const bladeCount = spots.length * 2;
  const blade = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.6, 3), new THREE.MeshStandardMaterial({ roughness: 0.6 }), bladeCount);
  const col = new THREE.Color();
  for (let i = 0; i < bladeCount; i++) {
    const [x, y, z] = spots[i % spots.length];
    q.setFromEuler(e.set(rand(-0.35, 0.35), rand(0, 6), rand(-0.35, 0.35)));
    const h = rand(0.5, 1.3);
    m.compose(p.set(x + rand(-0.5, 0.5), y + 0.3 * h - 0.05, z + rand(-0.5, 0.5)), q, s.set(1, h, 1));
    blade.setMatrixAt(i, m);
    blade.setColorAt(i, col.setHSL(rand(0.25, 0.33), rand(0.7, 0.9), rand(0.22, 0.38)));
  }
  blade.userData.lowHide = true;
  scene.add(puff, stem, petals, centers, blade);
}

// Store bobler der hviler i græsset
export function addRestingBubbles(scene, spots) {
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.1, roughness: 0, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.25, transparent: true });
  spots.forEach(([x, y, z]) => {
    const r = rand(0.7, 1.6);
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), bubbleMat);
    b.position.set(x, y + r * 0.85, z);
    scene.add(b);
  });
}

// Svævende øer højt oppe (pynt)
export function addSkyIslands(scene) {
  const grass = new THREE.MeshStandardMaterial({ color: 0x34b018, roughness: 0.5 });
  const dirt = new THREE.MeshStandardMaterial({ color: 0xc9a56b, roughness: 0.9 });
  const isl = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(), r = rand(5, 10);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, 1, 40), grass);
    const base = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * 1.3, 40), dirt);
    base.rotation.x = Math.PI; base.position.y = -0.5 - r * 0.65;
    g.add(top, base);
    const a = (i / 7) * Math.PI * 2;
    g.position.set(Math.cos(a) * rand(60, 160), rand(35, 60), Math.sin(a) * rand(60, 160));
    g.userData.base = g.position.y;
    scene.add(g); isl.push(g);
  }
  return (dt, t) => isl.forEach((g, i) => { g.position.y = g.userData.base + Math.sin(t * 0.3 + i) * 1.2; });
}

// ---------- Vand med krusninger ----------
export function waterMaterial() {
  const normal = canvasTexture(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    const hgt = (x, y) => Math.sin(x * 0.18) * Math.cos(y * 0.13) + Math.sin((x + y) * 0.09) * 0.7 + Math.cos((x - y * 0.6) * 0.21) * 0.4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1);
      const n = new THREE.Vector3(-dx, -dy, 2).normalize();
      const o = (y * w + x) * 4;
      img.data[o] = (n.x * 0.5 + 0.5) * 255; img.data[o + 1] = (n.y * 0.5 + 0.5) * 255; img.data[o + 2] = (n.z * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(160, 160);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x18b8ff, emissive: 0x0a7ad0, emissiveIntensity: 0.3, roughness: 0.03, metalness: 0.1,
    clearcoat: 1, clearcoatRoughness: 0.02, normalMap: normal, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.9, transparent: true, opacity: 0.72, depthWrite: false });
  return { mat, update: (dt) => { normal.offset.x += dt * 0.01; normal.offset.y += dt * 0.006; } };
}

// ---------- Bløde skyer og fly ----------
export function addCloudsAndPlane(scene) {
  const tex = canvasTexture(256, 128, (g, w, h) => {
    for (let i = 0; i < 26; i++) {
      const x = rand(w * 0.15, w * 0.85), y = rand(h * 0.35, h * 0.75), r = rand(18, 42);
      const grd = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.6, 'rgba(250,253,255,0.85)'); grd.addColorStop(1, 'rgba(225,240,255,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
  const clouds = [];
  for (let i = 0; i < 22; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: rand(0.8, 1) }));
    const a = rand(0, Math.PI * 2), r = rand(170, 260);
    s.position.set(Math.cos(a) * r, rand(60, 130), Math.sin(a) * r);
    const sc = rand(50, 90); s.scale.set(sc, sc / 2, 1);
    s.userData.dyn = true; scene.add(s); clouds.push(s);
  }
  const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1 });
  const plane = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 6, 6, 12), white); body.rotation.z = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 8), white);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1, 1.6, 0.12), white); tail.position.set(-3, 0.8, 0);
  plane.add(body, wing, tail);
  const trailTex = canvasTexture(256, 16, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(255,255,255,0.8)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.8), new THREE.MeshBasicMaterial({ map: trailTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  trail.position.x = -32;
  plane.add(trail);
  plane.userData.dyn = true;
  scene.add(plane);
  return (dt, t) => {
    clouds.forEach((c) => c.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, dt * 0.004));
    const a = t * 0.03;
    plane.position.set(Math.cos(a) * 180, 110, Math.sin(a) * 180);
    plane.rotation.y = -a - Math.PI / 2; plane.rotation.x = 0.15;
  };
}
