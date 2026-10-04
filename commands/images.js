// ─────────────────────────────────────────────────────────────
//  images.js — voir une image de Discord en grand
//
//  /avatar     l'avatar d'un membre, et la bannière de son profil s'il en a une
//  /icone      l'icône du serveur, sa bannière
//  /emoji      un émoji de serveur en grand
//  clic droit sur un membre > Applications > Avatar en grand
//
//  Rien n'est fabriqué ni gardé : le bot donne les liens des images que
//  Discord héberge déjà.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const config = require('../config');
const { refuser, horsServeur } = require('../utils/reponses');

const lien = (texte, adresse) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(texte).setURL(adresse);
const nomDe = (utilisateur, membre) => membre?.displayName || utilisateur.globalName || utilisateur.username;

/* ═══════════ L'avatar, et la bannière ═══════════ */
/**
 * @param {import('discord.js').User} utilisateur
 * @param {import('discord.js').GuildMember|null} membre
 * @param {string|null} banniere - l'adresse de sa bannière, s'il en a une
 */
function reponseAvatar(utilisateur, membre, banniere = null) {
  const principal = utilisateur.displayAvatarURL({ size: 1024 });
  const duServeur = membre?.avatarURL?.({ size: 1024 }) || null;
  const anime = Boolean(utilisateur.avatar && utilisateur.avatar.startsWith('a_'));
  const boutons = [
    lien('PNG', utilisateur.displayAvatarURL({ size: 1024, extension: 'png', forceStatic: true })),
    lien('WebP', utilisateur.displayAvatarURL({ size: 1024, extension: 'webp', forceStatic: true })),
  ];
  if (anime) boutons.push(lien('GIF animé', utilisateur.displayAvatarURL({ size: 1024, extension: 'gif' })));
  if (duServeur) boutons.push(lien('Avatar principal', principal));
  if (banniere) boutons.push(lien('Bannière', banniere));
  const nom = nomDe(utilisateur, membre);
  const embeds = [
    new EmbedBuilder().setColor(config.couleur).setTitle(`Avatar de ${nom}`.slice(0, 256)).setImage(duServeur || principal),
  ];
  if (duServeur) embeds[0].setFooter({ text: "C'est son avatar sur ce serveur. Le bouton montre son avatar principal." });
  if (banniere) embeds.push(new EmbedBuilder().setColor(config.couleur).setTitle(`Bannière de ${nom}`.slice(0, 256)).setImage(banniere));
  return { embeds, components: [new ActionRowBuilder().addComponents(boutons)] };
}

/** Répond avec l'avatar, puis ajoute la bannière si le profil en a une */
async function montrer(interaction, utilisateur, membre) {
  await interaction.deferReply();
  // La bannière n'arrive qu'avec le profil complet : il est redemandé à Discord
  const complet = await interaction.client.users.fetch(utilisateur.id, { force: true }).catch(() => null);
  const banniere = complet?.bannerURL?.({ size: 2048 }) || null;
  await interaction.editReply(reponseAvatar(utilisateur, membre, banniere));
}

const avatar = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription("L'avatar d'un membre en grand, et sa bannière")
    .addUserOption((o) => o.setName('membre').setDescription('De qui ? (par défaut : toi)')),
  async execute(interaction) {
    const utilisateur = interaction.options.getUser('membre') || interaction.user;
    const membre = interaction.options.getMember('membre') || (utilisateur.id === interaction.user.id ? interaction.member : null);
    await montrer(interaction, utilisateur, membre);
  },
};

const avatarClicDroit = {
  data: new ContextMenuCommandBuilder().setName('Avatar en grand').setType(ApplicationCommandType.User),
  async execute(interaction) {
    await montrer(interaction, interaction.targetUser, interaction.targetMember);
  },
};

/* ═══════════ L'icône du serveur ═══════════ */
const icone = {
  data: new SlashCommandBuilder().setName('icone').setDescription("L'icône de ce serveur, en grand").setDMPermission(false),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const { guild } = interaction;
    const image = guild.iconURL({ size: 1024 });
    if (!image) {
      await refuser(interaction, "Ce serveur n'a pas d'icône.");
      return;
    }
    const boutons = [lien('Icône en PNG', guild.iconURL({ size: 1024, extension: 'png', forceStatic: true }))];
    const fond = guild.bannerURL({ size: 2048 });
    const invitation = guild.splashURL({ size: 2048 });
    if (fond) boutons.push(lien('Bannière du serveur', fond));
    if (invitation) boutons.push(lien("Image d'invitation", invitation));
    const embed = new EmbedBuilder().setColor(config.couleur).setTitle(`Icône de ${guild.name}`.slice(0, 256)).setImage(image);
    await interaction.reply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(boutons)] });
  },
};

/* ═══════════ Un émoji de serveur ═══════════ */
const emoji = {
  data: new SlashCommandBuilder()
    .setName('emoji')
    .setDescription('Un émoji de serveur, en grand')
    .addStringOption((o) => o.setName('emoji').setDescription("L'émoji à agrandir (un émoji de serveur)").setRequired(true).setMaxLength(100)),
  async execute(interaction) {
    const texte = interaction.options.getString('emoji').trim();
    const m = /<(a?):(\w{2,32}):(\d{17,20})>/.exec(texte);
    if (!m) {
      await refuser(interaction, 'Je sais agrandir les émojis de serveur (ceux ajoutés par un serveur). Les émojis standards comme 😀 n\'ont pas d\'image chez Discord.');
      return;
    }
    const [, anime, nom, id] = m;
    const adresse = (extension) => `https://cdn.discordapp.com/emojis/${id}.${extension}?size=512&quality=lossless`;
    const boutons = [lien('PNG', adresse('png')), lien('WebP', adresse('webp'))];
    if (anime) boutons.push(lien('GIF animé', adresse('gif')));
    const embed = new EmbedBuilder().setColor(config.couleur).setTitle(`:${nom}:`).setImage(adresse(anime ? 'gif' : 'png'));
    await interaction.reply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(boutons)] });
  },
};

module.exports = { commandes: [avatar, avatarClicDroit, icone, emoji], reponseAvatar };
