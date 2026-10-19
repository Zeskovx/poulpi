// ───────────────────────────────────────────────────────────
//  poulpi.js — /poulpi : tout Poulpi au même endroit
//
//  Le 19/10/2026, Matteo : « je veux que mon bot serve à ajouter des
//  embeds qui servent, exemple les tickets, un embed suggestion, les
//  règles… et que tout soit configuré dans une commande optimisée et
//  simple à comprendre pour n'importe qui ».
//
//  UNE seule commande « / » : /poulpi. Elle ouvre, pour qui la lance et
//  lui seul, le tableau de bord du serveur :
//    · « Poser ici… » : tous les panneaux et encarts du bot. Celui qu'on
//      choisit est posé dans le salon où l'on se trouve. Quelques-uns
//      demandent d'abord un choix (les motifs des tickets, les rôles, le
//      rythme d'un rappel…) ou un formulaire (un sondage, un giveaway) ;
//    · « Régler… » : les réglages du serveur (commands/config.js), qui
//      s'ouvrent et se changent sur place ;
//    · des boutons : m'ajouter à un serveur, le serveur d'aide, la vie
//      privée, et tout remettre par défaut.
//
//  Chaque panneau garde son fichier (commands/tickets.js, rappel.js…) et
//  son fonctionnement : le tableau de bord lui passe les choix faits ici
//  comme s'ils venaient des options d'une commande (`avecOptions`).
//  Rien n'est gardé par le bot : un choix en cours tient dans le message
//  qu'on a sous les yeux.
// ───────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
  OAuth2Scopes,
} = require('discord.js');
const config = require('../config');
const Transcription = require('../utils/transcription');
const Motifs = require('../utils/ticket-motifs');
const Rappels = require('../utils/rappels');
const { E } = require('../utils/emojis');
const { encart } = require('../utils/encarts');
const { PERMISSIONS } = require('../utils/application');
const { PRIVE, refuser, remplacer, horsServeur, expliquer } = require('../utils/reponses');

// Les fichiers des panneaux : chargés au moment voulu (config.js charge ce fichier-ci)
const module_ = (nom) => require(`./${nom}`);

/* ═══════════ Les liens ═══════════ */

/** Le lien qui ajoute le bot à un serveur */
function lienInvitation(client) {
  return client.generateInvite({
    scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
    permissions: PERMISSIONS,
  });
}

/**
 * Une commande écrite de façon cliquable (« </poulpi:123> ») quand
 * Discord connaît son identifiant, sinon en simple texte.
 */
function mention(client, nom = 'poulpi') {
  const racine = nom.split(' ')[0];
  const connue = client?.application?.commands.cache.find((c) => c.name === racine && c.type === 1);
  return connue ? `</${nom}:${connue.id}>` : `\`/${nom}\``;
}

/* ═══════════ Ce que l'on peut poser ═══════════ */

/**
 * Le menu « Poser ici… », dans l'ordre. `icone` : une clé de utils/emojis.js.
 * Vingt-cinq au plus (la limite d'un menu Discord).
 */
const PANNEAUX = [
  { cle: 'panneau', nom: 'Panneau d\'aide', resume: 'Tickets, signalements, partenariats et idées : un seul panneau', icone: 'poulpi' },
  { cle: 'tickets', nom: 'Tickets', resume: 'Un salon privé entre un membre et l\'équipe', icone: 'ticket' },
  { cle: 'idees', nom: 'Boîte à idées', resume: 'Un bouton pour proposer une idée ; tout le monde vote', icone: 'idee' },
  { cle: 'reglement', nom: 'Règlement', resume: 'Les règles, et un bouton « J\'accepte » qui donne un rôle', icone: 'reglement' },
  { cle: 'roles', nom: 'Rôles à choisir', resume: 'Jusqu\'à cinq rôles que chacun prend d\'un clic', icone: 'roles' },
  { cle: 'signalement', nom: 'Signalement', resume: 'Un formulaire, et l\'équipe est prévenue', icone: 'alerte' },
  { cle: 'partenariat', nom: 'Partenariats', resume: 'Le règlement à accepter, puis un ticket privé', icone: 'partenaire' },
  { cle: 'presentation', nom: 'Présentations', resume: 'Chacun publie sa fiche, avec son passeport', icone: 'passeport' },
  { cle: 'annonce', nom: 'Annonce', resume: 'Une annonce avec sa bannière, écrite dans un formulaire', icone: 'encart' },
  { cle: 'encart', nom: 'Encart libre', resume: 'Un bel encart à ton nom, écrit dans un formulaire', icone: 'crayon' },
  { cle: 'sondage', nom: 'Sondage', resume: 'Une question, deux à quatre choix, on vote avec les réactions', icone: 'sondage' },
  { cle: 'giveaway', nom: 'Giveaway', resume: 'Un lot à gagner, tiré au sort tout seul à l\'heure dite', icone: 'cadeau' },
  { cle: 'rappel', nom: 'Rappel', resume: 'Un message qui revient tout seul (le bump de Disboard…)', icone: 'cloche' },
  { cle: 'rappels', nom: 'Voir les rappels', resume: 'Les rappels du serveur : les changer ou les enlever', icone: 'cloche' },
  { cle: 'piege', nom: 'Salon piège', resume: 'Anti-raid : qui écrit dans ce salon est banni', icone: 'miel' },
  { cle: 'piegeRetirer', nom: 'Retirer le salon piège', resume: 'Ce salon redevient un salon normal', icone: 'miel' },
  { cle: 'bienvenue', nom: 'Aperçu de la bienvenue', resume: 'Le message qu\'un nouveau membre recevra, ici, pour toi seul', icone: 'salut' },
];

/** Le menu « Poser ici… » du tableau de bord */
function menuPoser() {
  return new StringSelectMenuBuilder()
    .setCustomId('poulpi:poser')
    .setPlaceholder('Poser ici… (un panneau, un encart)')
    .addOptions(PANNEAUX.map((p) => ({ label: p.nom, value: p.cle, description: p.resume.slice(0, 100), emoji: E(p.icone) })));
}

/** Les boutons du bas : m'ajouter, le serveur d'aide, la vie privée */
function boutonsLiens(client) {
  return [
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("M'ajouter à un serveur").setEmoji(E('poulpi')).setURL(lienInvitation(client)),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Serveur d'aide").setURL(config.liens.aide),
    new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId('poulpi:vie').setLabel('Vie privée').setEmoji(E('cadenas')),
  ];
}

/**
 * Une interaction qui répond aux options d'une commande avec les choix faits dans le
 * tableau de bord : le fichier du panneau la lit comme s'il avait été lancé en « / ».
 */
function avecOptions(interaction, valeurs = {}) {
  const lire = (nom) => (valeurs[nom] === undefined ? null : valeurs[nom]);
  const options = {
    getString: lire,
    getInteger: lire,
    getNumber: lire,
    getRole: lire,
    getUser: lire,
    getMember: lire,
    getChannel: lire,
    getBoolean: lire,
    getSubcommand: () => null,
  };
  return new Proxy(interaction, {
    get(cible, cle) {
      if (cle === 'options') return options;
      const valeur = Reflect.get(cible, cle, cible);
      return typeof valeur === 'function' ? valeur.bind(cible) : valeur;
    },
    set(cible, cle, valeur) {
      return Reflect.set(cible, cle, valeur, cible);
    },
  });
}

/* ═══════════ Les étapes : un choix à faire avant de poser ═══════════ */

const retour = () => new ButtonBuilder().setCustomId('cfg:tout').setLabel('Retour').setEmoji(E('reglage')).setStyle(ButtonStyle.Secondary);
const rangee = (...composants) => new ActionRowBuilder().addComponents(...composants);

/** Une étape : un texte, ses menus, et le bouton qui ramène au tableau de bord */
const etape = (lignes, ...composants) => ({
  content: lignes.filter(Boolean).join('\n').slice(0, 2000),
  embeds: [],
  components: [...composants.map((c) => rangee(c)), rangee(retour())],
  allowedMentions: { parse: [] },
});

const ETAPES = {
  tickets: () => etape(
    [`${E('ticket')} **Tickets** : coche les motifs à proposer sur le panneau (un bouton par motif). Ferme le menu : le panneau est posé ici.`],
    new StringSelectMenuBuilder()
      .setCustomId('poulpi:tickets')
      .setPlaceholder('Les motifs du panneau')
      .setMinValues(1)
      .setMaxValues(Object.keys(Motifs.MOTIFS).length)
      .addOptions(Object.entries(Motifs.MOTIFS).map(([cle, m]) => ({ label: m.titre, value: cle, description: m.resume.slice(0, 100), emoji: E(m.icone), default: Motifs.PAR_DEFAUT.includes(cle) }))),
  ),
  roles: () => etape(
    [`${E('roles')} **Rôles à choisir** : choisis jusqu'à cinq rôles. Ferme le menu : le panneau est posé ici, un bouton par rôle.`],
    new RoleSelectMenuBuilder().setCustomId('poulpi:roles').setPlaceholder('Les rôles du panneau').setMinValues(1).setMaxValues(5),
  ),
  annonce: (role = '0') => etape(
    [
      `${E('encart')} **Annonce** : choisis sa bannière, puis écris-la dans le formulaire.`,
      role !== '0' ? `> ${E('cloche')} Le rôle <@&${role}> sera prévenu.` : '> Pour prévenir un rôle, choisis-le d\'abord dans le second menu.',
    ],
    new StringSelectMenuBuilder()
      .setCustomId(`poulpi:annonce:${role}`)
      .setPlaceholder('La bannière de l\'annonce')
      .addOptions(module_('annonce').BANNIERES.map(([cle, nom]) => ({ label: String(nom).slice(0, 100), value: cle }))),
    new RoleSelectMenuBuilder().setCustomId('poulpi:mention:annonce').setPlaceholder('Un rôle à prévenir (facultatif)').setMinValues(0).setMaxValues(1),
  ),
  encart: (role = '0') => etape(
    [
      `${E('crayon')} **Encart libre** : avec ou sans bannière en haut ? Puis écris-le dans le formulaire.`,
      role !== '0' ? `> ${E('cloche')} Le rôle <@&${role}> sera prévenu.` : '> Pour prévenir un rôle, choisis-le d\'abord dans le second menu.',
    ],
    new StringSelectMenuBuilder()
      .setCustomId(`poulpi:encart:${role}`)
      .setPlaceholder('Avec ou sans bannière')
      .addOptions(
        { label: 'Avec la bannière du serveur', value: 'nom', emoji: E('image') },
        { label: 'Sans bannière', value: 'sans', emoji: E('encart') },
      ),
    new RoleSelectMenuBuilder().setCustomId('poulpi:mention:encart').setPlaceholder('Un rôle à prévenir (facultatif)').setMinValues(0).setMaxValues(1),
  ),
  rappel: () => etape(
    [`${E('cloche')} **Rappel** : toutes les combien d'heures doit-il revenir dans ce salon ? (2 h pour le bump de Disboard)`],
    new StringSelectMenuBuilder()
      .setCustomId('poulpi:rappel')
      .setPlaceholder('Le rythme du rappel')
      .addOptions([1, 2, 3, 4, 6, 8, 12, 24, 48, 72, 168]
        .filter((h) => h <= Rappels.HEURES_MAX)
        .map((h) => ({ label: h < 24 ? `Toutes les ${h} h` : h === 24 ? 'Tous les jours' : h === 168 ? 'Toutes les semaines' : `Tous les ${h / 24} jours`, value: String(h) }))),
  ),
  rappelRole: (heures) => ({
    content: `${E('cloche')} **Rappel toutes les ${heures} h** : un rôle à prévenir à chaque rappel ? Choisis-le, ou continue sans.`,
    embeds: [],
    components: [
      rangee(new RoleSelectMenuBuilder().setCustomId(`poulpi:rappelrole:${heures}`).setPlaceholder('Le rôle à prévenir').setMinValues(1).setMaxValues(1)),
      rangee(new ButtonBuilder().setCustomId(`poulpi:rappelsans:${heures}`).setLabel('Continuer sans rôle').setStyle(ButtonStyle.Primary), retour()),
    ],
    allowedMentions: { parse: [] },
  }),
};

/** Les formulaires du sondage et du giveaway */
const champ = (id, label, { long = false, requis = true, max = 200, valeur = '' } = {}) => {
  const c = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(requis).setMaxLength(max);
  if (valeur) c.setValue(valeur);
  return new ActionRowBuilder().addComponents(c);
};
const FORMULAIRES = {
  sondage: () => new ModalBuilder().setCustomId('poulpi:f:sondage').setTitle('Nouveau sondage').addComponents(
    champ('question', 'La question', { max: 200 }),
    champ('choix1', 'Premier choix', { max: 80 }),
    champ('choix2', 'Deuxième choix', { max: 80 }),
    champ('choix3', 'Troisième choix (facultatif)', { max: 80, requis: false }),
    champ('choix4', 'Quatrième choix (facultatif)', { max: 80, requis: false }),
  ),
  giveaway: () => new ModalBuilder().setCustomId('poulpi:f:giveaway').setTitle('Nouveau giveaway').addComponents(
    champ('prix', 'Le lot à gagner', { max: 200 }),
    champ('duree', 'Dans combien de temps on tire : 30m, 2h, 1j', { max: 10, valeur: '1j' }),
    champ('gagnants', 'Combien de gagnants (1 à 20)', { max: 2, valeur: '1' }),
  ),
};

/* ═══════════ /poulpi ═══════════ */

const data = new SlashCommandBuilder()
  .setName('poulpi')
  .setDescription('🐙・Tout Poulpi ici : poser un panneau (tickets, règlement, idées…) et régler ton serveur')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

/** Le tableau de bord : celui des réglages (commands/config.js), avec le menu « Poser ici… » */
const tableau = (interaction) => module_('config').tout(interaction.reglages, interaction.guild);

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await refuser(interaction, 'Il te faut « Gérer le serveur » pour ouvrir le tableau de bord de Poulpi.');
    return;
  }
  await interaction.reply({ ...tableau(interaction), ...PRIVE });
}

/* ═══════════ Le menu « Poser ici… » et les étapes ═══════════ */

/** Ce qui se passe quand on choisit un panneau dans le menu */
async function poser(interaction, cle) {
  const i = interaction;
  switch (cle) {
    case 'panneau': return module_('panel').execute(i);
    case 'idees': return module_('panel').poserServices(i, ['suggestions']);
    case 'reglement': return module_('reglement').execute(i);
    case 'signalement': return module_('signalement').execute(i);
    case 'partenariat': return module_('partenariat').execute(i);
    case 'presentation': return module_('presentation').execute(i);
    case 'bienvenue': return module_('bienvenue').execute(i);
    case 'rappels': return module_('rappel').execute(avecOptions(i, { action: 'voir' }));
    case 'piege': return module_('piege').execute(avecOptions(i, { action: 'installer' }));
    case 'piegeRetirer': return module_('piege').execute(avecOptions(i, { action: 'retirer' }));
    case 'sondage': return i.showModal(FORMULAIRES.sondage());
    case 'giveaway': return i.showModal(FORMULAIRES.giveaway());
    case 'tickets':
    case 'roles':
    case 'annonce':
    case 'encart':
    case 'rappel':
      return remplacer(i, ETAPES[cle]());
    default:
      return refuser(i, "Ce choix n'existe plus. Rouvre le tableau de bord avec /poulpi.");
  }
}

/** Le nombre de gagnants écrit dans le formulaire, entre 1 et 20 */
const nombre = (texte, min, max, sinon) => {
  const n = Number.parseInt(String(texte || '').trim(), 10);
  return Number.isInteger(n) && n >= min && n <= max ? n : sinon;
};

/* Tous les menus, boutons et formulaires du tableau de bord : « poulpi:<action>:<…> » */
async function aiguiller(interaction, [action, quoi]) {
  if (horsServeur(interaction)) return;
  const i = interaction;
  if (action === 'vie') return viePrivee(i);
  if (!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    return refuser(i, 'Il te faut « Gérer le serveur » pour utiliser le tableau de bord de Poulpi.');
  }
  try {
    if (action === 'poser') return await poser(i, i.values?.[0]);
    if (action === 'tickets') return await module_('tickets').execute(avecOptions(i, { motifs: (i.values || []).join(',') }));
    if (action === 'roles') {
      const valeurs = {};
      (i.values || []).slice(0, 5).forEach((id, n) => { valeurs[`role${n + 1}`] = i.guild.roles.cache.get(id) || null; });
      return await module_('roles').execute(avecOptions(i, valeurs));
    }
    // Le rôle à prévenir d'une annonce ou d'un encart : écrit dans le menu de l'étape
    if (action === 'mention' && (quoi === 'annonce' || quoi === 'encart')) return await remplacer(i, ETAPES[quoi](i.values?.[0] || '0'));
    if (action === 'annonce' || action === 'encart') {
      const role = quoi && quoi !== '0' ? i.guild.roles.cache.get(quoi) || null : null;
      const fichier = action === 'annonce' ? 'annonce' : 'embed';
      return await module_(fichier).execute(avecOptions(i, { banniere: i.values?.[0] || null, mention: role }));
    }
    if (action === 'rappel') return await remplacer(i, ETAPES.rappelRole(Number(i.values?.[0]) || 2));
    if (action === 'rappelrole' || action === 'rappelsans') {
      const role = action === 'rappelrole' ? i.guild.roles.cache.get(i.values?.[0]) || null : null;
      return await module_('rappel').execute(avecOptions(i, { heures: Number(quoi) || 2, role }));
    }
    if (action === 'f' && quoi === 'sondage') {
      const champs = (nom) => i.fields.getTextInputValue(nom) || null;
      return await module_('sondage').execute(avecOptions(i, {
        question: champs('question'), choix1: champs('choix1'), choix2: champs('choix2'), choix3: champs('choix3'), choix4: champs('choix4'),
      }));
    }
    if (action === 'f' && quoi === 'giveaway') {
      return await module_('giveaway').execute(avecOptions(i, {
        prix: i.fields.getTextInputValue('prix'),
        duree: i.fields.getTextInputValue('duree'),
        gagnants: nombre(i.fields.getTextInputValue('gagnants'), 1, 20, 1),
      }));
    }
    return await refuser(i, "Ce bouton n'est plus pris en charge. Rouvre le tableau de bord avec /poulpi.");
  } catch (e) {
    return refuser(i, expliquer(e, "Ça n'a pas marché. Réessaie dans un instant."));
  }
}

/* ═══════════ La vie privée ═══════════ */

async function viePrivee(interaction) {
  const embed = encart(interaction.reglages)
    .setTitle(`${E('cadenas')} Vie privée : rien sur les membres`)
    .setDescription(
      [
        '**Aucune donnée de membre.** Je ne garde ni ton pseudo, ni tes messages, ni niveaux, ni profils, ni historique de tickets ou de signalements.',
        '**Les réglages du serveur, et c\'est tout.** Ce que les admins choisissent dans `/poulpi` (salons, rôles, couleurs, textes du règlement, de la pub et des rappels) est rangé sous l\'identifiant du serveur. Le bouton « Tout remettre par défaut » de `/poulpi` efface tout, et tout disparaît aussi quand je quitte le serveur.',
        '**Je ne lis pas ce que tu écris.** Je ne reçois pas le contenu des messages du serveur. Je vois seulement ce qu\'on me demande dans `/poulpi`, ce que tu écris dans mes formulaires, qu\'un message vient d\'être posté (pour le salon piège, et pour repérer le bump de Disboard qui relance un rappel) et qu\'un membre arrive (pour lui souhaiter la bienvenue). Une seule exception : la transcription d\'un ticket, expliquée juste en dessous.',
        '**Tickets et signalements.** Un ticket est un salon de ton serveur, supprimé à sa fermeture. Un signalement est un message posté dans le salon de l\'équipe. Je n\'en garde aucune copie.',
        `**Transcription des tickets.** L'équipe d'un serveur peut me demander une transcription : je relis alors le ticket au moment de sa fermeture, lui seul, et j'en remets le texte à l'équipe dans son salon des logs. Le ticket le dit dès son ouverture. Moi, je n'en garde rien. ${Transcription.active(interaction.guild, interaction.reglages) ? 'Sur ce serveur : **activée**.' : 'Sur ce serveur : **désactivée**.'}`,
        '**Giveaways.** Le temps d\'un giveaway, je note où se trouve son annonce (salon, message, heure de fin) pour le terminer à l\'heure même si je redémarre. Les participants, eux, sont les réactions de l\'annonce : c\'est Discord qui les garde.',
        '**Ce que voit Discord.** Comme pour tout bot, Discord sait quelles commandes sont utilisées.',
      ].join('\n\n'),
    );
  await interaction.reply({ embeds: [embed], ...PRIVE });
}

module.exports = {
  commandes: [{ data, execute, categorie: 'Poulpi' }],
  // « aide » : le bouton « Vie privée » des anciens messages de /help
  composants: { poulpi: aiguiller, aide: viePrivee },
  PANNEAUX,
  menuPoser,
  boutonsLiens,
  avecOptions,
  lienInvitation,
  mention,
};
