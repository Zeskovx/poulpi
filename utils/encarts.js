// ─────────────────────────────────────────────────────────────
//  encarts.js — des encarts aux couleurs de chaque serveur
//
//  Tous les encarts du bot passent par ici : ils prennent la couleur
//  choisie avec /poulpi (« Couleur des encarts »), et le pied choisi avec /config (« Pied des encarts »).
//  Sans réglage : la couleur du bot (config.js), et pas de pied.
//
//  Certains encarts portent une MARQUE au début de leur pied : c'est elle
//  qui les fait reconnaître plus tard (un giveaway, une fiche de
//  présentation, une suggestion…), puisque le bot ne garde rien d'autre.
//  Le pied du serveur vient après elle : « Suggestion · Mon serveur ».
// ─────────────────────────────────────────────────────────────

const { EmbedBuilder } = require('discord.js');
const config = require('../config');

const SEPARATEUR = ' · ';

/** Les marques : le début du pied des encarts que le bot doit savoir reconnaître */
const MARQUES = {
  giveaway: 'Giveaway',
  giveawayFini: 'Giveaway terminé',
  presentation: 'Présentation',
  presentations: 'Présentations',
  suggestion: 'Suggestion',
  suggestions: 'Suggestions', // le panneau des anciennes boîtes à idées
  piege: 'Salon piège',
  sondage: 'Sondage',
  signalement: 'Signalement',
  ticket: 'Ticket', // le message d'ouverture d'un ticket ou d'un partenariat
};

/** La couleur des encarts de ce serveur : celle de /poulpi (« Couleur des encarts »), sinon celle du bot */
const couleur = (reglages) => reglages?.couleur ?? config.couleur;

/** Le pied d'un encart : sa marque, puis le pied choisi par le serveur (null s'il n'y a ni l'un ni l'autre) */
function pied(reglages, marque = '') {
  const perso = String(reglages?.footer || '').trim();
  return [marque, perso].filter(Boolean).join(SEPARATEUR).slice(0, 2048) || null;
}

/**
 * Un encart aux couleurs du serveur.
 * @param {object} reglages - ceux du serveur (interaction.reglages)
 * @param {object} [o]
 * @param {number} [o.couleur] - une couleur imposée (vert de la réussite, rouge du refus…)
 * @param {string} [o.marque]  - le début du pied, qui fera reconnaître l'encart
 */
function encart(reglages, { couleur: imposee, marque } = {}) {
  const e = new EmbedBuilder().setColor(imposee ?? couleur(reglages));
  const texte = pied(reglages, marque);
  if (texte) e.setFooter({ text: texte });
  return e;
}

/**
 * L'encart qui porte le texte d'un message du bot. Quand le message a une bannière
 * (utils/habillage.js), elle occupe un PREMIER encart, sans texte : le contenu est
 * toujours le dernier. Sur un message sans bannière, c'est le seul.
 */
const contenu = (message) => message?.embeds?.at?.(-1) || null;

/** La marque d'un message du bot : le début du pied de son encart */
const marqueDe = (message) => String(contenu(message)?.footer?.text || '').split(SEPARATEUR)[0];

/** Ce texte, choisi comme pied par un serveur, ferait passer ses encarts pour ceux d'un système */
const reserve = (texte) => Object.values(MARQUES).some((m) => String(texte || '').trim().split(SEPARATEUR)[0].toLowerCase() === m.toLowerCase());

module.exports = { SEPARATEUR, MARQUES, couleur, pied, encart, contenu, marqueDe, reserve };
