import { animal } from './animals.js';

// Joue le cri en boucle. Ordre de préférence :
//  1. sounds/<clé>.mp3 (vos imitations)
//  2. voix de synthèse du téléphone qui lit l'onomatopée (son provisoire)
//  3. petite mélodie synthétique propre à chaque animal
export class Cry {
  constructor() { this.key = null; this.audio = null; this.hasFile = null; this.playing = false; this.timer = null; this.onchange = () => {}; }

  load(key) {
    if (this.key === key) return;
    this.stop();
    this.key = key;
    this.hasFile = null;
    this.audio = new Audio(`sounds/${key}.mp3`);
    this.audio.preload = 'auto';
    this.audio.addEventListener('canplaythrough', () => { this.hasFile = true; }, { once: true });
    this.audio.addEventListener('error', () => { this.hasFile = false; }, { once: true });
    this.audio.addEventListener('ended', () => this.#next(900));
  }

  toggle() { this.playing ? this.stop() : this.start(); }

  start() {
    if (!this.key) return;
    this.playing = true;
    this.onchange(true);
    this.#once();
  }

  stop() {
    this.playing = false;
    clearTimeout(this.timer);
    if (this.audio) { this.audio.pause(); this.audio.currentTime = 0; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    this.onchange(false);
  }

  #next(delay) { if (this.playing) this.timer = setTimeout(() => this.#once(), delay); }

  #once() {
    if (!this.playing) return;
    if (this.hasFile !== false && this.audio) {
      this.audio.currentTime = 0;
      this.audio.play().catch(() => { this.hasFile = false; this.#fallback(); });
      return;
    }
    this.#fallback();
  }

  #fallback() {
    const a = animal(this.key);
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(a.cry);
      u.lang = 'fr-FR';
      u.pitch = Math.min(2, Math.max(0, a.pitch));
      u.rate = 0.95;
      const fr = speechSynthesis.getVoices().find((v) => v.lang?.startsWith('fr'));
      if (fr) u.voice = fr;
      u.onend = () => this.#next(1100);
      u.onerror = () => { this.#beeps(); };
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      return;
    }
    this.#beeps();
  }

  #beeps() {
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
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
    this.#next(1600);
  }
}
