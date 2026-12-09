// Byggegrunden ved vejen ud til stranden: tjen penge, og byg dit drømmehus i tre trin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './terrain.js';
import { colliders, buildings, playerHome, markCollidersDirty, upperFloors } from './city.js';

const Y = CITY.y;
export const PLOT = { x: 118, z: -125, w: 14, d: 11 };
export const STAGES = [
  { name: 'fundamentet', price: 100 },
  { name: 'væggene og vinduerne', price: 150 },
  { name: 'taget, haven og møblerne', price: 200 },
];
const mat = {
  white: new THREE.MeshPhysicalMaterial({ color: 0xf7fbff, roughness: 0.15, clearcoat: 1 }),
  lime: new THREE.MeshPhysicalMaterial({ color: 0x9be83a, emissive: 0x3a7a10, emissiveIntensity: 0.4, roughness: 0.15, clearcoat: 1 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.02, metalness: 0.4, transparent: true, opacity: 0.32, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  wood: new THREE.MeshStandardMaterial({ color: 0xd9b07a, roughness: 0.6 }),
  dirt: new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.95 }),
  water: new THREE.MeshPhysicalMaterial({ color: 0x38b6ff, emissive: 0x0a62c0, emissiveIntensity: 0.3, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.85 }),
  grass: new THREE.MeshStandardMaterial({ color: 0x45c424, roughness: 0.7 }),
  leaf: new THREE.MeshPhysicalMaterial({ color: 0x4cc93a, roughness: 0.3, clearcoat: 0.6 }),
  blue: new THREE.MeshPhysicalMaterial({ color: 0x5fd3ff, roughness: 0.25, clearcoat: 0.6 }),
  pink: new THREE.MeshPhysicalMaterial({ color: 0xff8ac8, roughness: 0.25, clearcoat: 0.6 }),
  steel: new THREE.MeshPhysicalMaterial({ color: 0xc8d8e8, metalness: 0.8, roughness: 0.15 }),
};
function group(parts) { // parts: [mat, geo][] -> én mesh pr. materiale
  const g = new THREE.Group(), by = new Map();
  parts.forEach(([m, geo]) => { if (!by.has(m)) by.set(m, []); by.get(m).push(geo); });
  for (const [m, list] of by) { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); }
  return g;
}
const bx = (m, x, y, z, w, h, d) => [m, new THREE.BoxGeometry(w, h, d).translate(x, y, z)];
const cy = (m, x, y, z, r1, r2, h, s = 20) => [m, new THREE.CylinderGeometry(r1, r2, h, s).translate(x, y, z)];
const ba = (m, x, y, z, r) => [m, new THREE.SphereGeometry(r, 14, 10).translate(x, y, z)];

export function buildPlot(scene) {
  const { x: X, z: Z, w, d } = PLOT, hw = w / 2, hd = d / 2, H = 4.2, F = 0.4;
  // byggegrunden: jord, hjørnepæle og et skilt
  const plot = group([bx(mat.dirt, X, Y + 0.03, Z, w + 2, 0.06, d + 2),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => cy(mat.lime, X + a * (hw + 1), Y + 0.6, Z + b * (hd + 1), 0.08, 0.08, 1.2, 8)),
    bx(mat.white, X - hw + 1, Y + 1.2, Z + hd + 2.2, 0.15, 2.4, 0.15), bx(mat.white, X - hw + 3.4, Y + 1.2, Z + hd + 2.2, 0.15, 2.4, 0.15)]);
  scene.add(plot);
  const signTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#dff3ff'); g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#0a5fe8'; g.textAlign = 'center'; g.font = '600 50px "Segoe UI", system-ui, sans-serif'; g.fillText('Byggegrund', 256, 80);
    g.font = '32px "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#2a7a10'; g.fillText('Byg dit drømmehus!', 256, 140); g.fillText('Tjen penge ved at arbejde', 256, 190);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.25 }));
  sign.position.set(X - hw + 2.2, Y + 1.9, Z + hd + 2.3); scene.add(sign);

  // trin 1: fundament
  const s1 = group([bx(mat.white, X, Y + F / 2, Z, w + 0.4, F, d + 0.4), bx(mat.lime, X, Y + F - 0.05, Z, w + 0.5, 0.1, d + 0.5),
    bx(mat.wood, X + 2, Y + 0.15, Z + hd + 0.6, 2.4, 0.3, 0.8), bx(new THREE.MeshPhysicalMaterial({ color: 0xeef6fb, roughness: 0.05, clearcoat: 1 }), X, Y + F + 0.01, Z, w - 0.2, 0.02, d - 0.2)]);
  // trin 2: glasvægge med hvide rammer og en dør mod vejen
  const walls = [], frames = [], cols = [];
  const doorX = X + 2, doorW = 2.4;
  const side = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) > 0.01;
    walls.push([mat.glass, new THREE.BoxGeometry(along ? len : 0.2, H, along ? 0.2 : len).translate((x0 + x1) / 2, Y + F + H / 2, (z0 + z1) / 2)]);
    for (let k = 0; k <= Math.floor(len / 3); k++) { const o = Math.min(len, k * 3); frames.push(bx(mat.white, along ? x0 + o : x0, Y + F + H / 2, along ? z0 : z0 + o, 0.25, H, 0.25)); }
    cols.push({ type: 'box', minX: Math.min(x0, x1) - 0.15, maxX: Math.max(x0, x1) + 0.15, minZ: Math.min(z0, z1) - 0.15, maxZ: Math.max(z0, z1) + 0.15, off: true });
  };
  side(X - hw, Z - hd, X + hw, Z - hd); side(X - hw, Z - hd, X - hw, Z + hd); side(X + hw, Z - hd, X + hw, Z + hd);
  side(X - hw, Z + hd, doorX - doorW / 2, Z + hd); side(doorX + doorW / 2, Z + hd, X + hw, Z + hd);
  frames.push(bx(mat.lime, X, Y + F + H, Z - hd, w + 0.4, 0.3, 0.4));
  frames.push(bx(mat.lime, X, Y + F + H, Z + hd, w + 0.4, 0.3, 0.4), bx(mat.lime, X - hw, Y + F + H, Z, 0.4, 0.3, d + 0.4), bx(mat.lime, X + hw, Y + F + H, Z, 0.4, 0.3, d + 0.4));
  const s2 = group([...walls, ...frames]);
  colliders.push(...cols);
  // trin 3: tag, have, pool og møbler
  const parts = [bx(mat.white, X, Y + F + H + 0.3, Z, w + 1.6, 0.4, d + 1.6), bx(mat.grass, X, Y + F + H + 0.6, Z, w - 1, 0.2, d - 1)];
  for (let k = 0; k < 6; k++) parts.push(ba(mat.leaf, X - hw + 1.5 + k * 2.2, Y + F + H + 1.1, Z - hd + 1.2, 0.6));
  // haven foran: pool, græs, blomster og lamper
  parts.push(bx(mat.grass, X, Y + 0.04, Z + hd + 6, w + 2, 0.06, 9), bx(mat.white, X - 3, Y + 0.12, Z + hd + 6, 6.4, 0.24, 4.4), bx(mat.water, X - 3, Y + 0.2, Z + hd + 6, 5.8, 0.1, 3.8));
  [[X + 4, Z + hd + 4], [X + 5.5, Z + hd + 7.5], [X - 6.5, Z + hd + 8.5]].forEach(([a, b]) => { parts.push(cy(mat.white, a, Y + 0.3, b, 0.9, 1, 0.6), ba(mat.pink, a, Y + 0.8, b, 0.35), ba(mat.blue, a + 0.4, Y + 0.75, b + 0.3, 0.3), ba(mat.lime, a - 0.4, Y + 0.75, b - 0.2, 0.3)); });
  [X - 6, X + 6].forEach((a) => parts.push(cy(mat.white, a, Y + 1.5, Z + hd + 10, 0.06, 0.08, 3, 8), ba(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 1.5 }), a, Y + 3.1, Z + hd + 10, 0.3)));
  // indenfor: seng, sofa, køkken med køleskab, tv
  const iy = Y + F;
  parts.push(bx(mat.white, X - hw + 1.6, iy + 0.25, Z - hd + 1.6, 2.4, 0.5, 2.4), bx(mat.blue, X - hw + 1.6, iy + 0.6, Z - hd + 1.8, 2.3, 0.2, 1.8), bx(mat.white, X - hw + 1.6, iy + 0.62, Z - hd + 0.6, 2.2, 0.25, 0.5));
  parts.push(bx(mat.white, X + 1, iy + 0.3, Z - 0.5, 3.4, 0.6, 1.1), bx(mat.pink, X + 1, iy + 0.65, Z - 0.5, 3.2, 0.15, 1), bx(mat.pink, X + 1, iy + 1.0, Z - 1.0, 3.4, 0.7, 0.25));
  parts.push(bx(mat.white, X + 1, iy + 0.35, Z + 3.6, 3, 0.7, 0.6), bx(new THREE.MeshStandardMaterial({ color: 0x0a5fe8, emissive: 0x2a8fd0, emissiveIntensity: 0.8 }), X + 1, iy + 1.5, Z + 3.85, 2.8, 1.5, 0.08));
  parts.push(bx(mat.white, X + hw - 0.8, iy + 0.5, Z - 1.5, 1, 1, 4), bx(mat.lime, X + hw - 0.8, iy + 1.03, Z - 1.5, 1.04, 0.06, 4.04), bx(mat.steel, X + hw - 0.8, iy + 1.1, Z - hd + 0.8, 1.1, 2.2, 1.1));
  parts.push(cy(mat.white, X - 3, iy + 0.4, Z + 2, 0.4, 0.3, 0.8), ba(mat.leaf, X - 3, iy + 1.3, Z + 2, 0.7));
  const s3 = group(parts);
  const groups = [s1, s2, s3];
  groups.forEach((g) => { g.visible = false; g.userData.dyn = true; scene.add(g); });
  const furnCols = [
    { type: 'box', minX: X - hw + 0.4, maxX: X - hw + 2.8, minZ: Z - hd + 0.4, maxZ: Z - hd + 2.8, off: true },
    { type: 'box', minX: X - 0.7, maxX: X + 2.7, minZ: Z - 1.1, maxZ: Z + 0.05, off: true },
    { type: 'box', minX: X + hw - 1.3, maxX: X + hw - 0.3, minZ: Z - hd + 0.2, maxZ: Z + 0.5, off: true },
    { type: 'box', minX: X - 6.2, maxX: X + 0.2, minZ: Z + hd + 3.8, maxZ: Z + hd + 8.2, off: true },
  ];
  colliders.push(...furnCols); markCollidersDirty();
  const home = { id: 'dream', name: 'Dit drømmehus', rect: { minX: X - hw + 0.3, maxX: X + hw - 0.3, minZ: Z - hd + 0.3, maxZ: Z + hd - 0.3 }, ceil: Y + F + H, hidden: true };
  buildings.push(home);
  const floor = { rect: { minX: X - hw - 0.2, maxX: X + hw + 0.2, minZ: Z - hd - 0.2, maxZ: Z + hd + 0.2 }, y: -Infinity };
  upperFloors.push(floor);
  let stage = 0, grow = null;
  function apply(n, animate) {
    stage = n;
    groups.forEach((g, i) => { g.visible = i < n; g.scale.y = 1; });
    if (animate && n > 0) { grow = { g: groups[n - 1], t: 0 }; groups[n - 1].scale.y = 0.01; }
    cols.forEach((c) => { c.off = n < 2; });
    furnCols.forEach((c) => { c.off = n < 3; });
    plot.visible = n < 3; sign.visible = n < 3;
    home.hidden = n < 2;
    floor.y = n >= 1 ? Y + F : -Infinity;
    if (n >= 3 && !home.done) {
      home.done = true;
      playerHome.beds.push([X - hw + 1.6, Z - hd + 1.6]);
      playerHome.fridges.push([X + hw - 2, Z - hd + 0.8]);
      [-0.6, 0.6].forEach((o) => playerHome.seats.push({ x: X + 1 + o * 1.2, z: Z - 0.3, face: 0, seat: true, sh: 0.72, place: 'din sofa' }));
    }
  }
  return {
    get stage() { return stage; },
    set: (n) => apply(n, false),
    next: () => apply(stage + 1, true),
    // er spilleren ved skiltet / grunden?
    near: (p) => stage < 3 && Math.abs(p.x - X) < hw + 4 && Math.abs(p.z - Z) < hd + 5,
    update(dt) {
      if (!grow) return;
      grow.t = Math.min(1, grow.t + dt / 1.6);
      grow.g.scale.y = Math.max(0.01, 1 - Math.pow(1 - grow.t, 3));
      grow.g.position.y = 0;
      if (grow.t >= 1) grow = null;
    },
  };
}
