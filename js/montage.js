// Composition « toute la galerie » : tous les selfies sur une seule image, dans la DA du cadre
// (bordure sucre d'orge, guirlande, mini polaroids épinglés, ruban en bas).
import { COL, rand, flake, roundRect, candyBorder, sparkle, ribbon, loadGarlandImage } from './filtre.js';

const loadImg = (src) => new Promise((res) => {
  const i = new Image();
  i.crossOrigin = 'anonymous'; // photos sur Supabase : nécessaire pour pouvoir exporter le canvas
  i.onload = () => res(i); i.onerror = () => res(null);
  i.src = src;
});

// Dans un selfie décoré (1080×1920, voir frame() dans filtre.js), on retrouve le polaroid :
// on remonte la colonne du milieu depuis le ruban jusqu'au premier pixel crème = bas du polaroid ;
// le polaroid étant centré verticalement dans sa zone, on en déduit le haut.
// Sinon (ancien cadre, autre format) on garde l'image entière.
function cardRect(img) {
  const whole = { sx: 0, sy: 0, sw: img.width, sh: img.height };
  if (img.width !== 1080 || img.height !== 1920) return whole;
  try {
    // trois colonnes (gauche, milieu, droite) : un flocon blanc ne peut pas tromper les trois
    const xs = [300, 540, 780];
    const c = document.createElement('canvas'); c.width = xs.length; c.height = 1920;
    const x = c.getContext('2d', { willReadFrequently: true });
    xs.forEach((sx, k) => x.drawImage(img, sx, 0, 1, 1920, k, 0, 1, 1920));
    const d = x.getImageData(0, 0, xs.length, 1920).data;
    const cream = (k, y) => { const o = (y * xs.length + k) * 4; return d[o] > 225 && d[o + 1] > 215 && d[o + 2] > 200; };
    const edge = (k) => { for (let y = 1680; y > 900; y--) { let ok = true; for (let j = 0; j < 12 && ok; j++) ok = cream(k, y - j); if (ok) return y; } return 0; };
    const ys = xs.map((_, k) => edge(k));
    const bottom = ys[1];
    if (ys.some((y) => !y || Math.abs(y - bottom) > 12)) return whole;
    if (!bottom) return whole;
    const zoneTop = 236, zone = 1688 - zoneTop;
    const cardH = 2 * (bottom - zoneTop) - zone;
    const top = bottom - cardH;
    if (cardH < 500 || top < 250) return whole;
    const m = 34; // marge : coins penchés + washi tape
    return { sx: 90 - m, sy: top - m, sw: 900 + 2 * m, sh: cardH + 2 * m };
  } catch { return whole; } // canvas « sali » (photo sans CORS)
}

// items : [{ src, label }] → Blob JPEG
export async function buildMontage(items) {
  const [garland, ...imgs] = await Promise.all([loadGarlandImage(), ...items.map((it) => loadImg(it.src))]);
  const cards = items.map((it, i) => ({ ...it, img: imgs[i], n: i + 1 })).filter((c) => c.img).map((c) => ({ ...c, crop: cardRect(c.img) }));
  if (!cards.length) throw new Error('no_images');
  try { await Promise.all([document.fonts.load('italic 700 60px Fraunces'), document.fonts.load('60px "Gochi Hand"'), document.fonts.load('600 60px "Dancing Script"')]); } catch { /* police de secours */ }

  const n = cards.length;
  const cols = n === 1 ? 1 : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const W = 1080, T = 30, side = 76, gap = cols === 3 ? 34 : 46;
  const cellW = Math.floor((W - 2 * side - (cols - 1) * gap) / cols);
  const lab = Math.round(cellW * (cols === 3 ? 0.17 : 0.13)); // place de la légende sous chaque photo
  const imgH = (c) => Math.round(cellW * c.crop.sh / c.crop.sw);
  const rowsH = Array.from({ length: rows }, (_, r) => Math.max(...cards.slice(r * cols, r * cols + cols).map(imgH)) + lab);
  const top = 470, bh = 128;
  const H = top + rowsH.reduce((a, b) => a + b, 0) + (rows - 1) * gap + 70 + bh + 70;

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  // fond
  candyBorder(ctx, W, H, T, 46);
  const r = rand(7);
  ctx.save(); roundRect(ctx, T, T, W - 2 * T, H - 2 * T, 46); ctx.clip();
  for (let i = 0; i < H * 1.4; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(120,30,18,.18)' : 'rgba(255,220,200,.08)';
    ctx.fillRect(r() * W, r() * H, 2 + r() * 2, 2 + r() * 2);
  }
  for (let i = 0; i < H / 13; i++) {
    const x = r() * W, y = r() * H;
    if (r() < 0.45) flake(ctx, x, y, 9 + r() * 12);
    else { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x, y, 2.5 + r() * 3, 0, Math.PI * 2); ctx.fill(); }
  }
  for (let i = 0; i < H / 130; i++) sparkle(ctx, 60 + r() * (W - 120), 60 + r() * (H - 120), 12 + r() * 14);
  ctx.restore();

  // titre
  ctx.save(); ctx.shadowColor = 'rgba(70,15,8,.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F4CDD3'; ctx.font = '600 54px "Dancing Script", "Gochi Hand", cursive';
  ctx.fillText('Baba & Fefe', W / 2, 318);
  ctx.fillStyle = COL.cream; ctx.font = 'italic 700 78px Fraunces, Georgia, serif';
  ctx.fillText('Galerie du zoo du 7e', W / 2, 396);
  ctx.restore();

  // les polaroids découpés dans chaque selfie, avec leur légende
  const rowY = rowsH.map((_, r) => top + rowsH.slice(0, r).reduce((a, b) => a + b, 0) + r * gap);
  cards.forEach((c, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols); // dernière ligne incomplète : on la centre
    const x0 = (W - (inRow * cellW + (inRow - 1) * gap)) / 2 + col * (cellW + gap);
    const ih = imgH(c);
    const y0 = rowY[row] + (rowsH[row] - lab - ih) / 2;
    const { sx, sy, sw, sh } = c.crop;
    ctx.drawImage(c.img, sx, sy, sw, sh, x0, y0, cellW, ih);
    ctx.fillStyle = COL.cream; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let fs = Math.round(lab * 0.55);
    const hand = (s) => `${s}px "Gochi Hand", "Comic Sans MS", cursive`;
    for (; fs > 14; fs--) { ctx.font = hand(fs); if (ctx.measureText(c.label).width <= cellW - 10) break; }
    ctx.save(); ctx.shadowColor = 'rgba(70,15,8,.6)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.fillText(c.label, x0 + cellW / 2, y0 + ih + lab * 0.5);
    ctx.restore();
  });

  // guirlande
  if (garland) {
    const gw = W * 0.96, gh = gw * garland.height / garland.width;
    ctx.save(); ctx.shadowColor = 'rgba(50,12,8,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
    ctx.drawImage(garland, (W - gw) / 2, 22, gw, gh); ctx.restore();
  }

  // ruban en bas
  ribbon(ctx, W / 2, H - T - 40 - bh / 2, W * 0.72, bh, 'Calendrier de l’Avent  14 déc', `${n} troupeau${n > 1 ? 'x' : ''} réuni${n > 1 ? 's' : ''} ♡`);

  return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.88));
}
