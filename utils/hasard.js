// ─────────────────────────────────────────────────────────────
//  hasard.js — tirer au sort, et attendre entre deux demandes
//
//  Rien n'est écrit nulle part : le tirage vient du générateur du système
//  (crypto), et les pauses vivent en mémoire, effacées au redémarrage.
// ─────────────────────────────────────────────────────────────

const crypto = require('node:crypto');

/** Un entier au hasard dans [0, max[, sans le léger biais de Math.random */
function entier(max) {
  if (!Number.isInteger(max) || max <= 0) return 0;
  return crypto.randomInt(max);
}

/**
 * Tire `n` éléments distincts d'une liste (ou toute la liste si elle est plus courte).
 * @template T
 * @param {T[]} liste
 * @param {number} n
 * @returns {T[]}
 */
function tirer(liste, n = 1) {
  const reste = [...liste];
  const gagnants = [];
  while (gagnants.length < n && reste.length) {
    gagnants.push(reste.splice(entier(reste.length), 1)[0]);
  }
  return gagnants;
}

/* ─────────── Les pauses entre deux demandes ───────────
   Une image coûte du calcul : une même personne attend quelques secondes
   avant la suivante. La table est vidée de ses vieilles entrées quand elle
   grossit, pour ne pas enfler avec le nombre de serveurs. */
const derniers = new Map();

/**
 * Cette personne peut-elle redemander ? Rend 0 si oui (et note l'heure),
 * sinon le nombre de secondes à attendre.
 */
function attente(userId, cle, pauseMs) {
  const maintenant = Date.now();
  const id = `${cle}:${userId}`;
  const avant = derniers.get(id) || 0;
  if (maintenant - avant < pauseMs) return Math.ceil((pauseMs - (maintenant - avant)) / 1000);
  if (derniers.size > 5000) {
    for (const [k, t] of derniers) if (maintenant - t > 60000) derniers.delete(k);
  }
  derniers.set(id, maintenant);
  return 0;
}

module.exports = { entier, tirer, attente };
