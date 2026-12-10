// Metroen: indgange på gaden, en station under jorden for hver, og tog der kommer og kører.
// Gå ned (E), stil dig på perronen når toget holder, vælg station (R) og stig på (E).
import * as THREE from 'three';
import { makeFigure, animateFigure } from './character.js';

export const undergrounds = [];   // gulve under jorden: { rect, y }
export const UNDER_Y = -30;       // stationernes gulv i forhold til byens jord

const gloss = (c, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 1, ...extra });
const STATIONS = [
  { name: 'Centrum', want: [16, 16] },
  { name: 'Strandvejen', want: [86, 12] },
  { name: 'Vestbyen', want: [-86, 14] },
  { name: 'Madgaden', want: [-90, 86] },
  { name: 'Mallen', want: [8, -90] },
];
const L = 34, Wd = 12, Hh = 7;   // stationshallens mål

function tileTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128); grd.addColorStop(0, '#e8fbff'); grd.addColorStop(1, '#9fe0ff'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 8, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 2); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function logoTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(50, 40, 5, 64, 64, 64); grd.addColorStop(0, '#bff0ff'); grd.addColorStop(1, '#0a74ff'); g.fillStyle = grd; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 84px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildMetro(scene, { W, Y, M, colliders, buildings, signMesh, isFree }) {
  const floorY = Y + UNDER_Y, walls = gloss(0xffffff, { map: tileTex() }), floorMat = gloss(0xdde8f2, { roughness: 0.2 });
  const logo = new THREE.MeshBasicMaterial({ map: logoTex(), transparent: true });
  const stations = [];
  const box = (mat, x, y, z, w, h, d, list) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m); if (list) list.push(m); return m; };
  const col = (x, z, hw, hd, y0, y1) => colliders.push({ type: 'box', minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, y0, y1 });

  STATIONS.forEach((st, i) => {
    // find en ledig plads på gaden tæt på den ønskede
    let pos = null;
    for (let r = 0; r <= 12 && !pos; r += 1.5) for (let a = 0; a < 6.28 && !pos; a += 0.8) { const u = st.want[0] + Math.cos(a) * r, v = st.want[1] + Math.sin(a) * r; if (isFree(u, v, 3.2)) pos = [u, v]; }
    if (!pos) pos = st.want;
    const [ex, ez] = W(...pos);
    // indgangen: glaspavillon med buet tag og M-logo
    const g = new THREE.Group(); g.position.set(ex, Y, ez);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 4.4, 24, 1, true, 0, Math.PI), M.glass); roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.position.y = 2.6; roof.scale.set(1, 1, 0.6);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 8, 24, Math.PI), M.lime); frame.position.set(0, 2.6, 2.2);
    const frame2 = frame.clone(); frame2.position.z = -2.2;
    const pit = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 4), gloss(0x0a3a6a, { emissive: 0x0a5fe8, emissiveIntensity: 0.4 })); pit.position.y = 0.06;
    for (let k = 0; k < 6; k++) { const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 0.5), gloss(0xdde8f2, { metalness: 0.6 })); step.position.set(0, 0.12, -1.6 + k * 0.6); g.add(step); }
    const rail = (sx) => { const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 4.2), gloss(0x9be83a)); r.position.set(sx, 0.6, 0); return r; };
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 8), M.white); pole.position.set(2, 1.7, 2.4);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), logo); disc.position.set(2, 3.5, 2.45);
    const disc2 = disc.clone(); disc2.rotation.y = Math.PI; disc2.position.z = 2.35;
    g.add(roof, frame, frame2, pit, rail(-1.65), rail(1.65), pole, disc, disc2); scene.add(g);
    col(ex - 1.65, ez, 0.12, 2.1); col(ex + 1.65, ez, 0.12, 2.1);
    const top = [ex, ez + 2.9];   // hvor man står, når man går ned
    // hallen under jorden
    const hx = ex, hz = ez + 10, y = floorY;
    const rect = { minX: hx - L / 2 + 0.3, maxX: hx + L / 2 - 0.3, minZ: hz - Wd / 2 + 0.3, maxZ: hz + Wd / 2 - 0.3 };
    box(floorMat, hx, y - 0.25, hz, L + 1, 0.5, Wd + 1); box(walls, hx, y + Hh + 0.25, hz, L + 1, 0.5, Wd + 1);
    box(walls, hx, y + Hh / 2, hz - Wd / 2 - 0.25, L + 1, Hh, 0.5); box(walls, hx, y + Hh / 2, hz + Wd / 2 + 0.25, L + 1, Hh, 0.5);
    box(walls, hx - L / 2 - 0.25, y + Hh / 2, hz, 0.5, Hh, Wd + 1); box(walls, hx + L / 2 + 0.25, y + Hh / 2, hz, 0.5, Hh, Wd + 1);
    col(hx, hz - Wd / 2 - 0.25, L / 2, 0.3, y - 2, y + Hh); col(hx, hz + Wd / 2 + 0.25, L / 2, 0.3, y - 2, y + Hh); col(hx - L / 2 - 0.25, hz, 0.3, Wd / 2, y - 2, y + Hh); col(hx + L / 2 + 0.25, hz, 0.3, Wd / 2, y - 2, y + Hh);
    // sporet i en grøft langs den ene side og en perronkant
    const trackZ = hz + Wd / 2 - 2.2;
    box(gloss(0x223040), hx, y - 0.6 + 0.02, trackZ, L, 0.1, 3.6);
    box(gloss(0x9be83a, { emissive: 0x3a7a10, emissiveIntensity: 0.6 }), hx, y + 0.02, trackZ - 1.85, L, 0.04, 0.25);
    [-0.7, 0.7].forEach((o) => box(gloss(0xdde8f2, { metalness: 0.9 }), hx, y - 0.45, trackZ + o, L, 0.1, 0.12));
    col(hx, trackZ, L / 2, 1.8, y - 2, y + Hh);   // man kan ikke gå ned på sporet
    // lys i loftet, bænke, planter, skærm og stationsnavn
    for (let k = -2; k <= 2; k++) box(new THREE.MeshBasicMaterial({ color: 0xf4fcff }), hx + k * 6.5, y + Hh - 0.05, hz - 1, 4, 0.06, 1.4);
    [-9, 0, 9].forEach((o) => { box(M.white, hx + o, y + 0.25, hz - 2.8, 2.6, 0.5, 0.7); box(gloss(0x5fd3ff), hx + o, y + 0.75, hz - 3.15, 2.6, 0.6, 0.15); col(hx + o, hz - 2.8, 1.3, 0.4, y - 2, y + 3); });
    [-14, 14].forEach((o) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.8, 16), M.white); p.position.set(hx + o, y + 0.4, hz - 4.5); scene.add(p);
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), M.leaf); b.position.set(hx + o, y + 1.3, hz - 4.5); scene.add(b); col(hx + o, hz - 4.5, 0.5, 0.5, y - 2, y + 3); });
    const sg = signMesh(`Station ${st.name}`); sg.scale.setScalar(0.6); sg.position.set(hx + 4, y + 4.6, hz - Wd / 2 + 0.05); scene.add(sg);
    const lg = new THREE.Mesh(new THREE.CircleGeometry(0.8, 28), logo); lg.position.set(hx - 4, y + 4.6, hz - Wd / 2 + 0.06); scene.add(lg);
    // rulletrappe op til gaden for enden af hallen
    const esc = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 2.4), gloss(0xdde8f2, { metalness: 0.6 })); esc.position.set(hx - L / 2 + 3.5, y + 2.2, hz - 3.4); esc.rotation.z = 0.6; scene.add(esc);
    box(gloss(0x9be83a), hx - L / 2 + 3.5, y + 2.7, hz - 4.7, 6.2, 0.15, 0.15).rotation.z = 0.6; box(gloss(0x9be83a), hx - L / 2 + 3.5, y + 2.7, hz - 2.1, 6.2, 0.15, 0.15).rotation.z = 0.6;
    box(new THREE.MeshBasicMaterial({ color: 0xffffff }), hx - L / 2 + 0.6, y + 4.8, hz - 3.4, 0.2, 2.2, 2.6);   // dagslys deroppe
    col(hx - L / 2 + 3.5, hz - 3.4, 3, 1.3, y - 2, y + Hh);
    const bottom = [hx - L / 2 + 7.6, hz - 3.4];
    // et par ventende passagerer
    const people = [];
    [[-6, -1.5, 0xff8ac8], [5, -0.5, 0x9be83a], [11, -1.8, 0xffd21e]].forEach(([o, dz, c]) => { const f = makeFigure(c); f.position.set(hx + o, y + 0.7, hz + dz); f.rotation.y = 0; f.userData.dyn = true; scene.add(f); people.push(f); });
    // toget
    const train = new THREE.Group();
    const bodyMat = gloss(0xf7fbff, { metalness: 0.2 }), band = gloss(0x3fc8ff, { emissive: 0x0a7ad0, emissiveIntensity: 0.5 }), win = gloss(0x0a2a4a, { emissive: 0x5fd3ff, emissiveIntensity: 0.25 });
    for (let k = 0; k < 3; k++) { const car = new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 7, 8, 18), bodyMat); car.rotation.z = Math.PI / 2; car.position.x = (k - 1) * 9.6; train.add(car);
      const b = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.3, 2.66), band); b.position.set((k - 1) * 9.6, -0.35, 0); train.add(b);
      const wv = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.8, 2.62), win); wv.position.set((k - 1) * 9.6, 0.45, 0); train.add(wv); }
    train.position.set(hx - 60, y + 1.2, trackZ); train.userData.dyn = true; scene.add(train);
    buildings.push({ id: `metro-${i}`, name: `Metrostation ${st.name}`, rect, ceil: y + Hh, floorY: y, hidden: false, metro: true });
    undergrounds.push({ rect, y });
    stations.push({ name: st.name, top, bottom, y, hx, hz, trackZ, train, people, rect, phase: i * 7, entrance: [ex, ez] });
  });

  // togets køreplan: kører ind, holder 9 sekunder, kører videre (samme rytme på alle stationer)
  const CYCLE = 26, ARRIVE = 5, STAY = 9;
  const trainX = (s, t) => { const c = (t + s.phase) % CYCLE; if (c < ARRIVE) { const k = c / ARRIVE; return s.hx - 60 + (1 - (1 - k) ** 2) * 60; } if (c < ARRIVE + STAY) return s.hx; const k = (c - ARRIVE - STAY) / (CYCLE - ARRIVE - STAY); return s.hx + k * k * 70; };
  const inStation = (s, t) => { const c = (t + s.phase) % CYCLE; return c >= ARRIVE && c < ARRIVE + STAY; };
  let clockT = 0, dest = {};

  return {
    stations,
    update(dt, t) { clockT = t; for (const s of stations) { s.train.position.x = trainX(s, t); s.people.forEach((f, i) => animateFigure(f, t + i, 0)); } },
    // hvad kan spilleren gøre her? (E og R)
    action(P, go) {
      const fy = P.y - 0.7;
      for (const [i, s] of stations.entries()) {
        if (fy > Y - 3 && Math.hypot(P.x - s.entrance[0], P.z - s.entrance[1]) < 3) return { text: '🚇 E: Gå ned i metroen', run: () => { go([s.bottom[0] + 1, s.y + 0.8, s.bottom[1]], 'Du tog rulletrappen ned i metroen.'); return null; } };
        if (Math.abs(fy - s.y) > 2 || P.x < s.rect.minX || P.x > s.rect.maxX || P.z < s.rect.minZ || P.z > s.rect.maxZ) continue;
        if (Math.hypot(P.x - s.bottom[0], P.z - s.bottom[1]) < 2.6) return { text: '⬆️ E: Gå op til gaden', run: () => { go([s.top[0], Y + 0.8, s.top[1]], `Du kom op ved Station ${s.name}.`); return null; } };
        if (P.z > s.trackZ - 4.2) {
          const others = stations.filter((o) => o !== s), d = others[(dest[i] || 0) % others.length];
          if (!inStation(s, clockT)) return { text: `Vent på toget ... (det kommer om ${Math.ceil((CYCLE - ((clockT + s.phase) % CYCLE) + ARRIVE) % CYCLE)} s)` };
          return { text: `🚇 E: Tag metroen til ${d.name} · R: Vælg en anden station`, more: () => { dest[i] = (dest[i] || 0) + 1; },
            run: () => { go([d.hx + (Math.random() - 0.5) * 6, d.y + 0.8, d.trackZ - 3], `Du er ved Station ${d.name}. Rulletrappen op til gaden er for enden af perronen.`, true);
              d.phase = ((s.phase + clockT) % CYCLE - clockT % CYCLE + CYCLE * 10) % CYCLE; return null; } };
        }
      }
      return null;
    },
  };
}
