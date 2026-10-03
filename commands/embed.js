// ─────────────────────────────────────────────────────────────
//  embed.js — /embed : de beaux encarts, écrits dans un formulaire
//
//  /embed creer          ouvre un formulaire (titre, texte, couleur, image,
//                        pied) et poste l'encart
//  /embed bouton         ajoute un bouton-lien sous un message du bot
//  clic droit > Applications > Modifier l'embed
//                        rouvre le formulaire, déjà rempli
//
//  Réservé au staff (« Gérer les messages »). Le bot ne garde rien : pour
//  modifier un encart, il relit le message lui-même.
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
  ChannelType,
} = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');
// Un giveaway garde son état dans son encart : il ne se modifie pas à la main
const { estGiveaway } = require('../utils/giveaway-etat');

const LIEN = /^https?:\/\/\S+$/i;
const LIEN_MESSAGE = /^https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/channels\/(\d{17,20})\/(\d{17,20})\/(\d{17,20})\/?$/i;
const SALONS_TEXTE = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

/** Le salon où le bot écrit : « Envoyer des messages », ou sa version pour les fils */
const droitDEcrire = (salon) => (salon.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages);

/* ─────────── Le formulaire ─────────── */
function formulaire(identifiant, titreFenetre, valeurs = {}) {
  const champ = (id, label, style, max, exemple, obligatoire = false) => {
    const entree = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(obligatoire).setMaxLength(max);
    if (exemple) entree.setPlaceholder(exemple);
    if (valeurs[id]) entree.setValue(String(valeurs[id]).slice(0, max));
    return new ActionRowBuilder().addComponents(entree);
  };
  return new ModalBuilder().setCustomId(identifiant).setTitle(titreFenetre).addComponents(
    champ('titre', 'Titre', TextInputStyle.Short, 256, 'Le titre, en gras en haut'),
    champ('texte', 'Texte', TextInputStyle.Paragraph, 4000, 'Le texte de ton annonce'),
    champ('couleur', 'Couleur de la barre (facultatif)', TextInputStyle.Short, 7, '#f0795a'),
    champ('image', "Lien d'une image (facultatif)", TextInputStyle.Short, 500, 'https://…'),
    champ('pied', 'Petit texte du bas (facultatif)', TextInputStyle.Short, 200),
  );
}

/**
 * Fabrique l'encart à partir du formulaire.
 * @param {(id: string) => string} lire - la valeur d'un champ
 * @param {import('discord.js').Embed} [ancien] - l'encart d'avant, quand on modifie
 * @returns {{ embed?: EmbedBuilder, erreur?: string }}
 */
function encart(lire, ancien) {
  const titre = lire('titre').trim();
  const texte = lire('texte').trim();
  const couleur = lire('couleur').trim();
  const image = lire('image').trim();
  const pied = lire('pied').trim();
  const teinte = /^#?([0-9a-f]{6})$/i.exec(couleur);
  if (couleur && !teinte) return { erreur: 'La couleur s\'écrit avec un # et six caractères, par exemple `#f0795a`.' };
  if (image && !LIEN.test(image)) return { erreur: "Le lien de l'image doit commencer par `https://`." };
  if (!titre && !texte && !image) return { erreur: 'Écris au moins un titre, un texte ou une image.' };
  try {
    const embed = ancien ? EmbedBuilder.from(ancien) : new EmbedBuilder();
    embed
      .setTitle(titre || null)
      .setDescription(texte || null)
      .setImage(image || null)
      .setFooter(pied ? { text: pied } : null)
      .setColor(teinte ? parseInt(teinte[1], 16) : (ancien?.color ?? config.couleur));
    return { embed };
  } catch {
    // discord.js refuse lui-même un lien mal formé
    return { erreur: "Le lien de l'image n'est pas valable." };
  }
}

/* ═══════════ /embed ═══════════ */
const data = new SlashCommandBuilder()
  .setName('embed')
  .setDescription('De beaux encarts pour tes annonces')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addSubcommand((sous) =>
    sous
      .setName('creer')
      .setDescription('Écris un encart dans un formulaire, je le poste')
      .addChannelOption((o) => o.setName('salon').setDescription('Où le poster (par défaut : ici)').addChannelTypes(...SALONS_TEXTE))
      .addRoleOption((o) => o.setName('mention').setDescription('Un rôle à prévenir avec l\'encart (facultatif)')))
  .addSubcommand((sous) =>
    sous
      .setName('bouton')
      .setDescription('Ajoute un bouton-lien sous un de mes messages')
      .addStringOption((o) => o.setName('message').setDescription('Le lien du message (clic droit > Copier le lien du message)').setRequired(true))
      .addStringOption((o) => o.setName('texte').setDescription('Le texte du bouton').setRequired(true).setMaxLength(80))
      .addStringOption((o) => o.setName('lien').setDescription('Où mène le bouton (https://…)').setRequired(true).setMaxLength(512)));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (interaction.options.getSubcommand() === 'bouton') {
    await ajouterBouton(interaction);
    return;
  }
  const salon = interaction.options.getChannel('salon') || interaction.channel;
  if (!salon) {
    await refuser(interaction, 'Je ne vois pas ce salon. Choisis-le avec l\'option `salon`.');
    return;
  }
  const probleme = controle(interaction, salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const mention = interaction.options.getRole('mention');
  await interaction.showModal(formulaire(`embed:creer:${salon.id}:${mention ? mention.id : '0'}`, 'Nouvel encart'));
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

/* ═══════════ Le formulaire envoyé : « embed:creer:<salon>:<rôle> » ou « embed:modifier:<salon>:<message> » ═══════════ */
async function formulaireEnvoye(interaction, [action, salonId, cible]) {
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
      if (message.author.id !== interaction.client.user.id || !message.embeds.length || estGiveaway(message)) {
        await refuser(interaction, 'Ce message ne peut pas être modifié.');
        return;
      }
      const { embed, erreur } = encart(lire, message.embeds[0]);
      if (erreur) {
        await refuser(interaction, erreur);
        return;
      }
      await message.edit({ embeds: [embed] });
      await direEnPrive(interaction, `${E('ok')} Encart modifié : ${message.url}`);
      return;
    }

    const { embed, erreur } = encart(lire);
    if (erreur) {
      await refuser(interaction, erreur);
      return;
    }
    // La mention ne notifie que si la personne en a le droit sur ce serveur
    const envoi = { embeds: [embed] };
    let note = '';
    const role = cible && cible !== '0' ? interaction.guild.roles.cache.get(cible) : null;
    if (role) {
      const peutPrevenir = salon.permissionsFor(interaction.member)?.has(PermissionFlagsBits.MentionEveryone);
      if (role.id === interaction.guild.id) {
        if (peutPrevenir) Object.assign(envoi, { content: '@everyone', allowedMentions: { parse: ['everyone'] } });
        else note = '\nSans mention : il te faut « Mentionner @everyone » pour prévenir tout le monde.';
      } else if (peutPrevenir || role.mentionable) {
        Object.assign(envoi, { content: `<@&${role.id}>`, allowedMentions: { roles: [role.id] } });
      } else {
        note = `\nSans mention : le rôle ${role.name} n'est pas mentionnable par toi.`;
      }
    }
    const message = await salon.send(envoi);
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
    if (estGiveaway(message)) {
      await refuser(interaction, 'Un giveaway ne se modifie pas. Pour le finir : clic droit > Applications > Terminer le giveaway.');
      return;
    }
    const salon = interaction.channel || message.channel;
    const probleme = salon ? controle(interaction, salon) : 'Je ne vois pas ce salon.';
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    const e = message.embeds[0];
    await interaction.showModal(formulaire(`embed:modifier:${message.channelId}:${message.id}`, "Modifier l'encart", {
      titre: e.title,
      texte: e.description,
      couleur: e.color != null ? `#${e.color.toString(16).padStart(6, '0')}` : '',
      image: e.image?.url,
      pied: e.footer?.text,
    }));
  },
};

/* ═══════════ /embed bouton ═══════════ */
async function ajouterBouton(interaction) {
  const reference = interaction.options.getString('message').trim();
  const texte = interaction.options.getString('texte').trim();
  const lien = interaction.options.getString('lien').trim();
  if (!LIEN.test(lien)) {
    await refuser(interaction, 'Le lien du bouton doit commencer par `https://`.');
    return;
  }
  // Un lien de message, ou juste son identifiant s'il est dans ce salon
  const m = LIEN_MESSAGE.exec(reference);
  const salonId = m ? m[2] : interaction.channelId;
  const messageId = m ? m[3] : (/^\d{17,20}$/.test(reference) ? reference : null);
  if (!messageId || (m && m[1] !== interaction.guildId)) {
    await refuser(interaction, 'Donne le lien du message : clic droit sur le message > Copier le lien du message.');
    return;
  }
  const salon = interaction.guild.channels.cache.get(salonId);
  if (!salon?.isTextBased?.()) {
    await refuser(interaction, 'Je ne vois pas le salon de ce message.');
    return;
  }
  const probleme = controle(interaction, salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  await patienterEnPrive(interaction);
  try {
    const message = await salon.messages.fetch(messageId);
    if (message.author.id !== interaction.client.user.id) {
      await refuser(interaction, "Je ne peux ajouter un bouton qu'à mes propres messages.");
      return;
    }
    const rangees = message.components.map((rangee) => ActionRowBuilder.from(rangee));
    const bouton = new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(texte).setURL(lien);
    // Une rangée de boutons-liens encore incomplète, sinon une nouvelle rangée
    const libre = message.components.findIndex((rangee) =>
      rangee.components.length < 5 && rangee.components.every((c) => c.type === ComponentType.Button && c.style === ButtonStyle.Link));
    if (libre >= 0) rangees[libre].addComponents(bouton);
    else if (rangees.length < 5) rangees.push(new ActionRowBuilder().addComponents(bouton));
    else {
      await refuser(interaction, 'Ce message a déjà ses cinq rangées de boutons : Discord n\'en accepte pas plus.');
      return;
    }
    await message.edit({ components: rangees });
    await direEnPrive(interaction, `${E('ok')} Bouton ajouté : ${message.url}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le bouton n'a pas pu être ajouté."));
  }
}

module.exports = {
  commandes: [{ data, execute }, modifier],
  composants: { embed: formulaireEnvoye },
  encart,
};
