// ─────────────────────────────────────────────────────────────
//  sondage.js — /sondage : un sondage Discord en une commande
//
//  C'est le sondage natif de Discord : c'est lui qui compte et garde les
//  votes, le bot ne garde rien. La commande respecte les réglages du
//  serveur : il faut avoir le droit de créer des sondages dans le salon.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, PermissionFlagsBits, PollLayoutType } = require('discord.js');
const { refuser, horsServeur, expliquer } = require('../utils/reponses');

const MAX_CHOIX = 10;

const data = new SlashCommandBuilder()
  .setName('sondage')
  .setDescription('Lance un sondage dans ce salon')
  .setDMPermission(false)
  .addStringOption((o) => o.setName('question').setDescription('La question posée').setRequired(true).setMaxLength(300))
  .addStringOption((o) => o.setName('choix1').setDescription('Premier choix').setRequired(true).setMaxLength(55))
  .addStringOption((o) => o.setName('choix2').setDescription('Deuxième choix').setRequired(true).setMaxLength(55));
for (let i = 3; i <= MAX_CHOIX; i++) {
  data.addStringOption((o) => o.setName(`choix${i}`).setDescription(`Choix n° ${i} (facultatif)`).setMaxLength(55));
}
data
  .addIntegerOption((o) =>
    o.setName('duree').setDescription('Combien de temps on peut voter (par défaut : 1 jour)').addChoices(
      { name: '1 heure', value: 1 },
      { name: '4 heures', value: 4 },
      { name: '8 heures', value: 8 },
      { name: '1 jour', value: 24 },
      { name: '3 jours', value: 72 },
      { name: '1 semaine', value: 168 },
    ))
  .addBooleanOption((o) => o.setName('plusieurs').setDescription('Peut-on cocher plusieurs choix ? (par défaut : non)'));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const creer = PermissionFlagsBits.SendPolls;
  if (creer && !interaction.memberPermissions.has(creer)) {
    await refuser(interaction, 'Tu n\'as pas la permission « Créer des sondages » dans ce salon.');
    return;
  }
  // Les choix remplis, sans doublon
  const choix = [];
  for (let i = 1; i <= MAX_CHOIX; i++) {
    const texte = (interaction.options.getString(`choix${i}`) || '').trim();
    if (texte && !choix.includes(texte)) choix.push(texte);
  }
  if (choix.length < 2) {
    await refuser(interaction, 'Il faut au moins deux choix différents.');
    return;
  }
  try {
    await interaction.reply({
      poll: {
        question: { text: interaction.options.getString('question').trim() },
        answers: choix.map((text) => ({ text })),
        duration: interaction.options.getInteger('duree') || 24,
        allowMultiselect: interaction.options.getBoolean('plusieurs') || false,
        layoutType: PollLayoutType.Default,
      },
    });
  } catch (e) {
    await refuser(interaction, expliquer(e, 'Le sondage n\'a pas pu être lancé. Vérifie que j\'ai « Créer des sondages » dans ce salon.'));
  }
}

module.exports = { commandes: [{ data, execute }] };
