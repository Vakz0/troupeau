import { animal } from './animals.js';

// Joue le cri en boucle. Ordre de préférence :
//  1. sounds/<clé>.mp3 (vos imitations)
//  2. voix de synthèse du téléphone qui lit l'onomatopée (son provisoire)
//  3. petite mélodie synthétique propre à chaque animal
//
// Sur téléphone (iOS surtout), le son ne peut démarrer que PENDANT le tap.
// On vérifie donc à l'avance si le mp3 existe, et au tap on « déverrouille »
// tout de suite la voix et le Web Audio pour que les cris suivants passent.
// Blanc au début de certains enregistrements : on démarre la lecture à cet instant (secondes).
const DEBUT = { chien: 0.75, ane: 0.75, lion: 0.35 };

export class Cry {
  constructor() { this.key = null; this.audio = null; this.hasFile = null; this.playing = false; this.timer = null; this.waiting = false; this.blocked = false; this.unlocked = false; this.onchange = () => {}; }

  load(key) {
    if (this.key === key) return;
    this.stop();
    this.key = key;
    this.hasFile = null;
    this.offset = DEBUT[key] || 0;
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.addEventListener('ended', () => this.#next(250));
    // On cherche le fichier (mp3, wav = cris boostés, ou m4a = mémos vocaux) avant le tap,
    // car les téléphones ne préchargent pas toujours.
    const exists = (url) => fetch(url, { method: 'HEAD', cache: 'no-store' })
      .then((r) => r.ok && !(r.headers.get('content-type') || '').includes('html'))
      .catch(() => false);
    (async () => {
      for (const ext of ['mp3', 'wav', 'm4a']) {
        const url = `sounds/${key}.${ext}`;
        if (await exists(url)) {
          if (this.key !== key) return;
          this.audio.src = this.offset ? `${url}#t=${this.offset}` : url;
          this.audio.load();
          this.hasFile = true;
          return;
        }
      }
      if (this.key === key) this.hasFile = false;
    })();
  }

  toggle() { this.playing ? this.stop() : this.start(); }

  start() {
    if (!this.key) return;
    this.#unlock();
    this.playing = true;
    this.onchange(true);
    this.#once();
  }

  stop() {
    this.playing = false;
    this.waiting = false; this.blocked = false;
    clearTimeout(this.timer);
    if (this.audio) { this.audio.pause(); try { this.audio.currentTime = 0; } catch { /* pas encore chargé */ } }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    this.onchange(false);
  }

  // Appelé dans le tap : autorise la lecture différée (boucle, repli après échec du mp3).
  #unlock() {
    // iPhone : jouer même si le bouton silencieux est activé (iOS 17+).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* non supporté */ }
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state !== 'running') this.ctx.resume();
      const b = this.ctx.createBuffer(1, 1, 22050);
      const s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    } catch { /* pas de Web Audio */ }
    if (!this.unlocked && 'speechSynthesis' in window && this.hasFile !== false) {
      // La voix ne sera pas lancée directement dans ce tap : on la réveille avec un énoncé muet.
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speechSynthesis.speak(u);
    }
    this.unlocked = true;
  }

  #next(delay) {
    if (!this.playing) return;
    this.waiting = true;
    this.timer = setTimeout(() => { this.waiting = false; this.#once(); }, delay);
  }

  // À appeler pendant un toucher (ex. « Vérifier ») : le téléphone autorisera ensuite ce son
  // à démarrer tout seul, même sans nouveau toucher (fin de partie du troupeau trouvée par un autre).
  prime() {
    this.#unlock();
    const a = this.audio;
    if (this.playing || !this.hasFile || !a || !a.paused) return;
    a.muted = true;
    a.play().then(() => { if (!this.playing) { a.pause(); try { a.currentTime = this.offset; } catch { /* */ } } })
      .catch(() => {}).finally(() => { a.muted = false; });
  }

  // Relance la boucle si elle s'est arrêtée toute seule (son bloqué faute de toucher,
  // appel, appareil photo, verrouillage…). Appelé régulièrement et à chaque toucher.
  kick() {
    if (!this.playing) return;
    if (this.blocked) { this.blocked = false; this.#unlock(); this.#once(); return; }
    if (this.hasFile && this.audio?.paused && !this.waiting) this.#once();
  }

  #once() {
    if (!this.playing) return;
    // Fichier pas encore trouvé (page tout juste ouverte) : on patiente un peu
    if (this.hasFile === null) { this.#next(200); return; }
    if (this.hasFile !== false && this.audio) {
      try { this.audio.currentTime = this.offset; } catch { /* pas encore chargé */ }
      this.audio.play()
        .then(() => { if (this.audio.currentTime < this.offset - 0.05) this.audio.currentTime = this.offset; })
        .catch((e) => {
          // Bloqué faute de toucher : kick() réessaie (à chaque rafraîchissement et au prochain toucher), sans passer à la voix
          if (e?.name === 'NotAllowedError') { this.blocked = true; return; }
          this.hasFile = false; this.#fallback();
        });
      return;
    }
    this.#fallback();
  }

  #fallback() {
    if (!this.playing) return;
    const a = animal(this.key);
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(a.cry);
      u.lang = 'fr-FR';
      u.pitch = Math.min(2, Math.max(0, a.pitch));
      u.rate = 0.95;
      u.volume = 1;
      const fr = speechSynthesis.getVoices().find((v) => v.lang?.startsWith('fr'));
      if (fr) u.voice = fr;
      let done = false;
      u.onend = () => { if (!done) { done = true; this.#next(300); } };
      u.onerror = () => { if (!done) { done = true; this.#beeps(); } };
      // Annuler juste avant de parler fait parfois sauter la phrase (Chrome Android) : seulement si besoin.
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
      speechSynthesis.speak(u);
      // Certains téléphones n'ont aucune voix et ne déclenchent ni onend ni onerror.
      setTimeout(() => { if (!done && !speechSynthesis.speaking && !speechSynthesis.pending) { done = true; this.#beeps(); } }, 1500);
      return;
    }
    this.#beeps();
  }

  #beeps() {
    if (!this.playing) return;
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state !== 'running') this.ctx.resume();
      const seed = [...this.key].reduce((s, c) => s + c.charCodeAt(0), 0);
      const base = 220 + (seed % 12) * 40;
      const notes = [0, 1, 2, 3].map((i) => base * (1 + ((seed >> i) % 4) * 0.25));
      notes.forEach((f, i) => {
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = ['sine', 'triangle', 'square', 'sawtooth'][seed % 4];
        o.frequency.value = f;
        const t = this.ctx.currentTime + i * 0.22;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.21);
      });
    } catch { /* pas de son possible */ }
    this.#next(1100);
  }
}
