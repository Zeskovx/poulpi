// ─────────────────────────────────────────────────────────────
//  aide.js — /help
//
//  /help montre ce que le bot sait faire, avec les liens pour l'inviter
//  et pour demander de l'aide. La liste se fabrique toute seule à partir
//  des commandes chargées : chaque commande dit dans quelle rubrique elle
//  se range (`categorie`). Une commande désactivée sur le serveur
//  (/config (« Commandes »)) n'y figure pas.
//
//  Le bouton « Vie privée » dit ce que le bot garde : les réglages du
//  serveur, et rien sur les membres.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  OAuth2Scopes,
} = require('discord.js');
const config = require('../config');
const Habillage = require('../utils/habillage');
const Transcription = require('../utils/transcription');
const { E } = require('../utils/emojis');
const { encart } = require('../utils/encarts');
const { commandesSlash } = require('../utils/chargement');
const { PERMISSIONS } = require('../utils/application');
const { PRIVE } = require('../utils/reponses');

/** Les rubriques de /help, dans l'ordre. `icone` : une clé de utils/emojis.js. */
const CATEGORIES = [
  { nom: 'Serveur', icone: 'maison' },
  { nom: 'Communauté', icone: 'fete' },
  { nom: 'Modération', icone: 'bouclier' },
  { nom: 'Fun', icone: 'de' },
  { nom: 'Utilitaires', icone: 'outils' },
  { nom: 'Panneaux', icone: 'punaise' },
  { nom: 'Réglages', icone: 'reglage' },
];
const AUTRES = 'Autres';

/**
 * L'ordre de présentation dans chaque rubrique. Une commande absente de cette liste
 * (une nouvelle) se range toute seule à la fin de sa rubrique.
 */
const ORDRE = [
  'annonce', 'embed', 'roles-menu', 'bienvenue',
  'sondage', 'giveaway', 'suggestion', 'emoji-ajouter',
  'clear', 'timeout', 'kick', 'ban',
  'poulpi', '8ball', 'pilepoil', 'avatar', 'banniere',
  'gif', 'help', 'infos-serveur',
  'panel', 'ticket-panel', 'panel-signalement', 'panel-partenariat', 'panel-reglement', 'panel-presentation', 'panel-piege',
];
const rang = (nom) => (ORDRE.includes(nom) ? ORDRE.indexOf(nom) : ORDRE.length);

/** Le lien qui ajoute le bot à un serveur */
function lienInvitation(client) {
  return client.generateInvite({
    scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
    permissions: PERMISSIONS,
  });
}

/**
 * Une commande écrite de façon cliquable (« </config:123> ») quand
 * Discord connaît son identifiant, sinon en simple texte.
 */
function mention(client, nom) {
  const racine = nom.split(' ')[0];
  const connue = client.application?.commands.cache.find((c) => c.name === racine && c.type === 1);
  return connue ? `</${nom}:${connue.id}>` : `\`/${nom}\``;
}

/** « 🎱・Pose une question » ➜ l'émoji d'un côté, la phrase de l'autre */
function decouper(description) {
  const [emoji, ...reste] = String(description || '').split('・');
  return reste.length ? { emoji, phrase: reste.join('・') } : { emoji: '', phrase: emoji };
}

/** Les lignes d'une rubrique, réparties en champs de 1024 caractères au plus */
function champs(titre, lignes) {
  const blocs = [];
  let courant = '';
  for (const ligne of lignes) {
    if (courant && courant.length + 1 + ligne.length > 1024) {
      blocs.push(courant);
      courant = '';
    }
    courant = courant ? `${courant}\n${ligne}` : ligne.slice(0, 1024);
  }
  if (courant) blocs.push(courant);
  return blocs.map((value, i) => ({ name: i ? `${titre} (suite)` : titre, value }));
}

function embedAide(client, reglages) {
  const coupees = new Set(reglages.commandesCoupees);
  const parRubrique = new Map();
  const rangees = commandesSlash().sort((a, b) => rang(a.data.name) - rang(b.data.name));
  for (const commande of rangees) {
    if (coupees.has(commande.data.name)) continue;
    const rubrique = CATEGORIES.some((c) => c.nom === commande.categorie) ? commande.categorie : AUTRES;
    const { emoji, phrase } = decouper(commande.data.description);
    const ligne = `${emoji} ${mention(client, commande.mention || commande.data.name)} · ${phrase}`.trim();
    parRubrique.set(rubrique, [...(parRubrique.get(rubrique) || []), ligne]);
  }
  const embed = encart(reglages)
    .setTitle(`${config.nom} : la boîte à outils de ton serveur`)
    .setDescription(config.devise)
    // La photo de profil du bot (celle mise sur le portail des développeurs)
    .setThumbnail(client.user.displayAvatarURL({ size: 256 }));
  for (const { nom, icone } of [...CATEGORIES, { nom: AUTRES, icone: 'poulpi' }]) {
    const lignes = parRubrique.get(nom);
    if (lignes?.length) embed.addFields(champs(`${E(icone)} ${nom}`, lignes));
  }
  if (coupees.size) {
    embed.addFields({ name: `${E('cadenas')} Sur ce serveur`, value: `> ${coupees.size} commande${coupees.size > 1 ? 's sont désactivées' : ' est désactivée'} ici par les admins.` });
  }
  return embed;
}

function boutonsAide(client) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("M'ajouter à un serveur").setEmoji(E('poulpi')).setURL(lienInvitation(client)),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Serveur d'aide").setURL(config.liens.aide),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Monter ton serveur').setURL(config.liens.site),
    new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId('aide:vie').setLabel('Vie privée').setEmoji(E('cadenas')),
  );
}

const help = {
  categorie: 'Utilitaires',
  data: new SlashCommandBuilder().setName('help').setDescription('📖・Ce que je sais faire, et comment m\'ajouter à ton serveur'),
  async execute(interaction) {
    // La bannière de Poulpi, et le trait : /help est la vitrine du bot
    await Habillage.repondre(interaction, { embeds: [embedAide(interaction.client, interaction.reglages)], components: [boutonsAide(interaction.client)], ...PRIVE }, { motif: 'aide' });
  },
};

/* Le bouton « Vie privée » de /help : « aide:vie » */
async function viePrivee(interaction) {
  const embed = encart(interaction.reglages)
    .setTitle(`${E('cadenas')} Vie privée : rien sur les membres`)
    .setDescription(
      [
        '**Aucune donnée de membre.** Je ne garde ni ton pseudo, ni tes messages, ni niveaux, ni profils, ni historique de tickets ou de signalements.',
        '**Les réglages du serveur, et c\'est tout.** Ce que les admins choisissent avec `/config` (salons, rôles, couleurs, textes du règlement, de la pub et des rappels) est rangé sous l\'identifiant du serveur. Dans `/config`, le bouton « Tout remettre par défaut » efface tout, et tout disparaît aussi quand je quitte le serveur.',
        '**Je ne lis pas ce que tu écris.** Je ne reçois pas le contenu des messages du serveur. Je vois seulement les commandes qu\'on m\'envoie, ce que tu écris dans mes formulaires, qu\'un message vient d\'être posté (pour le salon piège, et pour repérer le bump de Disboard qui relance un rappel) et qu\'un membre arrive (pour lui souhaiter la bienvenue). Une seule exception : la transcription d\'un ticket, expliquée juste en dessous.',
        '**Tickets et signalements.** Un ticket est un salon de ton serveur, supprimé à sa fermeture. Un signalement est un message posté dans le salon de l\'équipe. Je n\'en garde aucune copie.',
        `**Transcription des tickets.** L'équipe d'un serveur peut me demander une transcription : je relis alors le ticket au moment de sa fermeture, lui seul, et j'en remets le texte à l'équipe dans son salon des logs. Le ticket le dit dès son ouverture. Moi, je n'en garde rien. ${Transcription.active(interaction.guild, interaction.reglages) ? 'Sur ce serveur : **activée**.' : 'Sur ce serveur : **désactivée**.'}`,
        '**Giveaways.** Le temps d\'un giveaway, je note où se trouve son annonce (salon, message, heure de fin) pour le terminer à l\'heure même si je redémarre. Les participants, eux, sont les réactions de l\'annonce : c\'est Discord qui les garde.',
        '**Ce que voit Discord.** Comme pour tout bot, Discord sait quelles commandes sont utilisées.',
      ].join('\n\n'),
    );
  await interaction.reply({ embeds: [embed], ...PRIVE });
}

module.exports = { commandes: [help], composants: { aide: viePrivee }, CATEGORIES, lienInvitation, mention };
