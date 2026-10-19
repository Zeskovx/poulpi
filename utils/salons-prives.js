// ─────────────────────────────────────────────────────────────
//  salons-prives.js — un salon privé par demande
//
//  Les tickets (/ticket-panel) et les partenariats (/panel-partenariat)
//  ouvrent chacun un salon que seuls voient le membre, l'équipe et le bot.
//
//  Rien n'est gardé par le bot : le SUJET du salon porte une marque,
//  « poulpi-ticket:<sorte>:<membre>:<motif>:<numéro> ». C'est elle qui dit
//  à qui est le salon, pour quel motif et sous quel numéro, et qui empêche
//  d'en ouvrir un second : un seul par membre et par sorte de demande. À
//  la fermeture, le salon est supprimé : il n'en reste aucune trace, ni
//  chez Discord, ni chez le bot. Seule exception, si le serveur l'a
//  demandée : la transcription du ticket, remise à l'équipe dans son
//  salon des logs juste avant la suppression (utils/transcription.js).
//
//  Le NUMÉRO d'une demande n'est compté nulle part : ce sont quatre
//  chiffres tirés de l'identifiant du clic qui l'ouvre. Il sert de
//  référence (« le ticket 4821 »), pas de compteur.
// ─────────────────────────────────────────────────────────────

const { ChannelType, OverwriteType, PermissionFlagsBits } = require('discord.js');
const { encart } = require('./encarts');
const { E } = require('./emojis');
const { direEnPrive } = require('./reponses');

// Le motif et le numéro sont venus après : les salons ouverts avant n'en ont pas
const MARQUE = /poulpi-ticket:([a-z]):(\d{17,20})(?::([a-z]+):(\d{1,6}))?/;
const GRIS = 0x5c6b62;
/** Entre l'annonce de la fermeture et la suppression du salon */
const DELAI_SUPPRESSION = 5000;

/** Ce que voient et font, dans le salon, le membre, l'équipe et le bot */
const ACCES = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.EmbedLinks,
].filter(Boolean);

/** Le sujet d'un salon privé : une phrase pour les humains, puis la marque */
function sujet(sorte, userId, phrase, motif = '', numero = 0) {
  const suite = /^[a-z]+$/.test(motif) && numero > 0 ? `:${motif}:${numero}` : '';
  return `${String(phrase).slice(0, 900)} · poulpi-ticket:${sorte}:${userId}${suite}`;
}

/**
 * Ce que dit le sujet d'un salon : { sorte, auteur, motif, numero }, ou null si ce n'est
 * pas un salon privé du bot. Sans motif ni numéro dans le sujet : '' et 0.
 */
function lire(salon) {
  const m = MARQUE.exec(String(salon?.topic || ''));
  return m ? { sorte: m[1], auteur: m[2], motif: m[3] || '', numero: m[4] ? Number(m[4]) : 0 } : null;
}

/**
 * Le numéro d'une demande : quatre chiffres (1000 à 9999) tirés de l'identifiant du clic
 * qui l'ouvre. Cet identifiant porte l'heure à la milliseconde : deux demandes n'ont
 * presque jamais le même numéro, et le bot n'a rien à compter ni à retenir.
 */
function numeroDe(identifiant) {
  try {
    return Number((BigInt(identifiant) >> 22n) % 9000n) + 1000;
  } catch {
    return 1000 + Math.floor(Math.random() * 9000);
  }
}

const JOUR = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long' });
/** « 10 octobre » : le jour d'une ouverture, tel qu'il est écrit sur la bannière d'un ticket */
const jour = (quand = Date.now()) => JOUR.format(new Date(quand));

/** Une durée, dite simplement : « moins d'une minute », « 12 min », « 2 h 14 », « 3 j 4 h » */
function duree(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return "moins d'une minute";
  if (minutes < 60) return `${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `${heures} h ${String(minutes % 60).padStart(2, '0')}`;
  return `${Math.floor(heures / 24)} j ${heures % 24} h`;
}

/** Depuis combien de temps ce salon est ouvert ('' si Discord ne le dit pas) */
const ouvertDepuis = (salon) => (Number.isFinite(salon?.createdTimestamp) ? duree(Date.now() - salon.createdTimestamp) : '');

/** Le salon privé que ce membre a déjà ouvert pour cette sorte de demande, ou null */
function dejaOuvert(guild, sorte, userId) {
  return guild.channels.cache.find((salon) => {
    const lu = lire(salon);
    return Boolean(lu) && lu.sorte === sorte && lu.auteur === userId;
  }) || null;
}

/**
 * Ouvre un salon privé.
 * @param {object} o
 * @param {import('discord.js').Guild} o.guild
 * @param {import('discord.js').User} o.auteur - le membre qui fait la demande
 * @param {string} o.sorte       - une lettre : « t » ticket, « p » partenariat
 * @param {string} o.nom         - le nom du salon
 * @param {string} o.phrase      - le début de son sujet
 * @param {string|null} o.categorieId - la catégorie où le ranger (réglée, ou celle du panneau)
 * @param {string|null} o.roleId - le rôle de l'équipe, qui voit le salon
 * @param {string} [o.motif]     - le motif de la demande (des lettres), écrit dans le sujet
 * @param {number} [o.numero]    - son numéro, écrit dans le sujet
 * @returns {Promise<import('discord.js').TextChannel>}
 */
function ouvrir({ guild, auteur, sorte, nom, phrase, categorieId, roleId, motif = '', numero = 0 }) {
  const moi = guild.members.me;
  // Discord ne laisse donner dans un salon que les permissions que le bot a lui-même
  const acces = ACCES.filter((permission) => moi.permissions.has(permission));
  const categorie = categorieId ? guild.channels.cache.get(categorieId) : null;
  const role = roleId ? guild.roles.cache.get(roleId) : null;
  const permissionOverwrites = [
    { id: guild.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
    { id: auteur.id, type: OverwriteType.Member, allow: acces },
    { id: moi.id, type: OverwriteType.Member, allow: acces },
  ];
  if (role && role.id !== guild.id) permissionOverwrites.push({ id: role.id, type: OverwriteType.Role, allow: acces });
  return guild.channels.create({
    name: nom.slice(0, 100),
    type: ChannelType.GuildText,
    parent: categorie?.type === ChannelType.GuildCategory ? categorie.id : undefined,
    topic: sujet(sorte, auteur.id, phrase, motif, numero),
    permissionOverwrites,
    reason: `Demande de ${auteur.username}`,
  });
}

/** L'équipe : le rôle réglé avec /poulpi, ou quiconque peut gérer les salons ou les messages ici */
function estEquipe(interaction, roleId) {
  if (roleId && interaction.member?.roles?.cache?.has(roleId)) return true;
  return Boolean(interaction.memberPermissions?.any([PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages]));
}

/** Les salons en train de se fermer : un second clic sur « Fermer » n'y fait rien de plus */
const enFermeture = new Set();

/**
 * Ferme un salon privé : l'annonce, puis le salon disparaît.
 * @param {import('discord.js').ButtonInteraction} interaction - le clic sur « Fermer »
 * @param {string} [titre]
 * @param {object} [o]
 * @param {string} [o.note]    - une phrase de plus dans l'annonce (« Une transcription est remise à l'équipe. »)
 * @param {Function} [o.avant] - ce qui doit être fait tant que le salon existe encore (sa transcription)
 * @returns {Promise<*>} ce que `avant` a rendu ; `false` si le salon était déjà en train de se fermer
 */
async function fermer(interaction, titre = 'Ticket fermé', { note = '', avant = null } = {}) {
  const salon = interaction.channel;
  if (enFermeture.has(salon.id)) {
    await direEnPrive(interaction, `${E('sablier')} Ce salon est déjà en train de se fermer.`);
    return false;
  }
  enFermeture.add(salon.id);
  const embed = encart(interaction.reglages, { couleur: GRIS }).setDescription(
    [`## ${E('cadenas')} ${titre}`, `> Fermé par <@${interaction.user.id}>.`, note ? `> ${note}` : '', '> Ce salon sera supprimé dans quelques secondes.'].filter(Boolean).join('\n'),
  );
  try {
    await interaction.reply({ embeds: [embed] });
  } catch (e) {
    enFermeture.delete(salon.id);
    throw e;
  }
  // Le salon existe encore : c'est le moment de le relire. Une transcription ratée n'empêche pas de fermer.
  let fait = null;
  if (avant) {
    try {
      fait = await avant();
    } catch (e) {
      console.error('[salons privés] avant la fermeture :', e.message);
    }
  }
  setTimeout(() => {
    salon.delete(`Fermé par ${interaction.user.username}`)
      .catch((e) => console.error('[salons privés] salon non supprimé :', e.message))
      .finally(() => enFermeture.delete(salon.id));
  }, DELAI_SUPPRESSION);
  return fait;
}

module.exports = { MARQUE, ACCES, DELAI_SUPPRESSION, sujet, lire, dejaOuvert, numeroDe, jour, duree, ouvertDepuis, ouvrir, estEquipe, fermer };
