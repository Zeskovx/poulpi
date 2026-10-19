// ─────────────────────────────────────────────────────────────
//  bienvenue.js — /bienvenue : l'aperçu du message d'arrivée
//
//  Montre, à la personne qui tape la commande seulement, le message que
//  recevra un nouveau membre : celui réglé avec /poulpi (« Bienvenue ») (salon,
//  message, image, couleur), ou le message d'origine.
//
//  Le vrai message part tout seul à l'arrivée d'un membre (index.js et
//  utils/bienvenue.js).
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Bienvenue = require('../utils/bienvenue');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { patienterEnPrive, refuser, horsServeur } = require('../utils/reponses');

const data = new SlashCommandBuilder()
  .setName('bienvenue')
  .setDescription('👋・Montre un aperçu du message d\'arrivée des nouveaux membres')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

/** Où en est la bienvenue sur ce serveur, en une phrase */
function etat(interaction) {
  const { reglages, guild } = interaction;
  if (!Bienvenue.possible(interaction.client)) return `${E('non')} Pour l'instant, je ne suis pas prévenu des arrivées : aucun message de bienvenue ne peut partir. C'est un réglage du bot lui-même, que seule la personne qui l'héberge peut changer (demande de l'aide avec \`/poulpi\`). Voici le message prévu :`;
  if (!reglages.bienvenue.salon) return `${E('salut')} La bienvenue n'est pas encore activée : choisis son salon avec \`/poulpi\` (réglage « Bienvenue »). Voici le message qui serait envoyé :`;
  const salon = Bienvenue.salon(guild, reglages);
  if (!salon) return `${E('non')} Je ne peux pas écrire dans le salon de bienvenue (supprimé, ou il me manque « Voir le salon », « Envoyer des messages » ou « Intégrer des liens »). Corrige-le avec \`/poulpi\` (réglage « Bienvenue »). Voici le message prévu :`;
  return `${E('salut')} Voici ce que verra un nouveau membre dans ${salon} :`;
}

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    await refuser(interaction, 'Il te faut « Gérer le serveur » pour voir cet aperçu.');
    return;
  }
  // L'aperçu prend la personne qui tape la commande comme nouveau membre, sans la notifier.
  // Il est habillé comme le vrai message : sa carte de bienvenue (ou sa bannière) et son trait, si
  // le serveur n'a pas mis son image. La carte télécharge l'avatar : la réponse est mise en attente.
  await patienterEnPrive(interaction);
  const image = await Bienvenue.carte(interaction.reglages, interaction.member, interaction.channel);
  const apercu = Bienvenue.message(interaction.reglages, interaction.member, { notifier: false, vignette: !image });
  await Habillage.completer(interaction, { content: etat(interaction), ...apercu }, { motif: Bienvenue.motif(interaction.reglages), image });
}

// Plus de commande « / » : l'aperçu s'ouvre depuis /poulpi (« Poser ici… »)
module.exports = { commandes: [], execute };
