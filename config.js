// ─────────────────────────────────────────────────────────────
//  config.js — l'identité du bot, à un seul endroit
//
//  Changer le nom du bot, ses couleurs ou ses liens se fait ICI : tout
//  le reste du code vient lire ce fichier. Aucun secret ici : le jeton du
//  bot vit dans le fichier .env, sur l'hébergeur.
// ─────────────────────────────────────────────────────────────

module.exports = {
  // Le nom affiché dans /help et sur les images
  nom: 'Poulpi',

  // Une phrase pour dire ce qu'il fait
  devise: 'La boîte à outils de ton serveur. Gratuit, et il ne garde aucune donnée.',

  // La fiche publique du bot (son profil sur Discord). Le bot la remplit lui-même au
  // démarrage si elle est vide ; ce qui est déjà écrit sur le portail n'est pas remplacé.
  profil: {
    // Ce à quoi sert le bot, sans la liste de ses commandes, et le serveur où demander de l'aide
    description:
      "Poulpi, la boîte à outils de ton serveur Discord. Il t'aide à l'animer, à l'organiser et à le protéger, en quelques commandes simples.\n" +
      'Gratuit, et il ne garde aucune donnée.\n' +
      "Tape /help pour découvrir ce qu'il sait faire.\n" +
      'Support : https://discord.gg/a47t9Cm9ze',
    tags: ['utilitaire', 'rôles', 'sondages', 'giveaways', 'anti-raid'], // cinq au plus
  },

  // Les couleurs des embeds (nombres) et des images (texte)
  couleur: 0xf0795a, // corail : la couleur du bot
  couleurOk: 0x70af5c, // vert : c'est fait
  couleurErreur: 0xe0604a, // rouge doux : ça n'a pas marché
  palette: {
    nuit: '#10201a',
    carte: '#172c21',
    ligne: '#27402f',
    creme: '#ede6d6',
    cremeDoux: '#a9ad9c',
    vert: '#70af5c',
    corail: '#f0795a',
  },

  // Les liens montrés dans /help
  liens: {
    aide: 'https://discord.gg/a47t9Cm9ze', // le serveur où demander de l'aide
    site: 'https://gifnelio.netlify.app/', // le studio GIF de Nélio
  },

  // Entre deux images demandées par la même personne (en millisecondes)
  pauseImages: 4000,
};
