// NPC'er med et hverdagsliv: de vælger en aktivitet (shoppe, sidde på café, vente på bussen,
// arbejde, jogge i parken, snakke med andre, kigge på springvandet ...), går derhen og laver den.
import * as THREE from 'three';
import { makeFigure, animateFigure } from './character.js';
import { pois, buildings, pushOut, segmentBlocked, LINES, cityLocal, insideBuilding } from './city.js';
import { CITY } from './terrain.js';

const COLORS = [0x37d43a, 0xff8a1e, 0xff4fa3, 0xa45cff, 0xffd21e, 0xff3b3b, 0x1ee0c8, 0x7fe24f, 0xff6fd8, 0x3a7bff, 0xffffff, 0x9be83a];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const TALK = {
  shop: ['Jeg leder efter en ny boble-lampe.', 'Se, de har tilbud i dag!', 'Hmm, den grønne eller den blå?', 'Jeg køber lige lidt frugt.'],
  sit: ['Det er dejligt at sidde i solen.', 'Jeg holder lige en lille pause.', 'Se, hvor glasset glimter!', 'Jeg venter på en ven.'],
  cafe: ['Kakaoen her er den bedste i byen.', 'Jeg nyder en kop kiwi-te.', 'Vil du også have en bolle?'],
  bus: ['Bussen kommer om to minutter.', 'Jeg skal hjem efter arbejde.'],
  wait: ['Jeg venter på bussen.', 'Elevatoren er så langsom i dag!', 'Hvornår kommer den mon?'],
  work: ['Travl dag på kontoret!', 'Jeg skal lige sende en mail.', 'Velkommen, hvad kan jeg hjælpe med?', 'Næste, tak!'],
  look: ['Se fiskene!', 'Vandet er så klart i dag.', 'Jeg elsker lyden af springvandet.', 'Se alle boblerne!'],
  chat: ['... og så sagde hun ...', 'Ha ha, nej da!', 'Har du hørt om den nye mall?', 'Skal vi ses i morgen?'],
  jog: ['Puh, tredje omgang!', 'Løb med, hvis du kan!'],
  stroll: ['Sikke en dejlig dag.', 'Jeg går en tur i det grønne.', 'Har du set frugten ved floden?'],
  picnic: ['Picnic i græsset, det er livet!', 'Vil du have en jordbær?'],
};
const WEIGHTS = { shop: 4, sit: 3, look: 2, wait: 1.5, work: 2, chat: 2, jog: 1 };

// vejnet langs fortovene, til når en lige linje ville gå gennem en bygning
const WALK = LINES.map((L) => L + 5.2);
function routeVia(ax, az, bx, bz) {
  const toLocal = (x, z) => [x - CITY.x, z - CITY.z];
  const [au, av] = toLocal(ax, az), [bu, bv] = toLocal(bx, bz);
  const near = (u, v) => { // nærmeste fortovslinje
    let best = null;
    WALK.forEach((L) => {
      if (!best || Math.abs(u - L) < best.d) best = { d: Math.abs(u - L), p: [L, v], line: ['u', L] };
      if (Math.abs(v - L) < best.d) best = { d: Math.abs(v - L), p: [u, L], line: ['v', L] };
    });
    return best;
  };
  const A = near(au, av), B = near(bu, bv);
  const pts = [A.p];
  if (A.line[0] === B.line[0] && A.line[1] === B.line[1]) { /* samme linje */ }
  else if (A.line[0] !== B.line[0]) pts.push(A.line[0] === 'u' ? [A.line[1], B.line[1]] : [B.line[1], A.line[1]]);
  else { // parallelle linjer: kryds via den tværgående linje tættest på midten
    const mid = A.line[0] === 'u' ? (A.p[1] + B.p[1]) / 2 : (A.p[0] + B.p[0]) / 2;
    const cross = WALK.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
    if (A.line[0] === 'u') pts.push([A.line[1], cross], [B.line[1], cross]); else pts.push([cross, A.line[1]], [cross, B.line[1]]);
  }
  pts.push(B.p);
  return pts.map(([u, v]) => cityLocal(u, v));
}

export function addNPCs(scene, { floorAt, camera, meadowSpots, cityCount }) {
  const bubble = document.getElementById('speech');
  const bById = Object.fromEntries(buildings.map((b) => [b.id, b]));
  const npcs = [];
  const make = (x, z, i, zone) => {
    const root = new THREE.Group();
    const fig = makeFigure(COLORS[i % COLORS.length]);
    const sc = rand(0.85, 1.08); fig.scale.setScalar(sc);
    root.add(fig); root.position.set(x, floorAt(x, z), z); scene.add(root);
    const n = { root, fig, zone, home: [x, z], path: [], state: 'idle', timer: rand(0, 2), poi: null, act: 'stroll', speed: rand(2, 2.8), building: insideBuilding(x, z)?.id || null,
      phase: rand(0, 10), lastPos: [x, z], stuck: 0, line: '' };
    npcs.push(n);
    return n;
  };
  // byens borgere starter forskellige steder
  for (let i = 0; i < cityCount; i++) {
    const p = pick(pois);
    const n = make(p.x + rand(-2, 2), p.z + rand(-2, 2), i, 'city');
    n.building = p.building || null;
  }
  meadowSpots.forEach(([x, , z], i) => make(x, z, i + 3, 'meadow'));

  const jogLoop = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return cityLocal(Math.sin(a) * 12.8, 50 + Math.cos(a) * 12.8); });

  function release(n) { if (n.poi && n.poi.occupied === n) n.poi.occupied = null; n.poi = null; }
  function planTo(n, tx, tz, targetBuilding) {
    const path = [];
    let [cx, cz] = [n.root.position.x, n.root.position.z];
    if (n.building && n.building !== targetBuilding) { const b = bById[n.building]; path.push(b.doorIn, b.doorOut); [cx, cz] = b.doorOut; }
    let end = [tx, tz];
    if (targetBuilding && targetBuilding !== n.building) end = bById[targetBuilding].doorOut;
    if (!(n.building && n.building === targetBuilding) && segmentBlocked(cx, cz, end[0], end[1])) path.push(...routeVia(cx, cz, end[0], end[1]));
    if (targetBuilding && targetBuilding !== n.building) { const b = bById[targetBuilding]; path.push(b.doorOut, b.doorIn); }
    path.push([tx, tz]);
    n.path = path; n.targetBuilding = targetBuilding || null; n.state = 'walk'; n.stuck = 0;
  }
  function choose(n) {
    release(n);
    if (n.zone === 'meadow') {
      if (Math.random() < 0.3) { n.act = 'picnic'; n.state = 'do'; n.timer = rand(8, 20); n.face = rand(0, 6); n.line = pick(TALK.picnic); return; }
      n.act = 'stroll';
      const a = rand(0, 6.28), r = rand(6, 25);
      planTo(n, n.home[0] + Math.cos(a) * r, n.home[1] + Math.sin(a) * r, null);
      n.line = pick(TALK.stroll); return;
    }
    // vælg en aktivitetstype efter vægt, og så et ledigt sted af den type
    const types = Object.keys(WEIGHTS), total = types.reduce((s, t) => s + WEIGHTS[t], 0);
    let r = Math.random() * total, type = types[0];
    for (const t of types) { r -= WEIGHTS[t]; if (r <= 0) { type = t; break; } }
    if (type === 'jog') {
      n.act = 'jog'; n.line = pick(TALK.jog);
      const k0 = Math.floor(rand(0, 12)), laps = [];
      for (let k = 0; k < 24; k++) laps.push(jogLoop[(k0 + k) % 12]);
      planTo(n, ...jogLoop[k0], null);
      n.path.push(...laps); n.state = 'walk'; return;
    }
    const free = pois.filter((p) => p.type === type && !p.occupied);
    if (!free.length) { n.state = 'do'; n.act = 'look'; n.timer = 2; n.face = n.root.rotation.y; return; }
    // foretræk steder i nærheden
    free.sort((a, b) => Math.hypot(a.x - n.root.position.x, a.z - n.root.position.z) - Math.hypot(b.x - n.root.position.x, b.z - n.root.position.z));
    const p = free[Math.floor(Math.random() * Math.min(free.length, 6))];
    p.occupied = n; n.poi = p; n.act = type;
    planTo(n, p.x, p.z, p.building || null);
    const where = p.place;
    n.line = `Jeg er på vej til ${where}.`;
  }
  const tmp = new THREE.Vector3();
  return (dt, t, player) => {
    let talker = null, td = 4.5;
    for (const n of npcs) {
      const p = n.root.position;
      const dPlayer = Math.hypot(player.position.x - p.x, player.position.z - p.z);
      if (dPlayer < td) { td = dPlayer; talker = n; }
      let moving = false, pose = 'stand';
      if (n.state === 'idle') { n.timer -= dt; if (n.timer <= 0) choose(n); }
      else if (n.state === 'walk') {
        if (dPlayer < 2.2 && n.act !== 'jog') { // stop op og hils
          const ang = Math.atan2(player.position.x - p.x, player.position.z - p.z);
          let d = ang - n.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); n.root.rotation.y += d * Math.min(1, dt * 6);
        } else {
          const [tx, tz] = n.path[0];
          const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
          const sp = n.act === 'jog' ? 5.5 : n.speed;
          const last = n.path.length === 1, seatGoal = last && n.poi?.seat;
          if (d < (seatGoal ? 1.6 : last ? 0.6 : 0.9)) {
            n.path.shift();
            if (n.targetBuilding && n.path.length <= 1) n.building = n.targetBuilding;
            if (!n.targetBuilding && n.building && !insideBuilding(p.x, p.z)) n.building = null;
            if (!n.path.length) {
              if (n.act === 'jog' || n.act === 'stroll') { n.state = 'idle'; n.timer = rand(1, 4); }
              else { n.state = 'do'; n.timer = rand(8, 25); n.face = n.poi ? n.poi.face : n.root.rotation.y; n.line = pick(TALK[n.poi?.lines || n.act] || TALK.sit); if (n.poi?.seat) p.set(n.poi.x, p.y, n.poi.z); }
            }
          } else {
            p.x += (dx / d) * sp * dt; p.z += (dz / d) * sp * dt;
            let da = Math.atan2(dx, dz) - n.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); n.root.rotation.y += da * Math.min(1, dt * 6);
            moving = true;
            // sidder fast? prøv en anden aktivitet
            n.stuck += dt;
            if (n.stuck > 2) { const mv = Math.hypot(p.x - n.lastPos[0], p.z - n.lastPos[1]); if (mv < 0.5) { if (dPlayer > 30 && n.path.length) { p.x = n.path[0][0]; p.z = n.path[0][1]; } else choose(n); } n.stuck = 0; n.lastPos = [p.x, p.z]; }
          }
        }
      } else if (n.state === 'do') {
        n.timer -= dt;
        let d = n.face - n.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); n.root.rotation.y += d * Math.min(1, dt * 5);
        pose = n.act === 'picnic' || (n.poi && n.poi.seat) ? 'sit' : n.act;
        if (dPlayer < 3 && n.act !== 'work' && pose !== 'sit') { // kig på spilleren
          const ang = Math.atan2(player.position.x - p.x, player.position.z - p.z);
          let e = ang - n.root.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); n.root.rotation.y += e * Math.min(1, dt * 4);
        }
        if (n.timer <= 0) { n.state = 'idle'; n.timer = rand(0.5, 2); }
      }
      if (!(n.state === 'do' && n.poi?.seat)) pushOut(p, 0.45);
      // skub spilleren blidt væk
      if (dPlayer < 1.2 && dPlayer > 0.001) { const k = (1.2 - dPlayer) / dPlayer; player.position.x += (player.position.x - p.x) * k; player.position.z += (player.position.z - p.z) * k; }
      p.y = floorAt(p.x, p.z);
      n.root.visible = dPlayer < 95;
      if (!n.root.visible) continue;
      // positurer
      const tt = t + n.phase;
      animateFigure(n.fig, tt, moving ? (n.act === 'jog' ? 6 : n.speed) : 0);
      const { arms, head } = n.fig.userData;
      if (pose === 'sit') { n.fig.position.y = -0.38; arms[0].rotation.x = arms[1].rotation.x = -0.9; }
      else if (pose === 'shop') { arms[1].rotation.x = -1.2 - Math.max(0, Math.sin(tt * 1.5)) * 0.6; head.rotation.x = 0.25; }
      else if (pose === 'work') { n.fig.position.y = -0.38; arms[0].rotation.x = -1.1 + Math.sin(tt * 12) * 0.08; arms[1].rotation.x = -1.1 + Math.cos(tt * 12) * 0.08; }
      else if (pose === 'chat') { head.rotation.z = Math.sin(tt * 3) * 0.12; arms[0].rotation.x = -0.4 - Math.max(0, Math.sin(tt * 2)) * 0.6; }
      else if (pose === 'look') { head.rotation.x = 0.15; }
      else if (pose === 'wait') { head.rotation.y = Math.sin(tt * 0.5) * 0.6; }
      if (pose !== 'shop' && pose !== 'look') head.rotation.x = 0;
      if (pose !== 'chat') head.rotation.z = 0;
      if (pose !== 'wait') head.rotation.y = 0;
    }
    if (talker) {
      tmp.copy(talker.root.position); tmp.y += 2.6; tmp.project(camera);
      if (tmp.z < 1) {
        bubble.textContent = talker.line;
        bubble.style.left = `${(tmp.x * 0.5 + 0.5) * window.innerWidth}px`;
        bubble.style.top = `${(-tmp.y * 0.5 + 0.5) * window.innerHeight}px`;
        bubble.classList.add('show');
        return;
      }
    }
    bubble.classList.remove('show');
  };
}
