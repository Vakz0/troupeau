// Filtre « coquette de Noël » appliqué au selfie avant l'envoi :
//  - un nœud rose sur chaque tête détectée (détection de visages MediaPipe, dans le téléphone) ;
//  - un cadre de Noël tout autour (bandeau rouge à flocons, guirlande, nœuds, signature).
// Si la détection n'a pas pu se charger (réseau), on garde au moins le cadre.

const MP = 'https://unpkg.com/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

const COL = { brick: '#B5452F', brickDk: '#8E3322', cream: '#FBF4EC', rose: '#B9576C', pine: '#4E6A48', sage: '#7E9A76', gold: '#D2A24C' };

let detectorP = null;

// À appeler en avance (écran de jeu) : la bibliothèque pèse quelques Mo.
export function prepareFilter() {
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

// Nœud satiné rose, dessiné centré sur le nœud central, largeur ≈ w.
function drawBow(ctx, x, y, w, angle) {
  const s = w / 100;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(91,44,39,.28)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;

  const satin = (x0, x1) => {
    const g = ctx.createLinearGradient(x0, -30, x1, 20);
    g.addColorStop(0, '#FBD3DD'); g.addColorStop(0.45, '#F2A5B8'); g.addColorStop(1, '#D9768F');
    return g;
  };
  const shape = (d, fill) => { const p = new Path2D(d); ctx.fillStyle = fill; ctx.fill(p); ctx.strokeStyle = '#B9576C'; ctx.lineWidth = 2.4; ctx.stroke(p); };

  // rubans qui pendent (encoche en V au bout)
  shape('M-5 4 C-12 20 -20 38 -30 56 L-21 54 L-17 63 C-8 44 -1 24 3 6 Z', satin(-30, 0));
  shape('M5 4 C12 20 20 38 31 55 L22 54 L19 63 C9 44 1 24 -3 6 Z', satin(30, 0));
  ctx.shadowColor = 'transparent';
  // boucles
  shape('M0 0 C-8 -26 -50 -34 -50 -8 C-50 14 -16 14 0 0 Z', satin(-50, 0));
  shape('M0 0 C8 -26 50 -34 50 -8 C50 14 16 14 0 0 Z', satin(50, 0));
  // plis et reflets
  ctx.strokeStyle = 'rgba(185,87,108,.55)'; ctx.lineWidth = 1.8;
  ctx.stroke(new Path2D('M-8 -2 C-20 -6 -32 -8 -42 -6 M8 -2 C20 -6 32 -8 42 -6'));
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
  ctx.stroke(new Path2D('M-38 -18 C-32 -24 -24 -24 -18 -20 M38 -18 C32 -24 24 -24 18 -20'));
  // nœud central
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 10.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#E58FA5'; ctx.fill(); ctx.strokeStyle = '#B9576C'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-2.5, -3.5, 3, 2.2, -0.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
  ctx.restore();
}

// Nœud sur le haut de la tête, un peu sur le côté, penché comme la tête.
function bowOnHead(ctx, f, ox, oy) {
  let { eyeR: a, eyeL: b } = f;
  if (b.x < a.x) [a, b] = [b, a];
  const roll = Math.atan2(b.y - a.y, b.x - a.x);
  const up = { x: Math.sin(roll), y: -Math.cos(roll) };
  const side = { x: Math.cos(roll), y: Math.sin(roll) };
  const eyeDist = Math.hypot(b.x - a.x, b.y - a.y) || f.w * 0.4;
  const size = Math.max(f.w * 0.66, eyeDist * 1.6);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const lift = f.h * 0.66, shift = f.w * 0.32;
  drawBow(ctx, ox + mx + up.x * lift + side.x * shift, oy + my + up.y * lift + side.y * shift, size, roll + 0.32);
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

async function frame(photo, faces) {
  const pw = photo.width, ph = photo.height;
  const B = Math.round(Math.min(pw, ph) * 0.085);
  const top = Math.round(B * 1.5), bottom = Math.round(B * 2.1);
  const W = pw + 2 * B, H = ph + top + bottom;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  // fond rouge brique + flocons
  ctx.fillStyle = COL.brick; ctx.fillRect(0, 0, W, H);
  const r = rand(42);
  const textZone = { x0: W * 0.12, x1: W * 0.88, y0: top + ph + B * 0.25, y1: H - B * 0.2 };
  for (let i = 0; i < 260; i++) {
    const x = r() * W, y = r() * H;
    const inPhoto = x > B * 0.6 && x < W - B * 0.6 && y > top * 0.75 && y < top + ph + B * 0.4;
    const inText = x > textZone.x0 && x < textZone.x1 && y > textZone.y0 && y < textZone.y1;
    if (inPhoto || inText) continue;
    if (r() < 0.45) flake(ctx, x, y, B * (0.12 + r() * 0.14));
    else { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(x, y, B * (0.03 + r() * 0.04), 0, Math.PI * 2); ctx.fill(); }
  }

  // passe-partout crème + point de couture
  const pad = Math.round(B * 0.22);
  ctx.fillStyle = COL.cream; roundRect(ctx, B - pad, top - pad, pw + 2 * pad, ph + 2 * pad, pad * 1.2); ctx.fill();
  ctx.setLineDash([B * 0.16, B * 0.12]); ctx.strokeStyle = COL.rose; ctx.lineWidth = Math.max(1.5, B * 0.045);
  roundRect(ctx, B - pad * 0.5, top - pad * 0.5, pw + pad, ph + pad, pad * 0.8); ctx.stroke(); ctx.setLineDash([]);

  // la photo
  ctx.save(); roundRect(ctx, B, top, pw, ph, pad * 0.5); ctx.clip(); ctx.drawImage(photo, B, top); ctx.restore();

  // nœuds sur les têtes (ils peuvent déborder sur le cadre, c'est voulu)
  for (const f of faces) bowOnHead(ctx, f, B, top);

  // guirlande en haut + gros nœuds dans les coins
  garland(ctx, B * 0.9, W - B * 0.9, top * 0.32, top * 0.28, B * 0.34);
  drawBow(ctx, B * 0.95, top * 0.36, B * 1.9, -0.22);
  drawBow(ctx, W - B * 0.95, top * 0.36, B * 1.9, 0.22);

  // signature en bas
  try { await Promise.all([document.fonts.load(`italic 700 ${B}px Fraunces`), document.fonts.load(`${B}px "Gochi Hand"`)]); } catch { /* police de secours */ }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ty = top + ph + bottom * 0.5;
  ctx.fillStyle = COL.cream;
  ctx.font = `italic 700 ${Math.round(B * 0.82)}px Fraunces, Georgia, serif`;
  ctx.fillText('Baba & Fefe', W / 2, ty - B * 0.22);
  ctx.font = `${Math.round(B * 0.42)}px "Gochi Hand", "Comic Sans MS", cursive`;
  ctx.fillStyle = '#F4CDD3';
  ctx.fillText('troupeau réuni · 14 décembre 2026', W / 2, ty + B * 0.55);
  const tw = ctx.measureText('troupeau réuni · 14 décembre 2026').width;
  flake(ctx, W / 2 - tw / 2 - B * 0.45, ty + B * 0.55, B * 0.2);
  flake(ctx, W / 2 + tw / 2 + B * 0.45, ty + B * 0.55, B * 0.2);
  return c;
}

// ---------- Entrée ----------

// Photo brute → JPEG décoré. faces = nombre de nœuds posés (pour le message).
export async function decorate(blob, { max = 1280, quality = 0.86, wait = 12000 } = {}) {
  const img = await loadImage(blob);
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const photo = document.createElement('canvas');
  photo.width = Math.round(img.naturalWidth * scale); photo.height = Math.round(img.naturalHeight * scale);
  photo.getContext('2d').drawImage(img, 0, 0, photo.width, photo.height);

  let faces = [];
  try { faces = await withTimeout(findFaces(photo), wait); } catch { /* pas de nœuds, juste le cadre */ }
  const out = await frame(photo, faces);
  const jpeg = await new Promise((res) => out.toBlob(res, 'image/jpeg', quality));
  return { blob: jpeg, faces: faces.length };
}
