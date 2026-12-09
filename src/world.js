// Frutiger Aero-dekorationer: glasskyline, globus-boble, mælkebøtter, store blanke blade, dråber, skyer og solskin.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Refleksioner: et lille "studie" med himmelgradient som miljøkort, så alt glas og blankt skinner.
export function addEnvironment(renderer, scene) {
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 p; void main(){ vec3 n = normalize(p);
      vec3 sky = mix(vec3(0.85,0.95,1.0), vec3(0.1,0.5,1.0), clamp(n.y*1.5,0.0,1.0));
      vec3 ground = mix(vec3(0.85,0.95,1.0), vec3(0.3,0.75,0.2), clamp(-n.y*3.0,0.0,1.0));
      vec3 c = n.y > 0.0 ? sky : ground;
      c += vec3(1.0) * pow(max(dot(n, normalize(vec3(0.5,0.8,0.25))),0.0), 64.0) * 4.0;
      gl_FragColor = vec4(c,1.0); }`,
  })));
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.6;
}

const windowTex = canvasTexture(128, 256, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, '#dff4ff'); grd.addColorStop(0.5, '#5bb4ff'); grd.addColorStop(1, '#bfe6ff');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(30,90,150,0.45)';
  for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2);
  for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
});
windowTex.wrapS = windowTex.wrapT = THREE.RepeatWrapping;

// Glasskyskrabere på en grøn ring af land langt ude
export function addSkyline(scene) {
  const meadow = new THREE.Mesh(new THREE.RingGeometry(110, 280, 64),
    new THREE.MeshStandardMaterial({ color: 0x3fbf1f, roughness: 0.6 }));
  meadow.rotation.x = -Math.PI / 2; meadow.position.y = -2.9;
  scene.add(meadow);
  const glass = new THREE.MeshPhysicalMaterial({ map: windowTex, metalness: 0.5, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.4 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.2, clearcoat: 1 });
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rand(-0.04, 0.04);
    const r = rand(130, 175);
    const w = rand(7, 13), d = rand(7, 13), h = rand(25, 75);
    const tower = new THREE.Group();
    const m = glass.clone();
    m.map = windowTex.clone(); m.map.needsUpdate = true; m.map.repeat.set(w / 6, h / 12);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.y = h / 2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 2, d * 0.7), white);
    cap.position.y = h + 1;
    tower.add(b, cap);
    if (Math.random() < 0.3) {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 8), white);
      top.position.y = h + 6; tower.add(top);
    }
    tower.position.set(Math.cos(a) * r, -2.9, Math.sin(a) * r);
    tower.rotation.y = -a;
    scene.add(tower);
  }
}

// Stor globus inde i en glasboble
export function addGlobe(scene) {
  const earthTex = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#1e88e5'; g.fillRect(0, 0, w, h);
    const sea = g.createLinearGradient(0, 0, 0, h);
    sea.addColorStop(0, 'rgba(255,255,255,0.35)'); sea.addColorStop(0.5, 'rgba(0,0,0,0)'); sea.addColorStop(1, 'rgba(255,255,255,0.35)');
    for (let i = 0; i < 26; i++) {
      const x = rand(0, w), y = rand(h * 0.2, h * 0.8), r = rand(10, 45);
      g.fillStyle = Math.random() < 0.7 ? '#4fc94a' : '#e8d08a';
      g.beginPath();
      for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2, rr = r * rand(0.6, 1.2); g.lineTo(x + Math.cos(t) * rr * 1.4, y + Math.sin(t) * rr); }
      g.fill();
    }
    g.fillStyle = sea; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(8, 30), rand(2, 6), 0, 0, Math.PI * 2); g.fill(); }
  });
  const group = new THREE.Group();
  const earth = new THREE.Mesh(new THREE.SphereGeometry(9, 48, 32), new THREE.MeshPhysicalMaterial({ map: earthTex, roughness: 0.3, clearcoat: 1 }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(11.5, 48, 32), new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 1, thickness: 0.5, roughness: 0, clearcoat: 1, iridescence: 0.6, transparent: true, opacity: 0.9 }));
  group.add(earth, shell);
  group.position.set(-25, 24, -50);
  scene.add(group);
  return (dt) => { earth.rotation.y += dt * 0.08; group.position.y = 26 + Math.sin(performance.now() / 2000) * 0.8; };
}

// Mælkebøtter og græstotter på øerne
export function addMeadows(scene, islands) {
  const spots = [];
  islands.forEach((is) => {
    const n = Math.round(is.r * is.r * 0.9);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (is.r - 0.4);
      spots.push([is.x + Math.cos(a) * d, is.y, is.z + Math.sin(a) * d]);
    }
  });
  const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff4ff, emissiveIntensity: 0.15, roughness: 0.9 }), spots.length);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.03, 1), new THREE.MeshStandardMaterial({ color: 0x5cbf3a }), spots.length);
  const blade = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.7, 4), new THREE.MeshStandardMaterial({ color: 0x5fd22f, roughness: 0.4 }), spots.length * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  spots.forEach(([x, y, z], i) => {
    const h = rand(0.4, 0.9);
    m.compose(p.set(x, y + h / 2, z), q.identity(), s.set(1, h, 1)); stem.setMatrixAt(i, m);
    const k = rand(0.8, 1.3);
    m.compose(p.set(x, y + h, z), q.identity(), s.set(k, k, k)); puff.setMatrixAt(i, m);
    for (let j = 0; j < 2; j++) {
      q.setFromEuler(e.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3)));
      m.compose(p.set(x + rand(-0.4, 0.4), y + 0.3, z + rand(-0.4, 0.4)), q, s.set(1, rand(0.6, 1.2), 1));
      blade.setMatrixAt(i * 2 + j, m);
    }
  });
  scene.add(puff, stem, blade);
}

// Store blanke blade, der vokser op fra øerne, og blade der svæver i luften
function leafGeometry(len) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(len * 0.35, len * 0.2, len * 0.3, len * 0.75, 0, len);
  sh.bezierCurveTo(-len * 0.3, len * 0.75, -len * 0.35, len * 0.2, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { // bøj bladet
    const y = pos.getY(i) / len, x = pos.getX(i);
    pos.setZ(i, -y * y * len * 0.35 - Math.abs(x) * 0.25);
  }
  g.computeVertexNormals();
  return g;
}
export function addLeaves(scene, islands) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x62d43c, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color(0xd8ffb0) });
  [[1, 0.6], [4, 2.2], [6, 4.1], [9, 5.2]].forEach(([i, rot]) => {
    const is = islands[i];
    const leaf = new THREE.Mesh(leafGeometry(rand(4, 6)), mat);
    leaf.position.set(is.x + Math.cos(rot) * (is.r - 0.8), is.y, is.z + Math.sin(rot) * (is.r - 0.8));
    leaf.rotation.set(-0.15, -rot + Math.PI / 2, 0);
    leaf.castShadow = true;
    scene.add(leaf);
  });
  const floaters = Array.from({ length: 10 }, () => {
    const l = new THREE.Mesh(leafGeometry(rand(1, 2)), mat);
    l.position.set(rand(-40, 40), rand(4, 18), rand(-40, 40));
    l.userData.spin = rand(0.2, 0.6);
    scene.add(l);
    return l;
  });
  return (dt, t) => floaters.forEach((l, i) => {
    l.rotation.set(Math.sin(t * l.userData.spin + i) * 0.6, t * l.userData.spin, Math.cos(t * 0.5 + i) * 0.4);
    l.position.y += Math.sin(t + i) * 0.01;
  });
}

// Vanddråber
export function addDroplets(scene) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, a = t * Math.PI;
    pts.push(new THREE.Vector2(Math.sin(a) * (1 - t * 0.55) * 0.6 * Math.pow(1 - t, 0.4) + 0.0001, -Math.cos(a) * 0.7 + t * 0.4));
  }
  const geo = new THREE.LatheGeometry(pts, 24);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x7fd4ff, transmission: 0.9, thickness: 0.6, roughness: 0, clearcoat: 1, ior: 1.33, transparent: true });
  const drops = Array.from({ length: 14 }, () => {
    const d = new THREE.Mesh(geo, mat);
    d.scale.setScalar(rand(0.8, 2));
    d.position.set(rand(-35, 35), rand(3, 16), rand(-35, 35));
    d.userData.base = d.position.y;
    scene.add(d);
    return d;
  });
  return (dt, t) => drops.forEach((d, i) => { d.position.y = d.userData.base + Math.sin(t * 0.8 + i) * 0.6; d.rotation.y += dt * 0.3; });
}

// Bløde skyer og solskin
export function addSkyDecor(scene) {
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 1, transparent: true, opacity: 0.95 });
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(rand(3, 6), 16, 12), cloudMat);
      s.position.set(rand(-8, 8), rand(-1, 2), rand(-3, 3)); s.scale.y = 0.7;
      c.add(s);
    }
    const a = Math.random() * Math.PI * 2, r = rand(100, 160);
    c.position.set(Math.cos(a) * r, rand(80, 110), Math.sin(a) * r);
    scene.add(c);
    clouds.push(c);
  }
  const glow = canvasTexture(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.15, 'rgba(255,255,240,0.9)');
    r.addColorStop(0.4, 'rgba(200,235,255,0.25)'); r.addColorStop(1, 'rgba(200,235,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunSprite.scale.setScalar(70);
  sunSprite.position.set(110, 150, 50);
  scene.add(sunSprite);
  // Store gennemsigtige ringe på himlen
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, fog: false });
  [[60, 0.5, 40, -1.1], [45, 0.3, -60, 0.8]].forEach(([R, tube, x, ry]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 8, 96), ringMat);
    ring.position.set(x, 40, -150); ring.rotation.y = ry;
    scene.add(ring);
  });
  return (dt) => clouds.forEach((c) => { c.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.005); });
}
