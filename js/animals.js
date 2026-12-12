// Les clés doivent correspondre à la liste dans supabase/schema.sql (admin_start).
// Pour remplacer un son provisoire : dépose sounds/<clé>.mp3 (ex. sounds/vache.mp3).
export const ANIMALS = {
  chien:      { name: 'le Chien',      emoji: '🐶', cry: 'Ouaf ! Ouaf ouaf !',      pitch: 1.0 },
  chat:       { name: 'le Chat',       emoji: '🐱', cry: 'Miaaaou… miaou !',        pitch: 1.6 },
  vache:      { name: 'la Vache',      emoji: '🐮', cry: 'Meuuuuuh !',              pitch: 0.6 },
  cochon:     { name: 'le Cochon',     emoji: '🐷', cry: 'Groin groin groin !',     pitch: 0.9 },
  poule:      { name: 'la Poule',      emoji: '🐔', cry: 'Cot cot cot codec !',     pitch: 1.5 },
  canard:     { name: 'le Canard',     emoji: '🦆', cry: 'Coin ! Coin coin !',      pitch: 1.3 },
  ane:        { name: "l'Âne",         emoji: '🐴', cry: 'Hi-han ! Hi-haaan !',     pitch: 0.8 },
  loup:       { name: 'le Loup',       emoji: '🐺', cry: 'Aouuuuuuuh !',            pitch: 0.7 },
  chouette:   { name: 'la Chouette',   emoji: '🦉', cry: 'Hou… hou hou !',          pitch: 1.1 },
  mouton:     { name: 'le Mouton',     emoji: '🐑', cry: 'Bêêêêêê !',               pitch: 1.2 },
  dindon:     { name: 'le Dindon',     emoji: '🦃', cry: 'Glou glou glou !',        pitch: 1.4 },
  grenouille: { name: 'la Grenouille', emoji: '🐸', cry: 'Croa ! Croa croa !',      pitch: 0.9 },
  coq:        { name: 'le Coq',        emoji: '🐓', cry: 'Cocoricoooo !',           pitch: 1.3 },
  lion:       { name: 'le Lion',       emoji: '🦁', cry: 'Grrraaaouh !',            pitch: 0.5 },
};

export function animal(key) {
  return ANIMALS[key] || { name: key, emoji: '🐾', cry: key, pitch: 1 };
}
