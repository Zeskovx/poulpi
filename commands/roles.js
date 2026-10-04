// ─────────────────────────────────────────────────────────────
//  roles.js — /roles : des rôles en libre-service
//
//  Le staff pose un panneau ; chaque membre prend ou rend un rôle d'un
//  clic. La commande tient en deux champs : un titre, et les rôles, qu'on
//  mentionne à la suite (« @Rouge @Bleu @Vert »).
//
//  Rien n'est gardé par le bot : l'identifiant du rôle est inscrit dans le
//  bouton (« role:p:123… »), et c'est Discord qui garde le message.
//
//  Garde-fous d'un bot public : un panneau ne distribue jamais un rôle qui
//  donne des pouvoirs (administration, modération), ni un rôle placé plus
//  haut que celui de la personne qui crée le panneau. Le contrôle est
//  refait à CHAQUE clic : un rôle devenu dangereux après coup n'est plus
//  donné.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { patienterEnPrive, accuserLeClic, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const MAX_ROLES = 20; // quatre rangées de cinq boutons, ou un menu déroulant
const RAISON = 'Panneau de rôles';

/** Les permissions qu'un panneau en libre-service ne doit jamais distribuer */
const POUVOIRS = [
  'Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'KickMembers', 'BanMembers',
  'ManageMessages', 'MentionEveryone', 'ManageWebhooks', 'ManageGuildExpressions', 'ManageEmojisAndStickers',
  'ModerateMembers', 'ManageThreads', 'ManageNicknames', 'ViewAuditLog', 'MuteMembers', 'DeafenMembers',
  'MoveMembers', 'ManageEvents',
].map((nom) => PermissionFlagsBits[nom]).filter(Boolean);

/**
 * Pourquoi ce rôle ne peut pas être distribué par le bot ('' s'il peut l'être).
 * @param {import('discord.js').Role} role
 * @param {import('discord.js').GuildMember} [auteur] - à la création : la personne qui pose le panneau
 */
function refusDuRole(role, auteur) {
  if (role.id === role.guild.id) return "@everyone n'est pas un rôle qu'on distribue";
  if (role.managed) return 'il est géré par une application (bot, boost du serveur)';
  if (role.permissions.any(POUVOIRS)) return 'il donne des pouvoirs de modération ou de gestion, et un panneau le donnerait à tout le monde';
  if (!role.editable) return "il est placé au-dessus de mon rôle (ou je n'ai pas « Gérer les rôles ») : monte mon rôle au-dessus dans Paramètres du serveur > Rôles";
  if (auteur && auteur.id !== role.guild.ownerId && auteur.roles.highest.comparePositionTo(role) <= 0) return "il est au niveau de ton rôle le plus haut, ou au-dessus";
  return '';
}

/** Les rôles proposés par un panneau, lus dans ses boutons ou son menu */
function rolesDuPanneau(message) {
  const ids = [];
  for (const rangee of message?.components || []) {
    for (const composant of rangee.components || []) {
      const id = composant.customId || '';
      if (id.startsWith('role:')) ids.push(id.split(':')[2]);
      else if (id.startsWith('rolemenu:')) for (const option of composant.options || []) ids.push(option.value);
    }
  }
  return ids.filter(Boolean);
}

/** Les refus, sans dépasser la longueur d'un message : les premiers, puis le compte des autres */
function listeDesRefus(refuses, max = 5) {
  const lignes = refuses.slice(0, max);
  const reste = refuses.length - lignes.length;
  if (reste > 0) lignes.push(`… et ${reste} autre${reste > 1 ? 's' : ''}.`);
  return lignes.join('\n');
}

/* ═══════════ /roles ═══════════ */
const data = new SlashCommandBuilder()
  .setName('roles')
  .setDescription('🎨・Pose un panneau : chacun prend ou rend un rôle d\'un clic')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addStringOption((o) => o.setName('titre').setDescription('Le titre du panneau').setRequired(true).setMaxLength(100))
  .addStringOption((o) => o.setName('roles').setDescription('Les rôles à proposer, mentionnés à la suite : @Rouge @Bleu @Vert').setRequired(true).setMaxLength(1000))
  .addStringOption((o) => o.setName('type').setDescription('Combien de rôles chacun peut prendre (par défaut : plusieurs)').addChoices({ name: 'Plusieurs rôles à la fois', value: 'plusieurs' }, { name: 'Un seul rôle à la fois', value: 'un' }))
  .addStringOption((o) => o.setName('forme').setDescription('Des boutons ou un menu déroulant (par défaut : des boutons)').addChoices({ name: 'Des boutons', value: 'boutons' }, { name: 'Un menu déroulant', value: 'menu' }));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const { guild, member: auteur, options } = interaction;
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles)) {
    await refuser(interaction, 'Il faut la permission « Gérer les rôles » pour poser un panneau.');
    return;
  }
  if (!guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await refuser(interaction, 'Il me manque la permission « Gérer les rôles ». Ajoute-la à mon rôle, puis recommence.');
    return;
  }

  // Les rôles mentionnés, dans l'ordre, sans doublon, chacun contrôlé
  const mentionnes = [...new Set([...options.getString('roles').matchAll(/<@&(\d{17,20})>/g)].map((m) => m[1]))];
  if (!mentionnes.length) {
    await refuser(interaction, 'Écris les rôles en les mentionnant, à la suite : `@Rouge @Bleu @Vert`. Tape `@` puis choisis chaque rôle dans la liste.');
    return;
  }
  const roles = [];
  const refuses = [];
  for (const id of mentionnes) {
    const role = guild.roles.cache.get(id);
    if (!role) continue;
    const raison = refusDuRole(role, auteur);
    const nom = role.name.slice(0, 40);
    if (raison) refuses.push(`**${nom}** : ${raison}.`);
    else if (roles.length < MAX_ROLES) roles.push(role);
    else refuses.push(`**${nom}** : un panneau porte ${MAX_ROLES} rôles au plus.`);
  }
  if (!roles.length) {
    await refuser(interaction, `Aucun de ces rôles ne peut aller dans un panneau.\n${listeDesRefus(refuses)}`);
    return;
  }

  const salon = interaction.channel;
  const ecrire = salon?.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages;
  if (!salon || !interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, ecrire, PermissionFlagsBits.EmbedLinks])) {
    await refuser(interaction, 'Je ne peux pas écrire ici. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens » dans ce salon.');
    return;
  }

  const mode = options.getString('type') === 'un' ? 'u' : 'p';
  const enMenu = options.getString('forme') === 'menu';
  const consigne = enMenu
    ? (mode === 'u' ? 'Choisis ton rôle dans le menu : un seul à la fois.' : 'Choisis tes rôles dans le menu. Choisis-en un de nouveau pour le rendre.')
    : (mode === 'u' ? 'Clique pour prendre un rôle : un seul à la fois. Clique de nouveau pour le rendre.' : 'Clique sur un bouton pour prendre le rôle. Clique de nouveau pour le rendre.');
  // Les rôles s'affichent dans leur couleur ; le texte se change ensuite par clic droit > Modifier l'embed
  const embed = new EmbedBuilder()
    .setColor(config.couleur)
    .setTitle(options.getString('titre'))
    .setDescription(`${consigne}\n\n${roles.map((role) => `<@&${role.id}>`).join('\n')}`);

  const rangees = [];
  if (enMenu) {
    rangees.push(new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`rolemenu:${mode}`)
        .setPlaceholder(mode === 'u' ? 'Choisis ton rôle' : 'Choisis tes rôles')
        .setMinValues(0)
        .setMaxValues(mode === 'u' ? 1 : roles.length)
        .addOptions(roles.map((role) => ({ label: role.name.slice(0, 100), value: role.id }))),
    ));
  } else {
    for (let i = 0; i < roles.length; i += 5) {
      rangees.push(new ActionRowBuilder().addComponents(
        roles.slice(i, i + 5).map((role) =>
          new ButtonBuilder().setCustomId(`role:${mode}:${role.id}`).setLabel(role.name.slice(0, 80)).setStyle(ButtonStyle.Secondary)),
      ));
    }
  }

  await patienterEnPrive(interaction);
  try {
    await salon.send({ embeds: [embed], components: rangees });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
    return;
  }
  const note = refuses.length ? `\nLaissés de côté :\n${listeDesRefus(refuses)}` : '';
  await direEnPrive(interaction, `${E('ok')} Panneau posé avec ${roles.length} rôle${roles.length > 1 ? 's' : ''}.${note}\nPour changer son texte : clic droit dessus > Applications > Modifier l'embed. Pour le retirer : supprime le message.`);
}

/* ═══════════ Le clic sur un bouton : « role:<mode>:<identifiant du rôle> » ═══════════ */
async function clicRole(interaction, [mode, roleId]) {
  if (horsServeur(interaction)) return;
  const role = interaction.guild.roles.cache.get(roleId);
  if (!role) {
    await refuser(interaction, "Ce rôle n'existe plus. Préviens le staff : le panneau est à refaire.");
    return;
  }
  const raison = refusDuRole(role);
  if (raison) {
    await refuser(interaction, `Je ne peux pas donner **${role.name}** : ${raison}. Préviens le staff.`);
    return;
  }
  await accuserLeClic(interaction);
  const membre = interaction.member;
  try {
    if (membre.roles.cache.has(role.id)) {
      await membre.roles.remove(role.id, RAISON);
      await direEnPrive(interaction, `Rôle **${role.name}** retiré.`);
      return;
    }
    // Un seul rôle à la fois : les autres rôles du panneau sont rendus
    const rendus = [];
    if (mode === 'u') {
      for (const id of rolesDuPanneau(interaction.message)) {
        const autre = interaction.guild.roles.cache.get(id);
        if (!autre || id === role.id || !membre.roles.cache.has(id) || refusDuRole(autre)) continue;
        await membre.roles.remove(id, RAISON);
        rendus.push(autre.name);
      }
    }
    await membre.roles.add(role.id, RAISON);
    await direEnPrive(interaction, `${E('ok')} Rôle **${role.name}** ajouté.${rendus.length ? ` Rendu : ${rendus.join(', ')}.` : ''}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le rôle n'a pas pu être changé."));
  }
}

/* ═══════════ Le choix dans un menu : « rolemenu:<mode> » ═══════════ */
async function choixMenu(interaction, [mode]) {
  if (horsServeur(interaction)) return;
  // Le message est renvoyé tel quel : c'est ce qui vide le menu chez le membre.
  // Sans cela, son choix resterait coché et le prochain clic ferait basculer les mêmes rôles.
  await interaction.update({ components: interaction.message.components });
  const membre = interaction.member;
  const choisis = new Set(interaction.values);
  const proposes = (interaction.component?.options || []).map((option) => option.value);
  const ajoutes = [];
  const rendus = [];
  const bloques = [];
  try {
    for (const id of proposes) {
      const role = interaction.guild.roles.cache.get(id);
      if (!role) continue;
      const a = membre.roles.cache.has(id);
      // Plusieurs rôles : chaque rôle choisi bascule. Un seul : le rôle choisi reste, les autres sont rendus.
      const veut = mode === 'u' ? choisis.has(id) : (choisis.has(id) ? !a : a);
      if (veut === a) continue;
      if (refusDuRole(role)) { bloques.push(role.name); continue; }
      if (veut) { await membre.roles.add(id, RAISON); ajoutes.push(role.name); }
      else { await membre.roles.remove(id, RAISON); rendus.push(role.name); }
    }
  } catch (e) {
    await refuser(interaction, expliquer(e, "Tes rôles n'ont pas pu être changés."));
    return;
  }
  const lignes = [];
  if (ajoutes.length) lignes.push(`${E('ok')} Ajouté : **${ajoutes.join('**, **')}**.`);
  if (rendus.length) lignes.push(`Rendu : **${rendus.join('**, **')}**.`);
  if (bloques.length) lignes.push(`Je ne peux pas toucher à : ${bloques.join(', ')}. Préviens le staff.`);
  await direEnPrive(interaction, lignes.join('\n') || "Rien n'a changé.");
}

module.exports = {
  commandes: [{ data, execute }],
  composants: { role: clicRole, rolemenu: choixMenu },
  refusDuRole,
  rolesDuPanneau,
  POUVOIRS,
};
