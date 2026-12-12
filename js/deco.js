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

// Nœud dessiné à la main (deux boucles, un nœud, deux rubans)
export function bow(color = '#B9576C', size = 64, fill = '#FBF1EA') {
  return `<svg class="bow" viewBox="0 0 100 80" width="${size}" height="${size * 0.8}" aria-hidden="true">
    <g fill="${fill}" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M49 30 C38 8, 8 6, 11 26 C13 42, 37 40, 49 30Z"/>
      <path d="M51 30 C62 8, 93 7, 89 27 C86 42, 63 40, 51 30Z"/>
      <path d="M47 33 C43 47, 36 60, 27 75" fill="none"/>
      <path d="M53 33 C58 46, 64 58, 74 72" fill="none"/>
      <path d="M22 22 C28 26, 36 28, 44 29 M78 22 C72 26, 64 28, 56 29" fill="none" stroke-width="1.6" opacity=".6"/>
    </g>
    <ellipse cx="50" cy="31" rx="6" ry="5.5" fill="${color}"/>
  </svg>`;
}

// Motif de fond : nœuds éparpillés (comme le papier de ta réf)
export function bowPattern() {
  const one = (x, y, r, s) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
    <g fill="none" stroke="%23C27A8A" stroke-width="3" stroke-linecap="round">
      <path d="M0 0 C-11 -22 -41 -24 -38 -4 C-36 12 -12 10 0 0Z"/>
      <path d="M2 0 C13 -22 44 -23 40 -3 C37 12 14 10 2 0Z"/>
      <path d="M-2 3 C-6 17 -13 30 -22 45"/><path d="M4 3 C9 16 15 28 25 42"/>
    </g><circle r="5" fill="%23C27A8A"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="380" viewBox="0 0 320 380">
    <g opacity=".22">${one(70, 60, -14, 0.8)}${one(250, 120, 18, 0.6)}${one(120, 230, 8, 0.7)}${one(270, 310, -22, 0.75)}${one(30, 340, 25, 0.5)}</g></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/\n\s*/g, ' ').replace(/"/g, "'").replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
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
