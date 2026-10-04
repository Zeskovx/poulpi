// ─────────────────────────────────────────────────────────────
//  partenariat.js — /partenariat : annoncer un nouveau partenaire
//
//  La commande ouvre un formulaire où l'on colle la pub du partenaire.
//  Le bot la publie TELLE QUELLE (c'est la pub du partenaire, il n'y
//  change rien et elle ne notifie personne), puis poste le remerciement,
//  avec le rôle à prévenir si on l'a choisi. Le représentant peut recevoir
//  un rôle « partenaire ».
//
//  Rien n'est gardé : les choix de la commande voyagent dans l'identifiant
//  du formulaire.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { refusDuRole } = require('./roles');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

// Un message Discord fait 2000 caractères au plus, et la pub est publiée telle quelle
const PUB_MAX = 1900;
const SALONS_TEXTE = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const data = new SlashCommandBuilder()
  .setName('partenariat')
  .setDescription('Annonce un nouveau partenaire, avec sa pub')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addUserOption((o) => o.setName('representant').setDescription('Le représentant du serveur partenaire (facultatif)'))
  .addChannelOption((o) => o.setName('salon').setDescription('Où publier (par défaut : ici)').addChannelTypes(...SALONS_TEXTE))
  .addRoleOption((o) => o.setName('mention').setDescription('Le rôle à prévenir des nouveaux partenaires (facultatif)'))
  .addRoleOption((o) => o.setName('role').setDescription('Le rôle « partenaire » à donner au représentant (facultatif)'));

const droitDEcrire = (salon) => (salon.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages);

/** Ce qui empêche de publier dans ce salon ('' si tout va bien) */
function controle(interaction, salon) {
  if (!salon.permissionsFor(interaction.member)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageMessages])) return `Il te faut « Gérer les messages » dans ${salon}.`;
  if (!salon.permissionsFor(interaction.guild.members.me)?.has([PermissionFlagsBits.ViewChannel, droitDEcrire(salon), PermissionFlagsBits.EmbedLinks])) {
    return `Je ne peux pas écrire dans ${salon}. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».`;
  }
  return '';
}

async function execute(interaction) {
  if (horsServeur(interaction)) return;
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
  const membre = interaction.options.getUser('representant');
  const mention = interaction.options.getRole('mention');
  const role = interaction.options.getRole('role');
  const champ = new TextInputBuilder()
    .setCustomId('pub')
    .setLabel('La pub du partenaire (publiée telle quelle)')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setMaxLength(PUB_MAX)
    .setPlaceholder('Colle ici sa pub : nom, description, lien d\'invitation… (vide : juste le remerciement)');
  await interaction.showModal(
    new ModalBuilder()
      .setCustomId(`partenariat:${salon.id}:${membre ? membre.id : '0'}:${mention ? mention.id : '0'}:${role ? role.id : '0'}`)
      .setTitle('Nouveau partenaire')
      .addComponents(new ActionRowBuilder().addComponents(champ)),
  );
}

/* Le formulaire envoyé : « partenariat:<salon>:<représentant>:<rôle à prévenir>:<rôle à donner> » */
async function publier(interaction, [salonId, membreId, mentionId, roleId]) {
  if (horsServeur(interaction)) return;
  await patienterEnPrive(interaction);
  const { guild } = interaction;
  const salon = guild.channels.cache.get(salonId);
  if (!salon?.isTextBased?.()) {
    await refuser(interaction, "Ce salon n'existe plus.");
    return;
  }
  const probleme = controle(interaction, salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const texte = (interaction.fields.getTextInputValue('pub') || '').trim();
  const representant = membreId !== '0' ? membreId : null;
  const notes = [];

  try {
    // 1. La pub, seule et sans notifier personne : c'est celle du partenaire
    if (texte) await salon.send({ content: texte, allowedMentions: { parse: [] } });

    // 2. Le remerciement, avec le rôle à prévenir
    const merci = representant
      ? `> Un grand merci à <@${representant}> pour ce partenariat.\n> Passe faire un tour sur son serveur, ça fait toujours plaisir.`
      : '> Un grand merci à nos nouveaux partenaires.\n> Passe faire un tour sur leur serveur, ça fait toujours plaisir.';
    const envoi = {
      embeds: [new EmbedBuilder().setColor(config.couleurOk).setDescription(`## ${E('partenaire')} Nouveau partenaire !\n${merci}`)],
      allowedMentions: { parse: [], users: representant ? [representant] : [] },
    };
    const mention = mentionId !== '0' ? guild.roles.cache.get(mentionId) : null;
    if (mention) {
      const peutPrevenir = salon.permissionsFor(interaction.member)?.has(PermissionFlagsBits.MentionEveryone);
      if (mention.id === guild.id) {
        if (peutPrevenir) { envoi.content = '@everyone'; envoi.allowedMentions.parse = ['everyone']; } else notes.push('Sans mention : il te faut « Mentionner @everyone » pour prévenir tout le monde.');
      } else if (peutPrevenir || mention.mentionable) {
        envoi.content = `<@&${mention.id}>`;
        envoi.allowedMentions.roles = [mention.id];
      } else notes.push(`Sans mention : le rôle ${mention.name} n'est pas mentionnable par toi.`);
    }
    const annonce = await salon.send(envoi);

    // 3. Le rôle « partenaire » du représentant : jamais un rôle à pouvoirs
    const role = roleId !== '0' ? guild.roles.cache.get(roleId) : null;
    if (role && representant) {
      const raison = interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles) ? refusDuRole(role, interaction.member) : 'il te faut « Gérer les rôles » pour donner un rôle';
      if (raison) notes.push(`Rôle ${role.name} non donné : ${raison}.`);
      else {
        const membre = await guild.members.fetch(representant).catch(() => null);
        if (!membre) notes.push("Rôle non donné : le représentant n'est pas sur ce serveur.");
        else await membre.roles.add(role.id, 'Nouveau partenaire').catch(() => notes.push(`Rôle ${role.name} non donné : il me manque une permission.`));
      }
    } else if (role) notes.push('Rôle non donné : choisis un représentant pour le recevoir.');

    await direEnPrive(interaction, `${E('ok')} Partenariat annoncé : ${annonce.url}${notes.length ? `\n${notes.join('\n')}` : ''}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le partenariat n'a pas pu être publié."));
  }
}

module.exports = {
  commandes: [{ data, execute }],
  composants: { partenariat: publier },
};
