// ─────────────────────────────────────────────────────────────
//  giveaway-etat.js — l'état d'un giveaway, lu dans son propre message
//
//  Le bot ne garde rien : le lot, le nombre de gagnants, l'heure de fin et
//  l'organisateur sont écrits dans l'encart du giveaway, et relus là quand
//  il faut le terminer. Le pied de l'encart sert de marque :
//    « Giveaway · 2 gagnants »            en cours
//    « Giveaway terminé · 2 gagnants »    fini
//
//  Les participants sont les personnes qui ont mis la même réaction que le
//  bot sous l'annonce (utils/reactions.js).
// ─────────────────────────────────────────────────────────────

const MARQUE = 'Giveaway';
const MARQUE_FIN = 'Giveaway terminé';

/** Ce message est-il un giveaway du bot ? */
const estGiveaway = (message) => String(message?.embeds?.[0]?.footer?.text || '').startsWith(MARQUE);

/** Le pied de l'encart, selon l'état */
const pied = (gagnants, termine = false) => `${termine ? MARQUE_FIN : MARQUE} · ${gagnants} gagnant${gagnants > 1 ? 's' : ''}`;

/** Le titre de l'encart sans l'émoji qui le précède (celui du bot, ou un émoji standard) */
const sansEmoji = (titre) => String(titre || '').replace(/^(?:<a?:\w+:\d+>|\p{Extended_Pictographic}️?)\s*/u, '');

/**
 * Ce que dit l'encart d'un giveaway.
 * @returns {{ lot: string, gagnants: number, termine: boolean, fin: number|null, organisateur: string|null, anciens: string[] }}
 */
function lireEtat(message) {
  const e = message.embeds[0];
  const texte = String(e.footer?.text || '');
  const description = String(e.description || '');
  const debut = description.split('\n')[0];
  return {
    lot: sansEmoji(e.title),
    gagnants: parseInt((/(\d+) gagnant/.exec(texte) || [])[1], 10) || 1,
    termine: texte.startsWith(MARQUE_FIN),
    fin: e.timestamp ? Date.parse(e.timestamp) : null,
    organisateur: (/Organisé par <@(\d+)>/.exec(description) || [])[1] || null,
    // Les gagnants déjà tirés (première ligne d'un giveaway terminé)
    anciens: texte.startsWith(MARQUE_FIN) ? [...debut.matchAll(/<@(\d+)>/g)].map((m) => m[1]) : [],
  };
}

module.exports = { MARQUE, MARQUE_FIN, estGiveaway, pied, sansEmoji, lireEtat };
