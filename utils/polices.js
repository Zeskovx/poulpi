// ─────────────────────────────────────────────────────────────
//  polices.js — la police des images, déclarée une fois pour toutes
//
//  L'hébergeur n'a aucune police installée : sans celle-ci, les textes des
//  images sortiraient dans une police de secours. Outfit (licence OFL)
//  voyage DANS LE CODE, en base64 (utils/polices-outfit.js) : l'hébergeur
//  ne reçoit que des .js.
// ─────────────────────────────────────────────────────────────

const { GlobalFonts } = require('@napi-rs/canvas');

const FAMILLE = 'Outfit';
// Trois graisses : 500 pour les textes, 700 pour les libellés, 800 pour les titres
const FICHIERS = ['Outfit-Medium.ttf', 'Outfit-Bold.ttf', 'Outfit-ExtraBold.ttf'];

let chargees = false;

/** Déclare les polices au moteur de dessin. Sans effet la seconde fois. */
function charger() {
  if (chargees) return;
  chargees = true;
  let donnees = {};
  try {
    donnees = require('./polices-outfit');
  } catch (e) {
    console.error('[polices] utils/polices-outfit.js introuvable :', e.message);
  }
  const manquantes = FICHIERS.filter((fichier) => {
    try {
      return !(donnees[fichier] && GlobalFonts.register(Buffer.from(donnees[fichier], 'base64'), FAMILLE));
    } catch {
      return true;
    }
  });
  if (manquantes.length) console.error(`[polices] ${manquantes.join(', ')} non chargée(s) : les images prennent la police du système`);
  else console.log('🔤 Police Outfit chargée');
}

charger();

module.exports = { FAMILLE, POLICE: `${FAMILLE}, sans-serif`, charger };
