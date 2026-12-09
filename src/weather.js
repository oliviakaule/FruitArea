// Vejret skifter: sol, skyet og regn en gang imellem. Regnen er streger i en shader omkring kameraet,
// så den koster næsten ingenting.
import * as THREE from 'three';

export const weather = { rain: 0, cloud: 0, state: 'sol', temp: 24, hour: 10, day: 1, night: 0, sunDir: new THREE.Vector3(30, 60, 15) };
export const glowMats = [];   // materialer der lyser om natten: { mat, day, night }
// Dag og nat: dagen (06-20) varer ca. 7 minutter, natten ca. 2,5 minut
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dayFactor = (h) => smooth(5, 7, h) * (1 - smooth(18.5, 20.5, h));
const dusk = (h) => Math.max(0, 1 - Math.abs(h - 6) / 1.3) + Math.max(0, 1 - Math.abs(h - 19.5) / 1.3);
const STATES = { sol: ['skyet', 70, 120], skyet: [null, 14, 20], regn: ['skyet', 35, 60] };

export function addWeather(scene, { sky, sun, hemi, renderer }) {
  const N = 2600, BOX = 60, HGT = 32;
  const pos = new Float32Array(N * 6), off = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const x = Math.random() * BOX, y = Math.random() * HGT, z = Math.random() * BOX;
    pos.set([x, y, z, x, y, z], i * 6); off[i * 2 + 1] = 0.9;   // hver dråbe er en kort streg
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('off', new THREE.BufferAttribute(off, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 } },
    vertexShader: `uniform float t; uniform vec3 c; attribute float off;
      void main(){ vec3 p = position;
        p.y = c.y - 8.0 + mod(p.y - t * 26.0, ${HGT}.0) + off;
        p.x = c.x + mod(p.x - c.x, ${BOX}.0) - ${BOX / 2}.0; p.z = c.z + mod(p.z - c.z, ${BOX}.0) - ${BOX / 2}.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'uniform float a; void main(){ gl_FragColor = vec4(0.85, 0.93, 1.0, 0.5 * a); }',
  });
  const rain = new THREE.LineSegments(geo, mat); rain.frustumCulled = false; rain.userData.dyn = true; scene.add(rain);

  const skyTop = sky.uniforms.top.value, skyBot = sky.uniforms.bottom.value;
  const C = { top: skyTop.clone(), bot: skyBot.clone(), topR: new THREE.Color(0x6f8aa8), botR: new THREE.Color(0xc4d2de), fog: scene.fog.color.clone(), fogR: new THREE.Color(0xb8c6d2),
    topN: new THREE.Color(0x050f2c), botN: new THREE.Color(0x1c2c58), fogN: new THREE.Color(0x14223f), botD: new THREE.Color(0xffb27a), sunD: new THREE.Color(0xffc890), moon: new THREE.Color(0x9fb8ff), white: new THREE.Color(0xffffff) };
  const tmpC = new THREE.Color();
  // stjerner
  const sp = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.3; sp.set([Math.cos(a) * Math.cos(e) * 560, Math.sin(e) * 560, Math.sin(a) * Math.cos(e) * 560], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(sg, starMat); stars.userData.dyn = true; stars.frustumCulled = false; scene.add(stars);
  const clockHud = document.getElementById('clock');
  const sun0 = sun.intensity, hemi0 = hemi.intensity, exp0 = renderer.toneMappingExposure;
  let timer = 45 + Math.random() * 40, target = { rain: 0, cloud: 0 };
  const hud = document.getElementById('weather');
  const label = () => {
    const icon = weather.state === 'regn' ? '🌧' : weather.state === 'skyet' ? '☁' : weather.night > 0.5 ? '✨' : '☀';
    const name = weather.state === 'regn' ? 'Regn' : weather.state === 'skyet' ? 'Skyet' : weather.night > 0.5 ? 'Klart' : 'Sol';
    hud.textContent = `${icon} ${name} ${Math.round(weather.temp)}°`;
  };
  let wasRain = 'sol';
  function setState(st) {
    weather.state = st;
    target = st === 'regn' ? { rain: 1, cloud: 1 } : st === 'skyet' ? { rain: 0, cloud: 0.6 } : { rain: 0, cloud: 0 };
    const [, a, b] = STATES[st]; timer = a + Math.random() * (b - a);
    label();
  }
  setState('sol');
  const fx = {
    indoor: false,
    set: (st) => setState(st),
    setHour: (h) => { if (h < weather.hour) weather.dayCount = (weather.dayCount || 1) + 1; weather.hour = h; },
    update(dt, t, camera) {
      // uret
      const day0 = weather.hour >= 6 && weather.hour < 20;
      weather.hour += dt * (day0 ? 2 : 4) / 60;
      if (weather.hour >= 24) { weather.hour -= 24; weather.dayCount = (weather.dayCount || 1) + 1; }
      const h = weather.hour, df = dayFactor(h), dk = Math.min(1, dusk(h));
      weather.day = df; weather.night = 1 - df;
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) clockHud.textContent = `${df > 0.5 ? '🕒' : '🌙'} ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`;
      const sa = ((h - 6) / 14) * Math.PI;   // solens bue hen over himlen
      weather.sunDir.set(Math.cos(sa) * 50, Math.max(15, Math.sin(sa) * 60), 18);
      timer -= dt;
      if (timer <= 0) {
        if (weather.state === 'sol') { wasRain = 'sol'; setState('skyet'); }
        else if (weather.state === 'skyet') { const next = wasRain === 'sol' && Math.random() < 0.65 ? 'regn' : 'sol'; wasRain = next; setState(next); }
        else setState('skyet');
      }
      weather.rain += Math.sign(target.rain - weather.rain) * Math.min(Math.abs(target.rain - weather.rain), dt * 0.25);
      weather.cloud += Math.sign(target.cloud - weather.cloud) * Math.min(Math.abs(target.cloud - weather.cloud), dt * 0.2);
      const tempGoal = 24 - weather.cloud * 4 - weather.rain * 4;
      weather.temp += (tempGoal - weather.temp) * Math.min(1, dt * 0.2);
      const k = weather.cloud;
      skyTop.copy(C.top).lerp(C.topR, k).lerp(C.topN, 1 - df); skyBot.copy(C.bot).lerp(C.botR, k).lerp(C.botD, dk * 0.45 * (1 - k)).lerp(C.botN, 1 - df);
      scene.fog.color.copy(C.fog).lerp(C.fogR, k).lerp(C.fogN, 1 - df);
      sun.intensity = sun0 * (1 - 0.6 * k) * df + 0.3 * (1 - df);
      sun.color.copy(C.white).lerp(C.sunD, dk * 0.6).lerp(C.moon, 1 - df);
      hemi.intensity = hemi0 * (1 - 0.15 * k) * (0.45 + 0.55 * df);
      scene.environmentIntensity = 0.45 + 0.55 * df;
      sun.shadow.intensity = 0.15 + 0.85 * df * (1 - 0.5 * k);   // bløde, lyse skygger om natten (ikke kulsorte)
      renderer.toneMappingExposure = exp0 * (1 - 0.12 * k) * (0.75 + 0.25 * df);
      starMat.opacity = (1 - df) * (1 - k) * 0.9; stars.visible = starMat.opacity > 0.02; stars.position.copy(camera.position);
      for (const g of glowMats) g.mat.emissiveIntensity = g.day + (g.night - g.day) * (1 - df);
      mat.uniforms.t.value = t; mat.uniforms.a.value = weather.rain; mat.uniforms.c.value.copy(camera.position);
      rain.visible = weather.rain > 0.01 && !fx.indoor;   // det regner ikke indenfor
      if (Math.floor(t) !== Math.floor(t - dt)) label();
    },
  };
  return fx;
}
