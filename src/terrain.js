// Den åbne verden: bakket landskab med flod, stier, bro og en flad bydel.
import * as THREE from 'three';

export const WORLD = 250;            // man kan gå inden for denne radius ...
// ... og ud til stranden og ud i havet mod øst
export function clampWorld(p) {
  if (p.x > 100) { p.x = Math.min(p.x, 245); p.z = Math.min(60, Math.max(-245, p.z)); return; }
  const r = Math.hypot(p.x, p.z);
  if (r > WORLD) { p.x *= WORLD / r; p.z *= WORLD / r; }
}
export const WATER_Y = -0.6;
export const CITY = { x: 0, z: -125, half: 100, y: 0.8 };
export const cityRectDist = (x, z) => Math.max(Math.abs(x - CITY.x), Math.abs(z - CITY.z)) - CITY.half;
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export const riverZ = (x) => 70 + 30 * Math.sin(x / 55) + 10 * Math.sin(x / 23);
// Stien: fra start (0,60) mod nord til byen, plus en ring-sti rundt
const pathPts = [[0, -26], [3, 30], [0, 80], [-6, 130], [0, 190]];
function distToPath(x, z) {
  let best = Infinity;
  for (let i = 0; i < pathPts.length - 1; i++) {
    const [ax, az] = pathPts[i], [bx, bz] = pathPts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  const ring = Math.abs(Math.hypot(x, z - 120) - 85);
  return Math.min(best, ring);
}

export const BEACH_X = 150;
export function beachHeight(x) {
  if (x < BEACH_X) return CITY.y;
  if (x < 175) return CITY.y - (x - BEACH_X) * 0.03;
  return Math.max(-4.5, 0.05 - (x - 175) * 0.09);
}
export const beachFactor = (x) => smooth(120, 150, x);
export function terrainHeight(x, z) {
  let h = 2.2 * Math.sin(x * 0.021) * Math.cos(z * 0.018) + 1.3 * Math.sin((x + z) * 0.045) + 0.6 * Math.cos(x * 0.09 - z * 0.05) + 1.5;
  const r = Math.hypot(x, z);
  const bf = smooth(120, 150, x);                     // stranden mod øst
  h += smooth(180, 250, r) * 6 * (1 - bf);           // bakker ved verdens kant
  const dr = Math.abs(z - riverZ(x));
  h -= (1 - smooth(4, 16, dr)) * (h - WATER_Y + 1.6); // flodlejet
  h = THREE.MathUtils.lerp(h, CITY.y, 1 - smooth(-2, 22, cityRectDist(x, z))); // flad by
  const dBus = Math.max(Math.abs(x - 127) - 28, Math.abs(z + 125) - 35); // busvej og plads ud mod stranden
  h = THREE.MathUtils.lerp(h, CITY.y, 1 - smooth(0, 12, dBus));
  h = THREE.MathUtils.lerp(h, beachHeight(x), bf);
  h -= (1 - smooth(1.5, 3.5, distToPath(x, z))) * 0.15;
  return h;
}

// Bro over floden hvor stien krydser (x≈0)
const BRIDGE = { x: 1.5, z0: riverZ(1.5) - 18, z1: riverZ(1.5) + 18, w: 3.2 };
export function bridgeHeight(x, z) {
  if (Math.abs(x - BRIDGE.x) > BRIDGE.w || z < BRIDGE.z0 || z > BRIDGE.z1) return -Infinity;
  const t = (z - BRIDGE.z0) / (BRIDGE.z1 - BRIDGE.z0);
  return terrainHeight(BRIDGE.x, BRIDGE.z0) * (1 - t) + terrainHeight(BRIDGE.x, BRIDGE.z1) * t + Math.sin(t * Math.PI) * 2.2;
}
// Mole ud i havet ved stranden
export const PIER = { z: -140, x0: 160, x1: 228, w: 2.2, y: 0.95 };
const pierHeight = (x, z) => (x > PIER.x0 && x < PIER.x1 + 5 && Math.abs(z - PIER.z) < (x > PIER.x1 - 3 ? 7 : PIER.w) ? PIER.y : -Infinity);
export const groundAt = (x, z) => Math.max(terrainHeight(x, z), bridgeHeight(x, z), pierHeight(x, z));

export function buildTerrain(scene, waterMat) {
  const size = 560, seg = 280;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), grassA = new THREE.Color(0x3cba1e), grassB = new THREE.Color(0x7ad84a), sand = new THREE.Color(0xf6e8c2), seabed = new THREE.Color(0x7fe0d8),
    plaza = new THREE.Color(0xc9dce6), path = new THREE.Color(0xd9c48e);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    c.copy(grassA).lerp(grassB, 0.5 + 0.5 * Math.sin(x * 0.07) * Math.cos(z * 0.06));
    c.lerp(sand, Math.max(1 - smooth(WATER_Y + 0.2, WATER_Y + 1.0, h), beachFactor(x) * (1 - smooth(1.2, 2.0, h))));
    if (h < WATER_Y - 0.3) c.lerp(seabed, smooth(WATER_Y - 0.3, WATER_Y - 3, h));
    c.lerp(path, 1 - smooth(1.6, 2.8, distToPath(x, z)));
    c.lerp(plaza, 1 - smooth(0, 3, cityRectDist(x, z)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  ground.receiveShadow = true;
  scene.add(ground);

  // Udenfor: flad eng og fjernt hav
  const outer = new THREE.Mesh(new THREE.RingGeometry(255, 700, 96, 1, Math.PI / 3, Math.PI * 4 / 3), new THREE.MeshStandardMaterial({ color: 0x45c424, roughness: 0.8 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = 7;
  scene.add(outer);

  const water = new THREE.Mesh(new THREE.CircleGeometry(1100, 64), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y;
  scene.add(water);

  // Broen: hvid, buet, med glasrækværk
  const deckMat = new THREE.MeshPhysicalMaterial({ color: 0xf6fbff, roughness: 0.15, clearcoat: 1 });
  const railMat = new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transmission: 0.8, roughness: 0.02, transparent: true, clearcoat: 1 });
  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const za = BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * i) / steps, zb = BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * (i + 1)) / steps;
    const ya = bridgeHeight(BRIDGE.x, za + 0.001), yb = bridgeHeight(BRIDGE.x, zb - 0.001);
    const len = Math.hypot(zb - za, yb - ya), ang = Math.atan2(yb - ya, zb - za);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE.w * 2, 0.35, len + 0.05), deckMat);
    deck.position.set(BRIDGE.x, (ya + yb) / 2 - 0.18, (za + zb) / 2); deck.rotation.x = -ang;
    deck.castShadow = deck.receiveShadow = true;
    scene.add(deck);
    [-1, 1].forEach((sd) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, len + 0.05), railMat);
      rail.position.set(BRIDGE.x + sd * (BRIDGE.w - 0.1), (ya + yb) / 2 + 0.5, (za + zb) / 2); rail.rotation.x = -ang;
      scene.add(rail);
    });
  }
}

// Find et tilfældigt sted på land (ikke i floden, ikke i byen)
export function randomLandSpot(minR = 0, maxR = 220, avoidCity = true) {
  for (let k = 0; k < 50; k++) {
    const a = Math.random() * Math.PI * 2, r = minR + Math.sqrt(Math.random()) * (maxR - minR);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < WATER_Y + 0.6) continue;
    if (avoidCity && cityRectDist(x, z) < 8) continue;
    if (x > 118) continue;
    if (distToPath(x, z) < 3) continue;
    return [x, h, z];
  }
  return [0, terrainHeight(0, 40), 40];
}
