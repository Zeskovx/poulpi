// ─────────────────────────────────────────────────────────────
//  mascotte.js — Poulpi, dessiné comme sur son logo
//
//  Le poulpe du logo, tracé par le code : la tête en dôme et son reflet,
//  deux grands yeux, un sourire, six bras au bout enroulé, trois bulles.
//  Il sert d'émoji (utils/emojis-dessins.js) et de vignette sur les
//  bannières du bot (utils/habillage.js). Avec son copain vert, il figure
//  les partenariats (`copains`). Aucun fichier d'image à déposer :
//  l'hébergeur ne reçoit que du code.
//
//  Tout est écrit dans le repère du logo : un carré de 1024, le poulpe
//  au milieu. À celui qui l'appelle de le placer (translate, scale).
// ─────────────────────────────────────────────────────────────

const { C, TAU } = require('./emojis-atelier');

const AXE = 511.5; // le poulpe est symétrique : son axe vertical
const CENTRE = { x: AXE, y: 523 }; // le milieu du poulpe, bras compris
const LARGEUR = 760; // d'un bout de bras à l'autre
const HAUTEUR = 612; // du sommet de la tête au bas des bras
const OMBRE = 10; // le dessous des bras : le même trait, un peu plus bas, en corail foncé

/**
 * Les trois bras du côté gauche, du plus haut au plus bas (ceux de droite sont leur
 * reflet). Chacun : son épaisseur, le départ de son axe, puis les courbes qui le
 * mènent jusqu'à son bout enroulé (deux poignées, une arrivée).
 */
const BRAS = [
  { epaisseur: 58, depart: [352, 510], courbes: [[318, 532, 262, 550, 212, 556], [172, 561, 150, 520, 168, 488], [170, 466, 198, 462, 225, 468]] },
  { epaisseur: 58, depart: [411, 558], courbes: [[398, 594, 357, 662, 303, 690], [276, 698, 241, 690, 240, 653], [239, 621, 252, 596, 275, 602]] },
  { epaisseur: 56, depart: [482, 575], courbes: [[480, 640, 475, 700, 462, 745], [452, 780, 420, 795, 396, 788], [368, 780, 356, 752, 361, 728], [364, 716, 367, 710, 371, 705]] },
];

/** Les bulles : leur centre et leur rayon. Des anneaux crème, vides. */
const BULLES = [[263.5, 291.5, 17.5], [765.5, 235.5, 13.5], [751.5, 299.5, 26.5]];

/** Les couleurs du logo. Une autre teinte se donne à `dessiner` (un Poulpi vert, par exemple). */
const TEINTES = { corps: C.CORAIL, ombre: C.CORAIL_OMBRE, clair: C.CORAIL_CLAIR, oeil: C.CREME, encre: C.ENCRE };
/** Le copain de Poulpi : le même poulpe, en vert. C'est lui qui figure les partenariats. */
const COPAIN = { corps: C.VERT, ombre: C.VERT_OMBRE, clair: C.VERT_CLAIR };

/** Un bras : un trait épais aux bouts ronds, le long de son axe. `sens` : 1 à gauche, -1 pour son reflet. */
function bras(ctx, { epaisseur, depart, courbes }, couleur, sens, decalage) {
  const x = (v) => (sens === 1 ? v : 2 * AXE - v);
  ctx.strokeStyle = couleur;
  ctx.lineWidth = epaisseur;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x(depart[0]), depart[1] + decalage);
  for (const [ax, ay, bx, by, fx, fy] of courbes) ctx.bezierCurveTo(x(ax), ay + decalage, x(bx), by + decalage, x(fx), fy + decalage);
  ctx.stroke();
}

/**
 * Dessine Poulpi dans le repère du logo.
 * @param {object} ctx - le contexte du dessin, déjà placé
 * @param {object} [o]
 * @param {boolean} [o.bulles=true] - les trois bulles autour de lui
 * @param {object} [o.teintes] - d'autres couleurs que celles du logo : { corps, ombre, clair }
 */
function dessiner(ctx, { bulles = true, teintes = {} } = {}) {
  const t = { ...TEINTES, ...teintes };
  ctx.save();

  // Les bras, du plus haut au plus bas : chacun passe devant le précédent, et la tête devant tous
  for (const sens of [1, -1]) {
    for (const b of BRAS) {
      bras(ctx, b, t.ombre, sens, OMBRE);
      bras(ctx, b, t.corps, sens, 0);
    }
  }

  // La tête : un dôme. En bas, elle se resserre entre les bras du haut et ceux du milieu,
  // pour laisser voir la nuit entre eux ; le reste de son bord est recouvert par les bras.
  ctx.fillStyle = t.corps;
  ctx.beginPath();
  ctx.moveTo(312, 472);
  ctx.bezierCurveTo(312, 328, 398, 219, AXE, 219);
  ctx.bezierCurveTo(625, 219, 711, 328, 711, 472);
  ctx.bezierCurveTo(711, 520, 673, 530, 659, 548);
  ctx.bezierCurveTo(655, 566, 628, 572, 600, 572);
  ctx.lineTo(423, 572);
  ctx.bezierCurveTo(395, 572, 368, 566, 364, 548);
  ctx.bezierCurveTo(350, 530, 312, 520, 312, 472);
  ctx.closePath();
  ctx.fill();

  // Le reflet : un croissant clair en haut à gauche, pointu vers le sommet, rond en bas
  ctx.fillStyle = t.clair;
  ctx.beginPath();
  ctx.moveTo(346, 398);
  ctx.bezierCurveTo(346, 330, 392, 270, 463, 253);
  ctx.bezierCurveTo(425, 283, 392, 335, 390, 398);
  ctx.arc(368, 398, 22, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  // Les yeux : le blanc, la pupille tournée vers le nez, et son éclat
  for (const sens of [1, -1]) {
    const x = (v) => (sens === 1 ? v : 2 * AXE - v);
    ctx.fillStyle = t.oeil;
    ctx.beginPath();
    ctx.ellipse(x(443.5), 451.5, 46, 58, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = t.encre;
    ctx.beginPath();
    ctx.ellipse(x(451.5), 461.5, 31, 40, 0, 0, TAU);
    ctx.fill();
  }
  // Les deux éclats sont du même côté : la lumière vient d'un seul endroit
  for (const cx of [461.5, 581.5]) {
    ctx.fillStyle = t.oeil;
    ctx.beginPath();
    ctx.arc(cx, 443.5, 11, 0, TAU);
    ctx.fill();
  }

  // Le sourire
  ctx.strokeStyle = t.encre;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(AXE, 512, 28, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();

  if (bulles) {
    ctx.strokeStyle = t.oeil;
    ctx.lineWidth = 7;
    for (const [bx, by, r] of BULLES) {
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Poulpi et son copain vert, pour les partenariats : Poulpi devant, le copain derrière lui,
 * un peu plus haut, penchés l'un vers l'autre. Un liseré d'encre détache Poulpi du copain.
 * À dessiner sur une toile encore VIDE à cet endroit : le liseré ne se pose que sur ce qui
 * est déjà peint (le copain), pour ne pas épaissir le bord du dessin.
 * @param {object} ctx
 * @param {number} x - le milieu du duo
 * @param {number} y
 * @param {number} largeur - celle d'UN poulpe ; le duo tient dans 1,36 × 1,13 fois cette largeur
 */
function copains(ctx, x, y, largeur) {
  const k = largeur / LARGEUR;
  const poser = (px, py, penche, teintes) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(penche);
    ctx.scale(k, k);
    ctx.translate(-CENTRE.x, -CENTRE.y);
    dessiner(ctx, { bulles: false, teintes });
    ctx.restore();
  };
  const ECART = largeur * 0.177;
  const HAUT = largeur * 0.159;
  poser(x + ECART, y - HAUT, -0.08, COPAIN);
  // Le liseré : la silhouette de Poulpi, à l'encre, répétée en couronne
  const ENCRE = { corps: C.ENCRE, ombre: C.ENCRE, clair: C.ENCRE, oeil: C.ENCRE };
  const PAS = 16;
  const EPAISSEUR = largeur * 0.034;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < PAS; i++) {
    const a = (i / PAS) * TAU;
    poser(x - ECART + Math.cos(a) * EPAISSEUR, y + HAUT + Math.sin(a) * EPAISSEUR, 0.08, ENCRE);
  }
  ctx.restore();
  poser(x - ECART, y + HAUT, 0.08, {});
}

module.exports = { AXE, CENTRE, LARGEUR, HAUTEUR, BRAS, BULLES, TEINTES, COPAIN, dessiner, copains };
