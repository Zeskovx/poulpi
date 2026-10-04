// ─────────────────────────────────────────────────────────────
//  qr.js — /qr : un QR code pour un lien ou un texte
//
//  Le QR code est fabriqué en mémoire par la bibliothèque « qrcode »,
//  envoyé, puis oublié. Si la bibliothèque manque sur l'hébergeur, seule
//  cette commande le dit : le reste du bot marche.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const config = require('../config');
const { attente } = require('../utils/hasard');
const { bloc } = require('../utils/texte');
const { E } = require('../utils/emojis');
const { direEnPrive, refuser, expliquer } = require('../utils/reponses');

let QRCode = null;
try {
  QRCode = require('qrcode');
} catch {
  console.error('[qr] la bibliothèque « qrcode » manque : vérifie que package.json est bien sur l\'hébergeur');
}

const data = new SlashCommandBuilder()
  .setName('qr')
  .setDescription('🔳・Fabrique un QR code pour un lien ou un texte')
  .addStringOption((o) => o.setName('texte').setDescription('Le lien ou le texte à mettre dans le QR code').setRequired(true).setMaxLength(600));

async function execute(interaction) {
  if (!QRCode) {
    await refuser(interaction, 'Les QR codes ne sont pas disponibles pour le moment.');
    return;
  }
  const texte = interaction.options.getString('texte').trim();
  if (!texte) {
    await refuser(interaction, 'Écris le lien ou le texte à mettre dans le QR code.');
    return;
  }
  const secondes = attente(interaction.user.id, 'image', config.pauseImages);
  if (secondes) {
    await direEnPrive(interaction, `${E('sablier')} Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  await interaction.deferReply();
  try {
    // Sombre sur clair, avec une marge : c'est ce que les appareils photo lisent le mieux
    const image = await QRCode.toBuffer(texte, {
      type: 'png',
      errorCorrectionLevel: 'M',
      margin: 3,
      scale: 10,
      color: { dark: config.palette.nuit, light: config.palette.creme },
    });
    const embed = new EmbedBuilder()
      .setColor(config.couleur)
      // Dans un bloc : le texte d'un membre s'affiche tel quel, jamais comme un lien déguisé
      .setDescription(bloc(texte.length > 300 ? `${texte.slice(0, 300)}…` : texte))
      .setImage('attachment://qr.png');
    await interaction.editReply({ embeds: [embed], files: [new AttachmentBuilder(image, { name: 'qr.png' })] });
  } catch (e) {
    console.error('[qr]', e);
    await interaction.editReply({ content: `${E('non')} ${expliquer(e, 'Le QR code n\'a pas pu être fabriqué. Essaie avec un texte plus court.')}` });
  }
}

module.exports = { commandes: [{ data, execute }] };
