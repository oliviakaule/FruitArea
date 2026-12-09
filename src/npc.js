// NPC'er i mange farver, der går rundt, stopper op og hilser på spilleren.
import * as THREE from 'three';
import { makeFigure, animateFigure } from './character.js';

const COLORS = [0x37d43a, 0xff8a1e, 0xff4fa3, 0xa45cff, 0xffd21e, 0xff3b3b, 0x1ee0c8, 0x7fe24f, 0xff6fd8, 0x3a7bff];
const LINES = [
  'Hej! Skønt vejr i dag, ikke?', 'Har du set frugten ved floden?', 'Jeg elsker boblerne her!', 'Glasbyen er så flot i solen.',
  'Pas på, du ikke falder i vandet.', 'Hej hej!', 'Jeg er på vej til springvandet.', 'Mælkebøtterne dufter af sommer.',
  'Prøv at løbe med Shift!', 'Der gemmer sig frugt mellem tårnene.', 'Velkommen til FruitArea!', 'Hvor mange frugter har du fundet?',
];
const rand = (a, b) => a + Math.random() * (b - a);

export function addNPCs(scene, { count, spots, floorAt, colliders, camera }) {
  const bubble = document.getElementById('speech');
  const npcs = spots.slice(0, count).map(([x, , z], i) => {
    const root = new THREE.Group();
    const fig = makeFigure(COLORS[i % COLORS.length]);
    const sc = rand(0.85, 1.1);
    fig.scale.setScalar(sc);
    root.add(fig);
    root.position.set(x, floorAt(x, z), z);
    scene.add(root);
    return { root, fig, home: new THREE.Vector2(x, z), target: new THREE.Vector2(x, z), wait: rand(0, 3), speed: rand(1.8, 3), line: LINES[i % LINES.length], vx: 0, vz: 0, phase: rand(0, 10) };
  });
  const tmp = new THREE.Vector3();

  function pickTarget(n) {
    const a = rand(0, Math.PI * 2), r = rand(5, 22);
    n.target.set(n.home.x + Math.cos(a) * r, n.home.y + Math.sin(a) * r);
  }

  return (dt, t, player) => {
    let talker = null, td = 4.5;
    for (const n of npcs) {
      const p = n.root.position;
      const dPlayer = Math.hypot(player.position.x - p.x, player.position.z - p.z);
      let moving = false;
      if (dPlayer < 4.5) {
        // stop og kig på spilleren
        const ang = Math.atan2(player.position.x - p.x, player.position.z - p.z);
        let d = ang - n.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        n.root.rotation.y += d * Math.min(1, dt * 6);
        if (dPlayer < td) { td = dPlayer; talker = n; }
      } else if (n.wait > 0) {
        n.wait -= dt;
      } else {
        const dx = n.target.x - p.x, dz = n.target.y - p.z, d = Math.hypot(dx, dz);
        if (d < 0.6) { n.wait = rand(1, 5); pickTarget(n); }
        else {
          p.x += (dx / d) * n.speed * dt; p.z += (dz / d) * n.speed * dt;
          const ang = Math.atan2(dx, dz);
          let da = ang - n.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
          n.root.rotation.y += da * Math.min(1, dt * 5);
          moving = true;
        }
      }
      // undgå tårne og kupler
      for (const c of colliders) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.7;
        if (d < min && d > 0.001) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; pickTarget(n); }
      }
      // skub spilleren blidt væk, så man ikke går igennem hinanden
      if (dPlayer < 1.3 && dPlayer > 0.001) {
        const k = (1.3 - dPlayer) / dPlayer;
        player.position.x += (player.position.x - p.x) * k; player.position.z += (player.position.z - p.z) * k;
      }
      p.y = floorAt(p.x, p.z);
      animateFigure(n.fig, t + n.phase, moving ? n.speed : 0);
    }
    // taleboble over den nærmeste NPC
    if (talker) {
      tmp.copy(talker.root.position); tmp.y += 2.6;
      tmp.project(camera);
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
