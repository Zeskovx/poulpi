// ─────────────────────────────────────────────────────────────
//  reglement.js — le règlement du serveur, avec un bouton pour l'accepter
//
//  /panel-reglement   poste le règlement dans le salon
//
//  Le texte, son titre et le rôle donné à qui l'accepte se règlent avec
//  /poulpi (« Règlement du serveur »). Si un rôle est réglé, un bouton « J'accepte le
//  règlement » le donne à qui clique (il ne le reprend jamais).
//
//  Rien n'est gardé sur les membres : le rôle est inscrit dans le bouton
//  (« regle:<rôle> »), comme pour un panneau de rôles, et c'est Discord
//  qui sait qui a ce rôle.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart } = require('../utils/encarts');
const { brut } = require('../utils/texte');
const { empechement } = require('../utils/salons');
const { refusDuRole } = require('./roles');
const { patienterEnPrive, accuserLeClic, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const TITRE = 'Règlement du serveur'; // tant que le serveur n'a pas écrit le sien

/** Le règlement, prêt à poster : son encart, et le bouton s'il donne un rôle */
function panneau(reglages, role) {
  const r = reglages.reglement;
  const embed = encart(reglages).setTitle(`${E('reglement')} ${r.titre || TITRE}`.slice(0, 256)).setDescription(r.texte.slice(0, 4000));
  const rangees = role
    ? [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`regle:${role.id}`).setLabel("J'accepte le règlement").setStyle(ButtonStyle.Success).setEmoji(E('ok')),
    )]
    : [];
  return { embeds: [embed], components: rangees };
}

const data = new SlashCommandBuilder()
  .setName('panel-reglement')
  .setDescription('📜・Poste le règlement ici, avec un bouton pour l\'accepter')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  if (!salon) {
    await refuser(interaction, 'Lance cette commande dans le salon du règlement.');
    return;
  }
  const r = interaction.reglages.reglement;
  if (!r.texte) {
    await refuser(interaction, "Le règlement n'est pas encore écrit. Écris-le d'abord avec `/poulpi` (réglage « Règlement du serveur ») : tout se fait dans un formulaire.");
    return;
  }
  const probleme = empechement(interaction, salon, PermissionFlagsBits.ManageMessages, 'Gérer les messages');
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  // Le rôle donné à l'acceptation : jamais un rôle à pouvoirs, et le bot doit pouvoir le donner
  const role = r.role ? interaction.guild.roles.cache.get(r.role) : null;
  if (r.role && !role) {
    await refuser(interaction, "Le rôle réglé pour ce règlement n'existe plus. Choisis-en un autre avec `/poulpi` (réglage « Règlement du serveur »).");
    return;
  }
  if (role) {
    const raison = interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles) ? refusDuRole(role) : 'il me manque la permission « Gérer les rôles »';
    if (raison) {
      await refuser(interaction, `Je ne peux pas donner **${brut(role.name.slice(0, 40))}** : ${raison}. Corrige cela, ou choisis un autre rôle avec \`/poulpi\` (réglage « Règlement du serveur »).`);
      return;
    }
  }
  await patienterEnPrive(interaction);
  try {
    const message = await Habillage.envoyer(salon, { ...panneau(interaction.reglages, role), allowedMentions: { parse: [] } }, { reglages: interaction.reglages, motif: 'reglement' });
    const sansImages = Habillage.manque(interaction.reglages, salon);
    await direEnPrive(
      interaction,
      `${E('ok')} Règlement posté : ${message.url}\n` +
        (role ? `Le bouton donne le rôle **${brut(role.name.slice(0, 40))}** à qui accepte.\n` : 'Sans rôle réglé, il est posté sans bouton.\n') +
        'Pour changer son texte ou son rôle : `/poulpi` (réglage « Règlement du serveur »), puis repose-le.' +
        (sansImages ? `\n${sansImages}` : ''),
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
  // Plus de commande « / » : tout se pose et se règle depuis /poulpi
  commandes: [],
  execute,
  composants: { regle: accepter },
  TITRE,
  panneau,
};
