// Vejret skifter: sol, skyet og regn en gang imellem. Regnen er streger i en shader omkring kameraet,
// så den koster næsten ingenting.
import * as THREE from 'three';

export const weather = { rain: 0, cloud: 0, state: 'sol', temp: 24 };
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
  const C = { top: skyTop.clone(), bot: skyBot.clone(), topR: new THREE.Color(0x6f8aa8), botR: new THREE.Color(0xc4d2de), fog: scene.fog.color.clone(), fogR: new THREE.Color(0xb8c6d2) };
  const sun0 = sun.intensity, hemi0 = hemi.intensity, exp0 = renderer.toneMappingExposure;
  let timer = 45 + Math.random() * 40, target = { rain: 0, cloud: 0 };
  const hud = document.getElementById('weather');
  const label = () => {
    const icon = weather.state === 'regn' ? '🌧' : weather.state === 'skyet' ? '⛅' : '☀';
    const name = weather.state === 'regn' ? 'Regn' : weather.state === 'skyet' ? 'Skyet' : 'Sol';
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
  return {
    set: (st) => setState(st),
    update(dt, t, camera) {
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
      skyTop.copy(C.top).lerp(C.topR, k); skyBot.copy(C.bot).lerp(C.botR, k);
      scene.fog.color.copy(C.fog).lerp(C.fogR, k);
      sun.intensity = sun0 * (1 - 0.6 * k); hemi.intensity = hemi0 * (1 - 0.15 * k);
      renderer.toneMappingExposure = exp0 * (1 - 0.12 * k);
      mat.uniforms.t.value = t; mat.uniforms.a.value = weather.rain; mat.uniforms.c.value.copy(camera.position);
      rain.visible = weather.rain > 0.01;
      if (Math.floor(t) !== Math.floor(t - dt)) label();
    },
  };
}
