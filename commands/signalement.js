// ─────────────────────────────────────────────────────────────
//  signalement.js — signaler un membre à l'équipe
//
//  /panel-signalement   pose le panneau « Signaler » dans le salon
//
//  Le système est facultatif : il n'existe que si le serveur a choisi le
//  salon de son équipe avec /poulpi (« Signalement »). Là se règlent aussi le
//  rôle à prévenir, le titre, le texte et la couleur du panneau, et le
//  texte du bouton.
//
//  Un clic ouvre un formulaire : le membre concerné, la raison, les
//  preuves. Le signalement part dans le salon de l'équipe, avec deux
//  boutons : « Traité » et « Ignorer ».
//
//  Rien n'est gardé par le bot : ni le signalement, ni qui a signalé qui.
//  Tout tient dans le message posté chez l'équipe, qui appartient au
//  serveur.
// ─────────────────────────────────────────────────────────────

const Discord = require('discord.js');
const config = require('../config');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart, contenu, MARQUES } = require('../utils/encarts');
const { brut, bloc } = require('../utils/texte');
const { numeroDe } = require('../utils/salons-prives');
const { SALONS_TEXTE } = require('../utils/salons');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
} = Discord;
// Le sélecteur de membre dans un formulaire n'existe que dans les versions récentes de
// discord.js. Sans lui, le formulaire demande le pseudo dans un champ de texte.
const { LabelBuilder, UserSelectMenuBuilder } = Discord;
const AVEC_SELECTEUR = typeof LabelBuilder === 'function' && typeof UserSelectMenuBuilder === 'function' && typeof ModalBuilder.prototype?.addLabelComponents === 'function';

const PAUSE = 2 * 60 * 1000; // entre deux signalements de la même personne
const GRIS = 0x5c6b62;
const ROUGE = 0xe2554a;
const LIENS = /https?:\/\/[^\s<>()[\]`'"]+/g;

/** Les textes du panneau, tant que le serveur n'a pas écrit les siens */
const DEFAUTS = {
  titre: 'Signaler un problème',
  texte:
    "> Un membre te pose problème, ou tu as vu quelque chose qui n'a pas sa place ici ?\n" +
    "> Clique sur le bouton et explique-nous : ton signalement arrive directement à l'équipe.\n\n" +
    "> Il reste entre toi et l'équipe. Un signalement inventé pour nuire est sanctionné.",
  bouton: 'Signaler',
};

/** Ceux qui tranchent un signalement : le rôle réglé, ou quiconque modère */
const POUVOIRS = ['ManageMessages', 'ModerateMembers', 'KickMembers', 'BanMembers'].map((nom) => PermissionFlagsBits[nom]).filter(Boolean);

/* ─────────── Le panneau ─────────── */
function panneau(reglages) {
  const s = reglages.signalement;
  const embed = encart(reglages, { couleur: s.couleur })
    .setTitle(`${E('alerte')} ${s.titre || DEFAUTS.titre}`.slice(0, 256))
    .setDescription((s.texte || DEFAUTS.texte).slice(0, 4000));
  const rangee = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('sig:o').setLabel((s.bouton || DEFAUTS.bouton).slice(0, 80)).setEmoji(E('alerte')).setStyle(ButtonStyle.Danger),
  );
  return { embeds: [embed], components: [rangee] };
}

/** Le salon de l'équipe, s'il est réglé et que le bot peut y écrire */
function salonEquipe(interaction) {
  const id = interaction.reglages.signalement.salon;
  const salon = id ? interaction.guild.channels.cache.get(id) : null;
  if (!salon?.isTextBased?.()) return null;
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
  return salon.permissionsFor(interaction.guild.members.me)?.has(besoin) ? salon : null;
}

/** La phrase à dire quand le signalement n'est pas (ou plus) réglé : à un admin, comment le régler */
function nonRegle(interaction) {
  const admin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
  if (!admin) return "Le signalement n'est pas disponible pour le moment. Préviens un admin du serveur.";
  return interaction.reglages.signalement.salon
    ? "Je ne peux plus écrire dans le salon de l'équipe (supprimé, ou il me manque « Voir le salon », « Envoyer des messages » ou « Intégrer des liens »). Corrige-le, ou choisis-en un autre avec `/poulpi` (réglage « Signalement »)."
    : "Le signalement n'est pas encore réglé sur ce serveur. Choisis d'abord le salon de ton équipe avec `/poulpi` (réglage « Signalement »), puis repose le panneau.";
}

/** Pourquoi le signalement ne peut pas figurer sur le panneau de /panel ('' s'il le peut) */
function indisponible(interaction) {
  if (salonEquipe(interaction)) return '';
  return interaction.reglages.signalement.salon
    ? 'je ne peux plus écrire dans le salon de ton équipe : corrige-le avec `/poulpi` (réglage « Signalement »)'
    : "choisis d'abord le salon de ton équipe avec `/poulpi` (réglage « Signalement »)";
}

/* ═══════════ /panel-signalement ═══════════ */
const data = new SlashCommandBuilder()
  .setName('panel-signalement')
  .setDescription('🚨・Pose le panneau de signalement : un bouton, un formulaire, et l\'équipe est prévenue')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) {
    await refuser(interaction, 'Lance cette commande dans un salon de texte : celui qui portera le panneau.');
    return;
  }
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    await refuser(interaction, 'Il te faut « Gérer le serveur » pour poser ce panneau.');
    return;
  }
  const equipe = salonEquipe(interaction);
  if (!equipe) {
    await refuser(interaction, interaction.reglages.signalement.salon
      ? "Je ne peux pas écrire dans le salon de l'équipe. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens » dedans, ou choisis-en un autre avec `/poulpi` (réglage « Signalement »)."
      : "Le signalement n'est pas encore réglé sur ce serveur. Choisis d'abord le salon de ton équipe avec `/poulpi` (réglage « Signalement »).");
    return;
  }
  if (!interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    await refuser(interaction, 'Je ne peux pas écrire ici. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».');
    return;
  }
  await patienterEnPrive(interaction);
  try {
    await Habillage.envoyer(salon, panneau(interaction.reglages), { reglages: interaction.reglages, motif: 'signalement' });
    const sansImages = Habillage.manque(interaction.reglages, salon);
    await direEnPrive(interaction, `${E('ok')} Panneau de signalement posé.\n> Les signalements arrivent dans ${equipe}, avec les boutons « Traité » et « Ignorer ».\nPour changer son titre, son texte, sa couleur ou son bouton : \`/poulpi\` (réglage « Signalement »), puis repose le panneau.${sansImages ? `\n${sansImages}` : ''}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
  }
}

/* ─────────── Les pauses, en mémoire seulement ─────────── */
const derniers = new Map();

/** Les secondes à attendre avant de signaler de nouveau (0 : c'est bon) */
function attenteRestante(userId) {
  const reste = PAUSE - (Date.now() - (derniers.get(userId) || 0));
  return reste > 0 ? Math.ceil(reste / 1000) : 0;
}

function demarrerLaPause(userId) {
  if (derniers.size > 5000) for (const [id, t] of derniers) if (Date.now() - t > PAUSE) derniers.delete(id);
  derniers.set(userId, Date.now());
}

/* ─────────── Le formulaire ─────────── */

/** Le formulaire avec un vrai sélecteur de membre (discord.js récent) */
function formulaireAvecSelecteur() {
  const membre = new UserSelectMenuBuilder().setCustomId('membre').setPlaceholder('Choisis la personne concernée').setMinValues(1).setMaxValues(1);
  const raison = new TextInputBuilder().setCustomId('raison').setStyle(TextInputStyle.Paragraph).setRequired(true).setMinLength(10).setMaxLength(1000).setPlaceholder('Ce qui s\'est passé, quand, dans quel salon…');
  const preuves = new TextInputBuilder().setCustomId('preuves').setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500).setPlaceholder('Liens de messages ou de captures d\'écran');
  return new ModalBuilder().setCustomId('sig:m').setTitle('Signaler un membre').addLabelComponents(
    new LabelBuilder().setLabel('Membre concerné').setDescription('Tape son pseudo pour le trouver dans la liste.').setUserSelectMenuComponent(membre),
    new LabelBuilder().setLabel('Raison').setDescription("Sois précis : ça aide l'équipe à trancher vite.").setTextInputComponent(raison),
    new LabelBuilder().setLabel('Preuves (facultatif)').setDescription('Clic droit sur un message > Copier le lien du message.').setTextInputComponent(preuves),
  );
}

/** Le formulaire de toujours : trois champs de texte */
function formulaireSimple() {
  const champ = (id, label, style, obligatoire, max, exemple, min) => {
    const entree = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(obligatoire).setMaxLength(max).setPlaceholder(exemple);
    if (min) entree.setMinLength(min);
    return new ActionRowBuilder().addComponents(entree);
  };
  return new ModalBuilder().setCustomId('sig:m').setTitle('Signaler un membre').addComponents(
    champ('membre', 'Membre concerné', TextInputStyle.Short, true, 100, 'Son pseudo, ou son identifiant'),
    champ('raison', 'Raison', TextInputStyle.Paragraph, true, 1000, 'Ce qui s\'est passé, quand, dans quel salon…', 10),
    champ('preuves', 'Preuves (facultatif)', TextInputStyle.Paragraph, false, 500, 'Liens de messages ou de captures d\'écran'),
  );
}

/* Le bouton du panneau : « sig:o » */
async function ouvrir(interaction) {
  if (!salonEquipe(interaction)) {
    await refuser(interaction, nonRegle(interaction));
    return;
  }
  const secondes = attenteRestante(interaction.user.id);
  if (secondes) {
    await refuser(interaction, `Tu viens déjà d'envoyer un signalement. Réessaie dans ${secondes} s : ce délai évite les signalements en rafale.`);
    return;
  }
  if (AVEC_SELECTEUR) {
    try {
      await interaction.showModal(formulaireAvecSelecteur());
      return;
    } catch (e) {
      // Discord ou la bibliothèque refuse ce formulaire : le formulaire simple marche partout
      console.error('[signalement] formulaire avec sélecteur refusé, formulaire simple :', e.message);
      if (interaction.replied || interaction.deferred) return;
    }
  }
  await interaction.showModal(formulaireSimple());
}

/** Un champ de texte du formulaire, ou '' s'il n'y est pas */
function texteDuChamp(interaction, id) {
  try {
    return String(interaction.fields.getTextInputValue(id) || '').trim();
  } catch {
    return '';
  }
}

/**
 * Le membre concerné : choisi dans le sélecteur, ou retrouvé d'après ce qui a été
 * écrit (un identifiant, une mention ou un pseudo).
 * @returns {Promise<{ utilisateur: object|null, ecrit: string }>}
 */
async function membreConcerne(interaction) {
  try {
    const choisi = interaction.fields.getSelectedUsers?.('membre')?.first?.();
    if (choisi) return { utilisateur: choisi, ecrit: '' };
  } catch {
    // Pas de sélecteur dans ce formulaire : le champ de texte
  }
  const ecrit = texteDuChamp(interaction, 'membre').slice(0, 100);
  const { guild } = interaction;
  const id = (/\d{17,20}/.exec(ecrit) || [])[0];
  if (id) {
    const membre = await guild.members.fetch(id).catch(() => null);
    if (membre) return { utilisateur: membre.user, ecrit };
  }
  const pseudo = ecrit.replace(/^@/, '').trim();
  if (pseudo.length >= 2 && typeof guild.members.search === 'function') {
    const trouves = await guild.members.search({ query: pseudo.slice(0, 32), limit: 5 }).catch(() => null);
    const liste = trouves ? [...trouves.values()] : [];
    const exact = liste.find((m) => [m.user.username, m.displayName, m.user.globalName].some((nom) => String(nom || '').toLowerCase() === pseudo.toLowerCase()));
    const membre = exact || (liste.length === 1 ? liste[0] : null);
    if (membre) return { utilisateur: membre.user, ecrit };
  }
  return { utilisateur: null, ecrit };
}

/* Le formulaire envoyé : « sig:m » ➜ le signalement arrive chez l'équipe */
async function envoyer(interaction) {
  const equipe = salonEquipe(interaction);
  if (!equipe) {
    await refuser(interaction, nonRegle(interaction));
    return;
  }
  const secondes = attenteRestante(interaction.user.id);
  if (secondes) {
    await refuser(interaction, `Tu viens déjà d'envoyer un signalement. Réessaie dans ${secondes} s.`);
    return;
  }
  const raison = texteDuChamp(interaction, 'raison').slice(0, 1000);
  const preuves = texteDuChamp(interaction, 'preuves').slice(0, 500);
  if ([...raison].length < 10) {
    await refuser(interaction, 'Explique ce qui s\'est passé en quelques mots : dix caractères au moins.');
    return;
  }
  await patienterEnPrive(interaction);
  const { utilisateur, ecrit } = await membreConcerne(interaction);
  if (utilisateur && utilisateur.id === interaction.user.id) {
    await refuser(interaction, 'Tu ne peux pas te signaler toi-même.');
    return;
  }
  if (!utilisateur && !ecrit) {
    await refuser(interaction, 'Indique le membre concerné.');
    return;
  }

  const s = interaction.reglages.signalement;
  // Un numéro, comme pour un ticket : tiré de l'identifiant du formulaire, compté nulle part.
  // Le membre et l'équipe parlent ainsi du même signalement.
  const numero = numeroDe(interaction.id);
  const lignes = [
    `## ${E('alerte')} Signalement n°${numero}`,
    utilisateur
      ? `> **Membre concerné** ➜ <@${utilisateur.id}> · \`${utilisateur.username}\``
      // Le pseudo écrit à la main n'a pas été retrouvé : il est montré tel quel, à l'équipe de vérifier
      : `> **Membre concerné** ➜ \`${ecrit.replace(/`/g, 'ˋ')}\` (introuvable sur le serveur : vérifie le pseudo)`,
    `> **Signalé par** ➜ <@${interaction.user.id}>`,
    `> **Depuis** ➜ <#${interaction.channelId}>`,
    '',
    '**Raison**',
    // Dans un bloc : rien n'y est interprété, ni lien déguisé ni mention
    bloc(raison),
  ];
  if (preuves) {
    lignes.push('**Preuves**', bloc(preuves));
    // Les liens des preuves, écrits en clair pour rester cliquables
    const liens = [...new Set(preuves.match(LIENS) || [])].filter((l) => l.length <= 300).slice(0, 5);
    if (liens.length) lignes.push(liens.map((l) => `${E('lien')} ${l}`).join('\n'));
  }
  const embed = encart(interaction.reglages, { couleur: ROUGE, marque: MARQUES.signalement }).setDescription(lignes.join('\n').slice(0, 4000)).setTimestamp(new Date());
  const avatar = utilisateur?.displayAvatarURL?.({ size: 256 });
  if (avatar) embed.setThumbnail(avatar);
  const decisions = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('sig:t').setLabel('Traité').setEmoji(E('ok')).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('sig:i').setLabel('Ignorer').setEmoji(E('non')).setStyle(ButtonStyle.Secondary),
  );
  const role = s.role ? interaction.guild.roles.cache.get(s.role) : null;
  try {
    await Habillage.envoyer(equipe, {
      ...(role ? { content: `<@&${role.id}>` } : {}),
      embeds: [embed],
      components: [decisions],
      // Seul le rôle de l'équipe est prévenu : ni le membre signalé, ni celui qui signale
      allowedMentions: { parse: [], roles: role ? [role.id] : [] },
    }, { reglages: interaction.reglages, motif: 'rapport' });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le signalement n'a pas pu être transmis. Préviens un admin."));
    return;
  }
  // La pause ne démarre qu'une fois le signalement vraiment parti
  demarrerLaPause(interaction.user.id);
  await direEnPrive(interaction, `${E('ok')} **Signalement n°${numero} transmis à l'équipe.**\n> Il reste entre toi et l'équipe.\n> Merci de ta vigilance.`);
}

/* Les boutons de l'équipe : « sig:t » (traité) et « sig:i » (ignoré) */
const DECISIONS = {
  t: { mot: 'Traité par', icone: 'ok', couleur: config.couleurOk },
  i: { mot: 'Ignoré par', icone: 'non', couleur: GRIS },
};

async function trancher(interaction, cle) {
  const decision = DECISIONS[cle];
  const rapport = contenu(interaction.message);
  if (!decision || !rapport) {
    await refuser(interaction, "Ce bouton n'est plus pris en charge.");
    return;
  }
  const roleId = interaction.reglages.signalement.role;
  const deLEquipe = (roleId && interaction.member.roles.cache.has(roleId)) || interaction.memberPermissions.any(POUVOIRS);
  if (!deLEquipe) {
    await refuser(interaction, "Ces boutons sont ceux de l'équipe.");
    return;
  }
  const embed = EmbedBuilder.from(rapport)
    .setColor(decision.couleur)
    .setDescription(`${rapport.description || ''}\n\n${E(decision.icone)} **${decision.mot}** <@${interaction.user.id}>`.slice(0, 4096));
  // Les boutons disparaissent : un signalement tranché ne se tranche pas deux fois.
  // Le rapport garde sa bannière et son trait : ils sont redessinés à sa nouvelle couleur.
  await Habillage.actualiser(interaction, { embeds: [embed], components: [], allowedMentions: { parse: [] } });
}

/* « sig:o » ouvre le formulaire ; « sig:m » l'envoie ; « sig:t » et « sig:i » tranchent */
async function aiguiller(interaction, [action]) {
  if (horsServeur(interaction)) return;
  if (action === 'm' && interaction.isModalSubmit?.()) await envoyer(interaction);
  else if (action === 't' || action === 'i') await trancher(interaction, action);
  else await ouvrir(interaction);
}

module.exports = {
  // Plus de commande « / » : tout se pose et se règle depuis /poulpi
  commandes: [],
  execute,
  composants: { sig: aiguiller },
  DEFAUTS,
  AVEC_SELECTEUR,
  panneau,
  indisponible,
};
