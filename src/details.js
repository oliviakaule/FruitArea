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

export function addCity(scene) {
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf7fcff, roughness: 0.15, clearcoat: 1 });
  const domeMat = new THREE.MeshPhysicalMaterial({ color: 0xcff0ff, transmission: 0.85, thickness: 0.5, roughness: 0.02, clearcoat: 1, transparent: true });
  const meadow = new THREE.Mesh(new THREE.RingGeometry(105, 300, 96), new THREE.MeshStandardMaterial({ color: 0x45c424, roughness: 0.7 }));
  meadow.rotation.x = -Math.PI / 2; meadow.position.y = -2.92;
  meadow.receiveShadow = true;
  scene.add(meadow);
  const towers = [];
  const clusters = 7;
  for (let c = 0; c < clusters; c++) {
    const ca = (c / clusters) * Math.PI * 2 + rand(-0.2, 0.2), cr = rand(140, 170);
    const cx = Math.cos(ca) * cr, cz = Math.sin(ca) * cr;
    const n = Math.floor(rand(5, 9));
    for (let i = 0; i < n; i++) {
      const kind = pick(['taper', 'round', 'ellipse', 'curve', 'curve']);
      const r = rand(4, 8), h = i === 0 ? rand(85, 120) : rand(30, 80);
      const tex = pick(facades).clone(); tex.needsUpdate = true;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(Math.max(1, Math.round(r / 3)), h / 40);
      const mat = new THREE.MeshPhysicalMaterial({ map: tex, metalness: 0.35, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 });
      const t = new THREE.Group();
      const body = new THREE.Mesh(towerGeometry(kind, r, h), mat);
      body.position.y = h / 2;
      t.add(body);
      // hvide bånd
      for (let b = 1; b < 4; b++) if (Math.random() < 0.6) {
        const y = (h * b) / 4, rr = kind === 'taper' ? r * (1 - 0.45 * b / 4) : kind === 'curve' ? r * (1 - 0.65 * (b / 4) ** 2) : r;
        const band = new THREE.Mesh(new THREE.TorusGeometry(rr * 1.01, 0.25, 6, 40), white);
        band.rotation.x = Math.PI / 2; band.position.y = y; if (kind === 'ellipse') band.scale.set(1, 0.6, 1);
        t.add(band);
      }
      if (Math.random() < 0.5 || i === 0) {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.5, rand(10, 22), 12), white);
        spire.position.y = h + 6; t.add(spire);
      }
      const ox = rand(-22, 22), oz = rand(-22, 22);
      t.position.set(cx + ox, -2.9, cz + oz);
      scene.add(t);
      towers.push(t);
    }
    // glaskupler ved fødderne
    for (let d = 0; d < 3; d++) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(rand(5, 9), 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      dome.position.set(cx + rand(-28, 28), -2.9, cz + rand(-28, 28));
      scene.add(dome);
    }
  }
  // svævende, buede gangbroer mellem klyngerne
  const tubeMat = new THREE.MeshPhysicalMaterial({ color: 0xe8f8ff, transmission: 0.6, roughness: 0.05, clearcoat: 1, transparent: true });
  for (let c = 0; c < clusters; c++) {
    const a1 = (c / clusters) * Math.PI * 2, a2 = ((c + 1) / clusters) * Math.PI * 2;
    const p1 = new THREE.Vector3(Math.cos(a1) * 150, 12, Math.sin(a1) * 150);
    const p2 = new THREE.Vector3(Math.cos(a2) * 150, 12, Math.sin(a2) * 150);
    const mid = p1.clone().add(p2).multiplyScalar(0.5).setLength(125); mid.y = 20;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 1.2, 12), tubeMat));
  }
}

// ---------- Buskede træer ----------
export function addTrees(scene, islands) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.8 });
  const greens = [0x3fbf2a, 0x5ad43a, 0x7fe24f, 0x2fa52a].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0xd9ffb0) }));
  const puffGeo = new THREE.IcosahedronGeometry(1, 4);
  function tree(scale) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 2.4, 8), trunkMat);
    trunk.position.y = 1.2; trunk.castShadow = true; t.add(trunk);
    for (let b = 0; b < 3; b++) { // grene
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.2, 6), trunkMat);
      const a = (b / 3) * Math.PI * 2;
      br.position.set(Math.cos(a) * 0.35, 2.3, Math.sin(a) * 0.35);
      br.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
      t.add(br);
    }
    for (let k = 0; k < 30; k++) { // løvklumper
      const p = new THREE.Mesh(puffGeo, pick(greens));
      const a = Math.random() * Math.PI * 2, d = rand(0, 1.4);
      p.position.set(Math.cos(a) * d, 3 + rand(-0.5, 1.3) - d * 0.3, Math.sin(a) * d);
      p.scale.setScalar(rand(0.4, 0.7));
      p.castShadow = true;
      t.add(p);
    }
    t.scale.setScalar(scale);
    return t;
  }
  islands.forEach((is, i) => {
    const n = i === 0 ? 2 : is.r > 5.5 ? 2 : i % 2 ? 0 : 1;
    for (let k = 0; k < n; k++) {
      const a = rand(0, Math.PI * 2), d = rand(is.r * 0.55, is.r * 0.8);
      const t = tree(rand(0.65, 0.9));
      t.position.set(is.x + Math.cos(a) * d, is.y, is.z + Math.sin(a) * d);
      t.rotation.y = rand(0, 6);
      scene.add(t);
    }
  });
  // træer langs bredden af fastlandet
  for (let k = 0; k < 40; k++) {
    const a = rand(0, Math.PI * 2), r = rand(108, 125);
    const t = tree(rand(1.4, 2.4));
    t.position.set(Math.cos(a) * r, -2.9, Math.sin(a) * r);
    scene.add(t);
  }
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
export function addFlowers(scene, islands) {
  const spots = [];
  islands.forEach((is) => {
    const n = Math.round(is.r * is.r * 1.4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (is.r - 0.3);
      spots.push([is.x + Math.cos(a) * d, is.y, is.z + Math.sin(a) * d]);
    }
  });
  const dand = spots.filter((_, i) => i % 3 === 0), dais = spots.filter((_, i) => i % 3 === 1);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  // mælkebøtter (dun)
  const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.14, 2),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: 1, sheenColor: new THREE.Color(0xffffff), transparent: true, opacity: 0.92 }), dand.length);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.025, 1, 5), new THREE.MeshStandardMaterial({ color: 0x5cbf3a }), dand.length);
  dand.forEach(([x, y, z], i) => {
    const h = rand(0.35, 0.75);
    m.compose(p.set(x, y + h / 2, z), q.identity(), s.set(1, h, 1)); stem.setMatrixAt(i, m);
    m.compose(p.set(x, y + h, z), q.identity(), s.setScalar(rand(0.8, 1.2))); puff.setMatrixAt(i, m);
  });
  // margueritter
  const petals = new THREE.InstancedMesh(daisyGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), dais.length);
  const centers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffc81e, emissive: 0x804000, emissiveIntensity: 0.2 }), dais.length);
  dais.forEach(([x, y, z], i) => {
    const h = rand(0.15, 0.35);
    q.setFromEuler(e.set(rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3)));
    m.compose(p.set(x, y + h, z), q, s.setScalar(rand(0.9, 1.4))); petals.setMatrixAt(i, m);
    m.compose(p.set(x, y + h + 0.02, z), q, s.set(1, 0.6, 1)); centers.setMatrixAt(i, m);
  });
  // tæt græs i flere grønne nuancer
  const bladeCount = spots.length * 3;
  const blade = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.6, 3), new THREE.MeshStandardMaterial({ roughness: 0.6 }), bladeCount);
  const col = new THREE.Color();
  for (let i = 0; i < bladeCount; i++) {
    const [x, y, z] = spots[i % spots.length];
    q.setFromEuler(e.set(rand(-0.35, 0.35), rand(0, 6), rand(-0.35, 0.35)));
    const h = rand(0.5, 1.3);
    m.compose(p.set(x + rand(-0.5, 0.5), y + 0.3 * h, z + rand(-0.5, 0.5)), q, s.set(1, h, 1));
    blade.setMatrixAt(i, m);
    blade.setColorAt(i, col.setHSL(rand(0.25, 0.33), rand(0.7, 0.9), rand(0.22, 0.38)));
  }
  scene.add(puff, stem, petals, centers, blade);
  // store bobler der hviler i græsset
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.1, roughness: 0, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.25, transparent: true });
  islands.forEach((is, i) => {
    if (i % 3) return;
    const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.7, 1.2), 32, 16), bubbleMat);
    const a = rand(0, 6);
    b.position.set(is.x + Math.cos(a) * is.r * 0.5, is.y + 0.8, is.z + Math.sin(a) * is.r * 0.5);
    scene.add(b);
  });
}

// ---------- Ø-kanter: græskant og sten ----------
export function addIslandDetails(scene, islands) {
  const lip = new THREE.MeshStandardMaterial({ color: 0x2f9a1c, roughness: 0.6 });
  const rock = new THREE.MeshStandardMaterial({ color: 0xb59468, roughness: 0.9, flatShading: true });
  islands.forEach((is) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(is.r - 0.05, 0.28, 8, 48), lip);
    ring.rotation.x = Math.PI / 2; ring.position.set(is.x, is.y - 0.3, is.z);
    scene.add(ring);
    for (let k = 0; k < 7; k++) {
      const a = rand(0, Math.PI * 2);
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.5, 1.1)), rock);
      r.position.set(is.x + Math.cos(a) * is.r * 0.85, is.y - rand(1.2, 2.5), is.z + Math.sin(a) * is.r * 0.85);
      r.rotation.set(rand(0, 3), rand(0, 3), 0);
      scene.add(r);
    }
  });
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
  normal.repeat.set(40, 40);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x1495ff, emissive: 0x0a62c0, emissiveIntensity: 0.35, roughness: 0.03, metalness: 0.1,
    clearcoat: 1, clearcoatRoughness: 0.02, normalMap: normal, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.9, transparent: true, opacity: 0.96 });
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
    scene.add(s); clouds.push(s);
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
  scene.add(plane);
  return (dt, t) => {
    clouds.forEach((c) => c.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, dt * 0.004));
    const a = t * 0.03;
    plane.position.set(Math.cos(a) * 180, 110, Math.sin(a) * 180);
    plane.rotation.y = -a - Math.PI / 2; plane.rotation.x = 0.15;
  };
}
