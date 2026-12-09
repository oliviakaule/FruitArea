// Indret din lejlighed: køb møbler i kataloget, stil dem hvor du vil, drej dem og flyt dem igen.
import * as THREE from 'three';
import { colliders, markCollidersDirty, playerHome, homeFlats } from './city.js';

export const CATALOG = [
  { id: 'sofa', name: 'Blå boblesofa', price: 120, w: 3.2, d: 1.2, seats: [[-0.7, 0.15, 0], [0.7, 0.15, 0]], sh: 0.72 },
  { id: 'chair', name: 'Grøn lænestol', price: 55, w: 1.3, d: 1.2, seats: [[0, 0.1, 0]], sh: 0.68 },
  { id: 'egg', name: 'Hængende boblestol', price: 85, w: 1.7, d: 1.7, seats: [[0, 0.1, 0]], sh: 0.75 },
  { id: 'table', name: 'Sofabord i glas', price: 40, w: 1.7, d: 1.7 },
  { id: 'dining', name: 'Spisebord med stole', price: 90, w: 2.2, d: 3.0, seats: [[0, -1.15, 0], [0, 1.15, Math.PI]], sh: 0.5 },
  { id: 'bed', name: 'Lyserød dobbeltseng', price: 150, w: 2.4, d: 2.6, bed: true },
  { id: 'tv', name: 'Stor fladskærm', price: 140, w: 3.4, d: 0.6 },
  { id: 'shelf', name: 'Reol med bøger', price: 70, w: 3, d: 0.6 },
  { id: 'aquarium', name: 'Akvarium med fisk', price: 110, w: 2, d: 0.9 },
  { id: 'arcade', name: 'Spillemaskine', price: 160, w: 1.2, d: 1 },
  { id: 'plant', name: 'Stor plante', price: 25, w: 1, d: 1 },
  { id: 'lamp', name: 'Boblelampe', price: 30, w: 0.8, d: 0.8 },
  { id: 'globe', name: 'Glasglobus', price: 45, w: 1, d: 1 },
  { id: 'rug', name: 'Rundt tæppe', price: 35, w: 3.4, d: 3.4, flat: true },
];
export const byId = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

const mats = {};
const P = (hex, extra = {}) => (mats[hex + JSON.stringify(extra)] ??= new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.2, clearcoat: 1, ...extra }));
const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0, metalness: 0.3, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
const glow = (hex) => P(hex, { emissive: hex, emissiveIntensity: 1.6 });
function screenMat() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 144; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 256, 144); grd.addColorStop(0, '#0a5fe8'); grd.addColorStop(1, '#5fd3ff'); g.fillStyle = grd; g.fillRect(0, 0, 256, 144);
  g.globalAlpha = 0.4; g.fillStyle = '#fff'; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(20 + i * 25, 30 + (i * 37) % 100, 6 + (i % 4) * 5, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = '#9be83a'; g.fillRect(0, 120, 256, 24);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9 });
}
const SCREEN = screenMat();

// Hvert møbel bygges med midten på gulvet og forsiden mod +z
function buildMesh(id) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const W = P(0xf7fbff), lime = P(0x9be83a, { emissive: 0x3a7a10, emissiveIntensity: 0.3 });
  switch (id) {
    case 'sofa': box(3.2, 0.45, 1.1, W, 0, 0.25, 0); box(2.9, 0.18, 1.0, P(0x5fd3ff), 0, 0.56, 0.05); box(3.2, 0.75, 0.25, P(0x5fd3ff), 0, 0.85, -0.45);
      box(0.25, 0.65, 1.1, W, -1.5, 0.55, 0); box(0.25, 0.65, 1.1, W, 1.5, 0.55, 0); add(new THREE.SphereGeometry(0.22, 14, 10), P(0xffd21e), -1.1, 0.85, -0.25); break;
    case 'chair': box(1.2, 0.4, 1.1, W, 0, 0.22, 0); box(1.1, 0.16, 1.0, P(0x9be83a), 0, 0.5, 0.05); box(1.2, 0.75, 0.22, P(0x9be83a), 0, 0.8, -0.45); break;
    case 'egg': add(new THREE.CylinderGeometry(0.7, 0.75, 0.08, 28), W, 0, 0.04, -0.3);
      add(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), W, 0, 1.25, -0.75); box(0.08, 0.08, 0.8, W, 0, 2.48, -0.38);
      add(new THREE.SphereGeometry(0.75, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.75), glass, 0, 1.0, 0).rotation.x = -0.9;
      add(new THREE.SphereGeometry(0.45, 18, 12), P(0xff8ac8), 0, 0.72, 0.05).scale.set(1, 0.45, 1); break;
    case 'table': add(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 32), glass, 0, 0.45, 0); add(new THREE.CylinderGeometry(0.1, 0.35, 0.45, 16), W, 0, 0.22, 0);
      add(new THREE.SphereGeometry(0.13, 12, 8), P(0xff3b3b), 0.2, 0.55, 0.1); add(new THREE.SphereGeometry(0.13, 12, 8), P(0x9bd23c), -0.15, 0.55, -0.1); break;
    case 'dining': box(1.9, 0.08, 1.2, W, 0, 0.78, 0); [[-0.8, -0.45], [0.8, -0.45], [-0.8, 0.45], [0.8, 0.45]].forEach(([x, z]) => box(0.08, 0.76, 0.08, W, x, 0.38, z));
      [-1.15, 1.15].forEach((z) => { add(new THREE.CylinderGeometry(0.33, 0.3, 0.48, 16), lime, 0, 0.24, z); });
      add(new THREE.CylinderGeometry(0.12, 0.1, 0.25, 14), glass, 0, 0.95, 0); add(new THREE.SphereGeometry(0.12, 12, 8), P(0xffd21e), 0, 1.15, 0); break;
    case 'bed': box(2.3, 0.45, 2.5, W, 0, 0.23, 0); box(2.2, 0.22, 2.4, P(0xffffff), 0, 0.56, 0); box(2.24, 0.08, 1.7, P(0xff8ac8), 0, 0.7, 0.35);
      box(2.4, 1.2, 0.15, W, 0, 0.6, -1.25); add(new THREE.SphereGeometry(0.32, 14, 10), P(0xffffff), -0.5, 0.78, -0.85).scale.set(1.3, 0.45, 0.8);
      add(new THREE.SphereGeometry(0.32, 14, 10), P(0xffffff), 0.5, 0.78, -0.85).scale.set(1.3, 0.45, 0.8); break;
    case 'tv': box(3, 0.5, 0.5, W, 0, 0.25, 0); box(3.4, 1.95, 0.1, P(0x223040), 0, 1.6, -0.05); add(new THREE.PlaneGeometry(3.25, 1.8), SCREEN, 0, 1.6, 0.01); break;
    case 'shelf': box(3, 2.2, 0.5, W, 0, 1.1, 0);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) box(0.16, 0.42 + ((k * 7 + r) % 3) * 0.06, 0.34, P([0x1e8fff, 0xff8a1e, 0xa45cff, 0x37d43a, 0xff4fa3, 0xffd21e][(k + r) % 6]), -1.25 + k * 0.3, 0.45 + r * 0.7, 0.12); break;
    case 'aquarium': box(2, 0.7, 0.85, W, 0, 0.35, 0); box(1.9, 1.05, 0.75, glass, 0, 1.25, 0); box(1.8, 0.85, 0.65, P(0x40b8ff, { transparent: true, opacity: 0.4 }), 0, 1.18, 0);
      [[0.5, 1.2, 0x5ff], [-0.4, 1.0, 0xffa21f], [0, 1.4, 0xff4fa3]].forEach(([x, y, c]) => add(new THREE.SphereGeometry(0.1, 10, 8), P(c), x, y, 0.05).scale.set(1.6, 0.8, 0.6));
      add(new THREE.SphereGeometry(0.2, 10, 8), P(0x4cc93a), -0.7, 0.85, 0); break;
    case 'arcade': box(1.1, 1.9, 0.85, P(0x0a74ff), 0, 0.95, 0); add(new THREE.PlaneGeometry(0.85, 0.65), SCREEN, 0, 1.45, 0.43); box(1.0, 0.1, 0.45, W, 0, 1.0, 0.55);
      add(new THREE.SphereGeometry(0.07, 10, 8), P(0xff3b3b), -0.2, 1.1, 0.6); add(new THREE.SphereGeometry(0.06, 10, 8), P(0xffd21e), 0.2, 1.08, 0.62); break;
    case 'plant': add(new THREE.CylinderGeometry(0.42, 0.32, 0.8, 18), W, 0, 0.4, 0);
      for (let k = 0; k < 6; k++) add(new THREE.IcosahedronGeometry(0.42, 1), P(0x4cc93a), Math.cos(k) * 0.3, 1.1 + (k % 3) * 0.3, Math.sin(k) * 0.3); break;
    case 'lamp': add(new THREE.CylinderGeometry(0.3, 0.35, 0.06, 20), W, 0, 0.03, 0); add(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 8), W, 0, 0.8, 0);
      add(new THREE.SphereGeometry(0.36, 20, 14), glow(0xfff2c8), 0, 1.8, 0); break;
    case 'globe': add(new THREE.CylinderGeometry(0.3, 0.4, 0.8, 20), W, 0, 0.4, 0); add(new THREE.SphereGeometry(0.42, 24, 16), P(0xffffff, { iridescence: 1, transparent: true, opacity: 0.55, roughness: 0 }), 0, 1.25, 0);
      add(new THREE.SphereGeometry(0.2, 16, 12), P(0x37d43a), 0, 1.25, 0); break;
    case 'rug': add(new THREE.CircleGeometry(1.7, 40), P(0x9fe8ff), 0, 0.03, 0).rotation.x = -Math.PI / 2;
      add(new THREE.RingGeometry(1.2, 1.35, 40), P(0xffffff), 0, 0.04, 0).rotation.x = -Math.PI / 2; break;
  }
  g.userData.dyn = true;
  return g;
}

const half = (item, rot) => (Math.abs(Math.sin(rot)) > 0.5 ? [item.d / 2, item.w / 2] : [item.w / 2, item.d / 2]);

function createFurnisher(scene, flat) {
  const Y = flat.floorY;
  const placed = [];   // { id, dx, dz, rot, obj, col, seats, bed }
  let ghost = null;    // { id, obj, rot, from }
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x9be83a, transparent: true, opacity: 0.45, depthWrite: false }));
  pad.rotation.x = -Math.PI / 2; pad.visible = false; pad.userData.dyn = true; scene.add(pad);
  // ting i lejligheden der ikke kan flyttes: køkken, køleskab og pladsen foran elevatoren
  const R0 = flat.rect, fixed = colliders.filter((c) => c.type === 'box' && c.y0 === Y - 1.5 && c.maxX - c.minX > 0.4 && c.maxZ - c.minZ > 0.4 && c.minX >= R0.minX - 1 && c.maxX <= R0.maxX + 1 && c.minZ >= R0.minZ - 1 && c.maxZ <= R0.maxZ + 1);
  const elev = flat.elev;
  function rectOf(id, x, z, rot) { const [hx, hz] = half(byId[id], rot); return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz }; }
  const overlap = (a, b) => a.minX < b.maxX - 0.05 && a.maxX > b.minX + 0.05 && a.minZ < b.maxZ - 0.05 && a.maxZ > b.minZ + 0.05;
  function valid(id, x, z, rot, skip) {
    const r = rectOf(id, x, z, rot), R = flat.rect;
    if (r.minX < R.minX + 0.1 || r.maxX > R.maxX - 0.1 || r.minZ < R.minZ + 0.1 || r.maxZ > R.maxZ - 0.1) return false;
    if (fixed.some((c) => overlap(r, c))) return false;
    if (elev && overlap(r, { minX: elev[0] - 1.3, maxX: elev[0] + 1.3, minZ: elev[1] - 1.3, maxZ: elev[1] + 1.3 })) return false;
    if ((flat.blocks || []).some((b) => overlap(r, b))) return false;
    if (byId[id].flat) return true;
    return !placed.some((p) => p !== skip && !byId[p.id].flat && overlap(r, rectOf(p.id, flat.cx + p.dx, flat.cz + p.dz, p.rot)));
  }
  function spawn(id, dx, dz, rot) {
    const item = byId[id]; if (!item) return null;
    const x = flat.cx + dx, z = flat.cz + dz, obj = buildMesh(id);
    obj.position.set(x, Y, z); obj.rotation.y = rot; scene.add(obj);
    const e = { id, dx, dz, rot, obj, col: null, seats: [], bed: null };
    if (!item.flat) { const r = rectOf(id, x, z, rot); e.col = { type: 'box', ...r, y0: Y - 1.5, y1: Y + 5, furniture: true }; colliders.push(e.col); markCollidersDirty(); }
    for (const [sx, sz, fo] of item.seats || []) {
      const c = Math.cos(rot), s = Math.sin(rot);
      const seat = { x: x + sx * c + sz * s, z: z - sx * s + sz * c, y: Y, face: rot + fo, seat: true, sh: item.sh, place: item.name.toLowerCase() };
      e.seats.push(seat); playerHome.seats.push(seat);
    }
    if (item.bed) { e.bed = [x, z, Y]; playerHome.beds.push(e.bed); }
    placed.push(e);
    return e;
  }
  function remove(e) {
    scene.remove(e.obj);
    if (e.col) { colliders.splice(colliders.indexOf(e.col), 1); markCollidersDirty(); }
    e.seats.forEach((s) => playerHome.seats.splice(playerHome.seats.indexOf(s), 1));
    if (e.bed) playerHome.beds.splice(playerHome.beds.indexOf(e.bed), 1);
    placed.splice(placed.indexOf(e), 1);
  }
  // startmøbler i lejligheden, hvis du ikke har gemt nogen endnu
  function defaults() {
    const { back, side, hd, hw } = flat, L = (f, s2) => [back[0] * f + side[0] * s2, back[1] * f + side[1] * s2];
    const toBack = Math.atan2(back[0], back[1]), toFront = Math.atan2(-back[0], -back[1]);
    const sc = Math.min(-1.9, -hw * 0.45), big = hw > 6;
    return [['rug', -hd + 3.1, sc, 0], ['tv', -hd + 0.5, sc, toBack], ['sofa', -hd + 5.5, sc, toFront], ['table', -hd + 3.1, sc, 0],
      ['bed', hd - (big ? 1.6 : 2.6), -hw + (big ? 2 : 1.3), toFront], ['plant', -hd + 0.8, -hw + 0.8, 0], ['lamp', -hd + 0.7, 0.8, 0], ...(big ? [['plant', 2, -hw + 0.8, 0]] : []),
      ...(flat.pent ? [['dining', 3, 2.8, 0], ['aquarium', -hd + 0.6, 3, toBack], ['arcade', -0.6, -hw + 0.8, Math.atan2(-side[0], -side[1])], ['chair', -hd + 3.1, -hw + 1, Math.atan2(-side[0], -side[1])], ['egg', 0.5, 2.6, toFront], ['plant', hd - 0.8, hw - 0.8, 0], ['globe', -3, 0.5, 0]] : [])]
      .map(([id, f, s2, rot]) => { const [dx, dz] = L(f, s2); return { id, dx, dz, rot }; });
  }
  return {
    flat, placed,
    load(list) { (list || defaults()).forEach((p) => spawn(p.id, p.dx, p.dz, p.rot || 0)); },
    serialize: () => placed.map(({ id, dx, dz, rot }) => ({ id, dx: +dx.toFixed(2), dz: +dz.toFixed(2), rot: +rot.toFixed(3) })),
    inFlat: (p) => p.x > flat.rect.minX && p.x < flat.rect.maxX && p.z > flat.rect.minZ && p.z < flat.rect.maxZ && Math.abs(p.y - 0.7 - Y) < 1.5,
    placing: () => ghost && byId[ghost.id],
    // tag et møbel op for at flytte det
    nearest(p) { let best = null, bd = 2.2; for (const e of placed) { const d = Math.hypot(e.obj.position.x - p.x, e.obj.position.z - p.z); if (d < bd) { bd = d; best = e; } } return best && { e: best, name: byId[best.id].name }; },
    pickUp(e) { const { id, rot } = e; remove(e); ghost = { id, obj: buildMesh(id), rot }; scene.add(ghost.obj); pad.visible = true; },
    start(id) { if (ghost) this.cancel(); ghost = { id, obj: buildMesh(id), rot: 0 }; scene.add(ghost.obj); pad.visible = true; },
    rotate() { if (ghost) ghost.rot = (ghost.rot + Math.PI / 2) % (Math.PI * 2); },
    // møblet svæver foran dig, mens du vælger, hvor det skal stå
    update(player) {
      if (!ghost) return;
      const a = player.rotation.y, item = byId[ghost.id], reach = 1.2 + Math.max(item.w, item.d) / 2;
      let x = player.position.x + Math.sin(a) * reach, z = player.position.z + Math.cos(a) * reach;
      x = Math.round(x * 4) / 4; z = Math.round(z * 4) / 4;
      ghost.x = x; ghost.z = z; ghost.ok = valid(ghost.id, x, z, ghost.rot);
      ghost.obj.position.set(x, Y + 0.02, z); ghost.obj.rotation.y = ghost.rot;
      const [hx, hz] = half(item, ghost.rot);
      pad.scale.set(hx * 2 + 0.2, hz * 2 + 0.2, 1); pad.position.set(x, Y + 0.05, z); pad.material.color.set(ghost.ok ? 0x9be83a : 0xff4f6a);
    },
    confirm() {
      if (!ghost || !ghost.ok) return false;
      scene.remove(ghost.obj); spawn(ghost.id, ghost.x - flat.cx, ghost.z - flat.cz, ghost.rot); ghost = null; pad.visible = false; return true;
    },
    cancel() { if (!ghost) return null; const id = ghost.id; scene.remove(ghost.obj); ghost = null; pad.visible = false; return id; },
  };
}

// Alle dine lejligheder: møblerne styres i den lejlighed, du står i
export function createFurnishers(scene, owns) {
  const list = homeFlats.map((f) => createFurnisher(scene, f));
  const here = (p) => list.find((f) => owns(f.flat.id) && f.inFlat(p));
  let active = null;   // den der har et møbel i luften
  return {
    list,
    load(by) { list.forEach((f) => f.load(by?.[f.flat.id])); },
    serialize: () => Object.fromEntries(list.map((f) => [f.flat.id, f.serialize()])),
    inFlat: (p) => !!here(p),
    flatAt: (p) => here(p)?.flat || null,
    placing: () => active?.placing() || null,
    nearest: (p) => here(p)?.nearest(p) || null,
    pickUp(e, p) { const f = here(p); if (f) { f.pickUp(e); active = f; } },
    start(id, p) { const f = here(p); if (f) { f.start(id); active = f; } },
    rotate: () => active?.rotate(),
    update: (player) => active?.update(player),
    confirm() { const ok = active?.confirm(); if (ok) active = null; return ok; },
    cancel() { const id = active?.cancel(); active = null; return id; },
    tvs: () => list.flatMap((f) => f.placed.filter((e) => e.id === 'tv').map((e) => ({ x: e.obj.position.x, z: e.obj.position.z, y: f.flat.floorY, face: e.rot }))),
  };
}
export { SCREEN };
