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

  // Un porte-voix (une seule forme fermée : rien ne dépasse) et les ondes qui en sortent
  megaphone(c) {
    c.beginPath();
    c.moveTo(-78, -24);
    c.lineTo(-48, -24);
    c.lineTo(14, -58);
    c.lineTo(14, 58);
    c.lineTo(-48, 24);
    c.lineTo(-78, 24);
    c.closePath();
    c.moveTo(-48, -24);
    c.lineTo(-48, 24);
    c.stroke();
    c.beginPath();
    c.arc(22, 0, 30, -0.62, 0.62);
    c.stroke();
    c.beginPath();
    c.arc(22, 0, 56, -0.66, 0.66);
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

  // Une pièce de puzzle, comme 🧩 : les partenariats (ni main, ni anneaux). Un tenon en haut et
  // à droite, une mortaise à gauche ; le centre du dessin est ramené au milieu du carré.
  puzzle(c) {
    const a = Math.atan2(16, 18); // l'angle où le tenon rejoint le bord
    c.save();
    c.translate(-20, 4);
    c.beginPath();
    c.moveTo(-62, -46);
    c.lineTo(-18, -46);
    c.arc(0, -62, 24, Math.PI - a, a);
    c.lineTo(62, -46);
    c.lineTo(62, -2);
    c.arc(78, 16, 24, -Math.PI + a, Math.PI - a);
    c.lineTo(62, 78);
    c.lineTo(-62, 78);
    c.lineTo(-62, 34);
    c.arc(-46, 16, 24, Math.PI - a, -Math.PI + a, true);
    c.closePath();
    c.stroke();
    c.restore();
  },

  // Un rond et une coche
  ok(c) {
    c.beginPath();
    c.arc(0, 0, 78, 0, TAU);
    c.moveTo(-38, 2);
    c.lineTo(-10, 30);
    c.lineTo(40, -26);
    c.stroke();
  },

  // Un rond et une croix
  non(c) {
    c.beginPath();
    c.arc(0, 0, 78, 0, TAU);
    c.moveTo(-28, -28);
    c.lineTo(28, 28);
    c.moveTo(28, -28);
    c.lineTo(-28, 28);
    c.stroke();
  },

  // Un cône de fête et ses confettis
  fete(c) {
    c.beginPath();
    c.moveTo(-74, 74);
    c.lineTo(-44, -14);
    c.lineTo(14, 44);
    c.closePath();
    c.moveTo(-6, -36);
    c.quadraticCurveTo(10, -60, 34, -54);
    c.moveTo(36, -6);
    c.quadraticCurveTo(58, -14, 66, 8);
    c.stroke();
    point(c, -18, -66, 9);
    point(c, 62, -50, 9);
    point(c, 70, 40, 9);
  },

  // Un dé, face cinq
  de(c) {
    c.beginPath();
    arrondi(c, -64, -64, 128, 128, 24);
    c.stroke();
    for (const [x, y] of [[-30, -30], [30, -30], [0, 0], [-30, 30], [30, 30]]) point(c, x, y, 11);
  },

  // Un cadenas fermé
  cadenas(c) {
    c.beginPath();
    arrondi(c, -58, -12, 116, 88, 16);
    c.moveTo(-34, -12);
    c.lineTo(-34, -36);
    c.arc(0, -36, 34, Math.PI, 0);
    c.lineTo(34, -12);
    c.moveTo(0, 26);
    c.lineTo(0, 46);
    c.stroke();
    point(c, 0, 22, 11);
  },

  // Une palette de peintre et ses couleurs
  palette(c) {
    c.beginPath();
    c.moveTo(4, -70);
    c.bezierCurveTo(70, -70, 92, -10, 66, 30);
    c.bezierCurveTo(48, 58, 20, 40, 14, 56);
    c.bezierCurveTo(8, 74, -20, 76, -46, 62);
    c.bezierCurveTo(-90, 36, -86, -70, 4, -70);
    c.stroke();
    for (const [x, y] of [[-42, -22], [-8, -42], [32, -30], [-44, 22]]) point(c, x, y, 11);
  },

  // Une bulle et ses guillemets
  citation(c) {
    c.beginPath();
    arrondi(c, -82, -64, 164, 104, 30);
    c.moveTo(-36, 40);
    c.lineTo(-56, 74);
    c.lineTo(-6, 40);
    c.stroke();
    for (const x of [-24, 22]) {
      point(c, x, -18, 13);
      c.beginPath();
      c.moveTo(x + 11, -14);
      c.quadraticCurveTo(x + 10, 10, x - 12, 16);
      c.stroke();
    }
  },

  // Un sablier
  sablier(c) {
    c.beginPath();
    c.moveTo(-52, -76);
    c.lineTo(52, -76);
    c.moveTo(-52, 76);
    c.lineTo(52, 76);
    for (const s of [-1, 1]) {
      c.moveTo(36 * s, -76);
      c.lineTo(36 * s, -48);
      c.quadraticCurveTo(36 * s, -16, 6 * s, 0);
      c.quadraticCurveTo(36 * s, 16, 36 * s, 48);
      c.lineTo(36 * s, 76);
    }
    c.stroke();
    c.beginPath();
    c.moveTo(-22, 70);
    c.lineTo(22, 70);
    c.lineTo(0, 44);
    c.closePath();
    c.fill();
  },

  // Un rond barré
  interdit(c) {
    c.beginPath();
    c.arc(0, 0, 76, 0, TAU);
    c.moveTo(-54, 54);
    c.lineTo(54, -54);
    c.stroke();
  },

  // Un pot de miel et sa goutte : le salon piège
  miel(c) {
    c.beginPath();
    // Le pot, renflé
    c.moveTo(-46, -30);
    c.bezierCurveTo(-92, -8, -82, 74, -24, 74);
    c.lineTo(24, 74);
    c.bezierCurveTo(82, 74, 92, -8, 46, -30);
    // Le couvercle et son bouton
    arrondi(c, -60, -54, 120, 24, 12);
    arrondi(c, -14, -74, 28, 20, 8);
    // La goutte qui coule du couvercle
    c.moveTo(28, -30);
    c.lineTo(28, -6);
    c.stroke();
    point(c, 28, 8, 10);
  },

  // Deux flèches qui tournent
  boucle(c) {
    const fleche = (x, y, angle) => {
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(angle + 2.5) * 26, y + Math.sin(angle + 2.5) * 26);
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(angle - 2.5) * 26, y + Math.sin(angle - 2.5) * 26);
    };
    c.beginPath();
    c.arc(0, 0, 62, Math.PI * 1.1, Math.PI * 1.9);
    fleche(62 * Math.cos(Math.PI * 1.9), 62 * Math.sin(Math.PI * 1.9), Math.PI * 1.9 + Math.PI / 2);
    c.moveTo(62 * Math.cos(Math.PI * 0.1), 62 * Math.sin(Math.PI * 0.1));
    c.arc(0, 0, 62, Math.PI * 0.1, Math.PI * 0.9);
    fleche(62 * Math.cos(Math.PI * 0.9), 62 * Math.sin(Math.PI * 0.9), Math.PI * 0.9 + Math.PI / 2);
    c.stroke();
  },

  // Une manette
  manette(c) {
    c.beginPath();
    arrondi(c, -84, -40, 168, 84, 40);
    c.moveTo(-56, 2);
    c.lineTo(-24, 2);
    c.moveTo(-40, -14);
    c.lineTo(-40, 18);
    c.stroke();
    point(c, 30, -6, 10);
    point(c, 52, 14, 10);
  },

  // Un cerveau : deux lobes et leurs plis
  cerveau(c) {
    c.beginPath();
    c.ellipse(-30, 0, 42, 60, 0, 0, TAU);
    c.moveTo(72, 0);
    c.ellipse(30, 0, 42, 60, 0, 0, TAU);
    c.moveTo(-52, -18);
    c.quadraticCurveTo(-30, -30, -20, -12);
    c.moveTo(-48, 26);
    c.quadraticCurveTo(-28, 12, -14, 28);
    c.moveTo(52, -18);
    c.quadraticCurveTo(30, -30, 20, -12);
    c.moveTo(48, 26);
    c.quadraticCurveTo(28, 12, 14, 28);
    c.stroke();
  },

  // Une clé à molette
  outils(c) {
    const ouverture = 0.72;
    c.beginPath();
    c.arc(30, -30, 30, -Math.PI / 4 + ouverture, -Math.PI / 4 - ouverture + TAU);
    c.moveTo(30 + 30 * Math.cos(Math.PI * 0.75), -30 + 30 * Math.sin(Math.PI * 0.75));
    c.lineTo(-62, 62);
    c.stroke();
  },

  // Une punaise
  punaise(c) {
    c.beginPath();
    c.moveTo(-34, -72);
    c.lineTo(34, -72);
    c.moveTo(-22, -72);
    c.lineTo(-22, -30);
    c.lineTo(-48, 2);
    c.lineTo(48, 2);
    c.lineTo(22, -30);
    c.lineTo(22, -72);
    c.moveTo(0, 2);
    c.lineTo(0, 76);
    c.stroke();
  },

  // Une loupe
  loupe(c) {
    c.beginPath();
    c.arc(-14, -14, 48, 0, TAU);
    c.moveTo(22, 22);
    c.lineTo(66, 66);
    c.stroke();
  },

  // Une personne : une tête, des épaules
  membre(c) {
    c.beginPath();
    c.arc(0, -36, 30, 0, TAU);
    c.moveTo(-62, 72);
    c.quadraticCurveTo(-62, 8, 0, 8);
    c.quadraticCurveTo(62, 8, 62, 72);
    c.stroke();
  },

  // Un crayon, penché
  crayon(c) {
    c.save();
    c.rotate(-Math.PI / 4);
    c.beginPath();
    c.moveTo(-74, -18);
    c.lineTo(42, -18);
    c.lineTo(76, 0);
    c.lineTo(42, 18);
    c.lineTo(-74, 18);
    c.closePath();
    c.moveTo(42, -18);
    c.lineTo(42, 18);
    c.moveTo(-50, -18);
    c.lineTo(-50, 18);
    c.stroke();
    c.restore();
  },

  // Un engrenage : les réglages
  reglage(c) {
    c.beginPath();
    const dents = 8;
    for (let n = 0; n < dents; n++) {
      const a = (n / dents) * TAU;
      const points = [[a - 0.2, 54], [a - 0.13, 74], [a + 0.13, 74], [a + 0.2, 54]];
      for (const [angle, r] of points) {
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (n === 0 && angle === a - 0.2) c.moveTo(x, y); else c.lineTo(x, y);
      }
    }
    c.closePath();
    c.moveTo(24, 0);
    c.arc(0, 0, 24, 0, TAU);
    c.stroke();
  },

  // Un bouclier et sa coche : la sécurité
  bouclierOk(c) {
    c.beginPath();
    c.moveTo(0, -80);
    c.bezierCurveTo(26, -62, 50, -58, 70, -58);
    c.lineTo(70, -8);
    c.bezierCurveTo(70, 38, 38, 64, 0, 82);
    c.bezierCurveTo(-38, 64, -70, 38, -70, -8);
    c.lineTo(-70, -58);
    c.bezierCurveTo(-50, -58, -26, -62, 0, -80);
    c.closePath();
    c.moveTo(-30, 0);
    c.lineTo(-8, 22);
    c.lineTo(32, -20);
    c.stroke();
  },

  // Un rond et son point d'interrogation
  question(c) {
    c.beginPath();
    c.arc(0, 0, 78, 0, TAU);
    c.moveTo(-22, -22);
    c.bezierCurveTo(-22, -48, 22, -48, 22, -22);
    c.bezierCurveTo(22, -2, 0, -4, 0, 16);
    c.stroke();
    point(c, 0, 40, 9);
  },

  // Une bouée : l'aide
  bouee(c) {
    c.beginPath();
    c.arc(0, 0, 74, 0, TAU);
    c.moveTo(34, 0);
    c.arc(0, 0, 34, 0, TAU);
    for (let n = 0; n < 4; n++) {
      const a = Math.PI / 4 + (n * Math.PI) / 2;
      for (const d of [-0.24, 0.24]) {
        c.moveTo(Math.cos(a + d) * 36, Math.sin(a + d) * 36);
        c.lineTo(Math.cos(a + d * 0.55) * 72, Math.sin(a + d * 0.55) * 72);
      }
    }
    c.stroke();
  },

  // Une tête de robot
  robot(c) {
    c.beginPath();
    arrondi(c, -60, -38, 120, 100, 24);
    c.moveTo(0, -38);
    c.lineTo(0, -60);
    c.moveTo(-22, 34);
    c.lineTo(22, 34);
    c.moveTo(-60, 4);
    c.lineTo(-76, 4);
    c.moveTo(60, 4);
    c.lineTo(76, 4);
    c.stroke();
    point(c, 0, -68, 10);
    point(c, -24, 2, 11);
    point(c, 24, 2, 11);
  },

  // Un cœur
  coeur(c) {
    c.beginPath();
    c.moveTo(0, 66);
    c.bezierCurveTo(-96, 2, -62, -78, 0, -34);
    c.bezierCurveTo(62, -78, 96, 2, 0, 66);
    c.stroke();
  },

  // Un triangle et son point d'exclamation : une alerte
  alerte(c) {
    c.beginPath();
    c.moveTo(0, -72);
    c.lineTo(80, 64);
    c.lineTo(-80, 64);
    c.closePath();
    c.stroke();
    exclamation(c, 14);
  },
};

/**
 * Les émojis du bot : le sujet au trait, en blanc, sur une tuile à la couleur du logo.
 * Clé d'émoji (utils/emojis.js) ➜ sujet.
 */
const EMOJIS = {
  poulpi: 'poulpi', ok: 'ok', non: 'non', fete: 'fete', de: 'de', cadeau: 'cadeau', roles: 'etiquettes',
  encart: 'megaphone', sondage: 'colonnes', image: 'cadres', cadenas: 'cadenas', palette: 'palette',
  citation: 'citation', sablier: 'sablier', lien: 'lien', interdit: 'interdit', miel: 'miel',
  partenaire: 'puzzle', salut: 'porte', passeport: 'badge', boucle: 'boucle', manette: 'manette',
  cerveau: 'cerveau', ticket: 'ticket', outils: 'outils', alerte: 'alerte', idee: 'ampoule',
  punaise: 'punaise', loupe: 'loupe', membre: 'membre', reglement: 'livre', crayon: 'crayon',
  reglage: 'reglage', bouclier: 'bouclierOk', cloche: 'cloche', question: 'question',
  insecte: 'insecte', fusee: 'fusee', bouee: 'bouee', robot: 'robot', coeur: 'coeur', eprouvette: 'eprouvette',
};
/** La tuile des émojis : le bordeaux du logo */
const TUILE = '#5c1a26';
/** Le trait des émojis, plus épais que sur les bannières : ils se voient en tout petit */
const EPAISSEUR_EMOJI = 19;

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
 * @param {number} [o.epaisseur] - le trait, dans le carré de 200 (les émojis l'ont plus épais)
 */
function dessiner(ctx, nom, { x, y, taille, encre, numero = 0, police = null, epaisseur = EPAISSEUR }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(taille / 200, taille / 200);
  ctx.strokeStyle = encre;
  ctx.fillStyle = encre;
  ctx.lineWidth = epaisseur;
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

/**
 * Dessine un émoji du bot (une clé de EMOJIS) : la tuile bordeaux aux coins ronds, le sujet
 * au trait blanc dessus, comme le logo. Le tour reste transparent.
 * @returns {import('@napi-rs/canvas').Canvas} une toile carrée de `cote` pixels
 */
function emoji(cle, cote = 128) {
  const { createCanvas, rectArrondi } = require('./dessin');
  const toile = createCanvas(cote, cote);
  const ctx = toile.getContext('2d');
  const k = cote / 128;
  rectArrondi(ctx, 4 * k, 4 * k, cote - 8 * k, cote - 8 * k, 30 * k);
  ctx.fillStyle = TUILE;
  ctx.fill();
  dessiner(ctx, EMOJIS[cle] || 'poulpi', { x: cote / 2, y: cote / 2, taille: cote * 0.66, encre: '#ffffff', epaisseur: EPAISSEUR_EMOJI });
  return toile;
}

module.exports = { SUJETS, EMOJIS, TUILE, EPAISSEUR, dessiner, emoji };
