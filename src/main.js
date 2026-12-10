// FruitArea – en åben Frutiger Aero-verden: gå rundt, udforsk glasbyen og saml frugt.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addEnvironment, addGlobe, addLeaves, addDroplets, addSkyDecor } from './world.js';
import { addFarSkyline, addTrees, addFlowers, addRestingBubbles, addSkyIslands, waterMaterial, addCloudsAndPlane } from './details.js';
import { makeFigure, animateFigure, holdItem } from './character.js';
import { buildBeach, beachPois } from './beach.js';
import { buildTransit } from './transit.js';
import { addWeather, weather } from './weather.js';
import { addNPCs } from './npc.js';
import { cheapenMaterials, freezeStatic, loadQuality, saveQuality } from './perf.js';
import { buildCity, colliders, pushOut, buildings, insideBuilding, cityLocal, pois, playerHome, makeCar, markCollidersDirty, upperFloors, elevators, flowerBeds, places, shopCounters, upperSeats, homeFlats, pools, doors, metro } from './city.js';
import { buildWorkplaces, hires, wageAt, xpNeed, bonusAt, LEVEL_NAMES, MAX_LEVEL, fmtTime, fmtKr } from './jobs.js';
import { createMap } from './map.js';
import { undergrounds } from './metro.js';
import { addSkyLife } from './skylife.js';
import { createFurnishers, CATALOG, CATS, byId, SCREEN } from './furnish.js';
import { createService } from './jobplay.js';
import { createPhone } from './phone.js';
import { createParty } from './party.js';
import { drawChannel, CHANNELS } from './tv.js';
import { buildPlot, STAGES } from './build.js';
import { WATER_Y, CITY, PIER, buildTerrain, groundAt, randomLandSpot, clampWorld } from './terrain.js';

const FRUIT_COUNT = 40;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfeeff, 160, 520);
addEnvironment(renderer, scene);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1200);

// Himmel
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x0a5fe8) }, bottom: { value: new THREE.Color(0xeafaff) } },
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.6+0.2,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat));

// Lys
const hemi = new THREE.HemisphereLight(0xe4f7ff, 0x4cb830, 0.7);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 140 });
renderer.shadowMap.autoUpdate = false;
scene.add(sun, sun.target);

// Landskab, by og natur
const waterFx = waterMaterial();
buildTerrain(scene, waterFx.mat);
const updateCity = buildCity(scene);
const updateBeach = buildBeach(scene);
const transit = buildTransit(scene);
const weatherFx = addWeather(scene, { sky: skyMat, sun, hemi, renderer });
const plot = buildPlot(scene);
// Spilleren kan stå på gulve oppe i tårnene (din lejlighed) og på fundamentet til dit drømmehus
function playerFloor(x, z, y) {
  if (y < CITY.y - 5 && undergrounds.length) {   // nede i metroen
    let best = undergrounds[0], bd = Infinity;
    for (const u of undergrounds) { const d = Math.hypot(x - (u.rect.minX + u.rect.maxX) / 2, z - (u.rect.minZ + u.rect.maxZ) / 2); if (d < bd) { bd = d; best = u; } }
    return best.y;
  }
  let g = floorAt(x, z);
  for (const f of upperFloors) if (x > f.rect.minX && x < f.rect.maxX && z > f.rect.minZ && z < f.rect.maxZ && y > f.y - 1.2) g = Math.max(g, f.y);
  return g;
}
// Job-markør: en grøn pil der svæver over det sted, du skal hen
const marker = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 20), new THREE.MeshStandardMaterial({ color: 0x9be83a, emissive: 0x5fd03a, emissiveIntensity: 1.2 }));
marker.rotation.x = Math.PI; marker.visible = false; marker.userData.dyn = true; scene.add(marker);

// Biler man selv kan køre (står parkeret: ved dit hus, ved kontoret og ved stranden)
const myCars = [[-79.4, -157, 0, 0x0a74ff, 'Din bil'], [138, -112, Math.PI, 0xff4fa3, 'Bil'], [80, -130, 0, 0x37d43a, 'Bil']].map(([x, z, rot, col, name]) => {
  const car = makeCar(col); car.position.set(x, CITY.y + 0.04, z); car.rotation.y = rot; car.userData.dyn = true; scene.add(car);
  const cols = [-1.1, 1.1].map(() => ({ type: 'circle', x, z, r: 1.0 })); colliders.push(...cols);
  const c = { car, cols, name, speed: 0 };
  placeCarCols(c);
  return c;
});
function placeCarCols(c) {
  const fx = Math.sin(c.car.rotation.y), fz = Math.cos(c.car.rotation.y);
  c.cols.forEach((k, i) => { const o = i ? 1.1 : -1.1; k.x = c.car.position.x + fx * o; k.z = c.car.position.z + fz * o; });
  markCollidersDirty();
}
addFarSkyline(scene);
const spots = (n, minR, maxR) => Array.from({ length: n }, () => randomLandSpot(minR, maxR));
addTrees(scene, spots(190, 12, 235).map(([x, y, z]) => [x, y, z, 1.1 + Math.random() * 1.1]));
addFlowers(scene, [...spots(3600, 0, 235), ...spots(900, 20, 90)]);
addRestingBubbles(scene, spots(30, 10, 200));
const leafSpots = spots(10, 15, 120).map(([x, y, z]) => ({ x, y, z, r: 1.5 }));
const updaters = [addSkyLife(scene, { city: { x: CITY.x, y: CITY.y, z: CITY.z }, low: localStorage.getItem('fruitarea-grafik') === 'low' }), updateBeach, addGlobe(scene), addLeaves(scene, leafSpots), addDroplets(scene), addSkyDecor(scene), addCloudsAndPlane(scene), waterFx.update];
cheapenMaterials(scene);
freezeStatic(scene);

// Bobler i luften
const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, opacity: 0.28, roughness: 0, depthWrite: false,
  clearcoat: 1, iridescence: 1, iridescenceIOR: 1.3, transparent: true });
const bubbles = Array.from({ length: 45 }, () => {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.8, 16, 10), bubbleMat);
  b.position.set((Math.random() - 0.5) * 300, Math.random() * 25, (Math.random() - 0.5) * 300);
  b.userData.v = 0.4 + Math.random() * 0.8;
  scene.add(b);
  return b;
});

// Spilleren: en blank, blå gelé-figur
const player = new THREE.Group();
const body = new THREE.Group();
const playerFig = makeFigure(0x0a74ff);
playerFig.position.y = -0.7;
body.add(playerFig);
player.add(body);
scene.add(player);

// Frugt spredt ud over hele verdenen
const fruitKinds = [0xff3b3b, 0xffa21f, 0x9bd23c, 0xa64dff, 0xffe03a];
const leafMat = new THREE.MeshPhysicalMaterial({ color: 0x4cc93a, roughness: 0.25, clearcoat: 0.8 });
const fruits = [];
const fruitGlow = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false });
const probe = new THREE.Vector3();
function freeSpot(x, z) { probe.set(x, 0, z); pushOut(probe, 1.2); return Math.hypot(probe.x - x, probe.z - z) < 0.01; }
function spawnFruit(kind) {
  let x, y, z;
  if (kind === 'inside') {
    const list = buildings.filter((q) => !q.hidden && q.floorY === undefined), b = list[Math.floor(Math.random() * list.length)];
    do { x = b.rect.minX + 2 + Math.random() * (b.rect.maxX - b.rect.minX - 4); z = b.rect.minZ + 2 + Math.random() * (b.rect.maxZ - b.rect.minZ - 4); } while (!freeSpot(x, z));
    y = groundAt(x, z);
  } else if (kind === 'city') {
    do { [x, z] = cityLocal((Math.random() - 0.5) * 190, (Math.random() - 0.5) * 190); } while (!freeSpot(x, z) || insideBuilding(x, z));
    y = groundAt(x, z);
  } else if (kind === 'beach') {
    if (Math.random() < 0.25) { x = PIER.x1 + 2; z = PIER.z + (Math.random() - 0.5) * 6; } else { x = 156 + Math.random() * 20; z = -210 + Math.random() * 240; }
    y = groundAt(x, z);
  } else [x, y, z] = randomLandSpot(8, 235);
  const f = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), new THREE.MeshPhysicalMaterial({
    color: fruitKinds[Math.floor(Math.random() * fruitKinds.length)], roughness: 0.15, clearcoat: 1 }));
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), leafMat);
  leaf.scale.set(1, 0.4, 2); leaf.position.set(0.1, 0.52, 0);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), fruitGlow);
  ball.castShadow = true;
  f.add(ball, leaf, halo);
  f.position.set(x, y + 1.2, z);
  f.userData.baseY = f.position.y;
  scene.add(f);
  fruits.push(f);
}

// Input
const keys = {};
const keyMap = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', (e) => {
  if (keyMap[e.code]) { keys[keyMap[e.code]] = true; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF') jobInteract();
  if (e.code === 'KeyB') toggleCatalog();
  if (e.code === 'KeyP' && playing) phone.toggle();
  if (e.code === 'KeyM' && playing) map.toggle();
  if (e.code === 'KeyR') furnKey('r');
  if (e.code === 'KeyQ') furnKey('q');
  if (e.code === 'Escape') { toggleCatalog(false); furnKey('q'); if (phone.open()) phone.toggle(false); if (map.open()) map.toggle(false); }
});
addEventListener('keyup', (e) => { if (keyMap[e.code]) keys[keyMap[e.code]] = false; });
document.querySelectorAll('#touch button').forEach((b) => {
  const tap = { use: interact, job: jobInteract, build: () => toggleCatalog(), turn: () => furnKey('r'), phone: () => playing && phone.toggle(), map: () => playing && map.toggle() }[b.dataset.k];
  if (tap) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); }); return; }
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[b.dataset.k] = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => { keys[b.dataset.k] = false; }));
});
let camYaw = 0, camPitch = 0.35, camDist = 11, dragging = false, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastX) * 0.005;
  camPitch = Math.min(1.2, Math.max(0.05, camPitch + (e.clientY - lastY) * 0.004));
  lastX = e.clientX; lastY = e.clientY;
});
renderer.domElement.addEventListener('wheel', (e) => { camDist = Math.min(30, Math.max(5, camDist + e.deltaY * 0.01)); }, { passive: true });

// Spiltilstand
const $ = (id) => document.getElementById(id);
const vel = new THREE.Vector3();
// Du starter hjemme i din lejlighed oppe i Himmelhuset
const homeFlat = playerHome.flat, START = new THREE.Vector3(homeFlat.cx, homeFlat.floorY, homeFlat.cz);
{ // #pladsen, #mall, #cafe, #kontor eller #boblehusene i adressen starter dig der, #strand på stranden
  const id = { '#mall': 'mall', '#cafe': 'cafe', '#kontor': 'office', '#boblehusene': 'apt' }[location.hash];
  const b = id && buildings.find((x) => x.id === id);
  if (b) START.set(b.doorIn[0], groundAt(...b.doorIn), b.doorIn[1]);
  if (location.hash === '#pladsen') START.set(CITY.x, groundAt(CITY.x, CITY.z + 10), CITY.z + 10);
  if (location.hash === '#strand') START.set(160, groundAt(160, -118), -118);
}
let score = 0, playing = false, onGround = false;
function reset() {
  fruits.forEach((f) => scene.remove(f)); fruits.length = 0;
  for (let i = 0; i < FRUIT_COUNT; i++) spawnFruit(i < 7 ? 'inside' : i < 24 ? 'city' : i < 30 ? 'beach' : 'meadow');
  player.position.set(START.x, START.y + 0.8, START.z); vel.set(0, 0, 0);
  score = 0; $('score').textContent = `0/${FRUIT_COUNT}`;
}
$('start').addEventListener('click', () => { reset(); playing = true; $('overlay').classList.add('hidden');
  // en gave på 10.000 kr (kun én gang)
  if (!saved.gift10k) { saved.gift10k = true; setMoney(money + 10000); setTimeout(() => toast('🎁 Du har fået en gave på 10.000 kr!'), 1500); }
});
function win() {
  playing = false;
  $('msg').textContent = `Du fandt alle ${FRUIT_COUNT} frugter! Godt gået.`;
  $('start').textContent = 'Spil igen';
  $('overlay').classList.remove('hidden');
}
const SWIM_Y = WATER_Y - 0.95;  // på dybt vand svømmer man med hovedet over vandet
const floorAt = (x, z) => Math.max(groundAt(x, z), SWIM_Y);
const updateNPCs = addNPCs(scene, { floorAt, camera, cityCount: 66, beachCount: 14, meadowSpots: Array.from({ length: 12 }, () => randomLandSpot(15, 220)) });

// Ting man kan gøre: sætte sig, købe og spise, hoppe på bus og tog, køre bil, låse sit hus op og sove
let seat = null, carry = null, carryName = '', eatT = 0, toastT = 0, driving = null, sleepT = 0;
const ITEM_NAMES = { cup: 'kakaoen', food: 'maden', ice: 'isen' };
// Penge, job, møbler og gemt fremskridt
const SAVE = 'fruitarea-save';
const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })();
let money = saved.money ?? 40, task = null, working = null, shift = null;
const workplaces = buildWorkplaces(), wpById = (id) => workplaces.find((w) => w.id === id);
const jobLv = saved.jobs || {};             // { [arbejdsplads]: { lvl, xp } }
let employer = wpById(saved.employer) ? saved.employer : null;
const stock = saved.stock || {};            // møbler på lager
const owned = new Set(saved.owned || ['himmel']);
let homeId = owned.has(saved.home) ? saved.home : 'himmel';
const furn = createFurnishers(scene, (id) => owned.has(id));
if (!location.hash) { const hf = homeFlats.find((f) => f.id === homeId); START.set(hf.cx, hf.floorY, hf.cz); }
furn.load(Array.isArray(saved.furn) ? { himmel: saved.furn } : saved.furn);
const service = createService(scene, { onPay: (kr) => { setMoney(money + kr); if (employer) lv(employer).xp += 6; }, onHold: (item) => holdItem(playerFig, item) });
workplaces.forEach((w) => { w.lvl = () => lv(w.id).lvl; });
// telefonen og festen
const party = createParty(scene);
const phone = createPhone({
  money: () => money, flats: () => homeFlats, owns: (id) => owned.has(id), homeId: () => homeId,
  buy(id) { const f = homeFlats.find((q) => q.id === id); if (owned.has(id) || money < f.price) return false; owned.add(id); setMoney(money - f.price); save(); return true; },
  setHome(id) { homeId = id; save(); },
  where() { const b = insideBuilding(player.position.x, player.position.z, player.position.y); return b ? `i ${b.name}` : player.position.x > 120 ? 'på stranden' : Math.hypot(player.position.x - CITY.x, player.position.z - CITY.z) < 140 ? 'i glasbyen' : 'ude i det grønne'; },
  party: {
    active: () => party.active(), guests: () => party.guests(), invite: (n) => party.invite(n), stop: () => party.stop(),
    start() { if (money < 60) return false; const f = homeFlats.find((q) => q.id === homeId); if (!party.start(f)) return false; setMoney(money - 60); return true; },
  },
  job: () => (employer ? `Job: ${wpById(employer).title} hos ${wpById(employer).place}, niveau ${lv(employer).lvl}` : 'Du har ikke noget job endnu. Spørg rundt i byen (F).'),
  toast: (t) => toast(t), saved: saved.phone, save: (d) => { saved.phone = d; save(); },
  onOpen: (open) => { holdItem(playerFig, open ? 'phone' : (task ? (task.kind === 'garden' ? 'can' : 'box') : null)); },
});
// tv: når du sidder i en sofa foran fladskærmen, kører programmerne
let tvCh = 0, tvT = 0, watching = null;
const tvCtx = SCREEN.map.image.getContext('2d');
function tvFor(s) {
  if (!s || s.y === undefined) return null;
  return furn.tvs().find((tv) => { const dx = tv.x - s.x, dz = tv.z - s.z, d = Math.hypot(dx, dz); return Math.abs(tv.y - s.y) < 1 && d < 9 && (dx * Math.sin(s.face) + dz * Math.cos(s.face)) / d > 0.6; }) || null;
}
if (saved.color) setColor(saved.color);
plot.set(saved.build || 0);
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ ...saved, money, build: plot.stage, jobs: jobLv, employer, stock, furn: furn.serialize(), owned: [...owned], home: homeId })); } catch { /* ingen lagring */ } }
function setMoney(m) { money = Math.max(0, Math.round(m)); $('money').textContent = `🔑 ${money} kr`; save(); }
function setColor(hex) { const m = playerFig.userData.mat; m.color.set(hex); m.emissive.set(hex).multiplyScalar(0.18); m.sheenColor.set(hex).lerp(new THREE.Color(0xffffff), 0.3); saved.color = hex; }
setMoney(money);
const PRICES = { cup: 15, food: 20, ice: 12 };
const priceOf = (p) => (p.place.startsWith('frugtboden') ? 5 : PRICES[p.counter.item] || 15);
const lv = (id) => (jobLv[id] ||= { lvl: 1, xp: 0 });
const NO = ['Nej, desværre. Vi har folk nok i dag. Prøv et andet sted, eller kom igen i morgen!', 'Hmm, ikke lige nu. Spørg igen i morgen!', 'Vi mangler ikke nogen i dag, men tak fordi du spurgte!'];
function ask(wp) {
  const best = Math.max(0, ...Object.values(jobLv).map((j) => j.lvl));
  if (wp.need && best < wp.need) return `"Du skal have niveau ${wp.need} i et andet job først." Arbejd lidt andre steder og kom igen.`;
  if (!hires(wp, weather.dayCount)) return `"${NO[weather.dayCount % NO.length]}"`;
  const quit = employer && employer !== wp.id ? ` Du sagde op som ${wpById(employer).title.toLowerCase()}.` : '';
  stopWork(); employer = wp.id; lv(wp.id); save();
  const L = lv(wp.id), how = { serve: 'Gå om bag disken og tryk E for at starte vagten.', desk: 'Sæt dig ved en computer på kontoret og tryk E.', garden: '', pizza: '' }[wp.kind];
  if (wp.kind === 'garden' || wp.kind === 'pizza') startTask(wp);
  return `"Ja, du er ansat!" Du er ${wp.title.toLowerCase()} hos ${wp.place} (niveau ${L.lvl}, ${fmtKr(wageAt(wp, L.lvl))}).${quit} ${how}`;
}
function startTask(wp) {
  if (wp.kind === 'garden') {
    task = { kind: 'garden', targets: [...flowerBeds].sort(() => Math.random() - 0.5).slice(0, 4), verb: 'Vand blomsterbedet', done: 'Blomsterne fik vand' };
    holdItem(playerFig, 'can');
  } else {
    const doors = [...places.map((pl) => pl.door), ...buildings.filter((b) => b.doorOut && !b.hidden && b.id !== 'home').map((b) => b.doorOut)];
    task = { kind: 'pizza', targets: [doors[Math.floor(Math.random() * doors.length)]], verb: 'Aflevér pizzaen', done: 'Pizzaen blev leveret' };
    holdItem(playerFig, 'box');
  }
  carry = null;
  return wp.kind === 'garden' ? 'Vagten er startet: vand blomsterbedene, som den grønne pil viser.' : 'Vagten er startet: kør eller gå med pizzaen derhen, hvor den grønne pil er.';
}
function stopWork() { if (task) { task = null; holdItem(playerFig, null); } if (working) { working = null; service.stop(); } if (seat?.type === 'work') standUp(); }
function jobAction() {
  if (lift || driving || furn.placing()) return null;
  const P = player.position;
  if (task || working) return { text: 'F: Stop vagten', run: () => { stopWork(); return null; } };
  const wp = workplaces.find((w) => near2(...w.ask, 2.2) && Math.abs(P.y - 0.7 - w.y) < 1.5);
  if (!wp) return null;
  if (employer === wp.id) {
    if (wp.kind === 'garden' || wp.kind === 'pizza') return { text: 'F: Start en ny vagt', run: () => startTask(wp) };
    return { text: 'F: Sig op', run: () => { employer = null; save(); return `Du sagde op hos ${wp.place}. Dit niveau bliver gemt, hvis du kommer tilbage.`; } };
  }
  return { text: `F: Spørg om job som ${wp.title.toLowerCase()}`, run: () => ask(wp) };
}
function jobInteract() { if (!playing) return; const a = jobAction(); if (a && a.run) toast(a.run()); }
const onShift = () => !!(task || working || (seat?.type === 'work' && employer === 'office'));
// panelet i siden: løn pr. sekund, arbejdstid, tjente penge og niveau
let panelT = 0;
const orderEl = $('order');
function workTick(dt) {
  const on = onShift(), wp = employer && wpById(employer);
  if (on && !shift) shift = { t: 0, earned: 0, acc: 0 };
  if (!on && shift) { if (shift.t > 3) toast(`Vagten er slut: ${fmtTime(shift.t)} og ${shift.earned} kr tjent.`); shift = null; }
  if (on && wp) {
    const L = lv(wp.id); shift.t += dt; shift.acc += wageAt(wp, L.lvl) * dt;
    if (shift.acc >= 1) { const k = Math.floor(shift.acc); shift.acc -= k; shift.earned += k; setMoney(money + k); }
    if (L.lvl < MAX_LEVEL && (L.xp += dt) >= xpNeed(L.lvl)) { L.lvl++; L.xp = 0; save(); toast(`⭐ Niveau ${L.lvl}! Du er nu ${LEVEL_NAMES[L.lvl - 1].toLowerCase()} ${wp.title.toLowerCase()} og tjener ${fmtKr(wageAt(wp, L.lvl))}.`); }
  }
  if ((panelT -= dt) > 0) return; panelT = 0.25;
  $('jobpanel').classList.toggle('show', !!wp);
  if (!wp) return;
  const L = lv(wp.id);
  $('jp-title').textContent = wp.title; $('jp-place').textContent = wp.place;
  $('jp-lvl').textContent = `${L.lvl} · ${LEVEL_NAMES[L.lvl - 1]}`; $('jp-wage').textContent = fmtKr(wageAt(wp, L.lvl));
  $('jp-cust').textContent = working ? (() => { const i = service.info(); return `${i.queue + i.tables} venter · ${i.served} serveret`; })() : '–';
  $('jp-time').textContent = fmtTime(shift ? shift.t : 0); $('jp-earned').textContent = `${shift ? shift.earned : 0} kr`;
  $('jp-xp').style.width = `${L.lvl >= MAX_LEVEL ? 100 : Math.min(100, (L.xp / xpNeed(L.lvl)) * 100)}%`;
  $('jp-next').textContent = L.lvl >= MAX_LEVEL ? 'Højeste niveau!' : `Niveau ${L.lvl + 1} om ${fmtTime(xpNeed(L.lvl) - L.xp)} (${fmtKr(wageAt(wp, L.lvl + 1))})`;
  $('jp-state').textContent = shift ? '● På arbejde' : wp.kind === 'serve' ? 'Fri: gå om bag disken og tryk E' : wp.kind === 'desk' ? 'Fri: sæt dig ved en computer' : 'Fri: tryk F ved arbejdspladsen';
  $('jobpanel').classList.toggle('on', !!shift);
}
// Møbelkataloget
function toggleCatalog(force) {
  if (!playing) return;
  const el = $('catalog'), show = force ?? !el.classList.contains('show');
  el.classList.toggle('show', show);
  if (show) renderCatalog();
}
let catTab = 'alle';
function renderCatalog() {
  const home = furn.inFlat(player.position);
  $('cat-note').textContent = home ? 'Køb et møbel og stil det, hvor du vil. E: stil · R: drej · Q: læg på lager' : 'Det du køber her, bliver bragt hjem til din lejlighed i Himmelhuset.';
  $('cat-money').textContent = `${money} kr`;
  const tabs = $('cat-tabs'); tabs.textContent = '';
  for (const [k, label] of [...CATS, ['lager', '📦 Lager']]) {
    if (k === 'lager' && !Object.values(stock).some((n) => n > 0)) continue;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = k === catTab ? 'on' : '';
    b.addEventListener('click', () => { catTab = k; renderCatalog(); }); tabs.append(b);
  }
  const list = $('cat-list'); list.textContent = '';
  for (const it of CATALOG) {
    if (catTab === 'lager' ? !stock[it.id] : catTab !== 'alle' && it.cat !== catTab) continue;
    const row = document.createElement('div'); row.className = 'cat-row';
    const ic = document.createElement('i'); ic.textContent = it.icon || '•';
    if (it.col) { ic.style.background = '#' + it.col.toString(16).padStart(6, '0'); ic.className = 'tinted'; }
    row.append(ic);
    const name = document.createElement('span'); name.textContent = it.name + (stock[it.id] ? ` (${stock[it.id]} på lager)` : '');
    const buy = document.createElement('button'); buy.type = 'button'; buy.textContent = `Køb ${it.price} kr`; buy.disabled = money < it.price;
    buy.addEventListener('click', () => {
      if (money < it.price) return;
      setMoney(money - it.price);
      if (furn.inFlat(player.position)) { toggleCatalog(false); furn.start(it.id, player.position); toast(`Du købte ${it.name.toLowerCase()}. Gå hen hvor den skal stå og tryk E.`); }
      else { stock[it.id] = (stock[it.id] || 0) + 1; save(); renderCatalog(); toast(`${it.name} bliver bragt hjem til din lejlighed.`); }
    });
    row.append(name, buy);
    if (stock[it.id] && home) {
      const put = document.createElement('button'); put.type = 'button'; put.textContent = 'Stil'; put.className = 'put';
      put.addEventListener('click', () => { stock[it.id]--; save(); toggleCatalog(false); furn.start(it.id, player.position); toast(`Gå hen hvor ${it.name.toLowerCase()} skal stå og tryk E.`); });
      row.append(put);
    }
    list.append(row);
  }
}
$('cat-close').addEventListener('click', () => toggleCatalog(false));
function furnKey(k) {
  if (!playing) return;
  if (furn.placing()) {
    if (k === 'r') furn.rotate();
    if (k === 'q') { const id = furn.cancel(); stock[id] = (stock[id] || 0) + 1; save(); toast(`${byId[id].name} blev lagt på lager. Tryk B for at stille den igen.`); }
    return;
  }
  if (k === 'r' && watching) { tvCh = (tvCh + 1) % CHANNELS.length; toast(`📺 ${CHANNELS[tvCh]}`); return; }
  if (k === 'r' && action?.more) { action.more(); return; }
  if (k === 'r' && furn.inFlat(player.position)) { const n = furn.nearest(player.position); if (n) { standUp(); furn.pickUp(n.e, player.position); save(); toast(`Du løftede ${n.name.toLowerCase()}. E: stil · R: drej · Q: læg på lager`); } }
}
function toast(text) { if (!text) return; $('toast').textContent = text; $('toast').classList.add('show'); toastT = 2.8; }
function metroGo(pos, msg, ride) {
  const doIt = () => { player.position.set(...pos); vel.set(0, 0, 0); standUp(); camera.position.set(pos[0], pos[1] + 3, pos[2] + 5); if (msg) toast(msg); };
  if (!ride) { doIt(); return; }
  $('fade').classList.add('show'); toast('🚇 Metroen kører …');
  setTimeout(() => { doIt(); setTimeout(() => $('fade').classList.remove('show'), 300); }, 1400);
}
function standUp() { if (seat && seat.occupied === 'player') seat.occupied = null; seat = null; }
function take(item, name) { carry = item; carryName = name || ITEM_NAMES[item]; holdItem(playerFig, carry); }
const near2 = (x, z, r) => Math.hypot(x - player.position.x, z - player.position.z) < r;
function getOut() {
  const c = driving, fx = Math.sin(c.car.rotation.y), fz = Math.cos(c.car.rotation.y);
  player.position.set(c.car.position.x + fz * 2.3, player.position.y, c.car.position.z - fx * 2.3);
  c.cols.forEach((k) => { k.off = false; }); placeCarCols(c); c.speed = 0;
  driving = null; playerFig.visible = true;
  return `Du parkerede ${c.name === 'Din bil' ? 'din bil' : 'bilen'}.`;
}
// Elevatoren: en glaskabine kører dig op eller ned, og tårnet bliver gennemsigtigt, så du kan se etagerne fare forbi
const cab = (() => {
  const g = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf7fbff, roughness: 0.15, clearcoat: 1 });
  const lime = new THREE.MeshPhysicalMaterial({ color: 0x9be83a, emissive: 0x3a7a10, emissiveIntensity: 0.6, roughness: 0.15, clearcoat: 1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0, metalness: 0.3, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.18, 32), white); fl.position.y = -0.09;
  const roof = fl.clone(); roof.position.y = 3.05;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3, 32, 1, true), glass); tube.position.y = 1.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.07, 8, 40), lime); ring.rotation.x = Math.PI / 2; ring.position.y = 1.0;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d0, emissiveIntensity: 2 })); lamp.position.y = 2.85;
  g.add(fl, roof, tube, ring, lamp);
  for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3, 8), white); p.position.set(Math.cos(k * 1.57 + 0.78) * 1.2, 1.5, Math.sin(k * 1.57 + 0.78) * 1.2); g.add(p); }
  g.visible = false; g.userData.dyn = true; scene.add(g); return g;
})();
let lift = null;
// Kortet (M)
let guide = null, mapT = 0;
const map = createMap({ owns: (id) => owned.has(id), homeId: () => homeId, player, camYaw: () => camYaw,
  onGuide: (g) => { guide = g; $('near-lbl').textContent = '🏠 Hjem'; toast(`Pilen øverst viser nu vejen til ${g.name}.`); },
  onGoHome: (f) => {
    if (driving) { toast('Stig ud af bilen først (E).'); return; }
    if (lift) return;
    standUp(); vel.set(0, 0, 0); guide = null; $('near-lbl').textContent = 'Nærmeste';
    player.position.set(f.elev[0], f.floorY + 0.8, f.elev[1]);
    toast(`🫧 Du tog boble-taxaen hjem til ${f.pent ? `penthouset i ${f.name}` : `din lejlighed i ${f.name}`}.`);
  } });
$('map-close').addEventListener('click', () => map.toggle(false));
const floorLabel = (e, y) => { if (e.label) return e.label(y); const n = Math.round((y - e.base) / e.fh) + 1; return n < 1 ? (e.home ? 'Lobbyen' : 'Stueetagen') : `${n}. sal`; };
function ride(e, up) {
  standUp();
  const [from, to] = up ? [e.lobby, e.flat] : [e.flat, e.lobby], [y0, y1] = up ? [e.y0, e.floorY] : [e.floorY, e.y0];
  lift = { e, from, to, y0, y1, t: 0, dur: Math.max(3.5, 1.5 + Math.abs(y1 - y0) / 9), up };
  for (const m of e.shell || []) {
    if (m.material.map) { m.material.transparent = true; m.material.opacity = 0.12; m.material.depthWrite = false; m.material.needsUpdate = true; } else m.visible = false;
  }
  cab.visible = true; vel.set(0, 0, 0);
}
function endRide() {
  const { e, up } = lift; lift = null; cab.visible = false;
  for (const m of e.shell || []) { if (m.material.map) { m.material.transparent = false; m.material.opacity = 1; m.material.depthWrite = true; m.material.needsUpdate = true; } else m.visible = true; }
  if (e.roof) toast(up ? 'Velkommen på tagterrassen! Hop i poolen eller boblebadet. 🏊' : 'Du er tilbage i dit penthouse.');
  else if (e.home) toast(up ? `Velkommen hjem! Du er på ${e.floorNo}. sal i ${e.name}. Tryk B for at indrette.` : `Du er nede i lobbyen i ${e.name}.`);
  else toast(up ? `Velkommen på ${floorLabel(e, e.floorY)} i ${e.name}.` : `Du er i stueetagen i ${e.name}.`);
}
function currentAction() {
  if (lift) return { text: `🛗 ${lift.e.name} · ${floorLabel(lift.e, cab.position.y)} ${lift.up ? '▲' : '▼'}` };
  if (driving) return Math.abs(driving.speed) < 1 ? { text: 'E: Stig ud af bilen', run: getOut } : { text: 'Bremse: S · Stig ud: stop først' };
  const t = transit.prompt(player);
  if (t || transit.riding()) return t;
  const P = player.position, D = playerHome.door, fy = P.y - 0.7;
  { const m = metro && !seat && !furn.placing() && metro.action(P, metroGo); if (m) return m; }
  const here = (p) => (p[2] !== undefined ? Math.abs(fy - p[2]) < 1.5 : fy < CITY.y + 3);
  if (furn.placing()) { const it = furn.placing(); return { text: `E: Stil ${it.name.toLowerCase()} her · R: Drej · Q: Læg på lager`, run: () => { if (!furn.confirm()) return 'Der er ikke plads her. Prøv et andet sted.'; save(); return `${it.name} står nu i din lejlighed.`; } }; }
  if (working) { const a = service.action(P); if (a) return a; }
  if (seat) return { text: seat.type === 'work' ? 'E: Hold fri' : 'E: Rejs dig', run: () => { standUp(); return null; } };
  if (task && near2(...task.targets[0], task.kind === 'garden' ? 3 : 3.5)) return { text: `E: ${task.verb}`, run: () => {
    const wp = wpById(task.kind), b = bonusAt(wp, lv(wp.id).lvl);
    task.targets.shift(); setMoney(money + b); lv(wp.id).xp += 10;
    if (!task.targets.length) { startTask(wp); return `${task.kind === 'garden' ? 'Alle bedene fik vand' : 'Pizzaen blev leveret'}! +${b} kr. Her er en ny opgave.`; }
    return `${task.done}. +${b} kr. ${task.targets.length} tilbage.`;
  } };
  { const wp = employer && wpById(employer);
    if (wp && wp.kind === 'serve' && !working && near2(wp.work.x, wp.work.z, 1.6) && Math.abs(fy - wp.y) < 1.5) return { text: 'E: Start vagten', run: () => { working = wp; service.start(wp); return `Vagten er startet hos ${wp.place}. Tag imod kundernes ordrer${wp.seats.length ? ', og server for gæsterne ved bordene' : ''}.`; } }; }
  { // den nærmeste elevator
    const dd = (q) => Math.hypot(q[0] - P.x, q[1] - P.z);
    const opts = elevators.flatMap((e) => [[e, true, dd(e.lobby), Math.abs(fy - e.y0) < 1.5], [e, false, dd(e.flat), Math.abs(fy - e.floorY) < 1]]).filter((o) => o[3] && o[2] < 2.2).sort((a, b) => a[2] - b[2]);
    if (opts.length) {
      const [e, up] = opts[0], hf = e.home && homeFlats.find((f) => f.id === e.flatId), what = hf?.pent ? 'dit penthouse' : 'din lejlighed';
      if (up && e.home && !owned.has(e.flatId)) return { text: `${hf.pent ? 'Penthouset' : 'Lejligheden'} på ${e.floorNo}. sal er til salg: ${hf.price} kr. Køb den på din telefon (P)` };
      if (up) return { text: e.upText || (e.home ? `E: Tag elevatoren op til ${what} (${e.floorNo}. sal)` : `E: Tag elevatoren op (${floorLabel(e, e.floorY)})`), run: () => { ride(e, true); return null; } };
      return { text: e.downText || (e.home ? 'E: Tag elevatoren ned til lobbyen' : 'E: Tag elevatoren ned'), run: () => { ride(e, false); return null; } };
    }
  }
  if (plot.near(P)) {
    const st = STAGES[plot.stage];
    return { text: `E: Byg ${st.name} (${st.price} kr) · du har ${money} kr`, run: () => {
      if (money < st.price) return `Du mangler ${st.price - money} kr. Tjen penge som gartner, pizzabud eller på kontoret.`;
      setMoney(money - st.price); plot.next(); save();
      return plot.stage >= 3 ? 'Dit drømmehus er færdigt! Velkommen hjem.' : `Du byggede ${st.name}! Næste trin: ${STAGES[plot.stage].name}.`;
    } };
  }
  if (near2(D.x, D.z, 2.6)) return { text: D.open ? 'E: Lås døren' : 'E: Lås op med din nøgle 🔑', run: () => { D.open = !D.open; return D.open ? 'Du låste dit hus op.' : 'Du låste døren.'; } };
  if (playerHome.beds.some((b) => near2(b[0], b[1], 2.2) && here(b))) return { text: 'E: Sov i din seng', run: () => { sleepT = 2.2; $('fade').classList.add('show'); return null; } };
  if (!carry && !task && playerHome.fridges.some((f) => near2(f[0], f[1], 1.8) && here(f))) return { text: 'E: Tag en is fra køleskabet', run: () => { take('ice', 'isen'); return 'Du tog en is. Tryk E for at spise den.'; } };
  if (carry && !task) return eatT ? null : { text: `E: ${carry === 'cup' ? 'Drik' : 'Spis'} ${carryName}`, run: () => { eatT = 1.6; return null; } };
  for (const c of myCars) if (near2(c.car.position.x, c.car.position.z, 3.2)) return { text: `E: Kør ${c.name === 'Din bil' ? 'din bil' : 'bilen'}`, run: () => {
    standUp(); driving = c; c.speed = 0; player.position.set(c.car.position.x, c.car.position.y + 0.9, c.car.position.z); c.cols.forEach((k) => { k.off = true; }); playerFig.visible = false; camYaw = c.car.rotation.y + Math.PI;
    return c.name === 'Din bil' ? 'Du startede din bil med nøglen. W/S: gas og bremse, A/D: styr.' : 'Du kører bilen. W/S: gas og bremse, A/D: styr.';
  } };
  let best = null, bd = 1.8;
  for (const p of pois) if (p.counter && fy < CITY.y + 3) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; best = p; } }
  for (const c of shopCounters) if (Math.abs(fy - c.y) < 1.5) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; best = c; } }
  if (best && best.items) { // butikkerne i mallen
    const c = best, [what, pr, ex = {}] = c.items[c.k % c.items.length];
    if (ex.catalog) return { text: 'E: Se møbelkataloget', run: () => { toggleCatalog(true); return null; } };
    return { text: `E: Køb ${what} (${pr} kr)${c.items.length > 1 ? ' · R: Se en anden' : ''}`, more: () => { c.k++; }, run: () => {
      if (money < pr) return 'Du har ikke penge nok. Spørg rundt om et job og tjen penge.';
      setMoney(money - pr); c.k++;
      if (ex.color) { setColor(ex.color); save(); return `Du købte ${what} og tog den på med det samme!`; }
      if (ex.item) { take(ex.item, what.replace(/^(en|et) /, '')); return `Du købte ${what}. Tryk E for at nyde det.`; }
      return `Du købte ${what}! Tak for handlen hos ${c.name}.`;
    } };
  }
  if (best) { const c = best.counter, pr = priceOf(best); return { text: `E: Køb ${c.what} (${pr} kr)`, run: () => {
    if (money < pr) return 'Du har ikke penge nok. Spørg rundt om et job og tjen penge.';
    setMoney(money - pr); take(c.item, c.name); return `Du købte ${c.what}. Tryk E for at nyde det.`;
  } }; }
  bd = 1.5;
  for (const list of [pois, beachPois, playerHome.seats, upperSeats]) for (const p of list) if (p.seat && !p.occupied && here([0, 0, p.y])) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; best = p; } }
  const office = employer === 'office';
  if (best) return { text: best.type === 'work' ? (office ? 'E: Arbejd her' : 'E: Sæt dig (spørg i receptionen om job)') : best.lie ? 'E: Læg dig' : 'E: Sæt dig', run: () => { seat = best; best.occupied = 'player'; vel.set(0, 0, 0); return best.type === 'work' && office ? 'Du arbejder på kontoret. Se din løn i panelet til højre.' : null; } };
  return null;
}
let action = null, jobA = null;
function interact() { if (!playing) return; const a = currentAction(); if (a && a.run) toast(a.run()); }
function extraAction() {
  if (watching) return { text: 'R: Skift kanal' };
  if (lift || driving || seat || furn.placing()) return null;
  if (action?.more) return null;
  if (furn.inFlat(player.position)) { const n = furn.nearest(player.position); return { text: n ? `R: Flyt ${n.name.toLowerCase()} · B: Indret` : 'B: Indret' }; }
  return null;
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (playing && lift) {
    lift.t += dt;
    const k = Math.min(1, lift.t / lift.dur), c = (q) => Math.min(1, Math.max(0, q)), yk = c((k - 0.15) / 0.7), e = yk < 0.5 ? 2 * yk * yk : 1 - (-2 * yk + 2) ** 2 / 2;
    const mid = lift.e.shaft || lift.e.flat, [A, Bp, f] = k < 0.5 ? [lift.from, mid, c(k / 0.15)] : [mid, lift.to, c((k - 0.85) / 0.15)];
    const x = A[0] + (Bp[0] - A[0]) * f, z = A[1] + (Bp[1] - A[1]) * f;
    cab.position.set(x, lift.y0 + (lift.y1 - lift.y0) * e, z);
    player.position.set(x, cab.position.y + 0.7, z); vel.set(0, 0, 0); onGround = true;
    animateFigure(playerFig, t, 0); playerFig.position.y -= 0.7; body.scale.set(1, 1, 1);
    if (k >= 1) endRide();
  } else if (playing && driving) {
    const c = driving, car = c.car;
    car.position.x = player.position.x; car.position.z = player.position.z;   // trafikken kan skubbe
    const maxV = keys.run ? 30 : 20;
    if (keys.fwd) c.speed += 14 * dt; else if (keys.back) c.speed -= (c.speed > 0 ? 26 : 8) * dt; else c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 6 * dt);
    c.speed = Math.max(-7, Math.min(maxV, c.speed));
    const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    car.rotation.y += steer * dt * 1.9 * Math.max(-1, Math.min(1, c.speed / 6));
    const ox = car.position.x, oz = car.position.z;
    car.position.x += Math.sin(car.rotation.y) * c.speed * dt; car.position.z += Math.cos(car.rotation.y) * c.speed * dt;
    const wantX = car.position.x, wantZ = car.position.z;
    pushOut(car.position, 1.3); clampWorld(car.position);
    if (Math.hypot(car.position.x - wantX, car.position.z - wantZ) > 0.05) c.speed *= 0.6;            // bump
    if (groundAt(car.position.x, car.position.z) < WATER_Y + 0.1) { car.position.x = ox; car.position.z = oz; c.speed = 0; }  // ikke ud i vandet
    car.position.y = groundAt(car.position.x, car.position.z) + 0.04;
    player.position.set(car.position.x, car.position.y + 0.9, car.position.z); player.rotation.y = car.rotation.y;
    if (!dragging) { let d = car.rotation.y + Math.PI - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * Math.min(1, dt * 2.5); }
    vel.set(0, 0, 0); onGround = true;
  } else if (playing && (transit.riding() || seat)) {
    if (seat && (keys.fwd || keys.back || keys.left || keys.right || keys.jump)) standUp();
    if (seat) { player.position.set(seat.x, playerFloor(seat.x, seat.z, player.position.y) + 0.7, seat.z); player.rotation.y = seat.face; }
    vel.set(0, 0, 0); onGround = true;
    animateFigure(playerFig, t, 0); playerFig.position.y -= 0.7; body.scale.set(1, 1, 1);
  } else if (playing) {
    fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    right.set(-fwd.z, 0, fwd.x);
    move.set(0, 0, 0);
    if (keys.fwd) move.add(fwd);
    if (keys.back) move.sub(fwd);
    if (keys.right) move.add(right);
    if (keys.left) move.sub(right);
    const inWater = groundAt(player.position.x, player.position.z) < WATER_Y - 0.2;
    const inPool = pools.some((q) => player.position.x > q.rect.minX && player.position.x < q.rect.maxX && player.position.z > q.rect.minZ && player.position.z < q.rect.maxZ && player.position.y < q.y + 0.6);
    const swimming = inPool || groundAt(player.position.x, player.position.z) < SWIM_Y + 0.05;
    const speed = (keys.run ? 16 : 9) * (swimming ? 0.45 : inWater ? 0.6 : 1);
    if (move.lengthSq() > 0) {
      move.normalize();
      const target = Math.atan2(move.x, move.z);
      let d = target - player.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      player.rotation.y += d * Math.min(1, dt * 12);
    }
    const k = Math.min(1, (onGround ? 10 : 4) * dt);
    vel.x += (move.x * speed - vel.x) * k;
    vel.z += (move.z * speed - vel.z) * k;
    if (keys.jump && onGround && !swimming) { vel.y = 12; onGround = false; }
    vel.y -= 28 * dt;
    player.position.addScaledVector(vel, dt);

    // kollision med bygninger, vægge og inventar
    pushOut(player.position, 0.7);
    // verdens kant
    clampWorld(player.position);

    const g = playerFloor(player.position.x, player.position.z, player.position.y);
    if (player.position.y - 0.7 <= g && vel.y <= 0) { player.position.y = g + 0.7; vel.y = 0; onGround = true; }
    else if (player.position.y - 0.7 > g + 0.3) onGround = false;
    if (onGround && player.position.y - 0.7 < g) player.position.y = g + 0.7;

    // gå-animation, og lidt strækning i luften
    const sp = Math.hypot(vel.x, vel.z);
    animateFigure(playerFig, t, onGround && !swimming ? sp : 0);
    playerFig.position.y -= 0.7;
    if (swimming) { const { arms } = playerFig.userData; arms[0].rotation.x = Math.sin(t * 4) * 2.4; arms[1].rotation.x = Math.sin(t * 4 + Math.PI) * 2.4; }
    const s = onGround ? 1 : 1 + Math.min(0.15, Math.abs(vel.y) * 0.012);
    body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));

  }
  if (playing) {
    // positurer: sidde, ligge, spise
    const { arms, head } = playerFig.userData;
    playerFig.rotation.x = 0; playerFig.position.z = 0;
    if (seat?.lie) { playerFig.rotation.x = -1.35; playerFig.position.y = -0.7 + (seat.lieH || 0.6); playerFig.position.z = 0.85; arms[0].rotation.x = arms[1].rotation.x = 0.3; }
    else if (seat || transit.riding() === 'bus') { playerFig.position.y = -0.7 + (seat ? (seat.sh ?? 0.4) : 0.5) - 0.1; arms[0].rotation.x = arms[1].rotation.x = -0.7; }
    if (eatT > 0) { eatT -= dt; arms[1].rotation.x = -2.5; head.rotation.x = -0.15; if (eatT <= 0) { eatT = 0; head.rotation.x = 0; toast(`Mmm! ${carryName[0].toUpperCase()}${carryName.slice(1)} var lækker.`); carry = null; holdItem(playerFig, null); } }
    else if (carry || task || working || phone.open()) arms[1].rotation.x = Math.min(arms[1].rotation.x, -0.8);
    player.userData.riding = !!(transit.riding() || driving);
    if (seat && seat.type === 'work') { arms[0].rotation.x = -1.1 + Math.sin(t * 12) * 0.08; arms[1].rotation.x = -1.1 + Math.cos(t * 12) * 0.08; }
    if (working) {
      service.update(dt, t);
      if (Math.hypot(player.position.x - working.work.x, player.position.z - working.work.z) > 30 || Math.abs(player.position.y - 0.7 - working.y) > 4) { stopWork(); toast('Du gik fra din vagt.'); }
      let shown = false;
      for (const b of service.bubbles()) {
        const v = new THREE.Vector3(b.p.x, b.p.y + 2.6, b.p.z).project(camera);
        if (v.z > 1 || Math.abs(v.x) > 0.9 || Math.abs(v.y) > 0.9 || b.p.distanceTo(player.position) > 25) continue;
        orderEl.style.left = `${(v.x + 1) * 50}%`; orderEl.style.top = `${(1 - v.y) * 50}%`; orderEl.textContent = b.text; shown = true; break;
      }
      orderEl.classList.toggle('show', shown);
    } else { orderEl.classList.remove('show'); if (service.active()) service.update(dt, t); }
    workTick(dt);
    party.update(dt, t);
    const w2 = seat ? tvFor(seat) : null;
    if (w2 && !watching) { toast(`📺 Du ser tv: ${CHANNELS[tvCh]}. R: skift kanal`); camYaw = seat.face + Math.PI; camPitch = 0.25; }
    watching = w2;
    if (watching && (tvT += dt) > 0.1) { tvT = 0; drawChannel(tvCtx, 256, 144, t, tvCh); SCREEN.map.needsUpdate = true; }
    furn.update(player);
    if ((mapT += dt) > 0.3) { mapT = 0; map.update(); }
    // dørene i lejlighederne går op, når du kommer hen til dem
    for (const d of doors) {
      const near = Math.abs(player.position.y - d.y) < 3 && Math.hypot(player.position.x - d.x, player.position.z - d.z) < 2.3;
      const goal = near ? 1.45 : 0; if (Math.abs(goal - d.open) < 0.001 && !near) continue;
      d.open += (goal - d.open) * Math.min(1, dt * 7); d.pivot.rotation.y = d.base + d.open;
    }
    if (furn.placing() && !furn.inFlat(player.position) && !lift) furnKey('q');
    marker.visible = !!task;
    if (task) { const [mx, mz] = task.targets[0]; marker.position.set(mx, groundAt(mx, mz) + 3.2 + Math.sin(t * 3) * 0.3, mz); marker.rotation.y = t; }
    plot.update(dt);
    const umb = weather.rain > 0.3 && !insideBuilding(player.position.x, player.position.z, player.position.y) && !driving && transit.riding() !== 'train' && player.position.y > SWIM_Y + 0.8;
    playerFig.userData.umbrella.visible = umb; if (umb && !carry && !seat) { arms[1].rotation.x = -0.5; arms[1].rotation.z = 0.6; } else arms[1].rotation.z = 0.25;
    // dit hus: døren glider til side
    { const D = playerHome.door; D.t += ((D.open ? 1 : 0) - D.t) * Math.min(1, dt * 4); D.panel.position.z = D.z + D.t * 2.9; D.col.off = D.open; }
    if (sleepT > 0) { sleepT -= dt; if (sleepT < 1.1 && $('fade').classList.contains('show')) { $('fade').classList.remove('show'); weatherFx.set('sol'); weatherFx.setHour(7); updateNPCs.morning(); party.stop(); toast('Du sov godt! Godmorgen, klokken er 7.'); } }
    toast(transit.update(dt, t, player, playerFig));
    action = currentAction(); jobA = jobAction(); const extra = extraAction();
    const ptxt = [action?.text, jobA?.text, extra?.text].filter(Boolean).join(' · ');
    $('prompt').textContent = ptxt;
    $('prompt').classList.toggle('show', !!ptxt);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }

    for (let i = fruits.length - 1; i >= 0; i--) {
      if (fruits[i].position.distanceTo(player.position) < 1.6) {
        scene.remove(fruits[i]); fruits.splice(i, 1);
        score++; $('score').textContent = `${score}/${FRUIT_COUNT}`;
        if (score >= FRUIT_COUNT) win();
      }
    }
    // pil mod nærmeste frugt (eller vejen hjem, hvis du har valgt den på kortet)
    let near = null, nd = Infinity;
    if (guide) {
      const gf = guide.flat, p = player.position;
      if (p.x > gf.rect.minX && p.x < gf.rect.maxX && p.z > gf.rect.minZ && p.z < gf.rect.maxZ && Math.abs(p.y - 0.8 - gf.floorY) < 2) { guide = null; $('near-lbl').textContent = 'Nærmeste'; toast(`Velkommen hjem i ${gf.pent ? 'dit penthouse' : 'din lejlighed'}!`); }
      else { near = { position: new THREE.Vector3(guide.x, p.y, guide.z) }; nd = Math.hypot(guide.x - p.x, guide.z - p.z); if (nd < 3 && !guide.told) { guide.told = true; toast('Tag elevatoren op (E)'); } }
    }
    if (!near) for (const f of fruits) { const d = f.position.distanceTo(player.position); if (d < nd) { nd = d; near = f; } }
    if (near) {
      const ang = Math.atan2(near.position.x - player.position.x, near.position.z - player.position.z) - camYaw;
      $('arrow').style.transform = `rotate(${-ang + Math.PI}rad)`;
      $('dist').textContent = `${Math.round(nd)} m`;
    }
  }

  fruits.forEach((f, i) => { f.rotation.y += dt * 1.5; f.position.y = f.userData.baseY + Math.sin(t * 2 + i) * 0.25; });
  updaters.forEach((u) => u(dt, t));
  weatherFx.indoor = !!lift || !!insideBuilding(camera.position.x, camera.position.z, camera.position.y - 1) || !!insideBuilding(player.position.x, player.position.z, player.position.y);
  weatherFx.update(dt, t, camera);
  updateNPCs(dt, t, player);
  if (!playing) transit.update(dt, t, player, playerFig);
  updateCity(dt, t, player);
  bubbles.forEach((b) => { b.position.y += b.userData.v * dt; if (b.position.y > 30) b.position.y = 0; });

  // kamera der følger, men ikke går under jorden, og som bliver under loftet indenfor
  const inside = lift ? null : insideBuilding(player.position.x, player.position.z, player.position.y);
  const dist = lift ? 9 : inside ? Math.min(camDist, 6.5) : driving ? Math.max(camDist, 13) : camDist;
  if (lift) camPitch += (0.14 - camPitch) * Math.min(1, dt * 2);
  let cx = player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
  let cz = player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
  if (inside) { cx = Math.min(inside.rect.maxX - 0.6, Math.max(inside.rect.minX + 0.6, cx)); cz = Math.min(inside.rect.maxZ - 0.6, Math.max(inside.rect.minZ + 0.6, cz)); }
  let cy = Math.max(player.position.y + Math.sin(camPitch) * dist, lift ? 0 : playerFloor(cx, cz, player.position.y) + 1);
  if (inside) cy = Math.min(cy, inside.ceil - 0.8);
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * (inside ? 14 : lift ? 20 : 10)));
  camera.lookAt(player.position.x, player.position.y + 1, player.position.z);
  sun.position.copy(player.position).add(weather.sunDir);
  sun.target.position.copy(player.position);
  frame++;
  renderer.shadowMap.needsUpdate = frame < 3 || frame % (quality === 'high' ? 2 : 3) === 0;
  bloomPass.enabled = quality === 'high';
  composer.render();
  // automatisk: skift til lav grafik hvis det kører langsomt
  if (playing && autoCheck) {
    if (!fpsT) fpsT = performance.now();
    fpsN++;
    if (performance.now() - fpsT > 4000) { fpsT = (performance.now() - fpsT) / 1000; if (fpsN / fpsT < 32 && quality === 'high') setQuality('low', true); autoCheck = false; }
  }
});

player.position.set(START.x, START.y + 0.8, START.z);
camera.position.set(START.x - 3, player.position.y + 1.6, START.z - 4);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.22, 0.5, 0.92);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
let frame = 0, fpsT = 0, fpsN = 0, quality = loadQuality() || 'high', autoCheck = !loadQuality();
function setQuality(q, auto) {
  quality = q;
  renderer.setPixelRatio(q === 'high' ? Math.min(window.devicePixelRatio, 1.5) : 0.75);
  sun.castShadow = q === 'high';
  renderer.shadowMap.needsUpdate = true;
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  scene.traverse((o) => { if (o.userData.lowHide) o.visible = q === 'high'; });
  renderer.shadowMap.needsUpdate = true;
  $('quality').textContent = q === 'high' ? 'Grafik: høj' : 'Grafik: lav';
  if (!auto) saveQuality(q);
}
$('quality').addEventListener('click', () => { autoCheck = false; setQuality(quality === 'high' ? 'low' : 'high'); });
setQuality(quality, true);
addEventListener('resize', () => {
  composer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
// lille hjælper til test i konsollen
window.__fa = { metro: () => metro, colliders, buildings, shopCounters, pois, doors, map, guide: () => guide, phone, party, service, watching: () => watching, homeFlats, owned, plot, setMoney, job: () => employer, shift: () => shift, task: () => task, working: () => !!working, workplaces, furn, stock, jobInteract, toggleCatalog, furnKey, lift: () => lift, elevators, money: () => money, player, transit, weatherFx, weather, keys, driving: () => driving && driving.speed, playerHome, seatInfo: () => seat && seat.place, carry: () => carry, interact, cam: (y, p, d) => { camYaw = y; camPitch = p; camDist = d; }, action: () => action && action.text };
