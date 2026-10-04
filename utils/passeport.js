// ─────────────────────────────────────────────────────────────
//  passeport.js — le passeport d'un membre, en tête de sa présentation
//
//  Une page de passeport dessinée : la photo d'identité (son avatar), son
//  pseudo, ses trois mots, ses dates, le visa d'entrée penché que le bord
//  de la page coupe, et en bas la bande codée des vrais passeports
//  (44 caractères, chiffres de contrôle compris).
//
//  Des aplats seulement : ni dégradé, ni ombre floue. Rien n'est écrit sur
//  le disque : l'image est fabriquée en mémoire, envoyée, oubliée.
// ─────────────────────────────────────────────────────────────

const config = require('../config');
const { createCanvas, police, rectArrondi } = require('./dessin');

const LARGEUR = 1200;
const HAUTEUR = 588;

// La page
const X = 40;
const Y = 40;
const L = LARGEUR - X * 2;
const H = HAUTEUR - Y * 2;
const RAYON = 26;
const EPAISSEUR = 8; // ce que la tranche laisse voir sous la page
const MARGE = 44;
const TRANCHE = '#0b1712';
const BANDE = '#0b1712';

// La photo, au format portrait d'une photo d'identité
const PHOTO_X = X + MARGE;
const PHOTO_Y = Y + MARGE;
const PHOTO_L = 238;
const PHOTO_H = 306;

// Le visa : son centre est près du bord droit, la page le coupe net
const VISA_X = 1092;
const VISA_Y = 254;
const INCLINAISON = -0.21;

// La colonne de texte, à droite de la photo. Les dates se rangent sur COL_L ; le pseudo et
// les trois mots s'arrêtent avant le visa (TEXTE_L) ; l'en-tête, au-dessus de lui, va
// jusqu'à la marge (ENTETE_L).
const COL_X = PHOTO_X + PHOTO_L + 44;
const COL_L = 992 - COL_X;
const TEXTE_L = 944 - COL_X;
const ENTETE_L = X + L - MARGE - COL_X;

// La bande codée
const BANDE_Y = 420;
const BASES_CODE = [470, 512];
const CODE_CARACTERES = 44; // le format des passeports
const PAYS = 'PLP';

// Les dates à l'heure de Paris : l'hébergeur tourne en heure universelle
const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' });

function parties(ts) {
  const d = new Date(ts);
  if (!ts || Number.isNaN(d.getTime())) return null;
  const p = Object.fromEntries(FORMAT_DATE.formatToParts(d).map((x) => [x.type, x.value]));
  return { jour: p.day, mois: p.month, annee: p.year };
}
const dateFr = (ts) => { const p = parties(ts); return p ? `${p.jour}/${p.mois}/${p.annee}` : '?'; };
const dateCode = (ts) => { const p = parties(ts); return p ? `${p.annee.slice(-2)}${p.mois}${p.jour}` : '<<<<<<'; };

/** Le texte d'un membre, sans ce que la police ne sait pas dessiner (les émojis) */
function propre(texte) {
  return String(texte ?? '')
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}‍️⃣]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** « curieux, calme, gourmand » ➜ « curieux · calme · gourmand » ; une phrase est laissée telle quelle */
function enTroisMots(texte) {
  const t = propre(texte);
  let mots = t.split(/\s*[,;/|·•+]\s*|\s+-\s+/).filter(Boolean);
  if (mots.length === 1 && t.split(' ').length === 3) mots = t.split(' ');
  return mots.length >= 2 && mots.length <= 4 ? mots.join(' · ') : t;
}

/** Règle la police pour que le texte tienne en largeur ; rend la taille retenue */
function ajuster(ctx, texte, largeur, max, min, graisse) {
  let taille = max;
  ctx.font = police(graisse, taille);
  while (taille > min && ctx.measureText(texte).width > largeur) {
    taille -= 2;
    ctx.font = police(graisse, taille);
  }
  return taille;
}

/** Le texte, raccourci d'une ellipse s'il dépasse encore */
function tronquer(ctx, texte, largeur) {
  if (ctx.measureText(texte).width <= largeur) return texte;
  let t = texte;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > largeur) t = t.slice(0, -1);
  return `${t.trimEnd().replace(/\s*·$/, '')}…`;
}

/* ─────────── La bande codée ─────────── */

/** Un texte ramené à l'alphabet de la bande : A-Z, 0-9, et « < » partout ailleurs */
function versCode(texte) {
  return propre(texte).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<+|<+$/g, '');
}

/** Le chiffre de contrôle des passeports : 0-9, A=10…Z=35, « < »=0, pondérés 7, 3, 1 */
function controle(texte) {
  let somme = 0;
  [...texte].forEach((c, i) => {
    let v = 0;
    if (c >= '0' && c <= '9') v = Number(c);
    else if (c >= 'A' && c <= 'Z') v = c.charCodeAt(0) - 55;
    somme += v * [7, 3, 1][i % 3];
  });
  return String(somme % 10);
}

/**
 * Les deux lignes de la bande. La « naissance » est l'arrivée sur le serveur, la
 * validité la date de la fiche, le numéro et les données la fin de l'identifiant Discord.
 * @returns {[string, string]}
 */
function bande({ nom, arriveTs, delivreTs, userId }) {
  const ligne1 = `P<${PAYS}${versCode(nom) || 'MEMBRE'}<<`.padEnd(CODE_CARACTERES, '<').slice(0, CODE_CARACTERES);
  const chiffres = String(userId || '').replace(/\D/g, '');
  const numero = chiffres.slice(-9).padStart(9, '0');
  const arrivee = dateCode(arriveTs);
  const delivre = dateCode(delivreTs);
  const perso = chiffres.slice(-14).padEnd(14, '<');
  const a = numero + controle(numero);
  const b = arrivee + controle(arrivee);
  const c = delivre + controle(delivre);
  const d = perso + controle(perso);
  return [ligne1, `${a}${PAYS}${b}<${c}${d}${controle(a + b + c + d)}`];
}

/* ─────────── Le dessin ─────────── */

/**
 * Dessine le passeport.
 * @param {object} o
 * @param {object|null} [o.avatar]   - une image déjà chargée, ou null
 * @param {string} o.nom             - le pseudo donné dans le formulaire
 * @param {string} [o.troisMots]
 * @param {number|null} [o.arriveTs] - l'arrivée sur le serveur, en ms
 * @param {number} [o.delivreTs]     - la première publication de la fiche, en ms
 * @param {string} [o.userId]
 * @param {string} [o.serveur]       - le nom du serveur, pour l'en-tête
 * @returns {import('@napi-rs/canvas').Canvas}
 */
function dessiner(o) {
  const p = config.palette;
  const nom = propre(o.nom) || 'Membre';
  const troisMots = enTroisMots(o.troisMots);
  const serveur = (propre(o.serveur) || config.nom).toUpperCase();
  const delivreTs = o.delivreTs || Date.now();

  const toile = createCanvas(LARGEUR, HAUTEUR);
  const ctx = toile.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = p.nuit;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  // Le papier : sa tranche dessous, puis sa face
  rectArrondi(ctx, X, Y + EPAISSEUR, L, H, RAYON);
  ctx.fillStyle = TRANCHE;
  ctx.fill();
  rectArrondi(ctx, X, Y, L, H, RAYON);
  ctx.fillStyle = p.carte;
  ctx.fill();

  // La photo d'identité, collée sur le papier
  rectArrondi(ctx, PHOTO_X, PHOTO_Y + 6, PHOTO_L, PHOTO_H, 16);
  ctx.fillStyle = TRANCHE;
  ctx.fill();
  ctx.save();
  rectArrondi(ctx, PHOTO_X, PHOTO_Y, PHOTO_L, PHOTO_H, 16);
  ctx.clip();
  if (o.avatar) {
    const cote = Math.max(PHOTO_L, PHOTO_H);
    ctx.drawImage(o.avatar, PHOTO_X + (PHOTO_L - cote) / 2, PHOTO_Y + (PHOTO_H - cote) / 2, cote, cote);
  } else {
    // L'avatar n'est pas arrivé : l'initiale plutôt qu'une case vide
    ctx.fillStyle = p.vert;
    ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_L, PHOTO_H);
    ctx.fillStyle = p.nuit;
    ctx.font = police(800, 130);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((Array.from(nom)[0] || '?').toUpperCase(), PHOTO_X + PHOTO_L / 2, PHOTO_Y + PHOTO_H / 2 + 6);
  }
  ctx.restore();
  ctx.strokeStyle = p.corail;
  ctx.lineWidth = 6;
  rectArrondi(ctx, PHOTO_X, PHOTO_Y, PHOTO_L, PHOTO_H, 16);
  ctx.stroke();

  // La colonne
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const etiquette = (texte, x, base) => { ctx.font = police(700, 21); ctx.fillStyle = p.cremeDoux; ctx.fillText(texte, x, base); };

  ctx.font = police(800, 26);
  ctx.fillStyle = p.corail;
  ctx.fillText(tronquer(ctx, `PASSEPORT · ${serveur}`, ENTETE_L), COL_X, PHOTO_Y + 22);

  etiquette('PSEUDO', COL_X, 154);
  ajuster(ctx, nom, TEXTE_L, 64, 36, 800);
  const pseudo = tronquer(ctx, nom, TEXTE_L);
  ctx.fillStyle = p.creme;
  ctx.fillText(pseudo, COL_X, 222);
  // La pilule corail, sous le pseudo, sur toute sa largeur
  rectArrondi(ctx, COL_X, 236, Math.max(40, Math.min(ctx.measureText(pseudo).width, TEXTE_L)), 8, 4);
  ctx.fillStyle = p.corail;
  ctx.fill();

  if (troisMots) {
    etiquette('EN TROIS MOTS', COL_X, 282);
    ajuster(ctx, troisMots, TEXTE_L, 36, 24, 700);
    ctx.fillStyle = p.corail;
    ctx.fillText(tronquer(ctx, troisMots, TEXTE_L), COL_X, 322);
  }

  // Les dates, sur trois colonnes. La dernière est le clin d'œil : un membre n'expire pas.
  const colonnes = [['ARRIVÉE', dateFr(o.arriveTs), p.creme], ['DÉLIVRÉ LE', dateFr(delivreTs), p.creme], ['EXPIRE LE', 'JAMAIS', p.corail]];
  colonnes.forEach(([titre, valeur, couleur], i) => {
    const x = COL_X + i * (COL_L / colonnes.length);
    etiquette(titre, x, 360);
    ctx.font = police(800, 28);
    ctx.fillStyle = couleur;
    ctx.fillText(valeur, x, PHOTO_Y + PHOTO_H);
  });

  // Le visa et la bande vivent SUR la page : elle les coupe
  ctx.save();
  rectArrondi(ctx, X, Y, L, H, RAYON);
  ctx.clip();

  ctx.save();
  ctx.translate(VISA_X, VISA_Y);
  ctx.rotate(INCLINAISON);
  ctx.strokeStyle = p.corail;
  ctx.fillStyle = p.corail;
  ctx.lineWidth = 9;
  rectArrondi(ctx, -118, -85, 236, 170, 18);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  rectArrondi(ctx, -103, -70, 206, 140, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = police(800, 34);
  ctx.fillText('VISA', 0, -18);
  rectArrondi(ctx, -60, -4, 120, 6, 3);
  ctx.fill();
  ctx.font = police(700, 22);
  ctx.fillText('ENTRÉE', 0, 34);
  ctx.font = police(700, 20);
  ctx.fillText(dateFr(o.arriveTs), 0, 60);
  ctx.restore();

  // La bande codée : son aplat, puis les caractères posés un à un sur une grille
  ctx.fillStyle = BANDE;
  ctx.fillRect(X, BANDE_Y, L, Y + H - BANDE_Y);
  ctx.fillStyle = p.ligne;
  ctx.fillRect(X, BANDE_Y - 2, L, 3);
  const x1 = PHOTO_X;
  const pas = (X + L - MARGE - x1) / CODE_CARACTERES;
  ctx.textAlign = 'center';
  ctx.fillStyle = p.cremeDoux;
  ctx.font = police(700, Math.round(Math.min(30, pas * 1.35)));
  bande({ nom, arriveTs: o.arriveTs, delivreTs, userId: o.userId }).forEach((ligne, n) => {
    [...ligne].forEach((c, i) => ctx.fillText(c, x1 + pas * (i + 0.5), BASES_CODE[n]));
  });
  ctx.restore();

  return toile;
}

module.exports = { dessiner, bande, controle, enTroisMots, propre, LARGEUR, HAUTEUR };
