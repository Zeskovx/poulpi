// ─────────────────────────────────────────────────────────────
//  chargement.js — lit le dossier commands/
//
//  Chaque fichier de commands/ exporte :
//    commandes  : [{ data, execute }]    les commandes « / » et celles du
//                                        clic droit (Applications)
//    composants : { prefixe: fonction }  les boutons, menus et formulaires
//                                        dont l'identifiant commence par
//                                        « prefixe: »
//
//  Un fichier cassé est ignoré avec un message : il ne fait pas tomber
//  les autres commandes.
// ─────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');

/** La clé d'une commande : son type (1 « / », 2 membre, 3 message) et son nom */
const cle = (type, nom) => `${type || 1}:${nom}`;

function charger(dossier) {
  const commandes = new Map();
  const composants = new Map();
  for (const fichier of fs.readdirSync(dossier).filter((f) => f.endsWith('.js')).sort()) {
    try {
      const contenu = require(path.join(dossier, fichier));
      for (const commande of contenu.commandes || []) {
        if (!commande.data || typeof commande.execute !== 'function') {
          console.error(`[commandes] ${fichier} : une commande sans « data » ou sans « execute », ignorée`);
          continue;
        }
        const k = cle(commande.data.type, commande.data.name);
        if (commandes.has(k)) console.error(`[commandes] ${fichier} : « ${commande.data.name} » existe déjà, la seconde remplace la première`);
        commandes.set(k, commande);
      }
      for (const [prefixe, traiter] of Object.entries(contenu.composants || {})) {
        if (composants.has(prefixe)) console.error(`[commandes] ${fichier} : le préfixe « ${prefixe} » existe déjà`);
        composants.set(prefixe, traiter);
      }
    } catch (e) {
      console.error(`[commandes] ${fichier} n'a pas pu être chargé :`, e.message);
    }
  }
  return { commandes, composants };
}

module.exports = { charger, cle };
