// ─────────────────────────────────────────────────────────────
//  trap.js — /trap : le salon piège anti-raid
//
//  /trap installer   transforme le salon où l'on est en piège : le bot y
//                    poste l'avertissement (traduit en 13 langues d'un
//                    clic) et marque le sujet du salon. Dès lors, qui y
//                    écrit est banni, et son message supprimé.
//  /trap retirer     le salon redevient un salon normal : le panneau est
//                    retiré, le sujet nettoyé.
//
//  Réservé aux administrateurs. Le staff n'est jamais pris par le piège.
//  Rien n'est gardé par le bot : voir utils/piege.js.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const Piege = require('../utils/piege');
const Avertissement = require('../utils/trap-avertissement');
const { E } = require('../utils/emojis');
const { PRIVE, patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const SALONS_TEXTE = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const data = new SlashCommandBuilder()
  .setName('trap')
  .setDescription('🍯・Le salon piège : qui y écrit est banni aussitôt (anti-raid)')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((sous) =>
    sous
      .setName('installer')
      .setDescription('🍯・Fait de ce salon un piège : tout message y vaut un bannissement')
      .addChannelOption((o) => o.setName('alertes').setDescription('Où prévenir le staff quand quelqu\'un est pris (par défaut : dans le piège)').addChannelTypes(...SALONS_TEXTE)))
  .addSubcommand((sous) => sous.setName('retirer').setDescription('🧹・Ce salon redevient un salon normal'));

/** Attend une promesse, mais pas indéfiniment : Discord fait patienter les changements de sujet */
const sansTrainer = (promesse, ms = 8000) => Promise.race([promesse.then(() => true), new Promise((fait) => setTimeout(() => fait(false), ms))]);

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) {
    await refuser(interaction, 'Lance cette commande dans un salon de texte : celui qui servira de piège.');
    return;
  }
  // Poser un piège, c'est pouvoir bannir : il faut en avoir le droit soi-même
  if (!interaction.memberPermissions.has([PermissionFlagsBits.BanMembers, PermissionFlagsBits.ManageChannels])) {
    await refuser(interaction, 'Il te faut « Bannir des membres » et « Gérer les salons » pour toucher au salon piège.');
    return;
  }
  if (interaction.options.getSubcommand() === 'retirer') {
    await retirer(interaction, salon);
    return;
  }

  const manque = [];
  if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.BanMembers)) manque.push('« Bannir des membres »');
  const ici = interaction.appPermissions;
  if (!ici?.has(PermissionFlagsBits.ManageChannels)) manque.push('« Gérer les salons »');
  if (!ici?.has(PermissionFlagsBits.ManageMessages)) manque.push('« Gérer les messages »');
  if (!ici?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) manque.push('« Voir le salon », « Envoyer des messages » et « Intégrer des liens »');
  // Le piège relit son panneau avant de bannir : sans l'historique, il ne s'armerait jamais
  if (!ici?.has(PermissionFlagsBits.ReadMessageHistory)) manque.push('« Voir les anciens messages »');
  if (manque.length) {
    await refuser(interaction, `Il me manque ici : ${manque.join(', ')}. Sans cela, le piège ne peut ni bannir ni se signaler.`);
    return;
  }

  await patienterEnPrive(interaction);
  if (await Piege.piegeDe(salon)) {
    await direEnPrive(interaction, `${E('interdit')} Ce salon est déjà un piège. Pour l'enlever : \`/trap retirer\`.`);
    return;
  }
  const alertes = interaction.options.getChannel('alertes');
  try {
    const panneau = await salon.send({
      embeds: [new EmbedBuilder().setColor(Piege.ROUGE).setDescription(Avertissement.description('fr')).setFooter({ text: Piege.PIED })],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('trap:langue').setLabel('Translation / Traducción / 翻訳').setStyle(ButtonStyle.Secondary),
      )],
    });
    // La marque dans le sujet : c'est elle qui arme le piège
    const arme = await sansTrainer(salon.setTopic(Piege.sujet(panneau.id, alertes?.id), 'Salon piège installé'));
    Piege.oublier(salon.id);
    if (!arme) {
      await direEnPrive(interaction, `${E('sablier')} Le panneau est posé, mais Discord fait patienter le changement du sujet du salon (deux par dix minutes). Le piège s'armera tout seul dans quelques minutes.`);
      return;
    }
    await direEnPrive(
      interaction,
      `${E('ok')} Ce salon est maintenant un piège.\n` +
        `> Qui y écrit est **banni**, son message et ceux de la dernière heure sont supprimés.\n` +
        `> Le staff (gestion, modération) et les bots ne sont jamais pris.\n` +
        `> Les alertes arrivent ${alertes ? `dans ${alertes}` : 'ici même'}.\n` +
        `Conseils : place ce salon tout en haut du serveur, laisse tout le monde y écrire, et garde le panneau (sans lui, le piège s'arrête). Pour l'enlever : \`/trap retirer\`.`,
    );
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le piège n'a pas pu être installé."));
  }
}

async function retirer(interaction, salon) {
  const marque = Piege.lireMarque(salon.topic);
  if (!marque) {
    await refuser(interaction, "Ce salon n'est pas un piège.");
    return;
  }
  await patienterEnPrive(interaction);
  try {
    // Le panneau d'abord : sans lui, le piège est désarmé tout de suite, même si
    // Discord fait patienter le changement du sujet.
    const panneau = await salon.messages.fetch(marque.panneau).catch(() => null);
    const encoreArme = Piege.estPanneau(panneau) && !(await panneau.delete().then(() => true).catch(() => false));
    Piege.oublier(salon.id);
    const fait = interaction.appPermissions?.has(PermissionFlagsBits.ManageChannels)
      ? await sansTrainer(salon.setTopic(Piege.sansMarque(salon.topic), 'Salon piège retiré'))
      : false;
    if (fait) await direEnPrive(interaction, `${E('ok')} Ce salon n'est plus un piège : le panneau est retiré, le sujet du salon est nettoyé.`);
    else if (!encoreArme) await direEnPrive(interaction, `${E('ok')} Ce salon n'est plus un piège : le panneau est retiré. Le sujet du salon garde encore sa marque (Discord fait patienter ce changement, ou il me manque « Gérer les salons ») : sans le panneau elle ne fait plus rien, tu peux l'effacer à la main.`);
    else await refuser(interaction, 'Le piège est toujours armé : je n\'ai pu ni retirer le panneau ni changer le sujet du salon. Supprime toi-même le panneau d\'avertissement, ou efface le sujet du salon.');
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le piège n'a pas pu être retiré."));
  }
}

/* Le bouton de traduction : « trap:langue ». Chacun reçoit l'avertissement dans la langue de son Discord. */
async function traduire(interaction) {
  const embed = new EmbedBuilder().setColor(Piege.ROUGE).setDescription(Avertissement.description(interaction.locale));
  await interaction.reply({ embeds: [embed], ...PRIVE });
}

module.exports = {
  commandes: [{ data, execute }],
  composants: { trap: traduire },
};
