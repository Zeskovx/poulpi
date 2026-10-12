// ─────────────────────────────────────────────────────────────
//  images.js — voir une image de Discord en grand
//
//  /avatar      l'avatar d'un membre
//  /banniere    la bannière de son profil
//
//  Rien n'est fabriqué ni gardé : le bot donne les liens des images que
//  Discord héberge déjà.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart } = require('../utils/encarts');
const { brut } = require('../utils/texte');

const lien = (texte, adresse) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(texte).setURL(adresse);
const nomDe = (utilisateur, membre) => membre?.displayName || utilisateur.globalName || utilisateur.username;

/** La personne visée par la commande : celle de l'option « membre », sinon celle qui la lance */
function cible(interaction) {
  const utilisateur = interaction.options.getUser('membre') || interaction.user;
  const membre = interaction.options.getMember('membre') || (utilisateur.id === interaction.user.id ? interaction.member : null);
  return { utilisateur, membre };
}

/* ═══════════ /avatar ═══════════ */
/**
 * @param {object} reglages - ceux du serveur
 * @param {import('discord.js').User} utilisateur
 * @param {import('discord.js').GuildMember|null} membre
 */
function reponseAvatar(reglages, utilisateur, membre) {
  const principal = utilisateur.displayAvatarURL({ size: 1024 });
  const duServeur = membre?.avatarURL?.({ size: 1024 }) || null;
  const anime = Boolean(utilisateur.avatar && utilisateur.avatar.startsWith('a_'));
  const boutons = [
    lien('PNG', utilisateur.displayAvatarURL({ size: 1024, extension: 'png', forceStatic: true })),
    lien('WebP', utilisateur.displayAvatarURL({ size: 1024, extension: 'webp', forceStatic: true })),
  ];
  if (anime) boutons.push(lien('GIF animé', utilisateur.displayAvatarURL({ size: 1024, extension: 'gif' })));
  if (duServeur) boutons.push(lien('Avatar principal', principal));
  const embed = encart(reglages).setTitle(`Avatar de ${nomDe(utilisateur, membre)}`.slice(0, 256)).setImage(duServeur || principal);
  if (duServeur) embed.setDescription("> C'est son avatar sur ce serveur. Le bouton montre son avatar principal.");
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(boutons)] };
}

const avatar = {
  categorie: 'Fun',
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription("🖼️・L'avatar d'un membre, en grand")
    .addUserOption((o) => o.setName('membre').setDescription('De qui ? (par défaut : toi)')),
  async execute(interaction) {
    const { utilisateur, membre } = cible(interaction);
    // Sur la bannière : son nom, si la police du bot sait l'écrire (sinon, « PROFIL »)
    await Habillage.repondre(interaction, reponseAvatar(interaction.reglages, utilisateur, membre), {
      motif: 'profil', titre: Habillage.nomAffichable(nomDe(utilisateur, membre)), phrase: 'Son avatar',
    });
  },
};

/* ═══════════ /banniere ═══════════ */
const banniere = {
  categorie: 'Fun',
  data: new SlashCommandBuilder()
    .setName('banniere')
    .setDescription("🌄・La bannière du profil d'un membre, en grand")
    .addUserOption((o) => o.setName('membre').setDescription('De qui ? (par défaut : toi)')),
  async execute(interaction) {
    const { utilisateur, membre } = cible(interaction);
    await interaction.deferReply();
    // La bannière n'arrive qu'avec le profil complet : il est redemandé à Discord
    const complet = await interaction.client.users.fetch(utilisateur.id, { force: true }).catch(() => null);
    const adresse = complet?.bannerURL?.({ size: 2048 }) || null;
    const nom = nomDe(utilisateur, membre);
    if (!adresse) {
      await interaction.editReply({ content: `${E('image')} **${brut(nom)}** n'a pas de bannière sur son profil.`, allowedMentions: { parse: [] } });
      return;
    }
    await Habillage.completer(interaction, {
      embeds: [encart(interaction.reglages).setTitle(`Bannière de ${nom}`.slice(0, 256)).setImage(adresse)],
      components: [new ActionRowBuilder().addComponents(lien('Ouvrir en grand', adresse))],
    }, { motif: 'profil', titre: Habillage.nomAffichable(nom), phrase: 'La bannière de son profil' });
  },
};

module.exports = { commandes: [avatar, banniere], reponseAvatar };
