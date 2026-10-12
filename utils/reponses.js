// ─────────────────────────────────────────────────────────────
//  reponses.js — répondre à une interaction, toujours de la même façon
//
//  Les réponses « privées » (visibles seulement par celui qui a cliqué)
//  servent aux confirmations et aux erreurs : elles ne salissent pas le
//  salon. Un seul endroit sait comment les envoyer, quelle que soit la
//  version 14.x de discord.js installée par l'hébergeur.
// ─────────────────────────────────────────────────────────────

const { MessageFlags, version } = require('discord.js');
const { E } = require('./emojis');

// Avant la 14.17, deferReply ne connaît que `ephemeral` ; après, `ephemeral`
// affiche un avertissement et c'est `flags` qu'il faut donner.
const [majeure, mineure] = String(version || '14.16.0').split('.').map((n) => parseInt(n, 10) || 0);
const DRAPEAUX_ACCEPTES = majeure > 14 || (majeure === 14 && mineure >= 17);

/** Les options d'une réponse privée */
const PRIVE = { flags: MessageFlags.Ephemeral };

/** Accuse réception d'une commande, en privé, le temps de travailler */
function patienterEnPrive(interaction) {
  return interaction.deferReply(DRAPEAUX_ACCEPTES ? { flags: MessageFlags.Ephemeral } : { ephemeral: true });
}

/**
 * Accuse réception d'un clic (bouton, menu) sans rien afficher : le message
 * cliqué reste tel quel, et la suite se dit en privé avec `direEnPrive`.
 */
async function accuserLeClic(interaction) {
  await interaction.deferUpdate();
  interaction.accuseSansMessage = true;
}

/**
 * Répond en privé, que l'interaction ait déjà reçu une réponse ou non.
 * @param {import('discord.js').BaseInteraction} interaction
 * @param {string|object} message - un texte, ou les options d'un message
 */
async function direEnPrive(interaction, message) {
  const charge = typeof message === 'string' ? { content: message } : message;
  try {
    if (!interaction.deferred && !interaction.replied) return await interaction.reply({ ...charge, ...PRIVE });
    // Après un deferReply, la première réponse garde la visibilité choisie au départ
    if (interaction.deferred && !interaction.replied && !interaction.accuseSansMessage) return await interaction.editReply(charge);
    return await interaction.followUp({ ...charge, ...PRIVE });
  } catch (e) {
    // Interaction expirée ou déjà traitée : rien d'autre à faire
    console.error('[reponses] réponse non envoyée :', e.message);
    return null;
  }
}

/**
 * Remplace le message sur lequel on vient de cliquer (ou d'où vient le
 * formulaire qu'on vient d'envoyer). S'il n'y en a pas, répond en privé.
 * Sert aux fiches de /config : la fiche se met à jour au lieu de s'empiler.
 */
async function remplacer(interaction, charge) {
  const surUnMessage = interaction.isMessageComponent?.() || interaction.isFromMessage?.();
  try {
    if (surUnMessage && !interaction.deferred && !interaction.replied) return await interaction.update(charge);
    // Le clic a déjà été accusé (accuserLeClic) : la réponse modifie ce même message
    if (surUnMessage && interaction.accuseSansMessage) return await interaction.editReply(charge);
  } catch (e) {
    console.error('[reponses] message non remplacé :', e.message);
    return null;
  }
  return direEnPrive(interaction, charge);
}

/** Une erreur dite simplement, en privé */
function refuser(interaction, texte) {
  return direEnPrive(interaction, `${E('non')} ${texte}`);
}

/** Les commandes de serveur demandent un serveur que le bot connaît */
function horsServeur(interaction) {
  if (interaction.inCachedGuild()) return false;
  refuser(interaction, 'Cette commande marche dans un serveur où je suis invité.');
  return true;
}

/**
 * Traduit une erreur de Discord en phrase utile.
 * 50013 : permission manquante ; 50001 : salon invisible pour le bot.
 */
function expliquer(erreur, defaut = "Ça n'a pas marché. Réessaie dans un instant.") {
  const code = erreur && erreur.code;
  if (code === 50013) return 'Il me manque une permission pour faire ça. Vérifie mes permissions dans ce salon et la place de mon rôle.';
  if (code === 50001) return "Je n'ai pas accès à ce salon. Donne-moi « Voir le salon ».";
  if (code === 10008) return "Ce message n'existe plus.";
  if (code === 10003) return "Ce salon n'existe plus.";
  if (code === 50035) return 'Discord a refusé ce contenu (texte trop long ou lien invalide).';
  if (code === 30013) return 'Ce serveur a atteint le nombre maximum de salons.';
  if (code === 30008) return "Ce serveur n'a plus de place pour un nouvel émoji.";
  if (code === 'BASE_ABSENTE') return "Aucune base de données n'est branchée à ce bot : les réglages ne peuvent pas être retenus. (Il manque MONGO_URI sur l'hébergeur.)";
  if (code === 'BASE_EN_PANNE') return "Je n'arrive pas à joindre ma base de données : rien n'a été changé. Réessaie dans quelques minutes.";
  return defaut;
}

module.exports = { PRIVE, patienterEnPrive, accuserLeClic, direEnPrive, remplacer, refuser, horsServeur, expliquer };
