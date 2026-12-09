// Den store glasby: gadenet med karréer, bygninger med luft imellem, bygninger man kan gå ind i,
// biler, monorail, busstoppesteder og "points of interest" som NPC'erne bruger i deres hverdag.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './terrain.js';
import { addTrees } from './details.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const LINES = [-75, -25, 25, 75];      // vejenes midterlinjer (lokale koordinater)
const ROAD_HW = 4;                             // halv vejbredde
const BLOCK_HALF = 17;                         // halv byggefelt pr. karré
const Y = CITY.y;
const W = (u, v) => [CITY.x + u, CITY.z + v];  // lokal -> verden

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// ---------- Materialer ----------
const M = {
  white: new THREE.MeshPhysicalMaterial({ color: 0xf7fbff, roughness: 0.15, clearcoat: 1 }),
  lime: new THREE.MeshPhysicalMaterial({ color: 0x9be83a, emissive: 0x3a7a10, emissiveIntensity: 0.4, roughness: 0.15, clearcoat: 1 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.02, metalness: 0.4, transparent: true, opacity: 0.32, clearcoat: 1, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }),
  floorIn: new THREE.MeshPhysicalMaterial({ color: 0xf4f9fc, roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.2 }),
  road: new THREE.MeshPhysicalMaterial({ color: 0x3c4c60, roughness: 0.1, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }),
  paint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  grass: new THREE.MeshStandardMaterial({ color: 0x45c424, roughness: 0.7 }),
  water: new THREE.MeshPhysicalMaterial({ color: 0x38b6ff, emissive: 0x0a62c0, emissiveIntensity: 0.3, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.85 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.4 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xd9b07a, roughness: 0.6 }),
  leaf: new THREE.MeshPhysicalMaterial({ color: 0x4cc93a, roughness: 0.3, clearcoat: 0.6 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x7a5230 }),
};
const facadeTex = (base, lineCol) => canvasTex(256, 512, (g, w, h) => {
  const grd = g.createLinearGradient(0, h, w * 0.4, 0);
  grd.addColorStop(0, base[0]); grd.addColorStop(0.6, base[1]); grd.addColorStop(1, '#f0faff');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(15,60,130,0.3)'; g.fillRect(0, y, w, 3); }
  for (let x = 0; x < w; x += 16) { g.fillStyle = x % 64 === 0 ? lineCol : 'rgba(255,255,255,0.4)'; g.fillRect(x, 0, x % 64 === 0 ? 3 : 1.5, h); }
  g.globalCompositeOperation = 'lighter';
  const s = g.createLinearGradient(0, 0, w, h * 0.5);
  s.addColorStop(0.3, 'rgba(255,255,255,0)'); s.addColorStop(0.45, 'rgba(255,255,255,0.35)'); s.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
});
const FACADES = [
  facadeTex(['#1557b8', '#5fb8f5'], 'rgba(160,240,80,0.9)'),
  facadeTex(['#1c6fd8', '#8fd8ff'], 'rgba(255,255,255,0.8)'),
  facadeTex(['#2a86e0', '#b5f0ff'], 'rgba(160,240,80,0.8)'),
  facadeTex(['#0f4fa8', '#4fa8f0'], 'rgba(255,255,255,0.7)'),
];
function facadeMat(w, h) {
  const t = pick(FACADES).clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(Math.max(1, Math.round(w / 8)), h / 30);
  return new THREE.MeshPhysicalMaterial({ map: t, metalness: 0.35, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 });
}

// ---------- Reklamer (opdigtede) ----------
export const ADS = [
  ['Frisk frugt hver dag', 'FruitArea Marked', '#37d43a', '#0a74ff'],
  ['Lev i en lysere verden', 'Glasbyen', '#1ee0c8', '#0a5fe8'],
  ['AquaFrisk', 'Boblende vand med kiwi', '#5fd3ff', '#1e8fff'],
  ['Solskin hele ugen', 'Byens Vejr: 22°', '#ffd21e', '#ff8a1e'],
  ['Saml alle 40 frugter!', 'Kan du finde dem?', '#ff4fa3', '#a45cff'],
  ['Ren energi, rent vand', 'Et sundt liv', '#7fe24f', '#1ea85a'],
  ['Boblemallen', 'Åben hver dag 9 til 21', '#9be83a', '#1e8fff'],
];
function drawAd(g, w, h, [title, sub, c1, c2], phase) {
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, c2); grd.addColorStop(1, c1);
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.35; g.fillStyle = '#fff';
  for (let i = 0; i < 9; i++) {
    const x = ((i * 97 + phase * 40) % (w + 80)) - 40, y = h - ((i * 53 + phase * 25) % (h + 60)), r = 10 + (i % 4) * 9;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  const sh = g.createLinearGradient(0, 0, 0, h * 0.5); sh.addColorStop(0, 'rgba(255,255,255,0.45)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h * 0.5);
  g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,40,100,0.5)'; g.shadowBlur = 8; g.textAlign = 'left';
  g.font = `600 ${Math.round(h * 0.17)}px "Segoe UI", system-ui, sans-serif`; g.fillText(title, w * 0.05, h * 0.48);
  g.font = `${Math.round(h * 0.1)}px "Segoe UI", system-ui, sans-serif`; g.fillText(sub, w * 0.055, h * 0.72);
  g.shadowBlur = 0;
}
const screens = [];
const _sp = new THREE.Vector3();
function makeScreen(wid, hei, start = 0) {
  const c = document.createElement('canvas'); c.width = 640; c.height = Math.round(640 * hei / wid);
  const g = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wid, hei), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.2 }));
  const frame = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.4, hei + 0.4, 0.25), M.white); frame.position.z = -0.14;
  const grp = new THREE.Group(); grp.add(frame, mesh);
  screens.push({ obj: mesh, draw: (time) => { drawAd(g, c.width, c.height, ADS[(start + Math.floor(time / 6)) % ADS.length], time); t.needsUpdate = true; } });
  return grp;
}

// ---------- Kollision ----------
export const colliders = [];  // { type:'circle', x, z, r } eller { type:'box', minX, maxX, minZ, maxZ }
const boxCol = (cx, cz, hw, hd) => colliders.push({ type: 'box', minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd });
const circCol = (x, z, r) => colliders.push({ type: 'circle', x, z, r });
export function pushOut(p, rad) {
  for (const c of colliders) {
    if (c.type === 'circle') {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + rad;
      if (d < min && d > 1e-4) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
    } else {
      const qx = Math.max(c.minX, Math.min(p.x, c.maxX)), qz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
      const dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
      if (d > 1e-4 && d < rad) { p.x = qx + (dx / d) * rad; p.z = qz + (dz / d) * rad; }
      else if (d <= 1e-4) { // midten er inde i kassen: skub ud ad korteste vej
        const opts = [[c.minX - rad - p.x, 0], [c.maxX + rad - p.x, 0], [0, c.minZ - rad - p.z], [0, c.maxZ + rad - p.z]];
        opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
        p.x += opts[0][0]; p.z += opts[0][1];
      }
    }
  }
}
// Krydser en lige linje en bygning? (til NPC'ernes vejvalg)
export function segmentBlocked(ax, az, bx, bz) {
  for (const c of colliders) {
    if (c.type !== 'box' || (c.maxX - c.minX < 2 && c.maxZ - c.minZ < 2)) continue;
    const minX = c.minX - 0.8, maxX = c.maxX + 0.8, minZ = c.minZ - 0.8, maxZ = c.maxZ + 0.8;
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    const clip = (p, q) => { if (Math.abs(p) < 1e-9) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
    if (clip(-dx, ax - minX) && clip(dx, maxX - ax) && clip(-dz, az - minZ) && clip(dz, maxZ - az) && t0 <= t1) return true;
  }
  return false;
}

// ---------- Bygninger ----------
export const buildings = [];  // bygninger man kan gå ind i
export const pois = [];       // steder NPC'erne laver noget
const poi = (type, place, u, v, face, extra = {}) => { const [x, z] = W(u, v); pois.push({ type, place, x, z, face, occupied: null, ...extra }); };

function box(scene, mat, cx, cy, cz, w, h, d, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(cx, cy, cz); m.castShadow = shadow; m.receiveShadow = true;
  scene.add(m); return m;
}

// En hul bygning med glasvægge, hvide rammer, dør og tag. Lokale koordinater (u,v) for midten.
function hollow(scene, { id, name, u, v, w, d, h, door, doorW = 6, glassRoof = false }) {
  const [cx, cz] = W(u, v);
  const t = 0.4, frames = [], panes = [];
  const sides = { n: [cx, cz - d / 2, w, 'x'], s: [cx, cz + d / 2, w, 'x'], w: [cx - w / 2, cz, d, 'z'], e: [cx + w / 2, cz, d, 'z'] };
  for (const [key, [sx, sz, len, axis]] of Object.entries(sides)) {
    const segs = key === door ? [[-len / 2, -doorW / 2], [doorW / 2, len / 2]] : [[-len / 2, len / 2]];
    for (const [a, b] of segs) {
      const mid = (a + b) / 2, L = b - a;
      const px = axis === 'x' ? sx + mid : sx, pz = axis === 'z' ? sz + mid : sz;
      const gw = axis === 'x' ? L : t, gd = axis === 'x' ? t : L;
      panes.push(new THREE.BoxGeometry(gw, h, gd).translate(px, Y + h / 2, pz));
      colliders.push({ type: 'box', minX: px - gw / 2, maxX: px + gw / 2, minZ: pz - gd / 2, maxZ: pz + gd / 2 });
      for (let k = 0; k <= Math.floor(L / 4); k++) { // lodrette sprosser
        const o = a + Math.min(L, k * 4);
        const mx = axis === 'x' ? sx + o : sx, mz = axis === 'z' ? sz + o : sz;
        frames.push(new THREE.BoxGeometry(0.25, h, 0.5).translate(mx, Y + h / 2, mz));
      }
    }
    if (key === door) { // glas over døren
      panes.push(new THREE.BoxGeometry(axis === 'x' ? doorW : t, h - 3.6, axis === 'x' ? t : doorW).translate(sx, Y + 3.6 + (h - 3.6) / 2, sz));
      frames.push(new THREE.BoxGeometry(axis === 'x' ? doorW : 0.6, 0.4, axis === 'x' ? 0.6 : doorW).translate(sx, Y + 3.6, sz));
    }
    for (let y = 0; y <= h; y += Math.min(h, 4.5)) // vandrette hvide bånd
      frames.push(new THREE.BoxGeometry(axis === 'x' ? len + 0.4 : 0.7, 0.45, axis === 'x' ? 0.7 : len + 0.4).translate(sx, Y + Math.min(y, h), sz));
  }
  const glassMesh = new THREE.Mesh(mergeGeometries(panes), M.glass);
  const frameMesh = new THREE.Mesh(mergeGeometries(frames), M.white); frameMesh.castShadow = true;
  scene.add(glassMesh, frameMesh);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.floorIn);
  floor.rotation.x = -Math.PI / 2; floor.position.set(cx, Y + 0.05, cz); floor.receiveShadow = true; scene.add(floor);
  if (glassRoof) {
    const rim = 3;
    [[0, -d / 2 + rim / 2, w, rim], [0, d / 2 - rim / 2, w, rim], [-w / 2 + rim / 2, 0, rim, d], [w / 2 - rim / 2, 0, rim, d]].forEach(([ox, oz, rw, rd]) => box(scene, M.white, cx + ox, Y + h + 0.3, cz + oz, rw, 0.6, rd, false));
    const sky = new THREE.Mesh(new THREE.BoxGeometry(w - rim * 2, 0.2, d - rim * 2), M.glass); sky.position.set(cx, Y + h + 0.3, cz); scene.add(sky);
    for (let k = -w / 2 + rim + 4; k < w / 2 - rim; k += 4) box(scene, M.white, cx + k, Y + h + 0.45, cz, 0.3, 0.3, d - rim * 2, false);
  } else box(scene, M.white, cx, Y + h + 0.3, cz, w + 0.8, 0.6, d + 0.8, false);
  // dørens udvendige og indvendige punkt
  const dirs = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[door];
  const [dx, dz] = [sides[door][0], sides[door][1]];
  const b = { id, name, rect: { minX: cx - w / 2 + 0.3, maxX: cx + w / 2 - 0.3, minZ: cz - d / 2 + 0.3, maxZ: cz + d / 2 - 0.3 }, ceil: Y + h,
    doorOut: [dx + dirs[0] * 3, dz + dirs[1] * 3], doorIn: [dx - dirs[0] * 3, dz - dirs[1] * 3] };
  // dørmåtte og skilt
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(dirs[0] ? 2 : doorW, dirs[0] ? doorW : 2), M.lime);
  mat.rotation.x = -Math.PI / 2; mat.position.set(dx + dirs[0] * 1.2, Y + 0.06, dz + dirs[1] * 1.2); scene.add(mat);
  const sign = signMesh(name); sign.position.set(dx + dirs[0] * 0.5, Y + 4.6, dz + dirs[1] * 0.5);
  sign.rotation.y = Math.atan2(dirs[0], dirs[1]); scene.add(sign);
  buildings.push(b);
  return b;
}
function signMesh(text) {
  const tex = canvasTex(512, 96, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#dff3ff');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0a5fe8'; g.font = '600 56px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
  return new THREE.Mesh(new THREE.BoxGeometry(6, 1.1, 0.2), [M.white, M.white, M.white, M.white, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 }), M.white]);
}

// ---------- Inventar ----------
function plantPot(scene, u, v, s = 1, collide = true) {
  const [x, z] = W(u, v);
  box(scene, M.white, x, Y + 0.45 * s, z, 1.8 * s, 0.9 * s, 1.8 * s);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 2.4 * s), M.trunk); trunk.position.set(x, Y + 2 * s, z); scene.add(trunk);
  const crown = new THREE.Group();
  for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.45, 0.7) * s, 1), M.leaf); b.position.set(rand(-0.6, 0.6) * s, rand(-0.3, 0.6) * s, rand(-0.6, 0.6) * s); crown.add(b); }
  crown.position.set(x, Y + 3.5 * s, z); scene.add(crown);
  if (collide) circCol(x, z, 1.1 * s);
}
function bench(scene, u, v, face, place) {
  const [x, z] = W(u, v);
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 0.7), M.white); seat.position.y = 0.5;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.12), M.lime); back.position.set(0, 0.85, -0.32);
  [-1, 1].forEach((lx) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.6), M.white); l.position.set(lx, 0.25, 0); g.add(l); });
  g.add(seat, back); g.position.set(x, Y, z); g.rotation.y = face; scene.add(g);
  [-0.6, 0.6].forEach((o) => { const ox = Math.cos(face) * o, oz = -Math.sin(face) * o; poi('sit', place, u + ox + Math.sin(face) * 0.15, v + oz + Math.cos(face) * 0.15, face, { seat: true }); });
}
function cafeTable(scene, u, v, place, building) {
  const [x, z] = W(u, v);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 24), M.white); top.position.set(x, Y + 0.9, z);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 0.9, 12), M.white); leg.position.set(x, Y + 0.45, z);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.15, 12), M.lime); cup.position.set(x + 0.2, Y + 1.0, z);
  scene.add(top, leg, cup); circCol(x, z, 0.75);
  [0, Math.PI].forEach((a) => {
    const su = u + Math.sin(a) * 1.25, sv = v + Math.cos(a) * 1.25;
    const [sx, sz] = W(su, sv);
    const chair = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.5, 16), M.lime); chair.position.set(sx, Y + 0.25, sz); scene.add(chair);
    poi('sit', place, su, sv, a + Math.PI, { seat: true, building, lines: 'cafe' });
  });
}
function shopCounter(scene, u, v, face, colors, place, building) {
  const [x, z] = W(u, v);
  const g = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4, 1.1, 1.2), M.white); counter.position.y = 0.55;
  const band = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.18, 1.22), M.lime); band.position.y = 1.0;
  g.add(counter, band);
  for (let k = 0; k < 8; k++) {
    const m = new THREE.Mesh(k % 2 ? new THREE.BoxGeometry(0.35, 0.45, 0.3) : new THREE.SphereGeometry(0.22, 16, 10),
      new THREE.MeshPhysicalMaterial({ color: pick(colors), roughness: 0.15, clearcoat: 1 }));
    m.position.set(-1.6 + k * 0.45, 1.35, rand(-0.25, 0.25)); g.add(m);
  }
  const scr = makeScreen(3.6, 1.6, Math.floor(rand(0, 7))); scr.position.set(0, 3.2, -0.5); g.add(scr);
  g.position.set(x, Y, z); g.rotation.y = face; scene.add(g);
  const hw = Math.abs(Math.cos(face)) > 0.5 ? 2.1 : 0.7, hd = Math.abs(Math.cos(face)) > 0.5 ? 0.7 : 2.1;
  boxCol(x, z, hw, hd);
  // kunden står foran disken og kigger på den
  poi('shop', place, u + Math.sin(face) * 1.6, v + Math.cos(face) * 1.6, face + Math.PI, { building });
}
function fruitStall(scene, u, v, place) {
  const [x, z] = W(u, v);
  const g = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 1, 32), M.white); counter.position.y = 0.5;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.18, 32), M.lime); band.position.y = 0.95;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(1.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); hood.position.y = 1.05;
  g.add(counter, band, hood);
  const cols = [0xff3b3b, 0xffa21f, 0x9bd23c, 0xffe03a, 0xa64dff];
  for (let f = 0; f < 14; f++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshPhysicalMaterial({ color: pick(cols), roughness: 0.15, clearcoat: 1 }));
    const fa = rand(0, 6.28), fr = rand(0, 1.1); m.position.set(Math.cos(fa) * fr, 1.25 + rand(0, 0.25) * (1 - fr), Math.sin(fa) * fr); g.add(m);
  }
  g.position.set(x, Y, z); scene.add(g); circCol(x, z, 1.9);
  [0, 2.1, 4.2].forEach((a) => poi('shop', place, u + Math.sin(a) * 2.6, v + Math.cos(a) * 2.6, a + Math.PI));
}

// ---------- Gader ----------
function buildStreets(scene) {
  const tiles = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#eef6fb'; g.fillRect(0, 0, w, w); g.fillStyle = '#d0e1ea';
    for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 1, 0, 2, w); g.fillRect(0, i * 64 - 1, w, 2); }
  }, [60, 60]);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(CITY.half * 2 + 4, CITY.half * 2 + 4),
    new THREE.MeshPhysicalMaterial({ map: tiles, roughness: 0.07, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 }));
  side.rotation.x = -Math.PI / 2; side.position.set(CITY.x, Y + 0.02, CITY.z); side.receiveShadow = true; scene.add(side);
  const len = CITY.half * 2;
  const dashes = [], stripes = [], curbs = [];
  LINES.forEach((L) => {
    [['x', L], ['z', L]].forEach(([axis]) => {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(axis === 'z' ? ROAD_HW * 2 : len, axis === 'z' ? len : ROAD_HW * 2), M.road);
      r.rotation.x = -Math.PI / 2; const [x, z] = axis === 'z' ? W(L, 0) : W(0, L);
      r.position.set(x, Y + 0.035 + (axis === 'x' ? 0.002 : 0), z); r.receiveShadow = true; scene.add(r);
      [-1, 1].forEach((s) => curbs.push(axis === 'z' ? [L + s * ROAD_HW, 0, 0.3, len] : [0, L + s * ROAD_HW, len, 0.3]));
      for (let k = -CITY.half + 2; k < CITY.half; k += 5) {
        if (LINES.some((M2) => Math.abs(k - M2) < ROAD_HW + 1)) continue;
        dashes.push(axis === 'z' ? [L, k, 0.15, 2] : [k, L, 2, 0.15]);
      }
    });
  });
  // fodgængerfelter ved alle kryds
  LINES.forEach((a) => LINES.forEach((b) => {
    for (let k = -3; k <= 3; k++) {
      stripes.push([a + k * 1.1, b - ROAD_HW - 1.2, 0.6, 2]); stripes.push([a + k * 1.1, b + ROAD_HW + 1.2, 0.6, 2]);
      stripes.push([a - ROAD_HW - 1.2, b + k * 1.1, 2, 0.6]); stripes.push([a + ROAD_HW + 1.2, b + k * 1.1, 2, 0.6]);
    }
  }));
  const inst = (list, mat, y) => {
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    list.forEach(([u, v, w, d], i) => { const [x, z] = W(u, v); m4.compose(new THREE.Vector3(x, Y + y, z), q, new THREE.Vector3(w, d, 1)); im.setMatrixAt(i, m4); });
    scene.add(im);
  };
  inst(dashes, M.paint, 0.045); inst(stripes, M.paint, 0.045); inst(curbs, M.white, 0.05);
  // gadelygter og gadetræer langs fortovene
  const lampSpots = [], treeSpots = [];
  LINES.forEach((L) => [-1, 1].forEach((s) => {
    for (let k = -CITY.half + 6; k < CITY.half; k += 14) {
      if (LINES.some((M2) => Math.abs(k - M2) < ROAD_HW + 3)) continue;
      lampSpots.push([L + s * (ROAD_HW + 1.2), k], [k, L + s * (ROAD_HW + 1.2)]);
      treeSpots.push([L + s * (ROAD_HW + 2.6), k + 7], [k + 7, L + s * (ROAD_HW + 2.6)]);
    }
  }));
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 5, 8), M.white, lampSpots.length);
  const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 16, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xcff4ff, emissiveIntensity: 1.4 }), lampSpots.length);
  const m4 = new THREE.Matrix4();
  lampSpots.forEach(([u, v], i) => { const [x, z] = W(u, v); m4.makeTranslation(x, Y + 2.5, z); pole.setMatrixAt(i, m4); m4.makeTranslation(x, Y + 5.2, z); globe.setMatrixAt(i, m4); });
  scene.add(pole, globe);
  const tspots = treeSpots.filter(([u, v]) => Math.abs(u) < CITY.half - 2 && Math.abs(v) < CITY.half - 2 && !LINES.some((L) => Math.abs(u - L) < ROAD_HW + 1 && Math.abs(v) < 200 && Math.abs(v - L) < 999 && false));
  addTrees(scene, tspots.filter(([u, v]) => !LINES.some((L) => Math.abs(u - L) < ROAD_HW + 0.5) && !LINES.some((L) => Math.abs(v - L) < ROAD_HW + 0.5))
    .map(([u, v]) => { const [x, z] = W(u, v); return [x, Y, z, rand(0.7, 0.9)]; }));
  // hvide planteskel/hække i kanten af byen
  for (let k = -CITY.half + 10; k < CITY.half; k += 20) {
    if (LINES.some((L) => Math.abs(k - L) < 8) || Math.abs(k) < 8) continue;
    [[k, -CITY.half + 1.5, 6, 1.2], [k, CITY.half - 1.5, 6, 1.2], [-CITY.half + 1.5, k, 1.2, 6], [CITY.half - 1.5, k, 1.2, 6]].forEach(([u, v, w, d]) => {
      const [x, z] = W(u, v); box(scene, M.white, x, Y + 0.3, z, w, 0.6, d); box(scene, M.leaf, x, Y + 0.8, z, w - 0.3, 0.5, d - 0.3);
    });
  }
}

// ---------- Tårne (ikke til at gå ind i) ----------
function tower(scene, u, v, w, d, h, { round = false, garden = true, lime = true } = {}) {
  const [x, z] = W(u, v);
  const mat = facadeMat(Math.max(w, d), h);
  const geo = round ? new THREE.CylinderGeometry(w / 2, w / 2, h, 40, 1) : new THREE.BoxGeometry(w, h, d);
  const body = new THREE.Mesh(geo, mat); body.position.set(x, Y + h / 2, z); body.castShadow = true; scene.add(body);
  // hvid sokkel med indgang, top-bånd, grønne lodrette striber
  if (round) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.6, w / 2 + 0.6, 5, 40), M.white); base.position.set(x, Y + 2.5, z); scene.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.3, w / 2 + 0.3, 1.2, 40), M.white); top.position.set(x, Y + h, z); scene.add(top);
    circCol(x, z, w / 2 + 0.6);
  } else {
    box(scene, M.white, x, Y + 2.5, z, w + 1.2, 5, d + 1.2);
    box(scene, M.white, x, Y + h, z, w + 0.6, 1.2, d + 0.6);
    if (lime) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(scene, M.lime, x + sx * w / 2, Y + h / 2 + 2.5, z + sz * d / 2, 0.5, h - 5, 0.5, false));
    boxCol(x, z, w / 2 + 0.6, d / 2 + 0.6);
  }
  if (garden && !round) { // grøn tagterrasse
    box(scene, M.grass, x, Y + h + 0.8, z, w - 1, 0.4, d - 1, false);
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.8, 1.4), 1), M.leaf);
      b.position.set(x + rand(-w / 2 + 1.5, w / 2 - 1.5), Y + h + 1.6, z + rand(-d / 2 + 1.5, d / 2 - 1.5)); scene.add(b);
    }
  } else if (round) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 18, 12), M.white); spire.position.set(x, Y + h + 9, z); scene.add(spire);
  }
  return { x, z, h };
}
// Buet bygning med hvide etagebånd og glas imellem
function bandedBuilding(scene, u, v, w, d, floors) {
  const [x, z] = W(u, v);
  const shape = (inset) => {
    const s = new THREE.Shape(), r = Math.min(w, d) / 2 - inset, hw = w / 2 - inset, hd = d / 2 - inset;
    s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd); s.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0); s.lineTo(hw, hd - r);
    s.absarc(hw - r, hd - r, r, 0, Math.PI / 2); s.lineTo(-hw + r, hd); s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-hw, -hd + r); s.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5); return s;
  };
  const slab = new THREE.ExtrudeGeometry(shape(0), { depth: 0.9, bevelEnabled: false, curveSegments: 24 }); slab.rotateX(-Math.PI / 2);
  const glassG = new THREE.ExtrudeGeometry(shape(0.4), { depth: 3, bevelEnabled: false, curveSegments: 24 }); glassG.rotateX(-Math.PI / 2);
  const gm = facadeMat(w, 30);
  for (let f = 0; f < floors; f++) {
    const s = new THREE.Mesh(slab, M.white); s.position.set(x, Y + f * 3.9, z); s.castShadow = true; scene.add(s);
    const g = new THREE.Mesh(glassG, gm); g.position.set(x, Y + f * 3.9 + 0.9, z); scene.add(g);
  }
  const roof = new THREE.Mesh(slab, M.white); roof.position.set(x, Y + floors * 3.9, z); scene.add(roof);
  boxCol(x, z, w / 2, d / 2);
  return { x, z, h: floors * 3.9 };
}
function skybridge(scene, a, b, y) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, len), M.white);
  const glassT = new THREE.Mesh(new THREE.BoxGeometry(4, 2.8, len), M.glass); glassT.position.y = 1.6;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, len), M.white); roof.position.y = 3.1;
  g.add(floor, glassT, roof); g.position.set((a.x + b.x) / 2, Y + y, (a.z + b.z) / 2); g.rotation.y = Math.atan2(dx, dz);
  scene.add(g);
}

// ---------- Karréerne ----------
function buildBlocks(scene) {
  // Midten (0,0): plads med vandspejl, springvand, frugtboder og bænke
  [[-9, -1], [9, -1]].forEach(([u, v]) => {
    const [x, z] = W(u, v);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 16), M.water); pool.position.set(x, Y + 0.12, z); scene.add(pool);
    box(scene, M.white, x, Y + 0.15, z - 8.2, 9.6, 0.4, 0.4, false); box(scene, M.white, x, Y + 0.15, z + 8.2, 9.6, 0.4, 0.4, false);
    box(scene, M.white, x - 4.7, Y + 0.15, z, 0.4, 0.4, 16.8, false); box(scene, M.white, x + 4.7, Y + 0.15, z, 0.4, 0.4, 16.8, false);
    boxCol(x, z, 4.9, 8.4);
    poi('look', 'vandspejlet', u + (u < 0 ? 5.6 : -5.6), v + rand(-5, 5), u < 0 ? -Math.PI / 2 : Math.PI / 2);
  });
  {
    const [fx, fz] = W(0, -12);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 0.8, 48), M.white); basin.position.set(fx, Y + 0.4, fz);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.1, 48), M.water); pool.position.set(fx, Y + 0.8, fz);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 4, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.6, roughness: 0 }));
    jet.position.set(fx, Y + 2.8, fz);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 16), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.3, roughness: 0, iridescence: 1, transparent: true }));
    orb.position.set(fx, Y + 5.3, fz); scene.add(basin, pool, jet, orb); circCol(fx, fz, 4);
    [0, 1.6, 3.2, 4.7].forEach((a) => poi('look', 'springvandet', Math.sin(a) * 5.2, -12 + Math.cos(a) * 5.2, a + Math.PI));
  }
  fruitStall(scene, -12, 12, 'frugtboden'); fruitStall(scene, 12, 12, 'frugtboden');
  bench(scene, -4, 14.5, Math.PI, 'pladsen'); bench(scene, 4, 14.5, Math.PI, 'pladsen');
  plantPot(scene, -14, -14); plantPot(scene, 14, -14); plantPot(scene, -15, 3); plantPot(scene, 15, 3);
  { const s = makeScreen(5, 2.8, 3); const [x, z] = W(-15, -5); s.position.set(x, Y + 3.5, z); scene.add(s);
    box(scene, M.white, x - 2.6, Y + 1.8, z - 0.1, 0.3, 3.6, 0.3); box(scene, M.white, x + 2.6, Y + 1.8, z - 0.1, 0.3, 3.6, 0.3); }
  // samtalepladser (to og to)
  [[0, 3], [0, 8], [-15, 10]].forEach(([u, v]) => { poi('chat', 'pladsen', u - 0.8, v, Math.PI / 2, { pair: true }); poi('chat', 'pladsen', u + 0.8, v, -Math.PI / 2, { pair: true }); });

  // Nord (0,-50): Boblemallen
  const mall = hollow(scene, { id: 'mall', name: 'Boblemallen', u: 0, v: -50, w: 34, d: 28, h: 13, door: 's', doorW: 7, glassRoof: true });
  {
    const shopCols = [[0xff4fa3, 0xffffff, 0xa45cff], [0x1e8fff, 0x5fd3ff, 0xffffff], [0x37d43a, 0xffd21e, 0xff8a1e], [0xff3b3b, 0xffa21f, 0x9bd23c]];
    shopCounter(scene, -11, -61.5, 0, shopCols[0], 'Boblemallen', 'mall');
    shopCounter(scene, 0, -61.5, 0, shopCols[1], 'Boblemallen', 'mall');
    shopCounter(scene, 11, -61.5, 0, shopCols[2], 'Boblemallen', 'mall');
    shopCounter(scene, -15, -48, Math.PI / 2, shopCols[3], 'Boblemallen', 'mall');
    shopCounter(scene, 15, -48, -Math.PI / 2, shopCols[0], 'Boblemallen', 'mall');
    fruitStall(scene, 9, -42, 'frugtboden i mallen');
    poi('shop', 'frugtboden i mallen', 9, -42 + 2.6, Math.PI, { building: 'mall' });
    pois.filter((p) => p.place === 'frugtboden i mallen').forEach((p) => { p.building = 'mall'; });
    // akvarie-globus med fisk
    const [ax, az] = W(-6, -46);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.2, 32), M.white); ped.position.set(ax, Y + 0.6, az);
    const aq = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transmission: 1, thickness: 0.5, roughness: 0, clearcoat: 1, transparent: true }));
    aq.position.set(ax, Y + 3.5, az);
    const waterIn = new THREE.Mesh(new THREE.SphereGeometry(2.25, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0x40b8ff, transparent: true, opacity: 0.35, roughness: 0 })); waterIn.position.copy(aq.position);
    scene.add(ped, aq, waterIn); circCol(ax, az, 2.2);
    const fishCols = [0xffa21f, 0xffd21e, 0xff4fa3, 0x37d43a, 0x1e8fff];
    for (let i = 0; i < 9; i++) {
      const fish = new THREE.Group();
      const fb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshStandardMaterial({ color: pick(fishCols), emissive: 0x332200, roughness: 0.3 }));
      fb.scale.set(1, 0.7, 1.8);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.25, 4), fb.material); tail.rotation.x = Math.PI / 2; tail.position.z = -0.38;
      fish.add(fb, tail); fish.userData.dyn = true; scene.add(fish);
      fishes.push({ fish, c: aq.position.clone(), r: rand(0.6, 1.7), y: rand(-1.2, 1.2), sp: rand(0.4, 1) * (Math.random() < 0.5 ? 1 : -1), ph: rand(0, 6) });
    }
    [0, 2, 4].forEach((a) => poi('look', 'akvariet', -6 + Math.sin(a) * 3.6, -46 + Math.cos(a) * 3.6, a + Math.PI, { building: 'mall' }));
    // hængende bobler, indendørs træer, sofaer og en balkon med grønt gelænder
    for (let i = 0; i < 10; i++) {
      const [bx, bz] = W(rand(-12, 12), rand(-58, -42));
      const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.4, 1), 24, 12), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, iridescence: 1, thickness: 0.1, transparent: true }));
      b.position.set(bx, Y + rand(6, 11), bz); scene.add(b);
    }
    plantPot(scene, -15, -38.5, 0.9); plantPot(scene, 15, -38.5, 0.9); plantPot(scene, 4, -54, 0.9);
    [[-10, -40], [-6.5, -40]].forEach(([u, v]) => { const [x, z] = W(u, v); box(scene, M.white, x, Y + 0.35, z, 2.4, 0.7, 1); box(scene, new THREE.MeshPhysicalMaterial({ color: 0x5fd3ff, roughness: 0.3, clearcoat: 0.5 }), x, Y + 0.85, z - 0.35, 2.4, 0.6, 0.3); boxCol(x, z, 1.2, 0.5);
      poi('sit', 'Boblemallen', u - 0.5, v + 0.1, 0, { seat: true, building: 'mall' }); poi('sit', 'Boblemallen', u + 0.5, v + 0.1, 0, { seat: true, building: 'mall' }); });
    const [mx, mz] = W(0, -50);
    [[0, -11.5, 34, 5], [-15, 0, 4, 28], [15, 0, 4, 28]].forEach(([ox, oz, w, d]) => box(scene, M.white, mx + ox, Y + 6.3, mz + oz, w, 0.5, d, false));
    [[0, -9, 26, 0.15], [-13, 1, 0.15, 20], [13, 1, 0.15, 20]].forEach(([ox, oz, w, d]) => {
      box(scene, M.glass, mx + ox, Y + 7.1, mz + oz, Math.max(w, 0.1), 1.1, Math.max(d, 0.1), false);
      box(scene, M.lime, mx + ox, Y + 7.7, mz + oz, Math.max(w, 0.22), 0.18, Math.max(d, 0.22), false);
    });
    [[-13, -9], [13, -9], [-13, 11], [13, 11]].forEach(([ox, oz]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 6.3, 16), M.white); c.position.set(mx + ox, Y + 3.15, mz + oz); scene.add(c); circCol(mx + ox, mz + oz, 0.5); });
    // butiksfacader på balkonen (pynt)
    [-11, 0, 11].forEach((ou) => { const s = makeScreen(6, 2.2, Math.floor(rand(0, 7))); s.position.set(mx + ou, Y + 9.2, mz - 13.6); scene.add(s); });
  }
  void mall;

  // Øst (50,0): Kontortårn med lobby
  hollow(scene, { id: 'office', name: 'Lysets Hus', u: 50, v: 0, w: 30, d: 30, h: 7, door: 'w', doorW: 7 });
  {
    const [x, z] = W(50, 0);
    const mat = facadeMat(26, 90);
    const body = new THREE.Mesh(new THREE.BoxGeometry(26, 85, 26), mat); body.position.set(x, Y + 7.6 + 42.5, z); body.castShadow = true; scene.add(body);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(scene, M.lime, x + sx * 13, Y + 50, z + sz * 13, 0.6, 85, 0.6, false));
    box(scene, M.white, x, Y + 93, z, 27, 1.5, 27);
    box(scene, M.grass, x, Y + 94, z, 24, 0.5, 24, false);
    // reception, sofaer, elevatorer, skærm og arbejdspladser
    const desk = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1.1, 40, 1, false, Math.PI, Math.PI), M.white); desk.position.set(x + 4, Y + 0.55, z); scene.add(desk);
    const deskBand = new THREE.Mesh(new THREE.CylinderGeometry(3.02, 3.02, 0.2, 40, 1, true, Math.PI, Math.PI), M.lime); deskBand.position.set(x + 4, Y + 1.0, z); scene.add(deskBand);
    poi('work', 'receptionen', 54 + 1.2, 0, -Math.PI / 2, { seat: true, building: 'office' });
    poi('shop', 'receptionen', 54 - 3.6, 0, Math.PI / 2, { building: 'office' });
    [[-6, 10], [6, 10]].forEach(([dx]) => { box(scene, new THREE.MeshPhysicalMaterial({ color: 0xc0d8e8, metalness: 0.8, roughness: 0.1 }), x + 14.4, Y + 1.8, z + dx, 0.3, 3.6, 2.4, false); });
    poi('wait', 'elevatoren', 50 + 12.5, -6, Math.PI / 2, { building: 'office' }); poi('wait', 'elevatoren', 50 + 12.5, 6, Math.PI / 2, { building: 'office' });
    { const s = makeScreen(8, 3.6, 5); s.position.set(x, Y + 4.4, z - 14.6); scene.add(s); }
    for (let k = 0; k < 4; k++) {
      const du = 44 + (k % 2) * 6, dv = -9 + Math.floor(k / 2) * 18;
      const [tx, tz] = W(du, dv); box(scene, M.white, tx, Y + 0.75, tz, 2.4, 0.1, 1.2); box(scene, M.white, tx, Y + 0.37, tz, 0.2, 0.75, 1);
      const scr = makeScreen(1.2, 0.7, k); scr.position.set(tx, Y + 1.3, tz - 0.4); scene.add(scr);
      boxCol(tx, tz, 1.2, 0.6);
      poi('work', 'kontoret', du, dv + 1.1, Math.PI, { seat: true, building: 'office' });
    }
    plantPot(scene, 38, -12, 0.9); plantPot(scene, 38, 12, 0.9);
    [[42, 8], [42, -8]].forEach(([u, v]) => { const [sx, sz] = W(u, v); box(scene, M.white, sx, Y + 0.35, sz, 1, 0.7, 2.4); box(scene, new THREE.MeshPhysicalMaterial({ color: 0x9be83a, roughness: 0.3 }), sx + 0.35, Y + 0.85, sz, 0.3, 0.6, 2.4); boxCol(sx, sz, 0.5, 1.2);
      poi('sit', 'lobbyen', u - 0.15, v - 0.5, -Math.PI / 2, { seat: true, building: 'office' }); poi('sit', 'lobbyen', u - 0.15, v + 0.5, -Math.PI / 2, { seat: true, building: 'office' }); });
  }

  // Vest (-50,0): Café Dråben med terrasse
  hollow(scene, { id: 'cafe', name: 'Café Dråben', u: -54, v: 0, w: 22, d: 16, h: 5, door: 'e', doorW: 5 });
  {
    const [cx, cz] = W(-62, 0);
    box(scene, M.white, cx, Y + 0.6, cz, 1.4, 1.2, 8); box(scene, M.lime, cx + 0.05, Y + 1.15, cz, 1.45, 0.15, 8.05, false); boxCol(cx, cz, 0.7, 4);
    const machine = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.6), new THREE.MeshPhysicalMaterial({ color: 0xc0d8e8, metalness: 0.9, roughness: 0.1 })); machine.position.set(cx, Y + 1.55, cz - 2); scene.add(machine);
    poi('shop', 'caféen', -62 + 1.6, -1, -Math.PI / 2, { building: 'cafe' }); poi('shop', 'caféen', -62 + 1.6, 2, -Math.PI / 2, { building: 'cafe' });
    poi('work', 'caféen', -62 - 1.2, 0, Math.PI / 2, { building: 'cafe' });
    [[-56, -4], [-56, 4], [-51, -4], [-51, 4]].forEach(([u, v]) => cafeTable(scene, u, v, 'caféen', 'cafe'));
    // terrasse med parasoller ud mod pladsen
    [[-38, -8], [-38, 8], [-34, 0]].forEach(([u, v]) => {
      cafeTable(scene, u, v, 'caféens terrasse');
      const [x, z] = W(u, v);
      const um = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.8, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide })); um.position.set(x, Y + 2.8, z);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6), M.white); st.position.set(x, Y + 1.5, z); scene.add(um, st);
    });
  }
  // Syd (0,50): Parken med sø, træer, bænke og løbesti
  {
    const [px, pz] = W(0, 50);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), M.grass); lawn.rotation.x = -Math.PI / 2; lawn.position.set(px, Y + 0.04, pz); lawn.receiveShadow = true; scene.add(lawn);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(6, 48), M.water); pond.rotation.x = -Math.PI / 2; pond.position.set(px, Y + 0.07, pz); scene.add(pond);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(6, 0.25, 8, 48), M.white); rim.rotation.x = Math.PI / 2; rim.position.set(px, Y + 0.1, pz); scene.add(rim);
    circCol(px, pz, 6.2);
    const track = new THREE.Mesh(new THREE.RingGeometry(12, 13.6, 64), new THREE.MeshStandardMaterial({ color: 0xd9c48e, roughness: 0.8 }));
    track.rotation.x = -Math.PI / 2; track.position.set(px, Y + 0.06, pz); scene.add(track);
    addTrees(scene, [[-15, 37], [15, 37], [-15, 63], [-4, 64], [-8, 66], [8, 34], [-16, 50], [16, 46]].map(([u, v]) => { const [x, z] = W(u, v); circCol(x, z, 0.4); return [x, Y, z, rand(0.9, 1.2)]; }));
    [0, 1.57, 3.14, 4.71].forEach((a) => bench(scene, Math.sin(a) * 9, 50 + Math.cos(a) * 9, a + Math.PI, 'parken'));
    [0.8, 2.4, 3.9, 5.5].forEach((a) => poi('look', 'søen', Math.sin(a) * 7.4, 50 + Math.cos(a) * 7.4, a + Math.PI));
    // glaspavillon
    const [gx, gz] = W(12, 62);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); dome.position.set(gx, Y, gz); scene.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.15, 8, 40), M.white); ring.rotation.x = Math.PI / 2; ring.position.set(gx, Y + 0.1, gz); scene.add(ring);
  }
  // Hjørner: tårne med luft imellem, gangbroer og en buet bygning
  const t1 = tower(scene, -60, -60, 14, 14, 78), t2 = tower(scene, -38, -40, 12, 12, 58);
  skybridge(scene, t1, t2, 28);
  bandedBuilding(scene, 50, -58, 30, 14, 7);
  tower(scene, 58, -36, 10, 10, 70, { round: true });
  tower(scene, -62, 38, 10, 10, 46); tower(scene, -40, 60, 11, 11, 64); tower(scene, -40, 38, 8, 8, 34, { round: true });
  const t3 = tower(scene, 60, 58, 13, 13, 96), t4 = tower(scene, 40, 40, 10, 10, 52, { garden: true });
  skybridge(scene, t3, t4, 36);
  // skærme på nogle tårnfacader
  [[-60, -52.8, 0], [60, 50.2, Math.PI], [-62, 32.8, Math.PI]].forEach(([u, v, r], i) => { const s = makeScreen(9, 4, i * 2); const [x, z] = W(u, v); s.position.set(x, Y + 9, z); s.rotation.y = r === 0 ? 0 : Math.PI; scene.add(s); });
}
const fishes = [];

// ---------- Busstoppesteder ----------
function busStops(scene) {
  [[-19, -40, -Math.PI / 2], [19, 38, Math.PI / 2], [-40, 19, 0], [40, -19, Math.PI]].forEach(([u, v, face], i) => {
    const [x, z] = W(u, v);
    const g = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 1.8), M.white); roof.position.y = 2.7;
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 0.1), M.glass); back.position.set(0, 1.4, -0.8);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 0.5), M.lime); seat.position.set(0, 0.55, -0.5);
    [-2.1, 2.1].forEach((px) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.7, 0.15), M.white); p.position.set(px, 1.35, -0.8); g.add(p); });
    const scr = makeScreen(1.6, 2.2, i + 1); scr.position.set(2.5, 1.4, 0); scr.rotation.y = Math.PI / 2;
    g.add(roof, back, seat, scr); g.position.set(x, Y, z); g.rotation.y = face; scene.add(g);
    const fx = Math.sin(face), fz = Math.cos(face);
    poi('wait', 'busstoppestedet', u + fx * 0.6 - fz * 0.8, v + fz * 0.6 + fx * 0.8, face);
    poi('sit', 'busstoppestedet', u - fx * 0.3 + fz * 0.8, v - fz * 0.3 - fx * 0.8, face, { seat: true, lines: 'bus' });
    boxCol(x - fx * 0.8, z - fz * 0.8, Math.abs(fz) * 2.2 + 0.15, Math.abs(fx) * 2.2 + 0.15);
  });
}

// ---------- Biler ----------
const CAR_COLORS = [0xffffff, 0x1e8fff, 0x37d43a, 0xff8a1e, 0xffd21e, 0xff4fa3, 0x1ee0c8, 0xe8f4ff, 0xc8d4e0];
function makeCar(color) {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.1, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fd8ff, roughness: 0, metalness: 0.6, clearcoat: 1 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.4, 8, 20), paint); body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.55); body.position.y = 0.75;
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), glass); cabin.scale.set(0.85, 0.55, 1.3); cabin.position.set(0, 1.15, -0.1);
  const wg = new THREE.TorusGeometry(0.3, 0.14, 8, 20);
  [[-0.78, 1.1], [0.78, 1.1], [-0.78, -1.1], [0.78, -1.1]].forEach(([x, z]) => { const w = new THREE.Mesh(wg, M.dark); w.rotation.y = Math.PI / 2; w.position.set(x, 0.42, z); car.add(w); });
  const lm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff6ff, emissiveIntensity: 2 });
  [-0.45, 0.45].forEach((x) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lm); l.position.set(x, 0.75, 1.95); car.add(l); });
  body.castShadow = cabin.castShadow = true; car.add(body, cabin);
  return car;
}

// ---------- Monorail rundt om byen ----------
function monorail(scene) {
  const R = CITY.half - 6, H = 10;
  [[0, -R, R * 2, 'x'], [0, R, R * 2, 'x'], [-R, 0, R * 2, 'z'], [R, 0, R * 2, 'z']].forEach(([u, v, len, ax]) => {
    const [x, z] = W(u, v);
    box(scene, M.white, x, Y + H, z, ax === 'x' ? len + 2 : 1.6, 1, ax === 'x' ? 1.6 : len + 2);
    box(scene, M.lime, x, Y + H + 0.55, z, ax === 'x' ? len + 2 : 0.5, 0.15, ax === 'x' ? 0.5 : len + 2, false);
  });
  const pillars = [];
  [-R, -50, 0, 50, R].forEach((k) => pillars.push([k, -R], [k, R], [-R, k], [R, k]));
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 0.8, H, 16), M.white, pillars.length);
  const m4 = new THREE.Matrix4();
  pillars.forEach(([u, v], i) => { const [x, z] = W(u, v); m4.makeTranslation(x, Y + H / 2, z); pm.setMatrixAt(i, m4); circCol(x, z, 0.9); });
  scene.add(pm);
  const train = Array.from({ length: 3 }, (_, i) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 6, 8, 20), new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.1, clearcoat: 1 }));
    b.rotation.x = Math.PI / 2; b.scale.set(1, 1, 0.9);
    const win = new THREE.Mesh(new THREE.CapsuleGeometry(1.42, 5.4, 6, 20), new THREE.MeshPhysicalMaterial({ color: 0x5fb8f5, roughness: 0, metalness: 0.5, clearcoat: 1 }));
    win.rotation.x = Math.PI / 2; win.scale.set(1.01, 1.01, 0.35); win.position.y = 0.45;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.2, 8.4), M.lime); stripe.position.y = -0.45;
    g.add(b, win, stripe); g.userData.dyn = true; scene.add(g); return { g, off: i * 9.2 };
  });
  const per = R * 8;
  return (t) => {
    const s0 = (t * 14) % per;
    train.forEach(({ g, off }) => {
      let s = (s0 - off + per) % per; let u, v, ang;
      if (s < 2 * R) { u = -R + s; v = -R; ang = Math.PI / 2; }
      else if ((s -= 2 * R) < 2 * R) { u = R; v = -R + s; ang = 0; }
      else if ((s -= 2 * R) < 2 * R) { u = R - s; v = R; ang = -Math.PI / 2; }
      else { s -= 2 * R; u = -R; v = R - s; ang = Math.PI; }
      const [x, z] = W(u, v); g.position.set(x, Y + H + 2.2, z); g.rotation.y = ang;
    });
  };
}

// ---------- Byg det hele ----------
export function buildCity(scene) {
  buildStreets(scene);
  buildBlocks(scene);
  busStops(scene);
  const train = monorail(scene);
  // biler: hver bil kører ad én vej og kommer ind fra den anden side
  const cars = [];
  LINES.forEach((L, li) => [1, -1].forEach((dir) => ['x', 'z'].forEach((axis) => {
    if ((li + (axis === 'x' ? 1 : 0)) % 2 && dir < 0) return;
    const car = makeCar(pick(CAR_COLORS)); car.userData.dyn = true; scene.add(car);
    cars.push({ car, axis, L, dir, s: rand(-CITY.half, CITY.half), speed: rand(8, 12), lane: L + dir * 1.9 * (axis === 'z' ? -1 : 1) });
  })));
  screens.forEach((s) => s.draw(Math.random() * 30));
  let adClock = 0;
  const update = (dt, t, player) => {
    for (const c of cars) {
      const [px, pz] = c.axis === 'z' ? [c.lane, c.s + c.dir * 4] : [c.s + c.dir * 4, c.lane];
      const [wx, wz] = W(px, pz);
      let blocked = Math.hypot(player.position.x - wx, player.position.z - wz) < 3;
      if (!blocked) for (const o of cars) if (o !== c && o.axis === c.axis && o.lane === c.lane && (o.s - c.s) * c.dir > 0 && (o.s - c.s) * c.dir < 7) { blocked = true; break; }
      if (!blocked) c.s += c.dir * c.speed * dt;
      if (c.s > CITY.half + 2) c.s = -CITY.half - 2; if (c.s < -CITY.half - 2) c.s = CITY.half + 2;
      const [x, z] = c.axis === 'z' ? W(c.lane, c.s) : W(c.s, c.lane);
      c.car.position.set(x, Y + 0.04, z);
      c.car.rotation.y = c.axis === 'z' ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      const d = Math.hypot(player.position.x - x, player.position.z - z);
      if (d < 2.2 && d > 0.01) { const k = (2.2 - d) / d; player.position.x += (player.position.x - x) * k; player.position.z += (player.position.z - z) * k; }
    }
    train(t);
    fishes.forEach((f) => { const a = t * f.sp + f.ph; f.fish.position.set(f.c.x + Math.cos(a) * f.r, f.c.y + f.y + Math.sin(t + f.ph) * 0.2, f.c.z + Math.sin(a) * f.r); f.fish.rotation.y = -a + (f.sp > 0 ? 0 : Math.PI); });
    adClock += dt; if (adClock > 0.25) { adClock = 0; let n = 0; for (const s of screens) { s.obj.getWorldPosition(_sp); if (_sp.distanceToSquared(player.position) < 3600 && n < 6) { s.draw(t); n++; } } }
  };
  return update;
}
export const insideBuilding = (x, z) => buildings.find((b) => x > b.rect.minX && x < b.rect.maxX && z > b.rect.minZ && z < b.rect.maxZ) || null;
export const cityLocal = W;
