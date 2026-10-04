// ─────────────────────────────────────────────────────────────
//  emojis-dessins.js — les émojis du bot, un dessin par émoji
//
//  Chaque dessin est écrit pour un carré de 512, avec les gestes et la
//  palette de utils/emojis-atelier.js. Le contour d'encre est ajouté
//  ensuite, le même pour tous (`dessinerIcone`).
//
//  Ajouter un émoji : un dessin ici, puis sa ligne dans utils/emojis.js.
// ─────────────────────────────────────────────────────────────

const {
  TAU, C, disque, rectArrondi, pave, reflet, polygone, trait, courbe, arc, deuxTons, coche, croix,
} = require('./emojis-atelier');

const DESSINS = {
  /** Le poulpe du logo : la tête en dôme, deux grands yeux, quatre bras */
  poulpi(ctx) {
    // Les bras, sous la tête, enroulés vers l'extérieur
    courbe(ctx, [150, 330, 140, 430, 40, 440, 44, 368], 60, C.CORAIL);
    courbe(ctx, [362, 330, 372, 430, 472, 440, 468, 368], 60, C.CORAIL_OMBRE);
    courbe(ctx, [214, 340, 214, 440, 150, 470, 138, 440], 56, C.CORAIL);
    courbe(ctx, [298, 340, 298, 440, 362, 470, 374, 440], 56, C.CORAIL_OMBRE);
    // La tête
    const tete = () => {
      ctx.beginPath();
      ctx.moveTo(92, 322);
      ctx.bezierCurveTo(92, 140, 170, 50, 256, 50);
      ctx.bezierCurveTo(342, 50, 420, 140, 420, 322);
      ctx.bezierCurveTo(420, 352, 404, 364, 380, 364);
      ctx.lineTo(132, 364);
      ctx.bezierCurveTo(108, 364, 92, 352, 92, 322);
      ctx.closePath();
    };
    deuxTons(ctx, tete, C.CORAIL, C.CORAIL_OMBRE, 372);
    // Les yeux et le sourire
    for (const [x, regard] of [[194, 8], [318, -8]]) {
      ctx.fillStyle = C.CREME;
      ctx.beginPath();
      ctx.ellipse(x, 222, 42, 52, 0, 0, TAU);
      ctx.fill();
      disque(ctx, x + regard, 232, 25, C.ENCRE);
      disque(ctx, x + regard + 9, 222, 8, C.CREME);
    }
    arc(ctx, 256, 286, 34, Math.PI * 0.15, Math.PI * 0.85, 16, C.ENCRE);
    courbe(ctx, [150, 190, 156, 130, 190, 100, 226, 92], 22, C.CORAIL_CLAIR);
  },

  /** C'est fait */
  ok(ctx) {
    deuxTons(ctx, () => { ctx.beginPath(); ctx.arc(256, 256, 204, 0, TAU); }, C.VERT, C.VERT_OMBRE, 346);
    coche(ctx, 256, 260, 1.12, C.CREME, 56);
    reflet(ctx, 112, 166, 30, 84, 0.4);
  },

  /** Ça n'a pas marché */
  non(ctx) {
    deuxTons(ctx, () => { ctx.beginPath(); ctx.arc(256, 256, 204, 0, TAU); }, C.ROUGE, C.ROUGE_OMBRE, 346);
    croix(ctx, 256, 256, 84, C.CREME, 58);
    reflet(ctx, 112, 166, 30, 84, 0.4);
  },

  /** Le cotillon : un giveaway, un gagnant */
  fete(ctx) {
    // Les confettis et le serpentin, lancés vers le haut à droite
    courbe(ctx, [300, 240, 330, 150, 400, 210, 430, 110], 22, C.OR);
    disque(ctx, 250, 96, 26, C.BLEU);
    disque(ctx, 446, 300, 26, C.VERT);
    disque(ctx, 352, 70, 20, C.VIOLET);
    ctx.save();
    ctx.translate(410, 196);
    ctx.rotate(0.6);
    pave(ctx, -24, -24, 48, 48, 10, C.CORAIL_CLAIR);
    ctx.restore();
    ctx.save();
    ctx.translate(168, 150);
    ctx.rotate(-0.4);
    pave(ctx, -20, -20, 40, 40, 9, C.OR);
    ctx.restore();
    // Le cône, pointe en bas à gauche
    const cone = () => {
      ctx.beginPath();
      ctx.moveTo(60, 456);
      ctx.lineTo(150, 208);
      ctx.lineTo(304, 362);
      ctx.closePath();
    };
    deuxTons(ctx, cone, C.CORAIL, C.CORAIL_OMBRE, 196);
    // Deux bandes crème, coupées à la forme du cône
    ctx.save();
    cone();
    ctx.clip();
    trait(ctx, [[96, 300], [220, 424]], 30, C.CREME);
    trait(ctx, [[58, 384], [140, 466]], 30, C.CREME);
    ctx.restore();
    // L'ouverture
    ctx.save();
    ctx.translate(227, 285);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = C.ENCRE;
    ctx.beginPath();
    ctx.ellipse(0, 0, 110, 30, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  },

  /** Le dé : un tirage au sort */
  de(ctx) {
    ctx.save();
    ctx.translate(256, 262);
    ctx.rotate(-0.2);
    pave(ctx, -150, -124, 300, 300, 64, C.CREME_OMBRE);
    pave(ctx, -150, -150, 300, 300, 64, C.CREME);
    for (const [i, j] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) disque(ctx, i * 80, j * 80, 32, C.CORAIL);
    ctx.restore();
    reflet(ctx, 122, 132, 70, 20, 0.6);
  },

  /** Le cadeau à gagner */
  cadeau(ctx) {
    deuxTons(ctx, () => rectArrondi(ctx, 86, 226, 340, 236, 28), C.CORAIL, C.CORAIL_OMBRE, 330);
    deuxTons(ctx, () => rectArrondi(ctx, 58, 156, 396, 92, 26), C.CORAIL_CLAIR, C.CORAIL, 356);
    pave(ctx, 220, 156, 72, 306, 10, C.CREME);
    pave(ctx, 276, 156, 16, 306, 6, C.CREME_OMBRE);
    // Le nœud : deux boucles
    for (const sens of [-1, 1]) {
      ctx.save();
      ctx.translate(256, 152);
      ctx.scale(sens, 1);
      ctx.fillStyle = sens < 0 ? C.CREME : C.CREME_OMBRE;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-40, -112, -156, -102, -124, -30);
      ctx.bezierCurveTo(-104, 12, -40, 10, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    disque(ctx, 256, 150, 32, C.CREME);
    reflet(ctx, 104, 176, 64, 18, 0.5);
  },

  /** L'étiquette : les rôles */
  roles(ctx) {
    ctx.save();
    ctx.translate(262, 256);
    ctx.rotate(-0.5);
    const etiquette = () => {
      ctx.beginPath();
      ctx.moveTo(-206, 0);
      ctx.lineTo(-104, -122);
      ctx.arcTo(210, -122, 210, 122, 40);
      ctx.arcTo(210, 122, -104, 122, 40);
      ctx.lineTo(-104, 122);
      ctx.closePath();
    };
    deuxTons(ctx, etiquette, C.CORAIL, C.CORAIL_OMBRE, 96);
    disque(ctx, -112, 0, 38, C.CREME);
    disque(ctx, -112, 0, 18, C.ENCRE);
    trait(ctx, [[-28, -40], [140, -40]], 30, C.CREME);
    trait(ctx, [[-28, 40], [90, 40]], 30, C.CREME);
    ctx.restore();
  },

  /** Le mégaphone : un encart, une annonce */
  encart(ctx) {
    // La poignée, derrière
    pave(ctx, 150, 296, 66, 150, 30, C.CORAIL_OMBRE);
    // Le pavillon
    const pavillon = () => {
      ctx.beginPath();
      ctx.moveTo(110, 206);
      ctx.lineTo(350, 84);
      ctx.lineTo(350, 420);
      ctx.lineTo(110, 300);
      ctx.closePath();
    };
    deuxTons(ctx, pavillon, C.CREME, C.CREME_OMBRE, 250);
    pave(ctx, 62, 198, 76, 110, 28, C.CORAIL);
    pave(ctx, 330, 60, 52, 384, 26, C.CORAIL);
    // Les ondes
    arc(ctx, 392, 252, 62, -0.62, 0.62, 26, C.OR);
    arc(ctx, 392, 252, 112, -0.5, 0.5, 26, C.OR);
    reflet(ctx, 160, 212, 120, 18, 0.55);
  },

  /** Les barres : un sondage */
  sondage(ctx) {
    deuxTons(ctx, () => rectArrondi(ctx, 76, 250, 104, 190, 24), C.CORAIL, C.CORAIL_OMBRE, 146);
    deuxTons(ctx, () => rectArrondi(ctx, 204, 76, 104, 364, 24), C.OR, C.OR_OMBRE, 274);
    deuxTons(ctx, () => rectArrondi(ctx, 332, 170, 104, 270, 24), C.VERT, C.VERT_OMBRE, 402);
    pave(ctx, 44, 424, 424, 36, 18, C.CREME);
  },

  /** Le tableau : une image */
  image(ctx) {
    pave(ctx, 50, 96, 412, 336, 48, C.CREME_OMBRE);
    pave(ctx, 50, 78, 412, 336, 48, C.CREME);
    ctx.save();
    rectArrondi(ctx, 86, 114, 340, 264, 24);
    ctx.clip();
    ctx.fillStyle = C.BLEU;
    ctx.fillRect(86, 114, 340, 264);
    disque(ctx, 344, 190, 42, C.OR);
    polygone(ctx, [[60, 400], [186, 222], [296, 400]], C.VERT);
    polygone(ctx, [[220, 400], [322, 280], [446, 400]], C.VERT_OMBRE);
    ctx.restore();
  },

  /** Le cadenas : rien n'est gardé */
  cadenas(ctx) {
    arc(ctx, 256, 208, 96, Math.PI, TAU, 56, C.ARDOISE);
    trait(ctx, [[160, 208], [160, 270]], 56, C.ARDOISE);
    trait(ctx, [[352, 208], [352, 270]], 56, C.ARDOISE_OMBRE);
    deuxTons(ctx, () => rectArrondi(ctx, 86, 236, 340, 236, 54), C.OR, C.OR_OMBRE, 336);
    disque(ctx, 256, 330, 36, C.ENCRE);
    pave(ctx, 240, 334, 32, 82, 14, C.ENCRE);
    reflet(ctx, 122, 264, 76, 20, 0.55);
  },

  /** La palette : une couleur */
  palette(ctx) {
    const forme = () => {
      ctx.beginPath();
      ctx.ellipse(256, 262, 214, 176, -0.2, 0, TAU);
    };
    deuxTons(ctx, forme, C.CREME, C.CREME_OMBRE, 372);
    disque(ctx, 148, 244, 40, C.CORAIL);
    disque(ctx, 222, 160, 38, C.OR);
    disque(ctx, 326, 154, 36, C.VERT);
    disque(ctx, 400, 228, 34, C.BLEU);
    disque(ctx, 176, 340, 34, C.VIOLET);
    // Le trou du pouce : un vrai trou, qui laisse voir le fond
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    disque(ctx, 320, 322, 46, '#000');
    ctx.restore();
  },

  /** Le QR code */
  qr(ctx) {
    pave(ctx, 60, 76, 392, 392, 60, C.CREME_OMBRE);
    pave(ctx, 60, 54, 392, 392, 60, C.CREME);
    const repere = (x, y) => {
      pave(ctx, x, y, 124, 124, 26, C.ENCRE);
      pave(ctx, x + 26, y + 26, 72, 72, 14, C.CREME);
      pave(ctx, x + 44, y + 44, 36, 36, 8, C.CORAIL);
    };
    repere(98, 92);
    repere(290, 92);
    repere(98, 284);
    pave(ctx, 290, 284, 52, 52, 12, C.ENCRE);
    pave(ctx, 362, 284, 52, 52, 12, C.CORAIL);
    pave(ctx, 290, 356, 52, 52, 12, C.CORAIL);
    pave(ctx, 362, 356, 52, 52, 12, C.ENCRE);
  },

  /** La bulle : une citation */
  citation(ctx) {
    polygone(ctx, [[130, 330], [112, 462], [256, 350]], C.CORAIL);
    deuxTons(ctx, () => rectArrondi(ctx, 50, 66, 412, 300, 96), C.CORAIL, C.CORAIL_OMBRE, 350);
    trait(ctx, [[146, 176], [366, 176]], 36, C.CREME);
    trait(ctx, [[146, 256], [296, 256]], 36, C.CREME);
    reflet(ctx, 120, 96, 110, 18, 0.45);
  },

  /** Le sablier : patiente un instant */
  sablier(ctx) {
    const verre = () => {
      ctx.beginPath();
      ctx.moveTo(138, 104);
      ctx.lineTo(374, 104);
      ctx.lineTo(286, 256);
      ctx.lineTo(374, 408);
      ctx.lineTo(138, 408);
      ctx.lineTo(226, 256);
      ctx.closePath();
    };
    deuxTons(ctx, verre, C.CREME, C.CREME_OMBRE, 300);
    polygone(ctx, [[190, 164], [322, 164], [256, 252]], C.OR);
    polygone(ctx, [[176, 408], [336, 408], [256, 318]], C.OR);
    trait(ctx, [[256, 250], [256, 330]], 14, C.OR);
    pave(ctx, 96, 52, 320, 64, 28, C.CORAIL);
    pave(ctx, 96, 396, 320, 64, 28, C.CORAIL_OMBRE);
  },

  /** Le maillon : un lien */
  lien(ctx) {
    const maillon = (couleur) => {
      ctx.save();
      ctx.strokeStyle = couleur;
      ctx.lineWidth = 54;
      rectArrondi(ctx, -130, -70, 260, 140, 70);
      ctx.stroke();
      ctx.restore();
    };
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-Math.PI / 4);
    ctx.save();
    ctx.translate(96, 0);
    maillon(C.CREME);
    ctx.restore();
    ctx.save();
    ctx.translate(-96, 0);
    maillon(C.CORAIL);
    ctx.restore();
    // Le maillon crème repasse par-dessus à un bout : les deux s'entrelacent
    ctx.save();
    ctx.beginPath();
    ctx.rect(-40, -120, 80, 120);
    ctx.clip();
    ctx.translate(96, 0);
    maillon(C.CREME);
    ctx.restore();
    ctx.restore();
  },

  /** Le sens interdit : le salon piège */
  interdit(ctx) {
    disque(ctx, 264, 266, 206, C.ROUGE_OMBRE);
    disque(ctx, 256, 256, 206, C.ROUGE);
    pave(ctx, 116, 214, 280, 84, 28, C.CREME);
    reflet(ctx, 118, 110, 70, 24, 0.45);
  },

  /** Le pot de miel : c'est le nom de ce genre de piège */
  miel(ctx) {
    deuxTons(ctx, () => rectArrondi(ctx, 86, 150, 340, 312, 110), C.OR, C.OR_OMBRE, 340);
    pave(ctx, 106, 110, 300, 70, 26, C.CREME);
    trait(ctx, [[112, 176], [400, 176]], 14, C.CORAIL);
    // Le miel qui coule sous le couvercle
    ctx.fillStyle = C.OR;
    ctx.beginPath();
    ctx.moveTo(150, 180);
    ctx.lineTo(362, 180);
    ctx.quadraticCurveTo(360, 230, 330, 226);
    ctx.quadraticCurveTo(300, 260, 280, 214);
    ctx.quadraticCurveTo(250, 250, 220, 212);
    ctx.quadraticCurveTo(170, 240, 150, 180);
    ctx.fill();
    // L'étiquette
    pave(ctx, 160, 300, 192, 100, 20, C.CREME);
    courbe(ctx, [196, 350, 226, 322, 256, 378, 316, 350], 18, C.OR_OMBRE);
    reflet(ctx, 116, 220, 20, 110, 0.5);
  },

  /** La poignée de main : un partenariat */
  partenaire(ctx) {
    // Deux bras qui montent l'un vers l'autre et se serrent la main au sommet.
    // Chaque bras est dessiné le long de son axe : la main, puis la manche et son revers.
    const bras = (x, y, angle, manche, ombre, main) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      pave(ctx, 90, -64, 220, 128, 64, main);
      pave(ctx, -44, -80, 180, 160, 34, manche);
      pave(ctx, -44, 18, 180, 62, 30, ombre);
      pave(ctx, 104, -80, 38, 160, 16, C.CREME);
      ctx.restore();
    };
    const PENTE = 0.74;
    const BAS = 372;
    // Le bras de droite, derrière
    bras(446, BAS, Math.PI + PENTE, C.CORAIL, C.CORAIL_OMBRE, C.JAUNE_OMBRE);
    // Le bras de gauche, devant
    bras(66, BAS, -PENTE, C.VERT, C.VERT_OMBRE, C.JAUNE);
    // Les doigts de la main de droite, refermés sur celle de gauche
    ctx.save();
    ctx.translate(446, BAS);
    ctx.rotate(Math.PI + PENTE);
    for (const y of [8, 46]) pave(ctx, 246, y - 14, 76, 28, 14, C.JAUNE_OMBRE);
    ctx.restore();
    // Le pouce de la main de gauche, levé
    trait(ctx, [[262, 186], [286, 112]], 52, C.JAUNE);
    reflet(ctx, 252, 138, 16, 34, 0.45);
  },

  /** Le micro : un salon vocal */
  vocal(ctx) {
    arc(ctx, 256, 226, 138, Math.PI * 0.08, Math.PI * 0.92, 40, C.ARDOISE);
    trait(ctx, [[256, 366], [256, 430]], 40, C.ARDOISE);
    pave(ctx, 160, 420, 192, 48, 24, C.ARDOISE_OMBRE);
    deuxTons(ctx, () => rectArrondi(ctx, 178, 44, 156, 270, 78), C.CORAIL, C.CORAIL_OMBRE, 286);
    trait(ctx, [[214, 126], [298, 126]], 18, C.CREME);
    trait(ctx, [[214, 176], [298, 176]], 18, C.CREME);
    trait(ctx, [[214, 226], [298, 226]], 18, C.CREME);
    reflet(ctx, 200, 70, 20, 44, 0.45);
  },
};

module.exports = { DESSINS };
