// ─────────────────────────────────────────────────────────────
//  sondage.js — /sondage : un sondage Discord en une commande
//
//  Deux champs : la question, et les choix séparés par des virgules.
//  C'est le sondage natif de Discord : c'est lui qui compte et garde les
//  votes, le bot ne garde rien. La commande respecte les réglages du
//  serveur : il faut avoir le droit de créer des sondages dans le salon.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, PermissionFlagsBits, PollLayoutType } = require('discord.js');
const { refuser, horsServeur, expliquer } = require('../utils/reponses');

const MAX_CHOIX = 10; // la limite de Discord
const MAX_LETTRES = 55; // la limite de Discord pour un choix

const data = new SlashCommandBuilder()
  .setName('sondage')
  .setDescription('📊・Lance un sondage dans ce salon')
  .setDMPermission(false)
  .addStringOption((o) => o.setName('question').setDescription('La question posée').setRequired(true).setMaxLength(300))
  .addStringOption((o) => o.setName('choix').setDescription('Les choix, séparés par des virgules : Valorant, Fortnite, Minecraft').setRequired(true).setMaxLength(700))
  .addIntegerOption((o) =>
    o.setName('duree').setDescription('Combien de temps on peut voter (par défaut : 1 jour)').addChoices(
      { name: '1 heure', value: 1 },
      { name: '4 heures', value: 4 },
      { name: '8 heures', value: 8 },
      { name: '1 jour', value: 24 },
      { name: '3 jours', value: 72 },
      { name: '1 semaine', value: 168 },
    ))
  .addStringOption((o) => o.setName('votes').setDescription('Combien de choix chacun peut cocher (par défaut : un seul)').addChoices({ name: 'Un seul choix', value: 'un' }, { name: 'Plusieurs choix', value: 'plusieurs' }));

/** « Valorant, Fortnite ; Minecraft » ➜ les choix, sans vide ni doublon */
function lireChoix(texte) {
  const choix = [];
  for (const brut of String(texte || '').split(/[,;|\n]+/)) {
    const propre = brut.trim();
    if (propre && !choix.some((c) => c.toLowerCase() === propre.toLowerCase())) choix.push(propre);
  }
  return choix;
}

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const creer = PermissionFlagsBits.SendPolls;
  if (creer && !interaction.memberPermissions.has(creer)) {
    await refuser(interaction, 'Tu n\'as pas la permission « Créer des sondages » dans ce salon.');
    return;
  }
  const choix = lireChoix(interaction.options.getString('choix'));
  if (choix.length < 2) {
    await refuser(interaction, 'Il faut au moins deux choix différents, séparés par des virgules : `Valorant, Fortnite`.');
    return;
  }
  if (choix.length > MAX_CHOIX) {
    await refuser(interaction, `Discord accepte ${MAX_CHOIX} choix au plus : tu en as écrit ${choix.length}.`);
    return;
  }
  const long = choix.find((c) => [...c].length > MAX_LETTRES);
  if (long) {
    await refuser(interaction, `Un choix fait ${MAX_LETTRES} caractères au plus. Celui-ci est trop long : « ${long.slice(0, 60)}… »`);
    return;
  }
  try {
    await interaction.reply({
      poll: {
        question: { text: interaction.options.getString('question').trim() },
        answers: choix.map((text) => ({ text })),
        duration: interaction.options.getInteger('duree') || 24,
        allowMultiselect: interaction.options.getString('votes') === 'plusieurs',
        layoutType: PollLayoutType.Default,
      },
    });
  } catch (e) {
    await refuser(interaction, expliquer(e, 'Le sondage n\'a pas pu être lancé. Vérifie que j\'ai « Créer des sondages » dans ce salon.'));
  }
}

module.exports = { commandes: [{ data, execute }], lireChoix };
