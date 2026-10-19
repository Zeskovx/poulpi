// ─────────────────────────────────────────────────────────────
//  cartes.js — la carte de bienvenue (5.0)
//
//  Une carte prend la place de la bannière quand le message parle de
//  QUELQU'UN de précis : le membre qui arrive (le message de bienvenue).
//  Elle porte son portrait (son avatar) à gauche, puis une étiquette, un
//  grand nom et quelques pastilles.
//
//  Même dessin que les bannières (utils/habillage.js) : la couleur de
//  l'encart en aplat, deux grands ronds un ton à côté, blanc sur la
//  couleur et encre sombre sur une couleur claire. Rien n'est gardé : le portrait est téléchargé, dessiné, oublié. S'il n'arrive pas
//  à temps, la carte montre une initiale ; si le moteur de dessin manque,
//  il n'y a pas de carte et le message garde sa bannière.
//
//      const image = await Cartes.bienvenue(membre, { couleur });
//      await Habillage.envoyer(salon, message, { reglages, motif: 'bienvenue', image });
// ─────────────────────────────────────────────────────────────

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
  const hex = Habillage.versHex(couleur);
  // Comme les bannières : blanc sur la couleur, encre sombre sur une couleur claire
  const claire = Habillage.luminance(hex) > Habillage.CLAIRE;
  const encre = claire ? Habillage.ENCRE_SOMBRE : '#ffffff';
  const douce = claire ? 'rgba(28, 26, 33, 0.64)' : 'rgba(255, 255, 255, 0.74)';
  const portrait = image ? await imageDistante(image, delai) : null;

  const toile = createCanvas(LARGEUR, HAUTEUR);
  const ctx = toile.getContext('2d');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  rectArrondi(ctx, 0, 0, LARGEUR, HAUTEUR, 30);
  ctx.clip();
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  // Le portrait, à gauche, devant deux grands ronds un ton à côté
  const CX = 196;
  const CY = HAUTEUR / 2;
  const R = 116;
  const vers = claire ? '#000000' : '#ffffff';
  for (const [rayon, part] of [[262, claire ? 0.04 : 0.035], [178, 0.07]]) {
    ctx.fillStyle = Habillage.meler(hex, vers, part);
    ctx.beginPath();
    ctx.arc(CX, CY, rayon, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = Habillage.meler(hex, '#000000', 0.28);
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
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = police(800, 124);
    ctx.fillText((Habillage.nomAffichable(initiale) || '?').slice(0, 1), CX, CY + 6);
  }
  ctx.strokeStyle = encre;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, TAU);
  ctx.stroke();

  // À droite : l'étiquette, le grand nom, puis les pastilles
  const X = 400;
  const PLACE = LARGEUR - X - 56;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = police(700, 26);
  ctx.fillStyle = douce;
  ecrireEspace(ctx, tronquer(ctx, String(etiquette || '').toUpperCase(), PLACE * 0.7), X + 2, 104, 3.5);
  const titre = String(nom || '').toUpperCase();
  let taille = 88;
  ctx.font = police(800, taille);
  while (taille > 44 && ctx.measureText(titre).width > PLACE) {
    taille -= 4;
    ctx.font = police(800, taille);
  }
  ctx.fillStyle = encre;
  ctx.fillText(tronquer(ctx, titre, PLACE), X, 192 - (88 - taille) * 0.3);

  // Les pastilles : sur une ligne, puis une seconde si elles ne tiennent pas
  ctx.font = police(500, 28);
  let px = X;
  let py = 226;
  for (const mot of pastilles.filter(Boolean).slice(0, 6)) {
    const ecrit = tronquer(ctx, String(mot), PLACE - 48);
    const large = ctx.measureText(ecrit).width + 44;
    if (px + large > X + PLACE) {
      if (py > 226) break;
      px = X;
      py += 62;
    }
    rectArrondi(ctx, px, py, large, 52, 26);
    ctx.fillStyle = claire ? 'rgba(28, 26, 33, 0.12)' : 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
    ctx.fillStyle = encre;
    ctx.fillText(ecrit, px + 22, py + 36);
    px += large + 14;
  }
  return toile.toBuffer('image/png');
}

/** Un nombre, ses milliers séparés d'une espace : 12 345 */
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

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

module.exports = { LARGEUR, HAUTEUR, dessiner, bienvenue };
