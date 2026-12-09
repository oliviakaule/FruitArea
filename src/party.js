// Fest i din lejlighed: venner der danser, en diskokugle og farvede lyspletter på gulvet.
import * as THREE from 'three';
import { makeFigure, animateFigure } from './character.js';

const NAMES = { Mia: 0xff4fa3, Noah: 0x1e8fff, Ella: 0xa45cff, Oskar: 0xff8a1e, Freja: 0x37d43a, Lukas: 0xffd21e, Ida: 0x1ee0c8, Malte: 0xff3b3b };

export function createParty(scene) {
  let flat = null, group = null, t0 = 0;
  const guests = [], spots = [];
  function addGuest(name) {
    if (!flat || guests.some((g) => g.name === name)) return;
    const fig = makeFigure(NAMES[name] ?? 0xffffff), r = flat.rect;
    const x = r.minX + 2 + Math.random() * (r.maxX - r.minX - 4), z = r.minZ + 2 + Math.random() * (r.maxZ - r.minZ - 4);
    fig.position.set(x, flat.floorY, z); fig.rotation.y = Math.random() * 6; fig.userData.dyn = true; group.add(fig);
    guests.push({ name, fig, ph: Math.random() * 6, x, z });
  }
  return {
    active: () => !!flat,
    guests: () => guests.length,
    start(f) {
      if (flat) return false;
      flat = f; group = new THREE.Group(); group.userData.dyn = true; scene.add(group); t0 = 0;
      const cx = (f.rect.minX + f.rect.maxX) / 2, cz = (f.rect.minZ + f.rect.maxZ) / 2;
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, flatShading: true, emissive: 0x99bbff, emissiveIntensity: 0.4 }));
      ball.position.set(cx, f.floorY + 2.5, cz); group.add(ball); group.userData.ball = ball;
      const cols = [0xff4fa3, 0x5fd3ff, 0x9be83a, 0xffd21e, 0xa45cff];
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ color: cols[i % 5], transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; group.add(m); spots.push({ m, a: (i / 10) * Math.PI * 2, r: 1.5 + (i % 3) * 1.6 });
      }
      ['Mia', 'Noah', 'Ella', 'Oskar'].forEach(addGuest);
      return true;
    },
    invite: addGuest,
    stop() { if (!flat) return; scene.remove(group); group = null; flat = null; guests.length = 0; spots.length = 0; },
    update(dt, t) {
      if (!flat) return;
      t0 += dt;
      const cx = (flat.rect.minX + flat.rect.maxX) / 2, cz = (flat.rect.minZ + flat.rect.maxZ) / 2, hw = (flat.rect.maxX - flat.rect.minX) / 2 - 0.8, hd = (flat.rect.maxZ - flat.rect.minZ) / 2 - 0.8;
      group.userData.ball.rotation.y += dt * 1.5;
      spots.forEach((s) => { const a = s.a + t * 0.8; s.m.position.set(cx + Math.max(-hw, Math.min(hw, Math.cos(a) * s.r)), flat.floorY + 0.06, cz + Math.max(-hd, Math.min(hd, Math.sin(a * 1.3) * s.r))); });
      guests.forEach((g) => {
        animateFigure(g.fig, t * 1.6 + g.ph, 0);
        g.fig.position.y = flat.floorY + Math.abs(Math.sin(t * 6 + g.ph)) * 0.25;
        g.fig.rotation.y += dt * (g.ph > 3 ? 1.2 : -0.9);
        const { arms } = g.fig.userData; arms[0].rotation.x = -2.6 + Math.sin(t * 6 + g.ph) * 0.4; arms[1].rotation.x = -2.6 + Math.cos(t * 6 + g.ph) * 0.4;
      });
    },
  };
}
