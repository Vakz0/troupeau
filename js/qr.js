import { DEMO } from './api.js';
import { bow, bowPattern, stitch } from './deco.js';

document.body.style.setProperty('--bows', bowPattern());

// L'adresse du jeu = le dossier de cette page (marche en local comme une fois en ligne).
const params = new URLSearchParams(location.search);
const joinUrl = params.get('url') || new URL('./' + (DEMO ? '?demo' : ''), location.href).href;

// QR dessiné en SVG : carrés sombres sur fond clair, très contrasté pour bien scanner.
function qrSvg(text, size = 320, dark = '#5B2C27', light = '#FFFFFF') {
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 3;
  const total = n + quiet * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR code vers ${text}">
    <rect width="${total}" height="${total}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}

const svg = qrSvg(joinUrl);
const app = document.getElementById('app');
app.innerHTML = `
  <header class="hero">
    <p class="kicker">Baba &amp; Fefe</p>
    <div class="hero-bow">${bow('#B9576C', 74)}</div>
    <h1>Rejoins le <em>troupeau</em></h1>
  </header>
  <figure class="qr-card">
    <span class="qr-corner tl">${stitch('heart', 26)}</span>
    <span class="qr-corner br">${stitch('star', 26)}</span>
    <div class="qr-box" id="qr">${svg}</div>
    <figcaption>scanne-moi ♡</figcaption>
  </figure>
  <p class="qr-url">${joinUrl.replace(/^https?:\/\//, '')}</p>
  ${/localhost|127\.0\.0\.1/.test(joinUrl) ? '<p class="hint">Adresse locale : le QR ne marchera sur les téléphones qu\'une fois le site en ligne.</p>' : ''}
  <div class="qr-actions no-print">
    <button class="btn" id="dl">Télécharger le QR (PNG)</button>
    <button class="btn btn-ghost" id="print">Imprimer</button>
  </div>`;

document.getElementById('print').onclick = () => window.print();
document.getElementById('dl').onclick = async () => {
  const blob = new Blob([qrSvg(joinUrl, 1200)], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 1200;
    c.getContext('2d').drawImage(img, 0, 0, 1200, 1200);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'qr-troupeau.png';
    a.click();
    URL.revokeObjectURL(url);
  };
  img.src = url;
};
