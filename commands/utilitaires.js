// ─────────────────────────────────────────────────────────────
//  utilitaires.js — les petits outils
//
//  /gif             le studio GIF de Nélio, avec un bouton pour l'ouvrir, et
//                   un autre vers ses outils pour monter un serveur
//  /infos-serveur   la fiche du serveur : sa carte, ses chiffres en colonnes
//                   (membres, salons, rôles, boosts), sa sécurité, et des
//                   boutons vers son icône et sa bannière
//
//  Rien n'est gardé ni compté par le bot : la fiche montre ce que Discord
//  sait déjà, au moment où on la demande.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } = require('discord.js');
const config = require('../config');
const Habillage = require('../utils/habillage');
const Cartes = require('../utils/cartes');
const { E } = require('../utils/emojis');
const { encart } = require('../utils/encarts');
const { brut } = require('../utils/texte');
const { horsServeur } = require('../utils/reponses');

const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart

/* ═══════════ /gif ═══════════ */
const gif = {
  categorie: 'Utilitaires',
  data: new SlashCommandBuilder().setName('gif').setDescription('🎬・Anime ton logo ou ta bannière en GIF, avec le studio de Nélio'),
  async execute(interaction) {
    const embed = encart(interaction.reglages).setDescription(
      [
        '## 🎬 Le studio GIF de Nélio',
        '> Anime ton logo ou ta bannière en boucle, pour ton serveur ou ton profil.',
        '> Gratuit, et tout se passe dans ton navigateur.',
        VIDE,
        '> Sur le même site : des outils gratuits pour monter ton serveur (plan des salons, rôles, règlement, symboles).',
      ].join('\n'),
    );
    const bouton = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Ouvrir le studio GIF').setEmoji(E('image')).setURL(config.liens.studio),
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Les outils pour ton serveur').setEmoji(E('outils')).setURL(config.liens.site),
    );
    await Habillage.repondre(interaction, { embeds: [embed], components: [bouton] }, { motif: 'studio' });
  },
};

/* ═══════════ /infos-serveur ═══════════ */
const FINE = String.fromCharCode(0x202f); // l'espace fine qui sépare les milliers : 12 345
const nombre = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, FINE);
/** « **3** salons » : le chiffre en gras, le mot accordé */
const compte = (n, mot, plusieurs = `${mot}s`) => `**${nombre(n)}** ${n > 1 ? plusieurs : mot}`;
/** Une date de Discord : chacun la voit à son heure (D : le jour, R : « il y a… ») */
const horodatage = (ms, forme) => `<t:${Math.floor(ms / 1000)}:${forme}>`;
/** Les lignes d'un champ, chacune dans sa citation ; les lignes vides sont laissées de côté */
const lignes = (...l) => l.filter(Boolean).map((ligne) => `> ${ligne}`).join('\n');

const PALIERS = [2, 7, 14]; // le nombre de boosts qui ouvre les niveaux 1, 2 et 3
const VERIFICATION = ['aucune', 'faible', 'moyenne', 'haute', 'très haute'];
const FILTRE = ['désactivé', 'les membres sans rôle', 'tous les membres'];
const STATUTS = [['COMMUNITY', 'serveur de communauté'], ['PARTNERED', 'partenaire de Discord'], ['VERIFIED', 'vérifié'], ['DISCOVERABLE', 'visible dans la découverte']];

/** Une jauge : où en est le serveur avant son prochain niveau de boost */
function jauge(part, cases = 6) {
  const pleines = Math.round(Math.min(Math.max(Number(part) || 0, 0), 1) * cases);
  return `${'▰'.repeat(pleines)}${'▱'.repeat(cases - pleines)}`;
}

/**
 * La fiche d'un serveur : un titre, puis ses chiffres rangés en colonnes.
 * @param {import('discord.js').Guild} guild
 * @param {object} reglages - ceux du serveur
 * @param {object} [o]
 * @param {number|null} [o.enLigne] - le nombre de membres en ligne, si Discord l'a donné
 */
function fiche(guild, reglages, { enLigne = null } = {}) {
  const salons = [...guild.channels.cache.values()];
  const compter = (...types) => salons.filter((s) => types.includes(s.type)).length;
  const texte = compter(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum);
  const vocal = compter(ChannelType.GuildVoice, ChannelType.GuildStageVoice);
  const categories = compter(ChannelType.GuildCategory);
  const emojis = guild.emojis?.cache.size ?? 0;
  const autocollants = guild.stickers?.cache.size ?? 0;
  const boosts = guild.premiumSubscriptionCount || 0;
  const niveau = Math.min(Math.max(Number(guild.premiumTier) || 0, 0), PALIERS.length);
  const palier = PALIERS[niveau];
  const statuts = STATUTS.filter(([cle]) => guild.features?.includes(cle)).map(([, nom]) => nom);

  const presentation = String(guild.description || '').trim();
  const embed = encart(reglages, { marque: `ID ${guild.id}` }).setDescription(
    [`## ${E('maison')} ${brut(guild.name)}`, presentation ? `> ${brut(presentation.replace(/\s+/g, ' ')).slice(0, 300)}` : ''].filter(Boolean).join('\n'),
  );
  embed.addFields(
    {
      name: `${E('membre')} Membres`,
      value: lignes(guild.memberCount == null ? 'nombre inconnu' : compte(guild.memberCount, 'membre'), enLigne ? `**${nombre(enLigne)}** en ligne` : ''),
      inline: true,
    },
    { name: `${E('couronne')} Propriétaire`, value: lignes(`<@${guild.ownerId}>`), inline: true },
    {
      name: `${E('calendrier')} Création`,
      value: guild.createdTimestamp ? lignes(horodatage(guild.createdTimestamp, 'D'), horodatage(guild.createdTimestamp, 'R')) : lignes('date inconnue'),
      inline: true,
    },
    {
      name: `${E('citation')} Salons`,
      value: lignes(`**${nombre(texte)}** de texte`, `**${nombre(vocal)}** en vocal`, categories ? compte(categories, 'catégorie') : ''),
      inline: true,
    },
    {
      name: `${E('roles')} Rôles et émojis`,
      value: lignes(compte(Math.max(guild.roles.cache.size - 1, 0), 'rôle'), compte(emojis, 'émoji'), autocollants ? compte(autocollants, 'autocollant') : ''),
      inline: true,
    },
    {
      name: `${E('fusee')} Boosts`,
      value: lignes(boosts ? compte(boosts, 'boost') : 'aucun boost', `niveau **${niveau}** sur ${PALIERS.length}`, palier ? `${jauge(boosts / palier)} ${nombre(boosts)}/${palier}` : ''),
      inline: true,
    },
    {
      name: `${E('bouclier')} Sécurité`,
      value: lignes(
        `**Vérification** ➜ ${VERIFICATION[guild.verificationLevel] ?? 'inconnue'}`,
        `**Filtre des images** ➜ ${FILTRE[guild.explicitContentFilter] ?? 'inconnu'}`,
        guild.rulesChannelId ? `**Règlement** ➜ <#${guild.rulesChannelId}>` : '',
        statuts.length ? `**Statut** ➜ ${statuts.join(', ')}` : '',
      ),
    },
  );
  return embed;
}

/** Les boutons de la fiche : l'icône et la bannière en grand, et l'adresse du serveur s'il en a une à lui */
function boutons(guild) {
  const liens = [
    [guild.iconURL?.({ size: 1024 }), 'Icône', 'image'],
    [guild.bannerURL?.({ size: 2048 }), 'Bannière', 'palette'],
    [guild.vanityURLCode ? `https://discord.gg/${guild.vanityURLCode}` : null, 'Invitation', 'lien'],
  ].filter(([adresse]) => adresse);
  if (!liens.length) return [];
  return [new ActionRowBuilder().addComponents(liens.map(([adresse, nom, icone]) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(nom).setEmoji(E(icone)).setURL(adresse)))];
}

/** Combien de membres sont en ligne : Discord le dit quand on lui redemande la fiche du serveur. Rien n'en est gardé. */
async function membresEnLigne(guild) {
  try {
    const frais = await guild.fetch();
    return frais?.approximatePresenceCount ?? null;
  } catch {
    return null;
  }
}

const infosServeur = {
  categorie: 'Utilitaires',
  data: new SlashCommandBuilder().setName('infos-serveur').setDescription('🏠・La fiche de ce serveur').setDMPermission(false),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const { guild, reglages } = interaction;
    // Une icône à télécharger pour la carte, un compte à demander à Discord : la réponse patiente
    await interaction.deferReply();
    // La carte du serveur (son icône, son nom, ses chiffres) prend la place de la bannière
    const avecCarte = Habillage.mode(reglages) === 'tout' && Habillage.peutJoindre(interaction.channel);
    const [image, enLigne] = await Promise.all([
      avecCarte ? Cartes.serveur(guild, { couleur: reglages.couleur }).catch(() => null) : null,
      membresEnLigne(guild),
    ]);
    const embed = fiche(guild, reglages, { enLigne });
    const icone = guild.iconURL({ size: 256 });
    if (icone && !image) embed.setThumbnail(icone);
    await Habillage.completer(interaction, { embeds: [embed], components: boutons(guild), allowedMentions: { parse: [] } }, { motif: 'serveur', image });
  },
};

module.exports = { commandes: [gif, infosServeur], fiche, boutons, jauge };
