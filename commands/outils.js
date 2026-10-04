// ─────────────────────────────────────────────────────────────
//  outils.js — /reglement : le règlement, avec un bouton pour l'accepter
//
//  Le staff écrit les règles dans un formulaire ; le bot les poste dans le
//  salon. Si un rôle est choisi, un bouton « J'accepte le règlement » le
//  donne à qui clique (il ne le reprend jamais).
//
//  Rien n'est gardé : le rôle est inscrit dans le bouton (« regle:<rôle> »),
//  comme pour un panneau de rôles.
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
} = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { empechement } = require('../utils/salons');
const { refusDuRole } = require('./roles');
const { patienterEnPrive, accuserLeClic, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const reglement = {
  data: new SlashCommandBuilder()
    .setName('reglement')
    .setDescription('📜・Poste le règlement ici, avec un bouton pour l\'accepter')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addRoleOption((o) => o.setName('role').setDescription('Le rôle donné à qui accepte le règlement (facultatif)')),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const salon = interaction.channel;
    if (!salon) {
      await refuser(interaction, 'Lance cette commande dans le salon du règlement.');
      return;
    }
    const role = interaction.options.getRole('role');
    const probleme = empechement(interaction, salon, PermissionFlagsBits.ManageMessages, 'Gérer les messages') || refusPourCeRole(interaction, role);
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    const champ = (id, label, style, max, obligatoire, valeur, exemple) => {
      const entree = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(obligatoire).setMaxLength(max);
      if (valeur) entree.setValue(valeur);
      if (exemple) entree.setPlaceholder(exemple);
      return new ActionRowBuilder().addComponents(entree);
    };
    await interaction.showModal(
      new ModalBuilder().setCustomId(`reglement:${salon.id}:${role ? role.id : '0'}`).setTitle('Le règlement du serveur').addComponents(
        champ('titre', 'Titre', TextInputStyle.Short, 100, false, 'Règlement du serveur'),
        champ('texte', 'Les règles', TextInputStyle.Paragraph, 3800, true, '', '1. Reste respectueux.\n2. Pas de spam ni de pub.\n3. …'),
      ),
    );
  },
};

/** Pourquoi ce rôle ne peut pas être donné par le bouton du règlement ('' s'il peut l'être, ou s'il n'y en a pas) */
function refusPourCeRole(interaction, role) {
  if (!role) return '';
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles)) return 'Il te faut « Gérer les rôles » pour qu\'un bouton donne un rôle.';
  if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return 'Il me manque la permission « Gérer les rôles ». Ajoute-la à mon rôle, puis recommence.';
  const raison = refusDuRole(role, interaction.member);
  return raison ? `Je ne peux pas donner **${role.name.slice(0, 40)}** : ${raison}.` : '';
}

/* Le formulaire envoyé : « reglement:<salon>:<rôle> » */
async function reglementEnvoye(interaction, [salonId, roleId]) {
  if (horsServeur(interaction)) return;
  await patienterEnPrive(interaction);
  const salon = interaction.guild.channels.cache.get(salonId);
  if (!salon?.isTextBased?.()) {
    await refuser(interaction, "Ce salon n'existe plus.");
    return;
  }
  const role = roleId !== '0' ? interaction.guild.roles.cache.get(roleId) : null;
  const probleme = empechement(interaction, salon, PermissionFlagsBits.ManageMessages, 'Gérer les messages') || refusPourCeRole(interaction, role);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const titre = (interaction.fields.getTextInputValue('titre') || '').trim() || 'Règlement du serveur';
  const texte = (interaction.fields.getTextInputValue('texte') || '').trim();
  if (!texte) {
    await refuser(interaction, 'Écris les règles dans le formulaire.');
    return;
  }
  const embed = new EmbedBuilder().setColor(config.couleur).setTitle(`📜 ${titre}`.slice(0, 256)).setDescription(texte);
  const rangees = role
    ? [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`regle:${role.id}`).setLabel("J'accepte le règlement").setStyle(ButtonStyle.Success).setEmoji(E('ok')),
    )]
    : [];
  try {
    const message = await salon.send({ embeds: [embed], components: rangees });
    await direEnPrive(
      interaction,
      `${E('ok')} Règlement posté : ${message.url}\n` +
        (role ? `Le bouton donne le rôle ${role.name.slice(0, 40)} à qui accepte.\n` : '') +
        "Pour changer son texte : clic droit dessus > Applications > Modifier l'embed.",
    );
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le règlement n'a pas pu être posté."));
  }
}

/* Le bouton « J'accepte le règlement » : « regle:<rôle> ». Il donne le rôle, il ne le reprend jamais. */
async function accepter(interaction, [roleId]) {
  if (horsServeur(interaction)) return;
  const role = interaction.guild.roles.cache.get(roleId);
  if (!role) {
    await refuser(interaction, "Le rôle de ce règlement n'existe plus. Préviens le staff.");
    return;
  }
  // Le contrôle est refait à chaque clic : un rôle devenu dangereux n'est plus donné
  const raison = refusDuRole(role);
  if (raison) {
    await refuser(interaction, `Je ne peux pas donner **${role.name.slice(0, 40)}** : ${raison}. Préviens le staff.`);
    return;
  }
  if (interaction.member.roles.cache.has(role.id)) {
    await direEnPrive(interaction, `${E('ok')} Tu as déjà accepté le règlement.`);
    return;
  }
  await accuserLeClic(interaction);
  try {
    await interaction.member.roles.add(role.id, 'Règlement accepté');
    await direEnPrive(interaction, `${E('ok')} Merci ! Tu as accepté le règlement, bienvenue sur le serveur.`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le rôle n'a pas pu être donné."));
  }
}

module.exports = {
  commandes: [reglement],
  composants: { reglement: reglementEnvoye, regle: accepter },
};
