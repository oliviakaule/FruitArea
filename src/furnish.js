// Indret din lejlighed: køb møbler i kataloget, stil dem hvor du vil, drej dem og flyt dem igen.
import * as THREE from 'three';
import { colliders, markCollidersDirty, playerHome, homeFlats } from './city.js';

// cat: stue, kok, sov, bad, leg, pynt · base: hvilken model · col: farven
const COL = { blå: 0x5fd3ff, lyserød: 0xff8ac8, lime: 0x9be83a, gul: 0xffd21e, lilla: 0xa45cff, orange: 0xff8a1e, hvid: 0xf7fbff, mint: 0x7ff0c8 };
export const CATS = [['alle', 'Alle'], ['stue', '🛋 Stue'], ['kok', '🍽 Køkken'], ['sov', '🛏 Sove'], ['bad', '🛁 Bad'], ['leg', '🎮 Leg'], ['y2k', '✨ Y2K'], ['pynt', '🌿 Pynt']];
export const CATALOG = [
  { id: 'sofa', base: 'sofa', col: COL.blå, cat: 'stue', icon: '🛋', name: 'Blå boblesofa', price: 120, w: 3.2, d: 1.2, seats: [[-0.7, 0.15, 0], [0.7, 0.15, 0]], sh: 0.72 },
  { id: 'sofa-pink', base: 'sofa', col: COL.lyserød, cat: 'stue', icon: '🛋', name: 'Lyserød boblesofa', price: 120, w: 3.2, d: 1.2, seats: [[-0.7, 0.15, 0], [0.7, 0.15, 0]], sh: 0.72 },
  { id: 'sofa-lime', base: 'sofa', col: COL.lime, cat: 'stue', icon: '🛋', name: 'Limegrøn sofa', price: 120, w: 3.2, d: 1.2, seats: [[-0.7, 0.15, 0], [0.7, 0.15, 0]], sh: 0.72 },
  { id: 'sofa-yellow', base: 'sofa', col: COL.gul, cat: 'stue', icon: '🛋', name: 'Solgul sofa', price: 120, w: 3.2, d: 1.2, seats: [[-0.7, 0.15, 0], [0.7, 0.15, 0]], sh: 0.72 },
  { id: 'sofa-purple', base: 'sofa', col: COL.lilla, cat: 'stue', icon: '🛋', name: 'Lilla sofa', price: 120, w: 3.2, d: 1.2, seats: [[-0.7, 0.15, 0], [0.7, 0.15, 0]], sh: 0.72 },
  { id: 'corner', base: 'corner', col: COL.blå, cat: 'stue', icon: '🛋', name: 'Stor hjørnesofa', price: 220, w: 3.4, d: 3.0, seats: [[-0.2, -0.85, 0], [1.0, -0.85, 0], [-1.15, 0.5, Math.PI / 2]], sh: 0.72 },
  { id: 'chair', base: 'chair', col: COL.lime, cat: 'stue', icon: '💺', name: 'Grøn lænestol', price: 55, w: 1.3, d: 1.2, seats: [[0, 0.1, 0]], sh: 0.68 },
  { id: 'chair-blue', base: 'chair', col: COL.blå, cat: 'stue', icon: '💺', name: 'Blå lænestol', price: 55, w: 1.3, d: 1.2, seats: [[0, 0.1, 0]], sh: 0.68 },
  { id: 'chair-pink', base: 'chair', col: COL.lyserød, cat: 'stue', icon: '💺', name: 'Lyserød lænestol', price: 55, w: 1.3, d: 1.2, seats: [[0, 0.1, 0]], sh: 0.68 },
  { id: 'egg', base: 'egg', cat: 'stue', icon: '🥚', name: 'Hængende boblestol', price: 85, w: 1.7, d: 1.7, seats: [[0, 0.1, 0]], sh: 0.75 },
  { id: 'bean', base: 'bean', col: COL.orange, cat: 'stue', icon: '🫘', name: 'Orange sækkestol', price: 30, w: 1.2, d: 1.2, seats: [[0, 0.05, 0]], sh: 0.42 },
  { id: 'bean-blue', base: 'bean', col: COL.blå, cat: 'stue', icon: '🫘', name: 'Blå sækkestol', price: 30, w: 1.2, d: 1.2, seats: [[0, 0.05, 0]], sh: 0.42 },
  { id: 'bean-pink', base: 'bean', col: COL.lyserød, cat: 'stue', icon: '🫘', name: 'Lyserød sækkestol', price: 30, w: 1.2, d: 1.2, seats: [[0, 0.05, 0]], sh: 0.42 },
  { id: 'table', base: 'table', cat: 'stue', icon: '🔵', name: 'Sofabord i glas', price: 40, w: 1.7, d: 1.7 },
  { id: 'tv', base: 'tv', cat: 'stue', icon: '📺', name: 'Stor fladskærm', price: 140, w: 3.4, d: 0.6 },
  { id: 'shelf', base: 'shelf', cat: 'stue', icon: '📚', name: 'Reol med bøger', price: 70, w: 3, d: 0.6 },
  { id: 'fire', base: 'fire', cat: 'stue', icon: '🔥', name: 'Pejs i glas', price: 180, w: 2, d: 0.8 },
  { id: 'piano', base: 'piano', cat: 'stue', icon: '🎹', name: 'Hvidt flygel', price: 300, w: 1.8, d: 2.6, seats: [[0, 1.0, Math.PI]], sh: 0.5 },
  { id: 'rug', base: 'rug', col: 0x9fe8ff, cat: 'stue', icon: '⭕', name: 'Rundt blåt tæppe', price: 35, w: 3.4, d: 3.4, flat: true },
  { id: 'rug-pink', base: 'rug', col: 0xffc2e2, cat: 'stue', icon: '⭕', name: 'Rundt lyserødt tæppe', price: 35, w: 3.4, d: 3.4, flat: true },
  { id: 'rug-lime', base: 'rug', col: 0xc8f59a, cat: 'stue', icon: '⭕', name: 'Rundt grønt tæppe', price: 35, w: 3.4, d: 3.4, flat: true },
  { id: 'rugsq', base: 'rugsq', col: 0xd8ecff, cat: 'stue', icon: '🟦', name: 'Stort firkantet tæppe', price: 50, w: 3.2, d: 4.2, flat: true },
  { id: 'dining', base: 'dining', cat: 'kok', icon: '🍽', name: 'Spisebord med stole', price: 90, w: 2.2, d: 3.0, seats: [[0, -1.15, 0], [0, 1.15, Math.PI]], sh: 0.5 },
  { id: 'dining6', base: 'dining6', cat: 'kok', icon: '🍽', name: 'Langt spisebord til 6', price: 160, w: 2.6, d: 4.0, seats: [[-0.95, -1.0, Math.PI / 2], [-0.95, 0, Math.PI / 2], [-0.95, 1.0, Math.PI / 2], [0.95, -1.0, -Math.PI / 2], [0.95, 0, -Math.PI / 2], [0.95, 1.0, -Math.PI / 2]], sh: 0.5 },
  { id: 'bar', base: 'bar', cat: 'kok', icon: '🍹', name: 'Bardisk med barstole', price: 130, w: 2.6, d: 1.6, seats: [[-0.7, 0.45, Math.PI], [0.7, 0.45, Math.PI]], sh: 0.85 },
  { id: 'coffee', base: 'coffee', cat: 'kok', icon: '☕', name: 'Skænk med kaffemaskine', price: 60, w: 1.6, d: 0.7 },
  { id: 'fruit', base: 'fruit', cat: 'kok', icon: '🍎', name: 'Frugtskål på søjle', price: 20, w: 0.8, d: 0.8 },
  { id: 'fridge2', base: 'fridge', cat: 'kok', icon: '🧊', name: 'Ekstra køleskab', price: 90, w: 1.0, d: 0.9 },
  { id: 'bed', base: 'bed', col: COL.lyserød, cat: 'sov', icon: '🛏', name: 'Lyserød dobbeltseng', price: 150, w: 2.4, d: 2.6, bed: true },
  { id: 'bed-blue', base: 'bed', col: COL.blå, cat: 'sov', icon: '🛏', name: 'Blå dobbeltseng', price: 150, w: 2.4, d: 2.6, bed: true },
  { id: 'bed-lime', base: 'bed', col: COL.lime, cat: 'sov', icon: '🛏', name: 'Grøn dobbeltseng', price: 150, w: 2.4, d: 2.6, bed: true },
  { id: 'single', base: 'single', col: COL.gul, cat: 'sov', icon: '🛏', name: 'Enkeltseng', price: 90, w: 1.4, d: 2.4, bed: true },
  { id: 'bunk', base: 'bunk', col: COL.lilla, cat: 'sov', icon: '🪜', name: 'Køjeseng', price: 140, w: 1.4, d: 2.4, bed: true },
  { id: 'wardrobe', base: 'wardrobe', cat: 'sov', icon: '🚪', name: 'Klædeskab med spejl', price: 110, w: 2.4, d: 0.7 },
  { id: 'dresser', base: 'dresser', cat: 'sov', icon: '🗄', name: 'Kommode', price: 60, w: 1.6, d: 0.6 },
  { id: 'night', base: 'night', cat: 'sov', icon: '🕯', name: 'Natbord med lampe', price: 35, w: 0.7, d: 0.6 },
  { id: 'tub', base: 'tub', cat: 'bad', icon: '🛁', name: 'Fritstående badekar', price: 200, w: 1.1, d: 2.0, seats: [[0, 0, 0]], lie: true, lieH: 0.3 },
  { id: 'vanity', base: 'vanity', cat: 'bad', icon: '🪞', name: 'Håndvask med spejl', price: 80, w: 1.3, d: 0.6 },
  { id: 'towel', base: 'towel', cat: 'bad', icon: '🧺', name: 'Håndklædestativ', price: 25, w: 0.9, d: 0.5 },
  { id: 'arcade', base: 'arcade', cat: 'leg', icon: '🕹', name: 'Spillemaskine', price: 160, w: 1.2, d: 1 },
  { id: 'billiard', base: 'billiard', cat: 'leg', icon: '🎱', name: 'Billardbord', price: 260, w: 1.8, d: 3.0 },
  { id: 'jukebox', base: 'jukebox', cat: 'leg', icon: '🎵', name: 'Jukeboks', price: 150, w: 1.0, d: 0.8 },
  { id: 'desk', base: 'desk', cat: 'leg', icon: '💻', name: 'Gamerbord med computer', price: 150, w: 2.0, d: 1.5, seats: [[0, 0.35, Math.PI]], sh: 0.55 },
  { id: 'scope', base: 'scope', cat: 'leg', icon: '🔭', name: 'Stjernekikkert', price: 120, w: 1.0, d: 1.0 },
  { id: 'bpc', base: 'bpc', col: 0x3fc8ff, cat: 'y2k', icon: '🖥', name: 'Gennemsigtig boble-computer', price: 180, w: 1.4, d: 1.0, seats: [[0, 0.75, Math.PI]], sh: 0.55 },
  { id: 'bpc-pink', base: 'bpc', col: 0xff6fb5, cat: 'y2k', icon: '🖥', name: 'Lyserød boble-computer', price: 180, w: 1.4, d: 1.0, seats: [[0, 0.75, Math.PI]], sh: 0.55 },
  { id: 'inflate', base: 'inflate', col: 0xff8ac8, cat: 'y2k', icon: '🎈', name: 'Oppustelig glassofa', price: 95, w: 2.6, d: 1.3, seats: [[-0.55, 0.1, 0], [0.55, 0.1, 0]], sh: 0.55 },
  { id: 'inflate-blue', base: 'inflate', col: 0x5fd3ff, cat: 'y2k', icon: '🎈', name: 'Oppustelig lænestol', price: 60, w: 1.4, d: 1.3, seats: [[0, 0.1, 0]], sh: 0.55, small: true },
  { id: 'btube', base: 'btube', col: 0x3fc8ff, cat: 'y2k', icon: '🫧', name: 'Boblesøjle med lys', price: 120, w: 0.9, d: 0.9 },
  { id: 'chrome', base: 'chrome', cat: 'y2k', icon: '🔮', name: 'Kromkugle på søjle', price: 70, w: 0.9, d: 0.9 },
  { id: 'cd', base: 'cd', cat: 'y2k', icon: '💿', name: 'CD-tårn i glas', price: 45, w: 0.7, d: 0.7 },
  { id: 'phone', base: 'phone', col: 0x9be83a, cat: 'y2k', icon: '☎️', name: 'Gennemsigtig telefon på bord', price: 40, w: 0.8, d: 0.8 },
  { id: 'plant', base: 'plant', cat: 'pynt', icon: '🪴', name: 'Stor plante', price: 25, w: 1, d: 1 },
  { id: 'palm', base: 'palm', cat: 'pynt', icon: '🌴', name: 'Palme i krukke', price: 45, w: 1.2, d: 1.2 },
  { id: 'flowers', base: 'flowers', cat: 'pynt', icon: '🌼', name: 'Margueritter i vase', price: 20, w: 0.7, d: 0.7 },
  { id: 'cactus', base: 'cactus', cat: 'pynt', icon: '🌵', name: 'Kaktus', price: 15, w: 0.7, d: 0.7 },
  { id: 'lamp', base: 'lamp', col: 0xfff2c8, cat: 'pynt', icon: '💡', name: 'Boblelampe', price: 30, w: 0.8, d: 0.8 },
  { id: 'lamp-blue', base: 'lamp', col: 0x9fdcff, cat: 'pynt', icon: '💡', name: 'Blå boblelampe', price: 30, w: 0.8, d: 0.8 },
  { id: 'lamp-pink', base: 'lamp', col: 0xffb8e0, cat: 'pynt', icon: '💡', name: 'Lyserød boblelampe', price: 30, w: 0.8, d: 0.8 },
  { id: 'lava', base: 'lava', cat: 'pynt', icon: '🫧', name: 'Lavalampe', price: 25, w: 0.6, d: 0.6 },
  { id: 'globe', base: 'globe', cat: 'pynt', icon: '🌍', name: 'Glasglobus', price: 45, w: 1, d: 1 },
  { id: 'aquarium', base: 'aquarium', cat: 'pynt', icon: '🐠', name: 'Akvarium med fisk', price: 110, w: 2, d: 0.9 },
  { id: 'fountain', base: 'fountain', cat: 'pynt', icon: '⛲', name: 'Indendørs springvand', price: 150, w: 1.6, d: 1.6 },
  { id: 'bubbles', base: 'bubbles', cat: 'pynt', icon: '🫧', name: 'Boblemaskine', price: 70, w: 0.7, d: 0.7 },
  { id: 'painting', base: 'painting', cat: 'pynt', icon: '🖼', name: 'Maleri på staffeli', price: 55, w: 1.0, d: 0.9 },
  { id: 'clock', base: 'clock', cat: 'pynt', icon: '🕰', name: 'Standur', price: 75, w: 0.7, d: 0.5 },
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
  const item = byId[id] || { base: id }, c = item.col, cyl = (r1, r2, h, mat, x, y, z, seg = 20) => add(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z);
  const ball = (r, mat, x, y, z) => add(new THREE.SphereGeometry(r, 18, 12), mat, x, y, z), chrome = P(0xdde8f2, { metalness: 0.9, roughness: 0.1 });
  switch (item.base) {
    case 'sofa': box(3.2, 0.45, 1.1, W, 0, 0.25, 0); box(2.9, 0.18, 1.0, P(c), 0, 0.56, 0.05); box(3.2, 0.75, 0.25, P(c), 0, 0.85, -0.45);
      box(0.25, 0.65, 1.1, W, -1.5, 0.55, 0); box(0.25, 0.65, 1.1, W, 1.5, 0.55, 0); add(new THREE.SphereGeometry(0.22, 14, 10), P(0xffd21e), -1.1, 0.85, -0.25); break;
    case 'chair': box(1.2, 0.4, 1.1, W, 0, 0.22, 0); box(1.1, 0.16, 1.0, P(c), 0, 0.5, 0.05); box(1.2, 0.75, 0.22, P(c), 0, 0.8, -0.45); break;
    case 'egg': add(new THREE.CylinderGeometry(0.7, 0.75, 0.08, 28), W, 0, 0.04, -0.3);
      add(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), W, 0, 1.25, -0.75); box(0.08, 0.08, 0.8, W, 0, 2.48, -0.38);
      add(new THREE.SphereGeometry(0.75, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.75), glass, 0, 1.0, 0).rotation.x = -0.9;
      add(new THREE.SphereGeometry(0.45, 18, 12), P(0xff8ac8), 0, 0.72, 0.05).scale.set(1, 0.45, 1); break;
    case 'table': add(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 32), glass, 0, 0.45, 0); add(new THREE.CylinderGeometry(0.1, 0.35, 0.45, 16), W, 0, 0.22, 0);
      add(new THREE.SphereGeometry(0.13, 12, 8), P(0xff3b3b), 0.2, 0.55, 0.1); add(new THREE.SphereGeometry(0.13, 12, 8), P(0x9bd23c), -0.15, 0.55, -0.1); break;
    case 'dining': box(1.9, 0.08, 1.2, W, 0, 0.78, 0); [[-0.8, -0.45], [0.8, -0.45], [-0.8, 0.45], [0.8, 0.45]].forEach(([x, z]) => box(0.08, 0.76, 0.08, W, x, 0.38, z));
      [-1.15, 1.15].forEach((z) => { add(new THREE.CylinderGeometry(0.33, 0.3, 0.48, 16), lime, 0, 0.24, z); });
      add(new THREE.CylinderGeometry(0.12, 0.1, 0.25, 14), glass, 0, 0.95, 0); add(new THREE.SphereGeometry(0.12, 12, 8), P(0xffd21e), 0, 1.15, 0); break;
    case 'bed': box(2.3, 0.45, 2.5, W, 0, 0.23, 0); box(2.2, 0.22, 2.4, P(0xffffff), 0, 0.56, 0); box(2.24, 0.08, 1.7, P(c), 0, 0.7, 0.35);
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
      add(new THREE.SphereGeometry(0.36, 20, 14), glow(c), 0, 1.8, 0); break;
    case 'globe': add(new THREE.CylinderGeometry(0.3, 0.4, 0.8, 20), W, 0, 0.4, 0); add(new THREE.SphereGeometry(0.42, 24, 16), P(0xffffff, { iridescence: 1, transparent: true, opacity: 0.55, roughness: 0 }), 0, 1.25, 0);
      add(new THREE.SphereGeometry(0.2, 16, 12), P(0x37d43a), 0, 1.25, 0); break;
    case 'rug': add(new THREE.CircleGeometry(1.7, 40), P(c), 0, 0.03, 0).rotation.x = -Math.PI / 2;
      add(new THREE.RingGeometry(1.2, 1.35, 40), P(0xffffff), 0, 0.04, 0).rotation.x = -Math.PI / 2; break;
    case 'bpc': box(1.4, 0.06, 0.8, W, 0, 0.76, -0.1); [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.25], [0.6, 0.25]].forEach(([x, z]) => cyl(0.03, 0.03, 0.76, chrome, x, 0.38, z, 8));
      add(new THREE.SphereGeometry(0.42, 22, 16), P(c, { transparent: true, opacity: 0.55, roughness: 0 }), 0, 1.25, -0.25).scale.set(1.1, 1, 0.95);
      add(new THREE.PlaneGeometry(0.5, 0.38), SCREEN, 0, 1.28, 0.15); box(0.6, 0.03, 0.2, P(c, { transparent: true, opacity: 0.7 }), 0, 0.81, 0.15); ball(0.07, P(c), 0.45, 0.83, 0.15);
      cyl(0.28, 0.26, 0.1, P(c, { transparent: true, opacity: 0.7 }), 0, 0.45, 0.75); cyl(0.04, 0.04, 0.4, chrome, 0, 0.22, 0.75, 8); break;
    case 'inflate': { const k = item.small ? 1 : 2, wd = k * 1.2; [-0.45, 0.45].forEach((z, i) => { const t = add(new THREE.CapsuleGeometry(0.28, wd - 0.3, 8, 16), P(c, { transparent: true, opacity: 0.6, roughness: 0 }), 0, 0.3 + i * 0.5, z - 0.1 + i * -0.0); t.rotation.z = Math.PI / 2; });
      [-wd / 2, wd / 2].forEach((x) => add(new THREE.CapsuleGeometry(0.22, 0.5, 8, 12), P(c, { transparent: true, opacity: 0.6, roughness: 0 }), x, 0.5, 0).rotation.x = Math.PI / 2);
      add(new THREE.CapsuleGeometry(0.28, wd - 0.3, 8, 16), P(c, { transparent: true, opacity: 0.6, roughness: 0 }), 0, 0.3, 0.4).rotation.z = Math.PI / 2; break; }
    case 'btube': cyl(0.4, 0.45, 0.3, W, 0, 0.15, 0); cyl(0.32, 0.32, 2.2, P(c, { transparent: true, opacity: 0.4, emissive: c, emissiveIntensity: 0.5, roughness: 0 }), 0, 1.4, 0, 24); cyl(0.38, 0.34, 0.2, W, 0, 2.6, 0);
      for (let k = 0; k < 10; k++) ball(0.04 + (k % 3) * 0.03, P(0xffffff, { transparent: true, opacity: 0.85 }), Math.sin(k * 2.3) * 0.15, 0.4 + k * 0.2, Math.cos(k * 1.7) * 0.15); break;
    case 'chrome': cyl(0.25, 0.35, 0.9, W, 0, 0.45, 0); ball(0.38, P(0xe8f2ff, { metalness: 1, roughness: 0.02 }), 0, 1.3, 0); break;
    case 'cd': cyl(0.05, 0.05, 1.5, chrome, 0, 0.75, 0, 8); cyl(0.3, 0.3, 0.04, W, 0, 0.02, 0);
      for (let k = 0; k < 12; k++) add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), P(0xe8f2ff, { metalness: 1, roughness: 0.05, iridescence: 1 }), 0, 0.15 + k * 0.11, 0).rotation.z = 0.15 * Math.sin(k); break;
    case 'phone': cyl(0.3, 0.3, 0.05, P(0xffffff, { transparent: true, opacity: 0.6 }), 0, 0.75, 0); cyl(0.04, 0.04, 0.73, chrome, 0, 0.37, 0, 8);
      box(0.35, 0.1, 0.3, P(c, { transparent: true, opacity: 0.6, roughness: 0 }), 0, 0.83, 0); add(new THREE.CapsuleGeometry(0.04, 0.3, 6, 10), P(c, { transparent: true, opacity: 0.7 }), 0, 0.92, 0).rotation.z = Math.PI / 2; break;
    case 'rugsq': add(new THREE.PlaneGeometry(3.2, 4.2), P(c), 0, 0.03, 0).rotation.x = -Math.PI / 2;
      add(new THREE.PlaneGeometry(2.6, 3.6), P(0xffffff), 0, 0.035, 0).rotation.x = -Math.PI / 2; add(new THREE.PlaneGeometry(2.4, 3.4), P(c), 0, 0.04, 0).rotation.x = -Math.PI / 2; break;
    case 'corner': box(3.4, 0.45, 1.1, W, 0, 0.25, -0.95); box(3.2, 0.18, 1.0, P(c), 0.1, 0.56, -0.9); box(3.4, 0.75, 0.25, P(c), 0, 0.85, -1.4);
      box(1.1, 0.45, 1.9, W, -1.15, 0.25, 0.55); box(1.0, 0.18, 1.9, P(c), -1.1, 0.56, 0.55); box(0.25, 0.75, 3.0, P(c), -1.6, 0.85, 0);
      [[0.6, -1.1], [-1.3, 0.9]].forEach(([x, z]) => add(new THREE.SphereGeometry(0.22, 14, 10), P(0xffd21e), x, 0.85, z)); break;
    case 'bean': add(new THREE.SphereGeometry(0.6, 22, 14), P(c), 0, 0.38, 0).scale.set(1, 0.62, 1); add(new THREE.SphereGeometry(0.45, 18, 12), P(c), 0, 0.6, -0.32).scale.set(1.1, 0.9, 0.6); break;
    case 'fire': box(2, 0.3, 0.8, W, 0, 0.15, 0); box(1.9, 0.9, 0.7, glass, 0, 0.75, 0); box(2, 0.1, 0.8, W, 0, 1.25, 0);
      [[-0.4, 0xff8a1e], [0, 0xffd21e], [0.4, 0xff8a1e]].forEach(([x, col]) => add(new THREE.ConeGeometry(0.16, 0.6, 12), glow(col), x, 0.62, 0)); add(new THREE.ConeGeometry(0.1, 0.45, 10), glow(0xfff2c8), -0.15, 0.55, 0.1); break;
    case 'piano': { const lid = add(new THREE.CylinderGeometry(0.9, 0.9, 0.35, 28, 1, false, 0, Math.PI), W, 0, 0.95, -0.3); lid.scale.set(1, 1, 1.5);
      box(1.8, 0.35, 0.7, W, 0, 0.95, 0.45); box(1.6, 0.05, 0.25, P(0xffffff), 0, 1.15, 0.7); for (let k = 0; k < 7; k++) box(0.08, 0.04, 0.15, P(0x223040), -0.6 + k * 0.2, 1.18, 0.66);
      [[-0.7, 0.5], [0.7, 0.5], [0, -1.2]].forEach(([x, z]) => cyl(0.06, 0.05, 0.8, W, x, 0.4, z, 10)); box(0.9, 0.08, 0.4, P(0x223040), -0.3, 1.5, -0.6).rotation.x = -0.6;
      box(1.0, 0.45, 0.4, P(0xff8ac8), 0, 0.25, 1.0); break; }
    case 'dining6': box(1.5, 0.08, 3.4, W, 0, 0.78, 0); [[-0.6, -1.5], [0.6, -1.5], [-0.6, 1.5], [0.6, 1.5]].forEach(([x, z]) => box(0.08, 0.76, 0.08, W, x, 0.38, z));
      [-1, 0, 1].forEach((z) => { cyl(0.3, 0.28, 0.48, lime, -0.95, 0.24, z, 16); cyl(0.3, 0.28, 0.48, P(0x5fd3ff), 0.95, 0.24, z, 16); });
      cyl(0.1, 0.08, 0.3, glass, 0, 0.97, -0.6, 14); ball(0.1, P(0xff4fa3), 0, 1.15, -0.6); cyl(0.3, 0.2, 0.1, W, 0, 0.87, 0.5); ball(0.1, P(0xff3b3b), 0.08, 0.95, 0.5); ball(0.1, P(0x9bd23c), -0.08, 0.95, 0.45); break;
    case 'bar': box(2.6, 1.05, 0.6, W, 0, 0.53, -0.4); box(2.7, 0.08, 0.75, P(0x5fd3ff), 0, 1.09, -0.35); box(2.62, 0.08, 0.62, lime, 0, 0.6, -0.08);
      [-0.7, 0.7].forEach((x) => { cyl(0.04, 0.04, 0.8, chrome, x, 0.4, 0.45, 8); cyl(0.25, 0.25, 0.08, P(0xff8ac8), x, 0.82, 0.45); cyl(0.22, 0.22, 0.03, chrome, x, 0.02, 0.45); });
      cyl(0.05, 0.04, 0.2, glass, -0.5, 1.23, -0.4, 10); cyl(0.05, 0.04, 0.2, glass, 0.3, 1.23, -0.3, 10); ball(0.05, P(0xffd21e), 0.3, 1.36, -0.3); break;
    case 'coffee': box(1.6, 0.9, 0.6, W, 0, 0.45, 0); box(1.62, 0.05, 0.62, lime, 0, 0.92, 0); box(0.4, 0.45, 0.35, chrome, -0.4, 1.17, -0.05);
      cyl(0.06, 0.05, 0.1, P(0xffffff), -0.4, 1.0, 0.1, 10); [0.2, 0.4, 0.6].forEach((x, k) => cyl(0.06, 0.05, 0.1, P([0xff8ac8, 0x5fd3ff, 0xffd21e][k]), x, 1.0, 0, 10)); break;
    case 'fruit': cyl(0.15, 0.2, 0.9, W, 0, 0.45, 0); add(new THREE.SphereGeometry(0.32, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glass, 0, 1.15, 0);
      [[0.1, 0, 0xff3b3b], [-0.1, 0.05, 0x9bd23c], [0, -0.1, 0xffa21f], [0.02, 0.1, 0xffd21e]].forEach(([x, z, col]) => ball(0.1, P(col), x, 1.0, z)); break;
    case 'fridge': box(0.95, 2.0, 0.85, chrome, 0, 1.0, 0); box(0.02, 1.2, 0.04, W, 0.35, 1.2, 0.44); box(0.9, 0.02, 0.02, P(0x9fdcff), 0, 0.75, 0.43); break;
    case 'single': box(1.3, 0.45, 2.3, W, 0, 0.23, 0); box(1.2, 0.2, 2.2, P(0xffffff), 0, 0.55, 0); box(1.24, 0.08, 1.5, P(c), 0, 0.68, 0.35);
      box(1.4, 1.1, 0.15, W, 0, 0.55, -1.15); add(new THREE.SphereGeometry(0.3, 14, 10), P(0xffffff), 0, 0.75, -0.8).scale.set(1.4, 0.45, 0.8); break;
    case 'bunk': [0.25, 1.55].forEach((y, k) => { box(1.3, 0.2, 2.3, W, 0, y, 0); box(1.24, 0.08, 1.5, P(k ? c : 0x5fd3ff), 0, y + 0.15, 0.35); add(new THREE.SphereGeometry(0.28, 14, 10), P(0xffffff), 0, y + 0.18, -0.8).scale.set(1.4, 0.45, 0.8); });
      [[-0.65, -1.15], [0.65, -1.15], [-0.65, 1.15], [0.65, 1.15]].forEach(([x, z]) => box(0.1, 2.3, 0.1, W, x, 1.15, z));
      box(0.06, 1.6, 0.06, lime, 0.68, 1.0, 0.7); box(0.06, 1.6, 0.06, lime, 0.68, 1.0, 1.1); for (let k = 0; k < 4; k++) box(0.06, 0.05, 0.46, lime, 0.68, 0.45 + k * 0.38, 0.9); box(1.3, 0.3, 0.06, glass, 0, 1.85, 1.12); break;
    case 'wardrobe': box(2.4, 2.4, 0.65, W, 0, 1.2, 0); box(1.0, 2.1, 0.02, P(0xe8f6ff, { metalness: 1, roughness: 0.05 }), -0.6, 1.2, 0.33); box(1.0, 2.1, 0.02, P(0x9fdcff), 0.6, 1.2, 0.33);
      box(0.04, 0.5, 0.04, chrome, 0, 1.2, 0.36); break;
    case 'dresser': box(1.6, 0.95, 0.55, W, 0, 0.48, 0); [0.2, 0.5, 0.8].forEach((y, k) => box(1.5, 0.26, 0.02, P([0xff8ac8, 0x5fd3ff, 0x9be83a][k]), 0, y, 0.28));
      ball(0.12, P(0xffd21e), -0.5, 1.07, 0); cyl(0.1, 0.12, 0.3, glass, 0.5, 1.1, 0, 12); break;
    case 'night': box(0.6, 0.55, 0.5, W, 0, 0.28, 0); box(0.62, 0.04, 0.52, lime, 0, 0.57, 0); cyl(0.03, 0.03, 0.3, W, 0, 0.75, 0, 8); ball(0.16, glow(0xfff2c8), 0, 0.95, 0); break;
    case 'tub': add(new THREE.CapsuleGeometry(0.48, 1.0, 8, 20), W, 0, 0.45, 0).rotation.x = Math.PI / 2;
      add(new THREE.PlaneGeometry(0.8, 1.6), P(0x6fdcff, { emissive: 0x1a90c0, emissiveIntensity: 0.3 }), 0, 0.72, 0).rotation.x = -Math.PI / 2;
      for (let k = 0; k < 6; k++) ball(0.08 + (k % 3) * 0.03, P(0xffffff, { transparent: true, opacity: 0.8 }), Math.sin(k * 2) * 0.25, 0.76, -0.6 + k * 0.24); cyl(0.03, 0.03, 0.5, chrome, 0, 1.0, -0.95, 8); break;
    case 'vanity': box(1.3, 0.8, 0.55, P(0x9be83a), 0, 0.4, 0); box(1.3, 0.08, 0.6, W, 0, 0.84, 0); cyl(0.25, 0.2, 0.08, P(0xeafaff), 0, 0.9, 0.02);
      cyl(0.025, 0.025, 0.25, chrome, 0, 1.0, -0.2, 8); add(new THREE.CircleGeometry(0.45, 28), P(0xe8f6ff, { metalness: 1, roughness: 0.05 }), 0, 1.6, -0.26); add(new THREE.TorusGeometry(0.46, 0.03, 8, 28), lime, 0, 1.6, -0.27); break;
    case 'towel': [-0.4, 0.4].forEach((x) => cyl(0.025, 0.025, 1.4, chrome, x, 0.7, 0, 8)); cyl(0.025, 0.025, 0.85, chrome, 0, 1.35, 0, 8).rotation.z = Math.PI / 2;
      box(0.7, 0.8, 0.05, P(0xff8ac8), 0, 1.0, 0.03); box(0.5, 0.5, 0.05, P(0xffd21e), 0, 1.15, -0.03); break;
    case 'billiard': box(1.8, 0.2, 3.0, W, 0, 0.75, 0); box(1.5, 0.04, 2.7, P(0x2fb04a, { clearcoat: 0.2, roughness: 0.6 }), 0, 0.86, 0); [[-0.75, -1.35], [0.75, -1.35], [-0.75, 1.35], [0.75, 1.35]].forEach(([x, z]) => box(0.2, 0.65, 0.2, W, x, 0.33, z));
      [[0, 0.6, 0xffffff], [0, -0.6, 0xffd21e], [0.1, -0.78, 0xff3b3b], [-0.1, -0.78, 0x1e8fff], [0, -0.96, 0xa45cff]].forEach(([x, z, col]) => ball(0.05, P(col), x, 0.93, z)); box(0.04, 0.04, 1.4, P(0xd9b07a), 0.3, 0.92, 1.0).rotation.y = 0.2; break;
    case 'jukebox': box(1.0, 1.2, 0.7, P(0xff4fa3), 0, 0.6, 0); add(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 24, 1, false, -Math.PI / 2, Math.PI), P(0xff4fa3), 0, 1.2, 0).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 24, 1, false, -Math.PI / 2, Math.PI), glow(0xffd21e), 0, 1.2, 0).rotation.x = Math.PI / 2; box(0.7, 0.5, 0.02, glass, 0, 0.75, 0.36);
      for (let k = 0; k < 4; k++) box(0.08, 0.9, 0.02, glow([0x5fd3ff, 0x9be83a, 0xff8ac8, 0xffa21f][k]), -0.35 + k * 0.23, 0.55, 0.37); break;
    case 'desk': box(2.0, 0.08, 0.8, W, 0, 0.76, -0.35); box(0.08, 0.76, 0.7, lime, -0.9, 0.38, -0.35); box(0.08, 0.76, 0.7, lime, 0.9, 0.38, -0.35);
      box(1.2, 0.65, 0.05, P(0x223040), 0, 1.25, -0.6); add(new THREE.PlaneGeometry(1.1, 0.56), SCREEN, 0, 1.25, -0.57); box(0.7, 0.03, 0.22, P(0x223040), 0, 0.82, -0.2);
      cyl(0.3, 0.3, 0.1, P(0x0a74ff), 0, 0.5, 0.4); box(0.6, 0.7, 0.1, P(0x0a74ff), 0, 0.9, 0.7); cyl(0.04, 0.04, 0.45, chrome, 0, 0.25, 0.4, 8); break;
    case 'scope': [0, 2.1, 4.2].forEach((a) => box(0.04, 1.1, 0.04, W, Math.sin(a) * 0.25, 0.5, Math.cos(a) * 0.25).rotation.set(Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25));
      add(new THREE.CylinderGeometry(0.1, 0.14, 1.1, 16), P(0x0a5fe8), 0, 1.25, 0.1).rotation.x = -0.9; ball(0.06, chrome, 0, 1.05, 0); break;
    case 'palm': cyl(0.45, 0.35, 0.7, W, 0, 0.35, 0); for (let k = 0; k < 5; k++) cyl(0.09 - k * 0.01, 0.1 - k * 0.01, 0.4, P(0xb88a4a), Math.sin(k) * 0.05, 0.9 + k * 0.38, 0, 8);
      for (let k = 0; k < 7; k++) { const a = k * 0.9, l = add(new THREE.SphereGeometry(0.6, 12, 6), P(0x37d43a), Math.cos(a) * 0.5, 2.55, Math.sin(a) * 0.5); l.scale.set(1, 0.12, 0.35); l.rotation.y = -a; l.rotation.z = -0.35; } break;
    case 'flowers': cyl(0.16, 0.12, 0.45, glass, 0, 0.23, 0, 14); for (let k = 0; k < 6; k++) { const a = k * 1.05, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15; cyl(0.015, 0.015, 0.4, P(0x37d43a), x * 0.6, 0.6, z * 0.6, 6);
      ball(0.09, P(0xffffff), x, 0.82 + (k % 2) * 0.08, z).scale.set(1, 0.35, 1); ball(0.04, P(0xffd21e), x, 0.84 + (k % 2) * 0.08, z); } break;
    case 'cactus': cyl(0.25, 0.2, 0.35, P(0xff8a1e), 0, 0.18, 0); add(new THREE.CapsuleGeometry(0.15, 0.5, 6, 12), P(0x4cc93a), 0, 0.75, 0); add(new THREE.CapsuleGeometry(0.08, 0.2, 6, 10), P(0x4cc93a), 0.18, 0.8, 0).rotation.z = -0.6; ball(0.06, P(0xff4fa3), 0, 1.15, 0); break;
    case 'lava': cyl(0.15, 0.2, 0.2, chrome, 0, 0.1, 0, 14); cyl(0.12, 0.16, 0.55, P(0xa45cff, { transparent: true, opacity: 0.6, emissive: 0x6a2aff, emissiveIntensity: 0.6 }), 0, 0.48, 0, 14);
      ball(0.06, glow(0xff8a1e), 0.02, 0.4, 0); ball(0.05, glow(0xff8a1e), -0.03, 0.62, 0); cyl(0.07, 0.12, 0.12, chrome, 0, 0.8, 0, 14); break;
    case 'fountain': cyl(0.8, 0.85, 0.4, W, 0, 0.2, 0, 28); cyl(0.7, 0.7, 0.05, P(0x5fd3ff, { emissive: 0x1a90c0, emissiveIntensity: 0.3 }), 0, 0.38, 0, 28); cyl(0.08, 0.12, 0.9, W, 0, 0.8, 0, 12);
      cyl(0.4, 0.15, 0.12, W, 0, 1.25, 0, 20); add(new THREE.SphereGeometry(0.22, 20, 14), P(0xffffff, { iridescence: 1, transparent: true, opacity: 0.6, roughness: 0 }), 0, 1.55, 0); break;
    case 'bubbles': cyl(0.2, 0.25, 0.5, P(0x5fd3ff), 0, 0.25, 0, 16); cyl(0.12, 0.08, 0.15, W, 0, 0.55, 0, 12);
      for (let k = 0; k < 9; k++) add(new THREE.SphereGeometry(0.07 + (k % 3) * 0.05, 14, 10), P(0xffffff, { iridescence: 1, transparent: true, opacity: 0.45, roughness: 0 }), Math.sin(k * 1.7) * 0.35, 0.8 + k * 0.17, Math.cos(k * 2.3) * 0.3); break;
    case 'painting': [[-0.3, 0.15], [0.3, 0.15], [0, -0.3]].forEach(([x, z]) => box(0.04, 1.6, 0.04, P(0xd9b07a), x, 0.8, z)); box(0.9, 0.7, 0.04, W, 0, 1.25, 0.15);
      add(new THREE.PlaneGeometry(0.8, 0.6), P(0x9fdcff), 0, 1.25, 0.18); ball(0.12, P(0xffd21e), 0.2, 1.4, 0.19).scale.set(1, 1, 0.1); add(new THREE.PlaneGeometry(0.8, 0.2), P(0x6fd14f), 0, 1.05, 0.185); break;
    case 'clock': box(0.6, 2.0, 0.4, W, 0, 1.0, 0); cyl(0.22, 0.22, 0.04, P(0xffffff), 0, 1.6, 0.21, 24).rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(0.23, 0.025, 8, 24), lime, 0, 1.6, 0.22);
      box(0.02, 0.16, 0.02, P(0x223040), 0, 1.66, 0.24); box(0.12, 0.02, 0.02, P(0x223040), 0.05, 1.6, 0.24); box(0.3, 0.7, 0.02, glass, 0, 0.8, 0.21); ball(0.08, P(0xffd21e), 0, 0.6, 0.15); break;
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
      const seat = { x: x + sx * c + sz * s, z: z - sx * s + sz * c, y: Y, face: rot + fo, seat: true, sh: item.sh, lie: item.lie, lieH: item.lieH, place: item.name.toLowerCase() };
      e.seats.push(seat); playerHome.seats.push(seat);
    }
    if (item.bed) { e.bed = [x, z, Y]; playerHome.beds.push(e.bed); }
    if (item.base === 'fridge') { e.fridge = [x, z, Y]; playerHome.fridges.push(e.fridge); }
    placed.push(e);
    return e;
  }
  function remove(e) {
    scene.remove(e.obj);
    if (e.col) { colliders.splice(colliders.indexOf(e.col), 1); markCollidersDirty(); }
    e.seats.forEach((s) => playerHome.seats.splice(playerHome.seats.indexOf(s), 1));
    if (e.bed) playerHome.beds.splice(playerHome.beds.indexOf(e.bed), 1);
    if (e.fridge) playerHome.fridges.splice(playerHome.fridges.indexOf(e.fridge), 1);
    placed.splice(placed.indexOf(e), 1);
  }
  // startmøbler i lejligheden, hvis du ikke har gemt nogen endnu
  function defaults() {
    const { back, side, hd, hw } = flat, L = (f, s2) => [back[0] * f + side[0] * s2, back[1] * f + side[1] * s2];
    const toBack = Math.atan2(back[0], back[1]), toFront = Math.atan2(-back[0], -back[1]);
    const sc = Math.min(-1.9, -hw * 0.45), big = hw > 6;
    return [['rug', -hd + 3.1, sc, 0], ['tv', -hd + 0.5, sc, toBack], ['sofa', -hd + 5.5, sc, toFront], ['table', -hd + 3.1, sc, 0],
      ['bed', hd - (big ? 1.6 : 2.6), -hw + (big ? 2 : 1.36), toFront], ['plant', -hd + 0.8, -hw + 0.8, 0], ['lamp', -hd + 0.7, 0.8, 0], ['night', hd - 0.5, -hw + (big ? 3.9 : 3.0), toFront], ['wardrobe', hd - 1.7, Math.min(-1.45, -hw + 5.5) - 0.45, Math.atan2(-side[0], -side[1])], ...(big ? [['plant', 2, -hw + 0.8, 0], ['bpc', -0.2, -hw + 0.9, Math.atan2(side[0], side[1])], ['inflate-blue', -hd + 3.1, -hw + 1.0, Math.atan2(side[0], side[1])]] : []), ['btube', -hd + 0.7, 1.9, 0], ['chrome', -hd + 0.7, -0.4, 0],
      ...(flat.pent ? [['dining', 1.2, 0.6, Math.atan2(side[0], side[1])], ['aquarium', -hd + 0.6, 3, toBack], ['arcade', -0.6, -hw + 0.8, Math.atan2(-side[0], -side[1])], ['chair', -hd + 3.1, -hw + 1, Math.atan2(-side[0], -side[1])], ['egg', -hd + 1.4, 1.6, toBack], ['palm', -hd + 0.9, -hw + 0.9, 0], ['piano', -hd + 2.2, hw * 0.25, toBack], ['globe', -3, 0.5, 0]] : [])]
      .map(([id, f, s2, rot]) => { const [dx, dz] = L(f, s2); return { id, dx, dz, rot }; });
  }
  return {
    flat, placed,
    load(list) {
      if (list) { list.forEach((p) => byId[p.id] && spawn(p.id, p.dx, p.dz, p.rot || 0)); return; }
      // startmøblerne skubbes lidt, hvis de står i vejen for en væg eller dør
      const { back } = flat;
      for (const p of defaults()) {
        let ok = null;
        for (let i = 0; i <= 60; i++) { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.1;
          const dx = p.dx + back[0] * k, dz = p.dz + back[1] * k;
          if (valid(p.id, flat.cx + dx, flat.cz + dz, p.rot)) { ok = [dx, dz]; break; }
        }
        if (ok) spawn(p.id, ok[0], ok[1], p.rot);
      }
    },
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
