// ─────────────────────────────────────────────────────────────
//  cartes.js — les cartes dessinées de certaines commandes (4.5)
//
//  Une carte prend la place de la bannière quand le message parle de
//  QUELQU'UN ou de QUELQUE CHOSE de précis : le membre qui arrive (le
//  message de bienvenue), le serveur (/infos-serveur). Elle porte son
//  portrait (l'avatar du membre, l'icône du serveur) dans l'aplat de
//  couleur, puis une étiquette, un grand nom et quelques pastilles.
//
//  Même dessin que les bannières (utils/habillage.js) : la nuit, l'aplat
//  à la couleur de l'encart coupé en biais, des formes simples. Rien n'est
//  gardé : le portrait est téléchargé, dessiné, oublié. S'il n'arrive pas
//  à temps, la carte montre une initiale ; si le moteur de dessin manque,
//  il n'y a pas de carte et le message garde sa bannière.
//
//      const image = await Cartes.bienvenue(membre, { couleur });
//      await Habillage.envoyer(salon, message, { reglages, motif: 'bienvenue', image });
// ─────────────────────────────────────────────────────────────

const config = require('../config');
const Habillage = require('./habillage');

const LARGEUR = 1200;
const HAUTEUR = 380;
const TAU = Math.PI * 2;

/** Écrit un texte en espaçant ses lettres (les petites capitales d'une étiquette) */
function ecrireEspace(ctx, texte, x, base, pas) {
  let position = x;
  for (const lettre of texte) {
    ctx.fillText(lettre, position, base);
    position += ctx.measureText(lettre).width + pas;
  }
}

/** Le texte, raccourci d'une ellipse s'il dépasse la largeur */
function tronquer(ctx, texte, largeur) {
  if (ctx.measureText(texte).width <= largeur) return texte;
  let t = texte;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > largeur) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/**
 * Dessine une carte.
 * @param {object} o
 * @param {string} o.etiquette  - la petite ligne du haut (« BIENVENUE »)
 * @param {string} o.nom        - le grand nom
 * @param {string[]} [o.pastilles] - quelques mots, chacun dans sa pastille
 * @param {number} [o.couleur]  - celle de l'encart
 * @param {string} [o.image]    - l'adresse du portrait (un avatar, une icône)
 * @param {string} [o.initiale] - la lettre montrée si le portrait n'arrive pas
 * @param {number} [o.delai]    - combien de temps attendre le portrait
 * @returns {Promise<Buffer|null>} l'image (PNG), ou null si le moteur de dessin manque
 */
async function dessiner({ etiquette, nom, pastilles = [], couleur, image = '', initiale = '', delai = 2500 }) {
  let Dessin;
  try {
    Dessin = require('./dessin');
  } catch (e) {
    console.error('[cartes] moteur de dessin indisponible, le message part sans carte :', e.message);
    return null;
  }
  const { createCanvas, police, rectArrondi, imageDistante } = Dessin;
  const p = config.palette;
  const hex = Habillage.versHex(couleur);
  const accent = Habillage.lisible(hex);
  const portrait = image ? await imageDistante(image, delai) : null;

  const toile = createCanvas(LARGEUR, HAUTEUR);
  const ctx = toile.getContext('2d');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  rectArrondi(ctx, 0, 0, LARGEUR, HAUTEUR, 36);
  ctx.clip();
  ctx.fillStyle = p.nuit;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  // À gauche, l'aplat de couleur coupé en biais, et son liseré crème
  const HAUT = 430;
  const BAS = 336;
  const aplat = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(HAUT, 0);
    ctx.lineTo(BAS, HAUTEUR);
    ctx.lineTo(0, HAUTEUR);
    ctx.closePath();
  };
  aplat();
  ctx.fillStyle = hex;
  ctx.fill();
  ctx.fillStyle = p.creme;
  ctx.beginPath();
  ctx.moveTo(HAUT, 0);
  ctx.lineTo(HAUT + 12, 0);
  ctx.lineTo(BAS + 12, HAUTEUR);
  ctx.lineTo(BAS, HAUTEUR);
  ctx.closePath();
  ctx.fill();
  // Des formes simples, un ton à côté
  ctx.save();
  aplat();
  ctx.clip();
  const ton = Habillage.clarte(hex) < 0.3 ? Habillage.meler(hex, '#ffffff', 0.2) : Habillage.meler(hex, '#000000', 0.16);
  ctx.strokeStyle = ton;
  ctx.fillStyle = ton;
  ctx.lineWidth = 6;
  for (const [x, y, r] of [[58, 56, 18], [344, 300, 12], [52, 318, 9]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
  for (const [x, y, d] of [[352, 66, 10], [36, 190, 8]]) {
    ctx.beginPath();
    ctx.moveTo(x - d, y);
    ctx.lineTo(x + d, y);
    ctx.moveTo(x, y - d);
    ctx.lineTo(x, y + d);
    ctx.stroke();
  }
  for (const [x, y, r] of [[310, 30, 5], [372, 176, 5], [110, 350, 5]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  ctx.restore();

  // Le portrait : un disque cerclé de crème
  const CX = 196;
  const CY = HAUTEUR / 2;
  const R = 116;
  ctx.fillStyle = p.nuit;
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, TAU);
  ctx.fill();
  if (portrait) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, R - 3, 0, TAU);
    ctx.clip();
    ctx.drawImage(portrait, CX - R, CY - R, R * 2, R * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = p.creme;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = police(800, 124);
    ctx.fillText((Habillage.nomAffichable(initiale) || '?').slice(0, 1), CX, CY + 6);
  }
  ctx.strokeStyle = p.creme;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, TAU);
  ctx.stroke();

  // À droite : l'étiquette, le grand nom, puis les pastilles
  const X = 486;
  const PLACE = LARGEUR - X - 56;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = police(700, 28);
  ctx.fillStyle = accent;
  ecrireEspace(ctx, tronquer(ctx, String(etiquette || '').toUpperCase(), PLACE * 0.7), X + 2, 86, 3);
  const titre = String(nom || '').toUpperCase();
  let taille = 92;
  ctx.font = police(800, taille);
  while (taille > 46 && ctx.measureText(titre).width > PLACE) {
    taille -= 4;
    ctx.font = police(800, taille);
  }
  ctx.fillStyle = p.creme;
  ctx.fillText(tronquer(ctx, titre, PLACE), X, 178 - (92 - taille) * 0.3);
  rectArrondi(ctx, X + 2, 202, 58, 10, 5);
  ctx.fillStyle = accent;
  ctx.fill();

  // Les pastilles : sur une ligne, puis une seconde si elles ne tiennent pas
  ctx.font = police(500, 28);
  let px = X;
  let py = 238;
  for (const mot of pastilles.filter(Boolean).slice(0, 6)) {
    const ecrit = tronquer(ctx, String(mot), PLACE - 48);
    const large = ctx.measureText(ecrit).width + 44;
    if (px + large > X + PLACE) {
      if (py > 238) break;
      px = X;
      py += 62;
    }
    rectArrondi(ctx, px, py, large, 52, 26);
    ctx.fillStyle = p.carte;
    ctx.fill();
    ctx.fillStyle = p.creme;
    ctx.fillText(ecrit, px + 22, py + 36);
    px += large + 14;
  }
  return toile.toBuffer('image/png');
}

/** Un nombre, ses milliers séparés d'une espace : 12 345 */
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pluriel = (n, mot) => `${nombre(n)} ${mot}${n > 1 ? 's' : ''}`;

/** La carte de bienvenue d'un membre : son avatar, son nom, son rang d'arrivée */
function bienvenue(membre, { couleur } = {}) {
  const nom = membre.displayName || membre.user?.globalName || membre.user?.username || '';
  const rang = membre.guild?.memberCount;
  return dessiner({
    etiquette: 'Bienvenue',
    nom: Habillage.nomAffichable(nom) || 'Nouveau membre',
    pastilles: [rang ? `Membre n°${nombre(rang)}` : '', Habillage.nomAffichable(membre.guild?.name) && membre.guild.name.replace(/[^\p{Script=Latin}\p{Nd}\x20-\x7e’«»–…·]/gu, '').replace(/\s+/g, ' ').trim()],
    couleur,
    image: membre.displayAvatarURL?.({ extension: 'png', size: 256, forceStatic: true }) || membre.user?.displayAvatarURL?.({ extension: 'png', size: 256, forceStatic: true }) || '',
    initiale: nom,
  });
}

/** La carte d'un serveur : son icône, son nom, ses chiffres */
function serveur(guild, { couleur } = {}) {
  const salons = [...guild.channels.cache.values()].filter((s) => s.type !== 4).length;
  const annee = guild.createdTimestamp ? new Date(guild.createdTimestamp).getUTCFullYear() : 0;
  return dessiner({
    etiquette: 'Le serveur',
    nom: Habillage.nomAffichable(guild.name) || 'Ce serveur',
    pastilles: [
      guild.memberCount ? pluriel(guild.memberCount, 'membre') : '',
      pluriel(salons, 'salon'),
      pluriel(Math.max(guild.roles.cache.size - 1, 0), 'rôle'),
      guild.premiumSubscriptionCount ? pluriel(guild.premiumSubscriptionCount, 'boost') : '',
      annee ? `Depuis ${annee}` : '',
    ],
    couleur,
    image: guild.iconURL?.({ extension: 'png', size: 256, forceStatic: true }) || '',
    initiale: guild.name,
  });
}

module.exports = { LARGEUR, HAUTEUR, dessiner, bienvenue, serveur };
