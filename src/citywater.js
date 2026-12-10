// Levende vand i byen: krusninger, vandshow i vandspejlene, springvand med dråber og plask,
// ænder, åkander og fisk der springer i søen.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);

function rippleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  const hgt = (x, y) => Math.sin(x * 0.29) * Math.cos(y * 0.23) + Math.sin((x + y) * 0.17) * 0.8 + Math.cos((x - y * 0.7) * 0.35) * 0.5;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1), n = new THREE.Vector3(-dx, -dy, 1.6).normalize(), o = (y * 128 + x) * 4;
    img.data[o] = (n.x * 0.5 + 0.5) * 255; img.data[o + 1] = (n.y * 0.5 + 0.5) * 255; img.data[o + 2] = (n.z * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); return t;
}
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(220,245,255,0.8)'); grd.addColorStop(1, 'rgba(200,240,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}

export function addCityWater(scene, { water, spots, low = false }) {
  // 1) krusninger på alt byens vand
  const ripples = rippleTexture();
  water.normalMap = ripples; water.normalScale = new THREE.Vector2(0.3, 0.3); water.needsUpdate = true;

  // 2) dråber: én partikelsky for alle springvand
  const MAX = low ? 700 : 1600, pos = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), life = new Float32Array(MAX);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -999;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const drops = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.38, map: dotTexture(), color: 0xf4fcff, transparent: true, depthWrite: false, opacity: 1 }));
  drops.frustumCulled = false; drops.userData.dyn = true; scene.add(drops);
  let next = 0;
  const emit = (x, y, z, vx, vy, vz, spread = 0.25) => { const i = next; next = (next + 1) % MAX; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx + rand(-spread, spread); vel[i * 3 + 1] = vy + rand(-spread, spread); vel[i * 3 + 2] = vz + rand(-spread, spread); life[i] = 3; };

  // stråler: { x, y, z, vx, vy, vz, rate, floor, phase, mode }
  const jets = [];
  for (const p of spots.pools) {   // vandspejlene: buer fra kanterne ind mod midten og høje stråler i midten
    for (let k = 0; k < 4; k++) {
      const oz = -p.d / 2 + 2.5 + k * ((p.d - 5) / 3);
      jets.push({ x: p.x - p.w / 2 + 0.4, y: p.y, z: p.z + oz, vx: 2.1, vy: 4.6, vz: 0, rate: 30, floor: p.y, phase: k * 0.8, mode: 'wave' });
      jets.push({ x: p.x + p.w / 2 - 0.4, y: p.y, z: p.z + oz, vx: -2.1, vy: 4.6, vz: 0, rate: 30, floor: p.y, phase: k * 0.8 + Math.PI, mode: 'wave' });
    }
    [-4, 0, 4].forEach((oz, k) => jets.push({ x: p.x, y: p.y, z: p.z + oz, vx: 0, vy: 7.5, vz: 0, rate: 45, floor: p.y, phase: k * 1.3, mode: 'pulse', spread: 0.35 }));
  }
  { const f = spots.fountain;   // springvandet: høj stråle og en krans af små buer
    jets.push({ x: f.x, y: f.y + 0.1, z: f.z, vx: 0, vy: 8.5, vz: 0, rate: 70, floor: f.y, phase: 0, mode: 'steady', spread: 0.7 });
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; jets.push({ x: f.x + Math.cos(a) * (f.r - 0.2), y: f.y + 0.1, z: f.z + Math.sin(a) * (f.r - 0.2), vx: -Math.cos(a) * 1.6, vy: 3.6, vz: -Math.sin(a) * 1.6, rate: 14, floor: f.y, phase: k * 0.6, mode: 'wave' }); } }
  { const q = spots.pond; jets.push({ x: q.x, y: q.y, z: q.z, vx: 0, vy: 4.2, vz: 0, rate: 35, floor: q.y, phase: 0, mode: 'steady', spread: 0.9 }); }
  if (low) jets.forEach((j) => { j.rate *= 0.45; });

  // 3) plask: ringe der breder sig på vandet
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const rings = Array.from({ length: low ? 14 : 28 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 28), ringMat.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData = { dyn: true, t: 1 }; scene.add(m); return m; });
  let ringNext = 0, ringT = 0;
  const splash = (x, y, z, s = 1) => { const r = rings[ringNext]; ringNext = (ringNext + 1) % rings.length; r.position.set(x, y + 0.02, z); r.userData.t = 0; r.userData.s = s; r.visible = true; };

  // 4) glasbobler der flyder og vipper i vandspejlene
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, roughness: 0, iridescence: 1, iridescenceIOR: 1.6, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false });
  const floaters = [];
  for (const p of spots.pools) for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.35, 0.6), 24, 14), bubbleMat); b.userData.dyn = true; scene.add(b);
    floaters.push({ m: b, cx: p.x, cz: p.z, ax: p.w / 2 - 1.2, az: p.d / 2 - 1.5, sp: rand(0.05, 0.12), ph: rand(0, 6), y: p.y + 0.25 });
  }

  // 5) søen: åkander, ænder og fisk der springer
  const q = spots.pond, padMat = new THREE.MeshStandardMaterial({ color: 0x4cc93a, roughness: 0.4, side: THREE.DoubleSide });
  const flowerMats = [0xff8ac8, 0xffffff, 0xffd21e].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 1 }));
  const pads = [];
  for (let k = 0; k < 9; k++) {
    const a = rand(0, 6.28), r = rand(2.2, 5.2), pad = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(rand(0.35, 0.6), 18, 0.3, Math.PI * 1.85), padMat); leaf.rotation.x = -Math.PI / 2; pad.add(leaf);
    if (k % 2 === 0) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 8, 1, true), flowerMats[k % 3]); fl.position.y = 0.1; fl.rotation.x = Math.PI; pad.add(fl);
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), flowerMats[2]); c.position.y = 0.1; pad.add(c); }
    pad.position.set(q.x + Math.cos(a) * r, q.y + 0.03, q.z + Math.sin(a) * r); pad.rotation.y = rand(0, 6); pad.userData.dyn = true; scene.add(pad); pads.push(pad);
  }
  const duckMat = { body: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 1 }), head: new THREE.MeshPhysicalMaterial({ color: 0x2fb04a, roughness: 0.2, clearcoat: 1 }),
    beak: new THREE.MeshStandardMaterial({ color: 0xff9a1e }), baby: new THREE.MeshPhysicalMaterial({ color: 0xffe03a, roughness: 0.3, clearcoat: 1 }) };
  const makeDuck = (s, baby) => {
    const d = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 16, 10), baby ? duckMat.baby : duckMat.body); body.scale.set(1, 0.7, 1.4); body.position.y = 0.12 * s;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 14, 10), baby ? duckMat.baby : duckMat.head); head.position.set(0, 0.42 * s, 0.32 * s);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06 * s, 0.18 * s, 8), duckMat.beak); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.4 * s, 0.52 * s);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1 * s, 0.2 * s, 6), baby ? duckMat.baby : duckMat.body); tail.rotation.x = -Math.PI / 2.6; tail.position.set(0, 0.25 * s, -0.48 * s);
    d.add(body, head, beak, tail); d.userData.dyn = true; scene.add(d); return d;
  };
  const ducks = [{ m: makeDuck(1), r: 4.2, sp: 0.16, ph: 0 }, { m: makeDuck(0.5, true), r: 4.2, sp: 0.16, ph: -0.25 }, { m: makeDuck(0.5, true), r: 4.2, sp: 0.16, ph: -0.45 },
    { m: makeDuck(0.95), r: 2.8, sp: -0.22, ph: 2 }, { m: makeDuck(1.05), r: 5.0, sp: 0.1, ph: 4 }];
  const fishMat = new THREE.MeshPhysicalMaterial({ color: 0xffa21f, roughness: 0.2, clearcoat: 1 });
  const fish = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), fishMat); fish.scale.set(0.7, 0.8, 1.8); fish.visible = false; fish.userData.dyn = true; scene.add(fish);
  let jump = null, jumpWait = 3;

  // 6) vandfald: to lag rindende vand, skum og tåge forneden
  const fallTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = 'rgba(120,210,255,0.55)'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 70; i++) { const x = Math.random() * 128, l = 30 + Math.random() * 120, y = Math.random() * 256; g.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.5})`; g.fillRect(x, y, 1 + Math.random() * 3, l); g.fillRect(x, y - 256, 1 + Math.random() * 3, l); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const falls = (spots.falls || []).map((f) => {
    const H = f.top - f.bottom, layers = [];
    [[1, 0, 1.0], [0.92, 0.15, 1.6]].forEach(([sc, off, sp], li) => {
      const geo = new THREE.PlaneGeometry(f.w * sc, H, 1, 16), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), u = (H / 2 - y) / H; p.setZ(i, Math.min(1, u * 6) * 1.2 + u * 0.4); }   // buer ud over kanten
      const tex = fallTex.clone(); tex.needsUpdate = true; tex.repeat.set(1.5, H / 12);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: li ? 0.7 : 0.85 }));
      m.position.set(f.x, f.bottom + H / 2, f.z - off); m.rotation.y = Math.PI; m.userData.dyn = true; scene.add(m); layers.push({ tex, sp });
    });
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), transparent: true, opacity: 0.5, depthWrite: false })); mist.scale.set(f.w * 1.6, 3, 1); mist.position.set(f.x, f.bottom + 1, f.z - 1.6); mist.userData.dyn = true; scene.add(mist);
    jets.push({ x: f.x, y: f.bottom, z: f.z - 1.6, vx: 0, vy: 3, vz: -0.6, rate: 60, floor: f.bottom, phase: 0, mode: 'steady', spread: 1.4, wide: f.w * 0.45 });
    spots.pools.push({ ...f.pool, noJets: true });
    return { f, layers, mist };
  });

  // 6) springvandets glaskugle drejer og vipper
  const orb = spots.fountain.orb, orbY = orb ? orb.position.y : 0, jetMesh = spots.fountain.jet;

  let acc = 0;
  return (dt, t) => {
    ripples.offset.x += dt * 0.05; ripples.offset.y += dt * 0.03;
    water.emissiveIntensity = 0.3 + Math.sin(t * 1.7) * 0.06;
    // stråler sender dråber afsted
    acc += dt;
    for (const j of jets) {
      let on = 1, vy = j.vy;
      if (j.mode === 'wave') on = Math.sin(t * 1.3 + j.phase) > -0.2 ? 1 : 0;
      else if (j.mode === 'pulse') { const s = 0.5 + 0.5 * Math.sin(t * 0.9 + j.phase); vy = j.vy * (0.45 + 0.55 * s); }
      if (!on) continue;
      j.carry = (j.carry || 0) + j.rate * dt;
      while (j.carry >= 1) { j.carry--; emit(j.x + (j.wide ? (Math.random() - 0.5) * 2 * j.wide : 0), j.y, j.z, j.vx, vy, j.vz, j.spread ?? 0.25); }
    }
    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) continue;
      const o = i * 3;
      vel[o + 1] -= 9.8 * dt;
      pos[o] += vel[o] * dt; pos[o + 1] += vel[o + 1] * dt; pos[o + 2] += vel[o + 2] * dt;
      life[i] -= dt;
      // lander i vandet: lille plask en gang imellem
      if (vel[o + 1] < 0 && pos[o + 1] < q.y + 0.9 && Math.hypot(pos[o] - q.x, pos[o + 2] - q.z) < 7) { if (Math.random() < 0.02) splash(pos[o], q.y, pos[o + 2], 0.5); life[i] = 0; pos[o + 1] = -999; continue; }
      for (const p of spots.pools) if (vel[o + 1] < 0 && pos[o + 1] < p.y && Math.abs(pos[o] - p.x) < p.w / 2 + 1 && Math.abs(pos[o + 2] - p.z) < p.d / 2 + 1) { if (Math.random() < 0.025) splash(pos[o], p.y, pos[o + 2], 0.6); life[i] = 0; pos[o + 1] = -999; break; }
      const f = spots.fountain;
      if (life[i] > 0 && vel[o + 1] < 0 && pos[o + 1] < f.y && Math.hypot(pos[o] - f.x, pos[o + 2] - f.z) < f.r + 1) { if (Math.random() < 0.03) splash(pos[o], f.y, pos[o + 2], 0.6); life[i] = 0; pos[o + 1] = -999; }
      if (life[i] <= 0) pos[o + 1] = -999;
    }
    geo.attributes.position.needsUpdate = true;
    for (const fl of falls) { for (const L of fl.layers) L.tex.offset.y += dt * L.sp; fl.mist.material.opacity = 0.4 + Math.sin(t * 2) * 0.1; if (Math.random() < dt * 4) splash(fl.f.x + rand(-fl.f.w / 2, fl.f.w / 2), fl.f.bottom, fl.f.z - rand(1, 2.5), 1.2); }
    // ringe
    ringT += dt; if (ringT > 0.5) { ringT = 0; const f = spots.fountain, a = rand(0, 6.28); splash(f.x + Math.cos(a) * rand(0.5, 2.5), f.y, f.z + Math.sin(a) * rand(0.5, 2.5), 1); }
    for (const r of rings) if (r.visible) { const u = (r.userData.t += dt * 0.8); const s = (0.2 + u * 1.6) * (r.userData.s || 1); r.scale.set(s, s, s); r.material.opacity = 0.6 * (1 - u); if (u >= 1) r.visible = false; }
    // flydende bobler
    for (const f of floaters) { const a = t * f.sp + f.ph; f.m.position.set(f.cx + Math.sin(a * 1.3) * f.ax, f.y + Math.sin(t * 1.5 + f.ph) * 0.06, f.cz + Math.sin(a) * f.az); f.m.rotation.y = t * 0.3; }
    // åkander gynger lidt
    pads.forEach((p, i) => { p.position.y = q.y + 0.03 + Math.sin(t * 1.1 + i) * 0.015; p.rotation.y += Math.sin(t * 0.3 + i) * dt * 0.05; });
    // ænder svømmer rundt (ællingerne efter mor)
    for (const d of ducks) { const a = t * d.sp + d.ph, x = q.x + Math.cos(a) * d.r, z = q.z + Math.sin(a) * d.r;
      d.m.position.set(x, q.y + 0.02 + Math.sin(t * 2.2 + d.ph) * 0.02, z);
      d.m.lookAt(q.x + Math.cos(a + 0.2 * Math.sign(d.sp)) * d.r, d.m.position.y, q.z + Math.sin(a + 0.2 * Math.sign(d.sp)) * d.r);
      if (Math.random() < dt * 0.25) splash(x, q.y, z, 0.35); }
    // en fisk springer op af søen en gang imellem
    if (!jump && (jumpWait -= dt) <= 0) { const a = rand(0, 6.28), r = rand(1.5, 4.5), dir = rand(0, 6.28); jump = { x: q.x + Math.cos(a) * r, z: q.z + Math.sin(a) * r, dx: Math.cos(dir), dz: Math.sin(dir), t: 0 }; fish.visible = true; splash(jump.x, q.y, jump.z, 0.6); }
    if (jump) { jump.t += dt; const u = jump.t / 0.9;
      fish.position.set(jump.x + jump.dx * u * 1.6, q.y + Math.sin(u * Math.PI) * 1.2, jump.z + jump.dz * u * 1.6);
      fish.rotation.set(0, Math.atan2(jump.dx, jump.dz), 0); fish.rotateX(-Math.cos(u * Math.PI) * 0.9);
      if (u >= 1) { fish.visible = false; splash(fish.position.x, q.y, fish.position.z, 0.7); for (let k = 0; k < 10; k++) emit(fish.position.x, q.y + 0.1, fish.position.z, 0, 2.2, 0, 0.8); jump = null; jumpWait = rand(3, 7); } }
    // glaskuglen over springvandet
    if (orb) { orb.position.y = orbY + Math.sin(t * 1.4) * 0.25; orb.rotation.y = t * 0.5; }
    if (jetMesh) jetMesh.scale.set(1 + Math.sin(t * 6) * 0.06, 1, 1 + Math.cos(t * 5) * 0.06);
  };
}
