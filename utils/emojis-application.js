// ─────────────────────────────────────────────────────────────
//  emojis-application.js — des émojis dessinés par le bot, mis en ligne
//  par le bot
//
//  Les émojis sont dessinés en mémoire, puis envoyés comme émojis de
//  l'APPLICATION (et non d'un serveur) : aucun fichier à déposer, aucun
//  script à lancer, et le bot peut s'en servir dans tous les serveurs.
//
//  Chaque émoji porte sa famille, sa clé et la version du dessin dans son
//  nom (« ico_ok_p1 ») :
//    · même version au démarrage suivant ➜ l'émoji est retrouvé, rien
//      n'est renvoyé ;
//    · nouvelle version ➜ le nouvel émoji est créé, et les anciens ne sont
//      supprimés qu'une fois le nouveau en ligne. Si l'envoi échoue,
//      l'émoji d'avant reste.
// ─────────────────────────────────────────────────────────────

/**
 * Met en ligne les émojis qui manquent, retire les versions périmées, et
 * rend la table clé ➜ `<:nom:id>`.
 *
 * @param {import('discord.js').Client} client
 * @param {object} o
 * @param {string} o.prefixe - la famille : « ico »
 * @param {string} o.version - la version du dessin, en suffixe du nom
 * @param {Array<{cle: string, dessiner: () => Buffer|null, version?: string}>} o.elements
 *   `version` : celle d'un élément refait seul, à la place de la commune
 * @param {(cle: string, code: string) => void} [o.auFil] - appelé dès
 *   qu'un émoji est en ligne, sans attendre les suivants
 * @returns {Promise<{table: Object<string, string>, crees: number}>}
 */
async function synchroniser(client, { prefixe, version, elements, auFil }) {
  const existants = await client.application.emojis.fetch();
  const table = {};
  let crees = 0;

  for (const { cle, dessiner, version: sienne } of elements) {
    const racine = `${prefixe}_${cle}`;
    const nom = `${racine}_${sienne || version}`;

    let emoji = existants.find((e) => e.name === nom);
    if (!emoji) {
      let image = null;
      try {
        image = dessiner();
      } catch (e) {
        console.error(`[émojis] ${nom} non dessiné :`, e.message);
      }
      if (!image) continue;
      emoji = await client.application.emojis.create({ attachment: image, name: nom }).catch((e) => {
        console.error(`[émojis] ${nom} non mis en ligne :`, e.message);
        return null;
      });
      if (!emoji) continue; // l'émoji d'avant reste en place
      crees++;
    }
    table[cle] = `<:${emoji.name}:${emoji.id}>`;
    try {
      auFil?.(cle, table[cle]);
    } catch (e) {
      console.error(`[émojis] ${nom} :`, e.message);
    }

    // Les versions précédentes, maintenant que la nouvelle est en ligne
    const perimes = existants.filter((e) => e.name !== nom && (e.name === racine || e.name.startsWith(`${racine}_`)));
    for (const vieux of perimes.values()) await vieux.delete().catch(() => {});
  }

  return { table, crees };
}

module.exports = { synchroniser };
