// ─────────────────────────────────────────────────────────────
//  roles.js — /roles panneau : des rôles en libre-service
//
//  Le staff pose un panneau ; chaque membre prend ou rend un rôle d'un
//  clic. Rien n'est gardé par le bot : l'identifiant du rôle est inscrit
//  dans le bouton (« role:p:123… »), et c'est Discord qui garde le message.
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

const MAX_ROLES = 10; // un menu déroulant en accepte 25, deux rangées de boutons suffisent à la plupart des serveurs
const RAISON = 'Panneau de rôles';

/** Les permissions qu'un panneau en libre-service ne doit jamais distribuer */
const POUVOIRS = [
  'Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'KickMembers', 'BanMembers',
  'ManageMessages', 'MentionEveryone', 'ManageWebhooks', 'ManageGuildExpressions', 'ManageEmojisAndStickers',
  'ModerateMembers', 'ManageThreads', 'ManageNicknames', 'ViewAuditLog', 'MuteMembers', 'DeafenMembers',
  'MoveMembers', 'ManageEvents',
].map((nom) => PermissionFlagsBits[nom]).filter(Boolean);

/**
 * Pourquoi ce rôle ne peut pas être distribué par un panneau ('' s'il peut l'être).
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

const couleurDe = (texte) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(texte || '').trim());
  return m ? parseInt(m[1], 16) : null;
};

/* ═══════════ /roles panneau ═══════════ */
const data = new SlashCommandBuilder()
  .setName('roles')
  .setDescription('Des rôles que les membres prennent eux-mêmes')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addSubcommand((sous) => {
    sous
      .setName('panneau')
      .setDescription('Pose un panneau : chacun prend ou rend un rôle d\'un clic')
      .addStringOption((o) => o.setName('titre').setDescription('Le titre du panneau').setRequired(true).setMaxLength(100))
      .addRoleOption((o) => o.setName('role1').setDescription('Le premier rôle proposé').setRequired(true));
    for (let i = 2; i <= MAX_ROLES; i++) {
      sous.addRoleOption((o) => o.setName(`role${i}`).setDescription(`Rôle n° ${i} (facultatif)`));
    }
    return sous
      .addStringOption((o) => o.setName('texte').setDescription('Le texte sous le titre (facultatif)').setMaxLength(1000))
      .addStringOption((o) =>
        o.setName('mode').setDescription('Combien de rôles du panneau un membre peut avoir').addChoices(
          { name: 'Plusieurs rôles à la fois', value: 'p' },
          { name: 'Un seul rôle à la fois', value: 'u' },
        ))
      .addStringOption((o) =>
        o.setName('forme').setDescription('Des boutons, ou un menu déroulant').addChoices(
          { name: 'Boutons', value: 'boutons' },
          { name: 'Menu déroulant', value: 'menu' },
        ))
      .addStringOption((o) => o.setName('couleur').setDescription('La couleur du panneau, par exemple #70af5c').setMaxLength(7));
  });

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

  // Les rôles choisis, sans doublon, chacun contrôlé
  const roles = [];
  const refuses = [];
  for (let i = 1; i <= MAX_ROLES; i++) {
    const role = options.getRole(`role${i}`);
    if (!role || roles.some((r) => r.id === role.id)) continue;
    const raison = refusDuRole(role, auteur);
    if (raison) refuses.push(`**${role.name}** : ${raison}.`);
    else roles.push(role);
  }
  if (!roles.length) {
    await refuser(interaction, `Aucun de ces rôles ne peut aller dans un panneau.\n${refuses.join('\n')}`);
    return;
  }

  const salon = interaction.channel;
  const ecrire = salon?.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages;
  if (!salon || !interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, ecrire, PermissionFlagsBits.EmbedLinks])) {
    await refuser(interaction, 'Je ne peux pas écrire ici. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens » dans ce salon.');
    return;
  }

  const mode = options.getString('mode') === 'u' ? 'u' : 'p';
  const enMenu = options.getString('forme') === 'menu';
  const texte = options.getString('texte')
    || (enMenu
      ? (mode === 'u' ? 'Choisis ton rôle dans le menu : un seul à la fois.' : 'Choisis tes rôles dans le menu. Choisis-en un de nouveau pour le rendre.')
      : (mode === 'u' ? 'Clique pour prendre un rôle : un seul à la fois. Clique de nouveau pour le rendre.' : 'Clique sur un bouton pour prendre le rôle. Clique de nouveau pour le rendre.'));
  const embed = new EmbedBuilder()
    .setColor(couleurDe(options.getString('couleur')) ?? config.couleur)
    .setTitle(options.getString('titre'))
    .setDescription(texte);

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
  const note = refuses.length ? `\nLaissés de côté :\n${refuses.join('\n')}` : '';
  await direEnPrive(interaction, `${E('ok')} Panneau posé avec ${roles.length} rôle${roles.length > 1 ? 's' : ''}.${note}\nPour le retirer : supprime simplement le message.`);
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
