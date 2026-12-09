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
  const serveFrom = (id, title, place, x, z, face, y, base, chance) => {
    const f = [Math.sin(face), Math.cos(face)], s = [Math.cos(face), -Math.sin(face)];
    list.push({ id, title, place, kind: 'serve', base, chance, y,
      ask: [x + f[0] * 2.6, z + f[1] * 2.6], work: { x: x + s[0] * 1.2, z: z + s[1] * 1.2, face } });
  };
  for (const p of pois) {
    if (p.type !== 'staff') continue;
    if (p.place === 'caféen') serveFrom('cafe', 'Barista', 'Café Dråben', p.x, p.z, p.face, CITY.y, 1.0, 75);
    else if (KIOSK_TITLES[p.place]) serveFrom(`kiosk-${p.place}`, KIOSK_TITLES[p.place], p.place, p.x, p.z, p.face, CITY.y, 1.0, 65);
    else if (p.building === 'himmel' || p.building === 'have') serveFrom(`lobby-${p.building}`, 'Concierge', p.place, p.x, p.z, p.face, CITY.y, 1.3, 60);
  }
  for (const c of shopCounters) {
    const [sx, sz] = c.staff;
    serveFrom(`mall-${c.name}`, MALL_TITLES[c.name] || 'Ekspedient', `${c.name} i Boblemallen`, sx, sz, c.face, c.y, c.y > CITY.y + 1 ? 1.3 : 1.2, 65);
  }
  const rec = pois.find((p) => p.place === 'receptionen' && p.type === 'shop');
  if (rec) list.push({ id: 'office', title: 'Kontorassistent', place: 'Lysets Hus', kind: 'desk', base: 1.6, chance: 80, need: 3, y: CITY.y, ask: [rec.x, rec.z] });
  if (jobSpots.garden) list.push({ id: 'garden', title: 'Gartner', place: 'Parkens Gartnere', kind: 'garden', base: 0.8, bonus: 10, chance: 85, y: CITY.y, ask: jobSpots.garden });
  if (jobSpots.pizza) list.push({ id: 'pizza', title: 'Pizzabud', place: 'Pizzeria Boble', kind: 'pizza', base: 0.8, bonus: 25, chance: 75, y: CITY.y, ask: jobSpots.pizza });
  return list;
}

export const fmtTime = (s) => { s = Math.floor(s); const m = Math.floor(s / 60); return `${m < 10 ? '0' : ''}${m}:${s % 60 < 10 ? '0' : ''}${s % 60}`; };
export const fmtKr = (k) => `${k.toFixed(1).replace('.', ',')} kr/s`;
