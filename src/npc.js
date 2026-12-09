// NPC'er med et hverdagsliv: de shopper, køber kakao og spiser på caféen eller i food courten, kigger i telefonen,
// mødes og snakker, arbejder, ser tv, laver mad og spiller i lejlighederne, og bader og slapper af på stranden.
import * as THREE from 'three';
import { makeFigure, animateFigure, holdItem } from './character.js';
import { pois, buildings, pushOut, segmentBlocked, LINES, cityLocal, insideBuilding, places, flowerBeds } from './city.js';
import { weather } from './weather.js';
import { beachPois } from './beach.js';
import { CITY, WATER_Y, groundAt, PIER } from './terrain.js';

const COLORS = [0x37d43a, 0xff8a1e, 0xff4fa3, 0xa45cff, 0xffd21e, 0xff3b3b, 0x1ee0c8, 0x7fe24f, 0xff6fd8, 0x3a7bff, 0xffffff, 0x9be83a];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const TALK = {
  shop: ['Jeg leder efter en ny boble-lampe.', 'Se, de har tilbud i dag!', 'Hmm, den grønne eller den blå?', 'Jeg kigger bare.'],
  sit: ['Det er dejligt at sidde i solen.', 'Jeg holder lige en lille pause.', 'Se, hvor glasset glimter!', 'Jeg venter på en ven.'],
  cafe: ['Kakaoen her er den bedste i byen.', 'Jeg nyder en kop kiwi-te.', 'Det er hyggeligt her.'],
  bus: ['Bussen kommer snart.', 'Jeg tager bussen ud til stranden!', 'Jeg skal hjem efter arbejde.'],
  wait: ['Jeg venter på bussen.', 'Toget kommer om lidt.', 'Elevatoren er så langsom i dag!', 'Hvornår kommer den mon?'],
  work: ['Travl dag på kontoret!', 'Jeg skal lige sende en mail.', 'Velkommen, hvad kan jeg hjælpe med?', 'Næste, tak!'],
  look: ['Se fiskene!', 'Vandet er så klart i dag.', 'Jeg elsker lyden af springvandet.', 'Se alle boblerne!'],
  chat: ['... og så sagde hun ...', 'Ha ha, nej da!', 'Har du hørt om den nye mall?', 'Skal vi ses i morgen?', 'Skal vi tage bussen til stranden?', 'Har du set mit nye billede?'],
  jog: ['Puh, tredje omgang!', 'Løb med, hvis du kan!'],
  stroll: ['Sikke en dejlig dag.', 'Jeg går en tur i det grønne.', 'Har du set frugten ved floden?'],
  picnic: ['Picnic i græsset, det er livet!', 'Vil du have en jordbær?'],
  phone: ['Hov, en ny besked!', 'Jeg tjekker lige vejret.', 'Ha ha, se den her video!', 'Jeg skriver lige til min mor.', 'Hvor er mit kort nu?'],
  order: { cup: ['En kakao, tak!', 'En kiwi-te med is, tak.'], food: ['Jeg tager en muffin, tak.', 'Et æble, tak!'], ice: ['En jordbæris, tak!', 'To kugler, tak!'] },
  eat: { cup: ['Mmm, kakaoen er perfekt.', 'Varm og sød, lige som jeg kan lide den.'], food: ['Mmm, det smager godt!', 'Nam!'], ice: ['Isen smelter, skynd dig!', 'Den her is er lækker!'] },
  tv: ['Det her program er så sjovt.', 'Ssh, nu kommer det bedste!'], cook: ['Jeg laver pandekager!', 'Det dufter godt, ikke?'], sleep: ['Zzz ...', 'Zzz ... frugt ... zzz'],
  game: ['Jeg er næsten på næste bane!', 'Ja! Ny rekord!'], arcade: ['Kun én mønt til!', 'Se min score!'], homeEat: ['Aftensmaden er klar!', 'Send lige saltet.'],
  staff: ['Værsgo!', 'Det bliver 20 kroner.', 'Den er lige lavet!', 'Hvad må det være?', 'Tak for i dag!'],
  garden: ['Blomsterne skal have vand.', 'Jeg passer parken hver dag.', 'Se, hvor flot bedet er blevet!'], sweep: ['Pladsen skal være pæn.', 'Jeg fejer lige her.'],
  night: ['Godnat!', 'Det er sent, jeg går hjem.', 'Se stjernerne!'],
  rain: ['Puh, det regner!', 'Godt jeg har min paraply med.', 'Regnen får alt til at glimte.'],
  lounge: ['Ah, solen er skøn.', 'Jeg kunne ligge her hele dagen.', 'Husk solcreme!'], swim: ['Vandet er dejligt!', 'Se, en fisk!', 'Kom ud og bad!'],
  beachLook: ['Se vindmøllerne!', 'Hvor er vandet klart!', 'Der er en regnbue derude!', 'Jeg kan se vandmænd!'],
};
const CITY_W = { shop: 2.5, sit: 2, look: 1.5, wait: 1, work: 2, chat: 1.5, meet: 2.5, phone: 1.5, eat: 3, home: 3, visit: 2, jog: 1 };
const RAIN_W = { sit: 0.3, look: 0.3, jog: 0, chat: 0.5, meet: 0.5, home: 2, visit: 2, eat: 1.5, shop: 1.5 };
const BEACH_W = { lounge: 3, swim: 3, look: 2, stroll: 2, phone: 1, meet: 1 };
const weighted = (W) => { const ks = Object.keys(W); let r = Math.random() * ks.reduce((s, k) => s + W[k], 0); for (const k of ks) { r -= W[k]; if (r <= 0) return k; } return ks[0]; };

// vejnet langs fortovene, til når en lige linje ville gå gennem en bygning
const WALK = LINES.map((L) => L + 4.5);  // tæt på kantstenen, uden om lygtepæle og træer
function routeVia(ax, az, bx, bz) {
  const toLocal = (x, z) => [x - CITY.x, z - CITY.z];
  const [au, av] = toLocal(ax, az), [bu, bv] = toLocal(bx, bz);
  const near = (u, v) => {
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
  else {
    const mid = A.line[0] === 'u' ? (A.p[1] + B.p[1]) / 2 : (A.p[0] + B.p[0]) / 2;
    const cross = WALK.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
    if (A.line[0] === 'u') pts.push([A.line[1], cross], [B.line[1], cross]); else pts.push([cross, A.line[1]], [cross, B.line[1]]);
  }
  pts.push(B.p);
  return pts.map(([u, v]) => cityLocal(u, v));
}

export function addNPCs(scene, { floorAt, camera, meadowSpots, cityCount, beachCount = 14 }) {
  const bubble = document.getElementById('speech');
  const bById = Object.fromEntries(buildings.map((b) => [b.id, b]));
  // samtalepladser hører sammen to og to
  const chats = pois.filter((p) => p.type === 'chat' && p.pair);
  for (let i = 0; i + 1 < chats.length; i += 2) { chats[i].partner = chats[i + 1]; chats[i + 1].partner = chats[i]; }
  // molen nås via land
  beachPois.forEach((p) => { if (p.place === 'molen') p.via = [[156, PIER.z], [PIER.x1 - 4, PIER.z]]; });
  const npcs = [];
  const make = (x, z, i, zone) => {
    const root = new THREE.Group();
    const fig = makeFigure(COLORS[i % COLORS.length]);
    const sc = rand(0.85, 1.08); fig.scale.setScalar(sc);
    root.add(fig); root.position.set(x, floorAt(x, z), z); scene.add(root);
    const n = { root, fig, zone, home: [x, z], path: [], state: 'idle', timer: rand(0, 3), poi: null, act: 'stroll', speed: rand(2, 2.8), building: insideBuilding(x, z)?.id || null,
      phase: rand(0, 10), lastPos: [x, z], stuck: 0, line: '', carry: null, shown: null, phoneWalk: false, viaOut: null, after: null, mate: null, sc, homeAt: null, umb: false };
    npcs.push(n);
    return n;
  };
  // alle har et hjem: en af lejlighederne i stueetagen i Boblehusene, eller en bolig oppe i husene
  const aptB = bById.apt;
  const homeDoors = [...places.filter((pl) => pl.kind === 'home'), { name: 'Boblehusene', kind: 'home', line: 'Jeg går hjem.', door: aptB.doorOut }];
  for (let i = 0; i < cityCount; i++) {
    const p = pick(pois.filter((q) => q.type !== 'home' && q.type !== 'staff'));
    const n = make(p.x + rand(-2, 2), p.z + rand(-2, 2), i, 'city');
    n.building = p.building || null;
    n.homeAt = i % 4 === 0 ? 'apt' : homeDoors[i % homeDoors.length];
  }
  // personale bag diskene
  pois.filter((p) => p.type === 'staff').forEach((p, i) => {
    const n = make(p.x, p.z, i + 7, 'staff');
    n.building = p.building || null; n.poi = p; p.occupied = n; n.state = 'do'; n.act = 'staff'; n.face = p.face; n.timer = Infinity; n.line = 'Hej! Hvad må det være?';
    n.root.rotation.y = p.face;
  });
  // parkpassere (i grønt) og en gadefejer på pladsen
  for (let i = 0; i < 4; i++) {
    const [x, z] = i < 3 ? flowerBeds[i] : cityLocal(0, 6);
    const n = make(x + 2.5, z, i === 3 ? 1 : 0, 'garden'); n.sweeper = i === 3;
  }
  meadowSpots.forEach(([x, , z], i) => make(x, z, i + 3, 'meadow'));
  for (let i = 0; i < beachCount; i++) make(rand(158, 176), rand(-200, 30), i + 5, 'beach');

  const jogLoop = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return cityLocal(Math.sin(a) * 12.8, 50 + Math.cos(a) * 12.8); });

  function release(n) { if (n.poi && n.poi.occupied === n) n.poi.occupied = null; n.poi = null; }
  function planTo(n, tx, tz, targetBuilding, via) {
    const path = [];
    if (n.viaOut) { path.push(...n.viaOut); n.viaOut = null; }
    let [cx, cz] = path.length ? path[path.length - 1] : [n.root.position.x, n.root.position.z];
    if (n.building && n.building !== targetBuilding) { const b = bById[n.building]; path.push(b.doorIn, b.doorOut); [cx, cz] = b.doorOut; }
    let end = via ? via[0] : [tx, tz];
    if (targetBuilding && targetBuilding !== n.building) end = bById[targetBuilding].doorOut;
    if (n.zone === 'city' && !(n.building && n.building === targetBuilding) && segmentBlocked(cx, cz, end[0], end[1])) path.push(...routeVia(cx, cz, end[0], end[1]));
    if (targetBuilding && targetBuilding !== n.building) { const b = bById[targetBuilding]; path.push(b.doorOut, b.doorIn); }
    if (via) path.push(...via);
    path.push([tx, tz]);
    n.path = path; n.targetBuilding = targetBuilding || null; n.state = 'walk'; n.stuck = 0;
    n.phoneWalk = n.act !== 'jog' && Math.random() < 0.22;
  }
  const goPoi = (n, p, act, line) => {
    p.occupied = n; n.poi = p; n.act = act;
    // til en stol eller bænk: gå hen foran den først, og sæt dig så
    const via = p.seat ? [...(p.via || []), [p.x + Math.sin(p.face) * 1.1, p.z + Math.cos(p.face) * 1.1]] : p.via;
    planTo(n, p.x, p.z, p.building || null, via); n.line = line || `Jeg er på vej til ${p.place}.`;
  };
  function goAway(n, pl, time) { // gå ind ad en dør og vær væk et stykke tid
    n.act = 'away'; n.awayTime = time; n.line = pl.line;
    planTo(n, pl.door[0], pl.door[1], pl.building || null);
  }
  const nearest = (list, n, k = 6) => {
    const P = n.root.position;
    list.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    return list[Math.floor(Math.random() * Math.min(list.length, k))];
  };
  const doHere = (n, act, time, line, face = n.root.rotation.y) => { n.act = act; n.state = 'do'; n.timer = time; n.face = face; n.line = line; };
  const free = (n) => n.zone !== 'meadow' && !n.mate && (n.state === 'idle' || (n.state === 'do' && n.act === 'phone' && !n.poi));

  function meet(n) { // find en at snakke med i nærheden, og mødes på midten
    const P = n.root.position;
    const other = npcs.find((o) => o !== n && free(o) && o.zone === n.zone && !o.building && Math.hypot(o.root.position.x - P.x, o.root.position.z - P.z) < 30
      && !(n.zone === 'city' && segmentBlocked(P.x, P.z, o.root.position.x, o.root.position.z)));
    if (!other || n.building) return false;
    const O = other.root.position, d = Math.hypot(O.x - P.x, O.z - P.z) || 1, ux = (O.x - P.x) / d, uz = (O.z - P.z) / d;
    const m = new THREE.Vector3((P.x + O.x) / 2, 0, (P.z + O.z) / 2); pushOut(m, 1.4);
    release(other); other.after = null;
    const line = pick(TALK.chat);
    [[n, -1, other], [other, 1, n]].forEach(([a, s, b]) => {
      a.act = 'chat'; a.mate = b; a.carry = null;
      planTo(a, m.x + ux * s * 0.75, m.z + uz * s * 0.75, null);
      a.face = Math.atan2(-ux * s, -uz * s); a.line = a === n ? line : pick(TALK.chat);
    });
    return true;
  }
  function eat(n) {
    const c = pois.filter((p) => p.counter && !p.occupied);
    if (!c.length) return false;
    const p = nearest(c, n, 4);
    goPoi(n, p, 'order');
    const item = p.counter.item === 'food' && p.place === 'caféen' && Math.random() < 0.5 ? 'cup' : p.counter.item;
    n.after = () => { // betalt: tag tingen og find en plads at spise
      n.carry = item;
      const seats = pois.filter((q) => q.seat && q.group === p.counter.group && !q.occupied);
      release(n);
      if (seats.length) { const s = nearest(seats, n, 3); goPoi(n, s, 'eating', pick(TALK.eat[item])); }
      else doHere(n, 'eating', rand(6, 10), pick(TALK.eat[item]));
      n.after = () => { n.carry = null; };
    };
    n.orderLine = pick(TALK.order[item]);
    return true;
  }
  function choose(n) {
    release(n); n.mate = null; n.after = null;
    if (n.zone === 'garden') { // parkpasser: vand blomsterbedene, eller fej pladsen
      if (n.sweeper) { const a = rand(0, 6.28), r = rand(3, 13); n.act = 'sweepWalk'; planTo(n, ...cityLocal(Math.sin(a) * r, 2 + Math.cos(a) * r * 0.6), null); n.carry = 'broom'; n.line = pick(TALK.sweep); n.phoneWalk = false; return; }
      const [bx, bz] = pick(flowerBeds), a = rand(0, 6.28);
      n.act = 'gardenWalk'; n.carry = 'can'; n.face = Math.atan2(-Math.cos(a), -Math.sin(a));
      planTo(n, bx + Math.cos(a) * 2.3, bz + Math.sin(a) * 2.3, null); n.phoneWalk = false; n.line = pick(TALK.garden); return;
    }
    if (n.zone === 'meadow' && weather.night > 0.6 && Math.random() < 0.8) { n.act = 'away'; n.state = 'away'; n.timer = rand(80, 160); n.root.visible = false; return; }
    if (n.zone === 'meadow') {
      if (Math.random() < 0.3) { doHere(n, 'picnic', rand(8, 20), pick(TALK.picnic), rand(0, 6)); return; }
      if (Math.random() < 0.2) { doHere(n, 'phone', rand(5, 10), pick(TALK.phone)); return; }
      n.act = 'stroll';
      const a = rand(0, 6.28), r = rand(6, 25);
      planTo(n, n.home[0] + Math.cos(a) * r, n.home[1] + Math.sin(a) * r, null);
      n.line = pick(TALK.stroll); return;
    }
    let W = n.zone === 'beach' ? BEACH_W : CITY_W;
    if (weather.rain > 0.5 && n.zone === 'city') W = Object.fromEntries(Object.entries(CITY_W).map(([k, v]) => [k, v * (RAIN_W[k] ?? 1)]));
    const night = weather.night > 0.6;
    if (night && n.zone === 'city') W = { home: 14, visit: 0.4, eat: 0.4, phone: 0.3, meet: 0.3, sit: 0.2 };
    if (night && n.zone === 'beach' && Math.random() < 0.8) { n.act = 'away'; n.state = 'away'; n.timer = rand(80, 160); n.root.visible = false; return; }
    const type = weighted(W);
    if (type === 'visit') { goAway(n, pick(places.filter((pl) => pl.kind === 'visit')), rand(15, 40)); return; }
    if (type === 'home' && n.homeAt && n.homeAt !== 'apt') { goAway(n, n.homeAt, night ? rand(90, 180) : rand(20, 50)); if (night) n.line = pick(TALK.night); return; }
    if (type === 'meet' && meet(n)) return;
    if (type === 'eat' && eat(n)) return;
    if (type === 'phone' || type === 'meet' || type === 'eat') {
      const seats = n.building ? [] : pois.filter((p) => p.type === 'sit' && !p.occupied && !p.building);
      if (n.zone === 'city' && seats.length && Math.random() < 0.5) { goPoi(n, nearest(seats, n, 3), 'phone'); n.line = pick(TALK.phone); return; }
      doHere(n, 'phone', rand(6, 14), pick(TALK.phone)); return;
    }
    if (type === 'jog') {
      n.act = 'jog'; n.line = pick(TALK.jog);
      const k0 = Math.floor(rand(0, 12)), laps = [];
      for (let k = 0; k < 24; k++) laps.push(jogLoop[(k0 + k) % 12]);
      planTo(n, ...jogLoop[k0], null);
      n.path.push(...laps); n.state = 'walk'; n.phoneWalk = false; return;
    }
    if (type === 'stroll') {
      n.act = 'stroll'; planTo(n, rand(158, 178), rand(-210, 35), null); n.line = pick(TALK.stroll); return;
    }
    const list = (n.zone === 'beach' ? beachPois : pois).filter((p) => p.type === type && !p.occupied && !(weather.rain > 0.5 && p.type === 'sit' && !p.building && !(p.place || '').startsWith('st')));
    if (!list.length) { doHere(n, 'phone', 4, pick(TALK.phone)); return; }
    const p = nearest(list, n);
    if (type === 'home') { goPoi(n, p, p.act, 'Jeg går hjem.'); if (p.act === 'eat') n.carry = 'food'; return; }
    goPoi(n, p, type);
    if (type === 'chat' && p.partner && !p.partner.occupied) { // hent en ven til den anden plads
      const P = n.root.position;
      const mate = npcs.find((o) => o !== n && o.zone === 'city' && free(o) && !o.building && Math.hypot(o.root.position.x - P.x, o.root.position.z - P.z) < 40);
      if (mate) { release(mate); goPoi(mate, p.partner, 'chat'); mate.line = pick(TALK.chat); n.mate = mate; mate.mate = n; }
    }
  }
  function arrive(n) {
    const p = n.root.position;
    if (n.act === 'jog' || n.act === 'stroll') { n.state = 'idle'; n.timer = rand(1, 4); return; }
    if (n.act === 'away') { n.state = 'away'; n.timer = n.awayTime; n.root.visible = false; return; }
    if (n.act === 'gardenWalk') { n.act = 'water'; n.state = 'do'; n.timer = rand(5, 9); return; }
    if (n.act === 'sweepWalk') { n.act = 'sweep'; n.state = 'do'; n.timer = rand(4, 8); n.face = n.root.rotation.y; return; }
    n.state = 'do';
    n.timer = n.act === 'order' ? rand(2.5, 4) : n.act === 'sleep' ? rand(20, 35) : rand(8, 22);
    if (n.act === 'chat' && n.mate) n.timer = rand(12, 18);
    if (n.poi) { n.face = n.poi.face; if (n.poi.via) n.viaOut = n.poi.via.slice().reverse(); }
    const P = n.poi;
    const key = n.act === 'eat' ? 'homeEat' : n.act === 'look' && n.zone === 'beach' ? 'beachLook' : n.act;
    if (n.act === 'order') n.line = n.orderLine;
    else if (n.act === 'eating') n.line = pick(TALK.eat[n.carry] || TALK.eat.food);
    else if (n.act !== 'chat') n.line = pick(TALK[P?.lines] || TALK[key] || TALK.sit);
    if (P?.seat) p.set(P.x, p.y, P.z);
  }
  const swimmingAt = (p) => groundAt(p.x, p.z) < WATER_Y - 0.9;
  const tmp = new THREE.Vector3();
  const update = (dt, t, player) => {
    let talker = null, td = 4.5;
    for (const n of npcs) {
      const p = n.root.position;
      const dPlayer = Math.hypot(player.position.x - p.x, player.position.z - p.z);
      if (dPlayer < td) { td = dPlayer; talker = n; }
      let moving = false, pose = 'stand';
      if (n.state === 'away') { // inde i en bygning: usynlig, kommer ud igen ad døren
        n.timer -= dt;
        if (n.timer <= 0) { n.state = 'idle'; n.timer = rand(0.5, 2); n.root.rotation.y += Math.PI; n.line = pick(TALK.stroll); }
        else { n.root.visible = false; continue; }
      }
      if (n.state === 'idle') { n.timer -= dt; if (n.timer <= 0) choose(n); }
      else if (n.state === 'walk') {
        if (dPlayer < 2.2 && n.act !== 'jog') { // stop op og hils
          const ang = Math.atan2(player.position.x - p.x, player.position.z - p.z);
          let d = ang - n.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); n.root.rotation.y += d * Math.min(1, dt * 6);
        } else {
          const [tx, tz] = n.path[0];
          const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
          const sp = (n.act === 'jog' ? 5.5 : n.speed) * (n.phoneWalk ? 0.7 : 1) * (p.y < WATER_Y - 0.5 ? 0.5 : 1);
          const last = n.path.length === 1, seatGoal = last && n.poi?.seat;
          if (d < (seatGoal ? 1.6 : last ? 0.6 : 0.9)) {
            n.path.shift();
            if (n.targetBuilding && n.path.length <= 1 + (n.poi?.via?.length || 0)) n.building = n.targetBuilding;
            if (!n.targetBuilding && n.building && !insideBuilding(p.x, p.z)) n.building = null;
            if (!n.path.length) arrive(n);
          } else {
            p.x += (dx / d) * sp * dt; p.z += (dz / d) * sp * dt;
            let da = Math.atan2(dx, dz) - n.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); n.root.rotation.y += da * Math.min(1, dt * 6);
            moving = true;
            n.stuck += dt;
            if (n.stuck > 2) { const mv = Math.hypot(p.x - n.lastPos[0], p.z - n.lastPos[1]); if (mv < 0.5) { if (dPlayer > 30 && n.path.length) { p.x = n.path[0][0]; p.z = n.path[0][1]; } else { n.viaOut = null; choose(n); } } n.stuck = 0; n.lastPos = [p.x, p.z]; }
          }
        }
      } else if (n.state === 'do') {
        n.timer -= dt;
        if (n.act === 'chat' && n.mate && n.mate.state === 'walk') n.timer = Math.max(n.timer, 3); // vent på vennen
        let d = n.face - n.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); n.root.rotation.y += d * Math.min(1, dt * 5);
        const seated = n.poi && n.poi.seat;
        pose = n.poi?.lie ? 'lie' : n.act === 'picnic' || (seated && !['game'].includes(n.act)) ? 'sit' : n.act;
        if (seated && n.act === 'game') pose = 'game';
        if (n.act === 'staff') { pose = Math.sin(t * 0.7 + n.phase) > 0.2 || dPlayer < 3.5 ? 'serve' : 'cook'; if (dPlayer > 5 && Math.random() < dt * 0.05) n.line = pick(TALK.staff); }
        if (dPlayer < 3 && !['work', 'cook', 'arcade', 'order', 'staff'].includes(n.act) && !seated && pose !== 'sit') {
          const ang = Math.atan2(player.position.x - p.x, player.position.z - p.z);
          let e = ang - n.root.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); n.root.rotation.y += e * Math.min(1, dt * 4);
        }
        if (n.timer <= 0) {
          if (n.mate) { const m = n.mate; n.mate = null; if (m.mate === n) { m.mate = null; m.timer = Math.min(m.timer, rand(0.5, 2)); } }
          const after = n.after; n.after = null;
          if (after) after(); else { n.state = 'idle'; n.timer = rand(0.5, 2); n.carry = null; }
        }
      }
      if (!(n.state === 'do' && n.poi?.seat) && n.zone !== 'staff') pushOut(p, 0.45);
      if (dPlayer < 1.2 && dPlayer > 0.001 && !player.userData.riding && Math.abs(player.position.y - 0.7 - p.y) < 1.5) { const k = (1.2 - dPlayer) / dPlayer; player.position.x += (player.position.x - p.x) * k; player.position.z += (player.position.z - p.z) * k; }
      p.y = n.zone === 'staff' && n.poi?.y !== undefined ? n.poi.y : floorAt(p.x, p.z);
      n.root.visible = dPlayer < 95;
      if (!n.root.visible) continue;
      // ting i hånden
      const want = (n.state === 'do' && n.act === 'phone') || (n.state === 'walk' && n.phoneWalk) ? 'phone' : n.carry;
      if (want !== n.shown) { holdItem(n.fig, want); n.shown = want; }
      const umb = weather.rain > 0.3 && !n.building && !swimmingAt(p) && n.zone !== 'staff' && !(n.state === 'do' && n.poi?.lie);
      if (umb !== n.umb) { n.fig.userData.umbrella.visible = umb; n.umb = umb; if (umb && n.state !== 'do') n.line = pick(TALK.rain); }
      // positurer
      const tt = t + n.phase, fig = n.fig;
      const swimming = swimmingAt(p);
      animateFigure(fig, tt, moving && !swimming ? (n.act === 'jog' ? 6 : n.speed) : 0);
      const { arms, head } = fig.userData;
      fig.rotation.x = 0; fig.rotation.y = 0; fig.position.z = 0; fig.scale.y = n.sc; head.rotation.set(0, 0, 0);
      if (swimming) { arms[0].rotation.x = Math.sin(tt * 3) * 2.4; arms[1].rotation.x = Math.sin(tt * 3 + Math.PI) * 2.4; fig.position.y = Math.sin(tt * 2) * 0.05; }
      else if (pose === 'lie') { fig.rotation.x = -1.35; fig.position.set(0, n.poi.lieH || 0.6, 0.85); arms[0].rotation.x = arms[1].rotation.x = 0.3; }
      else if (pose === 'sit') { fig.position.y = n.poi?.sh !== undefined ? n.poi.sh - 0.1 : -0.3; fig.scale.y = n.sc * 0.9; arms[0].rotation.x = arms[1].rotation.x = -0.7; }
      else if (pose === 'serve') { arms[0].rotation.x = -0.6; arms[1].rotation.x = -1.4 + Math.sin(tt * 3) * 0.2; head.rotation.z = Math.sin(tt * 2) * 0.08; }
      else if (pose === 'shop' || pose === 'order') { arms[1].rotation.x = -1.2 - Math.max(0, Math.sin(tt * 1.5)) * 0.6; head.rotation.x = 0.25; }
      else if (pose === 'work') { fig.position.y = n.poi?.sh !== undefined ? n.poi.sh - 0.1 : -0.38; arms[0].rotation.x = -1.1 + Math.sin(tt * 12) * 0.08; arms[1].rotation.x = -1.1 + Math.cos(tt * 12) * 0.08; }
      else if (pose === 'chat') { head.rotation.z = Math.sin(tt * 3) * 0.12; arms[0].rotation.x = -0.4 - Math.max(0, Math.sin(tt * 2)) * 0.6; }
      else if (pose === 'look' || pose === 'tv') head.rotation.x = 0.15;
      else if (pose === 'wait') head.rotation.y = Math.sin(tt * 0.5) * 0.6;
      else if (pose === 'water') { arms[1].rotation.x = -1.1; arms[1].rotation.z = 0.25; head.rotation.x = 0.35; n.fig.userData.items.can.rotation.x = 0.5 + Math.sin(tt * 2) * 0.15; }
      else if (pose === 'sweep') { arms[0].rotation.x = arms[1].rotation.x = -0.5 + Math.sin(tt * 4) * 0.4; fig.rotation.y = Math.sin(tt * 4) * 0.25; head.rotation.x = 0.3; }
      else if (pose === 'cook') { arms[1].rotation.x = -1.3; arms[1].rotation.z = 0.25 + Math.sin(tt * 4) * 0.25; head.rotation.x = 0.3; }
      else if (pose === 'game' || pose === 'arcade') { if (pose === 'game') fig.position.y = -0.38; arms[0].rotation.x = -1.3 + Math.sin(tt * 15) * 0.1; arms[1].rotation.x = -1.3 + Math.cos(tt * 13) * 0.1; head.rotation.x = 0.1; }
      if (pose !== 'cook') arms[1].rotation.z = 0.25;
      if (n.umb && want !== 'phone' && !n.carry) { arms[1].rotation.x = -0.5; arms[1].rotation.z = 0.6; }
      if (want === 'phone' && !swimming) { arms[1].rotation.x = -1.25; head.rotation.x = 0.45; }
      else if (n.carry && n.state === 'do' && (n.act === 'eating' || n.act === 'eat')) arms[1].rotation.x = Math.sin(tt * 1.3) > 0.6 ? -2.5 : -1.0;
      else if (n.carry && n.state === 'walk') arms[1].rotation.x = -1.0;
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
  // når du har sovet: alle kommer ud igen om morgenen
  update.morning = () => npcs.forEach((n) => { if (n.state === 'away') n.timer = Math.min(n.timer, rand(0, 6)); });
  return update;
}
