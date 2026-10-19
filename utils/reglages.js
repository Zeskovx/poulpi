// ─────────────────────────────────────────────────────────────
//  reglages.js — les réglages de chaque serveur
//
//  Chaque serveur règle Poulpi à son goût avec /poulpi. C'est la SEULE
//  chose que le bot garde : un document par serveur, rangé sous
//  l'identifiant du serveur, dans MongoDB. Aucune donnée de membre : ni
//  niveaux, ni profils, ni historique de tickets ou de signalements. (La
//  transcription d'un ticket, quand un serveur la demande, n'est pas
//  gardée ici : elle est remise au serveur, dans son salon des logs.)
//
//  Tout le reste du code lit les réglages par ici :
//      const r = await Reglages.lire(guildId);
//  et reçoit toujours un objet COMPLET : ce que le serveur n'a pas réglé
//  prend sa valeur par défaut (DEFAUTS). Sans base de données, ou si elle
//  ne répond pas, le bot marche quand même, avec les valeurs par défaut.
//
//  Ajouter un système : sa section dans DEFAUTS et dans le schéma, puis
//  sa fiche dans commands/config.js. Rien d'autre à toucher ici.
// ─────────────────────────────────────────────────────────────

let mongoose = null;
try {
  mongoose = require('mongoose');
} catch {
  console.error('[réglages] la bibliothèque « mongoose » manque : vérifie que package.json est bien sur l\'hébergeur. Le bot marche avec ses réglages par défaut.');
}

/**
 * Les valeurs par défaut. « null » ou un texte vide : rien n'est réglé, le
 * système prend son comportement d'origine (son texte, la couleur du bot…).
 */
const DEFAUTS = {
  couleur: null, // la couleur des encarts (nombre) ; null : celle du bot
  footer: '', // le texte en bas des encarts
  images: '', // les images des encarts : « trait » (le trait seul), « aucune » ; vide : bannières et trait
  bienvenue: { salon: null, message: '', image: '', couleur: null },
  suggestions: { salon: null },
  tickets: { role: null, categorie: null, transcription: '' }, // transcription : « oui », ou vide (un ticket fermé ne laisse rien)
  logs: { salon: null },
  signalement: { salon: null, role: null, titre: '', texte: '', couleur: null, bouton: '' },
  partenariat: { reglement: '', pub: '', lien: '', image: '', salon: null, role: null, categorie: null, titre: '', couleur: null },
  reglement: { titre: '', texte: '', role: null },
  commandesCoupees: [], // les commandes désactivées sur ce serveur
  // Les rappels qui reviennent tout seuls (/rappel, utils/rappels.js) : un par salon
  // { salon, heures, texte, prochain, role?, dernier? }
  rappels: [],
};

/** Les réglages qu'un serveur peut remettre à zéro, un par un */
const CLES = Object.keys(DEFAUTS);

const DUREE_CACHE = 10 * 60 * 1000; // un réglage relu reste en mémoire dix minutes
const MAX_CACHE = 2000;
const DELAI_LECTURE = 1500; // une commande n'attend pas la base plus longtemps (Discord laisse 3 s)
const DELAI_ECRITURE = 2500; // un réglage, lui, est confirmé avant de répondre
const RELANCE = 30000; // entre deux essais de connexion

const cache = new Map(); // serveur ➜ { valeur, lu }
let adresse = '';
let Modele = null;

/** Le modèle : un document par serveur, son identifiant pour clé */
function modele() {
  if (Modele || !mongoose) return Modele;
  const Texte = String;
  const schema = new mongoose.Schema(
    {
      _id: Texte, // l'identifiant du serveur
      couleur: Number,
      footer: Texte,
      images: Texte,
      bienvenue: { salon: Texte, message: Texte, image: Texte, couleur: Number },
      suggestions: { salon: Texte },
      tickets: { role: Texte, categorie: Texte, transcription: Texte },
      logs: { salon: Texte },
      signalement: { salon: Texte, role: Texte, titre: Texte, texte: Texte, couleur: Number, bouton: Texte },
      partenariat: { reglement: Texte, pub: Texte, lien: Texte, image: Texte, salon: Texte, role: Texte, categorie: Texte, titre: Texte, couleur: Number },
      reglement: { titre: Texte, texte: Texte, role: Texte },
      commandesCoupees: [Texte],
      // Les rappels : le salon, le rythme en heures, le rôle prévenu, le texte, l'heure du prochain
      // passage et l'identifiant du dernier rappel posté (pour le remplacer au lieu de l'empiler)
      rappels: [{ _id: false, salon: Texte, heures: Number, role: Texte, texte: Texte, prochain: Number, dernier: Texte, bump: Number }],
      // L'adresse des giveaways en cours (salon, annonce, heure de fin), pour qu'ils se terminent
      // même si le bot a redémarré entre-temps. Effacée à la fin du giveaway. Aucun participant ici :
      // ce sont les réactions de l'annonce, gardées par Discord.
      giveaways: [{ _id: false, salon: Texte, message: Texte, fin: Number }],
    },
    { versionKey: false, minimize: true },
  );
  Modele = mongoose.models.Serveur || mongoose.model('Serveur', schema);
  return Modele;
}

/** « ok » : la base répond ; « absente » : aucune adresse donnée ; « panne » : elle ne répond pas */
function etat() {
  if (!adresse || !mongoose) return 'absente';
  return mongoose.connection.readyState === 1 ? 'ok' : 'panne';
}

/** Une erreur que /poulpi sait expliquer */
function exigerLaBase() {
  const e = etat();
  if (e === 'ok') return;
  throw Object.assign(new Error(e === 'absente' ? 'aucune base de données' : 'base de données injoignable'), { code: e === 'absente' ? 'BASE_ABSENTE' : 'BASE_EN_PANNE' });
}

/** Attend une promesse, mais pas indéfiniment */
function sansTrainer(promesse, ms) {
  let minuterie;
  const delai = new Promise((_, refuser) => {
    minuterie = setTimeout(() => refuser(Object.assign(new Error('la base de données met trop de temps à répondre'), { code: 'BASE_EN_PANNE' })), ms);
  });
  return Promise.race([promesse, delai]).finally(() => clearTimeout(minuterie));
}

/**
 * Se connecte à MongoDB. Sans adresse, ou si la connexion échoue, le bot
 * démarre quand même : il réessaie tout seul, et sert les réglages par
 * défaut en attendant.
 * @param {string} uri - MONGO_URI
 * @returns {Promise<boolean>} vrai si la base répond
 */
async function connecter(uri) {
  adresse = String(uri || '').trim();
  if (!adresse) {
    console.log('⚠️ MONGO_URI absent : pas de base de données. Poulpi marche avec ses réglages par défaut, et /poulpi ne peut rien retenir.');
    return false;
  }
  if (!mongoose) return false;
  // Une demande faite pendant une coupure échoue tout de suite, au lieu d'attendre le retour de la base
  mongoose.set('bufferCommands', false);
  mongoose.connection.on('disconnected', () => console.error('⚠️ Base de données déconnectée : réglages par défaut en attendant son retour.'));
  mongoose.connection.on('reconnected', () => console.log('✅ Base de données de retour'));
  const essayer = async () => {
    try {
      await mongoose.connect(adresse, { serverSelectionTimeoutMS: 10000 });
      console.log('✅ Connecté à MongoDB');
      return true;
    } catch (e) {
      console.error(`❌ MongoDB injoignable (${e.message}). Nouvel essai dans ${RELANCE / 1000} s.`);
      const minuterie = setTimeout(essayer, RELANCE);
      minuterie.unref?.();
      return false;
    }
  };
  return essayer();
}

/** Ne garde d'une section que les réglages connus et remplis */
function remplis(section, defaut) {
  const propre = {};
  if (!section || typeof section !== 'object') return propre;
  for (const cle of Object.keys(defaut)) {
    if (section[cle] !== undefined && section[cle] !== null && section[cle] !== '') propre[cle] = section[cle];
  }
  return propre;
}

/** Un document de la base (ou rien) ➜ des réglages complets, que personne ne peut modifier par mégarde */
function completer(doc) {
  const r = {};
  for (const [cle, defaut] of Object.entries(DEFAUTS)) {
    const valeur = doc ? doc[cle] : undefined;
    // Une liste de textes (les commandes désactivées) ou de fiches (les rappels)
    if (Array.isArray(defaut)) r[cle] = Object.freeze(Array.isArray(valeur) ? valeur.map((v) => (v && typeof v === 'object' ? Object.freeze({ ...v }) : String(v))) : []);
    else if (defaut && typeof defaut === 'object') r[cle] = Object.freeze({ ...defaut, ...remplis(valeur, defaut) });
    else r[cle] = valeur === undefined || valeur === null ? defaut : valeur;
  }
  return Object.freeze(r);
}

function retenir(guildId, valeur) {
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.delete(guildId);
  cache.set(guildId, { valeur, lu: Date.now() });
  return valeur;
}

/**
 * Les réglages d'un serveur, toujours complets.
 * @param {string|null} guildId - rien (un message privé) : les réglages par défaut
 */
async function lire(guildId) {
  if (!guildId) return completer(null);
  const connu = cache.get(guildId);
  if (connu && Date.now() - connu.lu < DUREE_CACHE) return connu.valeur;
  if (etat() !== 'ok') return connu ? connu.valeur : completer(null);
  try {
    const doc = await sansTrainer(modele().findById(guildId).lean().exec(), DELAI_LECTURE);
    return retenir(guildId, completer(doc));
  } catch (e) {
    console.error('[réglages] lecture impossible, réglages par défaut :', e.message);
    return connu ? connu.valeur : completer(null);
  }
}

/**
 * Change des réglages : { 'bienvenue.salon': '123…', couleur: 0xf0795a }.
 * Une valeur vide (null, '', liste vide) efface le réglage : il reprend sa valeur par défaut.
 * @returns {Promise<object>} les réglages à jour
 * @throws une erreur de code BASE_ABSENTE ou BASE_EN_PANNE si rien ne peut être retenu
 */
async function modifier(guildId, changements) {
  exigerLaBase();
  const poser = {};
  const retirer = {};
  for (const [chemin, valeur] of Object.entries(changements || {})) {
    const vide = valeur === null || valeur === undefined || valeur === '' || (Array.isArray(valeur) && !valeur.length);
    if (vide) retirer[chemin] = 1;
    else poser[chemin] = valeur;
  }
  const maj = {};
  if (Object.keys(poser).length) maj.$set = poser;
  if (Object.keys(retirer).length) maj.$unset = retirer;
  if (!Object.keys(maj).length) return lire(guildId);
  const doc = await sansTrainer(modele().findByIdAndUpdate(guildId, maj, { upsert: true, returnDocument: 'after' }).lean().exec(), DELAI_ECRITURE);
  return retenir(guildId, completer(doc));
}

/** Remet des réglages à leur valeur par défaut : une section (« bienvenue »), ou tout (sans rien préciser) */
function remettre(guildId, cles = CLES) {
  return modifier(guildId, Object.fromEntries(cles.filter((cle) => CLES.includes(cle)).map((cle) => [cle, null])));
}

/** Le bot quitte un serveur : ses réglages sont effacés, il n'en reste rien */
async function oublier(guildId) {
  cache.delete(guildId);
  if (etat() !== 'ok') return false;
  try {
    await sansTrainer(modele().deleteOne({ _id: guildId }).exec(), DELAI_ECRITURE);
    return true;
  } catch (e) {
    console.error('[réglages] effacement impossible :', e.message);
    return false;
  }
}

/* ─────────── Les giveaways en cours ───────────
   Seule leur adresse est notée (salon, annonce, heure de fin) : assez pour
   reprogrammer leur fin après un redémarrage. Si la base ne répond pas, le
   giveaway vit quand même, avec sa minuterie en mémoire. */

async function noterGiveaway(guildId, { salon, message, fin }) {
  if (etat() !== 'ok') return false;
  try {
    await sansTrainer(modele().updateOne({ _id: guildId }, { $push: { giveaways: { salon, message, fin } } }, { upsert: true }).exec(), DELAI_ECRITURE);
    return true;
  } catch (e) {
    console.error('[réglages] giveaway non noté :', e.message);
    return false;
  }
}

async function rayerGiveaway(guildId, messageId) {
  if (etat() !== 'ok') return false;
  try {
    await sansTrainer(modele().updateOne({ _id: guildId }, { $pull: { giveaways: { message: messageId } } }).exec(), DELAI_ECRITURE);
    return true;
  } catch (e) {
    console.error('[réglages] giveaway non rayé :', e.message);
    return false;
  }
}

/** @returns {Promise<Array<{ guildId: string, salon: string, message: string, fin: number }>>} */
async function giveawaysEnCours() {
  if (etat() !== 'ok') return [];
  try {
    const docs = await sansTrainer(modele().find({ 'giveaways.0': { $exists: true } }, { giveaways: 1 }).lean().exec(), 10000);
    return docs.flatMap((doc) => (doc.giveaways || []).map((g) => ({ guildId: String(doc._id), salon: g.salon, message: g.message, fin: g.fin })));
  } catch (e) {
    console.error('[réglages] giveaways en cours illisibles :', e.message);
    return [];
  }
}

/* ─────────── Les rappels ───────────
   Ils se lisent et se changent comme les autres réglages (la liste « rappels »). Seule la relecture
   de tous les serveurs, au démarrage, passe par ici : elle réarme leurs minuteries. */

/** @returns {Promise<Array<{ guildId: string, salon: string, heures: number, texte: string, prochain: number, role?: string, dernier?: string }>>} */
async function rappelsEnCours() {
  if (etat() !== 'ok') return [];
  try {
    const docs = await sansTrainer(modele().find({ 'rappels.0': { $exists: true } }, { rappels: 1 }).lean().exec(), 10000);
    return docs.flatMap((doc) => (doc.rappels || []).map((r) => ({ ...r, guildId: String(doc._id) })));
  } catch (e) {
    console.error('[réglages] rappels illisibles :', e.message);
    return [];
  }
}

/** Ferme la connexion (à l'arrêt du bot) */
async function fermer() {
  if (mongoose && adresse) await mongoose.disconnect().catch(() => {});
}

module.exports = {
  DEFAUTS,
  CLES,
  connecter,
  fermer,
  etat,
  lire,
  modifier,
  remettre,
  oublier,
  noterGiveaway,
  rayerGiveaway,
  giveawaysEnCours,
  rappelsEnCours,
};
