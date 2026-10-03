// ─────────────────────────────────────────────────────────────
//  aide.js — /aide et /confidentialite
//
//  /aide montre ce que le bot sait faire, avec les liens pour l'inviter
//  et pour demander de l'aide. /confidentialite dit ce qu'il garde : rien.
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
 * Une commande écrite de façon cliquable (« </roles panneau:123> ») quand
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
        name: `${E('roles')} Rôles à boutons`,
        value: `${c('roles panneau')} : un panneau où chacun prend ou rend un rôle d'un clic (boutons ou menu).`,
      },
      {
        name: `${E('encart')} Embeds et annonces`,
        value:
          `${c('embed creer')} : un bel encart, écrit dans un formulaire.\n` +
          `${c('embed bouton')} : ajoute un bouton-lien sous un encart.\n` +
          'Clic droit sur un encart > Applications > **Modifier l\'embed**.',
      },
      {
        name: `${E('sondage')} Sondages et tirages`,
        value:
          `${c('sondage')} : un sondage Discord, jusqu'à 10 choix.\n` +
          `${c('tirage liste')} et ${c('tirage vocal')} : un tirage au sort dans une liste ou dans un salon vocal.\n` +
          `${c('giveaway')} : un cadeau à gagner, tirage à la fin du temps.\n` +
          'Clic droit sur un message > Applications > **Tirer au sort (réactions)**.',
      },
      {
        name: `${E('image')} Images`,
        value:
          `${c('avatar')}, ${c('banniere')}, ${c('icone')}, ${c('emoji')} : en grand, avec les liens.\n` +
          `${c('couleur')} : la fiche d'une couleur. ${c('qr')} : un QR code.\n` +
          'Clic droit sur un message > Applications > **Citation en image**.',
      },
      {
        name: `${E('cadenas')} Vie privée`,
        value: `Je ne garde aucune donnée et je ne lis pas les messages de tes salons. Détail : ${c('confidentialite')}.`,
      },
    );
}

function boutonsAide(client) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("M'ajouter à un serveur").setEmoji(E('poulpi')).setURL(lienInvitation(client)),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Serveur d'aide").setURL(config.liens.aide),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Le studio GIF').setURL(config.liens.site),
  );
}

const aide = {
  data: new SlashCommandBuilder().setName('aide').setDescription('Ce que je sais faire, et comment m\'ajouter à ton serveur'),
  async execute(interaction) {
    await interaction.reply({ embeds: [embedAide(interaction.client)], components: [boutonsAide(interaction.client)], ...PRIVE });
  },
};

const confidentialite = {
  data: new SlashCommandBuilder().setName('confidentialite').setDescription('Ce que je garde sur toi et sur ton serveur : rien'),
  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(config.couleur)
      .setTitle(`${E('cadenas')} Vie privée : je ne garde rien`)
      .setDescription(
        [
          '**Aucune base de données.** Je n\'écris rien sur un disque : ni ton pseudo, ni tes messages, ni les réglages de ton serveur.',
          '**Je ne lis pas les salons.** Je ne reçois que les commandes qu\'on m\'envoie et les boutons sur lesquels on clique.',
          '**Tout tient dans Discord.** Le rôle d\'un bouton est inscrit dans le bouton, un sondage est gardé par Discord, un tirage lit les réactions du message.',
          '**En mémoire, le temps de travailler.** Une image demandée est fabriquée puis oubliée. La minuterie d\'un giveaway s\'efface si je redémarre : il se termine alors d\'un clic droit.',
          '**Ce que voit Discord.** Comme pour tout bot, Discord sait quelles commandes sont utilisées.',
        ].join('\n\n'),
      );
    await interaction.reply({ embeds: [embed], ...PRIVE });
  },
};

module.exports = { commandes: [aide, confidentialite], lienInvitation };
