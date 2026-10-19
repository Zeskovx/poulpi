// ─────────────────────────────────────────────────────────────
//  traits.js — les sujets des bannières, dessinés au trait
//
//  Le style du logo de Poulpi : un seul trait épais aux bouts ronds,
//  à plat, d'une seule couleur (blanc, ou encre sombre sur une couleur
//  claire). Quelques petites parties sont pleines (les yeux du poulpe,
//  une poignée, un point d'exclamation), comme sur le logo.
//
//  Chaque sujet se dessine dans un carré de 200 centré sur 0,0 : la
//  bannière le place, le met à l'échelle et choisit l'encre.
//
//      Traits.dessiner(ctx, 'livre', { x: 1010, y: 128, taille: 190, encre: '#ffffff' });
// ─────────────────────────────────────────────────────────────

const TAU = Math.PI * 2;
const EPAISSEUR = 15; // dans le carré de 200

/** Un rectangle aux coins arrondis, ajouté au tracé en cours */
function arrondi(c, x, y, l, h, r) {
  c.moveTo(x + r, y);
  c.arcTo(x + l, y, x + l, y + h, r);
  c.arcTo(x + l, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + l, y, r);
  c.closePath();
}

/** Un disque plein */
function point(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/** Le point d'exclamation (un signalement, une chose importante) */
function exclamation(c, y = 0) {
  c.beginPath();
  c.moveTo(0, y - 34);
  c.lineTo(0, y + 6);
  c.stroke();
  point(c, 0, y + 30, 9);
}

/** Le ticket, avec ses deux encoches, sa ligne de perforation et deux lignes de texte (ou rien, s'il porte un numéro) */
function ticket(c, { lignes = true } = {}) {
  c.beginPath();
  c.moveTo(-80, -44);
  c.lineTo(80, -44);
  c.lineTo(80, -14);
  c.arc(80, 0, 14, -Math.PI / 2, Math.PI / 2, true);
  c.lineTo(80, 44);
  c.lineTo(-80, 44);
  c.lineTo(-80, 14);
  c.arc(-80, 0, 14, Math.PI / 2, -Math.PI / 2, true);
  c.closePath();
  c.stroke();
  c.save();
  c.setLineDash([2, 22]);
  c.beginPath();
  c.moveTo(lignes ? 34 : 46, -30);
  c.lineTo(lignes ? 34 : 46, 34);
  c.stroke();
  c.restore();
  if (!lignes) return;
  c.beginPath();
  c.moveTo(-52, -12);
  c.lineTo(4, -12);
  c.moveTo(-52, 14);
  c.lineTo(-14, 14);
  c.stroke();
}

const SUJETS = {
  // Poulpi lui-même, comme sur son logo : une tête en arche, deux yeux en pilules, quatre tentacules
  poulpi(c) {
    c.beginPath();
    c.moveTo(-50, 18);
    c.lineTo(-50, -16);
    c.arc(0, -16, 50, Math.PI, 0);
    c.lineTo(50, 18);
    c.moveTo(-50, 18);
    c.lineTo(50, 18);
    c.stroke();
    for (const x of [-22, 22]) {
      c.beginPath();
      arrondi(c, x - 13, -12, 26, 12, 6);
      c.fill();
    }
    c.beginPath();
    c.moveTo(-50, 18);
    c.arc(-74, 18, 24, 0, Math.PI * 0.95, false);
    c.moveTo(50, 18);
    c.arc(74, 18, 24, Math.PI, Math.PI * 0.05, true);
    c.moveTo(-16, 18);
    c.lineTo(-16, 62);
    c.arc(-34, 62, 18, 0, Math.PI, false);
    c.moveTo(16, 18);
    c.lineTo(16, 62);
    c.arc(34, 62, 18, Math.PI, 0, true);
    c.stroke();
  },

  ticket: (c) => ticket(c),

  // Un bouclier, et un point d'exclamation dedans
  bouclier(c) {
    c.beginPath();
    c.moveTo(0, -80);
    c.bezierCurveTo(26, -62, 50, -58, 70, -58);
    c.lineTo(70, -8);
    c.bezierCurveTo(70, 38, 38, 64, 0, 82);
    c.bezierCurveTo(-38, 64, -70, 38, -70, -8);
    c.lineTo(-70, -58);
    c.bezierCurveTo(-50, -58, -26, -62, 0, -80);
    c.closePath();
    c.stroke();
    exclamation(c, -6);
  },

  // Deux anneaux enlacés : deux serveurs ensemble
  anneaux(c) {
    c.beginPath();
    c.arc(-30, 0, 52, 0, TAU);
    c.moveTo(82, 0);
    c.arc(30, 0, 52, 0, TAU);
    c.stroke();
  },

  livre(c) {
    c.beginPath();
    c.moveTo(0, -40);
    c.quadraticCurveTo(-40, -58, -86, -46);
    c.lineTo(-86, 46);
    c.quadraticCurveTo(-40, 34, 0, 52);
    c.quadraticCurveTo(40, 34, 86, 46);
    c.lineTo(86, -46);
    c.quadraticCurveTo(40, -58, 0, -40);
    c.lineTo(0, 52);
    c.stroke();
    c.beginPath();
    for (const y of [-20, 2, 24]) {
      c.moveTo(-64, y - 6);
      c.quadraticCurveTo(-42, y - 12, -20, y - 4);
      c.moveTo(20, y - 4);
      c.quadraticCurveTo(42, y - 12, 64, y - 6);
    }
    c.stroke();
  },

  // Une carte d'identité : une tête, des épaules, trois lignes
  badge(c) {
    c.beginPath();
    arrondi(c, -86, -58, 172, 116, 18);
    c.stroke();
    c.beginPath();
    c.arc(-38, -14, 17, 0, TAU);
    c.moveTo(-66, 34);
    c.arc(-38, 34, 28, Math.PI, 0);
    c.moveTo(10, -20);
    c.lineTo(58, -20);
    c.moveTo(10, 4);
    c.lineTo(46, 4);
    c.moveTo(10, 28);
    c.lineTo(58, 28);
    c.stroke();
  },

  // Une étiquette penchée : son œillet, et deux lignes écrites dessus
  etiquettes(c) {
    c.save();
    c.rotate(-0.55);
    c.beginPath();
    c.moveTo(-38, -44);
    c.lineTo(66, -44);
    c.arcTo(86, -44, 86, -24, 20);
    c.lineTo(86, 24);
    c.arcTo(86, 44, 66, 44, 20);
    c.lineTo(-38, 44);
    c.lineTo(-84, 0);
    c.closePath();
    c.moveTo(-36, 0);
    c.arc(-46, 0, 10, 0, TAU);
    c.moveTo(-8, -14);
    c.lineTo(56, -14);
    c.moveTo(-8, 16);
    c.lineTo(36, 16);
    c.stroke();
    c.restore();
  },

  // Une porte en arche, son seuil et sa poignée
  porte(c) {
    c.beginPath();
    c.moveTo(-46, 78);
    c.lineTo(-46, -34);
    c.arc(0, -34, 46, Math.PI, 0);
    c.lineTo(46, 78);
    c.moveTo(-86, 78);
    c.lineTo(86, 78);
    c.stroke();
    point(c, 24, 24, 8);
  },

  cadeau(c) {
    c.beginPath();
    c.rect(-66, -14, 132, 86);
    c.rect(-78, -40, 156, 28);
    c.moveTo(0, -40);
    c.lineTo(0, 72);
    c.stroke();
    c.beginPath();
    c.moveTo(0, -40);
    c.bezierCurveTo(-20, -84, -64, -70, -40, -46);
    c.moveTo(0, -40);
    c.bezierCurveTo(20, -84, 64, -70, 40, -46);
    c.stroke();
  },

  // Trois colonnes sur une ligne : les voix d'un sondage
  colonnes(c) {
    c.beginPath();
    c.moveTo(-86, 72);
    c.lineTo(86, 72);
    for (const [x, haut] of [[-58, 14], [-16, -50], [26, -14]]) {
      c.moveTo(x, 72);
      c.lineTo(x, haut + 10);
      c.arcTo(x, haut, x + 10, haut, 10);
      c.lineTo(x + 22, haut);
      c.arcTo(x + 32, haut, x + 32, haut + 10, 10);
      c.lineTo(x + 32, 72);
    }
    c.stroke();
  },

  ampoule(c) {
    c.beginPath();
    c.moveTo(-22, 42);
    c.bezierCurveTo(-22, 18, -50, 6, -50, -24);
    c.arc(0, -24, 50, Math.PI, 0);
    c.bezierCurveTo(50, 6, 22, 18, 22, 42);
    c.closePath();
    c.moveTo(-18, 62);
    c.lineTo(18, 62);
    c.moveTo(-10, 80);
    c.lineTo(10, 80);
    c.stroke();
    c.beginPath();
    for (const a of [-150, -115, -65, -30]) {
      const r = (a * Math.PI) / 180;
      c.moveTo(Math.cos(r) * 70, -24 + Math.sin(r) * 70);
      c.lineTo(Math.cos(r) * 88, -24 + Math.sin(r) * 88);
    }
    c.stroke();
  },

  // Un porte-voix et les ondes qui en sortent
  megaphone(c) {
    c.beginPath();
    arrondi(c, -86, -22, 26, 44, 8);
    c.moveTo(-60, -22);
    c.lineTo(24, -60);
    c.lineTo(24, 60);
    c.lineTo(-60, 22);
    c.moveTo(-52, 26);
    c.lineTo(-40, 62);
    c.lineTo(-20, 62);
    c.lineTo(-28, 34);
    c.stroke();
    c.beginPath();
    c.arc(30, 0, 34, -0.55, 0.55);
    c.moveTo(30 + Math.cos(-0.6) * 60, Math.sin(-0.6) * 60);
    c.arc(30, 0, 60, -0.6, 0.6);
    c.stroke();
  },

  // Un calendrier : ses deux anneaux, sa barre, ses jours
  agenda(c) {
    c.beginPath();
    arrondi(c, -78, -56, 156, 132, 16);
    c.moveTo(-78, -18);
    c.lineTo(78, -18);
    c.moveTo(-36, -76);
    c.lineTo(-36, -40);
    c.moveTo(36, -76);
    c.lineTo(36, -40);
    c.stroke();
    for (const y of [12, 46]) for (const x of [-40, 0, 40]) {
      c.beginPath();
      arrondi(c, x - 9, y - 8, 18, 16, 4);
      c.fill();
    }
  },

  // Une fusée qui décolle, penchée
  fusee(c) {
    c.save();
    c.rotate(0.5);
    c.beginPath();
    c.moveTo(0, -86);
    c.bezierCurveTo(38, -58, 40, -10, 28, 36);
    c.lineTo(-28, 36);
    c.bezierCurveTo(-40, -10, -38, -58, 0, -86);
    c.closePath();
    c.moveTo(15, -24);
    c.arc(0, -24, 15, 0, TAU);
    c.moveTo(-30, 6);
    c.lineTo(-54, 38);
    c.lineTo(-54, 60);
    c.lineTo(-28, 46);
    c.moveTo(30, 6);
    c.lineTo(54, 38);
    c.lineTo(54, 60);
    c.lineTo(28, 46);
    c.moveTo(-13, 56);
    c.quadraticCurveTo(0, 96, 13, 56);
    c.stroke();
    c.restore();
  },

  // Une coupe : un concours
  trophee(c) {
    c.beginPath();
    c.moveTo(-46, -66);
    c.lineTo(46, -66);
    c.lineTo(46, -26);
    c.bezierCurveTo(46, 8, 24, 24, 0, 24);
    c.bezierCurveTo(-24, 24, -46, 8, -46, -26);
    c.closePath();
    c.moveTo(-46, -50);
    c.bezierCurveTo(-84, -52, -82, -6, -42, -8);
    c.moveTo(46, -50);
    c.bezierCurveTo(84, -52, 82, -6, 42, -8);
    c.moveTo(0, 24);
    c.lineTo(0, 50);
    c.moveTo(-26, 50);
    c.lineTo(26, 50);
    c.moveTo(-40, 76);
    c.lineTo(40, 76);
    c.moveTo(-26, 50);
    c.lineTo(-34, 76);
    c.moveTo(26, 50);
    c.lineTo(34, 76);
    c.stroke();
  },

  // Une bulle et son point d'interrogation : les questions
  bulles(c) {
    c.beginPath();
    c.moveTo(-52, -64);
    c.lineTo(52, -64);
    c.arcTo(82, -64, 82, -34, 30);
    c.lineTo(82, 4);
    c.arcTo(82, 34, 52, 34, 30);
    c.lineTo(-6, 34);
    c.lineTo(-44, 70);
    c.lineTo(-38, 34);
    c.lineTo(-52, 34);
    c.arcTo(-82, 34, -82, 4, 30);
    c.lineTo(-82, -34);
    c.arcTo(-82, -64, -52, -64, 30);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(-17, -32);
    c.bezierCurveTo(-17, -52, 17, -52, 17, -32);
    c.bezierCurveTo(17, -16, 0, -18, 0, -2);
    c.stroke();
    point(c, 0, 18, 8);
  },

  cloche(c) {
    c.beginPath();
    c.moveTo(-60, 40);
    c.bezierCurveTo(-46, 28, -46, 8, -46, -14);
    c.bezierCurveTo(-46, -46, -26, -62, 0, -62);
    c.bezierCurveTo(26, -62, 46, -46, 46, -14);
    c.bezierCurveTo(46, 8, 46, 28, 60, 40);
    c.closePath();
    c.moveTo(0, -62);
    c.lineTo(0, -78);
    c.moveTo(-16, 54);
    c.quadraticCurveTo(0, 74, 16, 54);
    c.stroke();
  },

  // Une fenêtre de commande, et son invite
  terminal(c) {
    c.beginPath();
    arrondi(c, -86, -62, 172, 124, 16);
    c.moveTo(-86, -30);
    c.lineTo(86, -30);
    c.moveTo(-52, -6);
    c.lineTo(-26, 14);
    c.lineTo(-52, 34);
    c.moveTo(-6, 36);
    c.lineTo(36, 36);
    c.stroke();
    for (const x of [-64, -44, -24]) point(c, x, -46, 6);
  },

  // Un cadre et ce qu'il montre : des montagnes, un soleil
  cadres(c) {
    c.beginPath();
    arrondi(c, -86, -60, 172, 120, 16);
    c.moveTo(-60, 38);
    c.lineTo(-18, -6);
    c.lineTo(8, 20);
    c.lineTo(30, 2);
    c.lineTo(62, 38);
    c.moveTo(48, -28);
    c.arc(34, -28, 14, 0, TAU);
    c.stroke();
  },

  // Un pouls dans un rond : Poulpi est en ligne
  statut(c) {
    c.beginPath();
    c.arc(0, 0, 82, 0, TAU);
    c.moveTo(-60, 6);
    c.lineTo(-30, 6);
    c.lineTo(-16, -34);
    c.lineTo(4, 44);
    c.lineTo(20, -12);
    c.lineTo(30, 6);
    c.lineTo(60, 6);
    c.stroke();
  },

  // Deux maillons : les liens
  lien(c) {
    c.save();
    c.rotate(-Math.PI / 4);
    c.beginPath();
    arrondi(c, -88, -27, 100, 54, 27);
    arrondi(c, -12, -27, 100, 54, 27);
    c.stroke();
    c.restore();
  },

  // Un éclair : l'aide rapide
  eclair(c) {
    c.beginPath();
    c.moveTo(16, -86);
    c.lineTo(-46, 8);
    c.lineTo(-4, 8);
    c.lineTo(-18, 86);
    c.lineTo(48, -12);
    c.lineTo(4, -12);
    c.closePath();
    c.stroke();
  },

  // Une liste cochée : le pas à pas des tutoriels
  liste(c) {
    c.beginPath();
    for (const [y, fin] of [[-54, 82], [0, 62], [54, 82]]) {
      c.moveTo(-12, y);
      c.lineTo(fin, y);
    }
    // Deux étapes faites, une à faire
    for (const y of [-54, 0]) {
      c.moveTo(-84, y);
      c.lineTo(-66, y + 15);
      c.lineTo(-38, y - 15);
    }
    c.moveTo(-46, 54);
    c.arc(-61, 54, 15, 0, TAU);
    c.stroke();
  },

  // Un insecte : les bugs
  insecte(c) {
    c.beginPath();
    c.ellipse(0, 16, 40, 54, 0, 0, TAU);
    c.moveTo(-22, -40);
    c.arc(0, -40, 22, Math.PI, 0);
    c.moveTo(0, -38);
    c.lineTo(0, 70);
    for (const y of [-6, 22, 50]) {
      c.moveTo(-40, y);
      c.lineTo(-70, y - 14);
      c.moveTo(40, y);
      c.lineTo(70, y - 14);
    }
    c.moveTo(-10, -60);
    c.lineTo(-26, -84);
    c.moveTo(10, -60);
    c.lineTo(26, -84);
    c.stroke();
  },

  // Une fiole et ses bulles : la bêta
  eprouvette(c) {
    c.beginPath();
    c.moveTo(-26, -78);
    c.lineTo(26, -78);
    c.moveTo(-14, -78);
    c.lineTo(-14, -26);
    c.lineTo(-64, 56);
    c.quadraticCurveTo(-72, 76, -50, 76);
    c.lineTo(50, 76);
    c.quadraticCurveTo(72, 76, 64, 56);
    c.lineTo(14, -26);
    c.lineTo(14, -78);
    c.moveTo(-42, 22);
    c.lineTo(42, 22);
    c.stroke();
    point(c, -8, 48, 8);
    point(c, 20, 40, 6);
  },

  // Une pousse dans son pot : les nouveaux de l'équipe
  pousse(c) {
    c.beginPath();
    c.moveTo(-48, 28);
    c.lineTo(48, 28);
    c.lineTo(36, 80);
    c.lineTo(-36, 80);
    c.closePath();
    c.moveTo(0, 28);
    c.lineTo(0, -34);
    c.moveTo(0, -8);
    c.bezierCurveTo(-8, -48, -48, -56, -66, -44);
    c.bezierCurveTo(-58, -12, -26, -2, 0, -8);
    c.moveTo(0, -34);
    c.bezierCurveTo(8, -72, 48, -80, 66, -68);
    c.bezierCurveTo(58, -36, 26, -26, 0, -34);
    c.stroke();
  },
};

/**
 * Dessine un sujet au trait.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} nom - une clé de SUJETS (« poulpi » si elle n'existe pas)
 * @param {object} o
 * @param {number} o.x, o.y   - son centre
 * @param {number} o.taille   - le côté du carré où il tient
 * @param {string} o.encre    - la couleur du trait
 * @param {number} [o.numero] - un ticket numéroté : le ticket, et son numéro écrit dedans
 * @param {(graisse: number, taille: number) => string} [o.police] - pour écrire le numéro
 */
function dessiner(ctx, nom, { x, y, taille, encre, numero = 0, police = null }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(taille / 200, taille / 200);
  ctx.strokeStyle = encre;
  ctx.fillStyle = encre;
  ctx.lineWidth = EPAISSEUR;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (numero && police) {
    // Un peu plus grand que le ticket sans numéro : le numéro doit s'y lire
    ctx.scale(1.14, 1.14);
    ticket(ctx, { lignes: false });
    // Le numéro, dans la grande partie du ticket, loin des encoches
    const texte = String(numero).padStart(4, '0').slice(-6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let t = 40;
    ctx.font = police(800, t);
    while (t > 18 && ctx.measureText(texte).width > 78) { t -= 2; ctx.font = police(800, t); }
    ctx.fillText(texte, -12, 3);
  } else {
    (SUJETS[nom] || SUJETS.poulpi)(ctx);
  }
  ctx.restore();
}

module.exports = { SUJETS, EPAISSEUR, dessiner };
