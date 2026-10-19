// ─────────────────────────────────────────────────────────────
//  config.js — l'identité du bot, à un seul endroit
//
//  Changer le nom du bot, ses couleurs ou ses liens se fait ICI : tout
//  le reste du code vient lire ce fichier. Aucun secret ici : le jeton du
//  bot et l'adresse de la base de données vivent dans le fichier .env.
//
//  Ce fichier donne les valeurs PAR DÉFAUT. Chaque serveur change ensuite
//  sa couleur, son pied d'encart et ses systèmes avec /poulpi : ces
//  réglages-là sont rangés par serveur (utils/reglages.js).
// ─────────────────────────────────────────────────────────────

module.exports = {
  // Le nom affiché dans /poulpi et sur les images
  nom: 'Poulpi',

  // Une phrase pour dire ce qu'il fait
  devise: 'La boîte à outils de ton serveur : tes panneaux et tes encarts, tout réglé avec /poulpi. Gratuit.',

  // Sa version : la même que dans package.json
  version: '5.0',

  // Le serveur de support de Poulpi. La commande /installer-support n'est déclarée que
  // là-bas (commands/support.js), et le compteur de serveurs y vit (utils/support.js).
  support: {
    serveur: '1473101090848243827',
    // Le bot (son identifiant d'application) et l'invitation permanente du serveur : pour la pub du serveur
    bot: '1556045348403806299',
    invitation: 'https://discord.gg/4eus6KvkdN',
    // La bannière en bas de la pub : une image en ligne (un fichier du site de Nélio). Vide : pas de bannière.
    banniere: 'https://gifnelio.netlify.app/poulpi-banniere.png',
  },

  // La fiche publique du bot (son profil sur Discord). Le bot la remplit lui-même au
  // démarrage si elle est vide ; ce qui est déjà écrit sur le portail n'est pas remplacé.
  profil: {
    // Ce à quoi sert le bot, sans la liste de ses commandes, et le serveur où demander de l'aide
    description:
      'Poulpi pose les panneaux de ton serveur Discord : tickets, règlement, boîte à idées, rôles, signalement, partenariats, ' +
      'annonces, giveaways, salon piège anti-raid. Chacun avec sa bannière, à ta couleur.\n' +
      'Gratuit. Il ne garde aucune donnée sur les membres : seulement les réglages de ton serveur.\n' +
      'Tape /poulpi : tout est là.\n' +
      'Support : https://discord.gg/4eus6KvkdN',
    tags: ['tickets', 'règlement', 'suggestions', 'annonces', 'giveaways'], // cinq au plus
  },

  // Les couleurs des embeds (nombres) et des images (texte)
  couleur: 0x5c1a26, // bordeaux : la couleur du logo de Poulpi, tant qu'un serveur n'a pas choisi la sienne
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

  // Les liens montrés dans /poulpi
  liens: {
    aide: 'https://discord.gg/4eus6KvkdN', // le serveur de Poulpi, où demander de l'aide (invitation permanente)
    site: 'https://gifnelio.netlify.app/', // le site de Nélio : les outils gratuits pour monter son serveur
    studio: 'https://gifnelio.netlify.app/studio', // son studio GIF
  },

  // Entre deux images demandées par la même personne (en millisecondes)
  pauseImages: 4000,
};
