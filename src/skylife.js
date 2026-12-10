// Liv i luften: luftballoner, fugleflokke, et luftskib, drager over parken, store sæbebobler og droner.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const gloss = (c, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, clearcoat: 1, ...extra });

function stripes(cols) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  cols.forEach((col, i) => { g.fillStyle = col; g.fillRect((i * 256) / cols.length, 0, 256 / cols.length + 1, 64); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function addSkyLife(scene, { city, low = false }) {
  const all = [];
  const add = (o) => { o.userData.dyn = true; scene.add(o); return o; };

  // luftballoner med striber
  const balloonCols = [['#ff4fa3', '#ffffff', '#ffd21e', '#ffffff'], ['#1e8fff', '#9fe8ff', '#ffffff', '#9fe8ff'], ['#37d43a', '#ffd21e', '#ff8a1e', '#ffd21e'], ['#a45cff', '#ff9ad0', '#ffffff', '#ff9ad0'], ['#ff3b3b', '#ffffff', '#1e8fff', '#ffffff']];
  const balloons = balloonCols.slice(0, low ? 3 : 5).map((cols, i) => {
    const g = new THREE.Group();
    const env = new THREE.Mesh(new THREE.SphereGeometry(4, 32, 20), new THREE.MeshPhysicalMaterial({ map: stripes(cols), roughness: 0.2, clearcoat: 1 })); env.scale.set(1, 1.18, 1);
    const neck = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.4, 20, 1, true), env.material); neck.position.y = -4.6; neck.rotation.x = Math.PI;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.75, 1.1, 14), gloss(0xd9a05a, { roughness: 0.5, clearcoat: 0.3 })); basket.position.y = -7.4;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc83a })); flame.position.y = -6.2;
    for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 4), gloss(0x8a6a4a)); const a = k * Math.PI / 2; r.position.set(Math.cos(a) * 0.85, -6.3, Math.sin(a) * 0.85); g.add(r); }
    g.add(env, neck, basket, flame);
    return { g: add(g), r: rand(90, 200), a: rand(0, 6.28), sp: rand(0.008, 0.018) * (i % 2 ? 1 : -1), h: rand(45, 85), ph: rand(0, 6), flame };
  });

  // fugleflokke i V-form
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.9, 0.35).translate(0.45, 0, 0);
  const flocks = Array.from({ length: low ? 2 : 4 }, (_, fi) => {
    const g = new THREE.Group(), birds = [];
    const n = 7;
    for (let k = 0; k < n; k++) {
      const b = new THREE.Group(), side = k % 2 ? 1 : -1, row = Math.ceil(k / 2);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), birdMat); body.scale.set(0.8, 0.7, 1.6);
      const l = new THREE.Mesh(wingGeo, birdMat), r = new THREE.Mesh(wingGeo, birdMat); l.rotation.y = Math.PI; b.add(body, l, r);
      b.position.set(side * row * 1.4, 0, -row * 1.6); g.add(b); birds.push({ l, r, ph: k * 0.4 });
    }
    return { g: add(g), birds, r: rand(70, 160), a: rand(0, 6.28), sp: rand(0.05, 0.09) * (fi % 2 ? 1 : -1), h: rand(28, 55) };
  });

  // luftskib
  const blimp = new THREE.Group();
  { const body = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 18), gloss(0xf7fbff, { metalness: 0.2 })); body.scale.set(1, 1, 3);
    const band = new THREE.Mesh(new THREE.TorusGeometry(5.02, 0.35, 8, 40), gloss(0x5fd3ff, { emissive: 0x1a90c0, emissiveIntensity: 0.4 })); band.scale.set(1, 1, 1); band.rotation.y = Math.PI / 2;
    const gond = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 3, 6, 12), gloss(0x9be83a)); gond.rotation.x = Math.PI / 2; gond.position.y = -5.4;
    const fins = [[0, 4, 0], [0, -4, 0], [4, 0, Math.PI / 2], [-4, 0, Math.PI / 2]].map(([x, y, r]) => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 3), gloss(0x5fd3ff)); f.position.set(x * 0.5, y * 0.5, -13); f.rotation.z = r; return f; });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2c8 }); const lamps = [];
    for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), lightMat); m.position.set(Math.sin(k) * 0.2, -5, -1.5 + k * 0.45); lamps.push(m); blimp.add(m); }
    blimp.add(body, band, gond, ...fins); }
  add(blimp);

  // drager over parken
  const kites = (low ? [0] : [0, 1, 2]).map((i) => {
    const g = new THREE.Group(), col = [0xff4fa3, 0xffd21e, 0x1e8fff][i];
    const kite = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gloss(col, { side: THREE.DoubleSide })); kite.scale.set(0.9, 1.3, 0.12);
    const tail = []; for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.05), gloss([0xffffff, col][k % 2])); g.add(b); tail.push(b); }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
    line.frustumCulled = false; g.add(kite); scene.add(line); line.userData.dyn = true;
    return { g: add(g), kite, tail, line, base: new THREE.Vector3(city.x + rand(-12, 12), city.y + 1, city.z + 50 + rand(-10, 10)), ph: rand(0, 6), h: rand(16, 24) };
  });

  // store sæbebobler der stiger op over byen
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, iridescence: 1, iridescenceIOR: 1.5, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false });
  const bubbles = Array.from({ length: low ? 10 : 24 }, () => {
    const m = add(new THREE.Mesh(new THREE.SphereGeometry(rand(0.8, 2.6), 24, 16), bubbleMat));
    const b = { m, x: city.x + rand(-110, 110), z: city.z + rand(-110, 110), y: rand(5, 90), sp: rand(0.8, 2), ph: rand(0, 6) }; return b;
  });

  // droner med blinkende lys
  const drones = (low ? [0] : [0, 1, 2]).map(() => {
    const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), gloss(0xf7fbff)); body.scale.set(1.3, 0.5, 1.3); g.add(body);
    const props = [];
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.08), gloss(0x223040)); arm.rotation.y = -a; arm.position.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); g.add(arm);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.5 })); p.position.set(Math.cos(a) * 0.8, 0.08, Math.sin(a) * 0.8); g.add(p); props.push(p); }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9be83a })); led.position.y = -0.2; g.add(led);
    return { g: add(g), led, a: rand(0, 6.28), r: rand(15, 60), h: rand(14, 30), sp: rand(0.1, 0.2) };
  });

  return (dt, t) => {
    for (const b of balloons) { b.a += b.sp * dt; b.g.position.set(city.x + Math.cos(b.a) * b.r, b.h + Math.sin(t * 0.2 + b.ph) * 4, city.z + Math.sin(b.a) * b.r); b.g.rotation.y = t * 0.05 + b.ph;
      b.flame.scale.setScalar(0.8 + Math.max(0, Math.sin(t * 3 + b.ph)) * 0.8); }
    for (const f of flocks) { f.a += f.sp * dt; const x = Math.cos(f.a) * f.r, z = Math.sin(f.a) * f.r;
      f.g.position.set(city.x + x, f.h + Math.sin(t * 0.5 + f.r) * 3, city.z + z);
      f.g.lookAt(city.x + Math.cos(f.a + Math.sign(f.sp) * 0.1) * f.r, f.g.position.y, city.z + Math.sin(f.a + Math.sign(f.sp) * 0.1) * f.r);
      for (const b of f.birds) { const w = Math.sin(t * 7 + b.ph) * 0.7; b.r.rotation.z = w; b.l.rotation.z = -w; } }
    { const a = t * 0.012; blimp.position.set(city.x + Math.cos(a) * 140, 95 + Math.sin(t * 0.1) * 3, city.z + Math.sin(a) * 140); blimp.lookAt(city.x + Math.cos(a + 0.05) * 140, blimp.position.y, city.z + Math.sin(a + 0.05) * 140); }
    for (const k of kites) { const p = k.g.position; p.set(k.base.x + Math.sin(t * 0.4 + k.ph) * 4, k.base.y + k.h + Math.sin(t * 0.9 + k.ph) * 2, k.base.z - 8 + Math.cos(t * 0.3 + k.ph) * 3);
      k.kite.rotation.set(0.3, 0, Math.sin(t * 1.2 + k.ph) * 0.4);
      k.tail.forEach((b, i) => b.position.set(Math.sin(t * 3 + i * 0.7) * 0.3 * i * 0.3, -1.4 - i * 0.45, 0.1 * i));
      const arr = k.line.geometry.attributes.position.array; arr[0] = k.base.x; arr[1] = k.base.y; arr[2] = k.base.z; arr[3] = p.x; arr[4] = p.y - 1; arr[5] = p.z; k.line.geometry.attributes.position.needsUpdate = true; }
    for (const b of bubbles) { b.y += b.sp * dt; if (b.y > 110) { b.y = 3; b.x = city.x + rand(-110, 110); b.z = city.z + rand(-110, 110); }
      b.m.position.set(b.x + Math.sin(t * 0.5 + b.ph) * 3, b.y, b.z + Math.cos(t * 0.4 + b.ph) * 3); }
    for (const d of drones) { d.a += d.sp * dt; d.g.position.set(city.x + Math.cos(d.a) * d.r, d.h + Math.sin(t + d.r) * 1.5, city.z + Math.sin(d.a * 1.3) * d.r); d.g.rotation.y = t * 0.3;
      d.led.visible = Math.sin(t * 6 + d.r) > 0; }
  };
}
