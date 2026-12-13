// Filtre « coquette de Noël » appliqué au selfie avant l'envoi :
//  - un nœud rose sur chaque tête détectée (détection de visages MediaPipe, dans le téléphone) ;
//  - un cadre de Noël au format story de téléphone (1080×1920) : bordure sucre d'orge,
//    polaroid penché, guirlande, ruban avec la phrase de l'animal.
// Si la détection n'a pas pu se charger (réseau), on garde au moins le cadre.

const MP = 'https://unpkg.com/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

const COL = { brick: '#B5452F', brickDk: '#8E3322', cream: '#FBF4EC', rose: '#B9576C', pine: '#4E6A48', sage: '#7E9A76', gold: '#D2A24C' };

let detectorP = null;

// Image du nœud (img/noeud.png, fond transparent). Si elle ne charge pas, on dessine un nœud.
const BOW_KNOT = { x: 0.49, y: 0.375 }; // position du nœud central dans l'image
let bowImgP = null;
function loadBowImage() {
  bowImgP ||= new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i); i.onerror = () => { bowImgP = null; res(null); };
    i.src = new URL('../img/noeud.png', import.meta.url).href;
  });
  return bowImgP;
}
let bowImg = null;

// Guirlande du haut (img/guirlande.png, fond transparent).
let garlandImgP = null;
function loadGarlandImage() {
  garlandImgP ||= new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i); i.onerror = () => { garlandImgP = null; res(null); };
    i.src = new URL('../img/guirlande.png', import.meta.url).href;
  });
  return garlandImgP;
}
let garlandImg = null;

// À appeler en avance (écran de jeu) : la bibliothèque pèse quelques Mo.
export function prepareFilter() {
  loadBowImage().then((i) => { bowImg = i; });
  loadGarlandImage().then((i) => { garlandImg = i; });
  if (!detectorP) {
    detectorP = (async () => {
      const { FilesetResolver, FaceDetector } = await import(`${MP}/vision_bundle.mjs`);
      const files = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
      return FaceDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.55,
      });
    })();
    detectorP.catch(() => { detectorP = null; });
  }
  return detectorP;
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function loadImage(blob) {
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  } finally { URL.revokeObjectURL(url); }
}

// ---------- Détection ----------

// Le modèle « selfie » voit mieux les grands visages : on cherche sur la photo entière
// puis sur 4 morceaux qui se chevauchent (pour les visages plus petits d'une photo de groupe).
async function findFaces(photo) {
  const det = await prepareFilter();
  const W = photo.width, H = photo.height;
  const found = [];
  const scan = (sx, sy, sw, sh) => {
    let src = photo;
    if (sw !== W || sh !== H) {
      src = document.createElement('canvas');
      src.width = Math.round(sw); src.height = Math.round(sh);
      src.getContext('2d').drawImage(photo, sx, sy, sw, sh, 0, 0, src.width, src.height);
    }
    for (const d of det.detect(src).detections) {
      const b = d.boundingBox;
      const k = d.keypoints || [];
      if (k.length < 2) continue;
      found.push({
        x: sx + b.originX, y: sy + b.originY, w: b.width, h: b.height,
        score: d.categories?.[0]?.score ?? 0.6,
        eyeR: { x: sx + k[0].x * sw, y: sy + k[0].y * sh },
        eyeL: { x: sx + k[1].x * sw, y: sy + k[1].y * sh },
      });
    }
  };
  scan(0, 0, W, H);
  const tw = W * 0.62, th = H * 0.62;
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) scan(fx * (W - tw), fy * (H - th), tw, th);

  // On fusionne les doublons (même visage vu plusieurs fois).
  found.sort((a, b) => b.w * b.h - a.w * a.h);
  const faces = [];
  for (const f of found) {
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    const dup = faces.some((g) => Math.abs(g.x + g.w / 2 - cx) < g.w * 0.5 && Math.abs(g.y + g.h / 2 - cy) < g.h * 0.5);
    if (!dup && f.w > Math.min(W, H) * 0.05) faces.push(f);
  }
  return faces;
}

// ---------- Nœud ----------

// Nœud de satin rose pâle (comme le filtre « coquette »), centré sur le nœud, largeur ≈ w.
function drawBow(ctx, x, y, w, angle) {
  if (bowImg) {
    const h = w * bowImg.height / bowImg.width;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.shadowColor = 'rgba(70,35,35,.22)'; ctx.shadowBlur = w * 0.06; ctx.shadowOffsetY = w * 0.02;
    ctx.drawImage(bowImg, -w * BOW_KNOT.x, -h * BOW_KNOT.y, w, h);
    ctx.restore();
    return;
  }
  const s = w / 100;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // satin : plus foncé près du nœud, très clair aux extrémités
  const satin = (fx, fy, r) => {
    const g = ctx.createRadialGradient(0, 0, 2, fx, fy, r);
    g.addColorStop(0, '#F0B6C1'); g.addColorStop(0.35, '#F9D6DC'); g.addColorStop(0.8, '#FDEAED'); g.addColorStop(1, '#FCE2E7');
    return g;
  };
  const part = (d, fill) => {
    const p = new Path2D(d);
    ctx.fillStyle = fill; ctx.fill(p);
    ctx.strokeStyle = 'rgba(226,160,175,.35)'; ctx.lineWidth = 0.8; ctx.stroke(p);
  };
  const tint = (d, color) => { ctx.fillStyle = color; ctx.fill(new Path2D(d)); };

  ctx.shadowColor = 'rgba(70,35,35,.25)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  // rubans
  part('M-4 4 C-10 16 -18 30 -29 43 C-25 47 -20 50 -16 53 C-10 39 -4 23 1 6 Z', satin(-20, 40, 55));
  part('M2 5 C6 20 10 36 13 56 C17 53 21 51 25 49 C20 33 14 17 6 3 Z', satin(18, 45, 55));
  // boucles : la gauche monte, la droite s'étire
  part('M-5 -4 C-14 -17 -29 -31 -42 -31 C-51 -29 -53 -12 -48 2 C-40 11 -18 8 -5 3 Z', satin(-40, -18, 52));
  part('M5 -4 C18 -13 36 -15 50 -11 C57 -6 57 8 50 14 C36 17 18 10 5 3 Z', satin(48, 2, 52));
  ctx.shadowColor = 'transparent';

  // creux du satin (ombres douces)
  tint('M-5 -1 C-17 -9 -29 -17 -38 -21 C-29 -9 -18 -2 -5 2 Z', 'rgba(222,140,158,.32)');
  tint('M-5 2 C-18 5 -32 6 -45 2 C-36 9 -20 9 -5 4 Z', 'rgba(222,140,158,.22)');
  tint('M5 -1 C18 -6 33 -7 47 -4 C34 0 18 1 5 2 Z', 'rgba(222,140,158,.3)');
  tint('M5 2 C18 7 34 11 48 10 C36 14 18 10 5 4 Z', 'rgba(222,140,158,.2)');
  tint('M-2 6 C-8 18 -15 31 -22 44 C-18 33 -11 20 -4 6 Z', 'rgba(222,140,158,.3)');
  tint('M4 6 C8 20 11 35 16 52 C14 36 11 21 6 6 Z', 'rgba(222,140,158,.28)');
  // reflets
  tint('M-40 -27 C-34 -27 -25 -21 -18 -14 C-26 -19 -34 -22 -44 -22 C-44 -25 -43 -27 -40 -27 Z', 'rgba(255,255,255,.7)');
  tint('M22 -11 C32 -12 42 -11 50 -8 C42 -7 32 -7 22 -8 Z', 'rgba(255,255,255,.75)');
  tint('M-24 38 C-20 31 -14 22 -10 14 C-12 23 -16 31 -20 40 Z', 'rgba(255,255,255,.5)');
  // nœud central, petit et pincé
  const k = new Path2D('M-6 -6 C-2 -8 3 -8 6 -5 C8 -1 8 3 6 6 C2 8 -3 8 -6 6 C-7 2 -7 -2 -6 -6 Z');
  const kg = ctx.createLinearGradient(-6, -8, 6, 8); kg.addColorStop(0, '#F7CDD5'); kg.addColorStop(1, '#E7A3B1');
  ctx.fillStyle = kg; ctx.fill(k);
  tint('M-4 -5 C-1 -6 2 -6 4 -4 C2 -3 -1 -3 -4 -5 Z', 'rgba(255,255,255,.6)');
  ctx.restore();
}

// Nœud à la racine des cheveux, au-dessus d'un sourcil (comme le filtre Snap).
function bowOnHead(ctx, f, ox, oy) {
  let { eyeR: a, eyeL: b } = f;
  if (b.x < a.x) [a, b] = [b, a];
  const roll = Math.atan2(b.y - a.y, b.x - a.x);
  const up = { x: Math.sin(roll), y: -Math.cos(roll) };
  const side = { x: Math.cos(roll), y: Math.sin(roll) };
  const eyeDist = Math.hypot(b.x - a.x, b.y - a.y) || f.w * 0.4;
  const size = eyeDist * 1.0;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const lift = eyeDist * 0.84, shift = eyeDist * 0.6;
  drawBow(ctx, ox + mx + up.x * lift + side.x * shift, oy + my + up.y * lift + side.y * shift, size, roll - 0.06);
}

// ---------- Cadre ----------

function rand(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function flake(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1.2, r * 0.16); ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.78); ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.25, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

function garland(ctx, x0, x1, y, sag, thick) {
  const swags = Math.max(3, Math.round((x1 - x0) / (sag * 4.2)));
  const step = (x1 - x0) / swags;
  const pts = [];
  for (let i = 0; i < swags; i++) {
    const a = x0 + i * step, b = a + step;
    for (let t = 0; t <= 1.0001; t += 0.04) {
      const px = a + (b - a) * t;
      pts.push({ x: px, y: y + Math.sin(Math.PI * t) * sag });
    }
  }
  const r = rand(7);
  // aiguilles de sapin
  ctx.lineCap = 'round';
  for (const p of pts) {
    for (let k = 0; k < 7; k++) {
      const ang = r() * Math.PI * 2, len = thick * (0.45 + r() * 0.5);
      ctx.strokeStyle = r() < 0.5 ? COL.pine : COL.sage; ctx.lineWidth = Math.max(1.5, thick * 0.12);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(ang) * len, p.y + Math.sin(ang) * len); ctx.stroke();
    }
  }
  // boules aux creux des festons
  const colors = [COL.gold, '#F2A5B8', COL.cream, COL.gold, '#E58FA5'];
  for (let i = 0; i < swags; i++) {
    const bx = x0 + (i + 0.5) * step, by = y + sag + thick * 0.95, br = thick * 0.62;
    ctx.strokeStyle = COL.brickDk; ctx.lineWidth = Math.max(1, thick * 0.08);
    ctx.beginPath(); ctx.moveTo(bx, y + sag); ctx.lineTo(bx, by - br); ctx.stroke();
    const g = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.35, br * 0.1, bx, by, br);
    g.addColorStop(0, '#fff'); g.addColorStop(0.25, colors[i % colors.length]); g.addColorStop(1, colors[i % colors.length]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.fillRect(bx - br * 0.3, by - br * 1.15, br * 0.6, br * 0.3);
  }
}

// Format story de téléphone (9:16) : l'image se garde telle quelle en fond d'écran / story.
const OUT_W = 1080, OUT_H = 1920;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Cadrage de la photo : du portrait 3:4 au paysage léger 5:4, centré sur les visages
// (ils restent dans le tiers haut, pour laisser la place aux nœuds).
function cropFor(pw, ph, faces) {
  const a = clamp(pw / ph, 0.75, 1.25);
  let cw = pw, ch = ph;
  if (pw / ph > a) cw = ph * a; else ch = pw / a;
  let cx = pw / 2, cy = ph / 2, top = 0.5;
  if (faces.length) {
    const x0 = Math.min(...faces.map((f) => f.x)), x1 = Math.max(...faces.map((f) => f.x + f.w));
    const y0 = Math.min(...faces.map((f) => f.y)), y1 = Math.max(...faces.map((f) => f.y + f.h));
    cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; top = 0.42;
  }
  return { sx: clamp(cx - cw / 2, 0, pw - cw), sy: clamp(cy - ch * top, 0, ph - ch), cw, ch };
}

// Bordure sucre d'orge (rayures en biais) + champ rouge à bords arrondis.
function candyBorder(ctx, W, H, t, r) {
  ctx.fillStyle = COL.cream; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.strokeStyle = COL.brickDk; ctx.lineWidth = t * 0.6;
  for (let x = -H; x < W; x += t * 1.25) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = COL.brick; roundRect(ctx, t, t, W - 2 * t, H - 2 * t, r); ctx.fill();
  ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
  roundRect(ctx, t + 12, t + 12, W - 2 * t - 24, H - 2 * t - 24, r - 10); ctx.stroke();
}

// Étincelle à 4 branches (accent doré).
function sparkle(ctx, x, y, r, color = COL.gold) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.12, -r * 0.12, 0, -r); ctx.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, 0);
  }
  ctx.fill(); ctx.restore();
}

// Morceau de washi tape rose (bords dentelés).
function tape(ctx, x, y, w, h, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath();
  const n = 6;
  ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2);
  for (let i = 0; i <= n; i++) ctx.lineTo(w / 2 + (i % 2 ? -6 : 0), -h / 2 + (h * i) / n);
  ctx.lineTo(-w / 2, h / 2);
  for (let i = n; i >= 0; i--) ctx.lineTo(-w / 2 + (i % 2 ? 6 : 0), -h / 2 + (h * i) / n);
  ctx.closePath();
  ctx.fillStyle = 'rgba(242,170,188,.82)'; ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 7;
  for (let s = -w; s < w; s += 22) { ctx.beginPath(); ctx.moveTo(s, -h); ctx.lineTo(s + h * 2, h); ctx.stroke(); }
  ctx.restore();
}

// Ruban (banderole) avec la phrase de l'animal, sur 1 ou 2 lignes.
function ribbon(ctx, cx, cy, bw, bh, text, small = '') {
  const tw = bw * 0.14, drop = bh * 0.28, notch = tw * 0.4;
  const L = cx - bw / 2, R = cx + bw / 2, T = cy - bh / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(50,12,8,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  // queues (derrière)
  ctx.fillStyle = COL.rose;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? L + tw * 0.55 : R - tw * 0.55, x1 = x0 + s * tw * 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, T + drop); ctx.lineTo(x1, T + drop); ctx.lineTo(x1 - s * notch, T + drop + bh / 2);
    ctx.lineTo(x1, T + drop + bh); ctx.lineTo(x0, T + drop + bh); ctx.closePath(); ctx.fill();
  }
  ctx.shadowColor = 'transparent';
  // plis
  ctx.fillStyle = '#7E2F40';
  for (const s of [-1, 1]) {
    const x = s < 0 ? L : R;
    ctx.beginPath(); ctx.moveTo(x, T + bh); ctx.lineTo(x - s * tw * 0.55, T + bh); ctx.lineTo(x - s * tw * 0.55, T + bh + drop); ctx.closePath(); ctx.fill();
  }
  // bande principale
  ctx.shadowColor = 'rgba(50,12,8,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  ctx.fillStyle = COL.cream; ctx.fillRect(L, T, bw, bh);
  ctx.restore();
  ctx.setLineDash([16, 11]); ctx.strokeStyle = COL.rose; ctx.lineWidth = 3;
  ctx.strokeRect(L + 12, T + 12, bw - 24, bh - 24); ctx.setLineDash([]);

  // texte : titre en italique + petite signature manuscrite en dessous
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let size = 46;
  for (; size > 20; size--) { ctx.font = `italic 700 ${size}px Fraunces, Georgia, serif`; if (ctx.measureText(text).width <= bw - 90) break; }
  ctx.fillStyle = COL.brick;
  ctx.fillText(text, cx, small ? cy - 14 : cy);
  if (small) {
    ctx.font = '28px "Gochi Hand", "Comic Sans MS", cursive';
    ctx.fillStyle = COL.rose;
    ctx.fillText(small, cx, cy + 28);
  }
}

async function frame(photo, faces, subtitle) {
  const W = OUT_W, H = OUT_H, pw = photo.width, ph = photo.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  try { await Promise.all([document.fonts.load('italic 700 60px Fraunces'), document.fonts.load('60px "Gochi Hand"'), document.fonts.load('800 30px Nunito')]); } catch { /* police de secours */ }

  // fond : bordure sucre d'orge, champ rouge, grain risographie, flocons
  const T = 30;
  candyBorder(ctx, W, H, T, 46);
  const r = rand(42);
  ctx.save(); roundRect(ctx, T, T, W - 2 * T, H - 2 * T, 46); ctx.clip();
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(120,30,18,.18)' : 'rgba(255,220,200,.08)';
    ctx.fillRect(r() * W, r() * H, 2 + r() * 2, 2 + r() * 2);
  }
  for (let i = 0; i < 150; i++) {
    const x = r() * W, y = r() * H;
    if (r() < 0.45) flake(ctx, x, y, 9 + r() * 12);
    else { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x, y, 2.5 + r() * 3, 0, Math.PI * 2); ctx.fill(); }
  }
  for (let i = 0; i < 14; i++) sparkle(ctx, 60 + r() * (W - 120), 60 + r() * (H - 120), 12 + r() * 14);
  ctx.restore();

  // mise en page : ruban tout en bas, polaroid centré entre la guirlande et le ruban
  const crop = cropFor(pw, ph, faces);
  const M = 90, pad = 24, lip = 112;
  const cardW = W - 2 * M, winW = cardW - 2 * pad, winH = Math.round(winW * crop.ch / crop.cw);
  const cardH = winH + pad + lip;
  const bh = 128;
  const ry = H - T - 40 - bh / 2;
  const zoneTop = 236, zoneBot = ry - bh / 2 - 34;
  const cardY = Math.round(zoneTop + Math.max(0, (zoneBot - zoneTop - cardH) / 2));
  const cardX = M;

  // le polaroid, légèrement penché
  ctx.save();
  ctx.translate(cardX + cardW / 2, cardY + cardH / 2); ctx.rotate(-0.018); ctx.translate(-cardW / 2, -cardH / 2);
  ctx.save();
  ctx.shadowColor = 'rgba(40,8,4,.5)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 16;
  ctx.fillStyle = COL.cream; roundRect(ctx, 0, 0, cardW, cardH, 10); ctx.fill();
  ctx.restore();
  ctx.save(); roundRect(ctx, pad, pad, winW, winH, 6); ctx.clip();
  ctx.drawImage(photo, crop.sx, crop.sy, crop.cw, crop.ch, pad, pad, winW, winH);
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,25,20,.12)'; ctx.lineWidth = 2; roundRect(ctx, pad, pad, winW, winH, 6); ctx.stroke();

  // nœuds sur les têtes (coordonnées ramenées au cadrage)
  const k = winW / crop.cw;
  const map = (p) => ({ x: (p.x - crop.sx) * k, y: (p.y - crop.sy) * k });
  for (const f of faces) {
    const fx = (f.x + f.w / 2 - crop.sx) * k, fy = (f.y + f.h / 2 - crop.sy) * k;
    if (fx < 0 || fx > winW || fy < 0 || fy > winH) continue;
    bowOnHead(ctx, { ...f, w: f.w * k, eyeR: map(f.eyeR), eyeL: map(f.eyeL) }, pad, pad);
  }

  // bas du polaroid : la phrase de l'animal, écrite à la main
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = COL.rose;
  const slogan = subtitle || 'Troupeau réuni';
  let fs = 58;
  const hand = (n) => `${n}px "Gochi Hand", "Comic Sans MS", cursive`;
  for (; fs > 30; fs--) { ctx.font = hand(fs); if (ctx.measureText(slogan).width <= winW - 110) break; }
  const ly = pad + winH + lip / 2 + 2;
  ctx.fillText(slogan, cardW / 2, ly);
  const sw = ctx.measureText(slogan).width;
  sparkle(ctx, cardW / 2 - sw / 2 - 30, ly - 4, 15, COL.gold);
  sparkle(ctx, cardW / 2 + sw / 2 + 30, ly - 4, 15, COL.gold);
  tape(ctx, 34, cardH - 26, 170, 50, 0.72);
  tape(ctx, cardW - 34, cardH - 26, 170, 50, -0.72);
  ctx.restore();

  // guirlande par-dessus le haut du polaroid
  const gw = W * 0.96;
  if (garlandImg) {
    const gh = gw * garlandImg.height / garlandImg.width;
    ctx.save();
    ctx.shadowColor = 'rgba(50,12,8,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
    ctx.drawImage(garlandImg, (W - gw) / 2, 22, gw, gh);
    ctx.restore();
  } else {
    garland(ctx, 70, W - 70, 70, 80, 32);
    drawBow(ctx, 80, 90, 170, -0.22);
    drawBow(ctx, W - 80, 90, 170, 0.22);
  }

  // tout en bas : ruban « Calendrier de l'Avent », signé discrètement
  ribbon(ctx, W / 2, ry, W * 0.72, bh, 'Calendrier de l’Avent  14 déc', 'Baba & Fefe ♡');
  return c;
}

// ---------- Entrée ----------

// Photo brute → JPEG décoré. faces = nombre de nœuds posés (pour le message).
export async function decorate(blob, { max = 1280, quality = 0.85, wait = 12000, subtitle = '' } = {}) {
  const img = await loadImage(blob);
  [bowImg, garlandImg] = await withTimeout(Promise.all([loadBowImage(), loadGarlandImage()]), 4000).catch(() => [bowImg, garlandImg]);
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const photo = document.createElement('canvas');
  photo.width = Math.round(img.naturalWidth * scale); photo.height = Math.round(img.naturalHeight * scale);
  photo.getContext('2d').drawImage(img, 0, 0, photo.width, photo.height);

  let faces = [];
  try { faces = await withTimeout(findFaces(photo), wait); } catch { /* pas de nœuds, juste le cadre */ }
  const out = await frame(photo, faces, subtitle);
  const jpeg = await new Promise((res) => out.toBlob(res, 'image/jpeg', quality));
  return { blob: jpeg, faces: faces.length };
}

// Briques du cadre, réutilisées par la composition de toute la galerie (montage.js).
export { COL, rand, flake, roundRect, candyBorder, sparkle, tape, ribbon, loadGarlandImage };
