// Kortet over byen (M): bygninger, veje, stranden, dine lejligheder og hvor du er
import { CITY, BEACH_X } from './terrain.js';
import { buildings, homeFlats, elevators, LINES, metro } from './city.js';

export function createMap({ owns, homeId, player, camYaw, onGuide, onGoHome }) {
  const el = document.getElementById('map'), cv = document.getElementById('map-cv'), g = cv.getContext('2d'), list = document.getElementById('map-list');
  const X0 = CITY.x - CITY.half - 12, X1 = 240, Z0 = CITY.z - CITY.half - 12, Z1 = CITY.z + CITY.half + 30;
  let open = false;
  const sx = (x) => ((x - X0) / (X1 - X0)) * cv.width, sz = (z) => ((z - Z0) / (Z1 - Z0)) * cv.height;
  const lobbyOf = (f) => elevators.find((e) => e.flatId === f.id)?.lobby;
  function towerName(f) { return f.pent ? `Penthouset i ${f.name}` : f.name; }
  function draw() {
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    // græs, by, strand og hav
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#bff08a'); bg.addColorStop(1, '#8fd85a'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f3e2b0'; g.fillRect(sx(BEACH_X), 0, w - sx(BEACH_X), h);
    const sea = g.createLinearGradient(sx(178), 0, w, 0); sea.addColorStop(0, '#5fe0e8'); sea.addColorStop(1, '#1e9fff'); g.fillStyle = sea; g.fillRect(sx(178), 0, w - sx(178), h);
    g.fillStyle = '#e8f3fb'; g.fillRect(sx(CITY.x - CITY.half), sz(CITY.z - CITY.half), sx(CITY.x + CITY.half) - sx(CITY.x - CITY.half), sz(CITY.z + CITY.half) - sz(CITY.z - CITY.half));
    // veje
    g.strokeStyle = '#9fb4c8'; g.lineWidth = Math.max(4, w / 90);
    for (const L of LINES) {
      g.beginPath(); g.moveTo(sx(CITY.x + L), sz(CITY.z - CITY.half)); g.lineTo(sx(CITY.x + L), sz(CITY.z + CITY.half)); g.stroke();
      g.beginPath(); g.moveTo(sx(CITY.x - CITY.half), sz(CITY.z + L)); g.lineTo(sx(CITY.x + CITY.half), sz(CITY.z + L)); g.stroke();
    }
    g.beginPath(); g.moveTo(sx(CITY.x + CITY.half), sz(CITY.z - 25)); g.lineTo(sx(170), sz(CITY.z - 25)); g.stroke();
    // bygninger
    g.font = `600 ${Math.round(w / 62)}px system-ui, sans-serif`; g.textAlign = 'center';
    for (const b of buildings) {
      if (b.hidden || !b.rect || b.id?.startsWith('flat-') || b.metro) continue;
      const r = b.rect; g.fillStyle = 'rgba(120,190,255,0.75)'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(sx(r.minX), sz(r.minZ), sx(r.maxX) - sx(r.minX), sz(r.maxZ) - sz(r.minZ), 4); g.fill(); g.stroke();
    }
    for (const b of buildings) {
      if (b.hidden || !b.rect || b.id?.startsWith('flat-') || b.metro || !b.name || homeFlats.some((f) => f.name === b.name)) continue;
      const r = b.rect; g.fillStyle = '#06406b'; g.fillText(b.name, sx((r.minX + r.maxX) / 2), sz((r.minZ + r.maxZ) / 2) + 4);
    }
    // metrostationer
    for (const st of metro?.stations || []) {
      const [x, z] = st.entrance; g.fillStyle = '#0a74ff'; g.beginPath(); g.arc(sx(x), sz(z), w / 110, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillText('M', sx(x), sz(z) + w / 280);
    }
    g.fillStyle = '#0a5fe8'; g.fillText('Stranden', sx(165), sz(CITY.z - 60));
    // dine lejligheder
    for (const f of homeFlats) {
      const mine = owns(f.id), R = w / 55, x = sx(f.cx) + (f.pent ? R * 1.6 : homeFlats.some((q) => q.pent && q.name === f.name) ? -R * 1.6 : 0), z = sz(f.cz);
      g.beginPath(); g.arc(x, z, R, 0, 7); g.fillStyle = mine ? (f.pent ? '#ffc21e' : '#ff6fb5') : 'rgba(255,255,255,0.85)'; g.fill(); g.lineWidth = 3; g.strokeStyle = mine ? '#fff' : '#9fb4c8'; g.stroke();
      g.font = `${Math.round(R * 1.1)}px system-ui`; g.fillText(f.pent ? '⭐' : '🏠', x, z + R * 0.4);
      g.font = `700 ${Math.round(w / 60)}px system-ui, sans-serif`; g.fillStyle = mine ? '#06406b' : '#5a7a96';
      if (mine) g.fillText(f.pent ? 'Dit penthouse' : 'Din lejlighed', x + (f.pent ? R : homeFlats.some((q) => q.pent && q.name === f.name) ? -R : 0), z + (f.pent ? -R - 6 : R + 16));
      else g.fillText(`${f.pent ? 'Penthouse' : f.name} (til salg)`, x, z + (f.pent ? -R - 6 : R + 16));
    }
    // dig
    const px = sx(player.position.x), pz = sz(player.position.z), a = camYaw();
    g.save(); g.translate(px, pz); g.rotate(-player.rotation.y + Math.PI);
    g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath(); g.fillStyle = '#1e8fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
    void a;
    g.font = `700 ${Math.round(w / 55)}px system-ui, sans-serif`; g.fillStyle = '#0a5fe8'; g.fillText('Dig', px, pz + 28);
  }
  function renderList() {
    list.textContent = '';
    const head = document.createElement('b'); head.textContent = 'Dine boliger'; list.append(head);
    const mine = homeFlats.filter((f) => owns(f.id)).sort((a, b) => b.pent - a.pent);
    for (const f of mine) {
      const row = document.createElement('div'); row.className = 'map-row' + (f.pent ? ' pent' : '');
      const t = document.createElement('span'); t.textContent = `${f.pent ? '⭐' : '🏠'} ${towerName(f)} · ${f.floorNo}. sal${f.id === homeId() ? ' (hjem)' : ''}`;
      const go = document.createElement('button'); go.type = 'button'; go.textContent = 'Tag derhen'; go.addEventListener('click', () => { toggle(false); onGoHome(f); });
      const way = document.createElement('button'); way.type = 'button'; way.className = 'way'; way.textContent = 'Vis vej';
      way.addEventListener('click', () => { const l = lobbyOf(f); if (l) onGuide({ x: l[0], z: l[1], name: towerName(f), flat: f }); toggle(false); });
      row.append(t, way, go); list.append(row);
    }
    const note = document.createElement('p'); note.textContent = 'Tryk M for at lukke kortet.'; list.append(note);
  }
  function toggle(force) {
    open = force ?? !open; el.classList.toggle('show', open);
    if (open) { renderList(); draw(); }
  }
  return { toggle, open: () => open, update() { if (open) draw(); } };
}
