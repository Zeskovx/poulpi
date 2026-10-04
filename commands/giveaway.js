// ─────────────────────────────────────────────────────────────
//  giveaway.js — /giveaway : un cadeau à gagner
//
//  Le bot poste l'annonce et y met une réaction (son émoji de fête).
//  Participer = mettre la même réaction : c'est Discord qui garde la liste.
//  À la fin du temps, le bot relit cette réaction, tire les gagnants et les
//  annonce.
//
//  Sans base de données, la minuterie vit en mémoire : si le bot redémarre
//  avant la fin, le giveaway ne se termine plus tout seul. Il se termine
//  alors à la main : clic droit sur l'annonce > Applications > Terminer le
//  giveaway. Le même clic droit, sur un giveaway fini, tire un nouveau
//  gagnant. Tout l'état (lot, nombre de gagnants, organisateur) est relu
//  dans l'encart de l'annonce (utils/giveaway-etat.js).
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const { tirer } = require('../utils/hasard');
const { brut } = require('../utils/texte');
const { E } = require('../utils/emojis');
const { participants } = require('../utils/reactions');
const { estGiveaway, pied, lireEtat } = require('../utils/giveaway-etat');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const MINUTE = 60 * 1000;
const DUREE_MIN = MINUTE;
const DUREE_MAX = 7 * 24 * 60 * MINUTE;
const UNITES = { m: MINUTE, min: MINUTE, h: 60 * MINUTE, j: 24 * 60 * MINUTE, d: 24 * 60 * MINUTE };
const GRIS = 0x5c6b62;

/** « 30m », « 2h », « 1j » ➜ des millisecondes, ou null */
function duree(texte) {
  const m = /^(\d{1,4})\s*(min|m|h|j|d)$/i.exec(String(texte || '').trim());
  if (!m) return null;
  const ms = parseInt(m[1], 10) * UNITES[m[2].toLowerCase()];
  return ms >= DUREE_MIN && ms <= DUREE_MAX ? ms : null;
}

const mentions = (ids) => ids.map((id) => `<@${id}>`).join(', ');

/* ─────────── Les minuteries, en mémoire seulement ─────────── */
const minuteries = new Map();

function programmer(client, salonId, messageId, ms) {
  const cle = `${salonId}:${messageId}`;
  clearTimeout(minuteries.get(cle));
  minuteries.set(cle, setTimeout(() => {
    minuteries.delete(cle);
    terminer(client, salonId, messageId).catch((e) => console.error('[giveaway] fin non faite :', e.message));
  }, ms));
}

/**
 * Termine un giveaway : tire les gagnants parmi ceux qui ont réagi, met l'annonce à jour, félicite.
 * @returns {Promise<{ etat?: object, gagnants?: string[], erreur?: string }>}
 */
async function terminer(client, salonId, messageId) {
  const cle = `${salonId}:${messageId}`;
  clearTimeout(minuteries.get(cle));
  minuteries.delete(cle);

  const salon = client.channels.cache.get(salonId) || (await client.channels.fetch(salonId).catch(() => null));
  if (!salon?.isTextBased?.()) return { erreur: "Le salon du giveaway n'existe plus." };
  const message = await salon.messages.fetch(messageId).catch(() => null);
  if (!message || !estGiveaway(message)) return { erreur: "L'annonce du giveaway n'existe plus." };
  const etat = lireEtat(message);
  if (etat.termine) return { erreur: 'Ce giveaway est déjà terminé.' };

  // Les participants : ceux qui ont mis la même réaction que le bot sous l'annonce
  const inscrits = await participants(message, { duBot: true });
  const gagnants = tirer(inscrits, etat.gagnants);
  const organise = etat.organisateur ? `\nOrganisé par <@${etat.organisateur}>` : '';
  const embed = EmbedBuilder.from(message.embeds[0])
    .setColor(GRIS)
    .setDescription(
      gagnants.length
        ? `Gagnant${gagnants.length > 1 ? 's' : ''} : ${mentions(gagnants)}\n${inscrits.length} participant${inscrits.length > 1 ? 's' : ''}${organise}`
        : `Personne n'a participé.${organise}`,
    )
    .setFooter({ text: pied(etat.gagnants, true) })
    .setTimestamp(new Date());
  await message.edit({ embeds: [embed] });
  await annoncer(message, gagnants.length
    ? `${E('fete')} Bravo ${mentions(gagnants)} : ${gagnants.length > 1 ? 'vous gagnez' : 'tu gagnes'} **${brut(etat.lot)}** !`
    : `Le giveaway **${brut(etat.lot)}** se termine sans participant.`, gagnants);
  return { etat, gagnants };
}

/** Annonce en réponse à l'annonce du giveaway ; sans le droit de répondre, en simple message */
async function annoncer(message, texte, gagnants) {
  const envoi = { content: texte, allowedMentions: { users: gagnants, repliedUser: false } };
  try {
    await message.reply(envoi);
  } catch {
    await message.channel.send({ ...envoi, content: `${texte}\n${message.url}` });
  }
}

/* ═══════════ /giveaway ═══════════ */
const data = new SlashCommandBuilder()
  .setName('giveaway')
  .setDescription("🎉・Lance un cadeau à gagner : on participe en réagissant à l'annonce")
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addStringOption((o) => o.setName('lot').setDescription('Ce qu\'il y a à gagner').setRequired(true).setMaxLength(200))
  .addStringOption((o) => o.setName('duree').setDescription('Dans combien de temps on tire : 30m, 2h, 1j (7 jours au plus)').setRequired(true).setMaxLength(8))
  .addIntegerOption((o) => o.setName('gagnants').setDescription('Combien de gagnants (par défaut : 1)').setMinValue(1).setMaxValue(20));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const ms = duree(interaction.options.getString('duree'));
  if (!ms) {
    await refuser(interaction, 'La durée s\'écrit comme `30m`, `2h` ou `1j`, entre 1 minute et 7 jours.');
    return;
  }
  const salon = interaction.channel;
  const ecrire = salon?.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages;
  const besoin = [PermissionFlagsBits.ViewChannel, ecrire, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory];
  if (!salon || !interaction.appPermissions?.has(besoin)) {
    await refuser(interaction, 'Il me faut ici : « Voir le salon », « Envoyer des messages », « Intégrer des liens », « Ajouter des réactions » et « Voir les anciens messages ».');
    return;
  }
  const lot = interaction.options.getString('lot').trim();
  const combien = interaction.options.getInteger('gagnants') || 1;
  const fin = Math.floor((Date.now() + ms) / 1000);
  // La réaction qui sert d'inscription : l'émoji du bot, ou 🎉 s'il n'est pas encore en ligne
  const reaction = E('fete');
  const embed = new EmbedBuilder()
    .setColor(config.couleur)
    .setTitle(`${E('cadeau')} ${lot}`.slice(0, 256))
    .setDescription(`Réagis avec ${reaction} pour participer.\nTirage <t:${fin}:R>, le <t:${fin}:f>.\nOrganisé par <@${interaction.user.id}>`)
    .setFooter({ text: pied(combien) })
    .setTimestamp(new Date(fin * 1000));

  await patienterEnPrive(interaction);
  try {
    const message = await salon.send({ embeds: [embed] });
    await message.react(reaction);
    programmer(interaction.client, salon.id, message.id, ms);
    await direEnPrive(interaction, `${E('ok')} Giveaway lancé : ${message.url}\nSi je redémarre avant la fin, termine-le toi-même : clic droit sur l'annonce > Applications > Terminer le giveaway.`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le giveaway n'a pas pu être lancé."));
  }
}

/* ═══════════ Clic droit > Applications > Terminer le giveaway ═══════════ */
const terminerMaintenant = {
  data: new ContextMenuCommandBuilder()
    .setName('Terminer le giveaway')
    .setType(ApplicationCommandType.Message)
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const cible = interaction.targetMessage;
    if (cible.author.id !== interaction.client.user.id || !estGiveaway(cible)) {
      await refuser(interaction, "Ce message n'est pas un de mes giveaways.");
      return;
    }
    await patienterEnPrive(interaction);
    try {
      if (!lireEtat(cible).termine) {
        const resultat = await terminer(interaction.client, cible.channelId, cible.id);
        await direEnPrive(interaction, resultat.erreur ? `${E('non')} ${resultat.erreur}` : `${E('ok')} Giveaway terminé.`);
        return;
      }
      // Déjà terminé : un nouveau gagnant, parmi ceux qui n'ont pas encore gagné.
      // Le message est relu à l'instant : ses réactions et son encart sont à jour.
      const salon = interaction.channel || (await interaction.client.channels.fetch(cible.channelId));
      const message = await salon.messages.fetch(cible.id);
      const etat = lireEtat(message);
      const restants = (await participants(message, { duBot: true })).filter((id) => !etat.anciens.includes(id));
      if (!restants.length) {
        await direEnPrive(interaction, 'Il ne reste personne à tirer.');
        return;
      }
      const [gagnant] = tirer(restants, 1);
      // Le nouveau gagnant rejoint la première ligne de l'encart : il ne sera pas tiré deux fois
      const lignes = String(message.embeds[0].description || '').split('\n');
      const tous = [...etat.anciens, gagnant];
      lignes[0] = `Gagnant${tous.length > 1 ? 's' : ''} : ${mentions(tous)}`;
      await message.edit({ embeds: [EmbedBuilder.from(message.embeds[0]).setDescription(lignes.join('\n'))] });
      await annoncer(message, `${E('fete')} Nouveau tirage : <@${gagnant}> gagne **${brut(etat.lot)}** !`, [gagnant]);
      await direEnPrive(interaction, `${E('ok')} Nouveau gagnant tiré.`);
    } catch (e) {
      await refuser(interaction, expliquer(e, "Le giveaway n'a pas pu être terminé."));
    }
  },
};

module.exports = {
  commandes: [{ data, execute }, terminerMaintenant],
  duree,
  terminer,
};
