import { api, identity, DEMO, errorText, shrink } from './api.js';
import { Cry } from './sound.js';
import { decorate, prepareFilter } from './filtre.js';
import { animal } from './animals.js';
import { stitch, bow, bowPattern, snow, confetti, buzz } from './deco.js';

const app = document.getElementById('app');
const net = document.getElementById('net');
document.body.style.setProperty('--bows', bowPattern());
snow(document.querySelector('.snow'));

const cry = new Cry();
let me = identity.get();
let screen = null;
let state = null;
let pollTimer = null;
let failures = 0;
let wakeLock = null;

const $ = (sel) => app.querySelector(sel);

// Troupeau réuni : son cri tourne en boucle sur le téléphone de chaque membre
// jusqu'à la fin de la partie, sans bouton pour l'arrêter.
const celebrating = () => state?.phase === 'playing' && !!state?.me?.group?.complete;
function syncCelebration() {
  if (!celebrating()) return;
  cry.load(state.me.group.animal);
  if (!cry.playing) cry.start(); else cry.kick();
}
// Le téléphone bloque un son lancé sans toucher : le premier toucher le relance.
document.addEventListener('pointerdown', () => { if (celebrating()) cry.kick(); }, true);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/*  Écrans                                                             */
/* ------------------------------------------------------------------ */
const hero = (title = 'Retrouve ton <em>troupeau</em>') => `
  <header class="hero">
    <p class="kicker">Baba &amp; Fefe</p>
    <div class="hero-bow">${bow('#B9576C', 74)}</div>
    <h1>${title}</h1>
    <span class="tag tag-girls">girls ♡</span>
  </header>`;

const screens = {
  home: () => `
    ${hero()}
    <section class="card paper">
      <ol class="rules">
        <li>${stitch('heart', 20)}<span>Ton téléphone te donne un <b>animal secret</b> et son cri.</span></li>
        <li>${bow(0, 26, 'stitch')}<span>Tape le <b>code</b> de quelqu'un pour vérifier. Troupeau au complet = <b>selfie de preuve</b> !</span></li>
      </ol>
      <form id="join" class="form" autocomplete="off">
        <label for="name">Ton prénom</label>
        <input id="name" name="name" maxlength="24" required placeholder="ex. Baba" autocomplete="given-name" enterkeyhint="go">
        <button class="btn" type="submit">Entrer dans l'étable</button>
        <p class="err" id="err" role="alert"></p>
      </form>
    </section>
    ${DEMO ? `<p class="demo">mode démo · rien n'est envoyé · <a href="admin.html?demo" target="_blank">admin</a></p>` : ''}`,

  lobby: () => `
    ${hero('Bienvenue <em>' + esc(state.me.name) + '</em>')}
    <div class="hoop-wrap"><div class="hoop waiting"><span class="emoji">?</span></div></div>
    <p class="big-line">On attend tout le troupeau…</p>
    <p class="counter"><strong id="count">${state.players}</strong> <span>dans l'étable</span></p>
    <section class="card tips">
      <p>${stitch('heart', 20)} Monte le son et enlève le mode silencieux.</p>
      <p>${stitch('star', 20)} Garde cette page ouverte, le jeu démarre tout seul.</p>
    </section>`,

  late: () => `
    ${hero('Oups, <em>trop tard</em>')}
    <section class="card paper center">
      <p>La partie a déjà commencé sans toi.<br>Va voir les orgas ♡</p>
      <button class="btn btn-ghost" id="retry">Revenir à l'accueil</button>
    </section>`,

  game: () => `
    <div class="hoop-wrap">
      <div class="hoop" id="hoop"><span class="mystery">${stitch('heart', 104)}</span><span class="waves"><i></i><i></i><i></i></span></div>
      <div class="hoop-bow">${bow('#B9576C', 58)}</div>
    </div>
    <button class="btn btn-play" id="play" aria-pressed="false">▶&nbsp; Faire crier mon animal</button>

    <div class="codetag" aria-label="Mon code"><span class="hole"></span><small>mon code</small><strong>${esc(state.me.code)}</strong></div>
    <p class="last-one" id="lastone" role="status" ${lastOne() ? '' : 'hidden'}>Plus qu'un·e à trouver ♡</p>

    <form id="check" class="card form" autocomplete="off">
      <label for="code">Taper un code</label>
      <div class="row">
        <input id="code" maxlength="4" placeholder="ABCD" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="send">
        <button class="btn" type="submit">Vérifier</button>
      </div>
    </form>`,

  selfie: () => {
    const g = state.me.group;
    return `
    ${hero('Troupeau <em>réuni</em> !')}
    <div class="polaroid">
      <div class="shot" id="shot"><span>votre plus beau<br>selfie de troupeau</span><img id="preview" alt="Aperçu du selfie" hidden></div>
      <p class="caption">preuve ♡</p>
    </div>
    <label class="btn" for="file" id="pick">Prendre le selfie</label>
    <input type="file" id="file" accept="image/*" capture="user" hidden>
    <button class="btn btn-rose" id="send" hidden>Envoyer la preuve ♡</button>
    <p class="status" id="up" role="status"></p>`;
  },

  done: () => {
    const g = state.me.group;
    return `
    ${hero('Preuve <em>reçue</em> ♡')}
    <div class="hoop-wrap"><div class="hoop done"><span class="mystery">${stitch('star', 100)}</span></div><div class="hoop-bow">${bow('#B9576C', 58)}</div></div>
    <section class="card center">
      <p>Selfie envoyé par <b id="by">${esc(g.selfie_by)}</b>.</p>
      <p>Restez groupé·es ♡</p>
      <button class="btn btn-ghost" id="again">Envoyer une meilleure photo</button>
    </section>`;
  },

  finished: () => {
    const path = state.me.group?.selfie_path;
    const src = path && api.selfieUrl(path);
    return `
    ${hero('Partie <em>terminée</em>')}
    ${src ? `
    <figure class="polaroid big">
      <img src="${esc(src)}" alt="Le selfie de votre troupeau" onerror="this.closest('figure').classList.add('broken')">
    </figure>
    <a class="btn" href="${esc(api.downloadUrl(path))}" download="selfie-troupeau.jpg">Télécharger la photo</a>` : ''}
    <a class="btn btn-ghost" href="galerie.html${location.search.includes('demo') ? '?demo' : ''}">Voir la galerie du zoo du 7e</a>`;
  },
};

/* ------------------------------------------------------------------ */
/*  Rendu + mises à jour sans tout redessiner                          */
/* ------------------------------------------------------------------ */
// Il ne reste qu'un membre du troupeau à relier (personne n'a encore tapé son code ni le sien)
function lastOne() {
  const g = state?.me?.group;
  return !!g && !g.complete && Array.isArray(g.linked) && g.linked.length > 0 && g.size - g.linked.length === 1;
}

function pick() {
  if (!me || !state) return 'home';
  if (!state.me) return state.phase === 'lobby' ? 'home' : 'late';
  const g = state.me.group;
  if (state.phase === 'lobby') return 'lobby';
  if (state.phase === 'finished') return 'finished';
  if (!g) return 'late';
  if (!g.complete) return 'game';
  if (!g.selfie || forceSelfie) return 'selfie';
  return 'done';
}
let forceSelfie = false;

function render(name) {
  if (name !== 'game' && !celebrating()) cry.stop();
  document.body.classList.remove('typing');
  screen = name;
  app.dataset.screen = name;
  app.innerHTML = screens[name]();
  app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
  window.scrollTo(0, 0);
  binders[name]?.();
  update();
  if (name === 'game' || name === 'selfie' || name === 'done') keepAwake(); else releaseAwake();
}

function update() {
  if (!state) return;
  if (screen === 'lobby') { const c = $('#count'); if (c) c.textContent = state.players; }
  if (screen === 'game') { const l = $('#lastone'); if (l) l.hidden = !lastOne(); }
  if (screen === 'done') {
    const g = state.me.group;
    $('#by').textContent = g.selfie_by;
  }
}

function apply(s) {
  const prev = state;
  state = s;
  if (me && !s.me) { identity.clear(); me = null; }
  const next = pick();
  // Le troupeau vient d'être complété par quelqu'un d'autre : petite fête
  if (prev?.me?.group && !prev.me.group.complete && s.me?.group?.complete) { confetti(); buzz([60, 40, 120]); }
  if (next !== screen) render(next); else update();
  if (celebrating()) syncCelebration(); else if (screen !== 'game' && cry.playing) cry.stop();
}

async function poll() {
  clearTimeout(pollTimer);
  try {
    apply(await api.state(me?.id ?? null, me?.secret ?? null));
    failures = 0; net.hidden = true;
  } catch (e) {
    failures++;
    if (failures > 1) net.hidden = false;
    if (!state && !me && screen !== 'home') render('home');
  }
  const base = screen === 'home' ? 6000 : 2500;
  pollTimer = setTimeout(poll, document.hidden ? 10000 : Math.min(base + failures * 1500, 10000));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { poll(); if (wakeLock === 'want') keepAwake(); if (celebrating()) cry.kick(); } });

/* ------------------------------------------------------------------ */
/*  Interactions                                                       */
/* ------------------------------------------------------------------ */
const binders = {
  home() {
    const form = $('#join'); const err = $('#err');
    let busy = false;
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (busy || identity.get()) return; // double tap / Entrée répétée : un seul joueur créé
      busy = true;
      const btn = form.querySelector('button');
      btn.disabled = true; err.textContent = '';
      try {
        me = await api.join(form.name.value);
        identity.set(me);
        await poll();
      } catch (e) {
        err.textContent = errorText(e);
        btn.disabled = false;
      } finally { busy = false; }
    });
  },

  late() { $('#retry').onclick = () => { identity.clear(); me = null; render('home'); }; },

  game() {
    const g = state.me.group;
    prepareFilter().catch(() => {}); // on charge la détection de visages en avance
    cry.load(g.animal);
    const play = $('#play'); const hoop = $('#hoop');
    cry.onchange = (on) => {
      if (!play.isConnected) return;
      play.innerHTML = on ? '■&nbsp; Stop' : '▶&nbsp; Faire crier mon animal';
      play.setAttribute('aria-pressed', on);
      hoop.classList.toggle('singing', on);
    };
    play.onclick = () => cry.toggle();

    const form = $('#check'); const input = $('#code');
    input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
    keepAboveKeyboard(input, form);
    let busy = false;
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (busy) return;
      const code = input.value.trim();
      if (code.length < 4) { input.focus(); input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 400); return; }
      const btn = form.querySelector('button'); btn.disabled = true; busy = true;
      cry.prime(); // si ce code complète le troupeau, le cri pourra démarrer tout seul
      try {
        const r = await api.check(me.id, me.secret, code);
        showResult(r);
        if (r.result === 'same' || r.result === 'different') input.value = '';
        if (r.result === 'same') poll();
      } catch (e) {
        stamp('oops', 'Réseau ?', errorText(e));
      } finally { btn.disabled = false; busy = false; }
    });
  },

  selfie() { prepareFilter().catch(() => {}); bindSelfie(); },
  done() { $('#again').onclick = () => { forceSelfie = true; render('selfie'); }; },
};

// Clavier ouvert : l'iPhone laisse le champ à moitié caché sous la barre du clavier.
// On fait défiler juste ce qu'il faut pour voir tout le cadre « Taper un code » (champ + Vérifier).
// L'effet suit l'état RÉEL du clavier (visualViewport = partie de l'écran visible au-dessus du clavier) :
//  - actif seulement si le champ du code a le focus ET que le clavier est vraiment ouvert ;
//  - dès que le clavier se ferme (ou qu'on change d'écran), la page revient exactement en place.
// Une seule surveillance pour toute la page, pas une par affichage de l'écran de jeu.
const kb = { input: null, box: null, full: window.visualViewport?.height || 0, timers: [] };

function syncKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return;
  const focused = !!kb.input?.isConnected && document.activeElement === kb.input;
  if (!focused) kb.full = vv.height; // clavier fermé : hauteur de référence (suit aussi la rotation)
  const open = focused && vv.height < kb.full - 150; // la barre d'adresse fait < 150 px, un clavier bien plus
  if (open) {
    document.body.classList.add('typing'); // un peu de place en bas pour pouvoir défiler
    const gap = kb.box.getBoundingClientRect().bottom + 10 - (vv.offsetTop + vv.height);
    if (gap > 1) window.scrollBy(0, gap); // direct : un défilement « doux » est annulé pendant l'animation du clavier
  } else if (document.body.classList.contains('typing')) {
    document.body.classList.remove('typing');
    window.scrollTo(0, 0); // l'écran de jeu tient sans défiler : retour à l'affichage classique
  }
}
window.visualViewport?.addEventListener('resize', syncKeyboard);

function keepAboveKeyboard(input, box) {
  kb.input = input; kb.box = box;
  const later = () => { kb.timers.forEach(clearTimeout); kb.timers = [350, 700].map((ms) => setTimeout(syncKeyboard, ms)); };
  // Le clavier met ~300 ms à s'ouvrir ou se fermer : on revérifie après l'animation,
  // au cas où le téléphone n'aurait pas signalé le changement de taille.
  // Pas de retour en place au moment même où le champ perd le focus : sur Android, toucher « Vérifier »
  // fait d'abord perdre le focus, et la page bougerait sous le doigt. On attend la fermeture du clavier.
  input.addEventListener('focus', later);
  input.addEventListener('blur', later);
}

function showResult(r) {
  if (r.result === 'same') {
    buzz(r.complete ? [60, 40, 160] : [40]);
    stamp('same', 'Bravo !', 'Tu viens de trouver ton troupeau.');
    if (r.complete) confetti();
  } else if (r.result === 'different') {
    buzz([120]);
    stamp('nope', 'Espèce de singe, là !', `${esc(r.name)} n'est pas de ton troupeau.`);
  } else if (r.result === 'self') {
    stamp('oops', 'Gros neuil !', 'Tu viens de taper ton propre code.');
  } else if (r.result === 'unknown') {
    stamp('oops', 'Mais tu sais pas écrire ou quoi ?', '');
  } else {
    poll();
  }
}

function stamp(kind, title, sub) {
  document.querySelector('.stamp-layer')?.remove();
  const layer = document.createElement('div');
  layer.className = `stamp-layer ${kind}`;
  layer.innerHTML = `<div class="stamp" role="status"><strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}</div>`;
  layer.onclick = () => layer.remove();
  document.body.appendChild(layer);
  setTimeout(() => layer.classList.add('out'), 2300);
  setTimeout(() => layer.remove(), 2700);
}

function bindSelfie() {
  const file = $('#file'); const send = $('#send'); const up = $('#up'); const preview = $('#preview'); const pickBtn = $('#pick');
  let blob = null;
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    up.textContent = 'On ajoute les nœuds et le cadre…';
    try {
      try { blob = (await decorate(f, { subtitle: animal(state.me.group.animal).slogan })).blob; } catch { blob = await shrink(f, 1280, 0.74); }
      preview.src = URL.createObjectURL(blob);
      preview.hidden = false;
      $('#shot').classList.add('has');
      send.hidden = false;
      pickBtn.textContent = 'Reprendre';
      pickBtn.classList.add('btn-ghost');
      up.textContent = 'Photo prête à partir';
    } catch {
      up.textContent = 'Impossible de lire cette photo, réessaie.';
    }
  });
  send.addEventListener('click', async () => {
    if (!blob) return;
    send.disabled = true; pickBtn.hidden = true;
    for (let attempt = 1; attempt <= 8; attempt++) {
      up.textContent = attempt === 1 ? 'Envoi en cours… ✿' : `Envoi… essai ${attempt}/8`;
      try {
        await api.selfie(me.id, me.secret, state.me.group.id, blob);
        up.textContent = 'Envoyé ♡';
        buzz([40, 30, 40]); confetti(20);
        forceSelfie = false;
        await sleep(700);
        await poll();
        return;
      } catch (e) {
        if (!e.network) { up.textContent = errorText(e); break; }
        up.textContent = `Réseau capricieux, nouvel essai dans ${attempt * 2}s… (garde la page ouverte)`;
        await sleep(attempt * 2000);
      }
    }
    send.disabled = false; pickBtn.hidden = false;
  });
}

async function keepAwake() {
  wakeLock = 'want';
  try { wakeLock = await navigator.wakeLock?.request('screen') || 'want'; } catch { /* pas supporté */ }
}
function releaseAwake() {
  if (wakeLock && wakeLock !== 'want') wakeLock.release?.().catch(() => {});
  wakeLock = null;
}

if (me) app.innerHTML = '<p class="loading">✿ chargement…</p>';
else render('home');
poll();
