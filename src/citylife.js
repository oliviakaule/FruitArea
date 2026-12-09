// Byliv: ringvej med biler, blanke fliser, reklameskærme, frugtboder, bænke og plantekummer.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const ROAD = { inner: 31.5, outer: 37.5 };

function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// ---------- Gulv: blanke hvide fliser med grønne striber, og en mørk, våd-skinnende vej ----------
function addGround(scene, city, y) {
  const tiles = tex(256, 256, (g, w) => {
    g.fillStyle = '#eef6fb'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#d3e3ec';
    for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 1, 0, 2, w); g.fillRect(0, i * 64 - 1, w, 2); }
    g.fillStyle = 'rgba(120,220,60,0.55)'; g.fillRect(0, 126, w, 4);
  }, [26, 26]);
  const floorMat = new THREE.MeshPhysicalMaterial({ map: tiles, roughness: 0.06, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 });
  const inner = new THREE.Mesh(new THREE.CircleGeometry(ROAD.inner, 96), floorMat);
  const outer = new THREE.Mesh(new THREE.RingGeometry(ROAD.outer, 60, 128), floorMat);
  const road = new THREE.Mesh(new THREE.RingGeometry(ROAD.inner, ROAD.outer, 160, 1), new THREE.MeshPhysicalMaterial({
    color: 0x3a4a5c, roughness: 0.12, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }));
  const curbMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [inner, outer, road].forEach((m) => { m.rotation.x = -Math.PI / 2; m.position.set(city.x, y + 0.03, city.z); m.receiveShadow = true; scene.add(m); });
  road.position.y = y + 0.025;
  // kantsten og stiplet midterlinje
  [ROAD.inner, ROAD.outer].forEach((r) => {
    const curb = new THREE.Mesh(new THREE.TorusGeometry(r, 0.15, 6, 160), curbMat);
    curb.rotation.x = Math.PI / 2; curb.position.set(city.x, y + 0.05, city.z); scene.add(curb);
  });
  const mid = (ROAD.inner + ROAD.outer) / 2;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.15), lineMat);
    dash.rotation.x = -Math.PI / 2; dash.rotation.z = -a + Math.PI / 2;
    dash.position.set(city.x + Math.cos(a) * mid, y + 0.04, city.z + Math.sin(a) * mid);
    scene.add(dash);
  }
  // fodgængerfelt ved hovedindgangen (syd)
  for (let k = 0; k < 7; k++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.7, ROAD.outer - ROAD.inner), lineMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(city.x - 3 + k, y + 0.045, city.z + mid);
    scene.add(stripe);
  }
}

// ---------- Biler ----------
const CAR_COLORS = [0xffffff, 0x1e8fff, 0x37d43a, 0xff8a1e, 0xffd21e, 0xff4fa3, 0x1ee0c8, 0xe8f4ff];
function makeCar(color) {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.1, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fd8ff, roughness: 0, metalness: 0.6, clearcoat: 1 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.4, 8, 20), paint);
  body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.55); body.position.y = 0.75;
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), glass);
  cabin.scale.set(0.85, 0.55, 1.3); cabin.position.set(0, 1.15, -0.1);
  const wheelGeo = new THREE.TorusGeometry(0.3, 0.14, 8, 20), wheelMat = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.4 });
  [[-0.78, 1.1], [0.78, 1.1], [-0.78, -1.1], [0.78, -1.1]].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat); w.rotation.y = Math.PI / 2; w.position.set(x, 0.42, z); car.add(w);
  });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff6ff, emissiveIntensity: 2 });
  [-0.45, 0.45].forEach((x) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lightMat); l.position.set(x, 0.75, 1.95); car.add(l); });
  body.castShadow = cabin.castShadow = true;
  car.add(body, cabin);
  return car;
}

// ---------- Reklameskærme ----------
const ADS = [
  ['Frisk frugt hver dag', 'FruitArea Marked', '#37d43a', '#0a74ff'],
  ['Lev i en lysere verden', 'Glasbyen', '#1ee0c8', '#0a5fe8'],
  ['AquaFrisk', 'Boblende vand med kiwi', '#5fd3ff', '#1e8fff'],
  ['Solskin hele ugen', 'Byens Vejr', '#ffd21e', '#ff8a1e'],
  ['Saml alle 40 frugter!', 'Kan du finde dem?', '#ff4fa3', '#a45cff'],
  ['Grønne tage, blå himmel', 'Byen vokser', '#7fe24f', '#1ea85a'],
];
function drawAd(g, w, h, [title, sub, c1, c2], phase) {
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, c2); grd.addColorStop(1, c1);
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.35;
  for (let i = 0; i < 9; i++) { // bobler
    const x = ((i * 97 + phase * 40) % (w + 80)) - 40, y = h - ((i * 53 + phase * 25) % (h + 60)), r = 10 + (i % 4) * 9;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
  }
  g.globalAlpha = 1;
  const shine = g.createLinearGradient(0, 0, 0, h * 0.5);
  shine.addColorStop(0, 'rgba(255,255,255,0.45)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = shine; g.fillRect(0, 0, w, h * 0.5);
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.shadowColor = 'rgba(0,40,100,0.5)'; g.shadowBlur = 8;
  g.font = '600 46px "Segoe UI", system-ui, sans-serif'; g.fillText(title, 32, h * 0.48);
  g.font = '28px "Segoe UI", system-ui, sans-serif'; g.fillText(sub, 34, h * 0.72);
  g.shadowBlur = 0;
}
function makeBillboard(ad) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 280;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.9), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.2 }));
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.4, 0.3), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1 }));
  frame.position.z = -0.17;
  const b = new THREE.Group(); b.add(frame, screen);
  let i = ADS.indexOf(ad);
  return { obj: b, update: (time) => {
    const slot = Math.floor(time / 6);
    drawAd(g, c.width, c.height, ADS[(i + slot) % ADS.length], time);
    t.needsUpdate = true;
  } };
}

// ---------- Frugtboder, bænke og plantekummer ----------
function addStreetStuff(scene, city, y, colliders) {
  const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1 });
  const lime = new THREE.MeshPhysicalMaterial({ color: 0x8fe33a, roughness: 0.15, clearcoat: 1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, transmission: 0.9, roughness: 0, transparent: true, clearcoat: 1 });
  const fruitCols = [0xff3b3b, 0xffa21f, 0x9bd23c, 0xffe03a, 0xa64dff];
  const fruitGeo = new THREE.SphereGeometry(0.22, 16, 12);
  const fruitMats = fruitCols.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, clearcoat: 1 }));
  // frugtboder i en halvcirkel ved springvandet
  [-1, 1].forEach((side) => [0, 1].forEach((k) => {
    const a = Math.PI / 2 + side * (0.75 + k * 0.45), r = 19;
    const x = city.x + Math.cos(a) * r, z = city.z + Math.sin(a) * r;
    const stall = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 1, 32), white); counter.position.y = 0.5;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.18, 32), lime); band.position.y = 0.95;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(1.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass); hood.position.y = 1.05;
    stall.add(counter, band, hood);
    for (let f = 0; f < 14; f++) {
      const m = new THREE.Mesh(fruitGeo, pick(fruitMats));
      const fa = rand(0, 6.28), fr = rand(0, 1.1);
      m.position.set(Math.cos(fa) * fr, 1.25 + rand(0, 0.25) * (1 - fr), Math.sin(fa) * fr);
      stall.add(m);
    }
    stall.position.set(x, y, z);
    scene.add(stall);
    colliders.push({ x, z, r: 1.9 });
  }));
  // bænke og plantekummer med små træer rundt om pladsen
  const leafMat = new THREE.MeshPhysicalMaterial({ color: 0x4cc93a, roughness: 0.3, clearcoat: 0.6 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5230 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    if (Math.abs(Math.sin(a) - 1) < 0.2) continue;
    const r = 12, x = city.x + Math.cos(a) * r, z = city.z + Math.sin(a) * r;
    const pot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 2.4), white); pot.position.set(x, y + 0.4, z);
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 2.1), leafMat); hedge.position.set(x, y + 0.95, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.2), trunkMat); trunk.position.set(x, y + 2, z);
    const crown = new THREE.Group();
    for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.45, 0.7), 3), leafMat); b.position.set(rand(-0.6, 0.6), rand(-0.3, 0.6), rand(-0.6, 0.6)); crown.add(b); }
    crown.position.set(x, y + 3.4, z);
    pot.castShadow = crown.castShadow = true;
    scene.add(pot, hedge, trunk, crown);
    colliders.push({ x, z, r: 1.5 });
    // bænk ved siden af
    const ba = a + 0.3, bx = city.x + Math.cos(ba) * r, bz = city.z + Math.sin(ba) * r;
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.7), white); seat.position.y = 0.5;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.12), lime); back.position.set(0, 0.85, -0.3);
    [-0.9, 0.9].forEach((lx) => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.6), white); leg.position.set(lx, 0.25, 0); bench.add(leg); });
    bench.add(seat, back);
    bench.position.set(bx, y, bz);
    bench.lookAt(city.x, y, city.z);
    scene.add(bench);
  }
}

export function addCityLife(scene, city, groundAt, colliders, towers) {
  const y = groundAt(city.x, city.z);
  addGround(scene, city, y);
  addStreetStuff(scene, city, y, colliders);

  // reklameskærme på tårnene i anden ring, vendt mod pladsen
  const boards = [];
  towers.filter((t) => { const d = Math.hypot(t.x - city.x, t.z - city.z); return d > 40 && d < 50; }).forEach((t, i) => {
    if (i % 2) return;
    const bb = makeBillboard(ADS[boards.length % ADS.length]);
    bb.obj.position.set(0, rand(7, 11), (t.kind === 'ellipse' ? t.r * 0.6 : t.r) + 0.5);
    t.obj.add(bb.obj);
    boards.push(bb);
  });

  // biler i to vognbaner, hver sin vej rundt
  const cars = Array.from({ length: 12 }, (_, i) => {
    const lane = i % 2, r = lane ? ROAD.outer - 1.5 : ROAD.inner + 1.5;
    const car = makeCar(CAR_COLORS[i % CAR_COLORS.length]);
    scene.add(car);
    return { car, r, dir: lane ? 1 : -1, a: (i / 12) * Math.PI * 2, speed: rand(7, 10) / r };
  });
  let adClock = 0;
  return (dt, t, player) => {
    for (const c of cars) {
      // sænk farten, hvis spilleren står foran bilen
      const ahead = c.a + c.dir * 0.12;
      const near = Math.hypot(player.position.x - (city.x + Math.cos(ahead) * c.r), player.position.z - (city.z + Math.sin(ahead) * c.r)) < 3;
      c.a += c.dir * c.speed * dt * (near ? 0 : 1);
      const x = city.x + Math.cos(c.a) * c.r, z = city.z + Math.sin(c.a) * c.r;
      c.car.position.set(x, y + 0.03, z);
      c.car.rotation.y = -c.a + (c.dir > 0 ? 0 : Math.PI);
      const d = Math.hypot(player.position.x - x, player.position.z - z);
      if (d < 2.2 && d > 0.01) { const k = (2.2 - d) / d; player.position.x += (player.position.x - x) * k; player.position.z += (player.position.z - z) * k; }
    }
    adClock += dt;
    if (adClock > 0.1) { adClock = 0; boards.forEach((b) => b.update(t)); }
  };
}
