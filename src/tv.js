// Tv-kanaler til fladskærmen i din lejlighed (tegnes på et lærred, mens du ser tv)
export const CHANNELS = ['Boble-nyhederne', 'Fiskeshowet', 'Kiwi & Co (tegnefilm)', 'Vejrudsigten'];
const NEWS = 'Boblemallen er nu på tre etager med 33 butikker  ·  Solskin hele ugen  ·  Rekordmange frugter fundet ved floden  ·  Nye tårne i byen  ·  Fest i Himmelhuset i aften  ·  ';

export function drawChannel(g, w, h, t, ch) {
  const grd = g.createLinearGradient(0, 0, 0, h);
  const bg = [['#0a5fe8', '#5fd3ff'], ['#0a4fa8', '#40b8ff'], ['#7fe24f', '#d8ffb0'], ['#1e8fff', '#bfeaff']][ch];
  grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]); g.fillStyle = grd; g.fillRect(0, 0, w, h);
  if (ch === 0) { // nyhedsoplæser og rulletekst
    g.fillStyle = '#ffffff22'; g.fillRect(150, 20, 90, 60);
    g.fillStyle = '#ff8a1e'; g.beginPath(); g.ellipse(80, 110, 34, 30, 0, Math.PI, 0); g.fill(); g.beginPath(); g.arc(80, 62, 20 + Math.sin(t * 9) * 0.6, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.fillRect(0, 112, w, 32); g.fillStyle = '#0a5fe8'; g.font = '600 15px Segoe UI, sans-serif';
    const x = -((t * 40) % 700); g.fillText(NEWS + NEWS, x, 133);
  } else if (ch === 1) { // fisk der svømmer
    for (let i = 0; i < 7; i++) {
      const x = ((t * (20 + i * 7) + i * 60) % (w + 60)) - 30, y = 25 + i * 15 + Math.sin(t * 2 + i) * 6;
      g.fillStyle = ['#ffa21f', '#ffd21e', '#ff4fa3', '#37d43a', '#fff'][i % 5];
      g.beginPath(); g.ellipse(x, y, 13, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x - 20, y - 7); g.lineTo(x - 20, y + 7); g.fill();
    }
    g.fillStyle = '#ffffff55'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc((i * 37) % w, h - ((t * 30 + i * 40) % h), 3 + (i % 3), 0, 7); g.fill(); }
  } else if (ch === 2) { // en hoppende kiwi
    const y = 95 - Math.abs(Math.sin(t * 3)) * 50, x = 128 + Math.sin(t) * 70;
    g.fillStyle = '#5a8a20'; g.beginPath(); g.ellipse(x, y, 26, 24, 0, 0, 7); g.fill();
    g.fillStyle = '#b8f58a'; g.beginPath(); g.ellipse(x, y, 19, 17, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 7, y - 4, 4, 0, 7); g.arc(x + 7, y - 4, 4, 0, 7); g.fill();
    g.fillStyle = '#000'; g.beginPath(); g.arc(x - 7, y - 4, 2, 0, 7); g.arc(x + 7, y - 4, 2, 0, 7); g.fill();
    g.fillStyle = '#4cc93a'; g.fillRect(0, 122, w, 22);
  } else { // vejret
    g.fillStyle = '#ffd21e'; g.beginPath(); g.arc(60, 60, 22 + Math.sin(t * 2) * 2, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(160 + Math.sin(t) * 8, 55, 18, 0, 7); g.arc(180 + Math.sin(t) * 8, 50, 22, 0, 7); g.arc(200 + Math.sin(t) * 8, 58, 16, 0, 7); g.fill();
    g.font = '600 18px Segoe UI, sans-serif'; g.fillText('24°', 45, 115); g.fillText('21°', 165, 115);
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 20); g.fillStyle = '#fff'; g.font = '600 12px Segoe UI, sans-serif'; g.fillText(CHANNELS[ch], 8, 14);
}
