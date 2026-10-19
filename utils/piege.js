// ─────────────────────────────────────────────────────────────
//  piege.js — le salon piège : qui y écrit est banni
//
//  Un « pot de miel » : un salon où aucun vrai membre n'a de raison
//  d'écrire. Les bots de spam et les comptes piratés, eux, écrivent
//  partout : ils s'y font prendre.
//
//  Le piège tient en deux choses que Discord garde :
//    · le SUJET du salon porte une marque : « poulpi-piege:<panneau>:<alertes> »
//    · le PANNEAU d'avertissement, posté par le bot dans ce salon.
//  La marque seule ne suffit pas : elle n'est valable que si le panneau
//  qu'elle désigne existe dans ce salon et vient bien du bot. Quelqu'un qui
//  réécrit le sujet d'un autre salon ne peut donc pas en faire un piège :
//  seul /panel-piege (réservé à qui peut bannir) pose un panneau.
//
//  Le bot ne lit pas le contenu des messages (Discord ne le lui donne pas) :
//  il voit seulement qu'un message vient d'être posté, et par qui.
//
//  L'alerte part dans le salon des logs du serveur (/poulpi (« Logs de modération »)), sinon
//  dans le piège lui-même.
// ─────────────────────────────────────────────────────────────

const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { E } = require('./emojis');
const { MARQUES, marqueDe } = require('./encarts');

const MARQUE = /poulpi-piege:(\d{17,20}):(\d{17,20}|0)/;
const PIED = MARQUES.piege;
const ROUGE = 0xe2554a;
const RAISON = 'Salon piège : a écrit dans le salon interdit';

/** Le staff n'est jamais pris : quiconque a l'un de ces pouvoirs */
const POUVOIRS = [
  'Administrator', 'ManageGuild', 'ManageChannels', 'ManageRoles', 'ManageMessages',
  'KickMembers', 'BanMembers', 'ModerateMembers',
].map((nom) => PermissionFlagsBits[nom]).filter(Boolean);

/** La marque lue dans le sujet d'un salon : { panneau, alertes } ou null */
function lireMarque(sujet) {
  const m = MARQUE.exec(String(sujet || ''));
  return m ? { panneau: m[1], alertes: m[2] === '0' ? null : m[2] } : null;
}

/** Le sujet d'un salon piège : l'avertissement, puis la marque */
const sujet = (panneauId, alertesId) => `⛔ Salon piège : n'écris rien ici, bannissement automatique. · poulpi-piege:${panneauId}:${alertesId || '0'}`;

/** Le sujet sans la marque (le salon redevient un salon normal) */
const sansMarque = (texte) => String(texte || '').replace(/\s*·?\s*poulpi-piege:\d{17,20}:(?:\d{17,20}|0)/, '').replace(/^⛔ Salon piège : n'écris rien ici, bannissement automatique\.\s*$/, '').trim();

/** Ce message est-il le panneau d'un piège ? Posté par le bot, avec le pied « Salon piège ». */
const estPanneau = (message) => Boolean(message && message.author?.id === message.client.user.id && marqueDe(message) === PIED);

/* Les marques déjà contrôlées, en mémoire : salon ➜ { cle, valide, jusqua } */
const controles = new Map();
const DUREE_CONTROLE = 10 * 60 * 1000;
const DUREE_PANNE = 30 * 1000;
/** Les refus de Discord qui ne changeront pas tout seuls : message inconnu, salon illisible, permission manquante */
const REFUS_DURABLES = [10008, 50001, 50013];

/**
 * Ce salon est-il un piège en règle ? Rend sa marque, ou null.
 * Le panneau désigné doit exister dans ce salon et venir du bot.
 */
async function piegeDe(salon) {
  const marque = lireMarque(salon?.topic);
  if (!marque) return null;
  const cle = `${marque.panneau}:${marque.alertes || 0}`;
  const connu = controles.get(salon.id);
  if (connu && connu.cle === cle && Date.now() < connu.jusqua) return connu.valide ? marque : null;
  let panneau = null;
  let duree = DUREE_CONTROLE;
  try {
    panneau = await salon.messages.fetch(marque.panneau);
  } catch (e) {
    // Une panne passagère (réseau, Discord) n'est retenue qu'un instant : le piège reprend vite
    if (!REFUS_DURABLES.includes(e?.code)) duree = DUREE_PANNE;
  }
  const valide = estPanneau(panneau);
  if (controles.size > 2000) controles.clear();
  controles.set(salon.id, { cle, valide, jusqua: Date.now() + duree });
  return valide ? marque : null;
}

/**
 * Oublie ce qu'on sait d'un salon : après la pose ou le retrait d'un piège, et dès
 * qu'un message y est supprimé (retirer le panneau désarme le piège tout de suite).
 */
const oublier = (salonId) => controles.delete(salonId);

/** Où prévenir l'équipe : le salon noté par un ancien piège, sinon les logs du serveur, sinon le piège lui-même */
async function salonDesAlertes(guild, marque, salon) {
  const ancien = marque.alertes ? guild.channels.cache.get(marque.alertes) : null;
  if (ancien) return ancien;
  try {
    const reglages = await require('./reglages').lire(guild.id);
    return require('./journal').salonDesLogs(guild, reglages) || salon;
  } catch {
    return salon;
  }
}

/**
 * Un message vient d'être posté quelque part. S'il l'est dans un salon
 * piège par quelqu'un qui n'est pas du staff : supprimé, et son auteur banni.
 */
async function surMessage(message) {
  if (!message.guild || !message.author || message.author.bot || message.webhookId || message.system) return;
  const salon = message.channel;
  if (!salon || typeof salon.topic !== 'string' || !salon.topic.includes('poulpi-piege:')) return;
  const { guild, author } = message;
  if (author.id === guild.ownerId) return;
  const marque = await piegeDe(salon);
  if (!marque) return;

  const membre = message.member || (await guild.members.fetch(author.id).catch(() => null));
  if (!membre) return;
  if (membre.permissions.any(POUVOIRS)) return;

  await message.delete().catch(() => {});
  let banni = false;
  if (membre.bannable) {
    banni = await guild.members
      .ban(author.id, { reason: RAISON, deleteMessageSeconds: 3600 })
      .then(() => true)
      .catch(() => false);
  }

  const alertes = await salonDesAlertes(guild, marque, salon);
  const embed = new EmbedBuilder()
    .setColor(ROUGE)
    .setDescription(
      `## ${E('interdit')} Salon piège déclenché\n` +
        `> <@${author.id}> · \`${author.username}\` · dans <#${salon.id}>\n` +
        '​\n' +
        (banni
          ? `${E('ok')} **Banni automatiquement**, ses messages de la dernière heure sont supprimés.`
          : `${E('non')} **Repéré, mais je n'ai pas pu le bannir.** Vérifie ma permission « Bannir des membres » et la place de mon rôle.`),
    );
  await alertes.send({ embeds: [embed] }).catch(() => {});
}

module.exports = { MARQUE, PIED, ROUGE, POUVOIRS, lireMarque, sujet, sansMarque, estPanneau, piegeDe, oublier, surMessage };
