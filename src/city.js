// Den store glasby: gadenet med karréer, bygninger med luft imellem, bygninger man kan gå ind i,
// biler, monorail, busstoppesteder og "points of interest" som NPC'erne bruger i deres hverdag.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './terrain.js';
import { buildShops, doorClear } from './shops.js';
import { addCityWater } from './citywater.js';
import { buildMetro, UNDER_Y } from './metro.js';
const waterSpots = { pools: [], fountain: null, pond: null, falls: [] };
import { addTrees } from './details.js';
import { glowMats } from './weather.js';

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
  const m = new THREE.MeshPhysicalMaterial({ map: t, metalness: 0.35, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6, emissive: 0xffe8b0, emissiveMap: t, emissiveIntensity: 0 });
  glowMats.push({ mat: m, day: 0, night: 0.55 });   // lys i vinduerne om natten
  return m;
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
let colY = null;   // når sat: kollisioner gælder kun i denne højde (fx en lejlighed oppe i et tårn)
const yr = () => (colY ? { y0: colY[0], y1: colY[1] } : {});
const boxCol = (cx, cz, hw, hd) => colliders.push({ type: 'box', minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd, ...yr() });
const circCol = (x, z, r) => colliders.push({ type: 'circle', x, z, r, ...yr() });
// Kollisioner slås op i et gitter, så hver figur kun tjekker tingene tæt på sig (mindre lag)
const CELL = 8, grid = new Map(); let gridN = -1;
const key = (i, j) => i * 100003 + j;
function buildGrid() {
  grid.clear(); gridN = colliders.length;
  for (const c of colliders) {
    const [x0, x1, z0, z1] = c.type === 'circle' ? [c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r] : [c.minX, c.maxX, c.minZ, c.maxZ];
    for (let i = Math.floor((x0 - 1.6) / CELL); i <= Math.floor((x1 + 1.6) / CELL); i++)
      for (let j = Math.floor((z0 - 1.6) / CELL); j <= Math.floor((z1 + 1.6) / CELL); j++) {
        const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c);
      }
  }
}
const EMPTY = [];
export const markCollidersDirty = () => { gridN = -1; };
export function pushOut(p, rad) {
  if (gridN !== colliders.length) buildGrid();
  for (const c of grid.get(key(Math.floor(p.x / CELL), Math.floor(p.z / CELL))) || EMPTY) {
    if (c.off || (c.y0 !== undefined && (p.y < c.y0 || p.y > c.y1))) continue;
    if (c.y0 === undefined && p.y < CITY.y - 6) continue;   // under jorden (metroen)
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
    if (c.off || (c.y0 !== undefined && (c.y0 > 3 || c.y1 < CITY.y - 3)) || c.type !== 'box' || (c.maxX - c.minX < 2 && c.maxZ - c.minZ < 2)) continue;
    const minX = c.minX - 0.8, maxX = c.maxX + 0.8, minZ = c.minZ - 0.8, maxZ = c.maxZ + 0.8;
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    const clip = (p, q) => { if (Math.abs(p) < 1e-9) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
    if (clip(-dx, ax - minX) && clip(dx, maxX - ax) && clip(-dz, az - minZ) && clip(dz, maxZ - az) && t0 <= t1) return true;
  }
  return false;
}

// ---------- Bygninger ----------
const late = [];   // ting der bygges til sidst
export const buildings = [];  // bygninger man kan gå ind i
export const pois = [];       // steder NPC'erne laver noget
const poi = (type, place, u, v, face, extra = {}) => { const [x, z] = W(u, v); pois.push({ type, place, x, z, face, occupied: null, ...extra }); };

function box(scene, mat, cx, cy, cz, w, h, d, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(cx, cy, cz); m.castShadow = shadow; m.receiveShadow = true;
  scene.add(m); return m;
}

// En hul bygning med glasvægge, hvide rammer, dør og tag. Lokale koordinater (u,v) for midten.
function hollow(scene, { id, name, u, v, w, d, h, door, doorW = 6, glassRoof = false, upper = 0, roof = null }) {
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
  // høje etager ovenpå (kan ikke gås ind i) og noget på taget
  if (upper > 0) {
    const ub = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, upper, d - 1.2), facadeMat(Math.max(w, d), upper)); ub.position.set(cx, Y + h + 0.6 + upper / 2, cz); ub.castShadow = true; scene.add(ub);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(scene, M.lime, cx + sx * (w / 2 - 0.6), Y + h + 0.6 + upper / 2, cz + sz * (d / 2 - 0.6), 0.45, upper, 0.45, false));
    box(scene, M.white, cx, Y + h + 0.6 + upper, cz, w - 0.6, 1.0, d - 0.6, false);
    if (roof) roofTop(scene, cx, cz, w - 1.6, d - 1.6, Y + h + 1.1 + upper, roof);
  }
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
// ---------- Ting på tagene ----------
export const spinners = [];   // vindmøllevinger og lys der blinker
function roofTop(scene, x, z, w, d, y, kind) {
  const B = batcher(), at = (dx, dz) => [x - CITY.x + dx, z - CITY.z + dz], yy = y - Y;
  if (kind === 'garden') {
    B.add(M.grass, new THREE.BoxGeometry(w, 0.4, d).translate(x, y + 0.2, z));
    for (let k = 0; k < Math.max(3, Math.round(w * d / 40)); k++) { const [a, b] = at(rand(-w / 2 + 1, w / 2 - 1), rand(-d / 2 + 1, d / 2 - 1)); B.ball(M.leaf, a, yy + 1.2, b, rand(0.7, 1.3)); B.cyl(M.trunk, a, yy + 0.6, b, 0.08, 0.1, 0.8, 6); }
    for (let k = 0; k < 10; k++) { const [a, b] = at(rand(-w / 2 + 0.5, w / 2 - 0.5), rand(-d / 2 + 0.5, d / 2 - 0.5)); B.ball(new THREE.MeshPhysicalMaterial({ color: pick([0xff4fa3, 0xffd21e, 0xffffff, 0xa45cff]), clearcoat: 1 }), a, yy + 0.5, b, 0.15); }
  } else if (kind === 'turbine') {
    [-1, 1].forEach((sd) => { const px = x + sd * w / 4, pz = z;
      B.add(M.white, new THREE.CylinderGeometry(0.15, 0.3, 9, 10).translate(px, y + 4.5, pz));
      const hub = new THREE.Group(); hub.position.set(px, y + 9, pz + 0.4);
      for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.6, 0.08).translate(0, 1.8, 0), M.white); bl.rotation.z = (k * Math.PI * 2) / 3; hub.add(bl); }
      hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), M.lime)); hub.userData.dyn = true; scene.add(hub); spinners.push({ o: hub, sp: rand(1.2, 2) }); });
  } else if (kind === 'heli') {
    B.add(new THREE.MeshPhysicalMaterial({ color: 0x5a6e82, roughness: 0.4 }), new THREE.CylinderGeometry(Math.min(w, d) / 2 - 0.5, Math.min(w, d) / 2 - 0.5, 0.2, 40).translate(x, y + 0.1, z));
    B.add(M.lime, new THREE.TorusGeometry(Math.min(w, d) / 2 - 1.2, 0.15, 6, 40).rotateX(Math.PI / 2).translate(x, y + 0.22, z));
    B.add(M.paint, new THREE.BoxGeometry(0.5, 0.05, 3).translate(x - 1, y + 0.23, z)); B.add(M.paint, new THREE.BoxGeometry(0.5, 0.05, 3).translate(x + 1, y + 0.23, z)); B.add(M.paint, new THREE.BoxGeometry(2, 0.05, 0.5).translate(x, y + 0.23, z));
    const heli = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xff4fa3, roughness: 0.1, clearcoat: 1 })); body.scale.set(1, 0.9, 1.5);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 3, 8), body.material); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.3, -2.4);
    const win = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); win.position.set(0, 0.2, 0.7); win.rotation.x = Math.PI / 2.4;
    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 2.4), M.white); skid.position.y = -1.0;
    const rotor = new THREE.Group(); rotor.position.y = 1.25; rotor.add(new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 0.25), M.white), new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 5), M.white));
    heli.add(body, tail, win, skid, rotor); heli.position.set(x, y + 1.1, z); heli.rotation.y = rand(0, 6); scene.add(heli); rotor.userData.dyn = true; spinners.push({ o: rotor, sp: 0.4, axis: 'y' });
  } else if (kind === 'antenna') {
    B.add(M.white, new THREE.CylinderGeometry(0.12, 0.35, 16, 8).translate(x, y + 8, z));
    [4, 8, 12].forEach((hh) => B.add(M.white, new THREE.TorusGeometry(0.8 - hh * 0.03, 0.06, 6, 20).rotateX(Math.PI / 2).translate(x, y + hh, z)));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b3b })); lamp.position.set(x, y + 16.2, z); lamp.userData.dyn = true; scene.add(lamp); spinners.push({ o: lamp, blink: true });
    B.add(new THREE.MeshPhysicalMaterial({ color: 0x1e3a5a, metalness: 0.6, roughness: 0.2, clearcoat: 1 }), new THREE.BoxGeometry(w * 0.6, 0.12, d * 0.4).rotateX(-0.25).translate(x, y + 0.6, z + d * 0.25));   // solceller
  } else if (kind === 'screen') {
    const sc = makeScreen(Math.min(12, w - 2), 4.5, Math.floor(rand(0, 7))); sc.position.set(x, y + 3.6, z); sc.rotation.y = rand(0, 1) < 0.5 ? 0 : Math.PI / 2; scene.add(sc);
    B.add(M.white, new THREE.BoxGeometry(0.3, 3.4, 0.3).translate(x - 2, y + 1.2, z)); B.add(M.white, new THREE.BoxGeometry(0.3, 3.4, 0.3).translate(x + 2, y + 1.2, z));
  } else if (kind === 'dome') {
    B.add(M.glass, new THREE.SphereGeometry(Math.min(w, d) / 2 - 0.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z));
    B.add(M.lime, new THREE.TorusGeometry(Math.min(w, d) / 2 - 0.5, 0.15, 6, 40).rotateX(Math.PI / 2).translate(x, y + 0.05, z));
    for (let k = 0; k < 5; k++) { const [a, b] = at(rand(-2, 2), rand(-2, 2)); B.ball(M.leaf, a, yy + 1, b, rand(0.6, 1)); }
  }
  B.flush(scene);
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
  [-0.6, 0.6].forEach((o) => { const ox = Math.cos(face) * o, oz = -Math.sin(face) * o; poi('sit', place, u + ox + Math.sin(face) * 0.2, v + oz + Math.cos(face) * 0.2, face, { seat: true, sh: 0.58 }); });
  boxCol(x, z, Math.abs(Math.cos(face)) * 1.2 + Math.abs(Math.sin(face)) * 0.3, Math.abs(Math.sin(face)) * 1.2 + Math.abs(Math.cos(face)) * 0.3);
}
function officeChair(scene, u, v) {
  const [x, z] = W(u, v);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.5, 16), M.lime); c.position.set(x, Y + 0.3, z);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.25, 0.1, 12), M.dark); st.position.set(x, Y + 0.05, z); scene.add(c, st);
}
function cafeTable(scene, u, v, place, building, group = 'cafe') {
  const [x, z] = W(u, v);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 24), M.white); top.position.set(x, Y + 0.9, z);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 0.9, 12), M.white); leg.position.set(x, Y + 0.45, z);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.15, 12), M.lime); cup.position.set(x + 0.2, Y + 1.0, z);
  scene.add(top, leg, cup); circCol(x, z, 0.75);
  [0, Math.PI].forEach((a) => {
    const su = u + Math.sin(a) * 1.25, sv = v + Math.cos(a) * 1.25;
    const [sx, sz] = W(su, sv);
    const chair = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.5, 16), M.lime); chair.position.set(sx, Y + 0.25, sz); scene.add(chair);
    poi('sit', place, su, sv, a + Math.PI, { seat: true, building, lines: 'cafe', group, sh: 0.5 });
  });
}
function shopCounter(scene, u, v, face, colors, place, building, extra = {}) {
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
  poi('shop', place, u + Math.sin(face) * 1.6, v + Math.cos(face) * 1.6, face + Math.PI, { building, ...extra });
  poi('staff', place, u - Math.sin(face) * 1.05, v - Math.cos(face) * 1.05, face, { building });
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
    // fliser i bløde blågrå toner, så jorden ikke er helt hvid
    const tones = ['#b6cad8', '#bfd2df', '#aec3d3', '#c6d7e2', '#b2c8d9'];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = tones[(x * 3 + y * 7 + ((x + y) % 2)) % tones.length]; g.fillRect(x * 64, y * 64, 64, 64); }
    g.fillStyle = '#93abbe';
    for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 1, 0, 2, w); g.fillRect(0, i * 64 - 1, w, 2); }
  }, [60, 60]);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(CITY.half * 2 + 4, CITY.half * 2 + 4),
    new THREE.MeshPhysicalMaterial({ map: tiles, roughness: 0.3, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 0.7 }));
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
  // ikke foran dit hus
  const clear = ([u, v]) => !(u > -94 && u < -79 && v > -47 && v < -33) && doorClear(u, v);
  for (const list of [lampSpots, treeSpots]) { const keep = list.filter(clear); list.length = 0; list.push(...keep); }
  // lygter og træer sættes først, når alle bygninger står, så de ikke står inde i dem
  late.push(() => {
  const free = ([u, v]) => { const [x, z] = W(u, v); return !buildings.some((b) => !b.floorY && x > b.rect.minX - 1.5 && x < b.rect.maxX + 1.5 && z > b.rect.minZ - 1.5 && z < b.rect.maxZ + 1.5)
    && !colliders.some((c) => c.type === 'box' && !c.y0 && c.maxX - c.minX > 2.5 && c.maxZ - c.minZ > 2.5 && x > c.minX - 1.2 && x < c.maxX + 1.2 && z > c.minZ - 1.2 && z < c.maxZ + 1.2)
    && !colliders.some((c) => c.type === 'circle' && c.r > 2 && Math.hypot(x - c.x, z - c.z) < c.r + 1.2); };
  for (const list of [lampSpots, treeSpots]) { const keep = list.filter(free); list.length = 0; list.push(...keep); }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 5, 8), M.white, lampSpots.length);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 1.4 }); glowMats.push({ mat: lampMat, day: 1.2, night: 4 });
  const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 16, 8), lampMat, lampSpots.length);
  const m4 = new THREE.Matrix4();
  lampSpots.forEach(([u, v], i) => { const [x, z] = W(u, v); circCol(x, z, 0.2); m4.makeTranslation(x, Y + 2.5, z); pole.setMatrixAt(i, m4); m4.makeTranslation(x, Y + 5.2, z); globe.setMatrixAt(i, m4); });
  scene.add(pole, globe);
  const tspots = treeSpots.filter(([u, v]) => Math.abs(u) < CITY.half - 2 && Math.abs(v) < CITY.half - 2 && !LINES.some((L) => Math.abs(u - L) < ROAD_HW + 1 && Math.abs(v) < 200 && Math.abs(v - L) < 999 && false));
  addTrees(scene, tspots.filter(([u, v]) => !LINES.some((L) => Math.abs(u - L) < ROAD_HW + 0.5) && !LINES.some((L) => Math.abs(v - L) < ROAD_HW + 0.5))
    .map(([u, v]) => { const [x, z] = W(u, v); circCol(x, z, 0.35); return [x, Y, z, rand(1.0, 1.25)]; }));
  });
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

// ---------- Indgange til tårnene ----------
export const places = [];  // steder NPC'erne går ind i (og er væk et stykke tid): { name, kind, door:[x,z], line }
function entrance(scene, u, v, face, name, kind, line) {
  const [x, z] = W(u, v), fx = Math.sin(face), fz = Math.cos(face);
  const g = new THREE.Group();
  const door = new THREE.Mesh(new THREE.BoxGeometry(3, 3.4, 0.12), new THREE.MeshPhysicalMaterial({ color: 0x8fd8ff, emissive: 0x2a8fd0, emissiveIntensity: 0.3, roughness: 0, metalness: 0.4 }));
  door.position.y = 1.7;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 0.3), M.lime); frame.position.y = 3.5;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 2.2), M.white); canopy.position.set(0, 3.9, 1);
  g.add(door, frame, canopy); g.position.set(x + fx * 0.08, Y, z + fz * 0.08); g.rotation.y = face; scene.add(g);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), M.lime); mat.rotation.x = -Math.PI / 2; mat.rotation.z = face; mat.position.set(x + fx * 1, Y + 0.06, z + fz * 1); scene.add(mat);
  places.push({ name, kind, line, door: [x + fx * 2.2, z + fz * 2.2] });
}

// ---------- Dit eget hus (låst, du har nøglen) ----------
export const playerHome = { seats: [], beds: [], fridges: [], door: null };
function playerHouse(scene) {
  const U = -86.5, V = -40, w = 11, d = 10;
  hollow(scene, { id: 'home', name: 'Dit hus', u: U, v: V, w, d, h: 4.2, door: 'e', doorW: 3 });
  const [dx, dz] = W(U + w / 2, V);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.4, 3), new THREE.MeshPhysicalMaterial({ color: 0x5fd3ff, roughness: 0, metalness: 0.3, transparent: true, opacity: 0.6, clearcoat: 1 }));
  panel.position.set(dx, Y + 1.7, dz); panel.userData.dyn = true; scene.add(panel);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M.lime); knob.position.set(0.12, 0, 1.1); panel.add(knob);
  const col = { type: 'box', minX: dx - 0.3, maxX: dx + 0.3, minZ: dz - 1.6, maxZ: dz + 1.6 }; colliders.push(col);
  playerHome.door = { panel, col, x: dx, z: dz, open: false, t: 0 };
  const B = batcher();
  const C = (hex, extra = {}) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.25, clearcoat: 0.6, ...extra });
  const blue = C(0x5fd3ff);
  // seng
  B.box(M.white, -90.6, 0.25, -42.6, 2.2, 0.5, 2.6); B.box(C(0xffffff), -90.6, 0.6, -42.6, 2.1, 0.2, 2.5); B.box(blue, -90.6, 0.73, -42.2, 2.15, 0.08, 1.7);
  B.box(M.white, -90.6, 0.9, -43.95, 2.3, 1.3, 0.15); B.ball(C(0xffffff), -90.6, 0.8, -43.5, 0.35, 1.6, 0.45, 0.8);
  boxCol(...W(-90.6, -42.6), 1.1, 1.3);
  playerHome.beds.push(W(-90.6, -42.6));
  // sofa og tv
  B.box(M.white, -84, 0.3, -36.2, 3, 0.6, 1); B.box(C(0x9be83a), -84, 0.65, -36.2, 2.9, 0.15, 0.9); B.box(C(0x9be83a), -84, 1.0, -35.75, 3, 0.7, 0.25);
  boxCol(...W(-84, -36.2), 1.5, 0.5);
  [-84.7, -83.3].forEach((u) => { const [x, z] = W(u, -36.6); playerHome.seats.push({ x, z, face: Math.PI, seat: true, sh: 0.72, place: 'din sofa' }); });
  const tv = makeScreen(2.6, 1.5, 5); const [tx, tz] = W(-84, -44.6); tv.position.set(tx, Y + 1.8, tz); scene.add(tv);
  B.box(M.white, -84, 0.3, -44.5, 3, 0.6, 0.6);
  { const [x, z] = W(-84, -40.5); const rug = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), C(0x9fe8ff)); rug.rotation.x = -Math.PI / 2; rug.position.set(x, Y + 0.07, z); scene.add(rug); }
  B.cyl(M.white, -84, 0.42, -40.5, 0.7, 0.7, 0.06, 28); B.cyl(M.white, -84, 0.2, -40.5, 0.1, 0.3, 0.4);
  // køkken med køleskab
  B.box(M.white, -91.4, 0.5, -37.5, 1, 1, 3.4); B.box(M.lime, -91.4, 1.03, -37.5, 1.04, 0.06, 3.44);
  B.box(M.white, -91.4, 1.1, -35.6, 1, 2.2, 0.9); B.box(C(0xc8d8e8, { metalness: 0.8, roughness: 0.15 }), -90.88, 1.3, -35.6, 0.04, 0.8, 0.05);
  boxCol(...W(-91.4, -36.9), 0.5, 2.2);
  playerHome.fridges.push(W(-90.2, -35.8));
  plantPot(scene, -82.2, -44.2, 0.5); plantPot(scene, -91, -40, 0.45);
  for (let k = 0; k < 3; k++) B.ball(C(0xffffff, { emissive: [0xff8ac8, 0x5fd3ff, 0x9be83a][k], emissiveIntensity: 0.8 }), -88 + k * 2, 3.6, -40, 0.28);
  B.flush(scene);
}

// ---------- Parken: blomsterbede og gartnernes skur ----------
export const flowerBeds = [];   // [x, z] for hvert bed (parkpasserne vander dem, og du kan få job som gartner)
export const jobSpots = {};     // hvor man kan få et job: { garden:[x,z], pizza:[x,z] }
function parkGarden(scene) {
  const B = batcher();
  const soil = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 });
  const cols = [0xff4fa3, 0xffd21e, 0xff8a1e, 0xa45cff, 0xffffff, 0xff3b3b].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.6 }));
  [[7.4, 57.4], [-7.4, 57.4], [7.4, 42.6], [-7.4, 42.6], [0, 34.8], [0, 65.2]].forEach(([u, v]) => {
    B.cyl(M.white, u, 0.2, v, 1.6, 1.7, 0.4, 28); B.cyl(soil, u, 0.41, v, 1.45, 1.45, 0.04, 28);
    for (let k = 0; k < 16; k++) { const a = rand(0, 6.28), r = rand(0, 1.3); B.ball(pick(cols), u + Math.cos(a) * r, 0.62 + rand(0, 0.15), v + Math.sin(a) * r, 0.14); B.cyl(M.leaf, u + Math.cos(a) * r, 0.5, v + Math.sin(a) * r, 0.02, 0.02, 0.2, 4); }
    const [x, z] = W(u, v); circCol(x, z, 1.7); flowerBeds.push([x, z]);
  });
  // gartnerskur
  B.box(M.wood, -14, 1.3, 44, 3.2, 2.6, 3); B.box(M.lime, -14, 2.75, 44, 3.6, 0.3, 3.4); B.box(M.dark, -12.38, 1, 44, 0.05, 2, 1.2);
  B.box(M.white, -12.3, 0.6, 46, 0.6, 1.2, 0.6); B.cyl(M.lime, -12.3, 1.3, 46, 0.25, 0.2, 0.3);
  boxCol(...W(-14, 44), 1.7, 1.6);

  jobSpots.garden = W(-11.6, 44);
  { const [x, z] = jobSpots.garden; const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 28), M.lime); ring.rotation.x = -Math.PI / 2; ring.position.set(x, Y + 0.06, z); scene.add(ring); }
  B.flush(scene);
}

// ---------- Lejlighedstårn med lobby, reception og elevatorer ----------
export const elevators = [];   // { name, lobby:[x,z], flat:[x,z], floorY } til spilleren
export const pools = [];   // svømmebassiner man kan bade i: { rect, y } (y = vandoverfladen)
function lobbyTower(scene, { id, name, u, v, w, d, door, floors, flat, price = 0, desc = '', penthouse = null, bigFlat = null }) {
  const LH = 6;
  const b = hollow(scene, { id, name, u, v, w, d, h: LH, door, doorW: 4 });
  const [cx, cz] = W(u, v), dir = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[door];
  const back = [-dir[0], -dir[1]], side = [dir[1], -dir[0]];
  const at = (f, s2) => [u + back[0] * f + side[0] * s2, v + back[1] * f + side[1] * s2];   // f: ind mod bagvæggen, s2: til siden
  const depth = (Math.abs(dir[0]) ? w : d) / 2, wide = (Math.abs(dir[0]) ? d : w) / 2;
  const rotFace = Math.atan2(dir[0], dir[1]);   // vender mod døren
  const B = batcher();
  colY = [-5, Y + LH];
  // reception med concierge
  const [ru, rv] = at(depth * 0.1, -wide + 2.6);
  B.box(M.white, ru, 0.55, rv, Math.abs(dir[0]) ? 1.2 : 3.2, 1.1, Math.abs(dir[0]) ? 3.2 : 1.2); B.box(M.lime, ru, 1.12, rv, Math.abs(dir[0]) ? 1.25 : 3.25, 0.06, Math.abs(dir[0]) ? 3.25 : 1.25);
  boxCol(...W(ru, rv), Math.abs(dir[0]) ? 0.6 : 1.6, Math.abs(dir[0]) ? 1.6 : 0.6);
  const [su, sv] = at(depth * 0.1 + 1.1, -wide + 2.6); poi('staff', name, su, sv, rotFace, { building: id });
  // sofaer, planter og postkasser
  [[-depth * 0.3, wide - 2.2]].forEach(([f, s2]) => {
    const [pu, pv] = at(f, s2);
    B.box(M.white, pu, 0.35, pv, Math.abs(dir[0]) ? 2.6 : 1, 0.7, Math.abs(dir[0]) ? 1 : 2.6);
    B.box(new THREE.MeshPhysicalMaterial({ color: 0x5fd3ff, roughness: 0.3 }), pu + side[0] * 0.35, 0.85, pv + side[1] * 0.35, Math.abs(dir[0]) ? 2.6 : 0.3, 0.6, Math.abs(dir[0]) ? 0.3 : 2.6);
    boxCol(...W(pu, pv), Math.abs(dir[0]) ? 1.3 : 0.5, Math.abs(dir[0]) ? 0.5 : 1.3);
    [-0.6, 0.6].forEach((o) => { const [qu, qv] = [pu - side[0] * 0.2 + back[0] * o, pv - side[1] * 0.2 + back[1] * o]; poi('sit', `lobbyen i ${name}`, qu, qv, Math.atan2(-side[0], -side[1]), { seat: true, building: id, sh: 0.7 }); });
  });
  plantPot(scene, ...at(-depth + 2, -wide + 1.5), 0.7); plantPot(scene, ...at(-depth + 2, wide - 1.5), 0.7);
  { const [mu, mv] = at(depth * 0.2, wide - 0.6); B.box(new THREE.MeshPhysicalMaterial({ color: 0xc8d8e8, metalness: 0.8, roughness: 0.15 }), mu, 1.3, mv, Math.abs(dir[0]) ? 2.4 : 0.4, 1.6, Math.abs(dir[0]) ? 0.4 : 2.4); }
  // elevatorer ved bagvæggen
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xd0e0ee, metalness: 0.85, roughness: 0.12 });
  [-1.8, 1.8].forEach((o) => {
    const [eu, ev] = at(depth - 0.35, o);
    B.box(steel, eu, 1.4, ev, Math.abs(dir[0]) ? 0.2 : 1.5, 2.8, Math.abs(dir[0]) ? 1.5 : 0.2);
    B.box(M.lime, eu, 2.95, ev, Math.abs(dir[0]) ? 0.25 : 1.9, 0.15, Math.abs(dir[0]) ? 1.9 : 0.25);
    const [lu, lv] = at(depth - 0.3, o); B.ball(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9be83a, emissiveIntensity: 1.5 }), lu, 3.3, lv, 0.1);
  });
  const elevFront = W(...at(depth - 1.8, 0));
  places.push({ name, kind: 'home', line: 'Jeg tager elevatoren hjem.', door: elevFront, building: id });
  colY = null;
  B.flush(scene);
  // etagerne ovenpå
  const fh = 3.4, base = LH + 0.6, bw = w - 2, bd = d - 2;
  // tårnets krop (med et hul, hvor den store lejlighed stikker ud til alle sider)
  const parts = bigFlat ? [[0, flat * fh], [(flat + 2) * fh, floors * fh]] : [[0, floors * fh]];
  const bodies = parts.map(([a, b2]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, b2 - a, bd), facadeMat(w, b2 - a)); m.position.set(cx, Y + base + (a + b2) / 2, cz); m.castShadow = true; scene.add(m); return m; });
  const A = batcher();
  const skip = new Set([flat + 1, penthouse ? floors - 1 : -1, ...(bigFlat ? [flat + 2] : [])]);   // lejlighederne er to etager høje (højt til loftet)
  for (let f = 1; f <= floors; f++) {
    const y = base + f * fh;
    if (!skip.has(f)) A.box(M.white, u, y - 0.15, v, bw + 0.8, 0.3, bd + 0.8);
    if (bigFlat && (f === flat + 1 || f === flat + 2)) continue;
    for (const sd of [-1, 1]) for (let k = 0; k < Math.floor(bw / 6); k++) {
      const bu = u - bw / 2 + 3 + k * 6, bv = v + sd * (bd / 2 + 0.8);
      A.box(M.white, bu, y - fh + 0.15, bv, 4.4, 0.3, 1.6); A.box(M.glass, bu, y - fh + 0.8, bv + sd * 0.78, 4.4, 1, 0.06); A.box(M.lime, bu, y - fh + 1.33, bv + sd * 0.78, 4.44, 0.08, 0.1);
      if ((f + k) % 3 === 0) A.ball(M.leaf, bu + 1.5, y - fh + 0.7, bv, 0.45);
    }
  }
  const top = base + floors * fh;
  A.box(M.white, u, top + 0.3, v, w, 0.6, d);
  if (!penthouse) { A.box(M.grass, u, top + 0.7, v, w - 2, 0.2, d - 2); for (let k = 0; k < 6; k++) A.ball(M.leaf, u + rand(-bw / 2 + 1, bw / 2 - 1), top + 1.3, v + rand(-bd / 2 + 1, bd / 2 - 1), rand(0.6, 1.1)); }
  const shell = [...bodies, ...A.flush(scene)];
  const lob = (o) => W(...at(depth - 1.8, o));
  if (flat !== undefined) flatInside(scene, { id, u, v, bw: bigFlat ? bigFlat.w : bw, bd: bigFlat ? bigFlat.d : bd, core: bigFlat ? [bw, bd] : null, floorY: Y + base + flat * fh, name, dir, back, side, depth: bd / 2, lobbyElev: penthouse ? lob(-1.8) : elevFront, floorNo: flat + 1, shell, fh, base, price, desc });
  if (penthouse) {
    const pf = flatInside(scene, { id: `${id}-pent`, u, v, bw, bd, floorY: Y + base + (floors - 2) * fh, name, dir, back, side, depth: bd / 2, lobbyElev: lob(1.8), floorNo: floors - 1, shell, fh, base, price: penthouse.price, desc: penthouse.desc, pent: true });
    roofTerrace(scene, { u, v, bw, bd, deckY: Y + top + 0.6, pf, name });
  }
  return b;
}
// et rektangel i verden ud fra to hjørner i lejlighedens egne (f, s)-mål
function wRect(L, f0, s0, f1, s1) { const [a, b] = W(...L(f0, s0)), [c, d] = W(...L(f1, s1)); return { minX: Math.min(a, c), maxX: Math.max(a, c), minZ: Math.min(b, d), maxZ: Math.max(b, d) }; }
// et rektangel minus et hul: fire stykker rundt om hullet
function splitRect(R, H) {
  return [{ minX: R.minX, maxX: R.maxX, minZ: R.minZ, maxZ: H.minZ }, { minX: R.minX, maxX: R.maxX, minZ: H.maxZ, maxZ: R.maxZ },
    { minX: R.minX, maxX: H.minX, minZ: H.minZ, maxZ: H.maxZ }, { minX: H.maxX, maxX: R.maxX, minZ: H.minZ, maxZ: H.maxZ }].filter((r) => r.maxX - r.minX > 0.01 && r.maxZ - r.minZ > 0.01);
}
// Den kæmpestore lejlighed: tyk hvid kant udenpå, skråstivere ned til tårnet, elevatorkerne i glas, indendørs pool, palmer og lounge
function bigFlatExtras(scene, B, hf, { L, H, Yo, bw, bd, core, poolR, shell }) {
  const { cx, cz, floorY, eHd, hw, hd } = hf, toW = (f, s2) => W(...L(f, s2));
  const C = (hex, extra = {}) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.2, clearcoat: 1, ...extra });
  const X = batcher();
  // udenpå: bund og tag med grønne bånd, og stivere ned til tårnet
  X.add(M.white, new THREE.BoxGeometry(bw + 0.6, 0.9, bd + 0.6).translate(cx, floorY - 0.5, cz));
  X.add(M.white, new THREE.BoxGeometry(bw + 0.6, 0.7, bd + 0.6).translate(cx, floorY + H + 0.4, cz));
  X.add(M.lime, new THREE.BoxGeometry(bw + 0.7, 0.14, bd + 0.7).translate(cx, floorY - 0.1, cz));
  X.add(M.lime, new THREE.BoxGeometry(bw + 0.7, 0.14, bd + 0.7).translate(cx, floorY + H + 0.8, cz));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const a = new THREE.Vector3(cx + sx * (core[0] / 2 - 0.2), floorY - 16, cz + sz * (core[1] / 2 - 0.2)), b = new THREE.Vector3(cx + sx * (bw / 2 - 1.5), floorY - 0.9, cz + sz * (bd / 2 - 1.5));
    const len = a.distanceTo(b), g = new THREE.CylinderGeometry(0.28, 0.4, len, 12);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    X.add(M.white, g);
  }
  // bobler på taget
  for (let k = 0; k < 10; k++) X.ball(new THREE.MeshPhysicalMaterial({ color: 0xbff0ff, roughness: 0, clearcoat: 1, transparent: true, opacity: 0.55 }), cx - CITY.x + rand(-hw + 2, hw - 2), floorY - Y + H + 1.2, cz - CITY.z + rand(-hd + 2, hd - 2), rand(0.4, 1.1));
  shell.push(...X.flush(scene));
  // elevatorkerne i glas omkring elevatoren
  { const [x, z] = toW(eHd + 1.1, 0);
    B.add(new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, roughness: 0, transparent: true, opacity: 0.3, emissive: 0x2ab0e0, emissiveIntensity: 0.3, depthWrite: false }), new THREE.CylinderGeometry(1.5, 1.5, H, 28, 1, true).translate(x, floorY + H / 2, z));
    B.add(M.lime, new THREE.TorusGeometry(1.5, 0.07, 8, 36).rotateX(Math.PI / 2).translate(x, floorY + 0.1, z));
    colliders.push({ type: 'circle', x, z, r: 1.4, y0: floorY - 1.5, y1: floorY + H });
    hf.blocks.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.6, maxZ: z + 1.6 }); }
  // indendørs pool, sænket ned i gulvet
  { const P = poolR, depth = 1.2, pw = P.maxX - P.minX, pd = P.maxZ - P.minZ, px = (P.minX + P.maxX) / 2, pz = (P.minZ + P.maxZ) / 2;
    upperFloors.push({ rect: P, y: floorY - depth }); pools.push({ rect: P, y: floorY - 0.15 });
    B.add(C(0x5fd3ff), new THREE.BoxGeometry(pw, 0.05, pd).translate(px, floorY - depth, pz));
    [[px, P.minZ, pw, 0.05], [px, P.maxZ, pw, 0.05], [P.minX, pz, 0.05, pd], [P.maxX, pz, 0.05, pd]].forEach(([x, z, a, b2]) => B.add(C(0xbff0ff), new THREE.BoxGeometry(a, depth, b2).translate(x, floorY - depth / 2, z)));
    B.add(new THREE.MeshPhysicalMaterial({ color: 0x38c8ff, emissive: 0x0a7ad0, emissiveIntensity: 0.35, roughness: 0, transparent: true, opacity: 0.6, depthWrite: false }), new THREE.BoxGeometry(pw, depth - 0.15, pd).translate(px, floorY - depth / 2 - 0.08, pz));
    [[px, P.minZ - 0.15, pw + 0.6, 0.3], [px, P.maxZ + 0.15, pw + 0.6, 0.3], [P.minX - 0.15, pz, 0.3, pd], [P.maxX + 0.15, pz, 0.3, pd]].forEach(([x, z, a, b2]) => B.add(M.white, new THREE.BoxGeometry(a, 0.1, b2).translate(x, floorY + 0.05, z)));
    hf.blocks.push({ minX: P.minX - 0.4, maxX: P.maxX + 0.4, minZ: P.minZ - 0.4, maxZ: P.maxZ + 0.4 });
    // liggestole langs poolen
    [5, 9, 13].forEach((s2) => { const [x, z] = toW(-9.6, s2), face = Math.atan2(-hf.back[0], -hf.back[1]);
      B.add(M.white, new THREE.BoxGeometry(0.8, 0.3, 2).rotateY(face).translate(x, floorY + 0.15, z)); B.add(C(0xff8ac8), new THREE.BoxGeometry(0.75, 0.1, 1.9).rotateY(face).translate(x, floorY + 0.35, z));
      upperSeats.push({ x, z, y: floorY, face: face + Math.PI, seat: true, lie: true, lieH: 0.45, place: 'liggestolen ved poolen' });
      hf.blocks.push({ minX: x - 1.1, maxX: x + 1.1, minZ: z - 1.1, maxZ: z + 1.1 }); }); }
  // palmer i store krukker rundt i lejligheden
  for (const [f, s2] of [[-hd + 1.2, -hw + 1.2], [-hd + 1.2, 8], [hd - 1.2, hw - 1.2], [-1, -hw + 1.2], [-1, 16.5], [-10, 1.5], [3, 1.5], [6, -8]]) {
    const [x, z] = toW(f, s2);
    B.add(M.white, new THREE.CylinderGeometry(0.55, 0.42, 0.9, 18).translate(x, floorY + 0.45, z));
    B.add(C(0x8a6a3a, { clearcoat: 0.2 }), new THREE.CylinderGeometry(0.1, 0.14, 2.6, 8).translate(x, floorY + 2.1, z));
    for (let k = 0; k < 6; k++) B.add(M.leaf, new THREE.SphereGeometry(0.75, 10, 6).scale(1.4, 0.22, 0.55).rotateY(k * 1.05).translate(x + Math.sin(k * 1.05) * 0.8, floorY + 3.3, z + Math.cos(k * 1.05) * 0.8));
    colliders.push({ type: 'circle', x, z, r: 0.6, y0: floorY - 1.5, y1: floorY + 5 });
    hf.blocks.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
  }
  // flere hængende glaskugler og lysringe i loftet
  const cols = [0xff8ac8, 0x5fd3ff, 0x9be83a, 0xffd21e, 0xa45cff];
  for (let k = 0; k < 16; k++) {
    const [x, z] = toW(rand(-hd + 3, hd - 3), rand(-hw + 3, hw - 3)), drop = rand(1.4, 3), y = floorY + H - drop, c = cols[k % 5];
    B.add(new THREE.MeshBasicMaterial({ color: 0xdde8f2 }), new THREE.CylinderGeometry(0.01, 0.01, drop, 4).translate(x, y + drop / 2, z));
    B.add(new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0, clearcoat: 1, transparent: true, opacity: 0.85 }), new THREE.SphereGeometry(0.32, 20, 14).translate(x, y, z));
  }
  [[-hd + 10, 9], [8, -12], [8, 12], [-12, -12]].forEach(([f, s2]) => { const [x, z] = toW(f, s2); B.add(new THREE.MeshBasicMaterial({ color: 0xbff0ff }), new THREE.TorusGeometry(2.2, 0.08, 8, 48).rotateX(Math.PI / 2).translate(x, floorY + H - 0.05, z)); });
}

// Din lejlighed oppe i tårnet: hele etagen, med glas hele vejen rundt og udsigt over byen
export const homeFlats = [];   // lejligheder du kan eje: { id, name, floorNo, price, cx, cz, rect, floorY, back, side, hw, hd, elev }
function flatInside(scene, { id, u, v, bw, bd, floorY, name, back, side, lobbyElev, floorNo, shell, fh, base, price, desc, pent = false, core = null }) {
  const H = 2 * fh - 0.45;   // højt til loftet: lejligheden går over to etager
  const [cx, cz] = W(u, v), hw = bw / 2 - 0.3, hd = bd / 2 - 0.3;
  const rect = { minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd };
  buildings.push({ id: `flat-${id}`, name: pent ? `Penthouset i ${name}` : `Lejligheden i ${name}`, rect, ceil: floorY + H, floorY });
  const L = (f, s2) => [u + back[0] * f + side[0] * s2, v + back[1] * f + side[1] * s2];
  const big = !!core, eHd = big ? (Math.abs(back[0]) ? core[0] : core[1]) / 2 - 0.3 : hd;   // elevatoren sidder i tårnets kerne
  const poolR = big ? wRect(L, -8, 3, 1, 15) : null;
  if (poolR) for (const r of splitRect(rect, poolR)) upperFloors.push({ rect: r, y: floorY }); else upperFloors.push({ rect, y: floorY });
  colY = [floorY - 1.5, floorY + 5];
  [[cx, rect.minZ, hw, 0.1], [cx, rect.maxZ, hw, 0.1], [rect.minX, cz, 0.1, hd], [rect.maxX, cz, 0.1, hd]].forEach(([x, z, a, b2]) => colliders.push({ type: 'box', minX: x - a, maxX: x + a, minZ: z - b2, maxZ: z + b2, y0: floorY - 1.5, y1: floorY + H }));
  const B = batcher(), Yo = floorY - Y;
  const C = (hex, extra = {}) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.25, clearcoat: 0.6, ...extra });
  // indvendige glasruder og gulv
  if (poolR) for (const r of splitRect({ minX: cx - bw / 2 + 0.2, maxX: cx + bw / 2 - 0.2, minZ: cz - bd / 2 + 0.2, maxZ: cz + bd / 2 - 0.2 }, poolR)) B.add(Y2K.floor(), new THREE.BoxGeometry(r.maxX - r.minX, 0.06, r.maxZ - r.minZ).translate((r.minX + r.maxX) / 2, floorY + 0.03, (r.minZ + r.maxZ) / 2));
  else B.add(Y2K.floor(), new THREE.BoxGeometry(bw - 0.4, 0.06, bd - 0.4).translate(cx, floorY + 0.03, cz));
  [[0, -hd, bw - 0.4, 0.05], [0, hd, bw - 0.4, 0.05], [-hw, 0, 0.05, bd - 0.4], [hw, 0, 0.05, bd - 0.4]].forEach(([ox, oz, a, b2]) => B.add(M.glass, new THREE.BoxGeometry(a, H, b2).translate(cx + ox, floorY + H / 2, cz + oz)));
  B.add(new THREE.MeshStandardMaterial({ color: 0xf4f8fb, emissive: 0xdde8f0, emissiveIntensity: 0.7 }), new THREE.BoxGeometry(bw - 0.4, 0.05, bd - 0.4).translate(cx, floorY + H + 0.05, cz));   // loft
  // lysbånd oppe under loftet
  B.add(M.lime, new THREE.BoxGeometry(bw - 0.5, 0.08, 0.12).translate(cx, floorY + H - 0.1, cz - bd / 2 + 0.45)); B.add(M.lime, new THREE.BoxGeometry(bw - 0.5, 0.08, 0.12).translate(cx, floorY + H - 0.1, cz + bd / 2 - 0.45));
  // elevator ved bagvæggen (samme side som i lobbyen)
  const steel = C(0xd0e0ee, { metalness: 0.85, roughness: 0.12 });
  const [eu, ev] = L(eHd - 0.2, 0); B.box(steel, eu, Yo + 1.4, ev, Math.abs(back[0]) ? 0.2 : 1.6, 2.8, Math.abs(back[0]) ? 1.6 : 0.2);
  B.box(M.lime, eu, Yo + 2.95, ev, Math.abs(back[0]) ? 0.25 : 2, 0.15, Math.abs(back[0]) ? 2 : 0.25);
  const flatElev = W(...L(eHd - 1.6, 0));
  elevators.push({ name, lobby: lobbyElev, flat: flatElev, floorY, floorNo, shell, fh, base: Y + base, y0: Y, home: true, flatId: id });
  const hf = { id, name, floorNo, price, desc, pent, cx, cz, rect, floorY, back, side, hw, hd, eHd, elev: flatElev, blocks: [] };
  homeFlats.push(hf); if (!playerHome.flat) playerHome.flat = hf;
  // møblerne stiller du selv (se furnish.js)
  // køkken med køleskab og spisebord
  const ks = hw > 6 ? 3.2 : 2.2, kAt = L(-0.5, hw - ks / 2 - 0.2);
  B.box(M.white, kAt[0], Yo + 0.5, kAt[1], ks, 1, ks); B.box(M.lime, kAt[0], Yo + 1.03, kAt[1], ks + 0.04, 0.06, ks + 0.04);
  boxCol(...W(...kAt), ks / 2, ks / 2);
  const fAt = L(-hd + 1, hw - 0.9); B.box(C(0xc8d8e8, { metalness: 0.8, roughness: 0.15 }), fAt[0], Yo + 1.1, fAt[1], 1.2, 2.2, 1.2); boxCol(...W(...fAt), 0.6, 0.6);
  playerHome.fridges.push([...W(...L(-hd + 2.3, hw - 0.9)), floorY]);
  rooms(scene, B, hf, { L, H, Yo });
  y2kDecor(scene, B, hf, { L, H, Yo, bw, bd });
  if (big) bigFlatExtras(scene, B, hf, { L, H, Yo, bw, bd, core, poolR, shell });
  colY = null;
  B.flush(scene);
  return hf;
}

// Y2K / Frutiger Aero-stil i lejlighederne: blankt aqua-gulv med bobler, boblesøjler, hængende lamper og blanke bånd
const Y2K = {
  _floor: null,
  floor() {
    if (this._floor) return this._floor;
    const t = canvasTex(512, 512, (g, w) => {
      const grd = g.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w * 0.75); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.55, '#dff6ff'); grd.addColorStop(1, '#a8e6ff');
      g.fillStyle = grd; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 46; i++) { const x = Math.random() * w, y = Math.random() * w, r = 6 + Math.random() * 30; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.25, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(155,232,58,0.6)'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, w * 0.8); g.bezierCurveTo(w * 0.3, w * 0.6, w * 0.7, w, w, w * 0.75); g.stroke();
    });
    this._floor = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 });
    return this._floor;
  },
};
function y2kDecor(scene, B, hf, { L, H, Yo, bw, bd }) {
  const { hd, hw, floorY, cx, cz } = hf, toW = (f, s2) => W(...L(f, s2));
  const aqua = new THREE.MeshPhysicalMaterial({ color: 0x3fc8ff, emissive: 0x0a7ad0, emissiveIntensity: 0.35, roughness: 0.05, clearcoat: 1 });
  // blankt aqua-bånd forneden på glasvæggene og et lysende bånd under loftet
  [[0, -bd / 2 + 0.25, bw - 0.5, 0.08], [0, bd / 2 - 0.25, bw - 0.5, 0.08], [-bw / 2 + 0.25, 0, 0.08, bd - 0.5], [bw / 2 - 0.25, 0, 0.08, bd - 0.5]].forEach(([ox, oz, a, b2]) => {
    B.add(aqua, new THREE.BoxGeometry(a, 0.35, b2).translate(cx + ox, floorY + 0.2, cz + oz));
    B.add(new THREE.MeshBasicMaterial({ color: 0x9fe8ff }), new THREE.BoxGeometry(a, 0.06, b2).translate(cx + ox, floorY + H - 0.35, cz + oz));
  });
  // boblesøjler på hver side af elevatoren
  const tubeGlass = new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, roughness: 0, transparent: true, opacity: 0.35, emissive: 0x2ab0e0, emissiveIntensity: 0.5, depthWrite: false });
  [-1.12, 1.12].forEach((sd) => {
    const [x, z] = toW(hf.eHd - 0.45, sd), th = Math.min(3.2, H - 0.6);
    B.add(tubeGlass, new THREE.CylinderGeometry(0.22, 0.22, th, 20).translate(x, floorY + th / 2 + 0.25, z));
    B.add(M.white, new THREE.CylinderGeometry(0.3, 0.34, 0.25, 20).translate(x, floorY + 0.12, z)); B.add(M.white, new THREE.CylinderGeometry(0.3, 0.26, 0.2, 20).translate(x, floorY + th + 0.35, z));
    const g = new THREE.Group(), list = [];
    for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035 + Math.random() * 0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); b.position.set((Math.random() - 0.5) * 0.2, Math.random() * th, (Math.random() - 0.5) * 0.2); g.add(b); list.push(b); }
    g.position.set(x, floorY + 0.25, z); g.userData.dyn = true; scene.add(g); spinners.push({ rise: list, h: th });
  });
  // hængende glas-kuglelamper i stuen
  const cols = [0xff8ac8, 0x5fd3ff, 0x9be83a, 0xffd21e, 0xa45cff];
  for (let k = 0; k < 5; k++) {
    const f = -hd + 1.6 + (k % 3) * 1.4, s2 = -hw * 0.4 + (k - 2) * 0.9, [x, z] = toW(f, s2), drop = 1.6 + (k % 3) * 0.7, y = floorY + H - drop;
    B.add(new THREE.MeshBasicMaterial({ color: 0xdde8f2 }), new THREE.CylinderGeometry(0.01, 0.01, drop, 4).translate(x, y + drop / 2, z));
    B.add(new THREE.MeshPhysicalMaterial({ color: cols[k], emissive: cols[k], emissiveIntensity: 0.9, roughness: 0, clearcoat: 1, transparent: true, opacity: 0.85 }), new THREE.SphereGeometry(0.28, 20, 14).translate(x, y, z));
    B.add(new THREE.MeshBasicMaterial({ color: 0xffffff }), new THREE.SphereGeometry(0.07, 8, 6).translate(x - 0.1, y + 0.12, z + 0.1));
  }
  // rund lysende ring i loftet over stuen
  { const [x, z] = toW(-hd + 3, -hw * 0.4); B.add(new THREE.MeshBasicMaterial({ color: 0xbff0ff }), new THREE.TorusGeometry(1.6, 0.07, 8, 40).rotateX(Math.PI / 2).translate(x, floorY + H - 0.05, z)); }
}

// Indervægge med døre: soveværelse og badeværelse i hver lejlighed
export const doors = [];   // { pivot, base, open, x, z, y } svinger op, når du kommer tæt på
let WM = null;
function rooms(scene, B, hf, { L, H, Yo }) {
  const { hw, hd, floorY, pent } = hf;
  WM ??= {
    low: { bed: new THREE.MeshPhysicalMaterial({ color: 0xffdcef, roughness: 0.3, clearcoat: 1 }), bath: new THREE.MeshPhysicalMaterial({ color: 0xc8f2ff, roughness: 0.3, clearcoat: 1 }) },
    frost: { bed: new THREE.MeshPhysicalMaterial({ color: 0xffe6f4, roughness: 0.4, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 }),
      bath: new THREE.MeshPhysicalMaterial({ color: 0xd8f6ff, roughness: 0.45, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 }) },
    door: { bed: new THREE.MeshPhysicalMaterial({ color: 0xff9fd2, roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.88 }), bath: new THREE.MeshPhysicalMaterial({ color: 0x7fd8ff, roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.88 }) },
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xdde8f2, metalness: 0.9, roughness: 0.1 }),
  };
  const toW = (f, s2) => W(...L(f, s2)), T = 0.07, DW = 1.15, DH = 2.3;
  const rectW = (f0, s0, f1, s1, pad = 0) => { const [x0, z0] = toW(f0, s0), [x1, z1] = toW(f1, s1); return { minX: Math.min(x0, x1) - pad, maxX: Math.max(x0, x1) + pad, minZ: Math.min(z0, z1) - pad, maxZ: Math.max(z0, z1) + pad }; };
  const slab = (mat, r, y0, y1, grow = 0) => B.add(mat, new THREE.BoxGeometry(r.maxX - r.minX + grow, y1 - y0, r.maxZ - r.minZ + grow).translate((r.minX + r.maxX) / 2, floorY + (y0 + y1) / 2, (r.minZ + r.maxZ) / 2));
  // en væg fra (f0,s0) til (f1,s1) med døre ved de givne afstande fra starten
  const wall = (f0, s0, f1, s1, kind, at = []) => {
    const len = Math.hypot(f1 - f0, s1 - s0), df = (f1 - f0) / len, ds = (s1 - s0) / len, P = (t) => [f0 + df * t, s0 + ds * t];
    const cuts = [0]; at.forEach((t) => cuts.push(t - DW / 2, t + DW / 2)); cuts.push(len);
    for (let i = 0; i < cuts.length; i += 2) {
      if (cuts[i + 1] - cuts[i] < 0.05) continue;
      const r = rectW(...P(cuts[i]), ...P(cuts[i + 1]), T);
      slab(WM.low[kind], r, 0, 1.1); slab(M.lime, r, 1.1, 1.16, 0.04); slab(WM.frost[kind], r, 1.16, H - 0.02); slab(M.white, r, H - 0.12, H - 0.02, 0.03);
      colliders.push({ type: 'box', ...r, y0: floorY - 1.5, y1: floorY + H });
      hf.blocks.push(rectW(...P(cuts[i]), ...P(cuts[i + 1]), 0.12));
    }
    const [dx, dz] = (() => { const a = toW(...P(0)), b = toW(...P(1)); return [b[0] - a[0], b[1] - a[1]]; })();
    const nf = -ds, ns = df;   // vinkelret på væggen
    for (const t of at) {
      const r = rectW(...P(t - DW / 2), ...P(t + DW / 2), T);
      slab(WM.frost[kind], r, DH + 0.1, H - 0.02); slab(M.lime, r, DH, DH + 0.1, 0.06);
      [t - DW / 2, t + DW / 2].forEach((e) => slab(M.lime, rectW(...P(e - 0.04), ...P(e + 0.04), T + 0.03), 0, DH));
      // ingen møbler i døråbningen
      const [cf, cs] = P(t); hf.blocks.push(rectW(cf - nf * 0.8 - df * DW / 2, cs - ns * 0.8 - ds * DW / 2, cf + nf * 0.8 + df * DW / 2, cs + ns * 0.8 + ds * DW / 2));
      const pivot = new THREE.Group(), [hx, hz] = toW(...P(t - DW / 2 + 0.05)), base = Math.atan2(-dz, dx);
      pivot.position.set(hx, floorY, hz); pivot.rotation.y = base;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(DW - 0.14, DH - 0.04, 0.06).translate((DW - 0.14) / 2, DH / 2, 0), WM.door[kind]);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), WM.chrome); knob.position.set(DW - 0.3, 1.05, 0.06);
      const knob2 = knob.clone(); knob2.position.z = -0.06;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(DW - 0.3, 0.06, 0.07).translate((DW - 0.14) / 2, 1.6, 0), M.white);
      pivot.add(panel, knob, knob2, stripe); panel.castShadow = true; scene.add(pivot);
      const [cx2, cz2] = toW(cf, cs);
      doors.push({ pivot, base, open: 0, x: cx2, z: cz2, y: floorY });
    }
  };
  // soveværelset bagerst til venstre, badeværelset bagerst til højre, elevatoren i midten
  const sA = Math.min(-1.45, -hw + 5.5), fB = hd - Math.min(5.5, hd * 0.9);
  const sC = Math.max(1.6, hw - 4.6), fC = hd - 3.2;
  wall(fB, -hw, fB, sA, 'bed', [sA + hw - 1.0]);
  wall(fB, sA, hd, sA, 'bed');
  wall(fC, sC, fC, hw, 'bath', [0.9]);
  wall(fC, sC, hd, sC, 'bath');
  // badeværelset: bruser, badekar, toilet og håndvask
  const C = (hex, extra = {}) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.15, clearcoat: 1, ...extra });
  const tile = C(0xeafaff), pinkT = C(0x9fe6ff);
  slab(tile, rectW(fC + 0.05, sC + 0.05, hd - 0.05, hw - 0.05), 0.0, 0.04);   // fliser
  // bruser i hjørnet
  { const r = rectW(hd - 1.45, hw - 1.45, hd - 0.1, hw - 0.1); slab(M.white, r, 0, 0.12); slab(pinkT, r, 0.12, 0.14, -0.15);
    slab(M.glass, rectW(hd - 1.45, hw - 1.45, hd - 0.1, hw - 1.4), 0.12, 2.2); slab(M.glass, rectW(hd - 1.45, hw - 1.45, hd - 1.4, hw - 0.6), 0.12, 2.2);
    const [sx, sz] = toW(hd - 0.55, hw - 0.55); B.add(WM.chrome, new THREE.CylinderGeometry(0.22, 0.22, 0.04, 20).translate(sx, floorY + 2.3, sz)); B.add(WM.chrome, new THREE.CylinderGeometry(0.025, 0.025, 2.3, 8).translate(...toW(hd - 0.15, hw - 0.15).flatMap((q, i) => (i === 0 ? [q, floorY + 1.15] : [q])))); }
  // badekar langs ydervæggen
  { const f0 = fC + 0.25, f1 = Math.min(fC + 2.0, hd - 1.55), r = rectW(f0, hw - 1.0, f1, hw - 0.12);
    slab(M.white, r, 0, 0.55); slab(C(0x6fdcff, { emissive: 0x1a90c0, emissiveIntensity: 0.3, transparent: true, opacity: 0.85 }), rectW(f0 + 0.1, hw - 0.9, f1 - 0.1, hw - 0.22), 0.5, 0.56);
    const [bx, bz] = toW((f0 + f1) / 2, hw - 0.56); boxCol(bx, bz, Math.abs(r.maxX - r.minX) / 2, Math.abs(r.maxZ - r.minZ) / 2);
    for (let k = 0; k < 7; k++) { const [qx, qz] = toW(f0 + 0.2 + k * (f1 - f0 - 0.4) / 6, hw - 0.56 + Math.sin(k * 2.1) * 0.25); B.add(C(0xffffff, { transparent: true, opacity: 0.8 }), new THREE.SphereGeometry(0.09 + (k % 3) * 0.03, 10, 8).translate(qx, floorY + 0.6, qz)); }
    const faceTo = Math.atan2(hf.back[0], hf.back[1]);
    playerHome.seats.push({ x: bx, z: bz, y: floorY, face: faceTo, seat: true, lie: true, lieH: 0.25, place: 'badekarret' });
    hf.blocks.push(r); }
  // toilet og håndvask ved bagvæggen
  { const [tx, tz] = toW(hd - 0.45, sC + 0.6); B.add(M.white, new THREE.CylinderGeometry(0.24, 0.2, 0.42, 18).translate(tx, floorY + 0.21, tz)); B.add(M.white, new THREE.CylinderGeometry(0.26, 0.26, 0.06, 18).translate(tx, floorY + 0.45, tz));
    const tb = rectW(hd - 0.22, sC + 0.35, hd - 0.08, sC + 0.85); slab(M.white, tb, 0.45, 1.0); boxCol(tx, tz, 0.3, 0.3); hf.blocks.push(rectW(hd - 0.8, sC + 0.25, hd, sC + 0.95));
    if (hw - 1.45 - (sC + 1.1) > 0.9) { const sm = sC + 1.1 + (hw - 1.45 - sC - 1.1) / 2, sk = rectW(hd - 0.6, sm - 0.4, hd - 0.1, sm + 0.4);
      slab(M.white, sk, 0.7, 0.9); slab(M.lime, sk, 0, 0.7, -0.2); const [mx, mz] = toW(hd - 0.12, sm);
      const mir = new THREE.Mesh(new THREE.CircleGeometry(0.4, 28), C(0xe8f6ff, { metalness: 1, roughness: 0.05 })); mir.position.set(mx, floorY + 1.6, mz); mir.lookAt(...toW(hd - 2, sm).flatMap((q, i) => (i === 0 ? [q, floorY + 1.6] : [q]))); scene.add(mir);
      hf.blocks.push(rectW(hd - 0.8, sm - 0.5, hd, sm + 0.5)); }
    // håndklæder på stang
    slab(C(0xff8ac8), rectW(fC + 0.09, hw - 1.95, fC + 0.17, hw - 1.35), 0.95, 1.6); slab(C(0xffd21e), rectW(fC + 0.09, hw - 2.65, fC + 0.17, hw - 2.15), 1.0, 1.6); }
  hf.rooms = { bed: rectW(fB, -hw, hd, sA), bath: rectW(fC, sC, hd, hw) };
}

// Penthousets tagterrasse: pool, boblebad, liggestole, planter og glasrækværk hele vejen rundt
function roofTerrace(scene, { u, v, bw, bd, deckY, pf, name }) {
  const [cx, cz] = W(u, v), hw = bw / 2 + 0.4, hd = bd / 2 + 0.4, B = batcher(), Yd = deckY - Y;
  const C = (hex, extra = {}) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.2, clearcoat: 1, ...extra });
  // poolen langs den ene side
  const P = { minX: cx - hw + 1.2, maxX: cx + hw - 1.2, minZ: cz - hd + 1.2, maxZ: cz - hd + 5.2 }, depth = 1.2;
  const deck = [[cx - hw, cx + hw, cz - hd, P.minZ], [cx - hw, cx + hw, P.maxZ, cz + hd], [cx - hw, P.minX, P.minZ, P.maxZ], [P.maxX, cx + hw, P.minZ, P.maxZ]];
  deck.forEach(([x0, x1, z0, z1]) => { upperFloors.push({ rect: { minX: x0, maxX: x1, minZ: z0, maxZ: z1 }, y: deckY }); B.add(C(0xd9b07a, { roughness: 0.5, clearcoat: 0.3 }), new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0).translate((x0 + x1) / 2, deckY - 0.05, (z0 + z1) / 2)); });
  upperFloors.push({ rect: P, y: deckY - depth });
  pools.push({ rect: P, y: deckY - 0.15 });
  B.add(C(0x5fd3ff), new THREE.BoxGeometry(P.maxX - P.minX, 0.05, P.maxZ - P.minZ).translate((P.minX + P.maxX) / 2, deckY - depth, (P.minZ + P.maxZ) / 2));
  B.add(new THREE.MeshPhysicalMaterial({ color: 0x38c8ff, emissive: 0x0a7ad0, emissiveIntensity: 0.35, roughness: 0, transparent: true, opacity: 0.6, depthWrite: false }),
    new THREE.BoxGeometry(P.maxX - P.minX, depth - 0.15, P.maxZ - P.minZ).translate((P.minX + P.maxX) / 2, deckY - depth / 2 - 0.08, (P.minZ + P.maxZ) / 2));
  [[P.minX, P.maxX, P.minZ - 0.15, P.minZ], [P.minX, P.maxX, P.maxZ, P.maxZ + 0.15], [P.minX - 0.15, P.minX, P.minZ, P.maxZ], [P.maxX, P.maxX + 0.15, P.minZ, P.maxZ]]
    .forEach(([x0, x1, z0, z1]) => B.add(M.white, new THREE.BoxGeometry(x1 - x0 + 0.01, 0.12, z1 - z0 + 0.01).translate((x0 + x1) / 2, deckY + 0.02, (z0 + z1) / 2)));
  // boblebad
  const [tx, tz] = [cx + hw - 2.2, cz + hd - 2.2];
  B.add(M.white, new THREE.CylinderGeometry(1.6, 1.7, 0.7, 32).translate(tx, deckY + 0.35, tz));
  B.add(new THREE.MeshPhysicalMaterial({ color: 0x9fefff, emissive: 0x2ab0e0, emissiveIntensity: 0.6, roughness: 0, transparent: true, opacity: 0.8 }), new THREE.CylinderGeometry(1.4, 1.4, 0.05, 32).translate(tx, deckY + 0.66, tz));
  for (let k = 0; k < 12; k++) { const a = k * 0.52; B.ball(new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), tx - CITY.x + Math.cos(a) * 0.9, Yd + 0.72, tz - CITY.z + Math.sin(a) * 0.9, 0.08); }
  colY = [deckY - 2, deckY + 4]; circCol(tx, tz, 1.75);
  [0.8, 2.4, 4.0].forEach((a) => upperSeats.push({ x: tx + Math.cos(a) * 0.9, z: tz + Math.sin(a) * 0.9, y: deckY, face: a + Math.PI / 2 + Math.PI, seat: true, sh: 0.45, place: 'boblebadet' }));
  // liggestole
  [-3, -1, 1].forEach((o) => {
    const lx = cx + o * 1.6, lz = P.maxZ + 1.6;
    B.add(M.white, new THREE.BoxGeometry(0.8, 0.3, 2).translate(lx, deckY + 0.15, lz)); B.add(C(0xff8ac8), new THREE.BoxGeometry(0.75, 0.1, 1.9).translate(lx, deckY + 0.35, lz));
    upperSeats.push({ x: lx, z: lz, y: deckY, face: Math.PI, seat: true, lie: true, lieH: 0.45, place: 'liggestolen' });
  });
  // parasol og planter
  { const [px, pz] = [cx - hw + 2, cz + hd - 2]; B.add(M.white, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8).translate(px, deckY + 1.2, pz));
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.6, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x9be83a, side: THREE.DoubleSide })); um.position.set(px, deckY + 2.5, pz); scene.add(um); }
  for (let k = 0; k < 4; k++) { const [px, pz] = [cx - hw + 0.7 + k * (bw / 3), cz + hd - 0.6]; B.add(M.white, new THREE.CylinderGeometry(0.4, 0.3, 0.7, 16).translate(px, deckY + 0.35, pz)); B.ball(M.leaf, px - CITY.x, Yd + 1.1, pz - CITY.z, 0.6); }
  // glasrækværk
  [[cx, cz - hd, hw, 0.05], [cx, cz + hd, hw, 0.05], [cx - hw, cz, 0.05, hd], [cx + hw, cz, 0.05, hd]].forEach(([x, z, a, b2]) => {
    B.add(M.glass, new THREE.BoxGeometry(a * 2 + 0.1, 1.2, b2 * 2 + 0.1).translate(x, deckY + 0.6, z)); B.add(M.lime, new THREE.BoxGeometry(a * 2 + 0.2, 0.1, b2 * 2 + 0.2).translate(x, deckY + 1.22, z));
    colliders.push({ type: 'box', minX: x - a - 0.1, maxX: x + a + 0.1, minZ: z - b2 - 0.1, maxZ: z + b2 + 0.1, y0: deckY - 2, y1: deckY + 4 });
  });
  // glaselevator mellem penthouset og terrassen
  const L = (f, s2) => [u + pf.back[0] * f + pf.side[0] * s2, v + pf.back[1] * f + pf.side[1] * s2];
  const [ex, ez] = W(...L(2.5, pf.hw - 1.5));
  B.add(M.glass, new THREE.CylinderGeometry(1.1, 1.1, deckY - pf.floorY + 2.6, 24, 1, true).translate(ex, (deckY + pf.floorY + 2.6) / 2, ez));
  B.add(M.white, new THREE.CylinderGeometry(1.25, 1.25, 0.2, 24).translate(ex, deckY + 2.7, ez));
  pf.blocks.push({ minX: ex - 1.4, maxX: ex + 1.4, minZ: ez - 1.4, maxZ: ez + 1.4 });
  const front = [ex - pf.side[0] * 1.6, ez - pf.side[1] * 1.6];
  elevators.push({ name: 'Tagterrassen', lobby: front, flat: front, shaft: [ex, ez], floorY: deckY, y0: pf.floorY, base: deckY, fh: 10, home: false, roof: pf.id,
    label: (y) => (y > deckY - 1 ? 'Tagterrassen' : 'Penthouset'), upText: 'E: Tag elevatoren op på tagterrassen 🏊', downText: 'E: Tag elevatoren ned i penthouset' });
  colY = null;
  B.flush(scene);
}
const fh0 = 3.4;

// ---------- Karréerne ----------
function buildBlocks(scene) {
  // Midten (0,0): plads med vandspejl, springvand, frugtboder og bænke
  [[-9, -1], [9, -1]].forEach(([u, v]) => {
    const [x, z] = W(u, v);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 16), M.water); pool.position.set(x, Y + 0.12, z); scene.add(pool); waterSpots.pools.push({ x, z, w: 9, d: 16, y: Y + 0.27 });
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
    orb.position.set(fx, Y + 5.3, fz); scene.add(basin, pool, jet, orb); circCol(fx, fz, 4); orb.userData.dyn = true; jet.userData.dyn = true;
    waterSpots.fountain = { x: fx, z: fz, r: 3.3, y: Y + 0.85, orb, jet };
    [0, 1.6, 3.2, 4.7].forEach((a) => poi('look', 'springvandet', Math.sin(a) * 5.2, -12 + Math.cos(a) * 5.2, a + Math.PI));
  }
  fruitStall(scene, -12, 12, 'frugtboden'); fruitStall(scene, 12, 12, 'frugtboden');
  bench(scene, -4, 14.5, Math.PI, 'pladsen'); bench(scene, 4, 14.5, Math.PI, 'pladsen');
  pois.forEach((p) => { if (p.place === 'frugtboden') p.counter = { item: 'food', group: 'plaza', what: 'et æble' }; if (p.place === 'pladsen' && p.seat) p.group = 'plaza'; });
  plantPot(scene, -14, -14); plantPot(scene, 14, -14); plantPot(scene, -15, 3); plantPot(scene, 15, 3);
  { const s = makeScreen(5, 2.8, 3); const [x, z] = W(-15, -5); s.position.set(x, Y + 3.5, z); scene.add(s);
    box(scene, M.white, x - 2.6, Y + 1.8, z - 0.1, 0.3, 3.6, 0.3); box(scene, M.white, x + 2.6, Y + 1.8, z - 0.1, 0.3, 3.6, 0.3); }
  // samtalepladser (to og to)
  [[0, 3], [0, 8], [-15, 10]].forEach(([u, v]) => { poi('chat', 'pladsen', u - 0.8, v, Math.PI / 2, { pair: true }); poi('chat', 'pladsen', u + 0.8, v, -Math.PI / 2, { pair: true }); });

  // Nord (0,-51): Boblemallen med tre etager og 33 butikker med vægge
  bigMall(scene);

  // Øst (50,0): Kontortårn med lobby
  hollow(scene, { id: 'office', name: 'Lysets Hus', u: 50, v: 0, w: 30, d: 30, h: 7, door: 'w', doorW: 7 });
  {
    const [x, z] = W(50, 0);
    const mat = facadeMat(26, 135);
    const body = new THREE.Mesh(new THREE.BoxGeometry(26, 130, 26), mat); body.position.set(x, Y + 7.6 + 65, z); body.castShadow = true; scene.add(body);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(scene, M.lime, x + sx * 13, Y + 72.6, z + sz * 13, 0.6, 130, 0.6, false));
    box(scene, M.white, x, Y + 138, z, 27, 1.5, 27);
    box(scene, M.grass, x, Y + 139, z, 24, 0.5, 24, false);
    // reception, sofaer, elevatorer, skærm og arbejdspladser
    const desk = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1.1, 40, 1, false, Math.PI, Math.PI), M.white); desk.position.set(x + 4, Y + 0.55, z); scene.add(desk);
    const deskBand = new THREE.Mesh(new THREE.CylinderGeometry(3.02, 3.02, 0.2, 40, 1, true, Math.PI, Math.PI), M.lime); deskBand.position.set(x + 4, Y + 1.0, z); scene.add(deskBand);
    poi('work', 'receptionen', 54 + 1.2, 0, -Math.PI / 2, { seat: true, building: 'office', sh: 0.55 }); officeChair(scene, 54 + 1.2, 0);
    poi('shop', 'receptionen', 54 - 3.6, 0, Math.PI / 2, { building: 'office' });
    [[-6, 10], [6, 10]].forEach(([dx]) => { box(scene, new THREE.MeshPhysicalMaterial({ color: 0xc0d8e8, metalness: 0.8, roughness: 0.1 }), x + 14.4, Y + 1.8, z + dx, 0.3, 3.6, 2.4, false); });
    poi('wait', 'elevatoren', 50 + 12.5, -6, Math.PI / 2, { building: 'office' }); poi('wait', 'elevatoren', 50 + 12.5, 6, Math.PI / 2, { building: 'office' });
    { const s = makeScreen(8, 3.6, 5); s.position.set(x, Y + 4.4, z - 14.6); scene.add(s); }
    for (let k = 0; k < 8; k++) {
      const du = [44, 50, 56, 61][k % 4], dv = -9 + Math.floor(k / 4) * 18;
      const [tx, tz] = W(du, dv); box(scene, M.white, tx, Y + 0.75, tz, 2.4, 0.1, 1.2); box(scene, M.white, tx, Y + 0.37, tz, 0.2, 0.75, 1);
      const scr = makeScreen(1.2, 0.7, k); scr.position.set(tx, Y + 1.3, tz - 0.4); scene.add(scr);
      boxCol(tx, tz, 1.2, 0.6);
      poi('work', 'kontoret', du, dv + 1.1, Math.PI, { seat: true, building: 'office', sh: 0.55 }); officeChair(scene, du, dv + 1.1);
    }
    plantPot(scene, 38, -12, 0.9); plantPot(scene, 38, 12, 0.9);
    // kaffekrog med kaffemaskine, vandautomat og frugtskål
    { const [kx, kz] = W(44, -13.6); box(scene, M.white, kx, Y + 0.5, kz, 4, 1, 1); box(scene, M.lime, kx, Y + 1.02, kz, 4.04, 0.06, 1.04, false);
      const cm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.5), new THREE.MeshPhysicalMaterial({ color: 0xc0d8e8, metalness: 0.85, roughness: 0.1 })); cm.position.set(kx - 1.2, Y + 1.4, kz); scene.add(cm);
      const wc = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 16), new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.6, roughness: 0 })); wc.position.set(kx + 1.3, Y + 1.4, kz); scene.add(wc);
      for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshPhysicalMaterial({ color: [0xff3b3b, 0xffa21f, 0x9bd23c, 0xffe03a, 0xff4fa3][i], roughness: 0.2, clearcoat: 1 })); f.position.set(kx + (i - 2) * 0.2, Y + 1.15, kz + (i % 2) * 0.15); scene.add(f); }
      boxCol(kx, kz, 2, 0.5); poi('look', 'kaffekrogen', 44, -12.3, Math.PI, { building: 'office' }); poi('chat', 'kaffekrogen', 42.5, -11.5, Math.PI / 2, { building: 'office', pair: true }); poi('chat', 'kaffekrogen', 44, -11.5, -Math.PI / 2, { building: 'office', pair: true }); }
    // mødebord med stole
    { const [mx, mz] = W(56, 0); const tb = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.08, 32), M.white); tb.position.set(mx + 4.5, Y + 0.78, mz); scene.add(tb);
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 0.78, 16), M.white); lg.position.set(mx + 4.5, Y + 0.39, mz); scene.add(lg); circCol(mx + 4.5, mz, 1.7); }
    plantPot(scene, 63, -13, 0.7); plantPot(scene, 63, 13, 0.7);
    [[42, 8], [42, -8]].forEach(([u, v]) => { const [sx, sz] = W(u, v); box(scene, M.white, sx, Y + 0.35, sz, 1, 0.7, 2.4); box(scene, new THREE.MeshPhysicalMaterial({ color: 0x9be83a, roughness: 0.3 }), sx + 0.35, Y + 0.85, sz, 0.3, 0.6, 2.4); boxCol(sx, sz, 0.5, 1.2);
      poi('sit', 'lobbyen', u - 0.2, v - 0.5, -Math.PI / 2, { seat: true, building: 'office', sh: 0.7 }); poi('sit', 'lobbyen', u - 0.2, v + 0.5, -Math.PI / 2, { seat: true, building: 'office', sh: 0.7 }); });
  }

  // Vest (-50,0): Café Dråben med terrasse
  hollow(scene, { id: 'cafe', name: 'Café Dråben', u: -54, v: 0, w: 22, d: 16, h: 5, door: 'e', doorW: 5, upper: 34, roof: 'garden' });
  {
    const [cx, cz] = W(-62, 0);
    box(scene, M.white, cx, Y + 0.6, cz, 1.4, 1.2, 8); box(scene, M.lime, cx + 0.05, Y + 1.15, cz, 1.45, 0.15, 8.05, false); boxCol(cx, cz, 0.7, 4);
    const machine = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.6), new THREE.MeshPhysicalMaterial({ color: 0xc0d8e8, metalness: 0.9, roughness: 0.1 })); machine.position.set(cx, Y + 1.55, cz - 2); scene.add(machine);
    poi('shop', 'caféen', -62 + 1.6, -1, -Math.PI / 2, { building: 'cafe', counter: { item: 'cup', group: 'cafe', what: 'en kakao' } }); poi('shop', 'caféen', -62 + 1.6, 2, -Math.PI / 2, { building: 'cafe', counter: { item: 'food', group: 'cafe', what: 'en jordbærmuffin' } });
    poi('staff', 'caféen', -62 - 1.2, 0, Math.PI / 2, { building: 'cafe' });
    [[-56, -4], [-56, 4], [-51, -4], [-51, 4]].forEach(([u, v]) => cafeTable(scene, u, v, 'caféen', 'cafe'));
    // terrasse med parasoller ud mod pladsen
    [[-38, -8], [-38, 8], [-34, 0]].forEach(([u, v]) => {
      cafeTable(scene, u, v, 'caféens terrasse');
      const [x, z] = W(u, v);
      const um = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.8, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide })); um.position.set(x, Y + 2.8, z);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6), M.white); st.position.set(x, Y + 1.5, z); scene.add(um, st);
    });
  }
  // Vandfaldsparken: et vandfald falder ud fra caféens tårn og ned i et bassin, med græs, træer og bænke omkring
  {
    const [px, pz] = W(-54, -13), top = Y + 31;
    const B = batcher();
    B.add(M.grass, new THREE.BoxGeometry(36, 0.1, 9.5).translate(px, Y + 0.06, pz - 0.6));
    B.add(M.white, new THREE.BoxGeometry(15.2, 0.6, 7.6).translate(px, Y + 0.3, pz));
    B.add(new THREE.MeshPhysicalMaterial({ color: 0x5fd3ff, roughness: 0.3 }), new THREE.BoxGeometry(14, 0.1, 6.4).translate(px, Y + 0.08, pz));
    const pool = new THREE.Mesh(new THREE.BoxGeometry(14, 0.1, 6.4), M.water); pool.position.set(px, Y + 0.5, pz); scene.add(pool);
    // læben oppe på tårnet, som vandet løber ud over
    B.add(M.white, new THREE.BoxGeometry(9, 0.6, 2.2).translate(px, top + 0.2, pz + 5.4)); B.add(M.lime, new THREE.BoxGeometry(9.1, 0.15, 0.3).translate(px, top + 0.55, pz + 4.35));
    B.add(M.water, new THREE.BoxGeometry(8.4, 0.08, 2).translate(px, top + 0.52, pz + 5.4));
    boxCol(px, pz, 7.6, 3.8);
    B.flush(scene);
    waterSpots.falls.push({ x: px, z: pz + 4.3, w: 8, top: top + 0.5, bottom: Y + 0.5, pool: { x: px, z: pz, w: 14, d: 6.4, y: Y + 0.5 } });
    addTrees(scene, [[-68, -17], [-68, -10], [-64, -18], [-44, -18], [-40, -17], [-35, -11]].map(([u, v]) => { const [x, z] = W(u, v); circCol(x, z, 0.4); return [x, Y, z, rand(1.1, 1.4)]; }));
    bench(scene, -58, -18, 0, 'vandfaldet'); bench(scene, -50, -18, 0, 'vandfaldet');
    [-62, -46].forEach((u) => poi('look', 'vandfaldet', u, -17.4, 0));
    plantPot(scene, -66, -13, 0.6); plantPot(scene, -42, -13, 0.6);
  }
  // Syd (0,50): Parken med sø, træer, bænke og løbesti
  {
    const [px, pz] = W(0, 50);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), M.grass); lawn.rotation.x = -Math.PI / 2; lawn.position.set(px, Y + 0.04, pz); lawn.receiveShadow = true; scene.add(lawn);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(6, 48), M.water); pond.rotation.x = -Math.PI / 2; pond.position.set(px, Y + 0.07, pz); scene.add(pond); waterSpots.pond = { x: px, z: pz, r: 6, y: Y + 0.07 };
    const rim = new THREE.Mesh(new THREE.TorusGeometry(6, 0.25, 8, 48), M.white); rim.rotation.x = Math.PI / 2; rim.position.set(px, Y + 0.1, pz); scene.add(rim);
    circCol(px, pz, 6.2);
    const track = new THREE.Mesh(new THREE.RingGeometry(12, 13.6, 64), new THREE.MeshStandardMaterial({ color: 0xd9c48e, roughness: 0.8 }));
    track.rotation.x = -Math.PI / 2; track.position.set(px, Y + 0.06, pz); scene.add(track);
    addTrees(scene, [[-15, 37], [15, 37], [-15, 63], [-4, 64], [-8, 66], [8, 34], [-16, 50], [16, 46]].map(([u, v]) => { const [x, z] = W(u, v); circCol(x, z, 0.4); return [x, Y, z, rand(1.3, 1.7)]; }));
    [0, 1.57, 3.14, 4.71].forEach((a) => bench(scene, Math.sin(a) * 9, 50 + Math.cos(a) * 9, a + Math.PI, 'parken'));
    parkGarden(scene);
    [0.8, 2.4, 3.9, 5.5].forEach((a) => poi('look', 'søen', Math.sin(a) * 7.4, 50 + Math.cos(a) * 7.4, a + Math.PI));
    // glaspavillon
    const [gx, gz] = W(12, 62);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); dome.position.set(gx, Y, gz); scene.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.15, 8, 40), M.white); ring.rotation.x = Math.PI / 2; ring.position.set(gx, Y + 0.1, gz); scene.add(ring);
  }
  // Hjørner: tårne med luft imellem, gangbroer og en buet bygning
  const t1 = tower(scene, -60, -60, 14, 14, 132), t2 = tower(scene, -38, -40, 12, 12, 104);
  skybridge(scene, t1, t2, 28); skybridge(scene, t1, t2, 64);
  bandedBuilding(scene, 50, -58, 30, 14, 15);
  tower(scene, 58, -36, 10, 10, 122, { round: true });
  apartments(scene);
  // alle tårne bruges til noget: hotel, bibliotek, skole, biograf og boliger
  entrance(scene, -60, -52.4, 0, 'Hotel Boblen', 'visit', 'Jeg skal checke ind på hotellet.');
  entrance(scene, -31.4, -40, Math.PI / 2, 'Biblioteket', 'visit', 'Jeg skal låne en bog.');
  entrance(scene, 50, -51, 0, 'Skolen', 'visit', 'Jeg skal i skole.');
  entrance(scene, 58, -30.4, 0, 'Biografen', 'visit', 'Jeg skal i biografen!');
  lobbyTower(scene, { id: 'himmel', name: 'Himmelhuset', u: 43, v: 43, w: 18, d: 16, door: 'n', floors: 28, flat: 20, bigFlat: { w: 50, d: 45 }, desc: 'Kæmpe familielejlighed (2250 m²) der stikker ud til alle sider, med indendørs pool og udsigt over hele byen',
    penthouse: { price: 3500, desc: 'Penthouse på de øverste etager med pool, boblebad, liggestole og tagterrasse' } });
  lobbyTower(scene, { id: 'have', name: 'Havehuset', u: 60, v: 60, w: 12, d: 12, door: 'e', floors: 19, flat: 16, price: 600, desc: 'Lille hyggelig lejlighed med altaner og grønne planter' });
  lobbyTower(scene, { id: 'sol', name: 'Solhuset', u: 87, v: 50, w: 11, d: 11, door: 'w', floors: 36, flat: 31, price: 1000, desc: 'Lys lejlighed tæt på togbanen og stranden' });
  lobbyTower(scene, { id: 'sky', name: 'Skyhuset', u: 87, v: -87, w: 11, d: 11, door: 'w', floors: 44, flat: 41, price: 1800, desc: 'Byens højeste lejlighed med udsigt helt ud over havet' });
  // flere høje tårne i bæltet mellem ringvejen og togbanen
  [[-50, -87, 0, 'Hospitalet', 'visit', 'Jeg skal til lægen.', 118], [50, -87, 0, 'Rådhuset', 'visit', 'Jeg har et møde på rådhuset.', 96],
    [87, -50, -Math.PI / 2, 'Fitnesscentret', 'visit', 'Jeg skal træne!', 88],
    [-87, 55, Math.PI / 2, 'Bølgehuset', 'home', 'Jeg går hjem til Bølgehuset.', 126], [-87, -64, Math.PI / 2, 'Museet', 'visit', 'Jeg skal se udstillingen.', 84],
    [-87, -87, 0, 'Kontorbyen', 'visit', 'Jeg skal på arbejde.', 112],
    [87, 87, -Math.PI / 2, 'Stjernehuset', 'home', 'Jeg går hjem til Stjernehuset.', 108]].forEach(([u, v, face, name, kind, line, h], i) => {
    const extra = { 0: 'heli', 2: 'turbine', 3: 'screen', 5: 'antenna' }[i];
    const tw = tower(scene, u, v, 10, 10, h, { round: i % 3 === 1, garden: !extra });
    if (extra) roofTop(scene, tw.x, tw.z, 9, 9, Y + h + 0.6, extra);
    entrance(scene, u + Math.sin(face) * 5.7, v + Math.cos(face) * 5.7, face, name, kind, line);
  });
  buildShops(scene, { roofTop, hollow, batcher, poi, boxCol, circCol, signMesh, cafeTable, makeScreen, shopCounters, jobSpots, W, Y, M });
  playerHouse(scene);
  // skærme på nogle tårnfacader
  [[-60, -52.8, 0]].forEach(([u, v, r], i) => { const s = makeScreen(9, 4, i * 2); const [x, z] = W(u, v); s.position.set(x, Y + 9, z); s.rotation.y = r === 0 ? 0 : Math.PI; scene.add(s); });
}
const fishes = [];

// ---------- Boblemallen: tre etager, en glaselevator og en masse butikker ----------
export const shopCounters = [];   // diske kun for spilleren (også på 1. sal): { x, z, y, name, items:[[hvad, pris, ekstra]], k }
export const upperSeats = [];     // pladser på 1. sal, som kun spilleren bruger
const MALL_Y2 = 6.5, MALL_Y3 = 13;  // 1. og 2. sal i mallen
const MALL_SHOPS = [
  // navn, farver, varer på hylderne, varer man kan købe [hvad, pris, {color|item|catalog}]
  // stueetagen
  ['Boble Mode', [0xff4fa3, 0x5fd3ff, 0x9be83a, 0xffd21e, 0xa45cff], 'box', [['en blank lyserød dragt', 45, { color: 0xff4fa3 }], ['en kiwi-grøn dragt', 45, { color: 0x37d43a }], ['en solgul dragt', 45, { color: 0xffc21e }], ['en lilla dragt', 45, { color: 0xa45cff }], ['en havblå dragt', 45, { color: 0x0a74ff }]]],
  ['Isbaren', [0xff9ad0, 0xfff2b0, 0x9fe8ff, 0xffffff], 'ball', [['en is', 12, { item: 'ice' }]]],
  ['Glas & Gadgets', [0x223040, 0x5fd3ff, 0xc8d8e8], 'screen', [['en boble-telefon', 90], ['et par trådløse høretelefoner', 60], ['en lille robot', 75]]],
  ['Hop Sko', [0xffffff, 0xff8a1e, 0x1e8fff, 0x9be83a], 'box', [['et par hoppesko', 55], ['et par glitter-gummistøvler', 40]]],
  ['Slikbutikken', [0xff4fa3, 0xffd21e, 0x9be83a, 0xff8a1e, 0x5fd3ff], 'ball', [['en pose vingummi', 10, { item: 'food' }], ['en slikkepind', 6, { item: 'food' }]]],
  ['Boble Bolig', [0x5fd3ff, 0xffffff, 0x9be83a, 0xff8ac8], 'box', [['møbelkataloget', 0, { catalog: true }]]],
  ['Legetøjsbutikken', [0xff3b3b, 0xffd21e, 0x1e8fff, 0x37d43a, 0xff4fa3], 'ball', [['en hoppebold', 15], ['en bamse', 30], ['en drage', 25]]],
  ['Apoteket', [0xffffff, 0x37d43a, 0xdff6ff], 'bottle', [['et plaster med bobler', 8], ['noget solcreme', 22]]],
  ['Boghandlen', [0x1e8fff, 0xff8a1e, 0xa45cff, 0x37d43a, 0xff3b3b], 'thin', [['en eventyrbog', 25], ['et tegneserieblad', 12], ['en bog om fisk', 20]]],
  ['Blomsterbutikken', [0xff4fa3, 0xffd21e, 0xff8a1e, 0xffffff, 0xa45cff], 'ball', [['en buket solsikker', 18], ['en lille kaktus', 12]]],
  ['Juicebar Kiwi', [0x9be83a, 0xffa21f, 0xff4fa3], 'bottle', [['en kiwi-smoothie', 15, { item: 'cup' }]]],
  // 1. sal
  ['Sportsbutikken', [0xff8a1e, 0xffffff, 0x1e8fff, 0x37d43a], 'ball', [['en fodbold', 25], ['et par løbesko', 60], ['en skateboard', 70]]],
  ['Glimmer Smykker', [0xffd86a, 0xe8f4ff, 0xff9ad0], 'gem', [['en glitrende halskæde', 80], ['en ring med en boble', 50]]],
  ['Dyrehandlen', [0xffa21f, 0x5fd3ff, 0x9be83a], 'bowl', [['en guldfisk i en glaskugle', 35], ['en hamster-legebold', 20]]],
  ['Spil & Konsol', [0x0a74ff, 0x9be83a, 0x223040, 0xff4fa3], 'screen', [['et nyt spil', 45], ['en glas-controller', 55]]],
  ['Hattebutikken', [0xffd21e, 0xff4fa3, 0x5fd3ff, 0xffffff], 'ball', [['en solhat', 30], ['en kasket med bobler', 25]]],
  ['Musikbutikken', [0xff3b3b, 0x1e8fff, 0xffd21e, 0xffffff], 'bottle', [['en ukulele', 65], ['et par trommestikker', 15]]],
  ['Parfumeriet', [0xff9ad0, 0xa45cff, 0x9fe8ff, 0xffffff], 'bottle', [['en duft af regn', 40], ['en duft af kiwi', 40]]],
  ['Briller & Linser', [0x223040, 0x5fd3ff, 0xff4fa3, 0xffd21e], 'gem', [['et par solbriller', 35], ['et par blå briller', 45]]],
  ['Kunstgalleriet', [0x5fd3ff, 0xff4fa3, 0x9be83a, 0xffd21e], 'thin', [['et lille maleri af havet', 70]]],
  ['Bobleriet Café', [0xffffff, 0x9be83a, 0x5fd3ff], 'ball', [['en kakao med skum', 15, { item: 'cup' }], ['en muffin', 18, { item: 'food' }]]],
  ['Tasker & Rygsække', [0x9fe8ff, 0xff8ac8, 0x9be83a, 0xa45cff], 'box', [['en gennemsigtig rygsæk', 50], ['en glitter-taske', 40]]],
  // 2. sal
  ['Elektronik', [0x223040, 0x5fd3ff, 0xffffff], 'screen', [['en fladskærm', 150], ['en MP3-afspiller', 60]]],
  ['Kamerabutikken', [0x223040, 0xc8d8e8, 0xff4fa3], 'screen', [['et engangskamera', 35], ['et glas-kamera', 120]]],
  ['Pladebutikken', [0xa45cff, 0x1e8fff, 0xff4fa3, 0xffd21e], 'thin', [['en CD med boblepop', 20], ['en vinylplade', 35]]],
  ['Lampebutikken', [0xff8a1e, 0x5fd3ff, 0xff4fa3, 0x9be83a], 'gem', [['en lavalampe', 45], ['en boblelampe', 40]]],
  ['Bubble Tea', [0xffd8a0, 0xff9ad0, 0x9be83a], 'bottle', [['en bubble tea', 16, { item: 'cup' }]]],
  ['Hobbybutikken', [0xff3b3b, 0xffd21e, 0x1e8fff, 0x37d43a], 'thin', [['et byggesæt', 40], ['et sæt tusser', 15]]],
  ['Sæbebutikken', [0xff9ad0, 0x9fe8ff, 0xffffff, 0xa45cff], 'ball', [['en boblesæbe', 10], ['en badebombe', 14]]],
  ['Strandbutikken', [0xffd21e, 0x5fd3ff, 0xff8a1e, 0xffffff], 'ball', [['en badebold', 12], ['et par svømmebriller', 18]]],
  ['Te & Kaffe', [0x8a5a2a, 0x9be83a, 0xffffff], 'bottle', [['en iste', 12, { item: 'cup' }], ['en pose te', 18]]],
  ['Donutbaren', [0xff9ad0, 0xffd21e, 0x8a5a2a, 0xffffff], 'ball', [['en donut', 12, { item: 'food' }]]],
  ['Gavebutikken', [0xff3b3b, 0x9be83a, 0xffd21e, 0x5fd3ff], 'box', [['et gavekort', 50], ['en gaveæske', 20]]],
];
// pladserne: bagvæg (u, v) og retning ud mod midten. Fem mod nord, tre mod vest og tre mod øst på hver etage.
const MALL_SLOTS = [...[-16, -8, 0, 8, 16].map((u) => [u, -70, 0]), ...[-55, -47, -39].map((v) => [-20, v, Math.PI / 2]), ...[-55, -47, -39].map((v) => [20, v, -Math.PI / 2])];
function bigMall(scene) {
  const U = 0, V = -51, w = 40, d = 38, h = 20;
  hollow(scene, { id: 'mall', name: 'Boblemallen', u: U, v: V, w, d, h, door: 's', doorW: 7, glassRoof: true });
  const B = batcher(), y2 = MALL_Y2, y3 = MALL_Y3, FH = 6.1;
  const mats = new Map(), C = (hex, extra) => { const k = hex + (extra ? 'e' : ''); if (!mats.has(k)) mats.set(k, new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.18, clearcoat: 1, ...(extra || {}) })); return mats.get(k); };
  const tint = new THREE.MeshPhysicalMaterial({ color: 0xcfefff, transparent: true, opacity: 0.28, roughness: 0.05, clearcoat: 1, depthWrite: false });
  // 1. og 2. sal: gallerier hele vejen rundt om det åbne midterrum
  const slabs = [[0, -64.5, 40, 11], [-15, -45.5, 10, 27], [15, -45.5, 10, 27]];
  [y2, y3].forEach((fy) => {
    slabs.forEach(([u, v, sw, sd]) => {
      B.box(M.white, u, fy - 0.2, v, sw, 0.4, sd); B.box(M.floorIn, u, fy + 0.01, v, sw - 0.1, 0.02, sd - 0.1);
      const [x, z] = W(u, v); upperFloors.push({ rect: { minX: x - sw / 2, maxX: x + sw / 2, minZ: z - sd / 2, maxZ: z + sd / 2 }, y: Y + fy });
    });
    // glasrækværk med grøn håndliste (åbninger ved elevatorerne)
    colY = [Y + fy - 1, Y + fy + 5];
    [[-7.65, -59, 4.7, 0.1], [0, -59, 3.4, 0.1], [7.65, -59, 4.7, 0.1], [-10, -45.5, 0.1, 27], [10, -45.5, 0.1, 27]].forEach(([u, v, rw, rd]) => {
      B.box(M.glass, u, fy + 0.55, v, Math.max(rw, 0.08), 1.1, Math.max(rd, 0.08)); B.box(M.lime, u, fy + 1.12, v, Math.max(rw, 0.18), 0.12, Math.max(rd, 0.18));
      boxCol(...W(u, v), rw / 2 + 0.1, rd / 2 + 0.1);
    });
  });
  colY = [-5, Y + y3 - 0.5];
  [[-10, -59], [10, -59], [-10, -47], [10, -47], [-10, -33.5], [10, -33.5]].forEach(([u, v]) => { B.cyl(M.white, u, y3 / 2, v, 0.35, 0.35, y3, 16); circCol(...W(u, v), 0.45); });
  colY = null;
  // to glaselevatorer: én til 1. sal og én til 2. sal
  [[-3.5, y2, 1], [3.5, y3, 2]].forEach(([eu, fy, no]) => {
    const [ex, ez] = W(eu, -57.3), hh = fy + 3.4;
    B.add(M.glass, new THREE.CylinderGeometry(1.45, 1.45, hh, 28, 1, true).translate(ex, Y + hh / 2, ez));
    B.add(M.white, new THREE.CylinderGeometry(1.6, 1.6, 0.35, 28).translate(ex, Y + hh + 0.1, ez));
    [y2, y3].filter((q) => q <= fy).forEach((q) => B.add(M.lime, new THREE.TorusGeometry(1.5, 0.08, 8, 40).rotateX(Math.PI / 2).translate(ex, Y + q + 0.3, ez)));
    circCol(ex, ez, 1.5);
    elevators.push({ name: 'Boblemallen', lobby: W(eu, -55), flat: W(eu, -59.8), shaft: [ex, ez], floorY: Y + fy, floorNo: no, fh: y2, base: Y + y2, y0: Y, home: false,
      upText: `E: Tag elevatoren op til ${no}. sal`, downText: 'E: Tag elevatoren ned til stueetagen' });
  });
  // butikkerne: hver er et rigtigt rum med vægge, glasfacade og en dør ud mod midten
  const prod = (kind, m, pu, pv, py, face) => {
    if (kind === 'ball') B.ball(m, pu, py + 0.15, pv, 0.2);
    else if (kind === 'thin') B.add(m, new THREE.BoxGeometry(0.12, 0.5, 0.35).rotateY(face).translate(...W(pu, pv).flatMap((q, i) => (i ? [Y + py + 0.25, q] : [q]))));
    else if (kind === 'screen') B.add(Math.round(py * 2) % 2 ? C(0x223040) : C(0x5fd3ff, { emissive: 0x2a8fd0, emissiveIntensity: 0.8 }), new THREE.BoxGeometry(0.5, 0.35, 0.06).rotateY(face).translate(...W(pu, pv).flatMap((q, i) => (i ? [Y + py + 0.2, q] : [q]))));
    else if (kind === 'bottle') B.cyl(m, pu, py + 0.2, pv, 0.1, 0.12, 0.4, 10);
    else if (kind === 'gem') B.ball(C(m.color.getHex(), { metalness: 0.9, roughness: 0.1 }), pu, py + 0.12, pv, 0.12);
    else if (kind === 'bowl') { B.ball(M.glass, pu, py + 0.22, pv, 0.22); B.ball(C(0xffa21f), pu, py + 0.2, pv, 0.07); }
    else B.add(m, new THREE.BoxGeometry(0.45, 0.45, 0.4).rotateY(face).translate(...W(pu, pv).flatMap((q, i) => (i ? [Y + py + 0.22, q] : [q]))));
  };
  MALL_SHOPS.forEach(([name, cols, kind, items], i) => {
    const floor = Math.floor(i / MALL_SLOTS.length), [u, v, face] = MALL_SLOTS[i % MALL_SLOTS.length];
    const yb = [0, y2, y3][floor], f = [Math.sin(face), Math.cos(face)], s2 = [Math.cos(face), -Math.sin(face)];
    const at = (fw, sd) => [u + f[0] * fw + s2[0] * sd, v + f[1] * fw + s2[1] * sd];
    const bx = (mat, fw, sd, y, ls, hh, lf) => B.add(mat, new THREE.BoxGeometry(ls, hh, lf).rotateY(face).translate(...W(...at(fw, sd)).flatMap((q, k) => (k ? [Y + yb + y, q] : [q]))));
    const col = (fw, sd, ls, lf) => boxCol(...W(...at(fw, sd)), Math.abs(s2[0]) * ls / 2 + Math.abs(f[0]) * lf / 2, Math.abs(s2[1]) * ls / 2 + Math.abs(f[1]) * lf / 2);
    const c0 = C(cols[0]), c1 = C(cols[1 % cols.length]);
    colY = floor ? [Y + yb - 1, Y + yb + 5] : [-5, Y + y2 - 0.5];
    // gulv, sidevægge, glasfacade med dør, og et farvet bånd over døren
    bx(c1, 3.35, 0, 0.04, 7.8, 0.03, 6.3);
    [-3.95, 3.95].forEach((sd) => { bx(M.white, 3.35, sd, FH / 2, 0.14, FH, 6.3); col(3.35, sd, 0.2, 6.3); });
    [-2.7, 2.7].forEach((sd) => { bx(tint, 6.5, sd, FH / 2, 2.6, FH, 0.08); col(6.5, sd, 2.6, 0.2); });
    bx(tint, 6.5, 0, 3.3 + (FH - 3.3) / 2, 2.8, FH - 3.3, 0.08);
    bx(c0, 6.56, 0, 3.55, 7.9, 0.5, 0.14);
    [-1.4, 1.4].forEach((sd) => bx(M.lime, 6.52, sd, 1.55, 0.14, 3.1, 0.16)); bx(M.lime, 6.52, 0, 3.1, 2.94, 0.14, 0.16);
    bx(C(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), 3.35, 0, FH - 0.08, 5.6, 0.06, 0.5);   // lys i loftet
    // bagvæg med hylder, disken, og reoler langs siderne
    bx(M.white, 0.55, 0, 1.4, 7.2, 2.8, 0.6); col(0.55, 0, 7.2, 0.7);
    bx(c0, 0.9, 0, 2.95, 7.2, 0.2, 0.12);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) { const [pu, pv] = at(0.95, -3.2 + k * 0.8); prod(kind, C(cols[(k + row) % cols.length]), pu, pv, yb + 0.45 + row * 0.85, face); }
    bx(M.white, 2.6, 0, 0.55, 3.4, 1.1, 0.9); bx(c0, 2.6, 0, 1.02, 3.44, 0.16, 0.94); col(2.6, 0, 3.4, 0.9);
    bx(C(0x223040), 2.4, 1.1, 1.25, 0.4, 0.3, 0.3);   // kasseapparat
    [-3.45, 3.45].forEach((sd) => {
      bx(M.white, 4.4, sd, 0.9, 0.55, 1.8, 2.6); col(4.4, sd, 0.6, 2.6);
      for (let row = 0; row < 2; row++) for (let k = 0; k < 3; k++) { const [pu, pv] = at(3.6 + k * 0.8, sd - Math.sign(sd) * 0.1); prod(kind, C(cols[(k + row + 1) % cols.length]), pu, pv, yb + 0.5 + row * 0.75, face + Math.PI / 2); }
    });
    const sign = signMesh(name); const [sx, sz] = W(...at(6.65, 0)); sign.position.set(sx, Y + yb + 4.5, sz); sign.rotation.y = face; sign.scale.setScalar(0.6); scene.add(sign);
    colY = null;
    // personale bag disken, og et sted at handle foran den (man går ind ad døren)
    const [stu, stv] = at(1.7, 0), [cu, cv] = at(3.9, 0), out = W(...at(8.2, 0)), door = W(...at(6.5, 0));
    poi('staff', name, stu, stv, face, { building: 'mall', ...(floor ? { y: Y + yb } : {}) });
    if (!floor) {
      poi('shop', name, cu, cv, face + Math.PI, { building: 'mall', via: [out, door] });
      [-1, 1].forEach((sg) => { const [lu, lv] = at(4.6, sg * 2.4), dir = [s2[0] * sg, s2[1] * sg]; poi('look', name, lu, lv, Math.atan2(dir[0], dir[1]), { building: 'mall', via: [out, door] }); });
    }
    const [cx, cz] = W(cu, cv);
    shopCounters.push({ x: cx, z: cz, y: Y + yb, name, items, k: 0, staff: W(stu, stv), face });
  });
  // stueetagen: food court, frugtbod, akvarie, sofaer og planter i det åbne midterrum
  [[-6.5, -52], [-6.5, -47], [6.5, -52], [6.5, -47]].forEach(([u, v]) => cafeTable(scene, u, v, 'food courten', 'mall', 'mall'));
  fruitStall(scene, 5, -40.5, 'frugtboden i mallen');
  pois.filter((p) => p.place === 'frugtboden i mallen').forEach((p) => { p.building = 'mall'; p.counter = { item: 'food', group: 'mall', what: 'et æble' }; });
  { const [ax, az] = W(-5, -40.5);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.2, 32), M.white); ped.position.set(ax, Y + 0.6, az);
    const aq = new THREE.Mesh(new THREE.SphereGeometry(2.2, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transmission: 1, thickness: 0.5, roughness: 0, clearcoat: 1, transparent: true }));
    aq.position.set(ax, Y + 3.3, az);
    const waterIn = new THREE.Mesh(new THREE.SphereGeometry(2.05, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0x40b8ff, transparent: true, opacity: 0.35, roughness: 0 })); waterIn.position.copy(aq.position);
    scene.add(ped, aq, waterIn); circCol(ax, az, 2.1);
    const fishCols = [0xffa21f, 0xffd21e, 0xff4fa3, 0x37d43a, 0x1e8fff];
    for (let i = 0; i < 9; i++) {
      const fish = new THREE.Group();
      const fb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshStandardMaterial({ color: pick(fishCols), emissive: 0x332200, roughness: 0.3 }));
      fb.scale.set(1, 0.7, 1.8);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.25, 4), fb.material); tail.rotation.x = Math.PI / 2; tail.position.z = -0.38;
      fish.add(fb, tail); fish.userData.dyn = true; scene.add(fish);
      fishes.push({ fish, c: aq.position.clone(), r: rand(0.5, 1.5), y: rand(-1.1, 1.1), sp: rand(0.4, 1) * (Math.random() < 0.5 ? 1 : -1), ph: rand(0, 6) });
    }
    [0, 2, 4].forEach((a) => poi('look', 'akvariet', -5 + Math.sin(a) * 3.4, -40.5 + Math.cos(a) * 3.4, a + Math.PI, { building: 'mall' })); }
  [[-6, -35.5], [6, -35.5]].forEach(([u, v]) => { const [x, z] = W(u, v); B.box(M.white, u, 0.35, v, 2.4, 0.7, 1); B.box(C(0x5fd3ff), u, 0.85, v - 0.35, 2.4, 0.6, 0.3); boxCol(x, z, 1.2, 0.5);
    poi('sit', 'Boblemallen', u - 0.5, v + 0.25, 0, { seat: true, building: 'mall', sh: 0.7 }); poi('sit', 'Boblemallen', u + 0.5, v + 0.25, 0, { seat: true, building: 'mall', sh: 0.7 }); });
  plantPot(scene, -8.6, -57.6, 0.7); plantPot(scene, 8.6, -57.6, 0.7);
  // 1. og 2. sal: sofaer i gallerierne
  [y2, y3].forEach((fy) => [[-15, -34.5], [15, -34.5]].forEach(([u, v]) => { B.box(M.white, u, fy + 0.35, v, 2.4, 0.7, 1); B.box(C(fy > 10 ? 0x9be83a : 0xff8ac8), u, fy + 0.85, v + 0.35, 2.4, 0.6, 0.3);
    colY = [Y + fy - 1, Y + fy + 5]; boxCol(...W(u, v), 1.2, 0.5); colY = null;
    [-0.5, 0.5].forEach((o) => { const [x, z] = W(u + o, v - 0.25); upperSeats.push({ x, z, y: Y + fy, face: Math.PI, seat: true, sh: 0.7, place: 'sofaen i mallen' }); }); }));
  // en stor skærm-terning, der hænger over midterrummet
  { const [x, z] = W(0, -46);
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((r, k) => { const s = makeScreen(5, 2.8, k + 2); s.position.set(x + Math.sin(r) * 2.5, Y + 16.5, z + Math.cos(r) * 2.5); s.rotation.y = r; scene.add(s); });
    B.box(M.white, 0, 18.1, -46, 5.2, 0.3, 5.2); B.box(M.white, 0, 14.9, -46, 5.2, 0.3, 5.2); B.cyl(M.white, 0, 19.2, -46, 0.06, 0.06, 2, 6); }
  for (let i = 0; i < 14; i++) {
    const [bx2, bz] = W(rand(-9, 9), rand(-57, -36));
    const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.4, 1), 24, 12), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, iridescence: 1, thickness: 0.1, transparent: true }));
    b.position.set(bx2, Y + rand(7, 14), bz); scene.add(b);
  }
  B.flush(scene);
}

// ---------- Busstoppesteder ----------
// Læskure. De fire første er rigtige stoppesteder på buslinjen (lokale koordinater for kørebanen og læskuret).
export const BUS_STOPS = [];
function shelter(scene, u, v, face, i, name) {
  const [x, z] = W(u, v);
  const g = new THREE.Group();
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 1.8), M.white); roof.position.y = 2.7;
  const back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 0.1), M.glass); back.position.set(0, 1.4, -0.8);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 0.5), M.lime); seat.position.set(0, 0.55, -0.5);
  [-2.1, 2.1].forEach((px) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.7, 0.15), M.white); p.position.set(px, 1.35, -0.8); g.add(p); });
  const scr = makeScreen(1.6, 2.2, i + 1); scr.position.set(2.5, 1.4, 0); scr.rotation.y = Math.PI / 2;
  g.add(roof, back, seat, scr);
  if (name) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3), M.white); pole.position.set(-2.8, 1.5, 0.6);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 24), M.lime); disc.rotation.x = Math.PI / 2; disc.position.set(-2.8, 3, 0.6);
    g.add(pole, disc);
  }
  g.position.set(x, Y, z); g.rotation.y = face; scene.add(g);
  const fx = Math.sin(face), fz = Math.cos(face);
  poi('wait', name ? `stoppestedet ${name}` : 'busstoppestedet', u + fx * 0.6 - fz * 0.8, v + fz * 0.6 + fx * 0.8, face);
  poi('sit', name ? `stoppestedet ${name}` : 'busstoppestedet', u - fx * 0.3 + fz * 0.8, v - fz * 0.3 - fx * 0.8, face, { seat: true, lines: 'bus', sh: 0.61 });
  boxCol(x - fx * 0.8, z - fz * 0.8, Math.abs(fz) * 2.2 + 0.15, Math.abs(fx) * 2.2 + 0.15);
  return [x + fx * 1.6, z + fz * 1.6];
}
function busStops(scene) {
  [[19, 38, Math.PI / 2], [-40, 19, 0], [40, -19, Math.PI]].forEach(([u, v, face], i) => shelter(scene, u, v, face, i + 1));   // (ved mallens vestside er der ikke plads længere)
  [['Pladsen', [-7, 26.9], [-7, 31, Math.PI]], ['Stranden', [146.9, 3], [151.5, 3, -Math.PI / 2]],
    ['Boblemallen', [-6.5, -26.9], [-6.5, -30.5, 0]], ['Caféen', [-76.9, 14.5], [-81, 14.5, Math.PI / 2]]].forEach(([name, lane, [u, v, face]], i) => {
    const walk = shelter(scene, u, v, face, i + 4, name);
    BUS_STOPS.push({ name, lane: W(...lane), walk });
  });
}
// Veje uden for byen, ud til stranden
function outerRoads(scene) {
  const strips = [[125, 25, 50, 8], [125, -25, 50, 8], [145, 0, 8, 58]];
  strips.forEach(([u, v, w, d]) => { const [x, z] = W(u, v); const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.road); r.rotation.x = -Math.PI / 2; r.position.set(x, Y + 0.035, z); r.receiveShadow = true; scene.add(r); });
  const dash = [], at = (u, v, w, d) => { const [x, z] = W(u, v); dash.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, Y + 0.045, z)); };
  for (let k = 102; k < 142; k += 5) { at(k, 25, 2, 0.15); at(k, -25, 2, 0.15); }
  for (let k = -20; k < 21; k += 5) at(145, k, 0.15, 2);
  scene.add(new THREE.Mesh(mergeGeometries(dash), M.paint));
}

// Samler mange små møbler i få meshes (færre draw calls = mindre lag)
function batcher() {
  const groups = new Map();
  const add = (mat, geo) => { if (!groups.has(mat)) groups.set(mat, []); groups.get(mat).push(geo.index ? geo : geo); return geo; };
  return {
    add,
    box: (mat, u, y, v, w, h, d, rot = 0) => { const [x, z] = W(u, v); return add(mat, new THREE.BoxGeometry(w, h, d).rotateY(rot).translate(x, Y + y, z)); },
    cyl: (mat, u, y, v, r1, r2, h, seg = 20) => { const [x, z] = W(u, v); return add(mat, new THREE.CylinderGeometry(r1, r2, h, seg).translate(x, Y + y, z)); },
    ball: (mat, u, y, v, r, sx = 1, sy = 1, sz = 1) => { const [x, z] = W(u, v); return add(mat, new THREE.SphereGeometry(r, 16, 10).scale(sx, sy, sz).translate(x, Y + y, z)); },
    flush(scene, shadow = true) {
      const out = [];
      for (const [mat, list] of groups) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); out.push(m); }
      groups.clear(); return out;
    },
  };
}

// ---------- Lejlighedshuset "Boblehusene" ----------
// Stueetagen kan man gå ind i: en gang i midten og fire lejligheder (stue, køkken, soveværelse, spillerum).
function apartments(scene) {
  const U = -50, V = 50, w = 32, d = 26, h = 4.2;
  hollow(scene, { id: 'apt', name: 'Boblehusene', u: U, v: V, w, d, h, door: 'n', doorW: 4 });
  const B = batcher();
  const C = (hex, extra = {}) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.25, clearcoat: 0.6, ...extra });
  const blue = C(0x5fd3ff), pink = C(0xff8ac8), yellow = C(0xffd21e), orange = C(0xff8a1e), purple = C(0xa45cff), black = C(0x223040), steel = C(0xc8d8e8, { metalness: 0.8, roughness: 0.15 });
  // indervægge med døråbninger
  const wall = (u0, v0, u1, v1) => {
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, lw = Math.max(0.2, Math.abs(u1 - u0)), ld = Math.max(0.2, Math.abs(v1 - v0));
    B.box(M.white, cu, 1.5, cv, lw, 3, ld); B.box(M.lime, cu, 3.05, cv, lw + 0.02, 0.12, ld + 0.02);
    const [x, z] = W(cu, cv); boxCol(x, z, lw / 2, ld / 2);
  };
  [-52, -48].forEach((cu) => { wall(cu, 37.2, cu, 42); wall(cu, 45, cu, 55); wall(cu, 58, cu, 62.8); });
  wall(-65.8, 50, -52, 50); wall(-48, 50, -34.2, 50);
  const room = (side, row) => [[U, row ? 56.5 : 43.5], [U + side * 4, row ? 56.5 : 43.5]];
  const home = (act, u, v, face, room, extra = {}) => poi('home', 'lejligheden', u, v, face, { building: 'apt', act, via: room.map(([a, b]) => W(a, b)), ...extra });

  // Stue (nordvest): sofa, tv, sofabord, reol, tæppe og lampe
  { const R = room(-1, 0);
    const tv = makeScreen(3, 1.7, 2); const [tx, tz] = W(-65.6, 43.5); tv.position.set(tx, Y + 1.7, tz); tv.rotation.y = Math.PI / 2; scene.add(tv);
    B.box(M.white, -65.3, 0.3, 43.5, 0.6, 0.6, 3.2);
    B.box(M.white, -57.8, 0.25, 43.5, 1.1, 0.5, 4.2); B.box(blue, -57.8, 0.6, 43.5, 1.0, 0.2, 4.0); B.box(blue, -57.2, 0.95, 43.5, 0.3, 0.9, 4.2);
    B.box(yellow, -57.5, 0.95, 41.9, 0.25, 0.5, 0.6, 0.3); B.box(pink, -57.5, 0.95, 45.1, 0.25, 0.5, 0.6, -0.3);
    boxCol(...W(-57.6, 43.5), 0.6, 2.1);
    B.cyl(M.white, -61.5, 0.45, 43.5, 0.8, 0.8, 0.08, 28); B.cyl(M.white, -61.5, 0.22, 43.5, 0.1, 0.3, 0.45); B.ball(C(0xff3b3b), -61.3, 0.58, 43.3, 0.12); B.ball(C(0x9bd23c), -61.6, 0.58, 43.7, 0.12);
    { const [x, z] = W(-61.5, 43.5); const rug = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), C(0x9fe8ff)); rug.rotation.x = -Math.PI / 2; rug.position.set(x, Y + 0.07, z); scene.add(rug); }
    B.box(M.white, -59, 1.1, 49.6, 4, 2.2, 0.5);
    for (let k = 0; k < 14; k++) B.box(pick([blue, pink, yellow, orange, purple, M.lime]), -60.7 + k * 0.25, 0.55 + Math.floor(k / 7) * 0.9 - 0.25, 49.35, 0.18, 0.5 + rand(0, 0.2), 0.35);
    B.cyl(M.white, -54, 0.9, 39, 0.04, 0.2, 1.8); B.ball(C(0xffffff, { emissive: 0xfff6d0, emissiveIntensity: 1 }), -54, 1.9, 39, 0.35);
    plantPot(scene, -64.6, 48.4, 0.55);
    home('tv', -57.9, 42.5, -Math.PI / 2, R, { seat: true, sh: 0.7 }); home('tv', -57.9, 44.5, -Math.PI / 2, R, { seat: true, sh: 0.7 });
  }
  // Køkken og spisestue (nordøst)
  { const R = room(1, 0);
    B.box(M.white, -35.3, 0.5, 44, 1.2, 1, 8); B.box(M.lime, -35.3, 1.03, 44, 1.24, 0.06, 8.04);
    B.box(black, -35.3, 1.07, 45, 0.9, 0.03, 1.5); [[44.6], [45.4]].forEach(([v]) => B.cyl(C(0xff6040, { emissive: 0xff3010, emissiveIntensity: 0.6 }), -35.3, 1.1, v, 0.22, 0.22, 0.02));
    B.cyl(steel, -35.1, 1.2, 45.4, 0.25, 0.22, 0.3); B.box(steel, -35.4, 1.12, 42.2, 0.6, 0.1, 0.8);
    B.box(M.white, -35.4, 2.4, 44, 0.8, 0.8, 8); B.box(blue, -35.85, 2.4, 44, 0.05, 0.6, 7.8);
    B.box(M.white, -35.4, 1.1, 38.4, 1.1, 2.2, 1.1); B.box(steel, -35.95, 1.3, 38.4, 0.05, 0.8, 0.06);
    boxCol(...W(-35.3, 42.9), 0.7, 5.6);
    B.box(M.white, -42, 0.85, 44, 2.6, 0.08, 1.4); [[-43.1, 43.5], [-40.9, 43.5], [-43.1, 44.5], [-40.9, 44.5]].forEach(([u, v]) => B.cyl(M.white, u, 0.42, v, 0.05, 0.05, 0.84, 8));
    B.cyl(C(0xffffff, { transmission: 0 }), -42, 0.95, 44, 0.3, 0.2, 0.12); B.ball(C(0xffa21f), -42.1, 1.05, 43.9, 0.1); B.ball(C(0x9bd23c), -41.9, 1.05, 44.1, 0.1);
    boxCol(...W(-42, 44), 1.3, 0.7);
    [[-42.6, 42.7, 0], [-41.4, 42.7, 0], [-42.6, 45.3, Math.PI], [-41.4, 45.3, Math.PI]].forEach(([u, v, f]) => { B.cyl(M.lime, u, 0.25, v, 0.28, 0.24, 0.5); home('eat', u, v, f, R, { seat: true, sh: 0.5 }); });
    home('cook', -36.6, 45, Math.PI / 2, R);
    plantPot(scene, -46.5, 38.6, 0.5);
  }
  // Soveværelse (sydvest)
  { const R = room(-1, 1);
    B.box(M.white, -64.2, 0.25, 57, 2.6, 0.5, 2); B.box(C(0xffffff), -64.2, 0.6, 57, 2.5, 0.2, 1.9); B.box(blue, -63.8, 0.73, 57, 1.7, 0.08, 1.95);
    B.box(M.white, -65.45, 0.9, 57, 0.15, 1.3, 2.1); B.ball(C(0xffffff), -64.9, 0.8, 56.5, 0.32, 1, 0.45, 1.2); B.ball(C(0xffffff), -64.9, 0.8, 57.5, 0.32, 1, 0.45, 1.2);
    boxCol(...W(-64.2, 57), 1.3, 1);
    B.box(M.white, -65.2, 0.3, 54.8, 0.7, 0.6, 0.7); B.cyl(C(0xffffff, { emissive: 0xfff0c0, emissiveIntensity: 1 }), -65.2, 0.85, 54.8, 0.12, 0.25, 0.4);
    B.box(M.white, -58, 1.2, 62.3, 3.4, 2.4, 0.9); B.box(M.lime, -58, 1.2, 61.84, 0.06, 2.2, 0.04); B.box(pink, -58.9, 1.2, 61.83, 1.5, 2.2, 0.03); B.box(blue, -57.1, 1.2, 61.83, 1.5, 2.2, 0.03);
    boxCol(...W(-58, 62.3), 1.7, 0.45);
    B.cyl(yellow, -55, 0.3, 59.5, 0.5, 0.45, 0.6); B.box(yellow, -55, 0.8, 60.0, 1, 0.6, 0.15);
    { const [x, z] = W(-60, 56); const rug = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.2), C(0xffc8e6)); rug.rotation.x = -Math.PI / 2; rug.position.set(x, Y + 0.07, z); scene.add(rug); }
    home('sleep', -64.0, 57, Math.PI / 2, R, { seat: true, lie: true, lieH: 0.75 });
    home('phone', -55, 59.6, Math.PI, R, { seat: true, sh: 0.6 });
  }
  // Spillerum (sydøst): stor skærm, sækkestole og en arkademaskine
  { const R = room(1, 1);
    const scr = makeScreen(4, 2.2, 4); const [sx, sz] = W(-34.5, 56.5); scr.position.set(sx, Y + 1.9, sz); scr.rotation.y = -Math.PI / 2; scene.add(scr);
    B.box(M.white, -35, 0.35, 56.5, 0.8, 0.7, 3); B.box(black, -35, 0.75, 55.6, 0.5, 0.1, 0.3);
    [[-39, 55.4, purple], [-39, 57.6, orange]].forEach(([u, v, mat]) => { B.ball(mat, u, 0.35, v, 0.75, 1, 0.55, 1); home('game', u, v, Math.PI / 2, R, { seat: true, sh: 0.55 }); });
    B.box(purple, -46.6, 0.95, 61.9, 1.1, 1.9, 0.9); B.box(black, -46.6, 1.45, 61.43, 0.8, 0.6, 0.03); B.box(M.lime, -46.6, 1.0, 61.3, 0.9, 0.06, 0.3);
    boxCol(...W(-46.6, 61.9), 0.55, 0.45);
    home('arcade', -46.6, 60.6, 0, R);
    for (let k = 0; k < 5; k++) B.ball(C(0xffffff, { emissive: pick([0xff8ac8, 0x5fd3ff, 0x9be83a]), emissiveIntensity: 0.8 }), -44 + k * 2, 3.4, 52 + (k % 2) * 6, 0.3);
  }
  // gangen
  plantPot(scene, -50, 61.8, 0.6); B.box(M.lime, -51.85, 1.6, 39.5, 0.05, 0.8, 1.4);
  B.flush(scene);

  // Etager ovenpå: glasfacade, hvide etagedæk og altaner med plantekasser
  const floors = 15, fh = 3.4, base = h + 0.6;
  const [cx, cz] = W(U, V);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w - 2, floors * fh, d - 2), facadeMat(w, floors * fh));
  body.position.set(cx, Y + base + (floors * fh) / 2, cz); body.castShadow = true; scene.add(body);
  const A = batcher();
  for (let f = 1; f <= floors; f++) {
    const y = base + f * fh;
    A.box(M.white, U, y - 0.15, V, w - 1.2, 0.3, d - 1.2);
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const u = U - 11.25 + k * 7.5, v = V + side * (d / 2 - 1 + 0.8);
      A.box(M.white, u, y - fh + 0.15, v, 5, 0.3, 1.6); A.box(M.glass, u, y - fh + 0.8, v + side * 0.78, 5, 1, 0.06); A.box(M.lime, u, y - fh + 1.33, v + side * 0.78, 5.04, 0.08, 0.1);
      if ((f + k) % 2) A.box(M.leaf, u - 1.6, y - fh + 0.5, v, 1.2, 0.4, 0.4); else A.ball(pick([M.leaf, M.lime]), u + 1.8, y - fh + 0.7, v, 0.4);
    }
  }
  const top = base + floors * fh;
  A.box(M.white, U, top + 0.3, V, w, 0.6, d); A.box(M.grass, U, top + 0.7, V, w - 2, 0.2, d - 2);
  A.box(M.water, U + 6, top + 0.82, V, 8, 0.1, 5); A.box(M.white, U + 6, top + 0.8, V, 8.6, 0.15, 5.6);
  for (let k = 0; k < 9; k++) A.ball(M.leaf, U - 12 + rand(0, 12), top + 1.4, V + rand(-10, 10), rand(0.6, 1.2));
  A.flush(scene);
  { const [x, z] = W(U - 4, V - 6); const um = new THREE.Mesh(new THREE.ConeGeometry(2, 0.7, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xff8ac8, side: THREE.DoubleSide })); um.position.set(x, Y + top + 3, z); scene.add(um); }
}

// ---------- Biler ----------
const CAR_COLORS = [0xffffff, 0x1e8fff, 0x37d43a, 0xff8a1e, 0xffd21e, 0xff4fa3, 0x1ee0c8, 0xe8f4ff, 0xc8d4e0];
export function makeCar(color) {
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

// ---------- Monorail rundt om byen, med fire stationer ----------
export const TRACK_R = CITY.half - 6, TRACK_H = 10, TRAIN_PER = TRACK_R * 8, CAR_GAP = 9.2;
export const trains = [{ s: 0 }, { s: 0 }];   // hvor togene er (styres af transit.js)
export function trackPos(s) {
  const R = TRACK_R; s = ((s % TRAIN_PER) + TRAIN_PER) % TRAIN_PER;
  let u, v, ang;
  if (s < 2 * R) { u = -R + s; v = -R; ang = Math.PI / 2; }
  else if ((s -= 2 * R) < 2 * R) { u = R; v = -R + s; ang = 0; }
  else if ((s -= 2 * R) < 2 * R) { u = R - s; v = R; ang = -Math.PI / 2; }
  else { s -= 2 * R; u = -R; v = R - s; ang = Math.PI; }
  const [x, z] = W(u, v);
  return { x, z, ang, ix: -Math.cos(ang), iz: Math.sin(ang) };  // ix/iz peger ind mod byen
}
export const STATIONS = [];
function monorail(scene) {
  const R = TRACK_R, H = TRACK_H;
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
  // stationer midt på hver side: perron, glaselevator og en grøn ring på jorden hvor man stiger på
  const B = batcher();
  ['Nord', 'Øst', 'Syd', 'Vest'].forEach((name, i) => {
    const s = (2 * i + 1) * R, p = trackPos(s), along = [Math.sin(p.ang), Math.cos(p.ang)];
    const at = (o, a = 0) => [p.x + p.ix * o + along[0] * a, p.z + p.iz * o + along[1] * a];
    const rotY = p.ang;
    const pl = at(2.6); B.add(M.white, new THREE.BoxGeometry(3, 0.4, 16).rotateY(rotY).translate(pl[0], Y + H + 0.3, pl[1]));
    const ed = at(1.2); B.add(M.lime, new THREE.BoxGeometry(0.2, 0.1, 16).rotateY(rotY).translate(ed[0], Y + H + 0.55, ed[1]));
    const cr = at(3.6); B.add(M.white, new THREE.BoxGeometry(3.4, 0.2, 14).rotateY(rotY).translate(cr[0], Y + H + 4.2, cr[1]));
    [-6, 0, 6].forEach((a) => { const c = at(3.9, a); B.add(M.white, new THREE.CylinderGeometry(0.12, 0.12, 3.9, 10).translate(c[0], Y + H + 2.3, c[1])); });
    const gb = at(4.1); B.add(M.glass, new THREE.BoxGeometry(0.1, 3.6, 14).rotateY(rotY).translate(gb[0], Y + H + 2.3, gb[1]));
    // elevatortårn
    const el = at(5.6); B.add(M.glass, new THREE.CylinderGeometry(1.3, 1.3, H + 4.4, 24, 1, true).translate(el[0], Y + (H + 4.4) / 2, el[1]));
    B.add(M.white, new THREE.CylinderGeometry(1.5, 1.5, 0.4, 24).translate(el[0], Y + H + 4.5, el[1]));
    B.add(M.white, new THREE.CylinderGeometry(1.5, 1.5, 0.3, 24).translate(el[0], Y + 0.15, el[1]));
    const ring = at(8.2);
    const mk = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.3, 32), M.lime); mk.rotation.x = -Math.PI / 2; mk.position.set(ring[0], Y + 0.06, ring[1]); scene.add(mk);
    const sign = signMesh(`Station ${name}`); sign.position.set(el[0], Y + 3.6, el[1]); sign.rotation.y = Math.atan2(p.ix, p.iz); sign.position.x += p.ix * 1.4; sign.position.z += p.iz * 1.4; scene.add(sign);
    circCol(el[0], el[1], 1.4);
    // venteplads med tag og bænke
    const cv = at(10.2), cu = [cv[0] - CITY.x, cv[1] - CITY.z], face = Math.atan2(-p.ix, -p.iz);
    B.add(M.white, new THREE.BoxGeometry(4.2, 0.2, 9.5).rotateY(rotY).translate(cv[0], Y + 3.2, cv[1]));
    B.add(M.glass, new THREE.BoxGeometry(0.1, 2.6, 9.5).rotateY(rotY).translate(...at(12.2).flatMap((c, j) => (j ? [Y + 1.6, c] : [c]))));
    [-4.4, 4.4].forEach((a) => { const c = at(12.1, a); B.add(M.white, new THREE.CylinderGeometry(0.1, 0.1, 3.2, 10).translate(c[0], Y + 1.6, c[1])); });
    [-2.4, 2.4].forEach((a) => bench(scene, cu[0] + along[0] * a + p.ix * 1.2, cu[1] + along[1] * a + p.iz * 1.2, face, `station ${name}`));
    STATIONS.push({ name, s, ground: ring, hall: cv, along, inner: [p.ix, p.iz] });
    const [gu, gv] = [ring[0] - CITY.x, ring[1] - CITY.z];
    poi('wait', `station ${name}`, gu + along[0] * 2, gv + along[1] * 2, Math.atan2(-p.ix, -p.iz));
  });
  B.flush(scene, false);
  const cars = trains.flatMap((tr) => Array.from({ length: 3 }, (_, i) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 6, 8, 20), new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.1, clearcoat: 1 }));
    b.rotation.x = Math.PI / 2; b.scale.set(1, 1, 0.9);
    const win = new THREE.Mesh(new THREE.CapsuleGeometry(1.42, 5.4, 6, 20), new THREE.MeshPhysicalMaterial({ color: 0x5fb8f5, roughness: 0, metalness: 0.5, clearcoat: 1 }));
    win.rotation.x = Math.PI / 2; win.scale.set(1.01, 1.01, 0.35); win.position.y = 0.45;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.2, 8.4), M.lime); stripe.position.y = -0.45;
    g.add(b, win, stripe); g.userData.dyn = true; scene.add(g); return { g, off: i * CAR_GAP, tr };
  }));
  return () => {
    cars.forEach(({ g, off, tr }) => { const p = trackPos(tr.s - off); g.position.set(p.x, Y + H + 2.2, p.z); g.rotation.y = p.ang; });
  };
}
export let metro = null;
export const blockers = [];  // busser, som bilerne holder tilbage for

// ---------- Byg det hele ----------
export function buildCity(scene) {
  buildStreets(scene);
  buildBlocks(scene);
  busStops(scene);
  outerRoads(scene);
  late.forEach((f) => f());
  const isFree = (u, v, r) => {
    if (LINES.some((L) => Math.abs(u - L) < ROAD_HW + r || Math.abs(v - L) < ROAD_HW + r)) return false;
    const [x, z] = W(u, v);
    if (buildings.some((b) => !b.floorY && x > b.rect.minX - r && x < b.rect.maxX + r && z > b.rect.minZ - r && z < b.rect.maxZ + r)) return false;
    return !colliders.some((c) => !c.off && (c.y0 === undefined || c.y0 < Y + 3) && (c.type === 'circle' ? Math.hypot(x - c.x, z - c.z) < c.r + r
      : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
  };
  metro = buildMetro(scene, { W, Y, M, colliders, buildings, signMesh, isFree });
  const train = monorail(scene);
  const waterLife = addCityWater(scene, { water: M.water, spots: waterSpots, low: (() => { try { return localStorage.getItem('fruitarea-grafik') === 'low'; } catch { return false; } })() });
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
      let blocked = Math.hypot(player.position.x - wx, player.position.z - wz) < 3 || blockers.some((b) => Math.hypot(b.position.x - wx, b.position.z - wz) < 6);
      if (!blocked) for (const o of cars) if (o !== c && o.axis === c.axis && o.lane === c.lane && (o.s - c.s) * c.dir > 0 && (o.s - c.s) * c.dir < 7) { blocked = true; break; }
      if (!blocked) c.s += c.dir * c.speed * dt;
      if (c.s > CITY.half + 2) c.s = -CITY.half - 2; if (c.s < -CITY.half - 2) c.s = CITY.half + 2;
      const [x, z] = c.axis === 'z' ? W(c.lane, c.s) : W(c.s, c.lane);
      c.car.position.set(x, Y + 0.04, z);
      c.car.rotation.y = c.axis === 'z' ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      const d = Math.hypot(player.position.x - x, player.position.z - z);
      if (d < 2.2 && d > 0.01 && !player.userData.riding) { const k = (2.2 - d) / d; player.position.x += (player.position.x - x) * k; player.position.z += (player.position.z - z) * k; }
    }
    train();
    waterLife(dt, t);
    metro.update(dt, t);
    for (const sp of spinners) { if (sp.rise) { for (const b of sp.rise) { b.position.y += dt * (0.4 + (b.id % 5) * 0.12); if (b.position.y > sp.h) b.position.y = 0; } } else if (sp.blink) sp.o.visible = Math.sin(t * 3) > 0; else if (sp.axis === 'y') sp.o.rotation.y += dt * 25 * sp.sp; else sp.o.rotation.z += dt * sp.sp; }
    fishes.forEach((f) => { const a = t * f.sp + f.ph; f.fish.position.set(f.c.x + Math.cos(a) * f.r, f.c.y + f.y + Math.sin(t + f.ph) * 0.2, f.c.z + Math.sin(a) * f.r); f.fish.rotation.y = -a + (f.sp > 0 ? 0 : Math.PI); });
    adClock += dt; if (adClock > 0.25) { adClock = 0; let n = 0; for (const s of screens) { s.obj.getWorldPosition(_sp); if (_sp.distanceToSquared(player.position) < 3600 && n < 6) { s.draw(t); n++; } } }
  };
  return update;
}
export const insideBuilding = (x, z, y = Y + 1) => buildings.find((b) => !b.hidden && x > b.rect.minX && x < b.rect.maxX && z > b.rect.minZ && z < b.rect.maxZ
  && (b.floorY !== undefined ? y > b.floorY - 0.5 && y < b.ceil + 1 : y < b.ceil + 1.5)) || null;
export const upperFloors = [];   // gulve oppe i tårnene: { rect, y }
export const cityLocal = W;
