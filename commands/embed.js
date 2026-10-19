// ─────────────────────────────────────────────────────────────
//  embed.js — /embed : de beaux encarts, écrits dans un formulaire
//
//  /embed                dans le salon voulu : ouvre un formulaire (titre, texte, couleur, image,
//                        boutons-liens) et poste l'encart
//  clic droit sur un encart du bot > Applications > Modifier l'embed
//                        rouvre le même formulaire, déjà rempli
//
//  Sans couleur écrite dans le formulaire, l'encart prend celle du serveur
//  (/poulpi (« Couleur des encarts »)), et son pied est celui du serveur (/config (« Pied des encarts »)).
//  Il porte en haut une bannière au nom du serveur (l'option « banniere »
//  l'enlève) et, sans image, finit par le trait du bot (utils/habillage.js).
//  Pour une bannière « Annonce », « Événement »… : /annonce
//  (commands/annonce.js), qui se sert du même formulaire.
//
//  Réservé au staff (« Gérer les messages »). Le bot ne garde rien : pour
//  modifier un encart, il relit le message lui-même. C'est aussi par là que
//  se personnalise le texte d'un panneau (tickets, rôles, règlement…) : ses
//  boutons restent.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
} = require('discord.js');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart: encartDuServeur, contenu, MARQUES, marqueDe } = require('../utils/encarts');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const LIEN = /^https?:\/\/\S+$/i;
const MAX_BOUTONS = 5;

/**
 * Les encarts qui ne se modifient pas à la main, et pourquoi. Leur texte est celui
 * d'un membre, ou leur état se relit dedans : le changer casserait le système.
 */
const PROTEGES = {
  [MARQUES.giveaway]: 'Un giveaway ne se modifie pas. Pour le finir : clic droit > Applications > Terminer le giveaway.',
  [MARQUES.giveawayFini]: 'Un giveaway ne se modifie pas.',
  [MARQUES.piege]: "Le panneau d'un salon piège ne se modifie pas : il doit toujours prévenir qu'écrire ici vaut un bannissement. Pour enlever le piège : `/poulpi` > « Poser ici… » > Retirer le salon piège.",
  [MARQUES.presentation]: 'Une présentation ne se modifie pas ici : son auteur la change avec le bouton « Se présenter ».',
  [MARQUES.presentations]: 'Le panneau des présentations ne se modifie pas : il est reposé sous chaque nouvelle fiche.',
  [MARQUES.suggestion]: 'Une suggestion ne se modifie pas : le staff change son statut avec les boutons sous l\'idée.',
  [MARQUES.suggestions]: 'Ce panneau ne se modifie pas.',
  [MARQUES.sondage]: 'Un sondage ne se modifie pas : on a déjà voté pour ses choix.',
  [MARQUES.signalement]: 'Un signalement ne se modifie pas : son texte reste celui du membre.',
  [MARQUES.ticket]: "Le message d'ouverture d'un ticket ne se modifie pas : il porte la demande du membre et le numéro du ticket.",
};

/** Pourquoi cet encart ne se modifie pas ('' s'il se modifie) */
const protection = (message) => PROTEGES[marqueDe(message)] || '';

/** Le salon où le bot écrit : « Envoyer des messages », ou sa version pour les fils */
const droitDEcrire = (salon) => (salon.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages);

/** Une rangée qui ne porte que des boutons-liens (celle que le formulaire gère) */
const rangeeDeLiens = (rangee) => rangee.components.length > 0 && rangee.components.every((c) => c.type === ComponentType.Button && c.style === ButtonStyle.Link);

/* ─────────── Le formulaire ─────────── */
function formulaire(identifiant, titreFenetre, valeurs = {}) {
  const champ = (id, label, style, max, exemple) => {
    const entree = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(false).setMaxLength(max);
    if (exemple) entree.setPlaceholder(exemple);
    if (valeurs[id]) entree.setValue(String(valeurs[id]).slice(0, max));
    return new ActionRowBuilder().addComponents(entree);
  };
  return new ModalBuilder().setCustomId(identifiant).setTitle(titreFenetre).addComponents(
    champ('titre', 'Titre', TextInputStyle.Short, 256, 'Le titre, en gras en haut'),
    champ('texte', 'Texte', TextInputStyle.Paragraph, 4000, 'Le texte de ton annonce'),
    champ('couleur', 'Couleur de la barre (facultatif)', TextInputStyle.Short, 7, '#f0795a'),
    champ('image', "Lien d'une image (facultatif)", TextInputStyle.Short, 500, 'https://…'),
    champ('boutons', 'Boutons-liens : un par ligne (facultatif)', TextInputStyle.Paragraph, 1000, 'Notre site | https://exemple.fr'),
  );
}

/**
 * Les boutons-liens écrits dans le formulaire, un par ligne :
 * « Notre site | https://exemple.fr », ou juste le lien.
 * @returns {{ boutons?: Array<{ texte: string, lien: string }>, erreur?: string }}
 */
function lireBoutons(texte) {
  const boutons = [];
  for (const ligne of String(texte || '').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const coupe = ligne.lastIndexOf('|');
    const lien = (coupe >= 0 ? ligne.slice(coupe + 1) : ligne).trim();
    const nom = (coupe >= 0 ? ligne.slice(0, coupe) : 'Ouvrir le lien').trim() || 'Ouvrir le lien';
    if (!LIEN.test(lien) || lien.length > 512) return { erreur: `Un bouton s'écrit \`Texte du bouton | https://…\`. Cette ligne n'a pas de lien valable : « ${ligne.slice(0, 80)} »` };
    boutons.push({ texte: nom.slice(0, 80), lien });
  }
  if (boutons.length > MAX_BOUTONS) return { erreur: `Cinq boutons-liens au plus : tu en as écrit ${boutons.length}.` };
  return { boutons };
}

/**
 * Fabrique l'encart à partir du formulaire.
 * @param {(id: string) => string} lire - la valeur d'un champ
 * @param {object} [o]
 * @param {import('discord.js').Embed} [o.ancien] - l'encart d'avant, quand on modifie
 * @param {object} [o.reglages] - ceux du serveur : sa couleur et son pied, pour un nouvel encart
 * @returns {{ embed?: EmbedBuilder, boutons?: Array, erreur?: string }}
 */
function encart(lire, { ancien, reglages } = {}) {
  const titre = lire('titre').trim();
  const texte = lire('texte').trim();
  const couleur = lire('couleur').trim();
  const image = lire('image').trim();
  const teinte = /^#?([0-9a-f]{6})$/i.exec(couleur);
  if (couleur && !teinte) return { erreur: 'La couleur s\'écrit avec un # et six caractères, par exemple `#f0795a`.' };
  if (image && !LIEN.test(image)) return { erreur: "Le lien de l'image doit commencer par `https://`." };
  if (!titre && !texte && !image) return { erreur: 'Écris au moins un titre, un texte ou une image.' };
  const { boutons, erreur } = lireBoutons(lire('boutons'));
  if (erreur) return { erreur };
  try {
    // Un encart modifié garde sa couleur et son pied ; un nouveau prend ceux du serveur
    const embed = ancien ? EmbedBuilder.from(ancien) : encartDuServeur(reglages);
    embed.setTitle(titre || null).setDescription(texte || null).setImage(image || null);
    if (teinte) embed.setColor(parseInt(teinte[1], 16));
    return { embed, boutons };
  } catch {
    // discord.js refuse lui-même un lien mal formé
    return { erreur: "Le lien de l'image n'est pas valable." };
  }
}

/** La rangée des boutons-liens, ou rien */
function rangeeDe(boutons) {
  if (!boutons.length) return [];
  return [new ActionRowBuilder().addComponents(boutons.map((b) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(b.texte).setURL(b.lien)))];
}

/* ═══════════ /embed ═══════════ */
const data = new SlashCommandBuilder()
  .setName('embed')
  .setDescription('📢・Écris un bel encart dans un formulaire, je le poste ici')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addRoleOption((o) => o.setName('mention').setDescription('Un rôle à prévenir avec l\'encart (facultatif)'))
  .addStringOption((o) => o
    .setName('banniere')
    .setDescription('L\'image en haut de l\'encart (sans rien choisir : le nom du serveur)')
    .addChoices({ name: 'Le nom du serveur', value: 'nom' }, { name: 'Sans bannière', value: 'sans' }));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  // L'encart est posté dans le salon où la commande est lancée
  const salon = interaction.channel;
  if (!salon) {
    await refuser(interaction, 'Lance cette commande dans le salon où poster l\'encart.');
    return;
  }
  const probleme = controle(interaction, salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const mention = interaction.options.getRole('mention');
  const banniere = interaction.options.getString('banniere') === 'sans' ? 'sans' : 'nom';
  await interaction.showModal(formulaire(`embed:creer:${salon.id}:${mention ? mention.id : '0'}:${banniere}`, 'Nouvel encart'));
}

/** Ce qui empêche de poster ou de modifier dans ce salon ('' si tout va bien) */
function controle(interaction, salon) {
  const droits = salon.permissionsFor(interaction.member);
  if (!droits?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageMessages])) return `Il te faut « Gérer les messages » dans ${salon}.`;
  const miens = salon.permissionsFor(interaction.guild.members.me);
  if (!miens?.has([PermissionFlagsBits.ViewChannel, droitDEcrire(salon), PermissionFlagsBits.EmbedLinks])) {
    return `Je ne peux pas écrire dans ${salon}. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».`;
  }
  return '';
}

/**
 * La mention qui accompagne un encart. Elle ne notifie que si la personne en a le droit
 * sur ce serveur.
 * @param {string} roleId - l'identifiant du rôle choisi, ou « 0 »
 * @returns {{ prevenir: object, note: string }} les champs à ajouter au message, et ce qu'il
 *   faut dire à la personne quand la mention ne part pas
 */
function mention(interaction, salon, roleId) {
  const role = roleId && roleId !== '0' ? interaction.guild.roles.cache.get(roleId) : null;
  if (!role) return { prevenir: {}, note: '' };
  const peutPrevenir = salon.permissionsFor(interaction.member)?.has(PermissionFlagsBits.MentionEveryone);
  if (role.id === interaction.guild.id) {
    return peutPrevenir
      ? { prevenir: { content: '@everyone', allowedMentions: { parse: ['everyone'] } }, note: '' }
      : { prevenir: {}, note: '\nSans mention : il te faut « Mentionner @everyone » pour prévenir tout le monde.' };
  }
  if (peutPrevenir || role.mentionable) return { prevenir: { content: `<@&${role.id}>`, allowedMentions: { roles: [role.id] } }, note: '' };
  return { prevenir: {}, note: `\nSans mention : le rôle ${role.name} n'est pas mentionnable par toi.` };
}

/* ═══════════ Le formulaire envoyé : « embed:creer:<salon>:<rôle>:<bannière> » ou « embed:modifier:<salon>:<message> » ═══════════ */
async function formulaireEnvoye(interaction, [action, salonId, cible, banniere]) {
  if (horsServeur(interaction)) return;
  await patienterEnPrive(interaction);
  const salon = interaction.guild.channels.cache.get(salonId);
  if (!salon?.isTextBased?.()) {
    await refuser(interaction, "Ce salon n'existe plus.");
    return;
  }
  const probleme = controle(interaction, salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const lire = (id) => interaction.fields.getTextInputValue(id) || '';

  try {
    if (action === 'modifier') {
      const message = await salon.messages.fetch(cible);
      if (message.author.id !== interaction.client.user.id || !message.embeds.length || protection(message)) {
        await refuser(interaction, 'Ce message ne peut pas être modifié.');
        return;
      }
      // Le texte est dans le dernier encart : quand le message a une bannière, elle occupe le premier
      const { embed, boutons, erreur } = encart(lire, { ancien: contenu(message) });
      if (erreur) {
        await refuser(interaction, erreur);
        return;
      }
      // Les autres rangées (les boutons d'un panneau de rôles, d'un panneau de tickets) restent telles quelles
      const autres = message.components.filter((rangee) => !rangeeDeLiens(rangee));
      if (autres.length + (boutons.length ? 1 : 0) > 5) {
        await refuser(interaction, 'Ce message a déjà ses cinq rangées de boutons : retire des boutons-liens.');
        return;
      }
      // Le message garde sa bannière ; le trait suit ce que le serveur a choisi (/poulpi (« Images des encarts »))
      await Habillage.modifier(message, { embeds: [embed], components: [...autres, ...rangeeDe(boutons)] }, { avecTrait: Habillage.mode(interaction.reglages) !== 'aucune' });
      await direEnPrive(interaction, `${E('ok')} Encart modifié : ${message.url}`);
      return;
    }

    const { embed, boutons, erreur } = encart(lire, { reglages: interaction.reglages });
    if (erreur) {
      await refuser(interaction, erreur);
      return;
    }
    const { prevenir, note } = mention(interaction, salon, cible);
    // En haut de l'encart : la bannière au nom du serveur, sauf si la personne n'en a pas voulu
    const message = await Habillage.envoyer(salon, { embeds: [embed], components: rangeeDe(boutons), ...prevenir }, { reglages: interaction.reglages, motif: banniere === 'sans' ? null : 'entete' });
    await direEnPrive(interaction, `${E('ok')} Encart posté : ${message.url}${note}\nPour le changer : clic droit dessus > Applications > Modifier l'embed.`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "L'encart n'a pas pu être posté."));
  }
}

/* ═══════════ Clic droit > Applications > Modifier l'embed ═══════════ */
const modifier = {
  data: new ContextMenuCommandBuilder()
    .setName("Modifier l'embed")
    .setType(ApplicationCommandType.Message)
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const message = interaction.targetMessage;
    if (message.author.id !== interaction.client.user.id || !message.embeds.length) {
      await refuser(interaction, 'Je ne peux modifier que mes propres encarts.');
      return;
    }
    const interdit = protection(message);
    if (interdit) {
      await refuser(interaction, interdit);
      return;
    }
    const salon = interaction.channel || message.channel;
    const probleme = salon ? controle(interaction, salon) : 'Je ne vois pas ce salon.';
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    const e = contenu(message);
    const liens = message.components.filter(rangeeDeLiens).flatMap((rangee) => rangee.components).map((c) => `${c.label} | ${c.url}`);
    await interaction.showModal(formulaire(`embed:modifier:${message.channelId}:${message.id}`, "Modifier l'encart", {
      titre: e.title,
      texte: e.description,
      couleur: e.color != null ? `#${e.color.toString(16).padStart(6, '0')}` : '',
      // Le trait du bot n'est pas une image choisie par le serveur : le champ reste vide
      image: Habillage.estLeTrait(e.image?.url) ? '' : e.image?.url,
      boutons: liens.join('\n'),
    }));
  },
};

module.exports = {
  // Plus de commande « / » (tout passe par /poulpi) ; le menu du clic droit reste
  commandes: [modifier],
  execute,
  composants: { embed: formulaireEnvoye },
  formulaire,
  encart,
  lireBoutons,
  rangeeDe,
  controle,
  mention,
  protection,
};
