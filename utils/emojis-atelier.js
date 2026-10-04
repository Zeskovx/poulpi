// ─────────────────────────────────────────────────────────────
//  emojis-atelier.js — la palette et les gestes des émojis du bot
//
//  Les émojis du bot sont dessinés par le bot lui-même : des aplats, deux
//  tons pour le relief, un reflet clair, et un contour d'encre posé tout
//  autour ensuite. Aucun fichier d'image à déposer : l'hébergeur ne reçoit
//  que du code.
//
//  Ce fichier réunit ce que tous les dessins partagent : les couleurs
//  (celles du logo : corail, crème, vert nuit), les gestes de base, et la
//  mise au propre finale (`dessinerIcone`).
//
//  Tous les dessins sont écrits pour un carré de 512.
// ─────────────────────────────────────────────────────────────

const { createCanvas } = require('@napi-rs/canvas');

const TAU = Math.PI * 2;
const L = 512;

// ─────────── LA PALETTE ───────────
const C = {
  ENCRE: '#10201a',
  BLANC: '#ffffff',
  CREME: '#ede6d6',
  CREME_OMBRE: '#cdc3ab',
  CORAIL: '#f0795a',
  CORAIL_OMBRE: '#d9634a',
  CORAIL_CLAIR: '#f7a189',
  VERT: '#70af5c',
  VERT_OMBRE: '#4f8a43',
  OR: '#f2c744',
  OR_OMBRE: '#c9971f',
  BLEU: '#5aa9d6',
  BLEU_OMBRE: '#3f86b3',
  VIOLET: '#9b7fd4',
  VIOLET_OMBRE: '#7a5fb3',
  ROUGE: '#e2554a',
  ROUGE_OMBRE: '#b83b32',
  ARDOISE: '#6d8395',
  ARDOISE_OMBRE: '#4c5d6b',
  JAUNE: '#f7cf4a', // les mains
  JAUNE_OMBRE: '#e0a92c',
};

// ─────────── LES GESTES ───────────

function disque(ctx, x, y, r, couleur) {
  if (couleur) ctx.fillStyle = couleur;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function rectArrondi(ctx, x, y, l, h, r) {
  const rr = Math.min(r, l / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + l, y, x + l, y + h, rr);
  ctx.arcTo(x + l, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + l, y, rr);
  ctx.closePath();
}

/** Un rectangle arrondi plein. */
function pave(ctx, x, y, l, h, r, couleur) {
  ctx.fillStyle = couleur;
  rectArrondi(ctx, x, y, l, h, r);
  ctx.fill();
}

/** Un reflet : une barre claire aux bouts ronds. */
function reflet(ctx, x, y, l, h, alpha = 0.5) {
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  rectArrondi(ctx, x, y, l, h, Math.min(l, h) / 2);
  ctx.fill();
}

/** Un polygone plein. */
function polygone(ctx, points, couleur) {
  ctx.fillStyle = couleur;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Un trait épais aux bouts et aux coudes ronds, le long de `points`. */
function trait(ctx, points, largeur, couleur) {
  ctx.save();
  ctx.strokeStyle = couleur;
  ctx.lineWidth = largeur;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

/** Une courbe épaisse aux bouts ronds : départ, deux poignées, arrivée. */
function courbe(ctx, [x0, y0, ax, ay, bx, by, x1, y1], largeur, couleur) {
  ctx.save();
  ctx.strokeStyle = couleur;
  ctx.lineWidth = largeur;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(ax, ay, bx, by, x1, y1);
  ctx.stroke();
  ctx.restore();
}

/** Un arc de cercle en trait épais. */
function arc(ctx, x, y, r, debut, fin, largeur, couleur) {
  ctx.save();
  ctx.strokeStyle = couleur;
  ctx.lineWidth = largeur;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, debut, fin);
  ctx.stroke();
  ctx.restore();
}

/**
 * Le relief en deux tons : ce que `tracer` dessine, rempli de `face`,
 * puis sa part au-delà de `x` (à droite) repeinte de `ombre`.
 */
function deuxTons(ctx, tracer, face, ombre, x) {
  tracer();
  ctx.fillStyle = face;
  ctx.fill();
  ctx.save();
  tracer();
  ctx.clip();
  ctx.fillStyle = ombre;
  ctx.fillRect(x, -200, 1000, 1000);
  ctx.restore();
}

/** Une coche, épaisse, aux bouts ronds. */
function coche(ctx, cx, cy, k, couleur, epaisseur = 58) {
  trait(ctx, [[cx - 92 * k, cy + 4 * k], [cx - 28 * k, cy + 66 * k], [cx + 96 * k, cy - 64 * k]], epaisseur * k, couleur);
}

/** Une croix, épaisse, aux bouts ronds. */
function croix(ctx, cx, cy, d, couleur, epaisseur = 64) {
  trait(ctx, [[cx - d, cy - d], [cx + d, cy + d]], epaisseur, couleur);
  trait(ctx, [[cx + d, cy - d], [cx - d, cy + d]], epaisseur, couleur);
}

// ─────────── LA MISE AU PROPRE ───────────

/**
 * Le contour d'encre, tout autour de la silhouette du calque : la
 * silhouette répétée en couronne, sous le dessin. Un trait net, jamais
 * d'ombre floue.
 */
function contourner(ctx, calque, epaisseur) {
  const ombre = createCanvas(calque.width, calque.height);
  const o = ombre.getContext('2d');
  o.drawImage(calque, 0, 0);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = C.ENCRE;
  o.fillRect(0, 0, calque.width, calque.height);
  const PAS = 20;
  for (let i = 0; i < PAS; i++) {
    const a = (i / PAS) * TAU;
    ctx.drawImage(ombre, Math.cos(a) * epaisseur, Math.sin(a) * epaisseur);
  }
}

/**
 * Dessine un émoji à sa taille (fond transparent) : le dessin, écrit pour
 * un carré de 512, un rien réduit pour que son contour tienne dans l'image.
 * @param {(ctx: object) => void} dessin
 * @param {number} taille - le côté de l'image, en pixels (128 pour un émoji)
 */
function dessinerIcone(dessin, taille) {
  const k = taille / L;
  const calque = createCanvas(taille, taille);
  const c = calque.getContext('2d');
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.scale(k, k);
  c.translate(L / 2, L / 2);
  c.scale(0.84, 0.84);
  c.translate(-L / 2, -L / 2);
  dessin(c);

  const icone = createCanvas(taille, taille);
  const g = icone.getContext('2d');
  contourner(g, calque, 20 * k);
  g.drawImage(calque, 0, 0);
  return icone;
}

module.exports = {
  TAU, L, C,
  disque, rectArrondi, pave, reflet, polygone, trait, courbe, arc, deuxTons, coche, croix,
  dessinerIcone,
};
