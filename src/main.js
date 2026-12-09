// FruitArea – grundscene i Frutiger Aero-stil: himmel, vand, græs og blanke bobler.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfe8ff, 40, 120);

// Himmel som gradient-kugle
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(200, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(0x2f9bff) }, bottom: { value: new THREE.Color(0xe6f8ff) } },
    vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vPos; void main(){ float h = clamp(normalize(vPos).y*1.5+0.3,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
  })
);
scene.add(sky);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 6, 16);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xdff6ff, 0x7ccf5a, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(10, 20, 8);
scene.add(sun);

// Græsø og vand
const island = new THREE.Mesh(
  new THREE.CylinderGeometry(10, 11, 1, 48),
  new THREE.MeshStandardMaterial({ color: 0x6fd14f, roughness: 0.6 })
);
island.position.y = -0.5;
scene.add(island);

const water = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshPhysicalMaterial({ color: 0x3fb8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 })
);
water.rotation.x = -Math.PI / 2;
water.position.y = -0.8;
scene.add(water);

// Blanke bobler der svæver
const bubbleMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, transmission: 0.9, thickness: 0.3, roughness: 0, clearcoat: 1,
  iridescence: 1, iridescenceIOR: 1.3, transparent: true,
});
const bubbles = [];
for (let i = 0; i < 25; i++) {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.6, 32, 16), bubbleMat);
  b.position.set((Math.random() - 0.5) * 30, Math.random() * 10, (Math.random() - 0.5) * 30);
  b.userData.speed = 0.3 + Math.random() * 0.7;
  scene.add(b);
  bubbles.push(b);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  const t = clock.elapsedTime;
  for (const b of bubbles) {
    b.position.y += b.userData.speed * dt;
    b.position.x += Math.sin(t + b.id) * 0.005;
    if (b.position.y > 14) b.position.y = -0.5;
  }
  controls.update();
  renderer.render(scene, camera);
});
