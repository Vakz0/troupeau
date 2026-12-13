// Les clés doivent correspondre à la liste dans supabase/schema.sql (admin_start).
// Pour remplacer un son provisoire : dépose sounds/<clé>.mp3 (ex. sounds/vache.mp3).
export const ANIMALS = {
  chien:      { name: 'le Chien',      slogan: "Les chiens les plus fidèles du 7ème", cry: 'Ouaf ! Ouaf ouaf !',      pitch: 1.0 },
  chat:       { name: 'le Chat',       slogan: "Les chats les plus mignons du 7ème", cry: 'Miaaaou… miaou !',        pitch: 1.6 },
  vache:      { name: 'la Vache',      slogan: "Les vaches les plus élégantes du 7ème", cry: 'Meuuuuuh !',              pitch: 0.6 },
  cochon:     { name: 'le Cochon',     slogan: "Les cochons les plus craquants du 7ème", cry: 'Groin groin groin !',     pitch: 0.9 },
  poule:      { name: 'la Poule',      slogan: "Les poules les plus coquettes du 7ème", cry: 'Cot cot cot codec !',     pitch: 1.5 },
  canard:     { name: 'le Canard',     slogan: "Les canards les plus stylés du 7ème", cry: 'Coin ! Coin coin !',      pitch: 1.3 },
  ane:        { name: "l'Âne",         slogan: "Les ânes les plus têtus du 7ème", cry: 'Hi-han ! Hi-haaan !',     pitch: 0.8 },
  loup:       { name: 'le Loup',       slogan: "La meute la plus redoutable du 7ème", cry: 'Aouuuuuuuh !',            pitch: 0.7 },
  corbeau:    { name: 'le Corbeau',    slogan: "Les corbeaux les plus mystérieux du 7ème", cry: 'Croa ! Croa croa !',      pitch: 0.8 },
  mouton:     { name: 'le Mouton',     slogan: "Les moutons les plus doux du 7ème", cry: 'Bêêêêêê !',               pitch: 1.2 },
  singe:      { name: 'le Singe',      slogan: "Les singes les plus farceurs du 7ème", cry: 'Hou hou ! Ha ha ha !',    pitch: 1.5 },
  cheval:     { name: 'le Cheval',     slogan: "Les chevaux les plus fougueux du 7ème", cry: 'Hiiiiii hi hi hi !',      pitch: 1.2 },
  lion:       { name: 'le Lion',       slogan: "Les lions les plus royaux du 7ème", cry: 'Grrraaaouh !',            pitch: 0.5 },
  zgeg:       { name: 'le Zgeg',       slogan: "Les gros zgeg du 7ème", cry: 'Zgeg ! Zgeg zgeg !',      pitch: 1.0 },
};

export function animal(key) {
  return ANIMALS[key] || { name: key, slogan: '', cry: key, pitch: 1 };
}
