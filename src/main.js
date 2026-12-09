// FruitArea – hop mellem svævende øer og saml frugt. Frutiger Aero-stil.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addEnvironment, addGlobe, addLeaves, addDroplets, addSkyDecor } from './world.js';
import { addCity, addTrees, addFlowers, addIslandDetails, waterMaterial, addCloudsAndPlane } from './details.js';

const GAME_TIME = 90;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd8f2ff, 140, 420);
addEnvironment(renderer, scene);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 900);

// Himmel
scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { top: { value: new THREE.Color(0x0a5fe8) }, bottom: { value: new THREE.Color(0xeafaff) } },
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.6+0.25,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
})));

// Lys
scene.add(new THREE.HemisphereLight(0xe4f7ff, 0x4cb830, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(20, 40, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 120 });
scene.add(sun);

// Vand
const waterFx = waterMaterial();
const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), waterFx.mat);
water.rotation.x = -Math.PI / 2;
water.position.y = -3;
scene.add(water);

// Øer: [x, z, radius, højde]
const islandData = [
  [0, 0, 9, 0], [16, -6, 5, 1.5], [26, 6, 6, 3], [10, 14, 5, 2], [0, 25, 4.5, 3],
  [-16, 8, 6, 1.5], [-20, -6, 5, 2.5], [-6, -16, 5.5, 2], [5, -24, 4, 3], [27, -12, 5, 3.5],
];
const grassMat = new THREE.MeshStandardMaterial({ color: 0x34b018, roughness: 0.5 });
const dirtMat = new THREE.MeshStandardMaterial({ color: 0xc9a56b, roughness: 0.9 });
const islands = islandData.map(([x, z, r, h]) => {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, 0.8, 40), grassMat);
  top.position.y = -0.4; top.receiveShadow = true; top.castShadow = true;
  const base = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * 1.2, 40), dirtMat);
  base.rotation.x = Math.PI; base.position.y = -0.8 - r * 0.6;
  g.add(top, base);
  g.position.set(x, h, z);
  scene.add(g);
  return { x, z, r, y: h };
});

const leafMat = new THREE.MeshPhysicalMaterial({ color: 0x4cc93a, roughness: 0.25, clearcoat: 0.8 });

// Frutiger Aero-verden omkring øerne
addCity(scene);
addTrees(scene, islands);
addFlowers(scene, islands);
addIslandDetails(scene, islands);
const updaters = [addGlobe(scene), addLeaves(scene, islands), addDroplets(scene), addSkyDecor(scene), addCloudsAndPlane(scene), waterFx.update];

// Bobler i luften
const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.95, thickness: 0.2, roughness: 0,
  clearcoat: 1, iridescence: 1, iridescenceIOR: 1.3, transparent: true });
const bubbles = Array.from({ length: 40 }, () => {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.8, 24, 12), bubbleMat);
  b.position.set((Math.random() - 0.5) * 80, -3 + Math.random() * 20, (Math.random() - 0.5) * 80);
  b.userData.v = 0.4 + Math.random() * 0.8;
  scene.add(b);
  return b;
});

// Spilleren: en blank aqua-boble med øjne
const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.SphereGeometry(0.7, 32, 24), new THREE.MeshPhysicalMaterial({
  color: 0x29c4ff, roughness: 0.1, clearcoat: 1, iridescence: 0.4 }));
body.castShadow = true;
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0a2a44 });
const shine = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
shine.position.set(-0.3, 0.4, 0.45);
[-0.22, 0.22].forEach((ex) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), eyeMat); e.position.set(ex, 0.12, 0.64); body.add(e); });
body.add(shine);
player.add(body);
scene.add(player);

// Frugt: æble, appelsin, kiwi, blomme
const fruitKinds = [0xff3b3b, 0xffa21f, 0x9bd23c, 0xa64dff];
const fruits = [];
function spawnFruit() {
  const is = islands[Math.floor(Math.random() * islands.length)];
  const a = Math.random() * Math.PI * 2, d = Math.random() * (is.r - 1.2);
  const f = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), new THREE.MeshPhysicalMaterial({
    color: fruitKinds[Math.floor(Math.random() * fruitKinds.length)], roughness: 0.15, clearcoat: 1 }));
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), leafMat);
  leaf.scale.set(1, 0.4, 2); leaf.position.set(0.1, 0.48, 0);
  ball.castShadow = true;
  f.add(ball, leaf);
  f.position.set(is.x + Math.cos(a) * d, is.y + 1, is.z + Math.sin(a) * d);
  f.userData.baseY = f.position.y;
  scene.add(f);
  fruits.push(f);
}

// Input
const keys = {};
const keyMap = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump' };
addEventListener('keydown', (e) => { if (keyMap[e.code]) { keys[keyMap[e.code]] = true; e.preventDefault(); } });
addEventListener('keyup', (e) => { if (keyMap[e.code]) keys[keyMap[e.code]] = false; });
document.querySelectorAll('#touch button').forEach((b) => {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[b.dataset.k] = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => { keys[b.dataset.k] = false; }));
});
let camYaw = 0, camPitch = 0.45, dragging = false, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastX) * 0.005;
  camPitch = Math.min(1.2, Math.max(0.1, camPitch + (e.clientY - lastY) * 0.004));
  lastX = e.clientX; lastY = e.clientY;
});

// Spiltilstand
const $ = (id) => document.getElementById(id);
const vel = new THREE.Vector3();
let score = 0, timeLeft = GAME_TIME, playing = false, onGround = false;
function reset() {
  fruits.forEach((f) => scene.remove(f)); fruits.length = 0;
  for (let i = 0; i < 14; i++) spawnFruit();
  player.position.set(0, 2, 0); vel.set(0, 0, 0);
  score = 0; timeLeft = GAME_TIME;
  $('score').textContent = 0;
}
$('start').addEventListener('click', () => { reset(); playing = true; $('overlay').classList.add('hidden'); });
function endGame() {
  playing = false;
  $('msg').textContent = `Tiden er gået! Du samlede ${score} frugt${score === 1 ? '' : 'er'}.`;
  $('start').textContent = 'Spil igen';
  $('overlay').classList.remove('hidden');
}

function groundBelow(p) {
  let best = null;
  for (const is of islands) {
    const dx = p.x - is.x, dz = p.z - is.z;
    if (dx * dx + dz * dz < is.r * is.r && p.y >= is.y - 0.3 && (best === null || is.y > best)) best = is.y;
  }
  return best;
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (playing) {
    timeLeft -= dt;
    $('time').textContent = Math.max(0, Math.ceil(timeLeft));
    if (timeLeft <= 0) endGame();

    fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    right.set(-fwd.z, 0, fwd.x);
    move.set(0, 0, 0);
    if (keys.fwd) move.add(fwd);
    if (keys.back) move.sub(fwd);
    if (keys.right) move.add(right);
    if (keys.left) move.sub(right);
    if (move.lengthSq() > 0) {
      move.normalize();
      player.rotation.y = Math.atan2(move.x, move.z);
    }
    const accel = onGround ? 40 : 18;
    vel.x += (move.x * 9 - vel.x) * Math.min(1, accel * dt / 9 * 2);
    vel.z += (move.z * 9 - vel.z) * Math.min(1, accel * dt / 9 * 2);
    if (keys.jump && onGround) { vel.y = 12; onGround = false; }
    vel.y -= 28 * dt;
    player.position.addScaledVector(vel, dt);

    const g = groundBelow(player.position);
    const feet = player.position.y - 0.7;
    if (g !== null && feet <= g && vel.y <= 0) { player.position.y = g + 0.7; vel.y = 0; onGround = true; }
    else onGround = false;
    if (player.position.y < -4) { player.position.set(0, 3, 0); vel.set(0, 0, 0); timeLeft = Math.max(0, timeLeft - 3); }

    // Squash and stretch
    const s = onGround ? 1 : 1 + Math.min(0.25, Math.abs(vel.y) * 0.02);
    body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));

    for (let i = fruits.length - 1; i >= 0; i--) {
      if (fruits[i].position.distanceTo(player.position) < 1.3) {
        scene.remove(fruits[i]); fruits.splice(i, 1);
        score++; $('score').textContent = score;
        spawnFruit();
      }
    }
  }

  fruits.forEach((f, i) => { f.rotation.y += dt * 1.5; f.position.y = f.userData.baseY + Math.sin(t * 2 + i) * 0.2; });
  updaters.forEach((u) => u(dt, t));
  bubbles.forEach((b) => { b.position.y += b.userData.v * dt; if (b.position.y > 20) b.position.y = -3; });

  const camDist = 10;
  camera.position.set(
    player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
    player.position.y + Math.sin(camPitch) * camDist,
    player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist);
  camera.lookAt(player.position.x, player.position.y + 1, player.position.z);
  sun.position.set(player.position.x + 20, 40, player.position.z + 10);
  sun.target.position.copy(player.position);
  sun.target.updateMatrixWorld();
  composer.render();
});

player.position.set(0, 2, 0);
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
