// Faux selfies dessinés (mode démo uniquement) : des petites têtes de troupeau.
const BGS = [['#F4CDD3', '#E7A6B4'], ['#DCE6D5', '#A9BFA1'], ['#F6E0D2', '#E3B49A'], ['#E8DCEF', '#C4AACF'], ['#FBEAD0', '#E9C27F']];
const SKIN = ['#F3D2B8', '#E5B48F', '#C98E66', '#8D5A3B', '#F8DCC8'];
const HAIR = ['#3B2A23', '#7A4B2A', '#D9A45B', '#1E1A18', '#A0522D'];

export function fakeSelfie(seed, people = 3, w = 480, h = 600) {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const [b1, b2] = BGS[seed % BGS.length];
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, b1); g.addColorStop(1, b2);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // guirlande de lumières
  for (let i = 0; i < 12; i++) {
    x.fillStyle = ['#FFF6D8', '#FFD27A', '#FFFFFF'][i % 3];
    const k = w / 480; x.globalAlpha = 0.8; x.beginPath(); x.arc((20 + i * 40) * k, (40 + Math.sin(i) * 14) * k, 6 * k, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
  const r = Math.min(w / (people * 2.1), h * 0.16);
  for (let p = 0; p < people; p++) {
    const cx = (w / (people + 1)) * (p + 1) + (rnd() - 0.5) * 20;
    const cy = h * 0.55 + (rnd() - 0.5) * 60;
    // épaules
    x.fillStyle = ['#B5452F', '#4E6A48', '#FBF4EC', '#5B2C27', '#B9576C'][(seed + p) % 5];
    x.beginPath(); x.ellipse(cx, cy + r * 1.9, r * 1.1, r * 0.95, 0, Math.PI, 0); x.fill();
    x.fillRect(cx - r * 1.1, cy + r * 1.9, r * 2.2, h);
    // tête + cheveux
    x.fillStyle = HAIR[(seed + p * 2) % HAIR.length];
    x.beginPath(); x.arc(cx, cy - r * 0.1, r * 1.04, Math.PI, 0); x.fill();
    x.fillStyle = SKIN[(seed + p) % SKIN.length];
    x.beginPath(); x.arc(cx, cy, r * 0.92, 0, 7); x.fill();
    // yeux + sourire + joues
    x.fillStyle = '#2B1D19';
    const wink = rnd() > 0.7;
    x.beginPath(); x.arc(cx - r * 0.32, cy - r * 0.08, r * 0.08, 0, 7); x.fill();
    if (wink) { x.lineWidth = r * 0.06; x.strokeStyle = '#2B1D19'; x.beginPath(); x.moveTo(cx + r * 0.22, cy - r * 0.08); x.lineTo(cx + r * 0.42, cy - r * 0.08); x.stroke(); }
    else { x.beginPath(); x.arc(cx + r * 0.32, cy - r * 0.08, r * 0.08, 0, 7); x.fill(); }
    x.lineWidth = r * 0.07; x.strokeStyle = '#2B1D19'; x.lineCap = 'round';
    x.beginPath(); x.arc(cx, cy + r * 0.18, r * 0.32, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
    x.fillStyle = 'rgba(233,120,140,.35)';
    x.beginPath(); x.arc(cx - r * 0.55, cy + r * 0.2, r * 0.15, 0, 7); x.arc(cx + r * 0.55, cy + r * 0.2, r * 0.15, 0, 7); x.fill();
    // accessoire : bonnet ou nœud
    if ((seed + p) % 2) {
      x.fillStyle = '#C8102E';
      x.beginPath(); x.moveTo(cx - r * 0.95, cy - r * 0.6); x.quadraticCurveTo(cx, cy - r * 2.2, cx + r * 1.1, cy - r * 1.2); x.lineTo(cx + r * 0.95, cy - r * 0.6); x.fill();
      x.fillStyle = '#fff'; x.fillRect(cx - r, cy - r * 0.75, r * 2, r * 0.3);
      x.beginPath(); x.arc(cx + r * 1.12, cy - r * 1.2, r * 0.2, 0, 7); x.fill();
    } else {
      x.fillStyle = '#E7A6B4'; x.strokeStyle = '#B9576C'; x.lineWidth = 3;
      const bx = cx + r * 0.5, by = cy - r * 0.85;
      x.beginPath(); x.ellipse(bx - r * 0.25, by, r * 0.28, r * 0.17, -0.3, 0, 7); x.fill(); x.stroke();
      x.beginPath(); x.ellipse(bx + r * 0.25, by, r * 0.28, r * 0.17, 0.3, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#B9576C'; x.beginPath(); x.arc(bx, by, r * 0.09, 0, 7); x.fill();
    }
  }
  return c.toDataURL('image/jpeg', 0.72);
}
