// Offentlig transport: to busser der kører en rundtur gennem byen og ud til stranden, og monorail-toget
// der holder ved fire stationer. Spilleren kan hoppe på og af med E.
import * as THREE from 'three';
import { makeFigure } from './character.js';
import { CITY } from './terrain.js';
import { BUS_STOPS, STATIONS, trains, trackPos, TRAIN_PER, CAR_GAP, TRACK_H, blockers } from './city.js';

const Y = CITY.y;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Busruten: midterlinjer i verdenskoordinater, kørt med uret set fra oven. Bussen holder i højre side.
const RAW = [[-75, -100], [145, -100], [145, -150], [-75, -150]];
const LANE = 1.9;
const route = RAW.map((p, i) => {
  const a = RAW[(i + RAW.length - 1) % RAW.length], b = RAW[(i + 1) % RAW.length];
  const d0 = [Math.sign(p[0] - a[0]), Math.sign(p[1] - a[1])], d1 = [Math.sign(b[0] - p[0]), Math.sign(b[1] - p[1])];
  return [p[0] + (-d0[1] - d1[1]) * LANE, p[1] + (d0[0] + d1[0]) * LANE];
});
const segs = []; let LEN = 0;
route.forEach((p, i) => { const q = route[(i + 1) % route.length]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); segs.push({ p, q, l, s0: LEN }); LEN += l; });
function busAt(s) {
  s = ((s % LEN) + LEN) % LEN;
  const g = segs.find((k) => s < k.s0 + k.l) || segs[segs.length - 1];
  const t = (s - g.s0) / g.l;
  return { x: g.p[0] + (g.q[0] - g.p[0]) * t, z: g.p[1] + (g.q[1] - g.p[1]) * t, ang: Math.atan2(g.q[0] - g.p[0], g.q[1] - g.p[1]) };
}
function projectS(x, z) {
  let best = { d: Infinity, s: 0 };
  segs.forEach((g) => {
    const dx = g.q[0] - g.p[0], dz = g.q[1] - g.p[1];
    const t = clamp(((x - g.p[0]) * dx + (z - g.p[1]) * dz) / (g.l * g.l), 0, 1);
    const d = Math.hypot(x - g.p[0] - dx * t, z - g.p[1] - dz * t);
    if (d < best.d) best = { d, s: g.s0 + t * g.l };
  });
  return best.s;
}

function signTex(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 48;
  const g = c.getContext('2d'); g.fillStyle = '#062a4a'; g.fillRect(0, 0, 256, 48);
  g.fillStyle = '#ffb21e'; g.font = '600 30px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 25);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const white = new THREE.MeshPhysicalMaterial({ color: 0xf7fbff, roughness: 0.12, clearcoat: 1 });
const lime = new THREE.MeshPhysicalMaterial({ color: 0x9be83a, emissive: 0x3a7a10, emissiveIntensity: 0.4, roughness: 0.15, clearcoat: 1 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fdcff, roughness: 0, metalness: 0.3, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
const dark = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.4 });
const seatMat = new THREE.MeshPhysicalMaterial({ color: 0x1e8fff, roughness: 0.3 });
const PASSENGER_COLORS = [0xff4fa3, 0xffd21e, 0x37d43a, 0xa45cff, 0xff8a1e, 0x1ee0c8];

function makeBus() {
  const g = new THREE.Group();
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 10), white); lower.position.y = 0.95; lower.castShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.18, 10.02), lime); band.position.y = 1.5;
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.3, 9.8), glass); win.position.y = 2.2;
  const roof = new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 7.4, 6, 16), white); roof.rotation.x = Math.PI / 2; roof.scale.set(1, 1, 0.28); roof.position.y = 2.95; roof.castShadow = true;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 9.8), new THREE.MeshStandardMaterial({ color: 0xdfeaf2 })); floor.position.y = 1.45;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.34), new THREE.MeshBasicMaterial({ map: signTex('Byen ↔ Stranden') })); sign.position.set(0, 2.7, 5.02);
  const sign2 = sign.clone(); sign2.position.set(-1.32, 2.7, 3); sign2.rotation.y = -Math.PI / 2;
  g.add(lower, band, win, roof, floor, sign, sign2);
  [[-1.1, 3.3], [1.1, 3.3], [-1.1, -3.3], [1.1, -3.3]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.2, 8, 20), dark); w.rotation.y = Math.PI / 2; w.position.set(x, 0.55, z); g.add(w); });
  const lm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff6ff, emissiveIntensity: 2 });
  [-0.9, 0.9].forEach((x) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lm); l.position.set(x, 0.95, 5.02); g.add(l); });
  // sæder og passagerer
  for (let k = 0; k < 4; k++) [-0.65, 0.65].forEach((x) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.7), seatMat); s.position.set(x, 1.95, -3 + k * 1.9); g.add(s); });
  [[-0.65, -3], [0.65, -1.1], [-0.65, 0.8], [-0.65, 2.7], [0.65, -3]].forEach(([x, z], i) => {
    if (Math.random() < 0.25) return;
    const f = makeFigure(PASSENGER_COLORS[i % PASSENGER_COLORS.length]); f.scale.setScalar(0.85);
    f.position.set(x, 1.15, z); f.userData.arms.forEach((a) => { a.rotation.x = -0.9; }); g.add(f);
  });
  g.userData.dyn = true;
  return g;
}

export function buildTransit(scene) {
  const stops = BUS_STOPS.map((st) => ({ ...st, s: projectS(st.lane[0], st.lane[1]) })).sort((a, b) => a.s - b.s);
  const buses = [0, 0.5].map((f) => {
    const mesh = makeBus(); scene.add(mesh); blockers.push(mesh);
    const s = (stops[0].s + f * LEN + LEN) % LEN;
    const next = stops.findIndex((st) => st.s > s + 1);
    mesh.rotation.y = busAt(s).ang;
    return { mesh, s, speed: 0, dwell: 0, next: next < 0 ? 0 : next, at: null };
  });
  // to tog, et halvt kredsløb fra hinanden; de kører i samme takt og indhenter aldrig hinanden
  const tl = trains.map((st, i) => { const k = i * 2; st.s = STATIONS[k].s + CAR_GAP; return { st, speed: 0, dwell: 4, next: k, at: k }; });
  // afgangstavler ved stationerne
  const boards = STATIONS.map((S) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: tex }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.15), white); back.position.z = -0.09;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2), white); post.position.y = -1.6;
    const g = new THREE.Group(); g.add(m, back, post);
    const x = S.hall[0] - S.inner[0] * 1.6 + S.along[0] * 5.6, z = S.hall[1] - S.inner[1] * 1.6 + S.along[1] * 5.6;
    g.position.set(x, Y + 2.7, z); g.rotation.y = Math.atan2(S.inner[0], S.inner[1]); scene.add(g);
    return { g: c.getContext('2d'), tex, last: '' };
  });
  let boardT = 0;
  const ride = { kind: null, bus: null, train: null, leave: false };
  const busSeat = new THREE.Vector3(0.65, 1.5, 0.8);
  const tmp = new THREE.Vector3();

  function updateBus(b, dt, player) {
    if (b.dwell > 0) {
      b.dwell -= dt;
      if (b.dwell <= 0) { b.at = null; b.next = (b.next + 1) % stops.length; }
    } else {
      const rem = (stops[b.next].s - b.s + LEN) % LEN;
      let vmax = Math.min(10, Math.sqrt(2 * 2.2 * rem) + 0.6);
      const ahead = busAt(b.s + 7);
      if (ride.bus !== b && Math.hypot(player.position.x - ahead.x, player.position.z - ahead.z) < 3.5) vmax = 0;
      b.speed += clamp(vmax - b.speed, -7 * dt, 3 * dt);
      const ds = Math.min(rem, Math.max(0, b.speed) * dt);
      b.s = (b.s + ds) % LEN;
      if (rem - ds < 0.05) { b.dwell = 7; b.speed = 0; b.at = stops[b.next]; }
    }
    const p = busAt(b.s);
    b.mesh.position.set(p.x, Y + 0.05, p.z);
    let da = p.ang - b.mesh.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
    b.mesh.rotation.y += da * Math.min(1, dt * 3);
    b.mesh.updateMatrixWorld();
    // spilleren skubbes væk fra bussen (når man ikke sidder i den)
    if (ride.bus !== b && !ride.kind) {
      const fx = Math.sin(b.mesh.rotation.y), fz = Math.cos(b.mesh.rotation.y);
      for (const o of [-3.4, 0, 3.4]) {
        const cx = p.x + fx * o, cz = p.z + fz * o, dx = player.position.x - cx, dz = player.position.z - cz, d = Math.hypot(dx, dz);
        if (d < 2.1 && d > 0.01 && player.position.y < Y + 4) { player.position.x = cx + dx / d * 2.1; player.position.z = cz + dz / d * 2.1; }
      }
    }
  }
  function updateTrain(train, dt) {
    if (train.dwell > 0) {
      train.dwell -= dt;
      if (train.dwell <= 0) { train.at = null; train.next = (train.next + 1) % STATIONS.length; }
      return;
    }
    const rem = (STATIONS[train.next].s + CAR_GAP - train.st.s + TRAIN_PER) % TRAIN_PER;
    const vmax = Math.min(15, Math.sqrt(2 * 2 * rem) + 0.6);
    train.speed += clamp(vmax - train.speed, -6 * dt, 2.5 * dt);
    const ds = Math.min(rem, Math.max(0, train.speed) * dt);
    train.st.s = (train.st.s + ds) % TRAIN_PER;
    if (rem - ds < 0.05) { train.dwell = 9; train.speed = 0; train.at = train.next; }
  }
  function etaOf(train, i) {
    if (train.at === i) return 0;
    let s = train.st.s, t = train.dwell > 0 ? train.dwell : 0, k = train.at !== null ? (train.at + 1) % 4 : train.next;
    for (let n = 0; n < 4; n++) {
      const rem = (STATIONS[k].s + CAR_GAP - s + TRAIN_PER) % TRAIN_PER;
      t += rem / 11; s = STATIONS[k].s + CAR_GAP;
      if (k === i) return t;
      t += 9; k = (k + 1) % 4;
    }
    return t;
  }
  const trainEta = (i) => Math.min(...tl.map((tr) => etaOf(tr, i)));
  const trainAt = (i) => tl.find((tr) => tr.at === i);
  function drawBoards(dt) {
    boardT -= dt; if (boardT > 0) return; boardT = 0.5;
    STATIONS.forEach((S, i) => {
      const e = trainEta(i), txt = e < 0.5 ? 'Toget holder her' : `Næste tog: ${Math.ceil(e)} s`;
      const b = boards[i]; if (b.last === txt) return; b.last = txt;
      const g = b.g; g.fillStyle = '#062a4a'; g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#9be83a'; g.font = '600 26px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(`Station ${S.name}`, 128, 40);
      g.fillStyle = '#ffb21e'; g.font = '600 28px "Segoe UI", system-ui, sans-serif'; g.fillText(txt, 128, 92);
      b.tex.needsUpdate = true;
    });
  }
  function getOff(player) {
    if (ride.kind === 'bus') { const st = ride.bus.at; player.position.set(st.walk[0], Y + 0.7, st.walk[1]); }
    else { const st = STATIONS[ride.train.at]; player.position.set(st.ground[0], Y + 0.7, st.ground[1]); }
    const where = ride.kind === 'bus' ? `Du stod af ved ${ride.bus.at.name}.` : `Du stod af ved Station ${STATIONS[ride.train.at].name}.`;
    ride.kind = null; ride.bus = null; ride.train = null; ride.leave = false;
    return where;
  }

  return {
    buses, trains: tl, stops, trainEta,
    riding: () => ride.kind,
    update(dt, t, player, fig) {
      buses.forEach((b) => updateBus(b, dt, player));
      tl.forEach((tr) => updateTrain(tr, dt));
      drawBoards(dt);
      if (ride.kind === 'bus') {
        tmp.copy(busSeat); ride.bus.mesh.localToWorld(tmp);
        player.position.set(tmp.x, tmp.y + 0.7, tmp.z); player.rotation.y = ride.bus.mesh.rotation.y;
        if (ride.leave && ride.bus.at) return getOff(player);
      } else if (ride.kind === 'train') {
        const p = trackPos(ride.train.st.s - CAR_GAP);
        player.position.set(p.x, Y + TRACK_H + 1.6, p.z); player.rotation.y = p.ang;
        if (ride.leave && ride.train.at !== null) return getOff(player);
      }
      fig.visible = ride.kind !== 'train';
      return null;
    },
    // hvad kan spilleren gøre lige nu? { text, run() } eller null
    prompt(player) {
      const P = player.position;
      if (ride.kind === 'bus') {
        if (ride.bus.at) return { text: `E: Stå af ved ${ride.bus.at.name}`, run: () => getOff(player) };
        if (ride.leave) return { text: `Du står af ved ${stops[ride.bus.next].name}` };
        return { text: `E: Stå af ved næste stop (${stops[ride.bus.next].name})`, run: () => { ride.leave = true; return `Du står af ved ${stops[ride.bus.next].name}.`; } };
      }
      if (ride.kind === 'train') {
        const train = ride.train;
        if (train.at !== null) return { text: `E: Stå af ved Station ${STATIONS[train.at].name}`, run: () => getOff(player) };
        if (ride.leave) return { text: `Du står af ved Station ${STATIONS[train.next].name}` };
        return { text: `E: Stå af ved Station ${STATIONS[train.next].name}`, run: () => { ride.leave = true; return `Du står af ved Station ${STATIONS[train.next].name}.`; } };
      }
      for (const b of buses) {
        if (!b.at || Math.hypot(P.x - b.mesh.position.x, P.z - b.mesh.position.z) > 6) continue;
        const nxt = stops[(b.next + 1) % stops.length].name;
        return { text: `E: Hop på bussen (næste stop: ${nxt})`, run: () => { ride.kind = 'bus'; ride.bus = b; ride.leave = false; return 'Du hoppede på bussen. Tryk E for at stå af.'; } };
      }
      for (let i = 0; i < STATIONS.length; i++) {
        const st = STATIONS[i];
        if (Math.hypot(P.x - st.ground[0], P.z - st.ground[1]) > 3.5 && Math.hypot(P.x - st.hall[0], P.z - st.hall[1]) > 5.5) continue;
        const tr = trainAt(i);
        if (tr) return { text: 'E: Tag elevatoren op og hop på toget', run: () => { ride.kind = 'train'; ride.train = tr; ride.leave = false; return `Du sidder i toget fra Station ${st.name}. Tryk E for at stå af.`; } };
        return { text: `Station ${st.name}: toget kommer om ca. ${Math.max(1, Math.round(trainEta(i)))} s` };
      }
      return null;
    },
  };
}
