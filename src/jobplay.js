// Arbejde bag disken: kunder stiller sig i kø, du tager imod ordren, laver den og giver dem den.
// Nogle steder sætter kunderne sig ved et bord, og så skal du gå hen og tage imod bestillingen og komme med maden.
import * as THREE from 'three';
import { makeFigure, animateFigure, holdItem } from './character.js';

const COLORS = [0x37d43a, 0xff8a1e, 0xff4fa3, 0xa45cff, 0xffd21e, 0xff3b3b, 0x1ee0c8, 0x3a7bff];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const MAKE = { cup: 'Laver', food: 'Laver', ice: 'Laver', box: 'Pakker' };
const HAPPY = ['Tusind tak!', 'Mmm, perfekt!', 'Du er den bedste!', 'Super hurtigt!', 'Tak, hav en god dag!'];
const ANGRY = ['Øv, det tog for lang tid. Jeg går.', 'Jeg gider ikke vente mere!'];

export function createService(scene, { onPay, onHold }) {
  const custs = [];
  let wp = null, spawnT = 2, prep = null, served = 0, holding = null, ticket = null, missed = 0;
  const markMat = new THREE.MeshStandardMaterial({ color: 0x9be83a, emissive: 0x5fd03a, emissiveIntensity: 1.4 });
  const ahead = (k) => [wp.ask[0] + wp.f[0] * k, wp.ask[1] + wp.f[1] * k];
  function spawn() {
    const queue = custs.filter((c) => c.mode === 'counter' && c.state !== 'leave').length;
    const atTables = custs.filter((c) => c.mode === 'table' && c.state !== 'leave').length;
    const free = wp.seats.filter((s) => !s.occupied);
    const mode = free.length && atTables < 2 && Math.random() < 0.45 ? 'table' : queue < 4 ? 'counter' : null;
    if (!mode) return;
    const fig = makeFigure(pick(COLORS)); fig.scale.setScalar(rand(0.88, 1.02));
    const root = new THREE.Group(); root.add(fig); root.userData.dyn = true; scene.add(root);
    const mark = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 12), markMat); mark.rotation.x = Math.PI; mark.visible = false; root.add(mark);
    const [x, z] = ahead(7 + rand(-1, 1));
    root.position.set(x, wp.y, z); root.scale.setScalar(0.01);
    const [what, item] = pick(wp.menu);
    const c = { root, fig, mark, mode, what, item, state: 'walk', wait: 0, phase: rand(0, 9), line: '', seat: null, t: 0 };
    if (mode === 'table') { c.seat = free[Math.floor(Math.random() * free.length)]; c.seat.occupied = c; }
    custs.push(c);
  }
  function target(c) {
    if (c.state === 'leave') return c.exit;
    if (c.mode === 'table') return c.seat.seat ? [c.seat.x + Math.sin(c.seat.face) * 1.1, c.seat.z + Math.cos(c.seat.face) * 1.1] : [c.seat.x, c.seat.z];
    const i = custs.filter((o) => o.mode === 'counter' && o.state !== 'leave').indexOf(c);
    return ahead(i * 1.3);
  }
  function leave(c, line) {
    c.state = 'leave'; c.line = line; c.mark.visible = false; c.sitting = false;
    if (c.seat) { c.seat.occupied = null; }
    c.exit = ahead(8); if (holding?.c === c) { holding = null; onHold(null); } if (ticket === c) ticket = null; if (prep?.c === c) prep = null;
  }
  const front = () => custs.find((c) => c.mode === 'counter' && c.state === 'queue');
  const tipFor = (c) => Math.round((c.mode === 'table' ? 6 : 3) + wp.lvl() * (c.mode === 'table' ? 2 : 1));
  return {
    start(w) { wp = w; spawnT = 1.5; served = 0; missed = 0; },
    stop() { custs.forEach((c) => c.state !== 'leave' && leave(c, 'Nå, de lukker vist.')); wp = null; prep = null; ticket = null; if (holding) { holding = null; onHold(null); } },
    active: () => !!wp,
    info: () => ({ queue: custs.filter((c) => c.mode === 'counter' && c.state !== 'leave').length, tables: custs.filter((c) => c.mode === 'table' && c.state !== 'leave').length, served, missed }),
    // det du kan gøre lige nu med E
    action(P) {
      if (!wp) return null;
      const near = (x, z, r) => Math.hypot(x - P.x, z - P.z) < r && Math.abs(P.y - 0.7 - wp.y) < 1.5;
      const atCounter = near(wp.work.x, wp.work.z, 2.6);
      if (holding) {
        const c = holding.c, [tx, tz] = c.mode === 'table' ? [c.root.position.x, c.root.position.z] : ahead(0);
        if (c.mode === 'table' ? near(tx, tz, 2.4) : atCounter) return { text: `E: Giv ${c.what} til kunden`, run: () => {
          const tip = tipFor(c); served++; holding = null; onHold(null);
          if (c.mode === 'table') { c.state = 'eat'; c.t = rand(6, 10); c.line = pick(HAPPY); c.item2 = c.item; } else leave(c, pick(HAPPY));
          onPay(tip); return `Kunden fik ${c.what}. +${tip} kr i drikkepenge!`;
        } };
        return { text: c.mode === 'table' ? `Gå hen til bordet med ${c.what}` : `Giv ${c.what} til kunden ved disken` };
      }
      if (prep) return { text: `${MAKE[prep.c.item] || 'Laver'} ${prep.c.what} ${'▮'.repeat(Math.ceil(prep.t / prep.d * 6))}${'▯'.repeat(6 - Math.ceil(prep.t / prep.d * 6))}` };
      for (const c of custs) if (c.mode === 'table' && c.state === 'waitOrder' && near(c.root.position.x, c.root.position.z, 2.4)) return { text: 'E: Tag imod bestillingen', run: () => { c.state = 'waitFood'; c.wait = 0; c.mark.visible = false; ticket = ticket || c; c.line = `${cap(c.what)}, tak!`; return `Bestilling: ${c.what}. Gå om bag disken og lav den.`; } };
      if (atCounter) {
        const tc = ticket || custs.find((c) => c.mode === 'table' && c.state === 'waitFood');
        if (tc) return { text: `E: ${MAKE[tc.item] || 'Lav'} ${tc.what} til bordet`, run: () => { ticket = null; prep = { c: tc, t: 0, d: 2 }; return null; } };
        const f = front();
        if (f && f.state === 'queue') return { text: `E: Tag imod ordren: ${f.what}`, run: () => { f.state = 'making'; f.line = 'Tak, jeg venter her.'; prep = { c: f, t: 0, d: 1.8 }; return null; } };
        return { text: custs.some((c) => c.state !== 'leave') ? 'Vent på næste kunde' : 'Ingen kunder lige nu …' };
      }
      return null;
    },
    // boblen over den kunde, du skal tage dig af
    bubbles() {
      const list = [holding?.c, front(), ...custs.filter((o) => o.mode === 'table' && o.state === 'waitOrder'), ...custs.filter((o) => o.state === 'leave')];
      return list.filter((c) => c && c.line).map((c) => ({ p: c.root.position, text: c.line }));
    },
    update(dt, t) {
      if (wp && (spawnT -= dt) <= 0) { spawnT = rand(6, 11); spawn(); }
      if (prep && (prep.t += dt) >= prep.d) { holding = { c: prep.c }; onHold(prep.c.item); prep = null; }
      for (let i = custs.length - 1; i >= 0; i--) {
        const c = custs[i], r = c.root, [tx, tz] = target(c);
        const dx = tx - r.position.x, dz = tz - r.position.z, d = Math.hypot(dx, dz);
        const s = Math.min(1, r.scale.x + dt * 3); r.scale.setScalar(c.state === 'leave' && d < 0.6 ? Math.max(0.01, r.scale.x - dt * 3) : s);
        let speed = 0;
        if (d > 0.15 && !c.sitting) { const k = Math.min(1, (2.4 * dt) / d); r.position.x += dx * k; r.position.z += dz * k; r.rotation.y = Math.atan2(dx, dz); speed = 2.4; }
        else if (c.state === 'walk') {
          if (c.mode === 'table') { c.sitting = true; c.state = 'waitOrder'; c.mark.visible = true; c.line = 'Undskyld, må jeg bestille?'; r.position.set(c.seat.x, wp.y, c.seat.z); r.rotation.y = c.seat.face; }
          else { c.state = 'queue'; c.line = `${cap(c.what)}, tak!`; }
        } else if (c.mode === 'counter' && c.state !== 'leave') r.rotation.y = Math.atan2(-wp.f[0], -wp.f[1]);
        if (c.state === 'leave' && d < 0.6 && r.scale.x <= 0.02) { scene.remove(r); custs.splice(i, 1); continue; }
        // tålmodighed
        if (['queue', 'waitOrder', 'waitFood'].includes(c.state) && !(c.state === 'queue' && front() !== c)) {
          c.wait += dt;
          if (c.wait > (c.state === 'waitFood' ? 70 : 40)) { missed++; leave(c, pick(ANGRY)); }
        }
        if (c.state === 'eat' && (c.t -= dt) <= 0) leave(c, 'Det smagte dejligt. Farvel!');
        animateFigure(c.fig, t + c.phase, speed);
        if (c.sitting) { c.fig.position.y = (c.seat.sh ?? 0.5) - 0.1; c.fig.userData.arms[0].rotation.x = c.fig.userData.arms[1].rotation.x = c.state === 'eat' ? -1.2 + Math.sin(t * 5) * 0.4 : -0.6; }
        holdItem(c.fig, c.state === 'eat' || (c.state === 'leave' && c.mode === 'counter' && c.line && HAPPY.includes(c.line)) ? (c.item === 'box' ? 'box' : c.item) : null);
        c.mark.position.y = 2.6 + Math.sin(t * 4) * 0.15;
      }
    },
  };
}
