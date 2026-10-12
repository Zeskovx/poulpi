// ─────────────────────────────────────────────────────────────
//  salons.js — ce que le bot et un membre peuvent faire dans un salon
//
//  Un bot public arrive dans des serveurs réglés de mille façons : chaque
//  commande qui écrit ou qui touche à un salon vérifie d'abord les
//  permissions, et dit clairement ce qui manque.
// ─────────────────────────────────────────────────────────────

const { PermissionFlagsBits, ChannelType } = require('discord.js');

/** Les salons où l'on écrit : texte et annonces */
const SALONS_TEXTE = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

/** « Envoyer des messages », ou sa version pour les fils */
const droitDEcrire = (salon) => (salon.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages);

/**
 * Ce qui empêche de publier dans ce salon ('' si tout va bien).
 * @param {import('discord.js').BaseInteraction} interaction
 * @param {import('discord.js').GuildTextBasedChannel} salon
 * @param {bigint} droitDuMembre - la permission demandée à la personne, dans ce salon
 * @param {string} nomDuDroit - son nom, pour le message
 */
function empechement(interaction, salon, droitDuMembre, nomDuDroit) {
  if (!salon.permissionsFor(interaction.member)?.has([PermissionFlagsBits.ViewChannel, droitDuMembre])) return `Il te faut « ${nomDuDroit} » dans ${salon}.`;
  if (!salon.permissionsFor(interaction.guild.members.me)?.has([PermissionFlagsBits.ViewChannel, droitDEcrire(salon), PermissionFlagsBits.EmbedLinks])) {
    return `Je ne peux pas écrire dans ${salon}. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».`;
  }
  return '';
}

/* Une file d'attente par salon : deux publications envoyées à la même seconde (deux
   fiches, deux idées) passent l'une après l'autre, et ne posent pas deux panneaux. */
const files = new Map();

/**
 * Fait ce travail quand le précédent du même salon est fini, et rend son résultat.
 * @template T
 * @param {string} salonId
 * @param {() => Promise<T>} travail
 * @returns {Promise<T>}
 */
function enFile(salonId, travail) {
  const suite = (files.get(salonId) || Promise.resolve()).then(travail);
  files.set(salonId, suite.catch(() => {}));
  if (files.size > 500) files.clear();
  return suite;
}

module.exports = { SALONS_TEXTE, droitDEcrire, empechement, enFile };
