// Petits éléments décoratifs : motifs au point de croix, nœuds dessinés, neige, confettis.

const C = { r: '#B5452F', p: '#C4677D', g: '#7E9A76', w: '#FFFFFF', b: '#9DB4C8', y: '#D2A24C' };

const PATTERNS = {
  heart: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  star: ['r..r..r', '.r.r.r.', '..rrr..', 'rrryrrr', '..rrr..', '.r.r.r.', 'r..r..r'],
  flake: ['b..w..b', '.b.w.b.', '..www..', 'wwwbwww', '..www..', '.b.w.b.', 'b..w..b'],
  tree: ['...y...', '..ggg..', '.gpggg.', '..ggg..', '.gggpg.', 'gpggggg', '...r...'],
  bow: ['ppp...ppp', 'p.pp.pp.p', 'p..ppp..p', 'p.pp.pp.p', 'ppp.p.ppp', '...p.p...', '..p...p..'],
};

export function stitch(name, size = 42) {
  const pat = PATTERNS[name];
  const cell = 6;
  let d = '';
  pat.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const x0 = x * cell + 1, y0 = y * cell + 1, x1 = x0 + cell - 2, y1 = y0 + cell - 2;
    d += `<path d="M${x0} ${y0}L${x1} ${y1}M${x1} ${y0}L${x0} ${y1}" stroke="${C[ch]}"/>`;
  }));
  const w = pat[0].length * cell, h = pat.length * cell;
  return `<svg class="stitch" viewBox="0 0 ${w} ${h}" width="${size}" height="${(size * h) / w}" fill="none" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
}

// Le nœud de satin rose (img/noeud.png), utilisé partout sur le site.
const BOW_SRC = new URL('../img/noeud.png', import.meta.url).href;
export function bow(_color, size = 64, cls = '') {
  return `<img class="bow ${cls}" src="${BOW_SRC}" width="${size}" height="${Math.round(size * 371 / 420)}" alt="" aria-hidden="true" draggable="false">`;
}

// Motif de fond : nœuds éparpillés (comme le papier de ta réf)
export function bowPattern() {
  photoBowPattern();
  return 'none';
}

// Fond : le nœud (img/noeud.png) et les mains en cœur (img/coeur-mains.png) éparpillés,
// posés dès que les images sont chargées.
const HEART_SRC = new URL('../img/coeur-mains.png', import.meta.url).href;
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

async function photoBowPattern() {
  const [bowImg, heartImg] = await Promise.all([loadImg(BOW_SRC), loadImg(HEART_SRC)]);
  if (!bowImg && !heartImg) return;
  const TW = 340, TH = 400, k = 2; // tuile dessinée en 2x pour les écrans rétina
  const c = document.createElement('canvas'); c.width = TW * k; c.height = TH * k;
  const ctx = c.getContext('2d'); ctx.scale(k, k);
  const draw = (img, alpha, [x, y, a, w]) => {
    if (!img) return;
    const h = w * img.height / img.width;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate((a * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  };
  // x, y, angle (degrés), largeur ; ceux du bord sont répétés pour que la tuile se raccorde
  const bows = [[70, 70, -14, 82], [255, 135, 16, 62], [130, 245, 8, 74], [290, 335, -20, 70], [20, 360, 24, 56], [360, 360, 24, 56], [20, -40, 24, 56], [360, -40, 24, 56]];
  const hearts = [[215, 40, -10, 50], [40, 190, 12, 46], [245, 252, -8, 44], [130, 365, 6, 42]];
  for (const s of bows) draw(bowImg, 0.32, s);
  for (const s of hearts) draw(heartImg, 0.5, s);
  document.body.style.setProperty('--bows', `url(${c.toDataURL('image/png')})`);
  document.body.style.setProperty('--bows-size', `${TW}px ${TH}px`);
}

export function snow(container, count = 18) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = 'flake';
    s.textContent = i % 3 === 0 ? '✻' : '•';
    s.style.left = Math.random() * 100 + '%';
    s.style.fontSize = (i % 3 === 0 ? 10 + Math.random() * 8 : 4 + Math.random() * 6) + 'px';
    s.style.animationDuration = 9 + Math.random() * 10 + 's';
    s.style.animationDelay = -Math.random() * 18 + 's';
    s.style.setProperty('--drift', (Math.random() * 40 - 20) + 'px');
    frag.appendChild(s);
  }
  container.appendChild(frag);
}

export function confetti(count = 34) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  const shapes = ['♡', '✿', '★', '❄', '♥'];
  const colors = ['#B5452F', '#C4677D', '#E7B3BD', '#7E9A76', '#D2A24C'];
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.textContent = shapes[i % shapes.length];
    s.style.left = Math.random() * 100 + '%';
    s.style.color = colors[i % colors.length];
    s.style.fontSize = 14 + Math.random() * 16 + 'px';
    s.style.animationDelay = Math.random() * 0.6 + 's';
    s.style.setProperty('--spin', (Math.random() * 720 - 360) + 'deg');
    s.style.setProperty('--x', (Math.random() * 120 - 60) + 'px');
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3800);
}

export function buzz(pattern) { try { navigator.vibrate?.(pattern); } catch { /* iOS */ } }
