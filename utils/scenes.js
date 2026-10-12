// ─────────────────────────────────────────────────────────────
//  scenes.js — les dessins des bannières (depuis la 4.5)
//
//  Chaque bannière montre un dessin de son sujet : une boîte aux lettres
//  pour les tickets, un cadeau et ses ballons pour les giveaways, une
//  ampoule pour les idées… Des objets que tout le monde reconnaît, pour
//  aller à n'importe quel serveur (jeu, communauté, projet, boutique).
//
//  Chaque dessin tient dans un carré de 512, avec l'atelier des émojis
//  (utils/emojis-atelier.js) : des aplats, deux tons, un reflet, puis le
//  contour d'encre posé tout autour. utils/habillage.js le pose ensuite
//  sur l'aplat de couleur de la bannière.
//
//  Ajouter un dessin : une fonction ici, puis son nom dans la ligne
//  `scene` d'un motif de utils/habillage.js.
// ─────────────────────────────────────────────────────────────

const {
  TAU, C, disque, rectArrondi, pave, reflet, polygone, trait, courbe, arc, deuxTons, coche,
} = require('./emojis-atelier');

const VERRE = '#bfe3f5';
const ECRAN = '#27323b';

/** Une forme remplie de deux bandes de couleur, coupées à sa silhouette (un bandeau en haut d'une carte) */
function bandeau(ctx, tracer, y, h, face, ombre, x) {
  ctx.save();
  tracer();
  ctx.clip();
  ctx.fillStyle = face;
  ctx.fillRect(0, y, 512, h);
  ctx.fillStyle = ombre;
  ctx.fillRect(x, y, 512, h);
  ctx.restore();
}

const SCENES = {
  /** La boîte aux lettres, une enveloppe qui dépasse : les tickets */
  boite(ctx) {
    pave(ctx, 226, 330, 60, 150, 12, C.BOIS_OMBRE);
    pave(ctx, 150, 452, 212, 34, 17, C.BOIS);
    ctx.save();
    ctx.translate(250, 150);
    ctx.rotate(-0.2);
    deuxTons(ctx, () => rectArrondi(ctx, -112, -86, 224, 160, 18), C.CREME, C.CREME_OMBRE, 60);
    trait(ctx, [[-94, -68], [0, 8], [94, -68]], 14, C.ARDOISE);
    ctx.restore();
    deuxTons(ctx, () => rectArrondi(ctx, 66, 176, 372, 190, 46), C.CORAIL, C.CORAIL_OMBRE, 336);
    pave(ctx, 118, 212, 250, 30, 15, C.ENCRE);
    pave(ctx, 140, 286, 150, 22, 11, C.CORAIL_CLAIR);
    trait(ctx, [[452, 310], [452, 190]], 16, C.ARDOISE);
    pave(ctx, 398, 172, 66, 46, 10, C.OR);
    reflet(ctx, 98, 204, 16, 70, 0.4);
  },

  /** Le cadeau et ses deux ballons : un giveaway */
  cadeau(ctx) {
    for (const [x, y, face, ombre] of [[146, 132, C.BLEU, C.BLEU_OMBRE], [376, 108, C.OR, C.OR_OMBRE]]) {
      courbe(ctx, [x, y + 84, x - 22, y + 150, x + 32, y + 200, 256, 290], 8, C.ARDOISE);
      deuxTons(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y, 72, 86, 0, 0, TAU); }, face, ombre, x + 24);
      polygone(ctx, [[x - 15, y + 100], [x + 15, y + 100], [x, y + 80]], ombre);
      reflet(ctx, x - 42, y - 48, 16, 46, 0.45);
    }
    deuxTons(ctx, () => rectArrondi(ctx, 110, 314, 292, 170, 24), C.CORAIL, C.CORAIL_OMBRE, 322);
    deuxTons(ctx, () => rectArrondi(ctx, 90, 262, 332, 76, 22), C.CORAIL_CLAIR, C.CORAIL, 342);
    pave(ctx, 228, 262, 56, 222, 8, C.CREME);
    pave(ctx, 268, 262, 16, 222, 6, C.CREME_OMBRE);
    for (const sens of [-1, 1]) {
      ctx.save();
      ctx.translate(256, 260);
      ctx.scale(sens, 1);
      ctx.fillStyle = sens < 0 ? C.CREME : C.CREME_OMBRE;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-30, -84, -122, -76, -98, -22);
      ctx.bezierCurveTo(-82, 10, -30, 8, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    disque(ctx, 256, 258, 24, C.CREME);
  },

  /** Le coffre ouvert, plein d'or : un concours */
  coffre(ctx) {
    deuxTons(ctx, () => { ctx.beginPath(); ctx.moveTo(84, 262); ctx.bezierCurveTo(84, 84, 428, 84, 428, 262); ctx.closePath(); }, C.BOIS, C.BOIS_OMBRE, 336);
    pave(ctx, 234, 120, 44, 140, 8, C.OR);
    for (const [x, y, r, c] of [[156, 262, 40, C.OR_OMBRE], [372, 266, 36, C.OR_OMBRE], [222, 240, 44, C.OR], [306, 250, 42, C.OR], [262, 220, 30, C.JAUNE]]) disque(ctx, x, y, r, c);
    deuxTons(ctx, () => rectArrondi(ctx, 66, 266, 380, 196, 32), C.BOIS, C.BOIS_OMBRE, 340);
    pave(ctx, 66, 266, 380, 40, 16, C.OR);
    pave(ctx, 340, 266, 106, 40, 16, C.OR_OMBRE);
    pave(ctx, 234, 266, 44, 196, 8, C.OR);
    disque(ctx, 256, 356, 30, C.OR_OMBRE);
    disque(ctx, 256, 356, 13, C.ENCRE);
    reflet(ctx, 98, 330, 18, 92, 0.35);
  },

  /** Le bouclier et son point d'exclamation : un signalement, un message important */
  bouclier(ctx) {
    const forme = () => {
      ctx.beginPath();
      ctx.moveTo(256, 36);
      ctx.bezierCurveTo(330, 94, 400, 104, 444, 104);
      ctx.bezierCurveTo(444, 300, 382, 420, 256, 482);
      ctx.bezierCurveTo(130, 420, 68, 300, 68, 104);
      ctx.bezierCurveTo(112, 104, 182, 94, 256, 36);
      ctx.closePath();
    };
    deuxTons(ctx, forme, C.ROUGE, C.ROUGE_OMBRE, 256);
    pave(ctx, 226, 136, 60, 192, 30, C.CREME);
    disque(ctx, 256, 380, 34, C.CREME);
    reflet(ctx, 116, 150, 20, 110, 0.35);
  },

  /** Deux pièces de puzzle qui s'emboîtent : un partenariat */
  puzzle(ctx) {
    disque(ctx, 356, 146, 40, C.VERT);
    deuxTons(ctx, () => rectArrondi(ctx, 256, 150, 204, 216, 30), C.VERT, C.VERT_OMBRE, 394);
    disque(ctx, 154, 372, 40, C.CORAIL_OMBRE);
    deuxTons(ctx, () => rectArrondi(ctx, 52, 150, 204, 216, 30), C.CORAIL, C.CORAIL_OMBRE, 190);
    disque(ctx, 266, 258, 42, C.CORAIL_OMBRE);
    reflet(ctx, 82, 180, 62, 16, 0.4);
    reflet(ctx, 286, 180, 50, 16, 0.4);
  },

  /** Le livre ouvert, ses lignes cochées : le règlement */
  livre(ctx) {
    pave(ctx, 34, 146, 444, 290, 28, C.CORAIL_OMBRE);
    pave(ctx, 330, 400, 44, 84, 6, C.ROUGE);
    deuxTons(ctx, () => rectArrondi(ctx, 58, 120, 198, 286, 20), C.CREME, C.CREME_OMBRE, 226);
    deuxTons(ctx, () => rectArrondi(ctx, 256, 120, 198, 286, 20), C.CREME, C.CREME_OMBRE, 424);
    for (const y of [186, 242, 298, 354]) {
      coche(ctx, 104, y - 4, 0.2, C.VERT, 70);
      trait(ctx, [[140, y], [222, y]], 14, C.ARDOISE);
      trait(ctx, [[292, y], [y === 354 ? 366 : 418, y]], 14, C.ARDOISE);
    }
  },

  /** Le badge au bout de son cordon : les présentations, un profil */
  badge(ctx) {
    courbe(ctx, [172, 16, 188, 110, 230, 130, 256, 150], 22, C.BLEU);
    courbe(ctx, [340, 16, 324, 110, 282, 130, 256, 150], 22, C.BLEU_OMBRE);
    pave(ctx, 224, 134, 64, 46, 12, C.ARDOISE);
    const carte = () => rectArrondi(ctx, 92, 166, 328, 312, 34);
    deuxTons(ctx, carte, C.CREME, C.CREME_OMBRE, 352);
    bandeau(ctx, carte, 166, 86, C.CORAIL, C.CORAIL_OMBRE, 352);
    trait(ctx, [[146, 210], [300, 210]], 18, C.CREME);
    disque(ctx, 184, 334, 40, C.ARDOISE);
    pave(ctx, 134, 384, 100, 62, 30, C.ARDOISE);
    for (const [y, l] of [[312, 110], [358, 80], [404, 110]]) trait(ctx, [[270, y], [270 + l, y]], 16, C.ARDOISE);
  },

  /** Trois étiquettes sur leur anneau : les rôles */
  etiquettes(ctx) {
    for (const [angle, face, ombre] of [[-0.52, C.VERT, C.VERT_OMBRE], [0.46, C.VIOLET, C.VIOLET_OMBRE], [-0.03, C.CORAIL, C.CORAIL_OMBRE]]) {
      ctx.save();
      ctx.translate(256, 112);
      ctx.rotate(angle);
      const forme = () => {
        ctx.beginPath();
        ctx.moveTo(-86, 62);
        ctx.lineTo(0, -28);
        ctx.lineTo(86, 62);
        ctx.lineTo(86, 332);
        ctx.quadraticCurveTo(86, 360, 58, 360);
        ctx.lineTo(-58, 360);
        ctx.quadraticCurveTo(-86, 360, -86, 332);
        ctx.closePath();
      };
      deuxTons(ctx, forme, face, ombre, 30);
      disque(ctx, 0, 46, 20, C.ENCRE);
      trait(ctx, [[-44, 160], [44, 160]], 16, C.CREME);
      trait(ctx, [[-44, 212], [16, 212]], 16, C.CREME);
      ctx.restore();
    }
    arc(ctx, 256, 96, 44, Math.PI * 0.95, Math.PI * 2.05, 14, C.ARDOISE);
  },

  /** La porte entrouverte, la lumière dedans : la bienvenue */
  porte(ctx) {
    pave(ctx, 92, 46, 328, 436, 22, C.BOIS_OMBRE);
    pave(ctx, 124, 78, 264, 404, 10, C.JAUNE);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.moveTo(124, 78); ctx.lineTo(300, 118); ctx.lineTo(300, 482); ctx.lineTo(124, 482); ctx.closePath(); }, C.CORAIL, C.CORAIL_OMBRE, 240);
    pave(ctx, 156, 160, 110, 120, 10, C.CORAIL_OMBRE);
    disque(ctx, 268, 320, 16, C.OR);
    pave(ctx, 120, 458, 300, 30, 12, C.VERT);
    pave(ctx, 330, 458, 90, 30, 12, C.VERT_OMBRE);
  },

  /** Trois colonnes, trois hauteurs : un sondage */
  colonnes(ctx) {
    pave(ctx, 46, 420, 420, 52, 22, C.ARDOISE);
    pave(ctx, 330, 420, 136, 52, 22, C.ARDOISE_OMBRE);
    for (const [x, y, face, ombre] of [[76, 250, C.VERT, C.VERT_OMBRE], [204, 96, C.CORAIL, C.CORAIL_OMBRE], [332, 180, C.BLEU, C.BLEU_OMBRE]]) {
      deuxTons(ctx, () => rectArrondi(ctx, x, y, 104, 432 - y, 18), face, ombre, x + 66);
      pave(ctx, x - 12, y - 6, 128, 44, 18, face);
      pave(ctx, x + 66, y - 6, 50, 44, 18, ombre);
      reflet(ctx, x + 16, y + 56, 14, Math.min(90, 400 - y - 80), 0.4);
    }
  },

  /** L'ampoule allumée : une idée, une nouveauté */
  ampoule(ctx) {
    for (const a of [-1.25, -0.62, 0, 0.62, 1.25]) trait(ctx, [[256 + Math.sin(a) * 196, 204 - Math.cos(a) * 196], [256 + Math.sin(a) * 236, 204 - Math.cos(a) * 236]], 18, C.OR);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.arc(256, 204, 148, 0.72 * Math.PI, 0.28 * Math.PI); ctx.lineTo(318, 378); ctx.lineTo(194, 378); ctx.closePath(); }, C.JAUNE, C.JAUNE_OMBRE, 318);
    courbe(ctx, [214, 300, 214, 216, 298, 216, 298, 300], 12, C.OR_OMBRE);
    deuxTons(ctx, () => rectArrondi(ctx, 188, 370, 136, 88, 18), C.ARDOISE, C.ARDOISE_OMBRE, 284);
    trait(ctx, [[196, 402], [316, 402]], 8, C.ARDOISE_OMBRE);
    pave(ctx, 222, 450, 68, 36, 14, C.ARDOISE_OMBRE);
    reflet(ctx, 164, 126, 22, 72, 0.55);
  },

  /** Le mégaphone et ses ondes : une annonce */
  megaphone(ctx) {
    for (const r of [70, 124]) arc(ctx, 352, 222, r, -0.6, 0.6, 16, C.OR);
    ctx.save();
    ctx.translate(226, 236);
    ctx.rotate(-0.12);
    pave(ctx, -44, 56, 56, 160, 20, C.ARDOISE_OMBRE);
    pave(ctx, -196, -52, 60, 104, 18, C.ARDOISE);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.moveTo(-150, -46); ctx.lineTo(118, -150); ctx.lineTo(118, 150); ctx.lineTo(-150, 46); ctx.closePath(); }, C.CORAIL, C.CORAIL_OMBRE, 20);
    pave(ctx, 100, -166, 42, 332, 20, C.CREME);
    reflet(ctx, -112, -34, 150, 14, 0.35);
    ctx.restore();
  },

  /** La fusée qui décolle sur son nuage : une mise à jour */
  fusee(ctx) {
    for (const [x, y, r] of [[136, 446, 46], [212, 462, 40], [300, 456, 48], [378, 444, 40]]) disque(ctx, x, y, r, C.CREME_OMBRE);
    polygone(ctx, [[204, 366], [256, 474], [308, 366]], C.OR);
    polygone(ctx, [[230, 366], [256, 424], [282, 366]], C.CORAIL);
    polygone(ctx, [[178, 262], [104, 394], [196, 362]], C.CORAIL);
    polygone(ctx, [[334, 262], [408, 394], [316, 362]], C.CORAIL_OMBRE);
    const corps = () => {
      ctx.beginPath();
      ctx.moveTo(256, 14);
      ctx.bezierCurveTo(360, 100, 358, 276, 330, 374);
      ctx.lineTo(182, 374);
      ctx.bezierCurveTo(154, 276, 152, 100, 256, 14);
      ctx.closePath();
    };
    deuxTons(ctx, corps, C.CREME, C.CREME_OMBRE, 296);
    bandeau(ctx, corps, 0, 124, C.CORAIL, C.CORAIL_OMBRE, 296);
    disque(ctx, 256, 212, 54, C.ARDOISE);
    disque(ctx, 256, 212, 36, VERRE);
  },

  /** Deux bulles : la question, et la réponse qui arrive : les questions fréquentes */
  bulles(ctx) {
    deuxTons(ctx, () => rectArrondi(ctx, 232, 258, 244, 156, 52), C.CREME, C.CREME_OMBRE, 404);
    polygone(ctx, [[380, 400], [436, 400], [424, 462]], C.CREME_OMBRE);
    for (const x of [300, 356, 412]) disque(ctx, x, 336, 17, C.ARDOISE);
    deuxTons(ctx, () => rectArrondi(ctx, 36, 52, 310, 240, 72), C.CORAIL, C.CORAIL_OMBRE, 252);
    polygone(ctx, [[92, 270], [172, 270], [96, 356]], C.CORAIL);
    arc(ctx, 190, 146, 46, Math.PI * 1.06, Math.PI * 2.42, 32, C.CREME);
    trait(ctx, [[202, 190], [190, 204], [190, 212]], 32, C.CREME);
    disque(ctx, 190, 252, 19, C.CREME);
  },

  /** La cloche qui sonne : les notifications */
  cloche(ctx) {
    for (const r of [196, 240]) {
      arc(ctx, 256, 250, r, -0.7, -0.1, 16, C.OR);
      arc(ctx, 256, 250, r, Math.PI + 0.1, Math.PI + 0.7, 16, C.OR);
    }
    disque(ctx, 256, 424, 40, C.CORAIL);
    disque(ctx, 256, 88, 28, C.OR);
    const corps = () => {
      ctx.beginPath();
      ctx.moveTo(98, 376);
      ctx.bezierCurveTo(158, 330, 128, 104, 256, 104);
      ctx.bezierCurveTo(384, 104, 354, 330, 414, 376);
      ctx.closePath();
    };
    deuxTons(ctx, corps, C.OR, C.OR_OMBRE, 316);
    pave(ctx, 74, 352, 364, 50, 25, C.OR);
    pave(ctx, 316, 352, 122, 50, 25, C.OR_OMBRE);
    reflet(ctx, 176, 162, 22, 96, 0.5);
  },

  /** L'écran et sa ligne de commande : les commandes */
  terminal(ctx) {
    pave(ctx, 206, 408, 100, 44, 8, C.ARDOISE_OMBRE);
    pave(ctx, 132, 444, 248, 34, 17, C.ARDOISE);
    const ecran = () => rectArrondi(ctx, 36, 74, 440, 340, 36);
    deuxTons(ctx, ecran, C.NUIT, ECRAN, 380);
    bandeau(ctx, ecran, 74, 66, C.ARDOISE, C.ARDOISE_OMBRE, 380);
    for (const [x, c] of [[84, C.ROUGE], [128, C.OR], [172, C.VERT]]) disque(ctx, x, 107, 14, c);
    trait(ctx, [[146, 196], [104, 292]], 22, C.VERT);
    trait(ctx, [[188, 246], [330, 246]], 22, C.CREME);
    pave(ctx, 352, 222, 24, 48, 6, C.CORAIL);
    trait(ctx, [[104, 344], [262, 344]], 22, C.ARDOISE);
  },

  /** La maison : le serveur */
  maison(ctx) {
    pave(ctx, 338, 92, 56, 120, 10, C.BOIS_OMBRE);
    deuxTons(ctx, () => rectArrondi(ctx, 92, 236, 328, 244, 18), C.CREME, C.CREME_OMBRE, 332);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.moveTo(256, 54); ctx.lineTo(474, 266); ctx.lineTo(38, 266); ctx.closePath(); }, C.CORAIL, C.CORAIL_OMBRE, 256);
    deuxTons(ctx, () => rectArrondi(ctx, 214, 336, 84, 144, 14), C.BOIS, C.BOIS_OMBRE, 262);
    disque(ctx, 282, 410, 9, C.OR);
    for (const x of [122, 324]) {
      pave(ctx, x, 316, 68, 68, 10, VERRE);
      trait(ctx, [[x + 34, 316], [x + 34, 384]], 8, C.ARDOISE);
      trait(ctx, [[x, 350], [x + 68, 350]], 8, C.ARDOISE);
    }
  },

  /** Trois cadres accrochés : la vitrine des serveurs */
  cadres(ctx) {
    const cadre = (x, y, l, h, fond) => {
      deuxTons(ctx, () => rectArrondi(ctx, x, y, l, h, 14), C.BOIS, C.BOIS_OMBRE, x + l * 0.72);
      pave(ctx, x + 18, y + 18, l - 36, h - 36, 6, fond);
    };
    cadre(34, 84, 232, 176, VERRE);
    polygone(ctx, [[70, 242], [130, 150], [176, 208], [200, 178], [248, 242]], C.VERT);
    disque(ctx, 214, 138, 18, C.JAUNE);
    cadre(290, 50, 190, 250, C.JAUNE);
    disque(ctx, 385, 150, 40, C.CORAIL);
    pave(ctx, 330, 204, 110, 78, 40, C.CORAIL);
    cadre(60, 290, 200, 170, C.VIOLET);
    for (const [bx, by] of [[108, 340], [160, 392], [212, 340]]) disque(ctx, bx, by, 22, C.CREME);
    cadre(300, 330, 150, 130, C.BLEU);
    trait(ctx, [[330, 422], [362, 384], [392, 408], [420, 366]], 14, C.CREME);
  },

  /** La boule de cristal sur son pied : la boule magique */
  cristal(ctx) {
    deuxTons(ctx, () => { ctx.beginPath(); ctx.moveTo(126, 470); ctx.lineTo(168, 372); ctx.lineTo(344, 372); ctx.lineTo(386, 470); ctx.closePath(); }, C.OR, C.OR_OMBRE, 290);
    pave(ctx, 104, 452, 304, 36, 18, C.OR_OMBRE);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.arc(256, 222, 182, 0, TAU); }, C.VIOLET, C.VIOLET_OMBRE, 332);
    courbe(ctx, [160, 262, 216, 190, 296, 310, 356, 220], 24, C.ROSE);
    reflet(ctx, 138, 124, 30, 96, 0.5);
    disque(ctx, 336, 126, 16, C.BLANC);
  },

  /** La pièce lancée en l'air : pile ou face */
  jeton(ctx) {
    for (const [debut, fin] of [[1.08, 1.3], [1.7, 1.92]]) arc(ctx, 256, 330, 236, Math.PI * debut, Math.PI * fin, 16, C.ARDOISE);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.arc(256, 286, 176, 0, TAU); }, C.OR, C.OR_OMBRE, 334);
    arc(ctx, 256, 286, 130, 0, TAU, 14, C.OR_OMBRE);
    trait(ctx, [[226, 240], [262, 210], [262, 362]], 34, C.OR_OMBRE);
    trait(ctx, [[220, 366], [304, 366]], 34, C.OR_OMBRE);
    reflet(ctx, 132, 196, 26, 88, 0.5);
  },

  /** Le clap de cinéma : le studio GIF */
  clap(ctx) {
    deuxTons(ctx, () => rectArrondi(ctx, 56, 218, 400, 252, 26), C.NUIT, ECRAN, 366);
    for (const [y, l] of [[302, 250], [356, 180], [410, 250]]) trait(ctx, [[104, y], [104 + l, y]], 16, C.ARDOISE);
    ctx.save();
    ctx.translate(60, 212);
    ctx.rotate(-0.24);
    const barre = () => rectArrondi(ctx, 0, -88, 404, 80, 16);
    barre();
    ctx.fillStyle = C.CREME;
    ctx.fill();
    ctx.save();
    barre();
    ctx.clip();
    for (let x = 30; x < 440; x += 100) polygone(ctx, [[x, -88], [x + 48, -88], [x + 8, -8], [x - 40, -8]], C.ENCRE);
    ctx.restore();
    disque(ctx, 22, -48, 14, C.ARDOISE);
    ctx.restore();
  },

  /** L'agenda, une date entourée, des confettis : un événement */
  agenda(ctx) {
    for (const [x, y, r, c] of [[58, 96, 18, C.OR], [454, 150, 16, C.VERT], [474, 330, 14, C.BLEU], [40, 380, 16, C.VIOLET]]) disque(ctx, x, y, r, c);
    const page = () => rectArrondi(ctx, 82, 112, 348, 346, 46);
    deuxTons(ctx, page, C.CREME, C.CREME_OMBRE, 362);
    bandeau(ctx, page, 112, 96, C.CORAIL, C.CORAIL_OMBRE, 362);
    pave(ctx, 156, 64, 30, 98, 15, C.ARDOISE);
    pave(ctx, 326, 64, 30, 98, 15, C.ARDOISE_OMBRE);
    for (const [x, y] of [[130, 250], [224, 250], [318, 250], [130, 346], [318, 346]]) pave(ctx, x, y, 64, 62, 16, C.ARDOISE);
    pave(ctx, 224, 346, 64, 62, 16, C.CORAIL);
    arc(ctx, 256, 377, 56, 0, TAU, 12, C.ROUGE);
  },
};

module.exports = { SCENES };
