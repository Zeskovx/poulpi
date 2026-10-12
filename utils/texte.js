// ─────────────────────────────────────────────────────────────
//  texte.js — afficher sans risque un texte écrit par un membre
//
//  Un bot public répète ce qu'on lui donne (le nom d'un tirage, un lot).
//  Sans précaution, quelqu'un lui ferait afficher un lien déguisé, du genre
//  [discord.com](https://piege). Les signes de mise en forme sont donc
//  neutralisés : le texte s'affiche tel qu'il a été tapé.
// ─────────────────────────────────────────────────────────────

/** Neutralise la mise en forme de Discord (gras, liens déguisés, titres, citations…) */
const brut = (texte) => String(texte ?? '').replace(/([\\`*_~|>[\]()#])/g, '\\$1');

/** Un bloc de code : rien n'y est interprété */
const bloc = (texte) => `\`\`\`\n${String(texte ?? '').replace(/`/g, 'ˋ')}\n\`\`\``;

module.exports = { brut, bloc };
