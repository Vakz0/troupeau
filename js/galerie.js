import { api } from './api.js';
import { animal } from './animals.js';
import { bow, bowPattern, stitch, snow } from './deco.js';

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
  box.querySelector('img').src = api.selfieUrl(it.path);
  box.querySelector('figcaption').innerHTML = `troupeau n°${Number(b.dataset.i) + 1} · ${esc(animal(it.animal).name)}`;
  box.querySelector('#lb-dl').href = api.downloadUrl(it.path);
  box.showModal();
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
