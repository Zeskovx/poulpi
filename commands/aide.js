// ─────────────────────────────────────────────────────────────
//  aide.js — /help
//
//  /help montre ce que le bot sait faire, avec les liens pour l'inviter
//  et pour demander de l'aide. Son bouton « Vie privée » dit ce qu'il
//  garde : rien.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  OAuth2Scopes,
} = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { PERMISSIONS } = require('../utils/application');
const { PRIVE } = require('../utils/reponses');

/** Le lien qui ajoute le bot à un serveur */
function lienInvitation(client) {
  return client.generateInvite({
    scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
    permissions: PERMISSIONS,
  });
}

/**
 * Une commande écrite de façon cliquable (« </trap installer:123> ») quand
 * Discord connaît son identifiant, sinon en simple texte.
 */
function commande(client, nom) {
  const racine = nom.split(' ')[0];
  const connue = client.application?.commands.cache.find((c) => c.name === racine && c.type === 1);
  return connue ? `</${nom}:${connue.id}>` : `\`/${nom}\``;
}

function embedAide(client) {
  const c = (nom) => commande(client, nom);
  return new EmbedBuilder()
    .setColor(config.couleur)
    .setTitle(`${config.nom} : la boîte à outils de ton serveur`)
    .setDescription(config.devise)
    // La photo de profil du bot (celle mise sur le portail des développeurs)
    .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
    .addFields(
      {
        name: `${E('roles')} Accueil`,
        value:
          `${c('presentation')} : chaque membre publie sa fiche, avec son passeport dessiné.\n` +
          `${c('reglement')} : le règlement, avec un bouton pour l'accepter.\n` +
          `${c('roles')} : un panneau où chacun prend ou rend un rôle d'un clic.`,
      },
      {
        name: `${E('encart')} Annonces`,
        value:
          `${c('embed')} : un bel encart, écrit dans un formulaire. Clic droit dessus > Applications > **Modifier l'embed**.\n` +
          `${c('partenariat')} : la pub d'un partenaire, puis le remerciement.`,
      },
      {
        name: `${E('sondage')} Idées, sondages et tirages`,
        value:
          `${c('suggestion')} : une boîte à idées. Chaque idée a ses votes, son fil, et les doublons sont signalés.\n` +
          `${c('sondage')} : une question, des choix séparés par des virgules.\n` +
          `${c('tirage')} : parmi des noms, ou parmi ton salon vocal.\n` +
          `${c('giveaway')} : un cadeau à gagner, tirage à la fin du temps.\n` +
          'Clic droit sur un message > Applications > **Tirer au sort (réactions)**.',
      },
      {
        name: `${E('interdit')} Staff et sécurité`,
        value:
          `${c('ticket')} : un panneau de tickets, chaque demande dans un fil privé avec le staff.\n` +
          `${c('trap installer')} : un salon piège. Qui y écrit est banni aussitôt (bots de spam, comptes piratés).\n` +
          `${c('clear')} : supprime des messages. ${c('lock')} et ${c('unlock')} : ferme ou rouvre un salon. ${c('slowmode')} : le mode lent.`,
      },
      {
        name: `${E('image')} Images et fiches`,
        value:
          `${c('avatar')} : l'avatar et la bannière, en grand. ${c('membre')} et ${c('serveur')} : leur fiche.\n` +
          `${c('couleur')} : la fiche d'une couleur. ${c('qr')} : un QR code.\n` +
          'Clic droit sur un message > Applications > **Citation en image**.',
      },
      {
        name: `${E('de')} Jeu`,
        value: `${c('morpion')} : défie un membre, la partie se joue avec des boutons.`,
      },
    );
}

function boutonsAide(client) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("M'ajouter à un serveur").setEmoji(E('poulpi')).setURL(lienInvitation(client)),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Serveur d'aide").setURL(config.liens.aide),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Le studio GIF').setURL(config.liens.site),
    new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId('aide:vie').setLabel('Vie privée').setEmoji(E('cadenas')),
  );
}

const help = {
  data: new SlashCommandBuilder().setName('help').setDescription('📖・Ce que je sais faire, et comment m\'ajouter à ton serveur'),
  async execute(interaction) {
    await interaction.reply({ embeds: [embedAide(interaction.client)], components: [boutonsAide(interaction.client)], ...PRIVE });
  },
};

/* Le bouton « Vie privée » de /help : « aide:vie » */
async function viePrivee(interaction) {
  const embed = new EmbedBuilder()
    .setColor(config.couleur)
    .setTitle(`${E('cadenas')} Vie privée : je ne garde rien`)
    .setDescription(
      [
        '**Aucune base de données.** Je n\'écris rien sur un disque : ni ton pseudo, ni tes messages, ni les réglages de ton serveur.',
        '**Je ne lis pas ce que tu écris.** Discord ne me donne pas le contenu des messages. Je vois seulement qu\'un message vient d\'être posté, pour le salon piège, les commandes qu\'on m\'envoie, et ce que tu écris dans mes formulaires.',
        '**Tout tient dans Discord.** Le rôle d\'un bouton est inscrit dans le bouton, un sondage est gardé par Discord, un tirage lit les réactions du message, le piège est marqué dans le sujet du salon.',
        '**Présentations, idées, tickets.** Ce que tu écris dans un formulaire, je le publie aussitôt dans le salon (ou dans le fil privé du ticket), et je n\'en garde aucune copie : ce sont des messages de ton serveur, que Discord garde et que le staff peut supprimer.',
        '**En mémoire, le temps de travailler.** Une image demandée est fabriquée puis oubliée. La minuterie d\'un giveaway s\'efface si je redémarre : il se termine alors d\'un clic droit.',
        '**Ce que voit Discord.** Comme pour tout bot, Discord sait quelles commandes sont utilisées.',
      ].join('\n\n'),
    );
  await interaction.reply({ embeds: [embed], ...PRIVE });
}

module.exports = { commandes: [help], composants: { aide: viePrivee }, lienInvitation };
