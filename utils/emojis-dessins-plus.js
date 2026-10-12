// ─────────────────────────────────────────────────────────────
//  emojis-dessins-plus.js — les émojis ajoutés à la 4.5
//
//  La cloche, la question, la bestiole (un bug), la fusée, la couronne,
//  la bouée, le robot, le cœur, le calendrier, les deux pouces et
//  l'éprouvette. Même atelier, même trait que utils/emojis-dessins.js :
//  des aplats, deux tons, un reflet, et le contour d'encre posé ensuite.
//
//  Ajouter un émoji : un dessin ici, puis sa ligne dans utils/emojis.js.
// ─────────────────────────────────────────────────────────────

const {
  TAU, C, disque, rectArrondi, pave, reflet, polygone, trait, courbe, arc, deuxTons,
} = require('./emojis-atelier');

/** Le pouce levé : la manchette, la paume, le pouce et les doigts repliés */
function pouceLeve(ctx) {
  deuxTons(ctx, () => rectArrondi(ctx, 62, 254, 96, 196, 24), C.BLEU, C.BLEU_OMBRE, 122);
  trait(ctx, [[232, 262], [262, 160], [252, 96]], 88, C.JAUNE);
  deuxTons(ctx, () => rectArrondi(ctx, 146, 236, 286, 220, 56), C.JAUNE, C.JAUNE_OMBRE, 356);
  for (const y of [296, 350, 404]) trait(ctx, [[306, y], [404, y]], 12, C.JAUNE_OMBRE);
  reflet(ctx, 228, 116, 20, 70, 0.45);
}

const DESSINS = {
  /** La cloche : les notifications */
  cloche(ctx) {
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

  /** Le point d'interrogation : une question, les questions fréquentes */
  question(ctx) {
    for (const [c, dx, dy] of [[C.CORAIL_OMBRE, 8, 10], [C.CORAIL, 0, 0]]) {
      arc(ctx, 256 + dx, 186 + dy, 98, Math.PI * 1.06, Math.PI * 2.42, 70, c);
      trait(ctx, [[282 + dx, 282 + dy], [256 + dx, 312 + dy], [256 + dx, 332 + dy]], 70, c);
      disque(ctx, 256 + dx, 432 + dy, 42, c);
    }
    reflet(ctx, 190, 112, 64, 18, 0.45);
  },

  /** La bestiole : un bug à signaler */
  insecte(ctx) {
    for (const sens of [-1, 1]) {
      for (const y of [214, 292, 370]) trait(ctx, [[256 + sens * 120, y], [256 + sens * 204, y - 34]], 24, C.NUIT);
      courbe(ctx, [256 + sens * 30, 96, 256 + sens * 48, 44, 256 + sens * 96, 30, 256 + sens * 110, 56], 18, C.NUIT);
    }
    disque(ctx, 256, 150, 86, C.NUIT);
    deuxTons(ctx, () => { ctx.beginPath(); ctx.ellipse(256, 306, 152, 166, 0, 0, TAU); }, C.ROUGE, C.ROUGE_OMBRE, 330);
    trait(ctx, [[256, 156], [256, 464]], 14, C.NUIT);
    for (const [x, y, r] of [[186, 250, 30], [326, 250, 30], [198, 376, 26], [314, 376, 26]]) disque(ctx, x, y, r, C.NUIT);
    disque(ctx, 224, 128, 17, C.CREME);
    disque(ctx, 288, 128, 17, C.CREME);
    reflet(ctx, 150, 236, 20, 74, 0.4);
  },

  /** La fusée : une mise à jour, un lancement */
  fusee(ctx) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(0.72);
    ctx.translate(-256, -256);
    polygone(ctx, [[200, 396], [256, 506], [312, 396]], C.OR);
    polygone(ctx, [[228, 396], [256, 456], [284, 396]], C.CORAIL);
    polygone(ctx, [[178, 292], [104, 424], [196, 392]], C.CORAIL);
    polygone(ctx, [[334, 292], [408, 424], [316, 392]], C.CORAIL_OMBRE);
    const corps = () => {
      ctx.beginPath();
      ctx.moveTo(256, 26);
      ctx.bezierCurveTo(360, 116, 358, 300, 330, 404);
      ctx.lineTo(182, 404);
      ctx.bezierCurveTo(154, 300, 152, 116, 256, 26);
      ctx.closePath();
    };
    deuxTons(ctx, corps, C.CREME, C.CREME_OMBRE, 296);
    ctx.save();
    corps();
    ctx.clip();
    ctx.fillStyle = C.CORAIL;
    ctx.fillRect(100, 0, 312, 136);
    ctx.fillStyle = C.CORAIL_OMBRE;
    ctx.fillRect(296, 0, 120, 136);
    ctx.restore();
    disque(ctx, 256, 232, 54, C.ARDOISE);
    disque(ctx, 256, 232, 36, C.BLEU_CLAIR);
    ctx.restore();
  },

  /** La couronne : le fondateur, le premier */
  couronne(ctx) {
    const forme = () => {
      ctx.beginPath();
      ctx.moveTo(74, 388);
      ctx.lineTo(52, 172);
      ctx.lineTo(160, 268);
      ctx.lineTo(256, 106);
      ctx.lineTo(352, 268);
      ctx.lineTo(460, 172);
      ctx.lineTo(438, 388);
      ctx.closePath();
    };
    deuxTons(ctx, forme, C.OR, C.OR_OMBRE, 332);
    for (const [x, y] of [[52, 168], [256, 102], [460, 168]]) disque(ctx, x, y, 30, C.OR);
    pave(ctx, 64, 366, 384, 70, 24, C.OR);
    pave(ctx, 332, 366, 116, 70, 24, C.OR_OMBRE);
    disque(ctx, 256, 401, 21, C.ROUGE);
    disque(ctx, 158, 401, 16, C.BLEU);
    disque(ctx, 354, 401, 16, C.BLEU);
    reflet(ctx, 104, 250, 18, 72, 0.45);
  },

  /** La bouée : le support, l'aide */
  bouee(ctx) {
    disque(ctx, 256, 256, 198, C.CREME);
    for (let quart = 0; quart < 4; quart++) {
      const debut = (quart * Math.PI) / 2 + 0.4;
      ctx.fillStyle = quart === 0 || quart === 3 ? C.CORAIL_OMBRE : C.CORAIL;
      ctx.beginPath();
      ctx.moveTo(256, 256);
      ctx.arc(256, 256, 198, debut, debut + Math.PI / 2 - 0.8);
      ctx.closePath();
      ctx.fill();
    }
    // Le trou du milieu : vraiment vide, le contour d'encre en fait le tour
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    disque(ctx, 256, 256, 86, '#000000');
    ctx.restore();
    reflet(ctx, 130, 150, 20, 60, 0.4);
  },

  /** Le robot : un bot, ses commandes */
  robot(ctx) {
    trait(ctx, [[256, 156], [256, 92]], 22, C.ARDOISE_OMBRE);
    disque(ctx, 256, 74, 32, C.CORAIL);
    pave(ctx, 52, 246, 52, 104, 20, C.ARDOISE_OMBRE);
    pave(ctx, 408, 246, 52, 104, 20, C.ARDOISE_OMBRE);
    deuxTons(ctx, () => rectArrondi(ctx, 92, 150, 328, 286, 60), C.ARDOISE, C.ARDOISE_OMBRE, 340);
    for (const x of [194, 318]) {
      disque(ctx, x, 262, 42, C.CREME);
      disque(ctx, x, 262, 18, C.ENCRE);
    }
    pave(ctx, 176, 344, 160, 40, 20, C.ENCRE);
    for (const x of [216, 256, 296]) pave(ctx, x - 5, 344, 10, 40, 0, C.ARDOISE);
    reflet(ctx, 130, 184, 80, 20, 0.4);
  },

  /** Le cœur : merci, un soutien */
  coeur(ctx) {
    const forme = () => {
      ctx.beginPath();
      ctx.moveTo(256, 456);
      ctx.bezierCurveTo(54, 322, 36, 170, 148, 108);
      ctx.bezierCurveTo(206, 78, 244, 122, 256, 168);
      ctx.bezierCurveTo(268, 122, 306, 78, 364, 108);
      ctx.bezierCurveTo(476, 170, 458, 322, 256, 456);
      ctx.closePath();
    };
    deuxTons(ctx, forme, C.CORAIL, C.CORAIL_OMBRE, 320);
    reflet(ctx, 122, 164, 66, 22, 0.5);
  },

  /** Le calendrier : une date, un événement */
  calendrier(ctx) {
    const page = () => rectArrondi(ctx, 70, 112, 372, 336, 46);
    deuxTons(ctx, page, C.CREME, C.CREME_OMBRE, 372);
    ctx.save();
    page();
    ctx.clip();
    ctx.fillStyle = C.CORAIL;
    ctx.fillRect(70, 112, 372, 92);
    ctx.fillStyle = C.CORAIL_OMBRE;
    ctx.fillRect(372, 112, 70, 92);
    ctx.restore();
    pave(ctx, 148, 66, 30, 96, 15, C.ARDOISE);
    pave(ctx, 334, 66, 30, 96, 15, C.ARDOISE_OMBRE);
    for (const [x, y, c] of [[124, 244, C.ARDOISE], [222, 244, C.ARDOISE], [320, 244, C.ARDOISE], [124, 336, C.ARDOISE], [222, 336, C.CORAIL], [320, 336, C.ARDOISE]]) pave(ctx, x, y, 66, 62, 16, c);
  },

  /** Le pouce levé : pour */
  pouce(ctx) {
    pouceLeve(ctx);
  },

  /** Le pouce baissé : contre */
  poucebas(ctx) {
    ctx.save();
    ctx.translate(0, 512);
    ctx.scale(1, -1);
    pouceLeve(ctx);
    ctx.restore();
  },

  /** L'éprouvette : les testeurs, un essai */
  eprouvette(ctx) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(0.5);
    ctx.translate(-256, -256);
    const tube = () => rectArrondi(ctx, 196, 64, 120, 398, 60);
    deuxTons(ctx, tube, C.BLEU_CLAIR, C.ARGENT, 276);
    ctx.save();
    tube();
    ctx.clip();
    ctx.fillStyle = C.VERT;
    ctx.fillRect(196, 256, 120, 220);
    ctx.fillStyle = C.VERT_OMBRE;
    ctx.fillRect(276, 256, 40, 220);
    ctx.restore();
    disque(ctx, 236, 318, 14, C.VERT_CLAIR);
    disque(ctx, 262, 382, 10, C.VERT_CLAIR);
    pave(ctx, 174, 50, 164, 44, 22, C.ARGENT);
    pave(ctx, 276, 50, 62, 44, 22, C.ARGENT_OMBRE);
    reflet(ctx, 214, 116, 16, 110, 0.6);
    ctx.restore();
  },
};

module.exports = { DESSINS };
