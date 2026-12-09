// Job i byen: gå rundt og spørg, om du må arbejde der. Jo højere niveau, jo højere løn.
import { pois, jobSpots, shopCounters } from './city.js';
import { CITY } from './terrain.js';

export const LEVEL_NAMES = ['Ny', 'Lærling', 'Øvet', 'Dygtig', 'Erfaren', 'Ekspert', 'Mester', 'Stjerne', 'Chef', 'Legende'];
export const MAX_LEVEL = LEVEL_NAMES.length;
export const wageAt = (wp, lvl) => wp.base * (1 + 0.4 * (lvl - 1));            // kr pr. sekund
export const xpNeed = (lvl) => 45 + 45 * lvl;                                   // sekunders arbejde til næste niveau
export const bonusAt = (wp, lvl) => Math.round((wp.bonus || 0) * (1 + 0.4 * (lvl - 1)));

// Svarer arbejdspladsen ja i dag? (samme svar hele dagen, nyt svar i morgen)
export function hires(wp, day) {
  let h = 2166136261;
  for (const ch of `${wp.id}:${day}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100) < (wp.chance ?? 70);
}

const KIOSK_TITLES = { 'Pizzeria Boble': 'Pizzabager', Bageriet: 'Bager', 'Sushi Bølgen': 'Sushikok', Juicebaren: 'Juicemager', Burgerhuset: 'Burgerkok', Nudelbaren: 'Nudelkok' };
const MALL_TITLES = { Isbaren: 'Is-sælger', 'Bobleriet Café': 'Barista', 'Juicebar Kiwi': 'Juicemager', 'Boble Bolig': 'Møbelsælger', Apoteket: 'Apoteksassistent', 'Kunstgalleriet': 'Galleriassistent', Dyrehandlen: 'Dyrepasser' };

export function buildWorkplaces() {
  const list = [];
  const serveFrom = (id, title, place, x, z, face, y, base, chance, menu = [['en pakke', 'box']], tables = null) => {
    const f = [Math.sin(face), Math.cos(face)], s = [Math.cos(face), -Math.sin(face)];
    const ask = [x + f[0] * 2.6, z + f[1] * 2.6];
    const seats = tables ? pois.filter((q) => q.seat && q.group === tables && Math.hypot(q.x - ask[0], q.z - ask[1]) < 16) : [];
    list.push({ id, title, place, kind: 'serve', base, chance, y, f, menu, seats,
      ask: [x + f[0] * 2.6, z + f[1] * 2.6], work: { x: x + s[0] * 1.2, z: z + s[1] * 1.2, face } });
  };
  for (const p of pois) {
    if (p.type !== 'staff') continue;
    if (p.place === 'caféen') serveFrom('cafe', 'Barista', 'Café Dråben', p.x, p.z, p.face, CITY.y, 1.0, 75, [['en kakao', 'cup'], ['en jordbærmuffin', 'food'], ['en kiwi-te', 'cup'], ['en kanelsnegl', 'food']], 'cafe');
    else if (KIOSK_TITLES[p.place]) {
      const c = pois.find((q) => q.place === p.place && q.counter)?.counter;
      serveFrom(`kiosk-${p.place}`, KIOSK_TITLES[p.place], p.place, p.x, p.z, p.face, CITY.y, 1.0, 65, [[c?.what || 'en sandwich', c?.item || 'food']], 'gade');
    } else if (p.job) {
      serveFrom(`shop-${p.building}`, p.job.title, p.place, p.x, p.z, p.face, CITY.y, 1.2, 70, p.job.menu?.length ? p.job.menu : [['en pose', 'box']], p.job.tables || null);
    } else if (['himmel', 'have', 'sol', 'sky'].includes(p.building)) serveFrom(`lobby-${p.building}`, 'Concierge', p.place, p.x, p.z, p.face, CITY.y, 1.3, 60, [['en ekstra nøgle', 'box'], ['en pakke fra posten', 'box'], ['et kort over byen', 'box']]);
  }
  for (const c of shopCounters) {
    const [sx, sz] = c.staff;
    const menu = c.items.filter((it) => !it[2]?.catalog && !it[2]?.color).map(([what, , ex]) => [what, ex?.item || 'box']);
    const food = menu.some((m) => m[1] !== 'box');
    if (c.where) continue;
    serveFrom(`mall-${c.name}`, MALL_TITLES[c.name] || 'Ekspedient', `${c.name} i Boblemallen`, sx, sz, c.face, c.y, c.y > CITY.y + 1 ? 1.3 : 1.2, 65,
      menu.length ? menu : c.name === 'Boble Mode' ? [['en lyserød dragt', 'box'], ['en grøn dragt', 'box']] : [['en boblelampe', 'box'], ['en blød pude', 'box']], food && c.y < CITY.y + 1 ? 'mall' : null);
  }
  const rec = pois.find((p) => p.place === 'receptionen' && p.type === 'shop');
  if (rec) list.push({ id: 'office', title: 'Kontorassistent', place: 'Lysets Hus', kind: 'desk', base: 1.6, chance: 80, need: 3, y: CITY.y, ask: [rec.x, rec.z] });
  if (jobSpots.garden) list.push({ id: 'garden', title: 'Gartner', place: 'Parkens Gartnere', kind: 'garden', base: 0.8, bonus: 10, chance: 85, y: CITY.y, ask: jobSpots.garden });
  if (jobSpots.pizza) list.push({ id: 'pizza', title: 'Pizzabud', place: 'Pizzeria Boble', kind: 'pizza', base: 0.8, bonus: 25, chance: 75, y: CITY.y, ask: jobSpots.pizza });
  return list;
}

export const fmtTime = (s) => { s = Math.floor(s); const m = Math.floor(s / 60); return `${m < 10 ? '0' : ''}${m}:${s % 60 < 10 ? '0' : ''}${s % 60}`; };
export const fmtKr = (k) => `${k.toFixed(1).replace('.', ',')} kr/s`;
