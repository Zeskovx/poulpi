// ─────────────────────────────────────────────────────────────
//  emoji.js — /emoji-ajouter : un nouvel émoji pour le serveur
//
//  Un nom, une image jointe, et l'émoji est ajouté au serveur. Le bot ne
//  garde ni l'image ni rien d'autre : il la passe à Discord, qui l'héberge.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { E } = require('../utils/emojis');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

// Selon la version de discord.js, la permission porte l'un ou l'autre nom
const GERER = PermissionFlagsBits.ManageGuildExpressions ?? PermissionFlagsBits.ManageEmojisAndStickers;
const CREER = PermissionFlagsBits.CreateGuildExpressions;
const DROITS = [GERER, CREER].filter(Boolean);

const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const POIDS_MAX = 256 * 1024; // la limite de Discord pour un émoji

/** « Mon émoji ! » ➜ « Mon_emoji » : des lettres sans accent, des chiffres et des tirets bas */
function nomPropre(texte) {
  return String(texte || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

const data = new SlashCommandBuilder()
  .setName('emoji-ajouter')
  .setDescription('😀・Ajoute un émoji au serveur à partir d\'une image')
  .setDMPermission(false)
  .setDefaultMemberPermissions(GERER)
  .addStringOption((o) => o.setName('nom').setDescription('Le nom de l\'émoji : lettres, chiffres et tirets bas (2 à 32 caractères)').setRequired(true).setMinLength(2).setMaxLength(32))
  .addAttachmentOption((o) => o.setName('image').setDescription('L\'image : PNG, JPG, GIF ou WebP, 256 Ko au plus').setRequired(true));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (!interaction.memberPermissions.any(DROITS)) {
    await refuser(interaction, 'Il te faut la permission « Gérer les expressions » ou « Créer des expressions ».');
    return;
  }
  if (!interaction.guild.members.me?.permissions.any(DROITS)) {
    await refuser(interaction, 'Il me manque la permission « Créer des expressions ». Ajoute-la à mon rôle, puis recommence.');
    return;
  }
  const nom = nomPropre(interaction.options.getString('nom'));
  if (nom.length < 2) {
    await refuser(interaction, 'Le nom d\'un émoji fait 2 à 32 caractères : des lettres sans accent, des chiffres et des tirets bas. Par exemple `poulpi_content`.');
    return;
  }
  const image = interaction.options.getAttachment('image');
  const type = String(image?.contentType || '').split(';')[0].trim().toLowerCase();
  if (!image || !TYPES.includes(type)) {
    await refuser(interaction, 'Joins une image PNG, JPG, GIF ou WebP.');
    return;
  }
  if (image.size > POIDS_MAX) {
    await refuser(interaction, `Cette image pèse ${Math.ceil(image.size / 1024)} Ko : un émoji fait 256 Ko au plus. Réduis-la, puis recommence.`);
    return;
  }
  await patienterEnPrive(interaction);
  try {
    const emoji = await interaction.guild.emojis.create({ attachment: image.url, name: nom, reason: `Ajouté par ${interaction.user.username}` });
    await direEnPrive(interaction, `${E('ok')} Émoji ajouté : ${emoji} \`:${emoji.name}:\``);
  } catch (e) {
    await refuser(interaction, expliquer(e, "L'émoji n'a pas pu être ajouté. Vérifie que l'image fait moins de 256 Ko et qu'il reste de la place dans les émojis du serveur."));
  }
}

module.exports = { commandes: [{ data, execute, categorie: 'Communauté' }], nomPropre, POIDS_MAX };
