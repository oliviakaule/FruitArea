// FruitArea – en åben Frutiger Aero-verden: gå rundt, udforsk glasbyen og saml frugt.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addEnvironment, addGlobe, addLeaves, addDroplets, addSkyDecor } from './world.js';
import { addDistrict, addFarSkyline, addTrees, addFlowers, addRestingBubbles, addSkyIslands, waterMaterial, addCloudsAndPlane } from './details.js';
import { makeFigure, animateFigure } from './character.js';
import { addNPCs } from './npc.js';
import { addCityLife } from './citylife.js';
import { WORLD, WATER_Y, CITY, buildTerrain, groundAt, randomLandSpot } from './terrain.js';

const FRUIT_COUNT = 40;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
scene.add(new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x0a5fe8) }, bottom: { value: new THREE.Color(0xeafaff) } },
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.6+0.2,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
})));

// Lys
scene.add(new THREE.HemisphereLight(0xe4f7ff, 0x4cb830, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 160 });
scene.add(sun, sun.target);

// Landskab, by og natur
const waterFx = waterMaterial();
buildTerrain(scene, waterFx.mat);
const { colliders, towers } = addDistrict(scene, CITY, groundAt);
const updateCity = addCityLife(scene, CITY, groundAt, colliders, towers);
addFarSkyline(scene);
const spots = (n, minR, maxR) => Array.from({ length: n }, () => randomLandSpot(minR, maxR));
addTrees(scene, spots(260, 12, 235).map(([x, y, z]) => [x, y, z, 0.8 + Math.random() * 1.0]));
addFlowers(scene, [...spots(5000, 0, 235), ...spots(1500, 0, 40)]);
addRestingBubbles(scene, spots(30, 10, 200));
const leafSpots = spots(10, 15, 120).map(([x, y, z]) => ({ x, y, z, r: 1.5 }));
const updaters = [addGlobe(scene), addLeaves(scene, leafSpots), addDroplets(scene), addSkyDecor(scene), addCloudsAndPlane(scene), waterFx.update];

// Bobler i luften
const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.95, thickness: 0.2, roughness: 0,
  clearcoat: 1, iridescence: 1, iridescenceIOR: 1.3, transparent: true });
const bubbles = Array.from({ length: 70 }, () => {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.8, 24, 12), bubbleMat);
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
function spawnFruit(inCity) {
  let x, y, z;
  if (inCity) {
    const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 50;
    x = CITY.x + Math.cos(a) * r; z = CITY.z + Math.sin(a) * r;
    if (colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 1.5)) return spawnFruit(true);
    y = groundAt(x, z);
  } else [x, y, z] = randomLandSpot(8, 230);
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
addEventListener('keydown', (e) => { if (keyMap[e.code]) { keys[keyMap[e.code]] = true; e.preventDefault(); } });
addEventListener('keyup', (e) => { if (keyMap[e.code]) keys[keyMap[e.code]] = false; });
document.querySelectorAll('#touch button').forEach((b) => {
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
const START = new THREE.Vector3(CITY.x, 0, CITY.z + 24);
let score = 0, playing = false, onGround = false;
function reset() {
  fruits.forEach((f) => scene.remove(f)); fruits.length = 0;
  for (let i = 0; i < FRUIT_COUNT; i++) spawnFruit(i < 12);
  player.position.set(START.x, groundAt(START.x, START.z) + 1, START.z); vel.set(0, 0, 0);
  score = 0; $('score').textContent = `0/${FRUIT_COUNT}`;
}
$('start').addEventListener('click', () => { reset(); playing = true; $('overlay').classList.add('hidden'); });
function win() {
  playing = false;
  $('msg').textContent = `Du fandt alle ${FRUIT_COUNT} frugter! Godt gået.`;
  $('start').textContent = 'Spil igen';
  $('overlay').classList.remove('hidden');
}
const floorAt = (x, z) => Math.max(groundAt(x, z), WATER_Y - 0.15); // figuren kan gå på vandet
const npcSpots = [
  ...Array.from({ length: 34 }, () => { const a = Math.random() * 6.28, r = 8 + Math.random() * 50; return [CITY.x + Math.cos(a) * r, 0, CITY.z + Math.sin(a) * r]; }),
  ...Array.from({ length: 6 }, (_, i) => [Math.random() * 16 - 8, 0, 50 - i * 18]),
  ...Array.from({ length: 16 }, () => randomLandSpot(15, 220)),
];
const updateNPCs = addNPCs(scene, { count: npcSpots.length, spots: npcSpots, floorAt, colliders, camera });

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (playing) {
    fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    right.set(-fwd.z, 0, fwd.x);
    move.set(0, 0, 0);
    if (keys.fwd) move.add(fwd);
    if (keys.back) move.sub(fwd);
    if (keys.right) move.add(right);
    if (keys.left) move.sub(right);
    const inWater = groundAt(player.position.x, player.position.z) < WATER_Y - 0.2;
    const speed = (keys.run ? 16 : 9) * (inWater ? 0.6 : 1);
    if (move.lengthSq() > 0) {
      move.normalize();
      const target = Math.atan2(move.x, move.z);
      let d = target - player.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      player.rotation.y += d * Math.min(1, dt * 12);
    }
    const k = Math.min(1, (onGround ? 10 : 4) * dt);
    vel.x += (move.x * speed - vel.x) * k;
    vel.z += (move.z * speed - vel.z) * k;
    if (keys.jump && onGround) { vel.y = 12; onGround = false; }
    vel.y -= 28 * dt;
    player.position.addScaledVector(vel, dt);

    // kollision med tårne, kupler og springvand
    for (const c of colliders) {
      const dx = player.position.x - c.x, dz = player.position.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.7;
      if (d < min && d > 0.001) { player.position.x = c.x + (dx / d) * min; player.position.z = c.z + (dz / d) * min; }
    }
    // verdens kant
    const r = Math.hypot(player.position.x, player.position.z);
    if (r > WORLD) { player.position.x *= WORLD / r; player.position.z *= WORLD / r; }

    const g = floorAt(player.position.x, player.position.z);
    if (player.position.y - 0.7 <= g && vel.y <= 0) { player.position.y = g + 0.7; vel.y = 0; onGround = true; }
    else if (player.position.y - 0.7 > g + 0.3) onGround = false;
    if (onGround && player.position.y - 0.7 < g) player.position.y = g + 0.7;

    // gå-animation, og lidt strækning i luften
    const sp = Math.hypot(vel.x, vel.z);
    animateFigure(playerFig, t, onGround ? sp : 0);
    playerFig.position.y -= 0.7;
    const s = onGround ? 1 : 1 + Math.min(0.15, Math.abs(vel.y) * 0.012);
    body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));

    for (let i = fruits.length - 1; i >= 0; i--) {
      if (fruits[i].position.distanceTo(player.position) < 1.6) {
        scene.remove(fruits[i]); fruits.splice(i, 1);
        score++; $('score').textContent = `${score}/${FRUIT_COUNT}`;
        if (score >= FRUIT_COUNT) win();
      }
    }
    // pil mod nærmeste frugt
    let near = null, nd = Infinity;
    for (const f of fruits) { const d = f.position.distanceTo(player.position); if (d < nd) { nd = d; near = f; } }
    if (near) {
      const ang = Math.atan2(near.position.x - player.position.x, near.position.z - player.position.z) - camYaw;
      $('arrow').style.transform = `rotate(${-ang + Math.PI}rad)`;
      $('dist').textContent = `${Math.round(nd)} m`;
    }
  }

  fruits.forEach((f, i) => { f.rotation.y += dt * 1.5; f.position.y = f.userData.baseY + Math.sin(t * 2 + i) * 0.25; });
  updaters.forEach((u) => u(dt, t));
  updateNPCs(dt, t, player);
  updateCity(dt, t, player);
  bubbles.forEach((b) => { b.position.y += b.userData.v * dt; if (b.position.y > 30) b.position.y = 0; });

  // kamera der følger, men ikke går under jorden
  const cx = player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
  const cz = player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
  const cy = Math.max(player.position.y + Math.sin(camPitch) * camDist, floorAt(cx, cz) + 1);
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 10));
  camera.lookAt(player.position.x, player.position.y + 1, player.position.z);
  sun.position.set(player.position.x + 30, player.position.y + 60, player.position.z + 15);
  sun.target.position.copy(player.position);
  composer.render();
});

player.position.set(START.x, groundAt(START.x, START.z) + 1, START.z);
camera.position.set(START.x, player.position.y + 5, START.z + 12);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.5, 0.92));
composer.addPass(new OutputPass());
addEventListener('resize', () => {
  composer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
