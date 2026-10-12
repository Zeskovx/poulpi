// ─────────────────────────────────────────────────────────────
//  dessin.js — les outils communs aux images du bot
//
//  Des aplats de couleur, des coins arrondis, la police Outfit : les
//  images du bot (citation, couleur) se ressemblent. Rien n'est écrit sur
//  le disque : chaque image est fabriquée en mémoire, envoyée, oubliée.
// ─────────────────────────────────────────────────────────────

const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { POLICE } = require('./polices');

/** Une police prête pour ctx.font : graisse (500, 700, 800) et taille en pixels */
const police = (graisse, taille) => `${graisse} ${taille}px ${POLICE}`;

/** Trace un rectangle aux coins arrondis (à remplir ou à détourer ensuite) */
function rectArrondi(ctx, x, y, largeur, hauteur, rayon) {
  const r = Math.max(0, Math.min(rayon, largeur / 2, hauteur / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + largeur, y, x + largeur, y + hauteur, r);
  ctx.arcTo(x + largeur, y + hauteur, x, y + hauteur, r);
  ctx.arcTo(x, y + hauteur, x, y, r);
  ctx.arcTo(x, y, x + largeur, y, r);
  ctx.closePath();
}

/**
 * Coupe un texte en lignes qui tiennent dans une largeur, avec la police
 * déjà posée sur le contexte. Un mot trop long (un lien) est coupé. Au-delà
 * de `max` lignes, la dernière finit par « … ».
 * @returns {string[]}
 */
function couperEnLignes(ctx, texte, largeur, max = 8) {
  const tient = (t) => ctx.measureText(t).width <= largeur;
  const lignes = [];
  for (const paragraphe of String(texte).split('\n')) {
    let ligne = '';
    for (const mot of paragraphe.split(/\s+/).filter(Boolean)) {
      let reste = mot;
      while (!tient(reste)) {
        // Le plus long début du mot qui tient sur une ligne entière
        const lettres = Array.from(reste);
        if (lettres.length <= 1) break; // une seule lettre plus large que la ligne : elle reste entière
        let n = lettres.length - 1;
        while (n > 1 && !tient(lettres.slice(0, n).join(''))) n--;
        if (ligne) { lignes.push(ligne); ligne = ''; }
        lignes.push(lettres.slice(0, n).join(''));
        reste = lettres.slice(n).join('');
      }
      const essai = ligne ? `${ligne} ${reste}` : reste;
      if (tient(essai)) ligne = essai;
      else { lignes.push(ligne); ligne = reste; }
    }
    lignes.push(ligne);
  }
  // Pas de ligne vide au début ni à la fin
  while (lignes.length && !lignes[0]) lignes.shift();
  while (lignes.length && !lignes[lignes.length - 1]) lignes.pop();
  if (lignes.length <= max) return lignes;
  const gardees = lignes.slice(0, max);
  let derniere = gardees[max - 1];
  while (derniere && !tient(`${derniere}…`)) derniere = Array.from(derniere).slice(0, -1).join('');
  gardees[max - 1] = `${derniere}…`;
  return gardees;
}

/**
 * Charge une image depuis Internet (un avatar), sans attendre indéfiniment.
 * @returns {Promise<import('@napi-rs/canvas').Image|null>} null si elle n'arrive pas
 */
async function imageDistante(adresse, delai = 6000) {
  const coupure = new AbortController();
  const minuterie = setTimeout(() => coupure.abort(), delai);
  try {
    const reponse = await fetch(adresse, { signal: coupure.signal });
    if (!reponse.ok) return null;
    return await loadImage(Buffer.from(await reponse.arrayBuffer()));
  } catch {
    return null;
  } finally {
    clearTimeout(minuterie);
  }
}

module.exports = { createCanvas, police, rectArrondi, couperEnLignes, imageDistante };
