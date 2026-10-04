// ─────────────────────────────────────────────────────────────
//  emojis.js — les émojis du bot, prêts à écrire dans un message
//
//  E('ok') rend l'émoji dessiné par le bot une fois qu'il est en ligne
//  (« <:ico_ok_p1:123…> »), et d'ici là l'émoji standard qui le remplace
//  (✅) : un message part toujours avec un émoji, même au tout premier
//  démarrage ou si l'envoi des dessins a échoué.
//
//  Le même texte sert partout : dans un message, comme émoji d'un bouton,
//  et comme réaction.
//
//  Redessiner un émoji : changer son dessin (utils/emojis-dessins.js) et
//  lui donner une version à lui dans VERSIONS. Au démarrage suivant, le bot
//  envoie le nouveau et retire l'ancien.
// ─────────────────────────────────────────────────────────────

const PREFIXE = 'ico';
const VERSION = 'p1';
/** Les émojis refaits seuls : clé ➜ version (« p2 ») */
const VERSIONS = {
  partenaire: 'p2', // la poignée de main, redessinée : deux bras qui se rejoignent
};

/** Chaque émoji du bot, et l'émoji standard qui le remplace tant qu'il n'est pas en ligne */
const SECOURS = {
  poulpi: '🐙',
  ok: '✅',
  non: '❌',
  fete: '🎉',
  de: '🎲',
  cadeau: '🎁',
  roles: '🏷️',
  encart: '📣',
  sondage: '📊',
  image: '🖼️',
  cadenas: '🔒',
  palette: '🎨',
  qr: '🔳',
  citation: '💬',
  sablier: '⏳',
  lien: '🔗',
  vocal: '🎙️',
  interdit: '⛔',
  miel: '🍯',
  partenaire: '🤝',
};

/** clé ➜ « <:nom:id> », rempli au fil de la mise en ligne */
const enLigne = new Map();

/** L'émoji à écrire : celui du bot s'il est en ligne, sinon l'émoji standard */
function E(cle) {
  return enLigne.get(cle) || SECOURS[cle] || '';
}

/**
 * Dessine les émojis et les met en ligne (émojis de l'application).
 * Le moteur de dessin n'est chargé qu'ici : s'il manque sur l'hébergeur,
 * le bot marche quand même, avec les émojis standards.
 * @returns {Promise<{ total: number, prevus: number, crees: number }>}
 */
async function mettreEnLigne(client) {
  const { dessinerIcone } = require('./emojis-atelier');
  const { DESSINS } = require('./emojis-dessins');
  const { synchroniser } = require('./emojis-application');
  const elements = Object.keys(SECOURS)
    .filter((cle) => typeof DESSINS[cle] === 'function')
    .map((cle) => ({
      cle,
      version: VERSIONS[cle],
      dessiner: () => dessinerIcone(DESSINS[cle], 128).toBuffer('image/png'),
    }));
  const { crees } = await synchroniser(client, {
    prefixe: PREFIXE,
    version: VERSION,
    elements,
    auFil: (cle, code) => enLigne.set(cle, code),
  });
  return { total: enLigne.size, prevus: elements.length, crees };
}

module.exports = { E, mettreEnLigne, SECOURS, CLES: Object.keys(SECOURS), PREFIXE, VERSION };
