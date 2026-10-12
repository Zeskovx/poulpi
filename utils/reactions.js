// ─────────────────────────────────────────────────────────────
//  reactions.js — qui a réagi à un message
//
//  Les tirages et les giveaways n'ont pas de liste d'inscrits : les
//  participants sont les personnes qui ont réagi, et c'est Discord qui
//  garde les réactions. Le bot les relit au moment du tirage.
// ─────────────────────────────────────────────────────────────

const PAR_PAGE = 100;

/**
 * Les identifiants des personnes (hors bots) qui ont réagi à un message.
 * @param {import('discord.js').Message} message
 * @param {object} [o]
 * @param {boolean} [o.duBot=false] - ne compter que les réactions que le bot a
 *   lui-même posées (celle d'un giveaway), sinon toutes
 * @param {number} [o.max=5000]     - au-delà, on s'arrête : un tirage n'a pas besoin de plus
 * @returns {Promise<string[]>}
 */
async function participants(message, { duBot = false, max = 5000 } = {}) {
  const vus = new Set();
  for (const reaction of message.reactions.cache.values()) {
    if (duBot && !reaction.me) continue;
    let apres;
    for (let page = 0; page < 50 && vus.size < max; page++) {
      const lot = await reaction.users.fetch({ limit: PAR_PAGE, after: apres });
      if (!lot.size) break;
      for (const [id, utilisateur] of lot) if (!utilisateur.bot) vus.add(id);
      apres = [...lot.keys()].pop();
      if (lot.size < PAR_PAGE) break;
    }
  }
  return [...vus];
}

module.exports = { participants };
