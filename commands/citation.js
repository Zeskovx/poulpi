// ─────────────────────────────────────────────────────────────
//  citation.js — clic droit sur un message > Applications > Citation en image
//
//  Le message devient une carte : le texte, l'avatar, le nom, la date.
//  L'image est fabriquée en mémoire, envoyée, puis oubliée. Le bot ne lit
//  ce message que parce qu'on vient de cliquer dessus.
// ─────────────────────────────────────────────────────────────

const { ContextMenuCommandBuilder, ApplicationCommandType, AttachmentBuilder } = require('discord.js');
const config = require('../config');
const { createCanvas, police, rectArrondi, couperEnLignes, imageDistante } = require('../utils/dessin');
const { attente } = require('../utils/hasard');
const { E } = require('../utils/emojis');
const { direEnPrive, refuser, expliquer } = require('../utils/reponses');

const LARGEUR = 1200;
const MARGE = 36; // autour de la carte
const BORD = 64; // dans la carte
const TAILLE_TEXTE = 44;
const INTERLIGNE = 62;
const MAX_LIGNES = 9;
const AVATAR = 88;

const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

/**
 * Le texte d'un message, tel qu'il se lit : les mentions deviennent des
 * noms, les émojis de serveur leur nom, la mise en forme disparaît. Les
 * émojis standards sont retirés : la police des images ne les connaît pas.
 */
function texteLisible(message) {
  const guilde = message.guild;
  return String(message.content || '')
    .replace(/\|\|[\s\S]+?\|\|/g, '[masqué]')
    .replace(/<a?:(\w+):\d+>/g, ':$1:')
    .replace(/<@!?(\d+)>/g, (_, id) => {
      const u = message.mentions?.users?.get(id);
      return `@${message.mentions?.members?.get(id)?.displayName || u?.globalName || u?.username || 'membre'}`;
    })
    .replace(/<@&(\d+)>/g, (_, id) => `@${guilde?.roles.cache.get(id)?.name || 'rôle'}`)
    .replace(/<#(\d+)>/g, (_, id) => `#${guilde?.channels.cache.get(id)?.name || 'salon'}`)
    .replace(/<t:(\d+)(?::[a-zA-Z])?>/g, (_, s) => jour.format(new Date(+s * 1000)))
    .replace(/```\w*\n?/g, '')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/^>\s?/gm, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[‍️]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Dessine la carte.
 * @param {object} o
 * @param {string} o.texte
 * @param {string} o.nom
 * @param {string} o.date
 * @param {object|null} o.avatar - une image déjà chargée, ou null
 * @returns {import('@napi-rs/canvas').Canvas}
 */
function dessiner({ texte, nom, date, avatar }) {
  const p = config.palette;
  // La hauteur suit le texte : on le mesure d'abord
  const mesure = createCanvas(10, 10).getContext('2d');
  mesure.font = police(500, TAILLE_TEXTE);
  const largeurTexte = LARGEUR - 2 * MARGE - 2 * BORD - 34;
  const lignes = couperEnLignes(mesure, texte, largeurTexte, MAX_LIGNES);
  const hauteurTexte = lignes.length * INTERLIGNE;
  const hauteur = MARGE + BORD + hauteurTexte + 48 + AVATAR + BORD + MARGE;

  const toile = createCanvas(LARGEUR, hauteur);
  const ctx = toile.getContext('2d');
  ctx.fillStyle = p.nuit;
  ctx.fillRect(0, 0, LARGEUR, hauteur);
  rectArrondi(ctx, MARGE, MARGE, LARGEUR - 2 * MARGE, hauteur - 2 * MARGE, 40);
  ctx.fillStyle = p.carte;
  ctx.fill();

  // La barre de citation, puis le texte
  const x = MARGE + BORD;
  const y = MARGE + BORD;
  rectArrondi(ctx, x, y + 6, 10, hauteurTexte - 12, 5);
  ctx.fillStyle = p.corail;
  ctx.fill();
  ctx.font = police(500, TAILLE_TEXTE);
  ctx.fillStyle = p.creme;
  ctx.textBaseline = 'middle';
  lignes.forEach((ligne, i) => ctx.fillText(ligne, x + 34, y + i * INTERLIGNE + INTERLIGNE / 2));

  // L'auteur : avatar rond, nom, date
  const yBas = y + hauteurTexte + 48;
  const cx = x + AVATAR / 2;
  const cy = yBas + AVATAR / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, AVATAR / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatar) {
    ctx.drawImage(avatar, x, yBas, AVATAR, AVATAR);
  } else {
    // Sans image : un disque et l'initiale
    ctx.fillStyle = p.vert;
    ctx.fillRect(x, yBas, AVATAR, AVATAR);
    ctx.fillStyle = p.nuit;
    ctx.font = police(800, 44);
    ctx.textAlign = 'center';
    ctx.fillText((Array.from(nom)[0] || '?').toUpperCase(), cx, cy + 2);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  const xNom = x + AVATAR + 24;
  const largeurNom = LARGEUR - MARGE - BORD - xNom - 200;
  ctx.textBaseline = 'middle';
  ctx.font = police(700, 36);
  ctx.fillStyle = p.creme;
  ctx.fillText(couperEnLignes(ctx, nom, largeurNom, 1)[0] || '?', xNom, cy - 18);
  ctx.font = police(500, 26);
  ctx.fillStyle = p.cremeDoux;
  ctx.fillText(date, xNom, cy + 22);

  // La signature du bot, discrète, en bas à droite
  ctx.font = police(700, 24);
  ctx.textAlign = 'right';
  ctx.fillText(config.nom, LARGEUR - MARGE - BORD, cy + 22);
  ctx.textAlign = 'left';
  return toile;
}

const citation = {
  data: new ContextMenuCommandBuilder().setName('Citation en image').setType(ApplicationCommandType.Message),
  async execute(interaction) {
    const message = interaction.targetMessage;
    const texte = texteLisible(message);
    if (!texte) {
      await refuser(interaction, "Ce message n'a pas de texte à citer (seulement une image, un encart ou des émojis).");
      return;
    }
    const secondes = attente(interaction.user.id, 'image', config.pauseImages);
    if (secondes) {
      await direEnPrive(interaction, `${E('sablier')} Doucement : réessaie dans ${secondes} s.`);
      return;
    }
    await interaction.deferReply();
    try {
      const auteur = message.author;
      const nom = message.member?.displayName || auteur.globalName || auteur.username;
      const avatar = await imageDistante(auteur.displayAvatarURL({ extension: 'png', size: 128, forceStatic: true }));
      const toile = dessiner({ texte, nom, date: jour.format(message.createdAt), avatar });
      await interaction.editReply({ files: [new AttachmentBuilder(toile.toBuffer('image/png'), { name: 'citation.png' })] });
    } catch (e) {
      console.error('[citation]', e);
      await interaction.editReply({ content: `${E('non')} ${expliquer(e, "L'image n'a pas pu être fabriquée.")}` });
    }
  },
};

module.exports = { commandes: [citation], texteLisible, dessiner };
