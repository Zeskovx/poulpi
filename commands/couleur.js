// ─────────────────────────────────────────────────────────────
//  couleur.js — /couleur : la fiche d'une couleur
//
//  Un code (#f0795a, ou « 240, 121, 90 ») devient une image : la couleur
//  en grand, ses écritures, et cinq nuances de la même teinte. Pratique
//  pour choisir la couleur d'un rôle ou d'un encart.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const config = require('../config');
const Couleurs = require('../utils/couleurs');
const { createCanvas, police, rectArrondi } = require('../utils/dessin');
const { attente } = require('../utils/hasard');
const { E } = require('../utils/emojis');
const { direEnPrive, refuser, expliquer } = require('../utils/reponses');

const LARGEUR = 1100;
const HAUTEUR = 460;
const MARGE = 36;

const ecritures = (c) => {
  const { h, s, l } = Couleurs.versHsl(c);
  // Écrites comme dans un logiciel de dessin ou une feuille de style : prêtes à être copiées
  return { hex: Couleurs.hex(c).toUpperCase(), rgb: `rgb(${c.r}, ${c.g}, ${c.b})`, hsl: `hsl(${h}, ${s}%, ${l}%)` };
};

/** Dessine la fiche d'une couleur { r, g, b } */
function dessiner(couleur) {
  const p = config.palette;
  const e = ecritures(couleur);
  const toile = createCanvas(LARGEUR, HAUTEUR);
  const ctx = toile.getContext('2d');
  ctx.fillStyle = p.nuit;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  // À gauche : la couleur, avec un « Aa » dans le texte le plus lisible
  const cote = HAUTEUR - 2 * MARGE;
  rectArrondi(ctx, MARGE, MARGE, cote, cote, 40);
  ctx.fillStyle = e.hex;
  ctx.fill();
  ctx.fillStyle = Couleurs.hex(Couleurs.texteSur(couleur));
  ctx.font = police(800, 150);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aa', MARGE + cote / 2, MARGE + cote / 2 + 6);

  // À droite : les écritures
  const x = MARGE + cote + 48;
  ctx.textAlign = 'left';
  ctx.fillStyle = p.creme;
  ctx.font = police(800, 84);
  ctx.fillText(e.hex, x, MARGE + 58);
  ctx.fillStyle = p.cremeDoux;
  ctx.font = police(500, 34);
  ctx.fillText(e.rgb, x, MARGE + 138);
  ctx.fillText(e.hsl, x, MARGE + 186);

  // En bas : cinq nuances, de la plus sombre à la plus claire
  const nuances = Couleurs.nuances(couleur);
  const pas = 14;
  const largeur = (LARGEUR - MARGE - x - pas * (nuances.length - 1)) / nuances.length;
  const y = HAUTEUR - MARGE - 150;
  nuances.forEach((n, i) => {
    const xn = x + i * (largeur + pas);
    rectArrondi(ctx, xn, y, largeur, 104, 20);
    ctx.fillStyle = Couleurs.hex(n);
    ctx.fill();
    ctx.fillStyle = i === 2 ? p.creme : p.cremeDoux;
    ctx.font = police(i === 2 ? 700 : 500, 22);
    ctx.textAlign = 'center';
    ctx.fillText(Couleurs.hex(n).toUpperCase(), xn + largeur / 2, y + 130);
  });
  ctx.textAlign = 'left';
  return toile;
}

const data = new SlashCommandBuilder()
  .setName('couleur')
  .setDescription("🖌️・La fiche d'une couleur : son code, ses nuances")
  .addStringOption((o) => o.setName('code').setDescription('Le code de la couleur : #f0795a, ou 240, 121, 90').setRequired(true).setMaxLength(30));

async function execute(interaction) {
  const couleur = Couleurs.lire(interaction.options.getString('code'));
  if (!couleur) {
    await refuser(interaction, 'Je n\'ai pas compris cette couleur. Écris-la comme `#f0795a` ou `240, 121, 90`.');
    return;
  }
  const secondes = attente(interaction.user.id, 'image', config.pauseImages);
  if (secondes) {
    await direEnPrive(interaction, `${E('sablier')} Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  await interaction.deferReply();
  try {
    const e = ecritures(couleur);
    const blanc = Couleurs.contraste(couleur, Couleurs.BLANC).toFixed(1).replace('.', ',');
    const noir = Couleurs.contraste(couleur, Couleurs.NOIR).toFixed(1).replace('.', ',');
    const embed = new EmbedBuilder()
      .setColor((couleur.r << 16) | (couleur.g << 8) | couleur.b)
      .setDescription(`**${e.hex}** · \`${e.rgb}\` · \`${e.hsl}\`\nContraste avec du texte blanc : **${blanc}**, avec du texte noir : **${noir}** (4,5 ou plus se lit bien).`)
      .setImage('attachment://couleur.png');
    await interaction.editReply({ embeds: [embed], files: [new AttachmentBuilder(dessiner(couleur).toBuffer('image/png'), { name: 'couleur.png' })] });
  } catch (e) {
    console.error('[couleur]', e);
    await interaction.editReply({ content: `${E('non')} ${expliquer(e, "L'image n'a pas pu être fabriquée.")}` });
  }
}

module.exports = { commandes: [{ data, execute }], dessiner, ecritures };
