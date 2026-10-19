// ─────────────────────────────────────────────────────────────
//  journal.js — les logs de modération, dans le salon choisi par le serveur
//
//  /poulpi (« Logs de modération ») désigne un salon : chaque action de modération (/clear,
//  /timeout, /kick, /ban, un compte pris par le salon piège, un ticket
//  fermé) y laisse une ligne. Le bot ne garde rien de son côté : le
//  journal, ce sont les messages de ce salon, qui appartiennent au serveur.
//  Si le serveur l'a demandé, la ligne d'un ticket fermé porte en pièce
//  jointe sa transcription (utils/transcription.js).
//
//  Sans salon réglé, ou si le bot ne peut pas y écrire, rien n'est noté et
//  la commande aboutit quand même.
// ─────────────────────────────────────────────────────────────

const { PermissionFlagsBits } = require('discord.js');
const { encart } = require('./encarts');

/** Le salon des logs de ce serveur, s'il est réglé et que le bot peut y écrire */
function salonDesLogs(guild, reglages) {
  const id = reglages?.logs?.salon;
  const salon = id ? guild?.channels.cache.get(id) : null;
  if (!salon?.isTextBased?.()) return null;
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
  if (!salon.permissionsFor(guild.members.me)?.has(besoin)) return null;
  return salon;
}

/**
 * Note une action dans le salon des logs.
 * @param {import('discord.js').Guild} guild
 * @param {object} reglages - ceux du serveur
 * @param {object} o
 * @param {string} o.titre     - « 🔨 Bannissement »
 * @param {string[]} o.lignes  - « **Membre** ➜ … », une par ligne
 * @param {number} [o.couleur] - par défaut, la couleur du serveur
 * @param {Array} [o.fichiers] - ce qui est joint à la ligne (la transcription d'un ticket, utils/transcription.js)
 * @returns {Promise<boolean>} vrai si la ligne est partie
 */
async function noter(guild, reglages, { titre, lignes, couleur, fichiers = [] }) {
  const salon = salonDesLogs(guild, reglages);
  if (!salon) return false;
  const texte = [`## ${titre}`, ...lignes.filter(Boolean).map((ligne) => `> ${ligne}`)].join('\n').slice(0, 4000);
  try {
    await salon.send({
      embeds: [encart(reglages, { couleur }).setDescription(texte).setTimestamp(new Date())],
      ...(fichiers.length ? { files: fichiers } : {}),
      allowedMentions: { parse: [] },
    });
    return true;
  } catch (e) {
    console.error('[journal] ligne non notée :', e.message);
    return false;
  }
}

module.exports = { salonDesLogs, noter };
