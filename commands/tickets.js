// ─────────────────────────────────────────────────────────────
//  tickets.js — parler au staff, en privé
//
//  /ticket    pose le panneau des tickets dans le salon
//
//  Un bouton par motif (aide, signalement, partenariat, autre). Le membre
//  explique sa demande dans un formulaire, et un FIL PRIVÉ s'ouvre entre
//  lui et le staff. Un bouton le ferme : le fil est verrouillé et archivé.
//
//  Rien n'est gardé par le bot : le rôle du staff à prévenir voyage dans
//  les boutons, et les tickets sont les fils du salon, gardés par Discord.
// ─────────────────────────────────────────────────────────────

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
  ChannelType,
} = require('discord.js');
const config = require('../config');
const { attente } = require('../utils/hasard');
const { E } = require('../utils/emojis');
const { brut } = require('../utils/texte');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const UNE_SEMAINE = 10080;
const GRIS = 0x5c6b62;

/** Les motifs : un bouton chacun. `fil` : l'émoji du nom du fil (Discord n'y montre que les émojis standards). */
const TYPES = {
  aide: { bouton: 'Aide', fil: '🛠️', resume: 'Un problème ou une question', accueil: "Un membre de l'équipe te répond ici dès que possible." },
  signalement: { bouton: 'Signalement', fil: '🚨', resume: 'Signaler un membre ou un message', accueil: 'Ton signalement reste entre toi et le staff. Ajoute une capture si tu en as une.' },
  partenariat: { bouton: 'Partenariat', fil: '🤝', resume: 'Proposer un partenariat', accueil: "Envoie ici la pub de ton serveur : l'équipe la relit et te répond." },
  autre: { bouton: 'Autre', fil: '💬', resume: 'Toute autre demande', accueil: "Un membre de l'équipe te répond ici dès que possible." },
};

/** Ce que le bot doit pouvoir faire dans le salon du panneau */
const BESOIN = [
  PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks,
  PermissionFlagsBits.CreatePrivateThreads, PermissionFlagsBits.SendMessagesInThreads, PermissionFlagsBits.ManageThreads,
].filter(Boolean);
const BESOIN_EN_CLAIR = '« Voir le salon », « Envoyer des messages », « Intégrer des liens », « Créer des fils privés », « Envoyer des messages dans les fils » et « Gérer les fils »';

/* ═══════════ /ticket ═══════════ */
const data = new SlashCommandBuilder()
  .setName('ticket')
  .setDescription('🎫・Pose le panneau des tickets : un fil privé entre un membre et le staff')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addRoleOption((o) => o.setName('staff').setDescription('Le rôle du staff, prévenu à chaque ticket (facultatif)'));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  // Les fils privés n'existent que dans les salons de texte (pas dans les salons d'annonces)
  if (!salon || salon.type !== ChannelType.GuildText || !salon.threads) {
    await refuser(interaction, 'Lance cette commande dans un salon de texte : celui qui portera le panneau des tickets.');
    return;
  }
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    await refuser(interaction, 'Il te faut « Gérer le serveur » pour poser ce panneau.');
    return;
  }
  if (!interaction.appPermissions?.has(BESOIN)) {
    await refuser(interaction, `Il me faut ici : ${BESOIN_EN_CLAIR}.`);
    return;
  }
  const staff = interaction.options.getRole('staff');
  if (staff && staff.id === interaction.guild.id) {
    await refuser(interaction, '@everyone ne peut pas être le rôle du staff. Choisis le rôle de ton équipe, ou aucun.');
    return;
  }
  const embed = new EmbedBuilder()
    .setColor(config.couleur)
    .setDescription(
      [
        "## 🎫 Besoin de l'équipe ?",
        "> Clique sur le bouton qui correspond : un fil privé s'ouvre entre toi et l'équipe.",
        '​',
        ...Object.values(TYPES).map((t) => `> ${t.fil} **${t.bouton}** · ${t.resume}`),
        '​',
        "> Un ticket par demande, et un peu de patience : l'équipe est bénévole.",
      ].join('\n'),
    );
  const rangee = new ActionRowBuilder().addComponents(
    Object.entries(TYPES).map(([cle, t]) =>
      new ButtonBuilder().setCustomId(`ticket:o:${cle}:${staff ? staff.id : '0'}`).setLabel(t.bouton).setEmoji(t.fil).setStyle(cle === 'signalement' ? ButtonStyle.Danger : ButtonStyle.Secondary)),
  );
  await patienterEnPrive(interaction);
  try {
    await salon.send({ embeds: [embed], components: [rangee] });
    // Un rôle n'est prévenu, et ajouté au fil privé, que si le bot a le droit de le mentionner
    let suite = "> Sans rôle choisi, personne n'est prévenu : ton équipe retrouve les tickets dans la liste des fils du salon, si elle a « Gérer les fils ».";
    if (staff) {
      const nom = `**${brut(staff.name.slice(0, 40))}**`;
      const mentionnable = staff.mentionable || interaction.appPermissions.has(PermissionFlagsBits.MentionEveryone);
      suite = mentionnable
        ? `> Le rôle ${nom} est prévenu à chaque ticket, et ajouté au fil.`
        : `> ${E('non')} Le rôle ${nom} n'est pas mentionnable : il ne sera ni prévenu, ni ajouté aux fils. Dans Paramètres du serveur > Rôles > ${nom}, coche « Autoriser tout le monde à @mentionner ce rôle » : le panneau marchera sans rien refaire.`;
    }
    await direEnPrive(
      interaction,
      `${E('ok')} Panneau des tickets posé.\n> Chaque ticket est un fil privé de ce salon : seuls le membre, le staff prévenu et les personnes qui ont « Gérer les fils » le voient.\n${suite}`,
    );
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
  }
}

/** Le nom du fil d'un ticket : son motif et le pseudo du membre (un pseudo Discord est unique) */
const nomDuFil = (type, utilisateur) => `${TYPES[type].fil} ${TYPES[type].bouton} · ${utilisateur.username}`.slice(0, 100);

/* Le clic sur un bouton du panneau : « ticket:o:<motif>:<rôle> » ; sur « Fermer » : « ticket:f:<membre>:<rôle> » */
async function clic(interaction, [action, a, b]) {
  if (horsServeur(interaction)) return;
  if (action === 'f') {
    await fermer(interaction, a, b);
    return;
  }
  if (!TYPES[a]) {
    await refuser(interaction, "Ce bouton n'est plus pris en charge. Demande au staff de reposer le panneau avec `/ticket`.");
    return;
  }
  const demande = new TextInputBuilder()
    .setCustomId('demande')
    .setLabel('Explique ta demande')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(10)
    .setMaxLength(1000)
    .setPlaceholder('Ce qui se passe, depuis quand, avec qui…');
  await interaction.showModal(
    new ModalBuilder().setCustomId(`ticketform:${a}:${b || '0'}`).setTitle(`Ticket : ${TYPES[a].bouton}`).addComponents(new ActionRowBuilder().addComponents(demande)),
  );
}

/* Le formulaire envoyé : « ticketform:<motif>:<rôle> » ➜ le fil privé */
async function ouvrir(interaction, [type, roleId]) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  if (!TYPES[type] || !salon?.threads) {
    await refuser(interaction, "Ce ticket ne peut pas être ouvert ici. Demande au staff de reposer le panneau avec `/ticket`.");
    return;
  }
  if (!interaction.appPermissions?.has(BESOIN)) {
    await refuser(interaction, 'Je ne peux plus ouvrir de ticket ici : il me manque une permission. Préviens le staff.');
    return;
  }
  const secondes = attente(interaction.user.id, 'ticket', 30000);
  if (secondes) {
    await refuser(interaction, `Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  await patienterEnPrive(interaction);
  try {
    // Un seul ticket ouvert par motif et par membre : son fil est reconnu à son nom
    const nom = nomDuFil(type, interaction.user);
    const actifs = await salon.threads.fetchActive().catch(() => null);
    const deja = actifs?.threads?.find((fil) => fil.name === nom && !fil.locked && !fil.archived);
    if (deja) {
      await direEnPrive(interaction, `Tu as déjà un ticket ouvert pour ce motif : <#${deja.id}>. Écris dedans, l'équipe le lira.`);
      return;
    }
    const fil = await salon.threads.create({
      name: nom,
      type: ChannelType.PrivateThread,
      invitable: false,
      autoArchiveDuration: UNE_SEMAINE,
      reason: `Ticket de ${interaction.user.username}`,
    });
    await fil.members.add(interaction.user.id);

    const role = roleId && roleId !== '0' ? interaction.guild.roles.cache.get(roleId) : null;
    const texte = (interaction.fields.getTextInputValue('demande') || '').trim().slice(0, 1000);
    const embed = new EmbedBuilder()
      .setColor(config.couleur)
      .setDescription(
        [
          `## ${TYPES[type].fil} Ticket : ${TYPES[type].bouton}`,
          `> Ouvert par <@${interaction.user.id}>`,
          `> ${TYPES[type].accueil}`,
          '​',
          '**Sa demande**',
          // Affichée dans un bloc : rien n'y est interprété, ni lien déguisé ni mention
          `\`\`\`\n${texte.replace(/`/g, 'ˋ')}\n\`\`\``,
        ].join('\n'),
      );
    const fermeture = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`ticket:f:${interaction.user.id}:${role ? role.id : '0'}`).setLabel('Fermer le ticket').setEmoji(E('cadenas')).setStyle(ButtonStyle.Secondary),
    );
    // Le membre est prévenu, et le rôle du staff s'il y en a un : mentionné dans un fil privé, ses membres y sont ajoutés
    await fil.send({
      content: `<@${interaction.user.id}>${role ? ` <@&${role.id}>` : ''}`,
      embeds: [embed],
      components: [fermeture],
      allowedMentions: { users: [interaction.user.id], roles: role ? [role.id] : [] },
    });
    await direEnPrive(interaction, `${E('ok')} Ton ticket est ouvert : <#${fil.id}>`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le ticket n'a pas pu être ouvert. Préviens le staff."));
  }
}

/** Fermer : l'auteur du ticket, le rôle du staff, ou qui peut gérer les fils ou les messages */
async function fermer(interaction, auteurId, roleId) {
  // Un fil que le bot n'a plus en mémoire (rouvert après un redémarrage) est redemandé à Discord
  const fil = interaction.channel ?? (await interaction.client.channels.fetch(interaction.channelId).catch(() => null));
  if (!fil?.isThread?.()) {
    await refuser(interaction, 'Ce bouton ferme un ticket : il ne marche que dans son fil.');
    return;
  }
  const membre = interaction.member;
  const duStaff = interaction.memberPermissions.any([PermissionFlagsBits.ManageThreads, PermissionFlagsBits.ManageMessages]) || (roleId && roleId !== '0' && membre.roles.cache.has(roleId));
  if (membre.id !== auteurId && !duStaff) {
    await refuser(interaction, "Seuls l'auteur du ticket et le staff peuvent le fermer.");
    return;
  }
  try {
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(GRIS).setDescription(`## ${E('cadenas')} Ticket fermé\n> Fermé par <@${membre.id}>. Ce fil est verrouillé et rangé.`)],
    });
    // Verrouillé puis archivé : plus personne n'y écrit, et il quitte la liste des fils actifs
    await fil.setLocked(true, `Ticket fermé par ${interaction.user.username}`);
    await fil.setArchived(true, `Ticket fermé par ${interaction.user.username}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le ticket n'a pas pu être fermé : il me faut « Gérer les fils »."));
  }
}

module.exports = {
  commandes: [{ data, execute }],
  composants: { ticket: clic, ticketform: ouvrir },
  TYPES,
  nomDuFil,
};
