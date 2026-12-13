import { api } from './api.js';
import { animal } from './animals.js';
import { bow, bowPattern, stitch, snow } from './deco.js';
import { buildMontage } from './montage.js';

document.body.style.setProperty('--bows', bowPattern());
snow(document.querySelector('.snow'), 14);

const app = document.getElementById('app');
const net = document.getElementById('net');
const box = document.getElementById('lightbox');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let last = '';
let failures = 0;

// Inclinaisons et attaches "au hasard" mais stables d'un rechargement à l'autre
const TILTS = [-4, 3, -2, 5, -5, 2, -3, 4, 1, -1];
const pin = (i) => [
  `<span class="pin tape"></span>`,
  `<span class="pin bowpin">${bow('#B9576C', 54)}</span>`,
  `<span class="pin tape sage"></span>`,
  `<span class="pin stitchpin">${stitch('heart', 26)}</span>`,
][i % 4];

const header = `
  <header class="hero gallery-hero">
    <p class="kicker">Baba &amp; Fefe</p>
    <div class="hero-bow">${bow('#B9576C', 74)}</div>
    <h1>Galerie du <em>zoo du 7e</em></h1>
  </header>`;

function view(data) {
  if (data.phase !== 'finished') {
    return `${header}
      <section class="card paper center gallery-wait">
        <p class="big-line">La galerie ouvre à la fin de la partie ♡</p>
        <p class="hint">Cette page se met à jour toute seule.</p>
      </section>`;
  }
  if (!data.items.length) {
    return `${header}<section class="card paper center"><p class="big-line">Aucun selfie cette fois… ✿</p></section>`;
  }
  return `${header}
    <p class="gallery-count">${data.items.length} troupeau${data.items.length > 1 ? 'x' : ''} immortalisé${data.items.length > 1 ? 's' : ''}</p>
    <p class="gallery-all"><button class="btn small" id="all">Toute la galerie en une image ✿</button></p>
    <section class="board">
      ${data.items.map((it, i) => {
        const a = animal(it.animal);
        return `<figure class="pinned" style="--tilt:${TILTS[i % TILTS.length]}deg; --delay:${Math.min(i, 12) * 70}ms">
          ${pin(i)}
          <button class="photo" data-i="${i}" aria-label="Agrandir la photo du troupeau ${i + 1}">
            <img loading="lazy" decoding="async" src="${esc(api.selfieUrl(it.path))}" alt="Selfie du troupeau ${i + 1} : ${esc(a.name)}">
          </button>
          <figcaption><small>troupeau n°${i + 1}</small><span>${esc(a.name)}</span></figcaption>
        </figure>`;
      }).join('')}
    </section>`;
}

// Image cassée ou lente : on montre une jolie carte à la place d'une icône cassée
app.addEventListener('error', (e) => {
  if (e.target.tagName !== 'IMG') return;
  e.target.closest('.photo')?.classList.add('broken');
}, true);
app.addEventListener('load', (e) => {
  if (e.target.tagName === 'IMG') e.target.closest('.photo')?.classList.add('loaded');
}, true);

let items = [];
app.addEventListener('click', (e) => {
  const b = e.target.closest('.photo');
  if (!b || b.classList.contains('broken')) return;
  const it = items[Number(b.dataset.i)];
  openBox(api.selfieUrl(it.path), `troupeau n°${Number(b.dataset.i) + 1} · ${esc(animal(it.animal).name)}`, api.downloadUrl(it.path), 'selfie-troupeau.jpg');
});

function openBox(src, caption, href, filename) {
  box.querySelector('img').src = src;
  box.querySelector('figcaption').innerHTML = caption;
  const dl = box.querySelector('#lb-dl');
  dl.href = href; dl.download = filename;
  prepareShare(src, filename);
  box.showModal();
  box.scrollTop = 0;
}

// « Toute la galerie en une image » : on compose l'image puis on l'ouvre en grand avec Télécharger.
let montageUrl = '';
app.addEventListener('click', async (e) => {
  const btn = e.target.closest('#all');
  if (!btn || btn.disabled) return;
  btn.disabled = true; const label = btn.textContent; btn.textContent = 'On assemble les photos…';
  try {
    const blob = await buildMontage(items.map((it, i) => ({ src: api.selfieUrl(it.path), label: `n°${i + 1} · ${animal(it.animal).name}` })));
    if (montageUrl) URL.revokeObjectURL(montageUrl);
    montageUrl = URL.createObjectURL(blob);
    openBox(montageUrl, 'toute la galerie ♡', montageUrl, 'galerie-troupeau.jpg');
  } catch {
    alert('Impossible d\'assembler les photos pour le moment, réessaie dans un instant.');
  } finally {
    btn.disabled = false; btn.textContent = label;
  }
});

// Sur téléphone, « Télécharger » ouvre le menu de partage (→ « Enregistrer l'image » dans
// les Photos). La photo est chargée dès l'ouverture : le partage doit partir tout de suite au clic.
const TOUCH = matchMedia('(pointer: coarse)').matches;
let shareFile = null;
function prepareShare(url, name) {
  shareFile = null;
  if (!TOUCH || !navigator.canShare) return;
  fetch(url).then((r) => r.blob()).then((b) => {
    const f = new File([b], name, { type: 'image/jpeg' });
    if (navigator.canShare({ files: [f] })) shareFile = f;
  }).catch(() => {});
}
box.querySelector('#lb-dl').addEventListener('click', (e) => {
  if (!shareFile) return; // lien de téléchargement classique
  e.preventDefault();
  navigator.share({ files: [shareFile] }).catch(() => {});
});
box.addEventListener('click', (e) => { if (e.target === box) box.close(); });

async function refresh() {
  try {
    const data = await api.gallery();
    failures = 0; net.hidden = true;
    items = data.items;
    const key = JSON.stringify(data);
    if (key !== last) { app.innerHTML = view(data); last = key; }
  } catch {
    failures++; if (failures > 1) net.hidden = false;
    if (!last) app.innerHTML = header;
  }
  setTimeout(refresh, document.hidden ? 15000 : 6000);
}
refresh();
