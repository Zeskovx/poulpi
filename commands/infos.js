// ─────────────────────────────────────────────────────────────
//  infos.js — des fiches, lues à l'instant dans Discord
//
//  /serveur    la fiche du serveur
//  /membre     la fiche d'un membre
//
//  Rien n'est gardé ni compté par le bot : chaque fiche montre ce que
//  Discord sait déjà, au moment où on la demande.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, EmbedBuilder, ChannelType } = require('discord.js');
const config = require('../config');
const { brut } = require('../utils/texte');
const { horsServeur } = require('../utils/reponses');

/** Une date de Discord : le jour, puis « il y a… » ; chacun la voit à son heure */
const date = (ms) => (ms ? `<t:${Math.floor(ms / 1000)}:D> (<t:${Math.floor(ms / 1000)}:R>)` : 'inconnue');
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/* ═══════════ /serveur ═══════════ */
const serveur = {
  data: new SlashCommandBuilder().setName('serveur').setDescription('🏠・La fiche de ce serveur').setDMPermission(false),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const { guild } = interaction;
    const salons = [...guild.channels.cache.values()];
    const compter = (...types) => salons.filter((s) => types.includes(s.type)).length;
    const texte = compter(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum);
    const vocal = compter(ChannelType.GuildVoice, ChannelType.GuildStageVoice);
    const boosts = guild.premiumSubscriptionCount || 0;
    const embed = new EmbedBuilder()
      .setColor(config.couleur)
      .setDescription(
        [
          `## 🏠 ${brut(guild.name)}`,
          `> **Membres** ➜ ${guild.memberCount ?? '?'}`,
          `> **Créé le** ➜ ${date(guild.createdTimestamp)}`,
          `> **Propriétaire** ➜ <@${guild.ownerId}>`,
          '​',
          `> **Salons** ➜ ${pluriel(texte, 'salon')} de texte, ${vocal} en vocal`,
          `> **Rôles** ➜ ${Math.max(guild.roles.cache.size - 1, 0)}`,
          `> **Émojis** ➜ ${guild.emojis?.cache.size ?? 0}`,
          `> **Boosts** ➜ ${boosts}${guild.premiumTier ? ` (niveau ${guild.premiumTier})` : ''}`,
        ].join('\n'),
      );
    const icone = guild.iconURL({ size: 256 });
    if (icone) embed.setThumbnail(icone);
    await interaction.reply({ embeds: [embed] });
  },
};

/* ═══════════ /membre ═══════════ */
const membre = {
  data: new SlashCommandBuilder()
    .setName('membre')
    .setDescription("👤・La fiche d'un membre")
    .setDMPermission(false)
    .addUserOption((o) => o.setName('membre').setDescription('Qui ? (par défaut : toi)')),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const utilisateur = interaction.options.getUser('membre') || interaction.user;
    const fiche = interaction.options.getMember('membre') || (utilisateur.id === interaction.user.id ? interaction.member : null);
    const nom = fiche?.displayName || utilisateur.globalName || utilisateur.username;
    const lignes = [
      `## 👤 ${brut(nom)}`,
      `> **Pseudo** ➜ \`${utilisateur.username}\`${utilisateur.bot ? ' · bot' : ''}`,
      `> **Compte créé le** ➜ ${date(utilisateur.createdTimestamp)}`,
    ];
    if (fiche) {
      lignes.push(`> **Arrivé ici le** ➜ ${date(fiche.joinedTimestamp)}`);
      // Ses rôles, du plus haut au plus bas, sans @everyone ; dix au plus
      const roles = [...fiche.roles.cache.values()].filter((r) => r.id !== interaction.guild.id).sort((a, b) => b.position - a.position);
      const montres = roles.slice(0, 10).map((r) => `<@&${r.id}>`).join(' ');
      lignes.push('​', `> **Rôles (${roles.length})** ➜ ${roles.length ? `${montres}${roles.length > 10 ? ' …' : ''}` : 'aucun'}`);
    } else {
      lignes.push("> Cette personne n'est pas sur ce serveur.");
    }
    const embed = new EmbedBuilder().setColor(config.couleur).setDescription(lignes.join('\n')).setThumbnail(utilisateur.displayAvatarURL({ size: 256 }));
    await interaction.reply({ embeds: [embed] });
  },
};

module.exports = { commandes: [serveur, membre] };
