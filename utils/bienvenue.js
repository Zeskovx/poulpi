// ─────────────────────────────────────────────────────────────
//  bienvenue.js — le message d'arrivée d'un nouveau membre
//
//  /poulpi (« Bienvenue ») choisit le salon, le message, l'image et la couleur.
//  Le message accepte trois variables :
//      {user}    la mention du nouveau membre
//      {server}  le nom du serveur
//      {count}   le nombre de membres
//
//  Le même message sert à l'arrivée d'un membre (index.js) et à l'aperçu
//  de /bienvenue. Rien n'est gardé sur le membre : le message est posté,
//  c'est tout.
//
//  Sans image choisie par le serveur, le message porte la bannière
//  « BIENVENUE » du bot et son trait (utils/habillage.js). Avec une image,
//  c'est elle qui s'affiche, seule.
// ─────────────────────────────────────────────────────────────

const { PermissionFlagsBits, GatewayIntentBits } = require('discord.js');
const Habillage = require('./habillage');
const Cartes = require('./cartes');
const { encart } = require('./encarts');
const { brut } = require('./texte');

/**
 * Discord prévient-il ce bot des arrivées ? C'est l'accès « Server Members Intent », à
 * allumer sur le portail des développeurs. Sans lui, le bot marche (index.js repart sans
 * cet accès), mais aucun message de bienvenue ne peut partir.
 */
function possible(client) {
  const acces = client?.options?.intents;
  if (typeof acces?.has === 'function') return acces.has(GatewayIntentBits.GuildMembers);
  return Array.isArray(acces) ? acces.includes(GatewayIntentBits.GuildMembers) : true;
}

/** Le message d'origine, tant que le serveur n'a pas écrit le sien */
const MESSAGE = "## 👋 Bienvenue !\n> Salut {user}, content de t'avoir sur **{server}**.\n> Tu es notre {count}e membre.";
const VARIABLES = ['{user}', '{server}', '{count}'];

/** Le texte du message, ses variables remplacées */
function texte(reglages, membre) {
  const modele = String(reglages.bienvenue.message || '').trim() || MESSAGE;
  // Des fonctions, pas des textes : un « $ » dans le nom du serveur ne doit rien déclencher
  return modele
    .replace(/\{user\}/gi, () => `<@${membre.id}>`)
    .replace(/\{server\}/gi, () => brut(membre.guild.name))
    .replace(/\{count\}/gi, () => String(membre.guild.memberCount ?? '?'))
    .slice(0, 4000);
}

/**
 * Le message de bienvenue, prêt à poster.
 * @param {object} reglages - ceux du serveur
 * @param {import('discord.js').GuildMember} membre
 * @param {object} [o]
 * @param {boolean} [o.notifier=true] - faux pour un aperçu : personne n'est prévenu
 * @param {boolean} [o.vignette=true] - faux quand la carte de bienvenue porte déjà l'avatar
 */
function message(reglages, membre, { notifier = true, vignette = true } = {}) {
  const embed = encart(reglages, { couleur: reglages.bienvenue.couleur }).setDescription(texte(reglages, membre));
  const avatar = membre.displayAvatarURL?.({ size: 256 }) || membre.user?.displayAvatarURL?.({ size: 256 });
  if (avatar && vignette) embed.setThumbnail(avatar);
  if (reglages.bienvenue.image) {
    try {
      embed.setImage(reglages.bienvenue.image);
    } catch {
      // Une image devenue invalide n'empêche pas d'accueillir le membre
    }
  }
  // La mention est aussi dans le contenu : dans un encart seul, elle ne notifie personne
  return notifier
    ? { content: `<@${membre.id}>`, embeds: [embed], allowedMentions: { users: [membre.id] } }
    : { embeds: [embed], allowedMentions: { parse: [] } };
}

/** La bannière du message : celle du bot, sauf si le serveur a choisi sa propre image */
const motif = (reglages) => (reglages.bienvenue.image ? null : 'bienvenue');

/**
 * La carte de bienvenue du membre (son avatar, son nom, son rang d'arrivée) : elle prend la
 * place de la bannière. Seulement si le serveur montre les bannières, n'a pas choisi sa propre
 * image, et si le bot peut joindre un fichier dans ce salon.
 * @returns {Promise<Buffer|null>}
 */
async function carte(reglages, membre, ou) {
  if (reglages.bienvenue.image || Habillage.mode(reglages) !== 'tout' || !Habillage.peutJoindre(ou)) return null;
  try {
    return await Cartes.bienvenue(membre, { couleur: reglages.bienvenue.couleur ?? reglages.couleur });
  } catch (e) {
    console.error('[bienvenue] carte non dessinée, le message part avec sa bannière :', e.message);
    return null;
  }
}

/** Le salon de bienvenue, s'il est réglé et que le bot peut y écrire */
function salon(guild, reglages) {
  const id = reglages.bienvenue.salon;
  const trouve = id ? guild.channels.cache.get(id) : null;
  if (!trouve?.isTextBased?.()) return null;
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
  return trouve.permissionsFor(guild.members.me)?.has(besoin) ? trouve : null;
}

/**
 * Un membre vient d'arriver : le message est posté dans le salon réglé.
 * @returns {Promise<boolean>} vrai si le message est parti
 */
async function accueillir(membre, reglages) {
  if (!membre?.guild || membre.user?.bot) return false;
  const ou = salon(membre.guild, reglages);
  if (!ou) return false;
  const image = await carte(reglages, membre, ou);
  await Habillage.envoyer(ou, message(reglages, membre, { vignette: !image }), { reglages, motif: motif(reglages), image });
  return true;
}

module.exports = { MESSAGE, VARIABLES, possible, texte, message, motif, carte, salon, accueillir };
