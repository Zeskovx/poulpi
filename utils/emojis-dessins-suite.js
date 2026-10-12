// ─────────────────────────────────────────────────────────────
//  emojis-dessins-suite.js — la suite des émojis du bot
//
//  Les dessins des panneaux : présentations, tickets, boîte à idées,
//  fiches, réglages. Même atelier, même trait que utils/emojis-dessins.js :
//  des aplats, deux tons, un reflet, et le contour d'encre posé ensuite.
//
//  Ajouter un émoji : un dessin ici, puis sa ligne dans utils/emojis.js.
// ─────────────────────────────────────────────────────────────

const {
  TAU, C, disque, rectArrondi, pave, reflet, polygone, trait, arc, deuxTons, coche,
} = require('./emojis-atelier');

/** Un doigt : une gélule posée sur (x, y), tournée de `angle`, sa tranche droite à l'ombre */
function doigt(ctx, x, y, longueur, largeur, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  pave(ctx, -largeur / 2, -longueur, largeur, longueur + 24, largeur / 2, C.JAUNE);
  pave(ctx, largeur * 0.12, -longueur + largeur * 0.42, largeur * 0.3, longueur - largeur * 0.3, largeur * 0.15, C.JAUNE_OMBRE);
  ctx.restore();
}

/** Une main ouverte, doigts en l'air, dans sa manche corail (repère : le poignet en (256, 486)) */
function mainOuverte(ctx) {
  doigt(ctx, 198, 276, 148, 58, -0.12);
  doigt(ctx, 252, 266, 170, 60, -0.03);
  doigt(ctx, 306, 272, 156, 58, 0.06);
  doigt(ctx, 354, 292, 122, 52, 0.17);
  doigt(ctx, 182, 384, 118, 60, -0.95); // le pouce
  pave(ctx, 164, 256, 222, 196, 70, C.JAUNE);
  pave(ctx, 336, 300, 34, 128, 17, C.JAUNE_OMBRE);
  pave(ctx, 170, 432, 212, 72, 18, C.CORAIL);
  ctx.fillStyle = C.CORAIL_OMBRE;
  ctx.fillRect(170, 454, 212, 12);
}

/** Un buste (une personne) : la tête ronde et les épaules */
function buste(ctx, cx, cy, k, face, ombre) {
  const epaules = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 150 * k, cy + 150 * k);
    ctx.bezierCurveTo(cx - 150 * k, cy + 30 * k, cx - 90 * k, cy - 6 * k, cx, cy - 6 * k);
    ctx.bezierCurveTo(cx + 90 * k, cy - 6 * k, cx + 150 * k, cy + 30 * k, cx + 150 * k, cy + 150 * k);
    ctx.closePath();
  };
  deuxTons(ctx, epaules, face, ombre, cx + 60 * k);
  const tete = () => {
    ctx.beginPath();
    ctx.arc(cx, cy - 110 * k, 84 * k, 0, TAU);
  };
  deuxTons(ctx, tete, face, ombre, cx + 36 * k);
  reflet(ctx, cx - 58 * k, cy - 168 * k, 34 * k, 14 * k, 0.5);
}

const DESSINS = {
  /** La main qui salue : les présentations */
  salut(ctx) {
    trait(ctx, [[400, 104], [436, 150]], 20, C.CREME);
    trait(ctx, [[436, 70], [472, 130]], 20, C.CREME);
    ctx.save();
    ctx.translate(256, 486);
    ctx.rotate(0.28);
    ctx.translate(-256, -486);
    mainOuverte(ctx);
    ctx.restore();
  },

  /** La carte d'identité : le passeport d'une fiche */
  passeport(ctx) {
    const carte = () => rectArrondi(ctx, 50, 104, 412, 304, 44);
    deuxTons(ctx, carte, C.CREME, C.CREME_OMBRE, 400);
    // Le bandeau du haut, coupé à la forme de la carte
    ctx.save();
    carte();
    ctx.clip();
    ctx.fillStyle = C.CORAIL;
    ctx.fillRect(50, 104, 412, 76);
    ctx.fillStyle = C.CORAIL_OMBRE;
    ctx.fillRect(400, 104, 62, 76);
    ctx.restore();
    trait(ctx, [[98, 142], [214, 142]], 18, C.CREME);
    // La photo
    ctx.save();
    rectArrondi(ctx, 92, 214, 132, 152, 22);
    ctx.clip();
    ctx.fillStyle = C.CORAIL_CLAIR;
    ctx.fillRect(92, 214, 132, 152);
    buste(ctx, 158, 334, 0.5, C.CORAIL, C.CORAIL_OMBRE);
    ctx.restore();
    // Les lignes
    for (const [y, l] of [[236, 150], [290, 104], [344, 132]]) trait(ctx, [[262, y], [262 + l, y]], 20, C.ARDOISE);
  },

  /** Deux flèches qui tournent en rond : modifier, recommencer */
  boucle(ctx) {
    const R = 150;
    for (const [c, dx, dy] of [[C.CORAIL_OMBRE, 6, 9], [C.CORAIL, 0, 0]]) {
      for (const depart of [-0.2, Math.PI - 0.2]) {
        const fin = depart + 2.2;
        arc(ctx, 256 + dx, 256 + dy, R, depart, fin, 60, c);
        // La pointe, posée au bout de l'arc, dans le sens de la rotation
        ctx.save();
        ctx.translate(256 + dx + Math.cos(fin) * R, 256 + dy + Math.sin(fin) * R);
        ctx.rotate(fin + Math.PI / 2);
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.lineWidth = 22;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(84, 0);
        ctx.lineTo(-6, -64);
        ctx.lineTo(-6, 64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  },

  /** La manette : ce qui te branche */
  manette(ctx) {
    const corps = () => {
      rectArrondi(ctx, 66, 160, 380, 184, 86);
      ctx.moveTo(238, 330);
      ctx.arc(150, 330, 88, 0, TAU);
      ctx.moveTo(450, 330);
      ctx.arc(362, 330, 88, 0, TAU);
    };
    deuxTons(ctx, corps, C.ARDOISE, C.ARDOISE_OMBRE, 380);
    trait(ctx, [[160, 216], [160, 302]], 30, C.CREME);
    trait(ctx, [[117, 259], [203, 259]], 30, C.CREME);
    disque(ctx, 356, 216, 22, C.VERT);
    disque(ctx, 400, 258, 22, C.CORAIL);
    disque(ctx, 356, 300, 22, C.BLEU);
    disque(ctx, 312, 258, 22, C.OR);
    reflet(ctx, 106, 180, 70, 20, 0.45);
  },

  /** Le cerveau : la personnalité */
  cerveau(ctx) {
    const forme = () => {
      ctx.beginPath();
      ctx.moveTo(256, 96);
      ctx.bezierCurveTo(320, 60, 420, 90, 430, 180);
      ctx.bezierCurveTo(480, 230, 450, 340, 390, 360);
      ctx.bezierCurveTo(370, 420, 290, 436, 256, 400);
      ctx.bezierCurveTo(222, 436, 142, 420, 122, 360);
      ctx.bezierCurveTo(62, 340, 32, 230, 82, 180);
      ctx.bezierCurveTo(92, 90, 192, 60, 256, 96);
      ctx.closePath();
    };
    deuxTons(ctx, forme, C.ROSE, C.ROSE_OMBRE, 330);
    trait(ctx, [[256, 110], [256, 390]], 14, C.ROSE_OMBRE);
    for (const s of [-1, 1]) {
      arc(ctx, 256 + s * 96, 190, 44, s > 0 ? Math.PI * 0.9 : -0.1, s > 0 ? Math.PI * 2.1 : Math.PI * 1.1, 14, C.ROSE_OMBRE);
      arc(ctx, 256 + s * 110, 300, 40, s > 0 ? Math.PI * 1.1 : -0.3, s > 0 ? Math.PI * 2.3 : Math.PI * 0.9, 14, C.ROSE_OMBRE);
    }
    reflet(ctx, 116, 170, 20, 70, 0.5);
  },

  /** Le billet : un ticket */
  ticket(ctx) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-0.2);
    const billet = () => {
      ctx.beginPath();
      ctx.moveTo(-200, -120);
      ctx.lineTo(200, -120);
      ctx.lineTo(200, -40);
      ctx.arc(200, 0, 40, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(200, 120);
      ctx.lineTo(-200, 120);
      ctx.lineTo(-200, 40);
      ctx.arc(-200, 0, 40, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
    };
    billet();
    ctx.fillStyle = C.CREME;
    ctx.fill();
    // Le talon corail et l'ombre du bas, coupés à la forme du billet
    ctx.save();
    billet();
    ctx.clip();
    ctx.fillStyle = C.CORAIL;
    ctx.fillRect(84, -130, 130, 260);
    ctx.fillStyle = C.CREME_OMBRE;
    ctx.fillRect(-210, 80, 294, 60);
    ctx.restore();
    for (let y = -96; y <= 96; y += 38) disque(ctx, 84, y, 9, C.ARDOISE_OMBRE);
    trait(ctx, [[-140, -44], [16, -44]], 26, C.CORAIL);
    trait(ctx, [[-140, 16], [-44, 16]], 26, C.CORAIL_CLAIR);
    ctx.restore();
  },

  /** Le marteau et la clé croisés : l'aide */
  outils(ctx) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(Math.PI / 4);
    pave(ctx, -22, -40, 44, 250, 16, C.BOIS);
    deuxTons(ctx, () => rectArrondi(ctx, -100, -190, 200, 90, 18), C.ARDOISE, C.ARDOISE_OMBRE, 60);
    ctx.restore();
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-Math.PI / 4);
    pave(ctx, -24, -150, 48, 330, 20, C.ARGENT);
    disque(ctx, 0, -170, 64, C.ARGENT);
    // La mâchoire de la clé : un vrai creux, qui laisse voir le fond
    ctx.globalCompositeOperation = 'destination-out';
    pave(ctx, -22, -250, 44, 80, 8, '#000');
    ctx.restore();
  },

  /** Le gyrophare : un signalement */
  alerte(ctx) {
    for (const [x0, y0, x1, y1] of [[96, 190, 50, 160], [416, 190, 462, 160], [150, 96, 116, 50], [362, 96, 396, 50], [256, 70, 256, 26]]) {
      trait(ctx, [[x0, y0], [x1, y1]], 22, C.OR);
    }
    const dome = () => {
      ctx.beginPath();
      ctx.moveTo(126, 380);
      ctx.lineTo(126, 260);
      ctx.arc(256, 260, 130, Math.PI, 0);
      ctx.lineTo(386, 380);
      ctx.closePath();
    };
    deuxTons(ctx, dome, C.ROUGE, C.ROUGE_OMBRE, 320);
    reflet(ctx, 164, 190, 22, 110, 0.55);
    pave(ctx, 80, 370, 352, 92, 24, C.ARDOISE);
    pave(ctx, 80, 424, 352, 38, 18, C.ARDOISE_OMBRE);
  },

  /** L'ampoule : une idée */
  idee(ctx) {
    const verre = () => {
      ctx.beginPath();
      ctx.arc(256, 206, 156, Math.PI * 0.78, Math.PI * 0.22);
      ctx.lineTo(316, 372);
      ctx.lineTo(196, 372);
      ctx.closePath();
    };
    deuxTons(ctx, verre, C.OR, C.OR_OMBRE, 336);
    // Le filament
    trait(ctx, [[206, 236], [232, 296], [256, 240], [280, 296], [306, 236]], 16, C.CREME);
    // Le culot
    pave(ctx, 186, 360, 140, 46, 16, C.ARDOISE);
    pave(ctx, 196, 402, 120, 40, 16, C.ARDOISE_OMBRE);
    pave(ctx, 222, 438, 68, 32, 14, C.ARDOISE);
    reflet(ctx, 146, 132, 30, 90, 0.5);
  },

  /** La punaise : le statut d'une idée */
  punaise(ctx) {
    ctx.save();
    ctx.translate(256, 250);
    ctx.rotate(0.62);
    trait(ctx, [[0, 70], [0, 222]], 22, C.ARDOISE);
    const corps = () => {
      ctx.beginPath();
      ctx.moveTo(-72, 34);
      ctx.lineTo(-52, -130);
      ctx.lineTo(52, -130);
      ctx.lineTo(72, 34);
      ctx.closePath();
    };
    deuxTons(ctx, corps, C.CORAIL, C.CORAIL_OMBRE, 14);
    deuxTons(ctx, () => rectArrondi(ctx, -132, 14, 264, 66, 30), C.CORAIL, C.CORAIL_OMBRE, 40);
    deuxTons(ctx, () => rectArrondi(ctx, -104, -196, 208, 78, 36), C.CORAIL_CLAIR, C.CORAIL, 40);
    ctx.restore();
  },

  /** La loupe : une idée proche existe déjà */
  loupe(ctx) {
    trait(ctx, [[322, 322], [446, 446]], 76, C.BOIS_OMBRE);
    trait(ctx, [[322, 322], [436, 436]], 60, C.BOIS);
    disque(ctx, 212, 212, 148, C.ARDOISE);
    disque(ctx, 212, 212, 108, C.BLEU_CLAIR);
    arc(ctx, 212, 212, 72, Math.PI * 1.05, Math.PI * 1.45, 22, C.BLANC);
  },

  /** L'urne : les votes */
  urne(ctx) {
    ctx.save();
    ctx.translate(256, 150);
    ctx.rotate(0.14);
    pave(ctx, -80, -110, 160, 150, 12, C.CREME);
    for (const y of [-80, -50, -20]) trait(ctx, [[-50, y], [50, y]], 12, C.CREME_OMBRE);
    ctx.restore();
    deuxTons(ctx, () => rectArrondi(ctx, 80, 190, 352, 270, 26), C.BLEU, C.BLEU_OMBRE, 380);
    pave(ctx, 66, 172, 380, 50, 18, C.BLEU_OMBRE);
    pave(ctx, 176, 184, 160, 20, 10, C.ENCRE);
    pave(ctx, 176, 300, 160, 90, 16, C.CREME);
    trait(ctx, [[206, 344], [236, 370], [302, 318]], 22, C.VERT);
  },

  /** La maison : la fiche du serveur */
  maison(ctx) {
    deuxTons(ctx, () => rectArrondi(ctx, 104, 226, 304, 236, 16), C.CREME, C.CREME_OMBRE, 320);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 36;
    ctx.strokeStyle = C.CORAIL;
    ctx.fillStyle = C.CORAIL;
    ctx.beginPath();
    ctx.moveTo(64, 250);
    ctx.lineTo(256, 80);
    ctx.lineTo(448, 250);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    polygone(ctx, [[256, 80], [448, 250], [256, 250]], C.CORAIL_OMBRE);
    pave(ctx, 334, 104, 50, 100, 8, C.CORAIL_OMBRE);
    pave(ctx, 206, 326, 100, 136, 16, C.BOIS);
    disque(ctx, 286, 396, 10, C.OR);
    pave(ctx, 130, 286, 54, 54, 10, C.BLEU_CLAIR);
    pave(ctx, 328, 286, 54, 54, 10, C.BLEU_CLAIR);
  },

  /** Le buste : la fiche d'un membre */
  membre(ctx) {
    buste(ctx, 256, 300, 1.25, C.CORAIL, C.CORAIL_OMBRE);
  },

  /** Le cadenas ouvert : un salon rouvert */
  ouvert(ctx) {
    arc(ctx, 256, 168, 96, Math.PI, TAU, 56, C.ARDOISE);
    trait(ctx, [[160, 168], [160, 270]], 56, C.ARDOISE);
    trait(ctx, [[352, 168], [352, 184]], 56, C.ARDOISE_OMBRE);
    deuxTons(ctx, () => rectArrondi(ctx, 86, 236, 340, 236, 54), C.OR, C.OR_OMBRE, 336);
    disque(ctx, 256, 330, 36, C.ENCRE);
    pave(ctx, 240, 334, 32, 82, 14, C.ENCRE);
    reflet(ctx, 122, 264, 76, 20, 0.55);
  },

  /** Le parchemin roulé : le règlement */
  reglement(ctx) {
    deuxTons(ctx, () => rectArrondi(ctx, 118, 96, 276, 320, 16), C.CREME, C.CREME_OMBRE, 350);
    for (const [y, l] of [[170, 190], [220, 220], [270, 170], [320, 206]]) trait(ctx, [[160, y], [160 + l, y]], 20, C.ARDOISE);
    for (const y of [70, 386]) {
      pave(ctx, 84, y, 344, 58, 29, C.CORAIL);
      pave(ctx, 84, y + 32, 344, 26, 13, C.CORAIL_OMBRE);
      disque(ctx, 84, y + 29, 22, C.OR);
      disque(ctx, 428, y + 29, 22, C.OR);
    }
  },

  /** Le crayon : modifier un texte */
  crayon(ctx) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(Math.PI / 4);
    pave(ctx, -52, -236, 104, 80, 26, C.CORAIL);
    pave(ctx, -52, -184, 104, 44, 6, C.ARGENT);
    pave(ctx, 14, -184, 38, 44, 6, C.ARGENT_OMBRE);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.rect(-52, -144, 104, 250); }, C.OR, C.OR_OMBRE, 14);
    polygone(ctx, [[-52, 104], [52, 104], [0, 228]], C.CREME);
    polygone(ctx, [[-21, 178], [21, 178], [0, 228]], C.ENCRE);
    ctx.restore();
  },

  /** L'engrenage : les réglages */
  reglage(ctx) {
    const roue = () => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.translate(256, 256);
        ctx.rotate((i / 8) * TAU);
        ctx.rect(-40, -208, 80, 90);
        ctx.restore();
      }
      ctx.moveTo(256 + 164, 256);
      ctx.arc(256, 256, 164, 0, TAU);
    };
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 24;
    ctx.strokeStyle = C.ARDOISE;
    roue();
    ctx.stroke();
    ctx.restore();
    deuxTons(ctx, roue, C.ARDOISE, C.ARDOISE_OMBRE, 320);
    disque(ctx, 256, 256, 70, C.CREME);
    reflet(ctx, 150, 146, 50, 20, 0.45);
  },

  /** Le bouclier : l'équipe du serveur */
  bouclier(ctx) {
    const ecu = () => {
      ctx.beginPath();
      ctx.moveTo(256, 44);
      ctx.bezierCurveTo(320, 92, 384, 104, 440, 104);
      ctx.bezierCurveTo(440, 300, 380, 420, 256, 474);
      ctx.bezierCurveTo(132, 420, 72, 300, 72, 104);
      ctx.bezierCurveTo(128, 104, 192, 92, 256, 44);
      ctx.closePath();
    };
    deuxTons(ctx, ecu, C.BLEU, C.BLEU_OMBRE, 256);
    coche(ctx, 256, 252, 0.9, C.CREME, 58);
    reflet(ctx, 118, 150, 26, 90, 0.4);
  },
};

module.exports = { DESSINS };
