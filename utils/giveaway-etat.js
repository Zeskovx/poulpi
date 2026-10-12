// ─────────────────────────────────────────────────────────────
//  giveaway-etat.js — l'état d'un giveaway, lu dans son propre message
//
//  Le lot, le nombre de gagnants, l'heure de fin et l'organisateur sont
//  écrits dans l'encart du giveaway, et relus là quand il faut le
//  terminer. Le début du pied de l'encart sert de marque :
//    « Giveaway · 2 gagnants »            en cours
//    « Giveaway terminé · 2 gagnants »    fini
//  Le pied choisi par le serveur (/config (« Pied des encarts »)) vient après.
//
//  Les participants sont les personnes qui ont mis la même réaction que le
//  bot sous l'annonce (utils/reactions.js) : c'est Discord qui les garde.
// ─────────────────────────────────────────────────────────────

const { MARQUES, SEPARATEUR, contenu, pied: piedDuServeur } = require('./encarts');

const MARQUE = MARQUES.giveaway;
const MARQUE_FIN = MARQUES.giveawayFini;
const FORME = /^Giveaway( terminé)? · (\d+) gagnants?(?: · |$)/;

/** Ce message est-il un giveaway du bot ? */
const estGiveaway = (message) => FORME.test(String(contenu(message)?.footer?.text || ''));

/** Le pied de l'encart, selon l'état ; le pied du serveur à la suite */
function pied(gagnants, termine = false, reglages = null) {
  const marque = `${termine ? MARQUE_FIN : MARQUE}${SEPARATEUR}${gagnants} gagnant${gagnants > 1 ? 's' : ''}`;
  return piedDuServeur(reglages, marque);
}

/** Le pied d'un giveaway qui se termine : la marque change, ce qui la suit reste */
function piedTermine(message, gagnants) {
  const ancien = String(contenu(message)?.footer?.text || '');
  const suite = ancien.replace(FORME, '');
  return [`${MARQUE_FIN}${SEPARATEUR}${gagnants} gagnant${gagnants > 1 ? 's' : ''}`, suite].filter(Boolean).join(SEPARATEUR).slice(0, 2048);
}

/** Le titre de l'encart sans l'émoji qui le précède (celui du bot, ou un émoji standard) */
const sansEmoji = (titre) => String(titre || '').replace(/^(?:<a?:\w+:\d+>|\p{Extended_Pictographic}️?)\s*/u, '');

/**
 * Ce que dit l'encart d'un giveaway.
 * @returns {{ lot: string, gagnants: number, termine: boolean, fin: number|null, organisateur: string|null, anciens: string[] }}
 */
function lireEtat(message) {
  const e = contenu(message);
  const texte = String(e.footer?.text || '');
  const lu = FORME.exec(texte) || [];
  const description = String(e.description || '');
  const debut = description.split('\n')[0];
  const termine = Boolean(lu[1]);
  return {
    lot: sansEmoji(e.title),
    gagnants: parseInt(lu[2], 10) || 1,
    termine,
    fin: e.timestamp ? Date.parse(e.timestamp) : null,
    organisateur: (/Organisé par <@(\d+)>/.exec(description) || [])[1] || null,
    // Les gagnants déjà tirés (première ligne d'un giveaway terminé)
    anciens: termine ? [...debut.matchAll(/<@(\d+)>/g)].map((m) => m[1]) : [],
  };
}

module.exports = { MARQUE, MARQUE_FIN, estGiveaway, pied, piedTermine, sansEmoji, lireEtat };
