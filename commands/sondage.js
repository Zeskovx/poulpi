// ─────────────────────────────────────────────────────────────
//  sondage.js — /sondage : une question, deux à quatre choix
//
//  Le bot poste la question et pose une réaction par choix (1️⃣ 2️⃣ 3️⃣ 4️⃣).
//  Voter, c'est cliquer sur une réaction : c'est Discord qui compte et
//  garde les votes, le bot ne garde rien.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart, MARQUES } = require('../utils/encarts');
const { attente } = require('../utils/hasard');
const { brut } = require('../utils/texte');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

// Les chiffres encadrés (1️⃣ 2️⃣ 3️⃣ 4️⃣), fabriqués ici : le chiffre, puis les deux caractères qui dessinent la touche
const CHIFFRES = [1, 2, 3, 4].map((n) => `${n}${String.fromCharCode(0xfe0f, 0x20e3)}`);
const PAUSE = 30000; // entre deux sondages de la même personne

const data = new SlashCommandBuilder()
  .setName('sondage')
  .setDescription('📊・Lance un sondage ici : une question, deux à quatre choix')
  .setDMPermission(false)
  .addStringOption((o) => o.setName('question').setDescription('La question posée').setRequired(true).setMaxLength(300))
  .addStringOption((o) => o.setName('choix1').setDescription('Le premier choix').setRequired(true).setMaxLength(100))
  .addStringOption((o) => o.setName('choix2').setDescription('Le deuxième choix').setRequired(true).setMaxLength(100))
  .addStringOption((o) => o.setName('choix3').setDescription('Un troisième choix (facultatif)').setMaxLength(100))
  .addStringOption((o) => o.setName('choix4').setDescription('Un quatrième choix (facultatif)').setMaxLength(100));

/** Les choix écrits, sans vide ni doublon */
function lireChoix(interaction) {
  const choix = [];
  for (const nom of ['choix1', 'choix2', 'choix3', 'choix4']) {
    const propre = String(interaction.options.getString(nom) || '').replace(/\s+/g, ' ').trim();
    if (propre && !choix.some((c) => c.toLowerCase() === propre.toLowerCase())) choix.push(propre);
  }
  return choix;
}

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  const ecrire = salon?.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages;
  const besoin = [PermissionFlagsBits.ViewChannel, ecrire, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory];
  if (!salon || !interaction.appPermissions?.has(besoin)) {
    await refuser(interaction, 'Il me faut ici : « Voir le salon », « Envoyer des messages », « Intégrer des liens », « Ajouter des réactions » et « Voir les anciens messages ».');
    return;
  }
  const choix = lireChoix(interaction);
  if (choix.length < 2) {
    await refuser(interaction, 'Il faut au moins deux choix différents.');
    return;
  }
  const secondes = attente(interaction.user.id, 'sondage', PAUSE);
  if (secondes) {
    await refuser(interaction, `Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  const question = interaction.options.getString('question').replace(/\s+/g, ' ').trim();
  // La question et les choix sont écrits par un membre : affichés tels quels, sans mise en forme ni lien déguisé
  const embed = encart(interaction.reglages, { marque: MARQUES.sondage }).setDescription(
    [
      `## ${E('sondage')} ${brut(question)}`,
      ...choix.map((c, i) => `${CHIFFRES[i]} ${brut(c)}`),
      '',
      `> Vote avec les réactions. Sondage de <@${interaction.user.id}>.`,
    ].join('\n').slice(0, 4000),
  );
  await patienterEnPrive(interaction);
  try {
    const message = await Habillage.envoyer(salon, { embeds: [embed], allowedMentions: { parse: [] } }, { reglages: interaction.reglages, motif: 'sondage' });
    for (let i = 0; i < choix.length; i++) await message.react(CHIFFRES[i]);
    await direEnPrive(interaction, `${E('ok')} Sondage lancé : ${message.url}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le sondage n'a pas pu être lancé."));
  }
}

// Plus de commande « / » : le sondage s'écrit dans le formulaire de /poulpi
module.exports = { commandes: [], execute, CHIFFRES, lireChoix };
