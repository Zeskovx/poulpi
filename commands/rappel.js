// ─────────────────────────────────────────────────────────────
//  rappel.js — un rappel qui revient tout seul
//
//  /rappel heures:2            pose un rappel dans CE salon, toutes les 2 heures
//  /rappel heures:2 role:@Bump le même, en prévenant un rôle à chaque passage
//  /rappel                     montre les rappels du serveur, avec un menu pour en enlever un
//  /rappel action:…            enlève le rappel de ce salon, ou tous ceux du serveur
//
//  Un rappel s'enlève de quatre façons : l'option « action », le menu de la
//  liste, le bouton « Enlever ce rappel » de la confirmation, et le bouton
//  « Enlever tous les rappels » (qui redemande avant d'effacer).
//
//  L'exemple type : le /bump de Disboard, qui se refait toutes les 2 heures.
//  Le texte du rappel s'écrit dans un formulaire. Un seul rappel par salon :
//  relancer la commande dans le même salon le remplace.
//
//  Réservé à qui peut « Gérer le serveur ». Les rappels sont des réglages
//  du serveur (utils/reglages.js) ; les minuteries et l'envoi sont dans
//  utils/rappels.js. Rien n'est gardé sur les membres.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const Rappels = require('../utils/rappels');
const Reglages = require('../utils/reglages');
const { E } = require('../utils/emojis');
const { brut } = require('../utils/texte');
const { SALONS_TEXTE } = require('../utils/salons');
const { PRIVE, patienterEnPrive, direEnPrive, remplacer, refuser, horsServeur, expliquer } = require('../utils/reponses');

const data = new SlashCommandBuilder()
  .setName('rappel')
  .setDescription('🔔・Un rappel qui revient tout seul dans ce salon (toutes les 2 h pour Disboard, par exemple)')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addIntegerOption((o) => o.setName('heures').setDescription('Toutes les combien d\'heures (2 pour Disboard). Sans rien écrire : voir les rappels').setMinValue(1).setMaxValue(Rappels.HEURES_MAX))
  .addRoleOption((o) => o.setName('role').setDescription('Un rôle à prévenir à chaque rappel (facultatif)'))
  .addStringOption((o) => o
    .setName('action')
    .setDescription('Enlever un rappel, ou les voir (sans rien choisir : poser un rappel avec « heures »)')
    .addChoices(
      { name: 'Enlever le rappel de ce salon', value: 'enlever' },
      { name: 'Enlever tous les rappels du serveur', value: 'tout' },
      { name: 'Voir les rappels du serveur', value: 'voir' },
    ));

/** Réservé à qui peut « Gérer le serveur » : la commande, le formulaire, le menu et les boutons */
function reserve(interaction) {
  if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return false;
  refuser(interaction, 'Il te faut « Gérer le serveur » pour régler les rappels.');
  return true;
}

const horodatage = (ms, forme) => `<t:${Math.floor(ms / 1000)}:${forme}>`;

/* ─────────── Voir les rappels du serveur ─────────── */

/** La liste des rappels, un menu pour en enlever un, et un bouton pour les enlever tous */
function liste(reglages, guild, { note = '' } = {}) {
  const rappels = [...(reglages.rappels || [])];
  const lignes = rappels.map((r) => {
    const role = r.role ? guild.roles.cache.get(r.role) : null;
    // Un rappel qui suit le /bump de Disboard : son heure dépend du dernier bump
    const quand = Rappels.attendUnBump(r) ? 'attend le prochain `/bump`' : `prochain ${horodatage(r.prochain, 'R')}`;
    const cadence = Rappels.suitLeBump(r) ? `${Rappels.duree(r.heures)} après chaque \`/bump\`` : Rappels.rythme(r.heures);
    return `> <#${r.salon}> ➜ ${cadence}${role ? `, en prévenant **${brut(role.name.slice(0, 40))}**` : ''} · ${quand}`;
  });
  const texte = [
    ...(note ? [note] : []),
    `## ${E('cloche')} Les rappels de ce serveur`,
    ...(lignes.length ? lignes : ["> Aucun rappel pour l'instant."]),
    '',
    'Pour en poser un : `/poulpi` > « Poser ici… » > Rappel, dans le salon voulu (2 heures : le rythme du `/bump` de Disboard), avec un rôle à prévenir si tu veux.',
    ...(rappels.length ? ['Un seul rappel par salon : relance la commande dans le même salon pour le changer. Pour en enlever un : le menu ci-dessous.'] : []),
  ].join('\n');
  if (!rappels.length) return { content: texte, components: [], allowedMentions: { parse: [] } };
  const menu = new StringSelectMenuBuilder()
    .setCustomId('rappel:x')
    .setPlaceholder('Enlever un rappel…')
    .addOptions(rappels.map((r) => ({
      label: `#${guild.channels.cache.get(r.salon)?.name || 'salon supprimé'}`.slice(0, 100),
      description: Rappels.rythme(r.heures),
      value: r.salon,
    })));
  const tout = new ButtonBuilder().setCustomId('rappel:d').setLabel('Enlever tous les rappels').setEmoji(E('non')).setStyle(ButtonStyle.Secondary);
  return { content: texte, components: [new ActionRowBuilder().addComponents(menu), new ActionRowBuilder().addComponents(tout)], allowedMentions: { parse: [] } };
}

/* ─────────── Enlever ─────────── */

/** « Enlever tous les rappels ? » : la question, avant d'effacer */
function question(reglages) {
  const combien = (reglages.rappels || []).length;
  if (!combien) return { content: `${E('non')} Ce serveur n'a aucun rappel.`, components: [], allowedMentions: { parse: [] } };
  const boutons = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('rappel:z').setLabel('Oui, tout enlever').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('rappel:n').setLabel('Annuler').setStyle(ButtonStyle.Secondary),
  );
  return {
    content: `${E('alerte')} **Enlever ${combien > 1 ? `les ${combien} rappels` : 'le rappel'} de ce serveur ?**\n> ${combien > 1 ? 'Ils ne reviendront plus, et leurs textes sont effacés.' : 'Il ne reviendra plus, et son texte est effacé.'}`,
    components: [boutons],
    allowedMentions: { parse: [] },
  };
}

/* L'option « Enlever le rappel de ce salon » */
async function enleverIci(interaction) {
  let retire = false;
  try {
    retire = await Rappels.retirer(interaction.guildId, interaction.channelId);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le rappel n'a pas pu être enlevé. Réessaie dans un instant."));
    return;
  }
  await direEnPrive(interaction, retire
    ? `${E('ok')} Rappel enlevé de <#${interaction.channelId}> : il ne reviendra plus.`
    : `${E('non')} Il n'y a pas de rappel dans ce salon. Pour voir ceux du serveur : \`/poulpi\` > « Poser ici… » > Voir les rappels.`);
}

/* ─────────── Poser un rappel ─────────── */

/** Le formulaire du texte : « rappel:m:<heures>:<rôle> » (le rythme et le rôle voyagent dans l'identifiant) */
function formulaire(heures, roleId, texte) {
  const champ = new TextInputBuilder()
    .setCustomId('texte')
    .setLabel('Le texte du rappel')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(3)
    .setMaxLength(Rappels.TEXTE_MAX)
    .setPlaceholder("C'est l'heure de bump ! Fais /bump pour faire remonter le serveur.")
    .setValue(texte.slice(0, Rappels.TEXTE_MAX));
  return new ModalBuilder().setCustomId(`rappel:m:${heures}:${roleId || 0}`).setTitle('Ton rappel').addComponents(new ActionRowBuilder().addComponents(champ));
}

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (reserve(interaction)) return;
  const heures = interaction.options.getInteger('heures');
  const role = interaction.options.getRole('role');
  const action = interaction.options.getString('action');
  if (action === 'enlever') {
    await enleverIci(interaction);
    return;
  }
  if (action === 'tout') {
    await interaction.reply({ ...question(interaction.reglages), ...PRIVE });
    return;
  }
  if (action === 'voir' || !heures) {
    if (role && action !== 'voir') {
      await refuser(interaction, 'Dis-moi aussi toutes les combien d\'heures : l\'option `heures` (2 pour Disboard).');
      return;
    }
    await interaction.reply({ ...liste(interaction.reglages, interaction.guild), ...PRIVE });
    return;
  }
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) {
    await refuser(interaction, 'Lance cette commande dans un salon de texte : celui où le rappel sera posté.');
    return;
  }
  const probleme = Rappels.empechement(salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  if (role && role.id === interaction.guild.id) {
    await refuser(interaction, 'Je ne préviens pas @everyone : choisis un rôle de notification, que chacun prend s\'il le veut.');
    return;
  }
  const deja = Rappels.trouver(interaction.reglages, salon.id);
  if (!deja && (interaction.reglages.rappels || []).length >= Rappels.MAX_PAR_SERVEUR) {
    await refuser(interaction, `Ce serveur a déjà ${Rappels.MAX_PAR_SERVEUR} rappels : arrête-en un (\`/poulpi\` > « Poser ici… » > Voir les rappels) avant d'en poser un autre.`);
    return;
  }
  // Le texte déjà écrit pour ce salon est proposé de nouveau ; sinon celui d'origine
  await interaction.showModal(formulaire(heures, role?.id, deja?.texte || Rappels.texteDOrigine(heures)));
}

/* Le formulaire envoyé : « rappel:m:<heures>:<rôle> » ➜ le rappel est posé */
async function enregistrer(interaction, [heuresEcrites, roleId]) {
  const { guild, channel: salon } = interaction;
  const heures = parseInt(heuresEcrites, 10);
  if (!Number.isInteger(heures) || heures < 1 || heures > Rappels.HEURES_MAX || !salon || !SALONS_TEXTE.includes(salon.type)) {
    await refuser(interaction, 'Ce formulaire ne correspond plus à rien : rouvre `/poulpi`.');
    return;
  }
  let texte = '';
  try {
    texte = String(interaction.fields.getTextInputValue('texte') || '').trim().slice(0, Rappels.TEXTE_MAX);
  } catch {
    // Un formulaire resté ouvert pendant une mise à jour du bot
  }
  if ([...texte].length < 3) {
    await refuser(interaction, 'Ce rappel est bien court : trois caractères au moins.');
    return;
  }
  const probleme = Rappels.empechement(salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  await patienterEnPrive(interaction);
  // Un rôle supprimé pendant que le formulaire était ouvert : le rappel part sans mention
  const role = roleId && roleId !== '0' && roleId !== guild.id ? guild.roles.cache.get(roleId) : null;
  const prochain = Date.now() + heures * Rappels.HEURE;
  try {
    await Rappels.poser(interaction.client, guild.id, { salon: salon.id, heures, texte, prochain, role: role?.id });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le rappel n'a pas pu être retenu. Réessaie dans un instant."));
    return;
  }
  const lignes = [
    `${E('ok')} Rappel posé dans <#${salon.id}> : **${Rappels.rythme(heures)}**.`,
    `> Premier passage ${horodatage(prochain, 'R')} (${horodatage(prochain, 't')}).`,
    role
      ? `> ${E('cloche')} Le rôle **${brut(role.name.slice(0, 40))}** est prévenu à chaque passage.`
      : `> Aucun rôle n'est prévenu. Pour en prévenir un : relance la commande avec l'option \`role\`.`,
    role && !Rappels.previent(salon, role)
      ? `> ${E('alerte')} Ce rôle n'est pas mentionnable : il ne recevra pas de notification. Coche « Autoriser tout le monde à mentionner ce rôle », ou donne-moi « Mentionner @everyone, @here et tous les rôles ».`
      : '',
    "> Si personne n'a écrit depuis le rappel précédent, je le remplace au lieu de les empiler.",
    `> ${E('fusee')} **Disboard** : dès que quelqu'un fait \`/bump\` dans ce salon, le compte à rebours repart de ce bump. Le rappel arrive ${Rappels.duree(heures)} après, une seule fois, puis attend le bump suivant.`,
    'Pour l\'enlever : le bouton ci-dessous. Pour les voir tous : `/poulpi` > « Poser ici… » > Voir les rappels.',
  ];
  const boutons = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`rappel:t:${salon.id}`).setLabel('Envoyer un rappel maintenant').setEmoji(E('cloche')).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`rappel:a:${salon.id}`).setLabel('Enlever ce rappel').setEmoji(E('non')).setStyle(ButtonStyle.Secondary),
  );
  await direEnPrive(interaction, { content: lignes.filter(Boolean).join('\n'), components: [boutons], allowedMentions: { parse: [] } });
}

/* Le menu « Enlever un rappel… » : « rappel:x » */
async function enleverDuMenu(interaction) {
  const salonId = interaction.values?.[0];
  let retire = false;
  try {
    retire = await Rappels.retirer(interaction.guildId, salonId);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le rappel n'a pas pu être enlevé. Réessaie dans un instant."));
    return;
  }
  const reglages = await Reglages.lire(interaction.guildId);
  await remplacer(interaction, liste(reglages, interaction.guild, { note: retire ? `${E('ok')} Rappel enlevé de <#${salonId}>.` : `${E('non')} Ce rappel n'existe plus.` }));
}

/* Le bouton « Enlever ce rappel » de la confirmation : « rappel:a:<salon> » */
async function enleverCeRappel(interaction, salonId) {
  let retire = false;
  try {
    retire = await Rappels.retirer(interaction.guildId, salonId);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le rappel n'a pas pu être enlevé. Réessaie dans un instant."));
    return;
  }
  await remplacer(interaction, {
    content: retire ? `${E('ok')} Rappel enlevé de <#${salonId}> : il ne reviendra plus.` : `${E('non')} Ce rappel n'existe plus.`,
    components: [],
    allowedMentions: { parse: [] },
  });
}

/* « Oui, tout enlever » : « rappel:z » */
async function toutEnlever(interaction) {
  let combien = 0;
  try {
    combien = await Rappels.retirerTout(interaction.guildId);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Les rappels n'ont pas pu être enlevés. Réessaie dans un instant."));
    return;
  }
  await remplacer(interaction, {
    content: combien ? `${E('ok')} ${combien > 1 ? `Les ${combien} rappels sont enlevés` : 'Le rappel est enlevé'} : plus rien ne reviendra.` : `${E('non')} Ce serveur n'a aucun rappel.`,
    components: [],
    allowedMentions: { parse: [] },
  });
}

/* Le bouton « Envoyer un rappel maintenant » : « rappel:t:<salon> ». Le rythme ne change pas. */
async function essayer(interaction, salonId) {
  await patienterEnPrive(interaction);
  let parti = false;
  try {
    parti = await Rappels.envoyerMaintenant(interaction.guild, salonId);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le rappel n'a pas pu être envoyé."));
    return;
  }
  await direEnPrive(interaction, parti
    ? `${E('ok')} Rappel envoyé dans <#${salonId}>. Son rythme ne change pas.`
    : `${E('non')} Ce rappel n'existe plus, ou je ne peux plus écrire dans son salon.`);
}

/*
 * Le formulaire, le menu et les boutons :
 *   « rappel:m:<heures>:<rôle> »  le formulaire du texte
 *   « rappel:t:<salon> »          envoyer un rappel maintenant
 *   « rappel:x »                  le menu : enlever un rappel
 *   « rappel:a:<salon> »          enlever ce rappel
 *   « rappel:d », « rappel:z », « rappel:n »  tout enlever : la question, oui, non
 */
async function aiguiller(interaction, [action, ...suite]) {
  if (horsServeur(interaction)) return;
  if (reserve(interaction)) return;
  if (action === 'm' && interaction.isModalSubmit?.()) await enregistrer(interaction, suite);
  else if (action === 't') await essayer(interaction, suite[0]);
  else if (action === 'x') await enleverDuMenu(interaction);
  else if (action === 'a') await enleverCeRappel(interaction, suite[0]);
  else if (action === 'd') await remplacer(interaction, question(await Reglages.lire(interaction.guildId)));
  else if (action === 'z') await toutEnlever(interaction);
  else if (action === 'n') await remplacer(interaction, { content: `${E('ok')} Rien n'a changé : tes rappels sont toujours là.`, components: [], allowedMentions: { parse: [] } });
  else await refuser(interaction, 'Ce bouton ne correspond plus à rien : rouvre `/poulpi`.');
}

module.exports = {
  // Plus de commande « / » : tout se pose et se règle depuis /poulpi
  commandes: [],
  execute,
  composants: { rappel: aiguiller },
  liste,
  formulaire,
};
