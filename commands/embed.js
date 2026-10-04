// ─────────────────────────────────────────────────────────────
//  embed.js — /embed : de beaux encarts, écrits dans un formulaire
//
//  /embed                dans le salon voulu : ouvre un formulaire (titre, texte, couleur, image,
//                        boutons-liens) et poste l'encart
//  clic droit sur un encart du bot > Applications > Modifier l'embed
//                        rouvre le même formulaire, déjà rempli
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
} = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');
// Un giveaway garde son état dans son encart : il ne se modifie pas à la main
const { estGiveaway } = require('../utils/giveaway-etat');
// Le panneau d'un salon piège non plus : son texte prévient qu'écrire ici vaut un bannissement
const { estPanneau } = require('../utils/piege');
// Une fiche de présentation appartient à son auteur : lui seul la change, par le bouton du panneau
const { estPresentation } = require('./presentation');
// Une suggestion aussi : son texte reste celui du membre, son statut se change par les boutons du staff
const { estSuggestion } = require('./suggestion');

const LIEN = /^https?:\/\/\S+$/i;
const MAX_BOUTONS = 5;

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
 * @param {import('discord.js').Embed} [ancien] - l'encart d'avant, quand on modifie
 * @returns {{ embed?: EmbedBuilder, boutons?: Array, erreur?: string }}
 */
function encart(lire, ancien) {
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
    const embed = ancien ? EmbedBuilder.from(ancien) : new EmbedBuilder();
    embed
      .setTitle(titre || null)
      .setDescription(texte || null)
      .setImage(image || null)
      .setColor(teinte ? parseInt(teinte[1], 16) : (ancien?.color ?? config.couleur));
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
  .addRoleOption((o) => o.setName('mention').setDescription('Un rôle à prévenir avec l\'encart (facultatif)'));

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
      if (message.author.id !== interaction.client.user.id || !message.embeds.length || estGiveaway(message) || estPanneau(message) || estPresentation(message) || estSuggestion(message)) {
        await refuser(interaction, 'Ce message ne peut pas être modifié.');
        return;
      }
      const { embed, boutons, erreur } = encart(lire, message.embeds[0]);
      if (erreur) {
        await refuser(interaction, erreur);
        return;
      }
      // Les autres rangées (les boutons d'un panneau de rôles, son menu) restent telles quelles
      const autres = message.components.filter((rangee) => !rangeeDeLiens(rangee));
      if (autres.length + (boutons.length ? 1 : 0) > 5) {
        await refuser(interaction, 'Ce message a déjà ses cinq rangées de boutons : retire des boutons-liens.');
        return;
      }
      await message.edit({ embeds: [embed], components: [...autres, ...rangeeDe(boutons)] });
      await direEnPrive(interaction, `${E('ok')} Encart modifié : ${message.url}`);
      return;
    }

    const { embed, boutons, erreur } = encart(lire);
    if (erreur) {
      await refuser(interaction, erreur);
      return;
    }
    // La mention ne notifie que si la personne en a le droit sur ce serveur
    const envoi = { embeds: [embed], components: rangeeDe(boutons) };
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
    if (estPanneau(message)) {
      await refuser(interaction, "Le panneau d'un salon piège ne se modifie pas : il doit toujours prévenir qu'écrire ici vaut un bannissement. Pour enlever le piège : `/trap retirer`.");
      return;
    }
    if (estPresentation(message)) {
      await refuser(interaction, 'Une présentation ne se modifie pas ici : son auteur la change avec le bouton « Se présenter ».');
      return;
    }
    if (estSuggestion(message)) {
      await refuser(interaction, 'Une suggestion ne se modifie pas : le staff change son statut avec les boutons sous l\'idée.');
      return;
    }
    const salon = interaction.channel || message.channel;
    const probleme = salon ? controle(interaction, salon) : 'Je ne vois pas ce salon.';
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    const e = message.embeds[0];
    const liens = message.components.filter(rangeeDeLiens).flatMap((rangee) => rangee.components).map((c) => `${c.label} | ${c.url}`);
    await interaction.showModal(formulaire(`embed:modifier:${message.channelId}:${message.id}`, "Modifier l'encart", {
      titre: e.title,
      texte: e.description,
      couleur: e.color != null ? `#${e.color.toString(16).padStart(6, '0')}` : '',
      image: e.image?.url,
      boutons: liens.join('\n'),
    }));
  },
};

module.exports = {
  commandes: [{ data, execute }, modifier],
  composants: { embed: formulaireEnvoye },
  encart,
  lireBoutons,
};
