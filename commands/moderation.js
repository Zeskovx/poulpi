// ─────────────────────────────────────────────────────────────
//  moderation.js — tenir un salon, sans rien garder
//
//  /clear       supprime les derniers messages d'un salon
//  /lock        verrouille le salon : plus personne n'y écrit
//  /unlock      le rouvre
//  /slowmode    règle le mode lent
//
//  Réservé au staff. Le bot ne tient aucun registre : ce qu'il fait est
//  visible dans le journal d'audit du serveur, avec le nom de la personne
//  qui a lancé la commande.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { brut } = require('../utils/texte');
const { SALONS_TEXTE } = require('../utils/salons');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

/** La raison inscrite dans le journal d'audit : qui a demandé, et pourquoi */
const raison = (interaction, motif) => `${interaction.user.username} : ${motif}`.slice(0, 500);

/* ═══════════ /clear ═══════════ */
const clear = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('🧹・Supprime les derniers messages de ce salon')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) => o.setName('nombre').setDescription('Combien de messages (1 à 100)').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption((o) => o.setName('membre').setDescription('Seulement les messages de ce membre (facultatif)')),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const salon = interaction.channel;
    if (!salon || typeof salon.bulkDelete !== 'function') {
      await refuser(interaction, 'Cette commande marche dans un salon de texte.');
      return;
    }
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
      await refuser(interaction, 'Il te faut « Gérer les messages » dans ce salon.');
      return;
    }
    const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ReadMessageHistory];
    if (!interaction.appPermissions?.has(besoin)) {
      await refuser(interaction, 'Il me faut ici « Voir le salon », « Gérer les messages » et « Voir les anciens messages ».');
      return;
    }
    const nombre = interaction.options.getInteger('nombre');
    const cible = interaction.options.getUser('membre');
    await patienterEnPrive(interaction);
    try {
      let supprimes;
      if (cible) {
        // Les messages de ce membre parmi les cent derniers du salon
        const recents = await salon.messages.fetch({ limit: 100 });
        const siens = [...recents.values()].filter((m) => m.author?.id === cible.id).slice(0, nombre);
        supprimes = siens.length ? await salon.bulkDelete(siens, true) : new Map();
      } else {
        supprimes = await salon.bulkDelete(nombre, true);
      }
      const n = supprimes.size;
      const de = cible ? ` de <@${cible.id}>` : '';
      const note = n < nombre ? '\nDiscord ne laisse pas supprimer en bloc les messages de plus de 14 jours.' : '';
      await direEnPrive(interaction, n
        ? `${E('ok')} ${n} message${n > 1 ? 's' : ''}${de} supprimé${n > 1 ? 's' : ''}.${note}`
        : `Aucun message${de} à supprimer ici.${note}`);
    } catch (e) {
      await refuser(interaction, expliquer(e, "Les messages n'ont pas pu être supprimés."));
    }
  },
};

/* ═══════════ /lock et /unlock ═══════════ */

/** Ce qui empêche de (dé)verrouiller ce salon ('' si tout va bien) */
function empechementVerrou(interaction) {
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type) || !salon.permissionOverwrites) return 'Cette commande marche dans un salon de texte (pas dans un fil).';
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels)) return 'Il te faut « Gérer les salons » dans ce salon.';
  // Changer les permissions d'un salon demande « Gérer les rôles » (« Gérer les permissions ») dans ce salon
  if (!interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageRoles])) {
    return 'Il me faut ici « Voir le salon » et « Gérer les permissions » (Gérer les rôles).';
  }
  return '';
}

/** Tout le monde peut-il écrire dans ce salon ? */
const ouvert = (salon) => salon.permissionsFor(salon.guild.roles.everyone)?.has(PermissionFlagsBits.SendMessages) ?? true;

const lock = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('🔒・Verrouille ce salon : plus personne ne peut y écrire')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addStringOption((o) => o.setName('raison').setDescription('Pourquoi (affiché dans le salon)').setMaxLength(200)),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const probleme = empechementVerrou(interaction);
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    const salon = interaction.channel;
    if (!ouvert(salon)) {
      await refuser(interaction, 'Ce salon est déjà verrouillé. Pour le rouvrir : `/unlock`.');
      return;
    }
    const motif = (interaction.options.getString('raison') || '').trim();
    try {
      await salon.permissionOverwrites.edit(salon.guild.roles.everyone, { SendMessages: false }, { reason: raison(interaction, motif || 'salon verrouillé') });
    } catch (e) {
      await refuser(interaction, expliquer(e, "Le salon n'a pas pu être verrouillé."));
      return;
    }
    const lignes = [`## ${E('cadenas')} Salon verrouillé`, '> Plus personne ne peut écrire ici pour le moment.'];
    if (motif) lignes.push(`> **Raison** ➜ ${brut(motif)}`);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(config.couleurErreur).setDescription(lignes.join('\n'))] });
  },
};

const unlock = {
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('🔓・Rouvre ce salon : tout le monde peut de nouveau y écrire')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const probleme = empechementVerrou(interaction);
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    const salon = interaction.channel;
    if (ouvert(salon)) {
      await refuser(interaction, "Ce salon n'est pas verrouillé.");
      return;
    }
    try {
      // « null » : la permission revient à ce que décide le serveur, sans la forcer
      await salon.permissionOverwrites.edit(salon.guild.roles.everyone, { SendMessages: null }, { reason: raison(interaction, 'salon rouvert') });
    } catch (e) {
      await refuser(interaction, expliquer(e, "Le salon n'a pas pu être rouvert."));
      return;
    }
    if (!ouvert(salon)) {
      await refuser(interaction, 'Le verrou est levé, mais ce salon reste fermé par ses propres réglages : le rôle @everyone du serveur n\'a pas « Envoyer des messages ».');
      return;
    }
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(config.couleurOk).setDescription('## 🔓 Salon rouvert\n> Tout le monde peut de nouveau écrire ici.')] });
  },
};

/* ═══════════ /slowmode ═══════════ */
const PAUSES = [
  ['Désactivé', 0], ['5 secondes', 5], ['10 secondes', 10], ['30 secondes', 30], ['1 minute', 60],
  ['5 minutes', 300], ['15 minutes', 900], ['1 heure', 3600], ['6 heures', 21600],
];

const slowmode = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('🐢・Règle le mode lent de ce salon')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption((o) => o.setName('pause').setDescription('Le temps à attendre entre deux messages').setRequired(true).addChoices(...PAUSES.map(([name, value]) => ({ name, value })))),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const salon = interaction.channel;
    if (!salon || typeof salon.setRateLimitPerUser !== 'function') {
      await refuser(interaction, 'Cette commande marche dans un salon de texte.');
      return;
    }
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels)) {
      await refuser(interaction, 'Il te faut « Gérer les salons » dans ce salon.');
      return;
    }
    if (!interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels])) {
      await refuser(interaction, 'Il me faut ici « Voir le salon » et « Gérer les salons ».');
      return;
    }
    const secondes = interaction.options.getInteger('pause');
    const choisie = PAUSES.find(([, valeur]) => valeur === secondes);
    if (!choisie) {
      await refuser(interaction, 'Choisis une pause dans la liste.');
      return;
    }
    await patienterEnPrive(interaction);
    try {
      await salon.setRateLimitPerUser(secondes, raison(interaction, 'mode lent'));
      await direEnPrive(interaction, secondes
        ? `${E('ok')} Mode lent réglé sur **${choisie[0].toLowerCase()}** : chacun attend ce temps entre deux messages.`
        : `${E('ok')} Mode lent désactivé.`);
    } catch (e) {
      await refuser(interaction, expliquer(e, "Le mode lent n'a pas pu être réglé."));
    }
  },
};

module.exports = { commandes: [clear, lock, unlock, slowmode] };
