import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { ANIMALS } from './animals.js';

// Ajoute ?demo à l'URL pour tester sans toucher à la vraie partie.
export const DEMO = !SUPABASE_URL || !SUPABASE_KEY || new URLSearchParams(location.search).has('demo');

// Identité du joueur : localStorage en vrai (survit à un rechargement),
// sessionStorage en démo (un onglet = un joueur, pour tester à plusieurs).
const idStore = DEMO ? sessionStorage : localStorage;
export const identity = {
  get() { try { return JSON.parse(idStore.getItem('troupeau-id')); } catch { return null; } },
  set(v) { idStore.setItem('troupeau-id', JSON.stringify(v)); },
  clear() { idStore.removeItem('troupeau-id'); },
};

class ApiError extends Error {
  constructor(code, network = false) { super(code); this.code = code; this.network = network; }
}

/* ------------------------------------------------------------------ */
/*  Supabase (PostgREST + Storage en fetch direct : pas de dépendance) */
/* ------------------------------------------------------------------ */
function headers(extra = {}) {
  const h = { apikey: SUPABASE_KEY, ...extra };
  if (SUPABASE_KEY.startsWith('eyJ')) h.Authorization = 'Bearer ' + SUPABASE_KEY;
  return h;
}

async function call(url, opts, timeout = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal });
    const data = await r.json().catch(() => null);
    if (!r.ok) throw new ApiError(data?.message || 'http_' + r.status, r.status >= 500);
    return data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('network', true);
  } finally {
    clearTimeout(timer);
  }
}

const rpc = (fn, args) => call(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
  method: 'POST',
  headers: headers({ 'Content-Type': 'application/json' }),
  body: JSON.stringify(args),
});

const remote = {
  join: (name) => rpc('join_game', { p_name: name }),
  state: (id, secret) => rpc('get_state', { p_id: id, p_secret: secret }),
  check: (id, secret, code) => rpc('check_code', { p_id: id, p_secret: secret, p_code: code }),
  gallery: () => rpc('get_gallery', {}),
  async selfie(id, secret, groupId, blob) {
    const path = `${groupId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    await call(`${SUPABASE_URL}/storage/v1/object/selfies/${path}`, {
      method: 'POST', headers: headers({ 'Content-Type': 'image/jpeg' }), body: blob,
    }, 45000);
    return rpc('submit_selfie', { p_id: id, p_secret: secret, p_path: path });
  },
  admin: {
    state: (pin) => rpc('admin_state', { p_pin: pin }),
    start: (pin) => rpc('admin_start', { p_pin: pin }),
    finish: (pin) => rpc('admin_finish', { p_pin: pin }),
    reset: (pin, keep) => rpc('admin_reset', { p_pin: pin, p_keep_players: keep }),
    kick: (pin, id) => rpc('admin_kick', { p_pin: pin, p_player: id }),
    points: (pin, gid, d) => rpc('admin_points', { p_pin: pin, p_group: gid, p_delta: d }),
  },
  selfieUrl: (path) => `${SUPABASE_URL}/storage/v1/object/public/selfies/${path}`,
  // ?download force le téléchargement (le fichier est sur un autre domaine)
  downloadUrl: (path) => `${SUPABASE_URL}/storage/v1/object/public/selfies/${path}?download=selfie-troupeau.jpg`,
};

/* ------------------------------------------------------------------ */
/*  Mode démo : même logique que le SQL, stockée dans localStorage     */
/* ------------------------------------------------------------------ */
const DEMO_PIN = '1234';
const KEY = 'troupeau-demo-db';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
const load = () => JSON.parse(localStorage.getItem(KEY) || 'null') || { phase: 'lobby', round: 0, players: [], groups: [], finds: [], images: {} };
const save = (db) => localStorage.setItem(KEY, JSON.stringify(db));
const wait = () => new Promise((r) => setTimeout(r, 120 + Math.random() * 200));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function groupSizes(n) {
  if (n <= 0) return [];
  if (n < 3) return [n];
  let fours = 0;
  if (n % 3 === 1) fours = 1;
  else if (n % 3 === 2) { if (n >= 8) fours = 2; else return [3, 2]; }
  return [...Array(fours).fill(4), ...Array((n - 4 * fours) / 3).fill(3)];
}

const isLinked = (db, pid) => db.finds.some((f) => f.finder === pid || f.target === pid);

function adminView(db) {
  return {
    phase: db.phase, round: db.round, players_count: db.players.length, plan: groupSizes(db.players.length),
    players: db.players.map((p) => ({ id: p.id, name: p.name, code: p.code, group_id: p.group_id, linked: isLinked(db, p.id) })),
    groups: [...db.groups].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || a.animal.localeCompare(b.animal)).map((g) => ({
      ...g, complete: !!g.complete_at,
      members: db.players.filter((p) => p.group_id === g.id).map((p) => p.name).sort(),
    })),
  };
}

function demoAdmin(fn) {
  return async (pin, ...args) => {
    await wait();
    if (pin !== DEMO_PIN) throw new ApiError('bad_pin');
    const db = load();
    fn(db, ...args);
    save(db);
    return adminView(db);
  };
}

const demo = {
  async join(name) {
    await wait();
    const db = load();
    if (db.phase !== 'lobby') throw new ApiError('game_started');
    name = (name || '').trim().slice(0, 24);
    if (!name) throw new ApiError('name_required');
    if (db.players.length >= 42) throw new ApiError('full');
    const p = { id: uid(), secret: uid(), name, group_id: null, code: null, joined_at: Date.now() };
    db.players.push(p); save(db);
    return { id: p.id, secret: p.secret };
  },
  async state(id, secret) {
    await wait();
    const db = load();
    const v = db.players.find((p) => p.id === id && p.secret === secret);
    if (!v) return { phase: db.phase, players: db.players.length, me: null };
    const g = db.groups.find((x) => x.id === v.group_id);
    return {
      phase: db.phase, round: db.round, players: db.players.length,
      groups_total: db.groups.length, groups_done: db.groups.filter((x) => x.complete_at).length,
      me: {
        name: v.name, code: v.code,
        group: g ? {
          id: g.id, animal: g.animal, size: g.size, complete: !!g.complete_at, rank: g.rank, points: g.points,
          selfie: !!g.selfie_path, selfie_by: g.selfie_by, selfie_path: g.selfie_path,
          linked: db.players.filter((p) => p.group_id === g.id && isLinked(db, p.id)).map((p) => p.name).sort(),
        } : null,
      },
    };
  },
  async check(id, secret, code) {
    await wait();
    const db = load();
    if (db.phase !== 'playing') return { result: 'not_playing' };
    const v = db.players.find((p) => p.id === id && p.secret === secret);
    if (!v) return { result: 'unknown_player' };
    const t = db.players.find((p) => p.code === (code || '').trim().toUpperCase());
    if (!t) return { result: 'unknown' };
    if (t.id === v.id) return { result: 'self' };
    if (t.group_id !== v.group_id) return { result: 'different', name: t.name };
    if (!db.finds.some((f) => f.finder === v.id && f.target === t.id)) db.finds.push({ finder: v.id, target: t.id });
    const g = db.groups.find((x) => x.id === v.group_id);
    if (!g.complete_at) {
      const linked = db.players.filter((p) => p.group_id === g.id && isLinked(db, p.id)).length;
      if (linked >= g.size) {
        const rank = db.groups.filter((x) => x.complete_at).length + 1;
        Object.assign(g, { complete_at: Date.now(), rank, points: g.points + Math.max(10 - 2 * (rank - 1), 3) });
        save(db);
        return { result: 'same', name: t.name, complete: true, rank };
      }
    }
    save(db);
    return { result: 'same', name: t.name, complete: !!g.complete_at };
  },
  async gallery() {
    await wait();
    const db = load();
    const items = db.phase !== 'finished' ? [] : db.groups
      .filter((g) => g.selfie_path)
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .map((g) => ({ animal: g.animal, path: g.selfie_path }));
    return { phase: db.phase, items };
  },
  async selfie(id, secret, groupId, blob) {
    await wait();
    // En démo on garde une petite version de la photo dans le navigateur.
    const small = await shrink(blob, 360);
    const db = load();
    const v = db.players.find((p) => p.id === id && p.secret === secret);
    const g = db.groups.find((x) => x.id === v?.group_id);
    if (!g || !g.complete_at) throw new ApiError('group_not_complete');
    const path = `${groupId}/${Date.now()}.jpg`;
    db.images[path] = small;
    if (!g.selfie_path) g.points += 2;
    Object.assign(g, { selfie_path: path, selfie_by: v.name, selfie_at: Date.now() });
    try { save(db); } catch { delete db.images[path]; g.selfie_path = 'demo/trop-lourd'; save(db); }
    return { ok: true };
  },
  admin: {
    state: demoAdmin(() => {}),
    start: demoAdmin((db) => {
      if (db.phase !== 'lobby') throw new ApiError('already_started');
      const n = db.players.length;
      if (n < 2) throw new ApiError('not_enough_players');
      db.finds = []; db.groups = [];
      // Le zgeg est toujours dans la partie : 1er troupeau = un groupe de 4 s'il y en a (voir groupSizes)
      const animals = ['zgeg', ...shuffle(Object.keys(ANIMALS).filter((k) => k !== 'zgeg'))];
      const slots = [];
      groupSizes(n).forEach((size, i) => {
        const g = { id: uid(), animal: animals[i % animals.length], size, complete_at: null, rank: null, points: 0, selfie_path: null, selfie_by: null };
        db.groups.push(g);
        for (let k = 0; k < size; k++) slots.push(g.id);
      });
      const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      const used = new Set();
      shuffle(db.players).forEach((p, i) => {
        p.group_id = slots[i];
        let c; do { c = Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join(''); } while (used.has(c));
        used.add(c); p.code = c;
      });
      db.phase = 'playing'; db.round += 1;
    }),
    finish: demoAdmin((db) => { db.phase = 'finished'; }),
    reset: demoAdmin((db, keep) => {
      db.finds = []; db.groups = []; db.images = {};
      if (keep) db.players.forEach((p) => { p.group_id = null; p.code = null; });
      else db.players = [];
      db.phase = 'lobby';
    }),
    kick: demoAdmin((db, pid) => {
      const p = db.players.find((x) => x.id === pid);
      const g = p && db.groups.find((x) => x.id === p.group_id);
      if (g) g.size = Math.max(g.size - 1, 1);
      db.players = db.players.filter((x) => x.id !== pid);
      db.finds = db.finds.filter((f) => f.finder !== pid && f.target !== pid);
    }),
    points: demoAdmin((db, gid, d) => { const g = db.groups.find((x) => x.id === gid); if (g) g.points += d; }),
    // Spécial démo : tous les troupeaux encore en recherche se retrouvent,
    // et la plupart envoient un selfie (un des troupeaux "oublie" exprès).
    simulate: demoAdmin((db, makeImage) => {
      if (db.phase !== 'playing') throw new ApiError('not_playing');
      const pending = db.groups.filter((g) => !g.complete_at);
      pending.forEach((g, i) => {
        const members = db.players.filter((p) => p.group_id === g.id);
        members.slice(1).forEach((m) => db.finds.push({ finder: members[0].id, target: m.id }));
        const rank = db.groups.filter((x) => x.complete_at).length + 1;
        Object.assign(g, { complete_at: Date.now() + i, rank, points: 0 });
        if (i === pending.length - 1 && pending.length > 2) return; // pas de photo pour le dernier
        const path = `${g.id}/sim.jpg`;
        db.images[path] = makeImage(rank, g.size);
        Object.assign(g, { selfie_path: path, selfie_by: members[0].name, selfie_at: Date.now() + i });
      });
    }),
    // Spécial démo : ajoute des faux joueurs pour tester.
    bots: demoAdmin((db, count) => {
      const names = ['Léa', 'Hugo', 'Inès', 'Tom', 'Jade', 'Nathan', 'Chloé', 'Lucas', 'Manon', 'Théo', 'Camille', 'Louis', 'Zoé', 'Jules', 'Emma', 'Noah', 'Lina', 'Paul', 'Rose', 'Adam', 'Alice', 'Sacha', 'Mila', 'Gabin', 'Anna', 'Malo', 'Nina', 'Éli', 'Lou', 'Yanis', 'Iris', 'Max'];
      if (db.phase !== 'lobby') throw new ApiError('game_started');
      for (let i = 0; i < count && db.players.length < 42; i++) {
        db.players.push({ id: uid(), secret: uid(), name: names[db.players.length % names.length], group_id: null, code: null, joined_at: Date.now() });
      }
    }),
  },
  selfieUrl: (path) => load().images[path] || '',
  downloadUrl: (path) => load().images[path] || '',
};

export async function shrink(blob, max = 1280, quality = 0.74) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    if (max <= 400) return c.toDataURL('image/jpeg', 0.7);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const api = DEMO ? demo : remote;

export const ERRORS = {
  game_started: 'La partie a déjà commencé. Va voir les orgas pour qu\'iels te fassent entrer à la prochaine.',
  name_required: 'Il nous faut ton prénom ♡',
  full: 'Le troupeau est complet !',
  bad_pin: 'Code admin incorrect.',
  already_started: 'La partie est déjà lancée (par l\'autre orga ?). Rien n\'a été relancé.',
  not_enough_players: 'Il faut au moins 2 joueur·ses.',
  network: 'Connexion capricieuse… on réessaie.',
};
export const errorText = (e) => ERRORS[e?.code] || 'Oups, petit souci (' + (e?.code || e?.message || '?') + ')';
