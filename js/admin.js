import { api, DEMO, errorText } from './api.js';
import { animal } from './animals.js';
import { bow, bowPattern, stitch } from './deco.js';
import { fakeSelfie } from './fake.js';

const app = document.getElementById('app');
const net = document.getElementById('net');
const box = document.getElementById('lightbox');
document.body.style.setProperty('--bows', bowPattern());

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let pin = sessionStorage.getItem('troupeau-pin') || (DEMO ? '1234' : '');
let data = null;
let last = '';
let timer = null;
let failures = 0;

const PHASES = { lobby: 'Salon ouvert : les joueur·ses rejoignent', playing: 'Partie en cours', finished: 'Partie terminée' };

function planText(plan) {
  if (!plan.length) return 'personne pour l\'instant';
  const c = plan.reduce((m, s) => ({ ...m, [s]: (m[s] || 0) + 1 }), {});
  return `${plan.length} troupeaux : ` + Object.keys(c).sort().reverse().map((s) => `${c[s]} × ${s}`).join(' + ');
}

function loginView(msg = '') {
  app.innerHTML = `
    <header class="hero"><p class="kicker">espace orgas</p><div class="hero-bow">${bow('#B9576C', 70)}</div><h1>Le <em>poste</em> du berger</h1></header>
    <form id="login" class="card form paper">
      <label for="pin">Code admin</label>
      <input id="pin" type="password" autocomplete="current-password" required>
      <button class="btn">Entrer</button>
      <p class="err">${esc(msg)}</p>
    </form>`;
  app.querySelector('#login').onsubmit = (e) => {
    e.preventDefault();
    pin = app.querySelector('#pin').value;
    refresh(true);
  };
}

function view(d) {
  const groupOf = Object.fromEntries(d.groups.map((g) => [g.id, g]));
  const photos = d.groups.filter((g) => g.selfie_path);
  const done = d.groups.filter((g) => g.complete).length;
  const seen = new Set(); const dups = new Set();
  d.players.forEach((p) => { const k = p.name.trim().toLowerCase(); if (seen.has(k)) dups.add(k); seen.add(k); });
  return `
    <header class="admin-top">
      <div><p class="kicker">espace orgas ${DEMO ? '· <b>mode démo</b> (code 1234)' : ''}</p><h1>Le <em>poste</em> du berger</h1></div>
      <nav class="admin-links">
        <a class="btn small" href="qr.html${DEMO ? '?demo' : ''}" target="_blank">QR code ↗</a>
        <a class="btn btn-ghost small" href="galerie.html${DEMO ? '?demo' : ''}" target="_blank">galerie ↗</a>
        <a class="btn btn-ghost small" href="./${DEMO ? '?demo' : ''}" target="_blank">jeu ↗</a>
      </nav>
    </header>

    <section class="card status">
      <p class="phase phase-${d.phase}">${PHASES[d.phase] || d.phase}</p>
      <div class="stats">
        <p class="counter"><strong>${d.players_count}</strong><span>joueur·ses</span></p>
        ${d.phase === 'lobby'
          ? `<p class="plan">${stitch('heart', 16)} ${planText(d.plan)}</p>`
          : `<p class="counter"><strong>${done}/${d.groups.length}</strong><span>troupeaux réunis</span></p>
             <p class="counter"><strong>${photos.length}</strong><span>selfies</span></p>`}
      </div>
      <div class="actions">
        ${d.phase === 'lobby' ? `<button class="btn" data-act="start" ${d.players_count < 2 ? 'disabled' : ''}>Lancer la partie ✿</button>` : ''}
        ${d.phase === 'playing' ? '<button class="btn" data-act="finish">Terminer la partie</button>' : ''}
        ${d.phase !== 'lobby' ? '<button class="btn btn-ghost" data-act="relaunch">Rouvrir le salon (garder les joueurs)</button>' : ''}
        ${DEMO && d.phase === 'lobby' ? '<button class="btn btn-ghost" data-act="bots">+ 8 faux joueurs</button>' : ''}
        ${DEMO && d.phase === 'playing' ? '<button class="btn btn-ghost" data-act="simulate">Simuler : tout le monde se retrouve</button>' : ''}
        <button class="btn btn-ghost danger" data-act="wipe">Tout effacer</button>
      </div>
    </section>

    ${d.groups.length ? `
    <section>
      <h2 class="section-title">Troupeaux</h2>
      <div class="groups">
        ${d.groups.map((g) => {
          const a = animal(g.animal);
          return `<article class="group ${g.complete ? 'complete' : ''}">
            <header><div><h3>${esc(a.name)}</h3>
              <p>${g.complete ? `<b>réuni ♡</b>` : 'en recherche…'} · ${g.size} pers.</p></div></header>
            <ul class="members">${g.members.map((m) => {
              const p = d.players.find((x) => x.name === m && x.group_id === g.id);
              return `<li class="${p?.linked ? 'linked' : ''}">${esc(m)}${DEMO && p?.code ? ` <code>${p.code}</code>` : ''}</li>`;
            }).join('')}</ul>
            ${g.selfie_path ? `<button class="thumb" data-img="${esc(g.selfie_path)}"><img loading="lazy" src="${esc(api.selfieUrl(g.selfie_path))}" alt="Selfie du troupeau ${esc(a.name)}"></button>` : ''}
          </article>`;
        }).join('')}
      </div>
    </section>` : ''}

    ${photos.length ? `
    <section>
      <h2 class="section-title">Galerie des preuves</h2>
      <div class="gallery">${photos.map((g) => `
        <figure class="polaroid small"><button class="thumb" data-img="${esc(g.selfie_path)}"><img loading="lazy" src="${esc(api.selfieUrl(g.selfie_path))}" alt=""></button>
        <figcaption>${esc(animal(g.animal).name)}<br><small>par ${esc(g.selfie_by)}</small></figcaption></figure>`).join('')}
      </div>
    </section>` : ''}

    <section>
      <h2 class="section-title">Joueur·ses</h2>
      ${dups.size ? `<p class="dup-warn">⚠ Prénoms en double : souvent la même personne inscrite deux fois (double tap, 2e téléphone, navigation privée). Retire le doublon <b>avant</b> de lancer, sinon son troupeau ne pourra jamais être complet.</p>` : ''}
      <ul class="chips">${d.players.map((p) => `
        <li class="${dups.has(p.name.trim().toLowerCase()) ? 'dup' : ''}">${esc(p.name)}${groupOf[p.group_id] ? ` <small class="muted">· ${esc(animal(groupOf[p.group_id].animal).name)}</small>` : ''}
          <button class="x" data-kick="${p.id}" aria-label="Retirer ${esc(p.name)}">×</button></li>`).join('') || '<li class="muted">personne encore…</li>'}
      </ul>
    </section>`;
}

async function refresh(fromLogin = false) {
  clearTimeout(timer);
  if (!pin) { loginView(); return; }
  try {
    data = await api.admin.state(pin);
    sessionStorage.setItem('troupeau-pin', pin);
    failures = 0; net.hidden = true;
    const html = view(data);
    if (html !== last || fromLogin) { app.innerHTML = html; last = html; }
  } catch (e) {
    if (e.code === 'bad_pin') { pin = ''; sessionStorage.removeItem('troupeau-pin'); last = ''; loginView('Code incorrect.'); return; }
    failures++; if (failures > 1) net.hidden = false;
  }
  timer = setTimeout(refresh, document.hidden ? 10000 : 3000);
}

// Une seule action à la fois : un double tap sur « Lancer » relancerait le tirage
// (nouveaux animaux et codes pour tout le monde en pleine partie).
let busy = false;
async function act(fn) {
  if (busy) return;
  busy = true;
  app.querySelectorAll('.actions button, [data-kick]').forEach((b) => { b.disabled = true; });
  try {
    data = await fn();
    last = '';
  } catch (e) { alert(errorText(e)); }
  finally { busy = false; last = ''; await refresh(); }
}

app.addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t || busy) return;
  if (t.dataset.act === 'start') {
    if (confirm(`Lancer la partie avec ${data.players_count} joueur·ses ?\n${planText(data.plan)}\n\nPlus personne ne pourra rejoindre après.`)) {
      act(async () => {
        // L'autre orga a peut-être déjà lancé depuis son téléphone : on revérifie juste avant.
        const fresh = await api.admin.state(pin);
        if (fresh.phase !== 'lobby') throw Object.assign(new Error(), { code: 'already_started' });
        return api.admin.start(pin);
      });
    }
  } else if (t.dataset.act === 'finish') {
    if (confirm("Terminer la partie ? Les joueur·ses verront l'écran de fin et leur photo.")) act(() => api.admin.finish(pin));
  } else if (t.dataset.act === 'relaunch') {
    if (confirm('Rouvrir le salon ? Les troupeaux et selfies de cette partie seront retirés (les joueur·ses restent inscrit·es).')) act(() => api.admin.reset(pin, true));
  } else if (t.dataset.act === 'wipe') {
    if (confirm('Tout effacer ? Joueur·ses et troupeaux seront supprimés définitivement.')) act(() => api.admin.reset(pin, false));
  } else if (t.dataset.act === 'simulate') {
    act(() => api.admin.simulate(pin, (n, size) => fakeSelfie(n, size)));
  } else if (t.dataset.act === 'bots') {
    act(() => api.admin.bots(pin, 8));
  } else if (t.dataset.kick) {
    if (confirm('Retirer cette personne de la partie ?')) act(() => api.admin.kick(pin, t.dataset.kick));
  } else if (t.dataset.img) {
    box.querySelector('img').src = api.selfieUrl(t.dataset.img);
    box.showModal();
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && pin) refresh(); });

refresh(true);

// Une photo qui ne charge pas affiche une petite carte au lieu d'une icône cassée
app.addEventListener('error', (e) => {
  if (e.target.tagName === 'IMG') e.target.closest('.thumb')?.classList.add('broken');
}, true);
