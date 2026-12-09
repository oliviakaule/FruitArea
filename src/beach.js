// Stranden øst for byen: sand, palmer, klart vand med fisk og vandmænd, mole med glaspavillon,
// liggestole og parasoller, vindmøller ude på havet og en regnbue.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt, WATER_Y, PIER } from './terrain.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const beachPois = [];
const M = {
  white: new THREE.MeshPhysicalMaterial({ color: 0xf7fbff, roughness: 0.15, clearcoat: 1 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, roughness: 0.02, metalness: 0.3, transparent: true, opacity: 0.3, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  wood: new THREE.MeshStandardMaterial({ color: 0xe9d2a8, roughness: 0.6 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.7 }),
  frond: new THREE.MeshPhysicalMaterial({ color: 0x3cc85a, roughness: 0.35, clearcoat: 0.5, side: THREE.DoubleSide }),
};

// Palme: buet stamme og en krone af bøjede blade, begge instanserede
function palmGeometries() {
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.6, 3, 0), new THREE.Vector3(1.6, 6, 0), new THREE.Vector3(2.8, 8.2, 0)]);
  const trunk = new THREE.TubeGeometry(curve, 16, 0.28, 8);
  const fronds = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.PlaneGeometry(0.9, 4.2, 1, 8); g.translate(0, 2.1, 0);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); pos.setZ(k, -y * y * 0.09); pos.setX(k, pos.getX(k) * (1 - y / 5)); }
    g.rotateX(-Math.PI / 2 + 0.35); g.rotateY((i / 8) * Math.PI * 2); g.translate(2.8, 8.2, 0);
    fronds.push(g);
  }
  const crown = mergeGeometries(fronds); crown.computeVertexNormals();
  return { trunk, crown };
}

export function buildBeach(scene) {
  const dyn = [];
  // palmer langs stranden
  const { trunk, crown } = palmGeometries();
  const spots = [];
  for (let z = -225; z < 45; z += 7) { const x = z > -162 && z < -88 ? rand(157, 171) : rand(152, 171); if (Math.abs(z - PIER.z) < 5) continue; spots.push([x, z]); }
  const ti = new THREE.InstancedMesh(trunk, M.trunk, spots.length), ci = new THREE.InstancedMesh(crown, M.frond, spots.length);
  ti.castShadow = ci.castShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  spots.forEach(([x, z], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 6.28)); sc.setScalar(rand(0.8, 1.2));
    m4.compose(new THREE.Vector3(x, groundAt(x, z) - 0.1, z), q, sc); ti.setMatrixAt(i, m4); ci.setMatrixAt(i, m4);
  });
  scene.add(ti, ci);

  // mole med glaspavillon for enden
  const len = PIER.x1 - PIER.x0;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, PIER.w * 2), M.white); deck.position.set((PIER.x0 + PIER.x1) / 2, PIER.y - 0.15, PIER.z); deck.receiveShadow = true;
  const rails = [-1, 1].map((sd) => { const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.08), M.glass); r.position.set((PIER.x0 + PIER.x1) / 2, PIER.y + 0.45, PIER.z + sd * PIER.w); return r; });
  scene.add(deck, ...rails);
  const legs = [];
  for (let x = PIER.x0 + 4; x < PIER.x1 + 4; x += 6) legs.push(new THREE.CylinderGeometry(0.18, 0.18, 6).translate(x, PIER.y - 3, PIER.z));
  scene.add(new THREE.Mesh(mergeGeometries(legs), M.white));
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.3, 40), M.white); plat.position.set(PIER.x1 + 2, PIER.y - 0.15, PIER.z); scene.add(plat);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), M.glass); dome.position.set(PIER.x1 + 2, PIER.y + 1, PIER.z); scene.add(dome);
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.2, 8, 48), M.white); ringTop.rotation.x = Math.PI / 2; ringTop.position.set(PIER.x1 + 2, PIER.y + 3.3, PIER.z); scene.add(ringTop);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.3), M.white); c.position.set(PIER.x1 + 2 + Math.cos(a) * 5.3, PIER.y + 1.65, PIER.z + Math.sin(a) * 5.3); scene.add(c); }
  [0.5, 2, 3.6, 5].forEach((a) => beachPois.push({ type: 'look', place: 'molen', x: PIER.x1 + 2 + Math.cos(a) * 4, z: PIER.z + Math.sin(a) * 4, face: Math.atan2(Math.cos(a), Math.sin(a)), occupied: null }));

  // liggestole og parasoller
  const umbCols = [0xffffff, 0x5fd3ff, 0x9be83a, 0xff8ac8];
  for (let i = 0; i < 14; i++) {
    const z = -205 + i * 15 + rand(-3, 3), x = rand(158, 168);
    if (Math.abs(z - PIER.z) < 6) continue;
    const y = groundAt(x, z);
    const g = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 2), M.white); bed.position.y = 0.4;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.9), M.white); back.position.set(0, 0.75, -0.95); back.rotation.x = -0.9;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 1.9), new THREE.MeshStandardMaterial({ color: pick(umbCols) })); pad.position.y = 0.5;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6), M.white); pole.position.set(0.9, 1.3, 0);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.6, 20, 1, true), new THREE.MeshStandardMaterial({ color: pick(umbCols), side: THREE.DoubleSide })); umb.position.set(0.9, 2.6, 0);
    g.add(bed, back, pad, pole, umb); g.position.set(x, y, z); g.rotation.y = Math.PI / 2; scene.add(g);
    beachPois.push({ type: 'lounge', place: 'liggestolen', x, z, face: Math.PI / 2, occupied: null, seat: true, lie: true, lieH: 0.6 });
  }
  // badende og kigge-steder ved vandkanten
  for (let i = 0; i < 10; i++) beachPois.push({ type: 'swim', place: 'vandet', x: rand(196, 215), z: rand(-200, 20), face: rand(0, 6), occupied: null });
  for (let i = 0; i < 6; i++) beachPois.push({ type: 'look', place: 'vandkanten', x: 176, z: rand(-200, 20), face: Math.PI / 2, occupied: null });
  // muslinger i sandet
  const shells = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x9ff0e8, roughness: 0.2, clearcoat: 1 }), 60);
  for (let i = 0; i < 60; i++) { const x = rand(160, 176), z = rand(-220, 40); m4.makeTranslation(x, groundAt(x, z), z); shells.setMatrixAt(i, m4); }
  scene.add(shells);
  // volleyballnet
  { const x = 161, z = -100 + 22; [-4, 4].forEach((o) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6), M.white); p.position.set(x, groundAt(x, z + o) + 1.3, z + o); scene.add(p); });
    const net = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); net.rotation.y = Math.PI / 2; net.position.set(x, groundAt(x, z) + 2.1, z); scene.add(net); }

  // fisk og vandmænd i det klare vand
  const fishCols = [0xffa21f, 0xffd21e, 0xff8a1e, 0x5fd3ff, 0xffffff];
  const fishGeo = mergeGeometries([new THREE.SphereGeometry(0.22, 10, 6).scale(1, 0.75, 2), new THREE.ConeGeometry(0.18, 0.35, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.55)]);
  const fish = [];
  for (let i = 0; i < 36; i++) {
    const f = new THREE.Mesh(fishGeo, new THREE.MeshStandardMaterial({ color: pick(fishCols), emissive: 0x442200, emissiveIntensity: 0.3, roughness: 0.3 }));
    f.userData.dyn = true; scene.add(f);
    fish.push({ f, cx: rand(208, 245), cz: rand(-210, 30), r: rand(2, 6), sp: rand(0.3, 0.8) * (Math.random() < 0.5 ? 1 : -1), y: rand(-2.2, -1.3), ph: rand(0, 6) });
  }
  const jellyMat = new THREE.MeshPhysicalMaterial({ color: 0xc8a8ff, emissive: 0x8a6aff, emissiveIntensity: 0.4, transparent: true, opacity: 0.55, roughness: 0, depthWrite: false });
  const jellyGeo = mergeGeometries([new THREE.SphereGeometry(0.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    ...[0, 1, 2, 3, 4].map((k) => new THREE.CylinderGeometry(0.03, 0.01, 1.4, 4).translate(Math.cos(k * 1.26) * 0.3, -0.7, Math.sin(k * 1.26) * 0.3))]);
  const jellies = Array.from({ length: 14 }, () => { const j = new THREE.Mesh(jellyGeo, jellyMat); j.userData.dyn = true; scene.add(j); return { j, x: rand(205, 250), z: rand(-210, 30), ph: rand(0, 6) }; });

  // vindmøller ude på havet
  const rotors = [];
  [[310, -180], [330, -110], [300, -40], [340, 30], [315, 100]].forEach(([x, z]) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.4, 70, 16), M.white); tower.position.set(x, WATER_Y + 35, z); scene.add(tower);
    const rotor = new THREE.Group(); rotor.position.set(x - 1.5, WATER_Y + 70, z);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 8), M.white); rotor.add(hub);
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 26, 1.4), M.white); b.position.y = 13; const arm = new THREE.Group(); arm.rotation.x = (k / 3) * Math.PI * 2; arm.add(b); rotor.add(arm); }
    rotor.userData.dyn = true; scene.add(rotor); rotors.push(rotor);
  });
  // regnbue over havet
  const rainbow = new THREE.Mesh(new THREE.TorusGeometry(170, 9, 8, 96, Math.PI), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; vec3 hsv(float h){ vec3 k = clamp(abs(mod(h*6.0+vec3(0,4,2),6.0)-3.0)-1.0,0.0,1.0); return k; }
      void main(){ float t = fract(vUv.y); float band = smoothstep(0.0,0.15,t)*smoothstep(0.5,0.35,t); gl_FragColor = vec4(hsv(t*1.6), band*0.35); }`,
  }));
  rainbow.position.set(420, WATER_Y, -60); rainbow.rotation.y = Math.PI / 2; scene.add(rainbow);

  return (dt, t) => {
    fish.forEach((o) => { const a = t * o.sp + o.ph; o.f.position.set(o.cx + Math.cos(a) * o.r, o.y + Math.sin(t * 2 + o.ph) * 0.1, o.cz + Math.sin(a) * o.r); o.f.rotation.y = -a + (o.sp > 0 ? 0 : Math.PI); });
    jellies.forEach((o) => { o.j.position.set(o.x + Math.sin(t * 0.2 + o.ph) * 2, WATER_Y - 1.1 + Math.sin(t * 1.3 + o.ph) * 0.3, o.z); o.j.scale.set(1 + Math.sin(t * 2.6 + o.ph) * 0.08, 1 - Math.sin(t * 2.6 + o.ph) * 0.1, 1 + Math.sin(t * 2.6 + o.ph) * 0.08); });
    rotors.forEach((r) => { r.rotation.x += dt * 0.6; });
  };
}
