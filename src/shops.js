// Rigtige butikker og restauranter, man kan gå ind i: hylder med varer, disk med personale,
// kunder der handler, borde man kan spise ved og ting at købe.
import * as THREE from 'three';

const MATS = new Map();
const C = (hex, extra = {}) => { const k = hex + JSON.stringify(extra); if (!MATS.has(k)) MATS.set(k, new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.2, clearcoat: 1, ...extra })); return MATS.get(k); };
const GLOW = (hex, i = 1.2) => C(hex, { emissive: hex, emissiveIntensity: i });
const rnd = (a, b) => a + Math.random() * (b - a);
const RAINBOW = [0xff3b3b, 0xff8a1e, 0xffd21e, 0x9be83a, 0x37d43a, 0x5fd3ff, 0x1e8fff, 0xa45cff, 0xff4fa3];

// Restauranterne i Madgaden (samme navne som før, så jobbene virker)
export const RESTAURANTS = [
  { name: 'Pizzeria Boble', upper: 26, roof: 'garden', u: -59.5, col: 0xff8a1e, kitchen: 'oven', counter: { item: 'food', what: 'et stykke pizza', name: 'pizzaen' } },
  { name: 'Bageriet', upper: 40, roof: null, u: -40.5, col: 0xe8b070, kitchen: 'bakery', counter: { item: 'food', what: 'en kanelsnegl', name: 'kanelsneglen' } },
  { name: 'Sushi Bølgen', upper: 32, roof: 'screen', u: -9.5, col: 0x5fd3ff, kitchen: 'sushi', counter: { item: 'food', what: 'en sushi', name: 'sushien' } },
  { name: 'Juicebaren', upper: 46, roof: 'turbine', u: 9.5, col: 0x9be83a, kitchen: 'juice', counter: { item: 'cup', what: 'en kiwi-juice', name: 'juicen' } },
  { name: 'Burgerhuset', upper: 30, roof: null, u: 40.5, col: 0xffd21e, kitchen: 'grill', counter: { item: 'food', what: 'en burger', name: 'burgeren' } },
  { name: 'Nudelbaren', upper: 38, roof: 'antenna', u: 59.5, col: 0xff4fa3, kitchen: 'pots', counter: { item: 'food', what: 'en nudelsuppe', name: 'suppen' } },
];

// Butikkerne rundt i byen (lokale koordinater for midten, dørens side)
export const SHOPS = [
  { id: 'super', upper: 44, roof: 'turbine', name: 'Frugtmarkedet', type: 'super', u: 61.5, v: 41.5, w: 13, d: 19, door: 'e', h: 6, col: 0x37d43a, title: 'Kassemedarbejder',
    items: [['et net æbler', 10, { item: 'food' }], ['en flaske kiwi-saft', 12, { item: 'cup' }], ['en pose chips', 15, { item: 'food' }], ['en vandmelon', 25, { item: 'food' }], ['en is fra frysedisken', 12, { item: 'ice' }]] },
  { id: 'clothes', upper: 52, roof: 'garden', name: 'Tøjhuset', type: 'clothes', u: 41, v: 61.5, w: 18, d: 13, door: 's', h: 5.5, col: 0xff4fa3, title: 'Ekspedient',
    items: [['en mintgrøn dragt', 50, { color: 0x3fe0b0 }], ['en koralrød dragt', 50, { color: 0xff6a5a }], ['en himmelblå dragt', 50, { color: 0x6fc8ff }], ['en hvid perledragt', 60, { color: 0xf2f6ff }], ['en guld-dragt', 90, { color: 0xffc83a }]] },
  { id: 'hair', upper: 36, roof: 'dome', name: 'Frisør Boble-Klip', type: 'hair', u: -40.5, v: -62.5, w: 17, d: 12, door: 'n', h: 5, col: 0xa45cff, title: 'Frisør',
    items: [['en klipning', 30], ['en flaske boble-shampoo', 15], ['noget hårvoks med glimmer', 18]] },
  { id: 'kiosk', upper: 30, roof: null, name: 'Kiosken på Hjørnet', type: 'kiosk', u: -61, v: -41, w: 13, d: 16, door: 'w', h: 5, col: 0xff3b3b, title: 'Kioskassistent',
    items: [['en pose slik', 10, { item: 'food' }], ['en sodavand', 12, { item: 'cup' }], ['en avis', 8], ['en softice', 12, { item: 'ice' }], ['et tegneserieblad', 12]] },
  { id: 'bike', upper: 40, roof: 'antenna', name: 'Cykelbutikken', type: 'bike', u: 40.5, v: -39.5, w: 17, d: 14, door: 's', h: 5.5, col: 0x1e8fff, title: 'Cykelmekaniker',
    items: [['en cykelhjelm', 35], ['en ringeklokke', 10], ['en lygte til cyklen', 15], ['en boble-cykel', 150]] },
  { id: 'icecream', upper: 28, roof: 'garden', name: 'Isbutikken Frost', type: 'ice', u: -59.5, v: 14.5, w: 17, d: 9, door: 's', h: 4.5, col: 0x9fe8ff, title: 'Is-sælger',
    counter: { item: 'ice', what: 'en is med tre kugler', group: 'is' } },
  { id: 'plants', upper: 34, roof: null, name: 'Plantehuset', type: 'plants', u: -40.5, v: 14.5, w: 17, d: 9, door: 's', h: 4.5, col: 0x4cc93a, title: 'Gartner i butikken',
    items: [['en potteplante', 20], ['en buket tulipaner', 18], ['en lille palme', 35], ['en pose blomsterfrø', 6]] },
];

// ingen gadetræer eller lygter lige foran dørene
export function doorClear(u, v) {
  const doors = [...RESTAURANTS.map((r) => [r.u, 83]), ...SHOPS.map((sp) => ({ n: [sp.u, sp.v - sp.d / 2], s: [sp.u, sp.v + sp.d / 2], e: [sp.u + sp.w / 2, sp.v], w: [sp.u - sp.w / 2, sp.v] }[sp.door]))];
  return !doors.some(([du, dv]) => Math.hypot(u - du, v - dv) < 3.8);
}

export function buildShops(scene, kit) {
  const { hollow, batcher, poi, boxCol, circCol, signMesh, cafeTable, makeScreen, shopCounters, jobSpots, W, Y, M } = kit;
  const B = batcher();

  // en lokal ramme inde i bygningen: f = ind fra døren, s = på tværs
  function frame({ u, v, w, d, door }) {
    const [iu, iv] = { n: [0, 1], s: [0, -1], e: [-1, 0], w: [1, 0] }[door], au = iv, av = -iu;
    const ns = door === 'n' || door === 's', D = ns ? d : w, Wd = ns ? w : d;
    const fu = u - iu * D / 2, fv = v - iv * D / 2;
    const at = (f, s) => [fu + iu * f + au * s, fv + iv * f + av * s];
    const faceIn = Math.atan2(iu, iv), faceOut = faceIn + Math.PI, faceS = Math.atan2(au, av);
    const dims = (lf, ls) => (ns ? [ls, lf] : [lf, ls]);
    const bx = (mat, f, s, y, lf, ls, h) => { const [a, b] = at(f, s), [wx, wz] = dims(lf, ls); B.box(mat, a, y, b, wx, h, wz); };
    const col = (f, s, lf, ls) => { const [a, b] = at(f, s), [wx, wz] = dims(lf, ls); boxCol(...W(a, b), wx / 2, wz / 2); };
    const ball = (mat, f, s, y, r, sx = 1, sy = 1, sz = 1) => { const [a, b] = at(f, s); B.ball(mat, a, y, b, r, sx, sy, sz); };
    const cyl = (mat, f, s, y, r1, r2, h, seg = 16) => { const [a, b] = at(f, s); B.cyl(mat, a, y, b, r1, r2, h, seg); };
    return { at, bx, col, ball, cyl, D, Wd, faceIn, faceOut, faceS, iu, iv, au, av };
  }
  // fælles: lys i loftet, planter ved døren, gulvtæppe og skærm
  function basics(F, spec) {
    const { bx, D, Wd } = F, h = spec.h || 5;
    for (let f = 2; f < D - 1; f += 4) for (let s = -Wd / 2 + 2.5; s < Wd / 2 - 1; s += 4.5) bx(GLOW(0xf4fbff, 0.9), f, s, h - 0.15, 1.6, 1.6, 0.06);
    bx(C(spec.col, { roughness: 0.5, clearcoat: 0.3 }), 1.2, 0, 0.07, 2.2, 3.4, 0.02);   // måtte
    // farvet bånd hele vejen rundt inde
    bx(C(spec.col), D - 0.25, 0, h - 0.6, 0.08, Wd - 0.6, 0.35);
  }
  const plant = (F, f, s, sc = 1) => { F.cyl(M.white, f, s, 0.35 * sc, 0.4 * sc, 0.32 * sc, 0.7 * sc); for (let k = 0; k < 5; k++) F.ball(M.leaf, f + Math.cos(k * 1.3) * 0.25 * sc, s + Math.sin(k * 1.3) * 0.25 * sc, (1.0 + (k % 3) * 0.25) * sc, 0.35 * sc); F.col(f, s, 0.8 * sc, 0.8 * sc); };
  // en hylde langs en væg eller midt i rummet med varer
  function shelf(F, f, s, len, alongF, kind, cols, both = false, h = 2.0) {
    const lf = alongF ? len : 0.6, ls = alongF ? 0.6 : len;
    F.bx(M.white, f, s, h / 2, lf, ls, h); F.col(f, s, lf, ls);
    F.bx(C(cols[0]), f, s, h + 0.05, lf + 0.04, ls + 0.04, 0.1);
    const n = Math.floor(len / 0.5), rows = Math.max(2, Math.round(h / 0.55));
    for (const side of both ? [-1, 1] : [1]) for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) {
      const o = -len / 2 + 0.25 + k * 0.5, y = 0.35 + r * 0.55, m = C(cols[(k * 3 + r) % cols.length]);
      const pf = alongF ? f + o : f + side * 0.32, ps = alongF ? s + side * 0.32 : s + o;
      if (kind === 'ball') F.ball(m, pf, ps, y + 0.14, 0.16);
      else if (kind === 'bottle') F.cyl(m, pf, ps, y + 0.16, 0.08, 0.09, 0.34, 8);
      else if (kind === 'can') { F.cyl(m, pf - 0.1, ps, y + 0.1, 0.07, 0.07, 0.2, 8); F.cyl(m, pf + 0.1, ps, y + 0.1, 0.07, 0.07, 0.2, 8); }
      else if (kind === 'bread') F.ball(C([0xd9a05a, 0xe8b070, 0xc88a40][k % 3]), pf, ps, y + 0.1, 0.16, 1.4, 0.7, 1);
      else if (kind === 'helmet') F.ball(m, pf, ps, y + 0.12, 0.17, 1, 0.75, 1.2);
      else if (kind === 'pot') { F.cyl(C(0xff8a1e), pf, ps, y + 0.1, 0.12, 0.09, 0.2, 8); F.ball(M.leaf, pf, ps, y + 0.32, 0.16); }
      else F.bx(m, pf, ps, y + 0.17, alongF ? 0.4 : 0.32, alongF ? 0.32 : 0.4, 0.34);
    }
  }
  // disk med kasse og personale; returnerer kundens plads
  function counter(F, spec, f, s, len = 4, { faceOut = true } = {}) {
    const { bx, col, at } = F, place = spec.name;
    bx(M.white, f, s, 0.55, 0.9, len, 1.1); bx(C(spec.col), f, s, 1.08, 0.94, len + 0.04, 0.08); col(f, s, 0.9, len);
    bx(C(0x223040), f, s + len / 2 - 0.6, 1.25, 0.35, 0.45, 0.3); bx(GLOW(0x5fd3ff, 0.8), f - 0.05, s + len / 2 - 0.6, 1.45, 0.25, 0.4, 0.22);   // kasseapparat
    const [stu, stv] = at(f + 1.0, s), [cu, cv] = at(f - 1.5, s);
    poi('staff', place, stu, stv, F.faceOut, { building: spec.id, job: spec.title ? { title: spec.title, menu: spec.menu } : undefined });
    return { cu, cv, stu, stv, faceOut };
  }
  function playerCounter(spec, c) {
    if (!spec.items) return;
    const [x, z] = W(c.cu, c.cv);
    shopCounters.push({ x, z, y: Y, name: spec.name, items: spec.items, k: 0, staff: W(c.stu, c.stv), face: spec.F.faceOut, where: spec.name });
  }
  const browse = (spec, F, f, s, face) => { const [a, b] = F.at(f, s); poi('shop', spec.name, a, b, face, { building: spec.id }); };

  // ---------- typerne ----------
  const BUILD = {
    super(spec, F) {
      const { bx, col, D, Wd } = F;
      // gange med hylder
      [-6, -2, 2, 6].forEach((s, i) => shelf(F, 7.3, s, 5.6, true, ['box', 'can', 'bottle', 'box'][i], [RAINBOW[i * 2], RAINBOW[i * 2 + 1], 0xffffff, 0xffd21e], true, 1.8));
      [-4, 0, 4].forEach((s) => { browse(spec, F, 6, s, F.faceS); browse(spec, F, 8.5, s, F.faceS + Math.PI); });
      // frysediske langs bagvæggen
      bx(M.white, D - 0.7, 0, 0.5, 1, Wd - 2, 1); bx(C(0x9fe8ff, { transparent: true, opacity: 0.5, emissive: 0x2ab0e0, emissiveIntensity: 0.5 }), D - 0.7, 0, 1.6, 0.95, Wd - 2, 1.2); col(D - 0.7, 0, 1, Wd - 2);
      for (let k = 0; k < 14; k++) bx(C(RAINBOW[k % 9]), D - 0.7, -Wd / 2 + 1.6 + k * 1.15, 1.25, 0.5, 0.6, 0.5);
      browse(spec, F, D - 2, -4, F.faceIn); browse(spec, F, D - 2, 4, F.faceIn);
      // frugt og grønt i kasser ved indgangen
      for (let k = 0; k < 4; k++) { const s = -Wd / 2 + 1.3 + k * 1.4, c = [0xff3b3b, 0xffa21f, 0x9bd23c, 0xffe03a][k];
        bx(C(0xd9b07a, { roughness: 0.6, clearcoat: 0.2 }), 2.6, s, 0.45, 1.6, 1.2, 0.9); col(2.6, s, 1.6, 1.2);
        for (let j = 0; j < 8; j++) F.ball(C(c), 2.2 + (j % 4) * 0.27, s - 0.3 + Math.floor(j / 4) * 0.5, 0.98, 0.15); }
      F.ball(C(0x37d43a), 2.6, -Wd / 2 + 7, 0.8, 0.45, 1.2, 0.9, 1); bx(C(0xd9b07a), 2.6, -Wd / 2 + 7, 0.3, 1.3, 1.3, 0.6); col(2.6, -Wd / 2 + 7, 1.3, 1.3);   // vandmeloner
      browse(spec, F, 4.0, -Wd / 2 + 3, F.faceOut);
      // to kasser med kassedame og samlebånd
      [4.6, 7.6].forEach((s, i) => {
        bx(M.white, 2.6, s, 0.5, 2.6, 0.9, 1.0); bx(C(0x223040), 2.6, s, 1.02, 2.4, 0.6, 0.05); col(2.6, s, 2.6, 0.9);
        bx(C(0x223040), 3.3, s + 0.15, 1.25, 0.3, 0.4, 0.3); bx(GLOW(0x9be83a, 0.8), 3.3, s + 0.15, 1.45, 0.3, 0.35, 0.18);
        const [stu, stv] = F.at(3.0, s + 1.05), [cu, cv] = F.at(3.0, s - 1.1);
        poi('staff', spec.name, stu, stv, F.faceS + Math.PI, { building: spec.id, job: i === 0 ? { title: spec.title, menu: [['en pose varer', 'box'], ['et net æbler', 'food']] } : undefined });
        if (i === 0) shopCounters.push({ x: W(cu, cv)[0], z: W(cu, cv)[1], y: Y, name: spec.name, items: spec.items, k: 0, staff: W(stu, stv), face: F.faceS + Math.PI, where: spec.name });
        else poi('shop', spec.name, cu, cv, F.faceS, { building: spec.id });
      });
      // indkøbsvogne
      for (let k = 0; k < 3; k++) { bx(C(0xc8d8e8, { metalness: 0.8, roughness: 0.2 }), 4.2 + k * 0.55, -8.4, 0.7, 0.5, 0.8, 0.6); bx(C(0x37d43a), 4.2 + k * 0.55, -8.4, 1.05, 0.55, 0.85, 0.05); }
      col(4.75, -8.4, 1.7, 0.9);
      const sc = makeScreen(5, 1.6, 3); const [a, b] = F.at(D - 0.3, 0); const [x, z] = W(a, b); sc.position.set(x, Y + 3.6, z); sc.rotation.y = F.faceOut; scene.add(sc);
    },
    clothes(spec, F) {
      const { bx, col, D, Wd } = F;
      // stativer med tøj i alle farver
      [[4, -5.5], [4, 5.5], [7, -5.5], [7, 5.5]].forEach(([f, s], i) => {
        bx(C(0xdde8f2, { metalness: 0.8 }), f, s, 1.6, 0.06, 2.6, 0.06); bx(C(0xdde8f2, { metalness: 0.8 }), f, s - 1.3, 0.8, 0.06, 0.06, 1.6); bx(C(0xdde8f2, { metalness: 0.8 }), f, s + 1.3, 0.8, 0.06, 0.06, 1.6);
        for (let k = 0; k < 9; k++) bx(C(RAINBOW[(k + i * 2) % 9]), f, s - 1.15 + k * 0.29, 1.05, 0.5, 0.06, 1.0);
        col(f, s, 0.7, 2.8); browse(spec, F, f - 1.0, s, F.faceIn);
      });
      // borde med foldede trøjer
      [[5.5, 0]].forEach(([f, s]) => { bx(M.white, f, s, 0.45, 1.6, 2.4, 0.9); col(f, s, 1.6, 2.4); for (let k = 0; k < 6; k++) bx(C(RAINBOW[k + 2]), f - 0.4 + (k % 2) * 0.8, s - 0.8 + Math.floor(k / 2) * 0.8, 0.98, 0.6, 0.6, 0.15 + (k % 3) * 0.06); });
      // mannequiner ved vinduet
      [-6, -3.5, 3.5, 6].forEach((s, i) => { F.cyl(M.white, 1.2, s, 0.05, 0.35, 0.35, 0.1); F.cyl(C(RAINBOW[i * 2]), 1.2, s, 1.05, 0.28, 0.32, 1.1, 14); F.ball(C(0xf2f6ff), 1.2, s, 1.85, 0.22); F.cyl(M.white, 1.2, s, 0.3, 0.04, 0.04, 0.5, 6); F.col(1.2, s, 0.7, 0.7); });
      // prøverum med forhæng
      [-5, -2.6].forEach((s) => { bx(M.white, D - 1.1, s - 1.1, 1.2, 1.8, 0.1, 2.4); bx(C(0xff8ac8, { transparent: true, opacity: 0.85 }), D - 2, s, 1.25, 0.05, 2.2, 2.2); col(D - 1.1, s - 1.1, 1.8, 0.1); });
      bx(M.white, D - 1.1, -1.4, 1.2, 1.8, 0.1, 2.4); col(D - 1.1, -1.4, 1.8, 0.1);
      // spejl
      bx(C(0xe8f6ff, { metalness: 1, roughness: 0.05 }), D - 0.3, 6.5, 1.4, 0.05, 1.2, 2.2);
      const c = counter(F, spec, D - 2.4, 3.2, 3.2); playerCounter(spec, c); browse(spec, F, D - 3.9, 3.2, F.faceIn);
      shelf(F, D - 0.45, 5.8, 3, false, 'box', [0xffffff, 0xff8ac8, 0x5fd3ff], false, 2.2);
    },
    hair(spec, F) {
      const { bx, col, D, Wd, at } = F;
      // tre frisørstole med spejle langs væggen
      [-5, -1.5, 2].forEach((s, i) => {
        const f = D - 1.6;
        bx(C(0xe8f6ff, { metalness: 1, roughness: 0.05 }), D - 0.32, s, 1.7, 0.05, 1.4, 1.6); bx(GLOW(0xfff2c8, 0.8), D - 0.33, s, 2.6, 0.06, 1.5, 0.08);
        bx(M.white, D - 0.6, s, 0.85, 0.5, 1.6, 0.06);
        F.cyl(C(0xdde8f2, { metalness: 0.8 }), f, s, 0.25, 0.1, 0.35, 0.5, 12); bx(C(0xa45cff), f, s, 0.6, 0.75, 0.75, 0.2); bx(C(0xa45cff), f - 0.35, s, 1.1, 0.12, 0.75, 0.9);
        const [a, b] = at(f, s); poi('sit', 'frisøren', a, b, F.faceIn, { seat: true, building: spec.id, sh: 0.62 });
        F.col(f, s, 0.5, 0.5);
        if (i === 1) { const [x2, z2] = at(f - 0.9, s + 0.7); poi('staff', spec.name, x2, z2, F.faceIn, { building: spec.id }); }
      });
      // vaskekummer
      [5.2, 6.8].forEach((s) => { bx(M.white, D - 0.7, s, 0.5, 0.9, 1.2, 1.0); F.cyl(C(0x223040), D - 0.7, s, 1.05, 0.35, 0.3, 0.12, 16); col(D - 0.7, s, 0.9, 1.2); });
      // venteområde med sofa og blade
      bx(M.white, 1.5, -6, 0.35, 1, 2.6, 0.7); bx(C(0xff8ac8), 1.15, -6, 0.85, 0.3, 2.6, 0.6); col(1.5, -6, 1, 2.6);
      [-0.6, 0.6].forEach((o) => { const [a, b] = at(1.6, -6 + o); poi('sit', 'frisørens venteværelse', a, b, F.faceIn, { seat: true, building: spec.id, sh: 0.7 }); });
      bx(M.white, 2.9, -6, 0.3, 0.8, 1.2, 0.6); for (let k = 0; k < 3; k++) bx(C(RAINBOW[k * 3]), 2.9, -6.3 + k * 0.3, 0.62, 0.5, 0.25, 0.03);
      const c = counter(F, spec, 3.5, 4.5, 2.6); playerCounter(spec, c);
      shelf(F, 1.2, 6.5, 2.4, false, 'bottle', [0xa45cff, 0xff8ac8, 0x5fd3ff, 0xffffff], false, 1.6);
      plant(F, 1.2, Wd / 2 - 0.8, 0.8);
    },
    kiosk(spec, F) {
      const { bx, col, D, Wd } = F;
      // slikvæg med glasbeholdere
      for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) { const s = -Wd / 2 + 1.2 + k * 0.85, y = 0.6 + r * 0.7;
        F.cyl(C(0xbfe6ff, { transparent: true, opacity: 0.35 }), D - 0.6, s, y + 0.2, 0.3, 0.3, 0.45, 12);
        for (let j = 0; j < 3; j++) F.ball(C(RAINBOW[(k + r + j) % 9]), D - 0.6 + (j - 1) * 0.12, s + (j % 2) * 0.1 - 0.05, y + 0.08 + j * 0.06, 0.09); }
      bx(M.white, D - 0.6, -Wd / 2 + 4.2, 0.25, 0.8, 7.2, 0.5); col(D - 0.6, -Wd / 2 + 4.2, 0.8, 7.2);
      browse(spec, F, D - 2, -3.5, F.faceIn);
      // køleskab med sodavand
      bx(C(0xdde8f2, { metalness: 0.7 }), D - 0.6, 4.6, 1.1, 1, 2.2, 2.2); bx(C(0x9fe8ff, { transparent: true, opacity: 0.45, emissive: 0x2ab0e0, emissiveIntensity: 0.5 }), D - 1.12, 4.6, 1.15, 0.04, 2.0, 2.0); col(D - 0.6, 4.6, 1, 2.2);
      for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) F.cyl(C(RAINBOW[(k + r * 2) % 9]), D - 0.9, 3.75 + k * 0.33, 0.4 + r * 0.45, 0.07, 0.07, 0.3, 8);
      // blade og aviser
      shelf(F, 2.5, -Wd / 2 + 0.5, 3.4, true, 'thin', [0xff3b3b, 0x1e8fff, 0xffd21e, 0x37d43a, 0xffffff], false, 1.4);
      browse(spec, F, 2.5, -Wd / 2 + 1.7, F.faceS + Math.PI);
      // isfryser
      bx(M.white, 2.4, 5.5, 0.45, 1.2, 2, 0.9); bx(C(0x9fe8ff, { transparent: true, opacity: 0.5 }), 2.4, 5.5, 0.95, 1.1, 1.9, 0.1); col(2.4, 5.5, 1.2, 2);
      const c = counter(F, spec, 5.6, 2.2, 3.2); playerCounter(spec, c);
      plant(F, 1.0, -Wd / 2 + 0.8, 0.7);
    },
    bike(spec, F) {
      const { bx, col, D, Wd } = F;
      const bikeAt = (f, s, c) => { // to hjul, stel, sadel og styr
        [-0.55, 0.55].forEach((o) => { const [a, b] = F.at(f, s + o); const [x, z] = W(a, b); const w = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 24), C(0x223040)); w.position.set(x, Y + 0.38, z); w.rotation.y = F.faceS + Math.PI / 2; scene.add(w); });
        bx(C(c), f, s, 0.62, 0.06, 1.0, 0.06); bx(C(c), f, s - 0.2, 0.75, 0.06, 0.06, 0.45); bx(C(c), f, s + 0.45, 0.78, 0.06, 0.06, 0.5);
        bx(C(0x223040), f, s - 0.2, 1.0, 0.18, 0.28, 0.06); bx(C(0xdde8f2, { metalness: 0.8 }), f, s + 0.45, 1.05, 0.55, 0.05, 0.05); col(f, s, 0.5, 1.6);
      };
      [[3, -5.5], [5, -5.5], [7, -5.5], [3, 1.5], [5, 1.5], [9, -5.5]].forEach(([f, s], i) => bikeAt(f, s, RAINBOW[(i * 2 + 1) % 9]));
      browse(spec, F, 4, -3.8, F.faceS); browse(spec, F, 6, 3.2, F.faceS + Math.PI);
      shelf(F, D - 0.45, -3.5, 5, false, 'helmet', [0xff3b3b, 0x1e8fff, 0xffd21e, 0x9be83a, 0xff4fa3], false, 1.7);
      // værksted: cykel i et stativ og en værktøjsvæg
      bx(C(0x223040), D - 2.2, 6.3, 0.7, 0.1, 0.1, 1.4); bikeAt(D - 2.2, 6.3, 0xffd21e);
      bx(C(0xdde8f2), D - 0.35, 6.3, 1.6, 0.05, 2.4, 1.6); for (let k = 0; k < 6; k++) bx(C(0x223040), D - 0.4, 5.3 + k * 0.4, 1.4 + (k % 2) * 0.4, 0.05, 0.06, 0.5);
      { const [a, b] = F.at(D - 2.2, 4.9); poi('staff', 'cykelværkstedet', a, b, F.faceS, { building: spec.id }); }
      const c = counter(F, spec, D - 2.6, 1.4, 3); playerCounter(spec, c); browse(spec, F, D - 4.1, 1.4, F.faceIn);
      plant(F, 1.0, Wd / 2 - 0.8, 0.8);
    },
    ice(spec, F) {
      const { bx, col, D, Wd } = F;
      // isdisk i glas med farvede bøtter
      bx(M.white, D - 2.3, 0, 0.5, 1, 5, 1.0); bx(C(0xbfe6ff, { transparent: true, opacity: 0.35 }), D - 2.6, 0, 1.25, 0.4, 5, 0.5); col(D - 2.3, 0, 1, 5);
      for (let k = 0; k < 8; k++) { bx(C(0xffffff), D - 2.2, -2.1 + k * 0.6, 1.02, 0.5, 0.5, 0.05); F.ball(C([0xff9ad0, 0xfff2b0, 0x9fe8ff, 0x8a5a3a, 0x9be83a, 0xffa21f, 0xffffff, 0xa45cff][k]), D - 2.2, -2.1 + k * 0.6, 1.1, 0.2, 1, 0.5, 1); }
      // kæmpe is-kugle på væggen
      F.ball(C(0xff9ad0), D - 0.6, -5.5, 2.8, 0.7); F.ball(C(0xfff2b0), D - 0.6, -5.5, 2.1, 0.6); F.cyl(C(0xe8b070), D - 0.6, -5.5, 1.2, 0.5, 0.05, 1.3, 16);
      const [stu, stv] = F.at(D - 1.3, 0), [cu, cv] = F.at(D - 3.6, -1);
      poi('staff', spec.name, stu, stv, F.faceOut, { building: spec.id, job: { title: spec.title, menu: [['en is med tre kugler', 'ice'], ['en milkshake', 'cup']], tables: 'is' } });
      poi('shop', spec.name, cu, cv, F.faceIn, { building: spec.id, counter: spec.counter });
      { const [c2, v2] = F.at(D - 3.6, 1.2); poi('shop', spec.name, c2, v2, F.faceIn, { building: spec.id, counter: spec.counter }); }
      [[2.5, -5.5], [2.5, 5.5]].forEach(([f, s]) => { const [a, b] = F.at(f, s); cafeTable(scene, a, b, spec.name, spec.id, 'is'); });
      plant(F, 1, 0 - Wd / 2 + 0.8, 0.6);
    },
    plants(spec, F) {
      const { bx, D, Wd } = F;
      for (let k = 0; k < 9; k++) { const f = 2 + (k % 3) * 1.8, s = -6.5 + Math.floor(k / 3) * 1.6; plant(F, f, s, 0.55 + (k % 3) * 0.15); }
      // spande med blomster
      for (let k = 0; k < 5; k++) { const s = 2 + k * 1.1; F.cyl(C(0xdde8f2, { metalness: 0.7 }), 1.6, s, 0.25, 0.3, 0.25, 0.5, 12); F.col(1.6, s, 0.6, 0.6);
        for (let j = 0; j < 6; j++) { F.cyl(M.leaf, 1.6 + Math.cos(j) * 0.12, s + Math.sin(j) * 0.12, 0.75, 0.015, 0.015, 0.6, 5); F.ball(C(RAINBOW[(k * 2 + j) % 9]), 1.6 + Math.cos(j) * 0.18, s + Math.sin(j) * 0.18, 1.08, 0.09); } }
      shelf(F, D - 0.45, 0, Wd - 3, false, 'pot', [0x37d43a], false, 1.7);
      // hængende planter
      for (let k = 0; k < 5; k++) { const s = -6 + k * 3; F.ball(C(0xffffff), 4, s, 3.5, 0.3, 1, 0.7, 1); F.ball(M.leaf, 4, s, 3.25, 0.4, 1, 0.8, 1); bx(C(0xdde8f2), 4, s, 4.0, 0.02, 0.02, 0.7); }
      browse(spec, F, 2.8, 4, F.faceOut); browse(spec, F, 4.2, -3, F.faceS);
      const c = counter(F, spec, D - 2.2, 5.8, 2.6); playerCounter(spec, c);
    },
  };

  // ---------- restaurant ----------
  function restaurant(r) {
    const spec = { id: `rest-${r.u}`, name: r.name, u: r.u, v: 88, w: 17, d: 10, door: 'n', h: 5, col: r.col };
    hollow(scene, { id: spec.id, name: r.name, u: spec.u, v: spec.v, w: spec.w, d: spec.d, h: spec.h, door: 'n', doorW: 3.6, upper: r.upper, roof: r.roof });
    const F = frame(spec); spec.F = F; basics(F, spec);
    const { bx, col, D, Wd, at } = F;
    // disk med varer og personale, køkken bagved
    bx(M.white, D - 2.8, 0, 0.55, 0.9, 5, 1.1); bx(C(r.col), D - 2.8, 0, 1.08, 0.94, 5.04, 0.08); col(D - 2.8, 0, 0.9, 5);
    bx(C(0xbfe6ff, { transparent: true, opacity: 0.35 }), D - 3.1, -1, 1.35, 0.3, 2.6, 0.5);
    for (let k = 0; k < 5; k++) F.ball(C(k % 2 ? r.col : 0xffffff), D - 2.8, -2 + k * 0.5, 1.22, 0.15, 1, 0.6, 1);
    bx(C(0x223040), D - 2.8, 1.9, 1.25, 0.35, 0.45, 0.3); bx(GLOW(0x5fd3ff, 0.8), D - 2.85, 1.9, 1.45, 0.25, 0.4, 0.22);
    // menukort
    bx(C(r.col), D - 0.3, 0, 3.2, 0.06, 5, 1.2); for (let k = 0; k < 4; k++) bx(M.white, D - 0.34, -1.8 + k * 1.2, 3.2, 0.03, 0.9, 0.7);
    // køkkenet
    const K = r.kitchen;
    bx(C(0xdde8f2, { metalness: 0.8, roughness: 0.2 }), D - 0.6, -5.5, 0.5, 0.9, 3.5, 1.0); col(D - 0.6, -5.5, 0.9, 3.5);
    if (K === 'oven') { F.ball(C(0xd9805a, { roughness: 0.6 }), D - 0.9, 5.4, 1.0, 1.1, 1, 0.9, 1); F.ball(GLOW(0xff8a1e, 2), D - 1.75, 5.4, 0.8, 0.35, 1, 0.6, 0.3); F.col(D - 1.0, 5.4, 2, 2.2);
      for (let k = 0; k < 3; k++) { F.cyl(C(0xffd8a0), D - 0.6, -6.5 + k * 1.1, 1.05, 0.4, 0.4, 0.04, 20); F.ball(C(0xff3b3b), D - 0.6, -6.5 + k * 1.1, 1.08, 0.08); } }
    else if (K === 'bakery') { shelf(F, D - 0.4, 5, 4, false, 'bread', [0xe8b070], false, 1.8); for (let k = 0; k < 3; k++) { F.cyl(C(0xffffff), D - 2.8, 0.3 + k * 0.7 - 1.5, 1.3, 0.25, 0.25, 0.3, 16); F.ball(C(0xff9ad0), D - 2.8, 0.3 + k * 0.7 - 1.5, 1.48, 0.1); } }
    else if (K === 'sushi') { bx(C(0x223040), D - 2.8, 0, 1.15, 0.6, 4.6, 0.04); for (let k = 0; k < 8; k++) { F.cyl(C(k % 2 ? 0xff8a1e : 0x5fd3ff), D - 2.8, -2.1 + k * 0.6, 1.2, 0.18, 0.18, 0.03, 14); F.ball(C(0xffffff), D - 2.8, -2.1 + k * 0.6, 1.25, 0.08, 1.4, 0.7, 1); } F.cyl(C(0xff3b3b), D - 0.8, 5.4, 2.6, 0.35, 0.35, 0.6, 16); }
    else if (K === 'juice') { for (let k = 0; k < 3; k++) { F.cyl(C(0xbfe6ff, { transparent: true, opacity: 0.5 }), D - 0.6, 4.4 + k * 0.8, 1.3, 0.15, 0.12, 0.45, 12); F.cyl(C([0x9be83a, 0xffa21f, 0xff4fa3][k], { transparent: true, opacity: 0.8 }), D - 0.6, 4.4 + k * 0.8, 1.2, 0.13, 0.11, 0.3, 12); }
      for (let k = 0; k < 10; k++) F.ball(C([0xffa21f, 0x9bd23c, 0xffe03a, 0xff3b3b][k % 4]), D - 0.6, -6.6 + (k % 5) * 0.4, 1.08 + Math.floor(k / 5) * 0.28, 0.16); }
    else if (K === 'grill') { bx(C(0x223040), D - 0.6, 5.2, 0.5, 0.9, 2.4, 1); bx(GLOW(0xff5a1e, 1), D - 0.6, 5.2, 1.02, 0.8, 2.2, 0.04); col(D - 0.6, 5.2, 0.9, 2.4); for (let k = 0; k < 4; k++) F.cyl(C(0x8a4a2a), D - 0.6, 4.4 + k * 0.5, 1.07, 0.16, 0.16, 0.06, 12); }
    else if (K === 'pots') { for (let k = 0; k < 3; k++) { F.cyl(C(0xdde8f2, { metalness: 0.9 }), D - 0.6, -6.5 + k * 1.1, 1.25, 0.35, 0.3, 0.45, 16); for (let j = 0; j < 3; j++) F.ball(C(0xffffff, { transparent: true, opacity: 0.35 }), D - 0.6 + (j - 1) * 0.12, -6.5 + k * 1.1, 1.7 + j * 0.25, 0.14 + j * 0.05); }
      for (let k = 0; k < 6; k++) F.ball(GLOW(0xff3b3b, 0.6), 1.2, -6 + k * 2.4, 4.0, 0.3, 1, 1.2, 1); }
    // personale og kunder
    const [stu, stv] = at(D - 1.7, 0.5), [c1u, c1v] = at(D - 4.3, -0.8), [c2u, c2v] = at(D - 4.3, 1.0);
    poi('staff', r.name, stu, stv, F.faceOut, { building: spec.id });
    poi('shop', r.name, c1u, c1v, F.faceIn, { building: spec.id, counter: { ...r.counter, group: 'gade' } });
    poi('shop', r.name, c2u, c2v, F.faceIn, { building: spec.id, counter: { ...r.counter, group: 'gade' } });
    // kokken i køkkenet
    { const [a, b] = at(D - 1.5, -5.5); poi('staff', `${r.name}s køkken`, a, b, F.faceIn, { building: spec.id }); }
    // borde i forreste halvdel
    [[2.8, -5.8], [2.8, 5.8], [5.6, -5.8], [5.6, 5.8]].forEach(([f, s]) => { const [a, b] = at(f, s); cafeTable(scene, a, b, r.name, spec.id, 'gade'); });
    plant(F, 0.9, -Wd / 2 + 0.8, 0.7); plant(F, 0.9, Wd / 2 - 0.8, 0.7);
    // markise og skilt ud mod gaden
    bx(C(r.col), -0.9, 0, 3.7, 1.6, Wd * 0.6, 0.15);
    if (r.name === 'Pizzeria Boble') {
      const [a, b] = at(-2.2, 4.5), [x, z] = W(a, b);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2), M.white); pole.position.set(x, Y + 1, z); scene.add(pole);
      const [ra, rb] = at(-3.4, 4.5), [rx, rz] = W(ra, rb);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 28), M.lime); ring.rotation.x = -Math.PI / 2; ring.position.set(rx, Y + 0.06, rz); scene.add(ring);
      jobSpots.pizza = [rx, rz];
    }
  }

  RESTAURANTS.forEach(restaurant);
  for (const spec of SHOPS) {
    hollow(scene, { id: spec.id, name: spec.name, u: spec.u, v: spec.v, w: spec.w, d: spec.d, h: spec.h || 5, door: spec.door, doorW: 3.6, upper: spec.upper, roof: spec.roof });
    const F = frame(spec); spec.F = F; basics(F, spec);
    spec.menu = (spec.items || []).filter((it) => !it[2]?.color).map(([what, , ex]) => [what, ex?.item || 'box']);
    if (!spec.menu.length) spec.menu = [['en pose', 'box']];
    BUILD[spec.type](spec, F);
    // vinduesudstilling og blomsterkasser udenfor
    const [a, b] = F.at(-0.8, -F.Wd / 2 + 2), [a2, b2] = F.at(-0.8, F.Wd / 2 - 2);
    [[a, b], [a2, b2]].forEach(([pu, pv]) => { B.box(M.white, pu, 0.3, pv, 1.4, 0.6, 1.4); B.ball(M.leaf, pu, 0.85, pv, 0.6, 1, 0.6, 1); B.ball(C(RAINBOW[Math.floor(rnd(0, 9))]), pu + 0.2, 1.05, pv, 0.15); circCol(...W(pu, pv), 0.75); });
  }
  B.flush(scene);
}
