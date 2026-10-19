// ─────────────────────────────────────────────────────────────
//  rappels.js — les rappels qui reviennent tout seuls
//
//  /rappel pose un rappel dans un salon : un message qui revient toutes
//  les N heures (2 h pour le /bump de Disboard, par exemple), avec un rôle
//  prévenu si le serveur en a choisi un.
//
//  Ce sont des RÉGLAGES du serveur, rangés avec les autres
//  (utils/reglages.js, liste « rappels ») : le salon, le rythme, le rôle,
//  le texte, l'heure du prochain passage et l'identifiant du dernier
//  rappel posté. Rien sur les membres.
//
//  Le bot tient une minuterie par rappel. Au démarrage, il les relit et
//  les réarme : un rappel dont l'heure est passée pendant l'arrêt part une
//  fois, puis reprend son rythme (les passages manqués ne sont pas
//  rattrapés). Si personne n'a écrit depuis le rappel précédent, celui-ci
//  est remplacé au lieu de s'empiler.
//
//  LE /bump DE DISBOARD. Quand quelqu'un fait /bump dans un salon qui a
//  son rappel, le compte à rebours repart de ce bump : le rappel arrive N
//  heures après, une seule fois, puis attend le bump suivant. Le bot ne
//  lit pas les messages : il voit qu'un message de Disboard répond à une
//  commande « bump » (son auteur et le nom de la commande, que Discord
//  donne à tous les bots). Disboard refuse un bump moins de deux heures
//  après le précédent : une réponse arrivée trop tôt est donc un refus, et
//  ne relance rien.
// ─────────────────────────────────────────────────────────────

const { PermissionFlagsBits } = require('discord.js');
const Reglages = require('./reglages');
const Habillage = require('./habillage');
const { encart } = require('./encarts');
const { E } = require('./emojis');

const HEURE = 60 * 60 * 1000;
const HEURES_MAX = 168; // une semaine
const MAX_PAR_SERVEUR = 5;
const TEXTE_MAX = 1000;
const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart
/** Une minuterie ne sait pas attendre plus longtemps (environ 24 jours) */
const ATTENTE_MAX = 2 ** 31 - 1;

/** Le texte proposé d'origine : celui du /bump quand le rythme est de deux heures, comme sur Disboard */
const TEXTE_DISBOARD = "C'est l'heure de bump !\nFais `/bump` pour faire remonter le serveur sur Disboard.";
const TEXTE = "C'est l'heure !";
const texteDOrigine = (heures) => (heures === 2 ? TEXTE_DISBOARD : TEXTE);

/** « toutes les 2 heures », « tous les jours », « toutes les semaines » */
function rythme(heures) {
  if (heures === 1) return 'toutes les heures';
  if (heures === 24) return 'tous les jours';
  if (heures === HEURES_MAX) return 'toutes les semaines';
  if (heures % 24 === 0) return `tous les ${heures / 24} jours`;
  return `toutes les ${heures} heures`;
}

/** « 2 heures », « 1 jour » : le temps entre un /bump et son rappel */
function duree(heures) {
  if (heures === HEURES_MAX) return '1 semaine';
  if (heures % 24 === 0) return `${heures / 24} jour${heures > 24 ? 's' : ''}`;
  return `${heures} heure${heures > 1 ? 's' : ''}`;
}

/** Le rappel de ce salon, parmi ceux du serveur */
const trouver = (reglages, salonId) => (reglages?.rappels || []).find((r) => r.salon === salonId) || null;

/**
 * Un rappel tel qu'il est rangé : ses champs connus, sans champ vide.
 * `prochain` vaut 0 quand le rappel attend le prochain /bump ; `bump` est l'heure du dernier bump vu.
 */
function propre(r) {
  const prochain = Math.round(Number(r.prochain));
  return {
    salon: String(r.salon),
    heures: Math.min(Math.max(Math.round(Number(r.heures)) || 1, 1), HEURES_MAX),
    texte: String(r.texte || '').slice(0, TEXTE_MAX),
    prochain: Number.isFinite(prochain) && prochain >= 0 ? prochain : Date.now(),
    ...(r.role ? { role: String(r.role) } : {}),
    ...(r.dernier ? { dernier: String(r.dernier) } : {}),
    ...(r.bump ? { bump: Math.round(Number(r.bump)) } : {}),
  };
}

/** Ce rappel suit-il le /bump de Disboard ? (il en a déjà vu un) */
const suitLeBump = (rappel) => Boolean(rappel?.bump);
/** Attend-il le prochain bump pour repartir ? */
const attendUnBump = (rappel) => suitLeBump(rappel) && !rappel.prochain;

/** Le message d'un rappel : son texte, et la mention du rôle s'il y en a un */
function message(reglages, rappel, guild) {
  const role = rappel.role ? guild?.roles.cache.get(rappel.role) : null;
  const lignes = String(rappel.texte || TEXTE).split('\n').map((ligne) => (ligne.trim() ? `> ${ligne}` : VIDE));
  const embed = encart(reglages).setDescription([`## ${E('cloche')} Rappel`, ...lignes].join('\n').slice(0, 4096));
  // Seul le rôle choisi est prévenu : une mention écrite dans le texte ne notifie personne
  return { ...(role ? { content: `<@&${role.id}>` } : {}), embeds: [embed], allowedMentions: { parse: [], roles: role ? [role.id] : [] } };
}

/** Ce qui empêche de poster un rappel dans ce salon ('' si tout va bien) */
function empechement(salon) {
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
  return salon.permissionsFor(salon.guild.members.me)?.has(besoin) ? '' : 'Je ne peux pas écrire ici. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».';
}

/** Ce rôle sera-t-il vraiment prévenu ? Il faut qu'il soit mentionnable, ou que le bot puisse mentionner tous les rôles */
const previent = (salon, role) => Boolean(role?.mentionable || salon.permissionsFor(salon.guild.members.me)?.has(PermissionFlagsBits.MentionEveryone));

/**
 * Poste un rappel dans son salon.
 * @returns {Promise<{ parti: boolean, id?: string, salonDisparu?: boolean }>}
 */
async function poster(guild, reglages, rappel) {
  const salon = guild.channels.cache.get(rappel.salon);
  if (!salon?.isTextBased?.()) return { parti: false, salonDisparu: true };
  if (empechement(salon)) return { parti: false };
  // Personne n'a écrit depuis le rappel précédent : il est remplacé, pour ne pas les empiler
  if (rappel.dernier && salon.lastMessageId === rappel.dernier) {
    await salon.messages.delete(rappel.dernier).catch(() => {});
  }
  const phrase = rythme(rappel.heures);
  const envoye = await Habillage.envoyer(salon, message(reglages, rappel, guild), {
    reglages,
    motif: 'notifications',
    titre: 'Rappel',
    phrase: phrase.charAt(0).toUpperCase() + phrase.slice(1),
  });
  return { parti: true, id: envoye?.id };
}

/* ─────────── Ranger ───────────
   Les rappels d'un serveur tiennent dans une seule liste : chaque changement la relit puis la
   réécrit. Deux changements du même serveur passent l'un après l'autre, jamais en même temps. */

const files = new Map(); // serveur ➜ le dernier changement en cours
function chacunSonTour(guildId, travail) {
  const suite = (files.get(guildId) || Promise.resolve()).then(travail, travail);
  files.set(guildId, suite.catch(() => {}));
  return suite;
}

/** Pose ou remplace le rappel d'un salon (un seul par salon). @returns {Promise<object>} les réglages à jour */
function ranger(guildId, rappel) {
  return chacunSonTour(guildId, async () => {
    const reglages = await Reglages.lire(guildId);
    return Reglages.modifier(guildId, { rappels: [...(reglages.rappels || []).filter((r) => r.salon !== rappel.salon).map(propre), propre(rappel)] });
  });
}

/* ─────────── Les minuteries ─────────── */

const minuteries = new Map(); // « serveur:salon » ➜ minuterie
const cle = (guildId, salonId) => `${guildId}:${salonId}`;

function desarmer(guildId, salonId) {
  clearTimeout(minuteries.get(cle(guildId, salonId)));
  minuteries.delete(cle(guildId, salonId));
}

/** Arme la minuterie d'un rappel. `auPlusTot` : pas avant ce délai (pour étaler les rappels en retard au démarrage). */
function armer(client, guildId, rappel, auPlusTot = 2000) {
  desarmer(guildId, rappel.salon);
  // Un rappel qui attend le prochain /bump n'a pas d'heure : c'est le bump qui l'armera
  if (!rappel.prochain) return;
  const attente = Math.min(Math.max(rappel.prochain - Date.now(), auPlusTot), ATTENTE_MAX);
  minuteries.set(cle(guildId, rappel.salon), setTimeout(() => {
    minuteries.delete(cle(guildId, rappel.salon));
    sonner(client, guildId, rappel.salon).catch((e) => console.error('[rappel] passage manqué :', e.message));
  }, attente));
}

/**
 * L'heure d'un rappel est venue : il est posté, puis réarmé pour son prochain passage.
 * @returns {Promise<boolean>} vrai si le rappel est parti
 */
async function sonner(client, guildId, salonId) {
  const guild = client.guilds.cache.get(guildId);
  // Un serveur que le bot ne voit pas à cet instant : son rappel attendra le prochain démarrage
  if (!guild) return false;
  const reglages = await Reglages.lire(guildId);
  const rappel = trouver(reglages, salonId);
  // Arrêté entre-temps (/rappel, /poulpi (« Tout remettre par défaut »)), ou en attente du prochain /bump : plus rien à faire
  if (!rappel || !rappel.prochain) return false;
  // Une minuterie plus vieille que le réglage : on attend la bonne heure
  if (rappel.prochain - Date.now() > 60000) {
    armer(client, guildId, rappel);
    return false;
  }
  let resultat = { parti: false };
  try {
    resultat = await poster(guild, reglages, rappel);
  } catch (e) {
    console.error('[rappel] non posté :', e.message);
  }
  if (resultat.salonDisparu) {
    await retirer(guildId, salonId).catch((e) => console.error('[rappel] rappel orphelin non retiré :', e.message));
    return false;
  }
  // Le prochain passage. Un rappel qui suit le /bump de Disboard attend le bump suivant (un bump,
  // un rappel). Les autres reviennent à leur rythme, sans rattraper ce qui a été manqué pendant un arrêt.
  const pas = rappel.heures * HEURE;
  let prochain = rappel.prochain + pas;
  if (prochain <= Date.now() + 60000) prochain = Date.now() + pas;
  if (suitLeBump(rappel)) prochain = 0;
  const suivant = { ...rappel, prochain, ...(resultat.id ? { dernier: resultat.id } : {}) };
  try {
    await ranger(guildId, suivant);
  } catch (e) {
    // La base ne répond pas : le rappel continue en mémoire, et reprendra au prochain démarrage
    console.error('[rappel] prochain passage non noté :', e.message);
  }
  armer(client, guildId, suivant);
  return resultat.parti;
}

/**
 * Pose le rappel d'un salon et arme sa minuterie.
 * @throws une erreur de code BASE_ABSENTE ou BASE_EN_PANNE si rien ne peut être retenu
 */
async function poser(client, guildId, rappel) {
  const net = propre(rappel);
  await ranger(guildId, net);
  armer(client, guildId, net);
  return net;
}

/** Arrête le rappel d'un salon. @returns {Promise<boolean>} faux s'il n'y en avait pas */
function retirer(guildId, salonId) {
  desarmer(guildId, salonId);
  return chacunSonTour(guildId, async () => {
    const reglages = await Reglages.lire(guildId);
    if (!trouver(reglages, salonId)) return false;
    await Reglages.modifier(guildId, { rappels: reglages.rappels.filter((r) => r.salon !== salonId).map(propre) });
    return true;
  });
}

/* ─────────── Le /bump de Disboard ─────────── */

const DISBOARD = '302050872383242240'; // l'identifiant du bot DISBOARD
/** Disboard n'accepte qu'un bump toutes les deux heures par serveur */
const ATTENTE_DISBOARD = 2 * HEURE;
const MARGE = 60 * 1000;
const EN_COURS = 128; // le drapeau d'un message dont la réponse n'est pas encore écrite (« réfléchit… »)

/** Ce message est-il la réponse de Disboard à une commande /bump ? Ni son texte ni ses encarts ne sont lus ici. */
function estUnBump(message) {
  if (message?.author?.id !== DISBOARD) return false;
  const commande = message.interaction?.commandName;
  if (commande) return commande === 'bump';
  // Discord ne donne plus le nom de la commande : toute réponse de Disboard à une commande compte
  return Boolean(message.interactionMetadata);
}

/**
 * Ce que Disboard a répondu : « oui » (bump fait), « non » (il faut attendre), ou '' quand le bot
 * ne peut pas le lire. Discord ne donne le texte de cette réponse qu'aux bots qui ont l'accès
 * « Message Content Intent » : sans lui, c'est l'heure du dernier bump qui tranche.
 */
async function reponseDeDisboard(message) {
  try {
    if ((Number(message.flags?.bitfield) & EN_COURS) !== 0) await new Promise((fait) => setTimeout(fait, 2500));
    const relu = await message.channel.messages.fetch(message.id);
    const encart = (relu?.embeds || [])[0];
    if (!encart) return '';
    const texte = [encart.title, encart.description, ...(encart.fields || []).flatMap((c) => [c.name, c.value])].filter(Boolean).join(' ').toLowerCase();
    // Le refus d'abord : « attends encore 110 minutes avant que le serveur puisse être bumpé »
    // porte aussi le mot « bumpé »
    if (/wait|attend|patiente|minute/.test(texte)) return 'non';
    if (/done|effectué|réussi|bumpé/.test(texte)) return 'oui';
    return '';
  } catch {
    return '';
  }
}

/**
 * Un message vient d'être posté (index.js). Si c'est la réponse de Disboard à un /bump, dans un salon
 * qui a son rappel, le compte à rebours repart de ce bump.
 * @returns {Promise<boolean>} vrai si un rappel a été relancé
 */
async function surMessage(message) {
  if (!message?.guildId || !estUnBump(message)) return false;
  const reglages = await Reglages.lire(message.guildId);
  const suiveurs = (reglages.rappels || []).filter(suitLeBump);
  // Le rappel de ce salon ; à défaut, le seul du serveur qui suit déjà les bumps (un /bump fait ailleurs)
  const rappel = trouver(reglages, message.channelId) || (suiveurs.length === 1 ? suiveurs[0] : null);
  if (!rappel) return false;
  const reponse = await reponseDeDisboard(message);
  if (reponse === 'non') return false;
  // Sans pouvoir lire la réponse : moins de deux heures après le dernier bump, Disboard a forcément refusé
  if (!reponse && rappel.bump && Date.now() - rappel.bump < ATTENTE_DISBOARD - MARGE) return false;
  const maintenant = Date.now();
  const suivant = propre({ ...rappel, bump: maintenant, prochain: maintenant + rappel.heures * HEURE });
  try {
    await ranger(message.guildId, suivant);
  } catch (e) {
    console.error('[rappel] bump non noté :', e.message);
  }
  armer(message.client, message.guildId, suivant);
  return true;
}

/** Enlève tous les rappels d'un serveur. @returns {Promise<number>} combien il y en avait */
function retirerTout(guildId) {
  return chacunSonTour(guildId, async () => {
    const reglages = await Reglages.lire(guildId);
    const rappels = reglages.rappels || [];
    for (const r of rappels) desarmer(guildId, r.salon);
    if (rappels.length) await Reglages.modifier(guildId, { rappels: [] });
    return rappels.length;
  });
}

/**
 * Poste tout de suite le rappel d'un salon, sans toucher à son rythme (le bouton « Envoyer maintenant »).
 * @returns {Promise<boolean>} vrai s'il est parti
 */
async function envoyerMaintenant(guild, salonId) {
  const reglages = await Reglages.lire(guild.id);
  const rappel = trouver(reglages, salonId);
  if (!rappel) return false;
  const resultat = await poster(guild, reglages, rappel);
  if (resultat.id) await ranger(guild.id, { ...rappel, dernier: resultat.id }).catch((e) => console.error('[rappel] dernier rappel non noté :', e.message));
  return resultat.parti;
}

/**
 * Au démarrage : réarme les rappels de tous les serveurs. Ceux dont l'heure est passée
 * pendant l'arrêt partent l'un après l'autre.
 * @returns {Promise<number>} combien ont été repris
 */
async function demarrer(client) {
  let repris = 0;
  for (const r of await Reglages.rappelsEnCours()) {
    // Un serveur que le bot ne voit plus, ou un rappel qui attend son prochain /bump : rien à armer
    if (!client.guilds.cache.has(r.guildId) || !r.prochain) continue;
    armer(client, r.guildId, propre(r), 5000 + repris * 1500);
    repris++;
  }
  return repris;
}

module.exports = {
  HEURE,
  HEURES_MAX,
  MAX_PAR_SERVEUR,
  TEXTE_MAX,
  texteDOrigine,
  rythme,
  duree,
  trouver,
  message,
  empechement,
  previent,
  poser,
  retirer,
  retirerTout,
  sonner,
  envoyerMaintenant,
  demarrer,
  DISBOARD,
  suitLeBump,
  attendUnBump,
  estUnBump,
  surMessage,
};
