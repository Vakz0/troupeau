// Les clés doivent correspondre à la liste dans supabase/schema.sql (admin_start).
// Pour remplacer un son provisoire : dépose sounds/<clé>.mp3 (ex. sounds/vache.mp3).
export const ANIMALS = {
  chien:      { name: 'le Chien',      cry: 'Ouaf ! Ouaf ouaf !',      pitch: 1.0 },
  chat:       { name: 'le Chat',       cry: 'Miaaaou… miaou !',        pitch: 1.6 },
  vache:      { name: 'la Vache',      cry: 'Meuuuuuh !',              pitch: 0.6 },
  cochon:     { name: 'le Cochon',     cry: 'Groin groin groin !',     pitch: 0.9 },
  poule:      { name: 'la Poule',      cry: 'Cot cot cot codec !',     pitch: 1.5 },
  canard:     { name: 'le Canard',     cry: 'Coin ! Coin coin !',      pitch: 1.3 },
  ane:        { name: "l'Âne",         cry: 'Hi-han ! Hi-haaan !',     pitch: 0.8 },
  loup:       { name: 'le Loup',       cry: 'Aouuuuuuuh !',            pitch: 0.7 },
  corbeau:    { name: 'le Corbeau',    cry: 'Croa ! Croa croa !',      pitch: 0.8 },
  mouton:     { name: 'le Mouton',     cry: 'Bêêêêêê !',               pitch: 1.2 },
  singe:      { name: 'le Singe',      cry: 'Hou hou ! Ha ha ha !',    pitch: 1.5 },
  cheval:     { name: 'le Cheval',     cry: 'Hiiiiii hi hi hi !',      pitch: 1.2 },
  lion:       { name: 'le Lion',       cry: 'Grrraaaouh !',            pitch: 0.5 },
};

export function animal(key) {
  return ANIMALS[key] || { name: key, cry: key, pitch: 1 };
}
