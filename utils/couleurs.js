// ─────────────────────────────────────────────────────────────
//  couleurs.js — lire et convertir une couleur
//
//  Du calcul pur, sans dessin : #f0795a ➜ rouge, vert, bleu ➜ teinte,
//  saturation, lumière, et le contraste avec le blanc et le noir.
// ─────────────────────────────────────────────────────────────

const borner = (v, min, max) => Math.max(min, Math.min(max, v));
const deux = (n) => Math.round(n).toString(16).padStart(2, '0');

/**
 * Lit une couleur écrite par quelqu'un : « #f0795a », « f0795a », « #f75 »,
 * « rgb(240, 121, 90) » ou « 240, 121, 90 ».
 * @returns {{ r: number, g: number, b: number }|null}
 */
function lire(texte) {
  const t = String(texte || '').trim().toLowerCase();
  let m = /^#?([0-9a-f]{6})$/.exec(t);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16) };
  m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (m) return { r: parseInt(m[1] + m[1], 16), g: parseInt(m[2] + m[2], 16), b: parseInt(m[3] + m[3], 16) };
  m = /^(?:rgb\s*\()?\s*(\d{1,3})\s*[,; ]\s*(\d{1,3})\s*[,; ]\s*(\d{1,3})\s*\)?$/.exec(t);
  if (m && [m[1], m[2], m[3]].every((v) => +v <= 255)) return { r: +m[1], g: +m[2], b: +m[3] };
  return null;
}

/** « #f0795a » */
const hex = ({ r, g, b }) => `#${deux(r)}${deux(g)}${deux(b)}`;

/** Teinte (0 à 360), saturation et lumière (0 à 100) */
function versHsl({ r, g, b }) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}

function depuisHsl({ h, s, l }) {
  const S = borner(s, 0, 100) / 100;
  const L = borner(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * L - 1)) * S;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = L - c / 2;
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: Math.round((R + m) * 255), g: Math.round((G + m) * 255), b: Math.round((B + m) * 255) };
}

/** La luminance d'une couleur, telle que l'œil la perçoit (0 noir, 1 blanc) */
function luminance({ r, g, b }) {
  const canal = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Le contraste entre deux couleurs, de 1 (identiques) à 21 (noir sur blanc) */
function contraste(a, b) {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

const BLANC = { r: 255, g: 255, b: 255 };
const NOIR = { r: 0, g: 0, b: 0 };

/** Le texte le plus lisible sur cette couleur : blanc ou noir */
const texteSur = (couleur) => (contraste(couleur, BLANC) >= contraste(couleur, NOIR) ? BLANC : NOIR);

/** Cinq nuances de la même teinte, de la plus sombre à la plus claire (celle du milieu est la couleur) */
function nuances(couleur) {
  const base = versHsl(couleur);
  return [-30, -15, 0, 15, 30].map((ecart) => (ecart ? depuisHsl({ ...base, l: borner(base.l + ecart, 4, 96) }) : couleur));
}

module.exports = { lire, hex, versHsl, depuisHsl, luminance, contraste, texteSur, nuances, BLANC, NOIR };
