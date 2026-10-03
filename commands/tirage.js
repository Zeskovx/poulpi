// ─────────────────────────────────────────────────────────────
//  tirage.js — tirer au sort
//
//  /tirage liste     parmi des noms écrits dans la commande
//  /tirage vocal     parmi les personnes d'un salon vocal
//  clic droit > Applications > Tirer au sort (réactions)
//                    parmi les personnes qui ont réagi à un message
//
//  Aucune liste n'est gardée : les participants sont dans la commande,
//  dans le salon vocal, ou dans les réactions du message.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const config = require('../config');
const { tirer } = require('../utils/hasard');
const { brut } = require('../utils/texte');
const { E } = require('../utils/emojis');
const { participants } = require('../utils/reactions');
const { accuserLeClic, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const MAX_NOMS = 200;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/* ═══════════ /tirage ═══════════ */
const data = new SlashCommandBuilder()
  .setName('tirage')
  .setDescription('Tire au sort un ou plusieurs gagnants')
  .setDMPermission(false)
  .addSubcommand((sous) =>
    sous
      .setName('liste')
      .setDescription('Parmi des noms que tu écris, séparés par des virgules')
      .addStringOption((o) => o.setName('noms').setDescription('Les noms, séparés par des virgules : Léa, Tom, Inès').setRequired(true).setMaxLength(3000))
      .addIntegerOption((o) => o.setName('gagnants').setDescription('Combien de gagnants (par défaut : 1)').setMinValue(1).setMaxValue(25))
      .addStringOption((o) => o.setName('titre').setDescription('Le titre du tirage (facultatif)').setMaxLength(100)))
  .addSubcommand((sous) =>
    sous
      .setName('vocal')
      .setDescription('Parmi les personnes présentes dans un salon vocal')
      .addChannelOption((o) => o.setName('salon').setDescription('Le salon vocal (par défaut : celui où tu es)').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice))
      .addIntegerOption((o) => o.setName('gagnants').setDescription('Combien de gagnants (par défaut : 1)').setMinValue(1).setMaxValue(25)));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (interaction.options.getSubcommand() === 'vocal') await tirageVocal(interaction);
  else await tirageListe(interaction);
}

async function tirageListe(interaction) {
  // Des noms séparés par des virgules ou des points-virgules, sans doublon
  const vus = new Set();
  const noms = [];
  for (const brut of interaction.options.getString('noms').split(/[,;\n]+/)) {
    const nom = brut.trim().slice(0, 100);
    const cle = nom.toLowerCase();
    if (!nom || vus.has(cle)) continue;
    vus.add(cle);
    noms.push(nom);
    if (noms.length >= MAX_NOMS) break;
  }
  if (noms.length < 2) {
    await refuser(interaction, 'Écris au moins deux noms, séparés par des virgules : `Léa, Tom, Inès`.');
    return;
  }
  const combien = Math.min(interaction.options.getInteger('gagnants') || 1, noms.length);
  const gagnants = tirer(noms, combien);
  const embed = new EmbedBuilder()
    .setColor(config.couleur)
    .setTitle(`${E('de')} ${brut(interaction.options.getString('titre') || 'Tirage au sort')}`.slice(0, 256))
    // Les noms sont écrits par un membre : ils s'affichent tels quels, sans mise en forme ni lien déguisé
    .setDescription((gagnants.length > 1 ? gagnants.map((nom, i) => `**${i + 1}.** ${brut(nom)}`).join('\n') : `**${brut(gagnants[0])}**`).slice(0, 4000))
    .setFooter({ text: `Parmi ${pluriel(noms.length, 'nom')}` });
  await interaction.reply({ embeds: [embed] });
}

async function tirageVocal(interaction) {
  const { guild } = interaction;
  const salon = interaction.options.getChannel('salon') || guild.channels.cache.get(interaction.member.voice?.channelId);
  if (!salon) {
    await refuser(interaction, 'Rejoins un salon vocal, ou choisis-le avec l\'option `salon`.');
    return;
  }
  const presents = [...guild.voiceStates.cache.values()].filter((etat) => etat.channelId === salon.id).map((etat) => etat.id);
  if (!presents.length) {
    await refuser(interaction, `Il n'y a personne dans ${salon}.`);
    return;
  }
  await interaction.deferReply();
  // Les bots présents (musique…) ne gagnent pas : chaque personne tirée est vérifiée
  const voulu = interaction.options.getInteger('gagnants') || 1;
  const gagnants = [];
  for (const id of tirer(presents, presents.length)) {
    if (gagnants.length >= voulu) break;
    const membre = await guild.members.fetch(id).catch(() => null);
    if (membre && !membre.user.bot) gagnants.push(id);
  }
  if (!gagnants.length) {
    await interaction.editReply({ content: `Il n'y a que des bots dans ${salon}.` });
    return;
  }
  const embed = new EmbedBuilder()
    .setColor(config.couleur)
    .setTitle(`${E('vocal')} Tirage au sort en vocal`)
    .setDescription(gagnants.map((id, i) => (gagnants.length > 1 ? `**${i + 1}.** <@${id}>` : `<@${id}>`)).join('\n'))
    .setFooter({ text: `Parmi les personnes présentes dans ${salon.name}`.slice(0, 200) });
  await interaction.editReply({ embeds: [embed] });
  await prevenir(interaction, gagnants);
}

/**
 * Prévient les gagnants. Une réponse préparée puis complétée (deferReply puis
 * editReply) ne notifie personne chez Discord : la notification part donc
 * dans un message à part.
 */
function prevenir(interaction, gagnants) {
  return interaction.followUp({ content: `${E('fete')} ${gagnants.map((id) => `<@${id}>`).join(' ')}`, allowedMentions: { users: gagnants } });
}

/* ═══════════ Clic droit > Applications > Tirer au sort (réactions) ═══════════ */
const boutonEncore = (salonId, messageId) =>
  new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`retirage:${salonId}:${messageId}`).setLabel('Tirer un autre gagnant').setStyle(ButtonStyle.Secondary),
  );

const reactions = {
  data: new ContextMenuCommandBuilder()
    .setName('Tirer au sort (réactions)')
    .setType(ApplicationCommandType.Message)
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const cible = interaction.targetMessage;
    await interaction.deferReply();
    let message;
    let inscrits;
    try {
      // Le message est relu à l'instant : ses réactions sont à jour
      const salon = interaction.channel || (await interaction.client.channels.fetch(cible.channelId));
      message = await salon.messages.fetch(cible.id);
      inscrits = await participants(message);
    } catch (e) {
      await interaction.editReply({ content: `${E('non')} ${expliquer(e, 'Je n\'ai pas pu lire les réactions. Donne-moi « Voir le salon » et « Voir les anciens messages ».')}` });
      return;
    }
    if (!inscrits.length) {
      await interaction.editReply({ content: message.reactions.cache.size ? 'Seuls des bots ont réagi à ce message.' : 'Personne n\'a réagi à ce message.' });
      return;
    }
    const [gagnant] = tirer(inscrits, 1);
    await interaction.editReply({
      content: `${E('fete')} Tirage parmi **${pluriel(inscrits.length, 'personne')}** qui ${inscrits.length > 1 ? 'ont' : 'a'} réagi à ${message.url}\nGagnant : <@${gagnant}>`,
      components: inscrits.length > 1 ? [boutonEncore(message.channelId, message.id)] : [],
    });
    await prevenir(interaction, [gagnant]);
  },
};

/* Le bouton « Tirer un autre gagnant » : « retirage:<salon>:<message> »
   Les gagnants déjà tirés sont relus dans le message du tirage lui-même. */
async function tirerEncore(interaction, [salonId, messageId]) {
  if (horsServeur(interaction)) return;
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
    await refuser(interaction, 'Seul le staff peut tirer un autre gagnant.');
    return;
  }
  await accuserLeClic(interaction);
  try {
    const salon = interaction.guild.channels.cache.get(salonId) || (await interaction.client.channels.fetch(salonId));
    const cible = await salon.messages.fetch(messageId);
    const deja = new Set([...interaction.message.content.matchAll(/<@(\d+)>/g)].map((m) => m[1]));
    const restants = (await participants(cible)).filter((id) => !deja.has(id));
    if (!restants.length) {
      await direEnPrive(interaction, 'Tout le monde a déjà été tiré.');
      return;
    }
    const [gagnant] = tirer(restants, 1);
    await interaction.editReply({
      content: `${interaction.message.content}\nPuis : <@${gagnant}>`.slice(0, 2000),
      components: restants.length > 1 ? [boutonEncore(salonId, messageId)] : [],
    });
    await interaction.followUp({ content: `${E('fete')} Nouveau gagnant : <@${gagnant}>`, allowedMentions: { users: [gagnant] } });
  } catch (e) {
    await refuser(interaction, expliquer(e, 'Le tirage n\'a pas pu être refait.'));
  }
}

module.exports = {
  commandes: [{ data, execute }, reactions],
  composants: { retirage: tirerEncore },
};
