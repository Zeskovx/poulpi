// ─────────────────────────────────────────────────────────────
//  chargement.js — lit le dossier commands/
//
//  Chaque fichier de commands/ exporte :
//    commandes  : [{ data, execute, categorie, autocomplete, reservee }]
//                   les commandes « / » et celles du clic droit
//                   (Applications). `categorie` range la commande dans
//                   /help ; `autocomplete` est facultatif ; `reservee` :
//                   la commande n'existe que sur le serveur de support.
//    composants : { prefixe: fonction }
//                   les boutons, menus et formulaires dont l'identifiant
//                   commence par « prefixe: »
//
//  Un fichier cassé est ignoré avec un message : il ne fait pas tomber
//  les autres commandes.
//
//  Ajouter une commande ou un système : un fichier de plus dans
//  commands/, rien d'autre. /help, /poulpi (« Commandes ») et la déclaration à
//  Discord lisent le registre rempli ici.
// ─────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');

/** La clé d'une commande : son type (1 « / », 2 membre, 3 message) et son nom */
const cle = (type, nom) => `${type || 1}:${nom}`;

/** Ce qui est chargé : rempli par `charger`, lu par /help et /poulpi */
const registre = { commandes: new Map(), composants: new Map() };

function charger(dossier) {
  const { commandes, composants } = registre;
  commandes.clear();
  composants.clear();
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
  return registre;
}

/**
 * Les commandes « / » de tous les serveurs, dans l'ordre où elles ont été chargées.
 * Une commande `reservee` n'en fait pas partie : elle n'existe que sur le serveur de support
 * (commands/support.js), et ne figure ni dans /help ni dans /config (« Commandes »).
 */
const commandesSlash = () => [...registre.commandes.values()].filter((commande) => (commande.data.type || 1) === 1 && !commande.reservee);

/** Ce qui est déclaré à Discord : pour tous les serveurs, et pour le seul serveur de support */
const pourTous = () => [...registre.commandes.values()].filter((commande) => !commande.reservee).map((commande) => commande.data.toJSON());
const pourLeSupport = () => [...registre.commandes.values()].filter((commande) => commande.reservee).map((commande) => commande.data.toJSON());

module.exports = { charger, cle, registre, commandesSlash, pourTous, pourLeSupport };
