// Din Boblefon: køb lejligheder, skriv til venner, hold fest og del opslag på BobleGram.
const CONTACTS = [['Mia', '#ff4fa3'], ['Noah', '#1e8fff'], ['Ella', '#a45cff'], ['Oskar', '#ff8a1e'], ['Freja', '#37d43a'], ['Lukas', '#ffd21e'], ['Ida', '#1ee0c8'], ['Malte', '#ff3b3b']];
const SAY = ['Hej! Hvad laver du? 😊', 'Skal vi ses i byen?', 'Kom til fest hos mig! 🎉', 'Har du set den nye mall?'];
const REPLY = [
  ['Jeg chiller på stranden 🏖', 'Jeg spiser is i mallen 🍦', 'Jeg er på arbejde, puha!', 'Jeg spiller lige 🎮'],
  ['Ja! Vi ses ved springvandet ⛲', 'Måske i morgen?', 'Gerne! Skal vi tage toget?'],
  ['JA! Jeg kommer! 🥳', 'Fedt, jeg tager snacks med 🍿', 'Jeg er på vej! 🎈'],
  ['Ja, den er så stor! 😍', 'Isbaren er den bedste 🍨', 'Jeg købte nye sko der 👟'],
];
const FEED = [
  ['Ella', 'Solnedgang fra Skyhuset 🌅', '🌅'], ['Oskar', 'Ny rekord på spillemaskinen! 🕹', '🕹'], ['Mia', 'Is i Boblemallen 🍦💕', '🍦'],
  ['Lukas', 'Svømmetur ved molen 🐠', '🐠'], ['Freja', 'Mine blomster i parken 🌷', '🌷'], ['Noah', 'Toget er så hurtigt 🚝', '🚝'], ['Ida', 'Regnvejrsdag med paraply ☔', '☔'],
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createPhone(ctx) {
  // ctx: { money(), spend(kr), flats(), owns(id), buy(id), homeId(), setHome(id), where(), party: { active(), start(), stop(), guests() }, job(), toast(t), save(data), saved, onOpen(open) }
  const el = document.getElementById('phone');
  const data = ctx.saved || {};
  const chats = data.chats || {};
  const posts = data.posts || FEED.map(([who, text, pic]) => ({ who, text, pic, likes: 5 + Math.floor(Math.random() * 60), liked: false }));
  let followers = data.followers ?? 12, view = 'home', chatWith = null;
  const persist = () => ctx.save({ chats, posts: posts.slice(0, 25), followers });
  const clock = () => document.getElementById('clock').textContent.replace(/^\S+\s/, '');
  const screen = (title, body) => `<div class="ph-bar"><button class="ph-back" data-go="home">‹</button><b>${title}</b><span></span></div><div class="ph-body">${body}</div>`;
  function render() {
    if (!el.classList.contains('show')) return;
    let html = '';
    if (view === 'home') {
      html = `<div class="ph-status"><span>${clock()}</span><span>📶 🔋</span></div><div class="ph-hello">Hej! Du har <b>${ctx.money()} kr</b></div><div class="ph-apps">
        ${[['flats', '🏠', 'Boliger'], ['chat', '💬', 'Beskeder'], ['party', '🎉', 'Fest'], ['gram', '📸', 'BobleGram'], ['bank', '💰', 'Bank']]
          .map(([id, ic, name]) => `<button class="ph-app" data-go="${id}"><i>${ic}</i><span>${name}</span></button>`).join('')}</div>`;
    } else if (view === 'flats') {
      html = screen('Boliger', ctx.flats().map((f) => {
        const mine = ctx.owns(f.id), home = ctx.homeId() === f.id;
        const btn = mine ? (home ? '<em>Dit hjem</em>' : `<button data-home="${f.id}">Gør til hjem</button>`) : `<button data-buy="${f.id}" ${ctx.money() < f.price ? 'disabled' : ''}>Køb ${f.price} kr</button>`;
        return `<div class="ph-card ph-flat ${f.pent ? 'pent' : ''}"><div class="ph-fpic">${f.pent ? '🏊' : f.price > 1500 ? '🌇' : f.price > 800 ? '🌤' : '🪴'}</div><div><b>${f.pent ? 'Penthouse i ' : ''}${esc(f.name)}</b><br><small>${f.floorNo}. sal · ${Math.round((f.rect.maxX - f.rect.minX) * (f.rect.maxZ - f.rect.minZ))} m² · højt til loftet</small><br><small>${esc(f.desc || '')}</small><div class="ph-buy">${btn}</div></div></div>`;
      }).join('') + '<p class="ph-note">Tag elevatoren i tårnets lobby for at komme op til din lejlighed.</p>');
    } else if (view === 'chat' && !chatWith) {
      html = screen('Beskeder', CONTACTS.map(([n, c]) => { const last = (chats[n] || []).slice(-1)[0]; return `<button class="ph-contact" data-chat="${n}"><i style="background:${c}">${n[0]}</i><span><b>${n}</b><br><small>${last ? esc(last[1]) : 'Skriv en besked'}</small></span></button>`; }).join(''));
    } else if (view === 'chat') {
      const msgs = (chats[chatWith] || []).map(([me, t]) => `<div class="ph-msg ${me ? 'me' : ''}">${esc(t)}</div>`).join('');
      html = `<div class="ph-bar"><button class="ph-back" data-chat="">‹</button><b>${chatWith}</b><span></span></div><div class="ph-body ph-chat" id="ph-msgs">${msgs || '<p class="ph-note">Sig hej!</p>'}</div>
        <div class="ph-say">${SAY.map((t, i) => `<button data-say="${i}">${esc(t)}</button>`).join('')}</div>`;
    } else if (view === 'party') {
      const on = ctx.party.active();
      html = screen('Fest', on ? `<div class="ph-big">🎉🪩🎈</div><p>Festen er i gang i din lejlighed med <b>${ctx.party.guests()}</b> gæster!</p><button class="ph-wide" data-party="stop">Stop festen</button>`
        : `<div class="ph-big">🪩</div><p>Hold en fest i dit hjem. Dine venner kommer, der er diskolys, musik og snacks.</p><button class="ph-wide" data-party="start" ${ctx.money() < 60 ? 'disabled' : ''}>Hold fest (60 kr for snacks)</button>`);
    } else if (view === 'gram') {
      html = screen(`BobleGram · ${followers} følgere`, `<button class="ph-wide" data-post="1">📍 Del hvor du er</button>` + posts.map((p, i) =>
        `<div class="ph-post"><div class="ph-who">${esc(p.who)}</div><div class="ph-pic">${p.pic}</div><div class="ph-cap">${esc(p.text)}</div><button class="ph-like ${p.liked ? 'on' : ''}" data-like="${i}">${p.liked ? '❤' : '♡'} ${p.likes}</button></div>`).join(''));
    } else if (view === 'bank') {
      html = screen('Bank', `<div class="ph-big">💰</div><p class="ph-money">${ctx.money()} kr</p><p>${esc(ctx.job())}</p><p>Du ejer ${ctx.flats().filter((f) => ctx.owns(f.id)).length} lejlighed(er).</p>`);
    }
    el.querySelector('.ph-screen').innerHTML = html;
    const m = document.getElementById('ph-msgs'); if (m) m.scrollTop = 1e6;
  }
  el.innerHTML = '<div class="ph-screen"></div><div class="ph-homebtn" data-go="home"></div>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go],[data-buy],[data-home],[data-chat],[data-say],[data-party],[data-like],[data-post]'); if (!b) return;
    const d = b.dataset;
    if (d.go) { view = d.go; chatWith = null; }
    if (d.buy) { const f = ctx.flats().find((q) => q.id === d.buy); if (ctx.buy(f.id)) ctx.toast(f.pent ? `Du har købt penthouset i ${f.name}! Tag den højre elevator i lobbyen. 🏊` : `Du har købt lejligheden på ${f.floorNo}. sal i ${f.name}! Tag elevatoren op i lobbyen.`); }
    if (d.home) { ctx.setHome(d.home); ctx.toast('Det er nu dit hjem. Du vågner her, næste gang du starter spillet.'); }
    if (d.chat !== undefined) { chatWith = d.chat || null; view = 'chat'; }
    if (d.say !== undefined) {
      const who = chatWith, i = +d.say; (chats[who] ||= []).push([1, SAY[i]]); persist();
      setTimeout(() => {
        let r = pick(REPLY[i]);
        if (i === 2) { if (ctx.party.active()) ctx.party.invite(who); else r = 'Hold en fest først, så kommer jeg! 😄'; }
        chats[who].push([0, r]); persist(); render(); if (!el.classList.contains('show') || chatWith !== who) ctx.toast(`💬 ${who}: ${r}`);
      }, 1400 + Math.random() * 1500);
    }
    if (d.party === 'start') { if (ctx.party.start()) { addPost('Dig', 'Fest hos mig lige nu! 🎉🎈', '🪩'); ctx.toast('Festen er i gang i din lejlighed! Skriv til dine venner og invitér flere.'); } }
    if (d.party === 'stop') { ctx.party.stop(); ctx.toast('Festen er slut. Godt gået, det var sjovt!'); }
    if (d.like !== undefined) { const p = posts[+d.like]; p.liked = !p.liked; p.likes += p.liked ? 1 : -1; persist(); }
    if (d.post) { addPost('Dig', `📍 Jeg er ${ctx.where()} ✨`, pick(['😎', '🫧', '🌈', '🌴', '🏙'])); ctx.toast('Du delte et opslag på BobleGram.'); }
    render();
  });
  function addPost(who, text, pic) {
    const p = { who, text, pic, likes: 0, liked: false, mine: true }; posts.unshift(p); persist();
    // likes og nye følgere tikker ind lidt efter lidt
    let n = 0; const tick = setInterval(() => { p.likes += 1 + Math.floor(Math.random() * 4); if (Math.random() < 0.5) followers++; persist(); if (view === 'gram') render(); if (++n > 12) clearInterval(tick); }, 1800);
  }
  return {
    open: () => el.classList.contains('show'),
    toggle(force) { const show = force ?? !el.classList.contains('show'); el.classList.toggle('show', show); if (show) { view = 'home'; chatWith = null; render(); } ctx.onOpen(show); },
    refresh() { if (view === 'home' || view === 'party') render(); },
  };
}
