// ─────────────────────────────────────────────────────────────
//  support.js — /installer-support : le serveur de support de Poulpi
//
//  /installer-support   construit le serveur de support : ses rôles, ses
//                       catégories et ses salons (utils/support.js), puis
//                       règle Poulpi pour ce serveur et pose ses panneaux.
//
//  Cette commande est RÉSERVÉE : elle n'est déclarée que sur le serveur de
//  support (config.support.serveur), et refuse de tourner ailleurs. Aucun
//  autre serveur ne la voit.
//
//  Elle montre d'abord, à l'admin seul, ce qu'elle va faire, et n'agit
//  qu'après un clic sur « Construire le serveur ». Construire ne supprime
//  jamais rien : les salons d'avant sont rangés dans « Archives » (ou
//  laissés où ils sont), et un salon ou un rôle déjà en place est repris
//  tel quel. Elle peut donc être relancée : elle complète ce qui manque.
//
//  Son action « Faire le ménage » montre ce qui reste du serveur d'avant,
//  avec un bouton par geste : ranger les rôles gardés (nom, couleur,
//  ordre), supprimer les rôles qui ne servent plus, supprimer les salons
//  archivés, retirer des bots. Les suppressions sont définitives : seul
//  le propriétaire du serveur peut les lancer, la liste complète jointe
//  en fichier, et chacune redemande un « Oui » avant de partir.
//
//  Deux autres actions (4.5) : « Refaire les panneaux » redessine sur
//  place chaque panneau du serveur (nouvelles bannières, nouveaux
//  textes), et « Sécuriser le serveur » règle ce que Discord sait faire
//  lui-même (vérification, AutoMod, permissions de @everyone) puis pose
//  le salon piège. Ni l'une ni l'autre ne supprime quoi que ce soit.
//
//  Les panneaux posés sont ceux des autres systèmes (règlement, rôles,
//  tickets, idées, signalement, partenariats) : chaque bouton est traité
//  par son propre fichier. Seules les questions fréquentes sont d'ici.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  AttachmentBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const config = require('../config');
const Support = require('../utils/support');
const Reglages = require('../utils/reglages');
const Habillage = require('../utils/habillage');
const Reglement = require('./reglement');
const Partenariat = require('./partenariat');
const Piege = require('../utils/piege');
const PanneauPiege = require('./piege');
const { E } = require('../utils/emojis');
const { encart, contenu } = require('../utils/encarts');
const { PRIVE, patienterEnPrive, accuserLeClic, direEnPrive, remplacer, refuser, horsServeur, expliquer } = require('../utils/reponses');

const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart
const DERNIERS = 20; // un salon qui porte déjà un message du bot parmi ses derniers n'est pas regarni

/* ─────────── Les textes du serveur ─────────── */

const TEXTES = {
  reglementTitre: 'Règlement',
  reglement: ({ aide, idees, partenariats, membre }) => [
    '> Bienvenue sur le serveur de **Poulpi**, le bot qui pose les panneaux de ton serveur Discord.',
    VIDE,
    "**1. Le respect d'abord**",
    "> Pas d'insulte, de harcèlement ni de propos haineux. On s'entraide, on ne se moque pas.",
    VIDE,
    '**2. Ni pub ni spam**',
    `> Aucune pub sans l'accord de l'équipe, en salon comme en message privé. Pour un partenariat : <#${partenariats}>.`,
    VIDE,
    '**3. Le bon endroit**',
    `> Une question ou un bug : ouvre un ticket dans <#${aide}>. Une idée : propose-la au même endroit, elle sera publiée dans <#${idees}>.`,
    VIDE,
    '**4. Ta sécurité**',
    "> Ne donne jamais le jeton d'un bot, un mot de passe ou une information personnelle. L'équipe ne te les demandera jamais.",
    VIDE,
    '**5. Les règles de Discord**',
    "> Les Conditions d'utilisation et la Charte de la communauté de Discord s'appliquent ici.",
    VIDE,
    `> En cliquant sur **J'accepte le règlement**, tu reçois le rôle <@&${membre}> et tu peux écrire.`,
  ].join('\n'),
  bienvenue: ({ reglement, aide }) => [
    '## 👋 Bienvenue !',
    '> Salut {user}, te voilà sur le serveur de **Poulpi**. Tu es notre {count}e membre.',
    `> Lis le règlement dans <#${reglement}> pour pouvoir écrire.`,
    `> Une question sur le bot ? Tout part de <#${aide}>.`,
  ].join('\n'),
  partenariatReglement: [
    '**Pour un partenariat avec Poulpi**',
    "> **1.** Ton serveur ou ton projet respecte les Conditions d'utilisation de Discord.",
    '> **2.** Aucun contenu haineux, illégal ou réservé aux adultes.',
    '> **3.** Notre pub est publiée chez toi dans un salon visible, et elle y reste.',
    '> **4.** Un partenariat retiré de ton côté est retiré du nôtre.',
  ].join('\n'),
  // La pub du serveur. Ses liens viennent à la fin, tous visibles : d'abord l'invitation du serveur,
  // puis le lien du bot (Discord affiche sa carte « Ajouter l'application »), et tout en bas l'adresse
  // de la bannière, que Discord montre en image sous la pub.
  partenariatPub: [
    '## 🛟 Poulpi : le bot, et son serveur',
    '**La boîte à outils gratuite de ton serveur Discord, et l\'équipe qui t\'aide à l\'installer.**',
    '',
    '**Ce que fait Poulpi**',
    '> 🧰 Une seule commande, `/poulpi`, pour tout poser et tout régler',
    '> 🎫 Des tickets à motifs, numérotés',
    '> 🧩 Un seul panneau pour les tickets, les signalements, les partenariats et les idées',
    '> 🖼️ Des bannières dessinées au trait, au nom et à la couleur de ton serveur',
    '> 🎁 Règlement, rôles à boutons, bienvenue, annonces, sondages, giveaways',
    '> 🛡️ Un salon piège contre les raids',
    '',
    '**Sur son serveur**',
    '> 💬 De l\'aide pour l\'installer et le régler, par ticket ou en aide rapide',
    '> 📚 Des tutoriels pas à pas',
    '> 🧪 La bêta : les nouveautés avant tout le monde',
    '> 💡 Tes idées, publiées et soumises au vote',
    '',
    'Il ne garde aucune donnée sur les membres : seulement les réglages de ton serveur.',
    '',
    ...(config.support?.invitation ? ['**Rejoins le serveur**', config.support.invitation] : []),
    ...(config.support?.bot ? ['**Ajoute le bot**', `https://discord.com/oauth2/authorize?client_id=${config.support.bot}`] : []),
    ...(config.support?.banniere ? [config.support.banniere] : []),
  ].join('\n'),
};

/**
 * À quoi se reconnaît la pub posée par les versions d'avant (le même début de texte) : elle est
 * alors remplacée par la nouvelle. Une pub écrite par le serveur n'est jamais touchée.
 */
const PUB_DU_BOT = /^## (?:🐙|🛟) Poulpi(?: : le bot, et son serveur)?\n\*\*La boîte à outils /;
const pubAncienne = (pub) => !pub || (PUB_DU_BOT.test(pub) && pub !== TEXTES.partenariatPub);

/**
 * Les questions fréquentes. `r` reçoit les salons du serveur ({ aide }) pour y renvoyer.
 * Une question fait 100 signes au plus : c'est la ligne d'un menu.
 */
const FAQ = [
  {
    q: 'Comment ajouter Poulpi à mon serveur ?',
    r: () => "Tape `/poulpi`, puis clique sur **M'ajouter à un serveur**. Tu peux aussi ouvrir son profil et cliquer sur **Ajouter l'application**.\nIl te faut la permission « Gérer le serveur » sur le serveur choisi.",
  },
  {
    q: 'Comment le régler ?',
    r: () => 'Avec `/poulpi`, la seule commande de Poulpi : elle ouvre ton tableau de bord, pour toi seul.\nLe menu « Régler… » ouvre la fiche d\'un réglage (couleur, bienvenue, tickets, signalement, partenariats, règlement, images) : tout s\'y change sur place avec des menus et des boutons.\nRien n\'est obligatoire : sans réglage, chaque panneau a sa valeur par défaut.',
  },
  {
    q: 'Poulpi ne répond pas',
    r: ({ aide }) => `Vérifie trois choses :\n> **1.** il est en ligne ;\n> **2.** dans ce salon, il a « Voir le salon », « Envoyer des messages » et « Intégrer des liens » ;\n> **3.** tu as « Gérer le serveur » : c'est ce qu'il faut pour ouvrir \`/poulpi\`.\nSi ça continue, ouvre un ticket **Bug** ${aide ? `dans <#${aide}>` : 'sur ce serveur'}.`,
  },
  {
    q: 'Les bannières ne s\'affichent pas',
    r: () => 'Il faut à Poulpi la permission « Joindre des fichiers » dans le salon.\n`/poulpi` (réglage « Images des encarts ») choisit ensuite : les bannières et le trait, le trait seul, ou aucune image.',
  },
  {
    q: 'Comment marchent les tickets ?',
    r: () => 'Dans `/poulpi`, « Poser ici… » > Tickets : tu coches les motifs, et le panneau est posé avec un bouton par motif.\nUn membre clique, répond au formulaire, et un salon privé numéroté s\'ouvre entre lui et l\'équipe. Fermé, il est supprimé.\n`/poulpi` (réglage « Tickets ») règle le rôle de l\'équipe, la catégorie, et la transcription : si tu la demandes, le texte du ticket est joint à ton salon des logs à la fermeture (le membre en est prévenu).',
  },
  {
    q: 'Un seul panneau pour tout, c\'est possible ?',
    r: () => 'Oui : dans `/poulpi`, « Poser ici… » > Panneau d\'aide. Tu coches ce qu\'il propose (tickets, signalement, partenariat, idées) et Poulpi le pose, avec un bouton par service.',
  },
  {
    q: 'À quoi sert le salon piège ?',
    r: () => 'Dans `/poulpi`, « Poser ici… » > Salon piège transforme le salon où tu es en piège contre les raids : tout compte qui y écrit est banni.\nLes robots de spam écrivent partout : ils tombent dedans. Un panneau prévient les membres de ne jamais y écrire.',
  },
  {
    q: 'Quelles données Poulpi garde-t-il ?',
    r: () => 'Aucune donnée de membre : ni messages, ni niveaux, ni profils, ni historique de tickets ou de signalements.\nIl garde seulement les réglages de chaque serveur. Le détail : https://gifnelio.netlify.app/poulpi-confidentialite',
  },
  {
    q: 'Poulpi est-il gratuit ?',
    r: () => 'Oui, entièrement.',
  },
  {
    q: 'Comment proposer une idée ou signaler un bug ?',
    r: ({ aide }) => `Ici même${aide ? `, dans <#${aide}>` : ''} : un bouton pour une idée (elle est publiée, et tout le monde vote), un autre pour un bug (un ticket privé s'ouvre avec l'équipe).`,
  },
];

/* ─────────── Les panneaux propres au serveur ─────────── */

/** Le panneau du support : une question, un bug, une idée, un signalement. Chaque bouton est celui de son système. */
function panneauSupport(reglages, { idees, faq } = {}) {
  const embed = encart(reglages).setDescription(
    [
      `## ${E('bouee')} Besoin d'aide avec Poulpi ?`,
      "> Choisis ce qui correspond à ta demande : tout part d'ici.",
      VIDE,
      `${E('question')} **Une question**`,
      "> Tu ne sais pas comment régler ou utiliser Poulpi : un salon privé s'ouvre entre toi et l'équipe.",
      VIDE,
      `${E('insecte')} **Un bug**`,
      '> Quelque chose ne marche pas comme prévu : dis-nous quelle commande, et ce qui se passe.',
      VIDE,
      `${E('idee')} **Une idée**`,
      `> Une fonction qui te manque ? Elle est publiée${idees ? ` dans <#${idees}>` : ''}, et tout le monde vote.`,
      VIDE,
      `${E('alerte')} **Signaler un membre**`,
      "> Un comportement qui pose problème : c'est entre toi et l'équipe, personne d'autre ne le voit.",
      VIDE,
      `${E('loupe')} **Bon à savoir**`,
      `> Regarde d'abord ${faq ? `<#${faq}>` : 'les questions fréquentes'} : la réponse y est peut-être déjà.`,
      `> Un seul ticket à la fois, et un peu de patience : l'équipe est bénévole. ${E('coeur')}`,
    ].join('\n'),
  );
  const rangee = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket:o:question').setLabel('Une question').setEmoji(E('question')).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ticket:o:bug').setLabel('Un bug').setEmoji(E('insecte')).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('suggestion:h').setLabel('Une idée').setEmoji(E('idee')).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('sig:o').setLabel('Signaler un membre').setEmoji(E('alerte')).setStyle(ButtonStyle.Danger),
  );
  return { embeds: [embed], components: [rangee] };
}

/** Le nom d'un rôle sans ses émojis classiques : sur un bouton, l'émoji dessiné du bot suffit */
const sansClassiques = (nom) => String(nom || '')
  .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\p{Variation_Selector}\p{Cf}\p{Me}]/gu, '')
  .replace(/\s+/g, ' ')
  .trim();

/** Les rôles de notification : un clic prend le rôle, un second le rend (boutons de /roles-menu) */
function panneauNotifications(reglages, roles) {
  const lignes = [
    [roles.annonces, 'les nouvelles de Poulpi et de son serveur', 'encart'],
    [roles.maj, 'chaque nouvelle version, dès sa sortie', 'fusee'],
    [roles.statut, 'les pannes de Poulpi et ses retours à la normale', 'ok'],
    [roles.giveaways, 'les giveaways du serveur', 'cadeau'],
    [roles.testeur, 'la catégorie Bêta : les nouveautés avant tout le monde', 'eprouvette'],
  ].filter(([role]) => role); // cinq au plus : une rangée de boutons
  const embed = encart(reglages)
    .setTitle('Choisis tes notifications')
    .setDescription(`${E('cloche')} Clique sur un bouton pour prendre le rôle. Clique de nouveau pour le rendre.\n\n${lignes.map(([role, quoi, icone]) => `${E(icone)} <@&${role.id}> : ${quoi}`).join('\n')}`);
  const rangee = new ActionRowBuilder().addComponents(
    lignes.map(([role, , icone]) => new ButtonBuilder().setCustomId(`role:p:${role.id}`).setLabel((sansClassiques(role.name) || role.name).slice(0, 80)).setEmoji(E(icone)).setStyle(ButtonStyle.Secondary)),
  );
  return { embeds: [embed], components: [rangee] };
}

/** Les questions fréquentes : la liste, et un menu. La réponse s'affiche pour celui qui choisit, lui seul. */
function panneauFaq(reglages) {
  const embed = encart(reglages).setDescription(
    [
      `## ${E('question')} Questions fréquentes`,
      '> Choisis une question dans le menu : la réponse s\'affiche pour toi seul.',
      VIDE,
      ...FAQ.map((entree) => `> ${entree.q}`),
    ].join('\n'),
  );
  const menu = new StringSelectMenuBuilder()
    .setCustomId('faq:c')
    .setPlaceholder('Choisis une question')
    .addOptions(FAQ.map((entree, n) => ({ label: entree.q.slice(0, 100), value: String(n) })));
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] };
}

/* Le menu des questions fréquentes : « faq:c » */
async function repondre(interaction) {
  const entree = FAQ[Number(interaction.values?.[0])];
  if (!entree) {
    await refuser(interaction, "Cette question n'existe plus.");
    return;
  }
  const aide = interaction.guild ? Support.salonDuPlan(interaction.guild, 'aide')?.id : null;
  await direEnPrive(interaction, {
    embeds: [encart(interaction.reglages).setDescription(`## ${E('question')} ${entree.q}\n${entree.r({ aide })}`.slice(0, 4000))],
  });
}

/* ═══════════ /installer-support ═══════════ */
const data = new SlashCommandBuilder()
  .setName('installer-support')
  .setDescription('🧰・Construit le serveur de support de Poulpi : rôles, salons, réglages et panneaux')
  // Pas de « setDMPermission » : il ne vaut que pour les commandes de tous les serveurs
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption((o) => o
    .setName('action')
    .setDescription('Ce que je fais (sans rien choisir : construire ou compléter le serveur)')
    .addChoices(
      { name: 'Construire ou compléter le serveur', value: 'construire' },
      { name: 'Faire le ménage : rôles, archives, bots', value: 'menage' },
      { name: 'Refaire les panneaux : nouvelles bannières, nouveaux textes', value: 'panneaux' },
      { name: 'Sécuriser le serveur : vérification, AutoMod, salon piège', value: 'securite' },
    ))
  .addStringOption((o) => o
    .setName('anciens')
    .setDescription("Les salons d'avant (sans rien choisir : rangés dans « Archives », cachés)")
    .addChoices({ name: 'Les ranger dans « Archives », cachés', value: 'ranger' }, { name: 'Les laisser où ils sont', value: 'laisser' }));

/** Ce qui empêche d'installer ('' si tout va bien) */
function empechement(interaction) {
  if (!Support.estLeSupport(interaction.guildId)) return 'Cette commande ne sert que sur le serveur de support de Poulpi.';
  if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) return 'Il te faut la permission « Administrateur » pour reconstruire ce serveur.';
  // Discord ne laisse un bot écrire, dans les permissions d'un salon, que celles qu'il a lui-même :
  // pour fermer un vocal ou réserver un salon aux membres, il lui faut donc tout, le temps d'installer
  if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.Administrator)) {
    return "Donne-moi « Administrateur » le temps de l'installation (Paramètres du serveur > Rôles > mon rôle) : sans lui, Discord ne me laisse pas écrire toutes les permissions des salons. Tu pourras le retirer ensuite : je garde ce qu'il me faut dans mes salons.";
  }
  return '';
}

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const probleme = empechement(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  if (interaction.options.getString('action') === 'menage') {
    // Chercher les bots demande plusieurs allers-retours avec Discord : la réponse est mise en attente
    await patienterEnPrive(interaction);
    await direEnPrive(interaction, await apercuDuMenage(interaction.guild));
    return;
  }
  if (interaction.options.getString('action') === 'panneaux') {
    const texte = [
      `${E('boucle')} **Refaire les panneaux du serveur**`,
      '> Je redessine chaque panneau avec les nouvelles bannières et les nouveaux textes : règlement, notifications, questions fréquentes, liens utiles, statut, support, aide rapide, tutoriels, bugs connus, partenariats, annonces, mises à jour, commandes, vos-serveurs, la bêta et les salons de l\'équipe.',
      '> Un panneau déjà posé est modifié sur place : ses boutons restent les mêmes. S\'il manque, il est posé.',
      `${E('cadenas')} Je ne supprime rien, et je ne touche à aucun autre message.`,
    ].join('\n');
    const bouton = new ButtonBuilder().setCustomId('support:panneaux').setLabel('Refaire les panneaux').setEmoji(E('boucle')).setStyle(ButtonStyle.Primary);
    await interaction.reply({ content: texte, components: [new ActionRowBuilder().addComponents(bouton)], allowedMentions: { parse: [] }, ...PRIVE });
    return;
  }
  if (interaction.options.getString('action') === 'securite') {
    const texte = [
      `${E('bouclier')} **Sécuriser le serveur**`,
      '> **Discord** : niveau de vérification « moyen » (un compte vérifié depuis cinq minutes pour écrire), et le filtre des images pour tous les membres.',
      '> **AutoMod** : quatre règles (mentions en masse, spam, contenus choquants, arnaques et liens d\'invitation). C\'est Discord qui bloque ; l\'équipe n\'est pas concernée, les alertes arrivent dans les logs.',
      '> **@everyone** : plus aucune permission de gestion, plus de mention @everyone ni @here.',
      `> **Salon piège** : créé tout en haut du serveur. Qui y écrit est banni : les robots de spam écrivent partout.`,
      `${E('cadenas')} Je ne supprime rien, et je ne lis toujours aucun message.`,
    ].join('\n');
    const bouton = new ButtonBuilder().setCustomId('support:securite').setLabel('Sécuriser le serveur').setEmoji(E('bouclier')).setStyle(ButtonStyle.Primary);
    await interaction.reply({ content: texte, components: [new ActionRowBuilder().addComponents(bouton)], allowedMentions: { parse: [] }, ...PRIVE });
    return;
  }
  const mode = interaction.options.getString('anciens') === 'laisser' ? 'laisser' : 'ranger';
  const a = Support.apercu(interaction.guild);
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const aCreer = [a.roles && pluriel(a.roles, 'rôle'), a.categories && pluriel(a.categories, 'catégorie'), a.salons && pluriel(a.salons, 'salon')].filter(Boolean);
  const lignes = [
    `${E('outils')} **Le serveur de support de Poulpi**`,
    aCreer.length ? `> Je vais créer ${aCreer.join(', ')}. Ce qui porte déjà le bon nom est repris tel quel.` : '> Les rôles et les salons sont déjà là : je complète seulement ce qui manque.',
    '> Je règle ensuite Poulpi pour ce serveur (bienvenue, règlement, tickets, idées, signalement, partenariats, logs) et je pose ses panneaux.',
    a.anciens
      ? (mode === 'ranger'
        ? `> Les ${pluriel(a.anciens, 'salon')} d'avant vont dans « Archives » : cachés des membres, leurs messages gardés.`
        : `> Les ${pluriel(a.anciens, 'salon')} d'avant restent où ils sont.`)
      : '',
    `${E('cadenas')} Je ne supprime rien : ni salon, ni rôle, ni message.`,
  ];
  const bouton = new ButtonBuilder().setCustomId(`support:go:${mode}`).setLabel('Construire le serveur').setEmoji(E('ok')).setStyle(ButtonStyle.Primary);
  await interaction.reply({ content: lignes.filter(Boolean).join('\n'), components: [new ActionRowBuilder().addComponents(bouton)], allowedMentions: { parse: [] }, ...PRIVE });
}

/** Ce salon porte-t-il déjà un message du bot ? (Un salon regarni deux fois aurait ses panneaux en double.) */
async function dejaGarni(salon, client) {
  const recents = await salon.messages.fetch({ limit: DERNIERS }).catch(() => null);
  return Boolean(recents && [...recents.values()].some((message) => message.author?.id === client.user.id));
}

/** Les réglages de Poulpi pour ce serveur. Un texte déjà écrit par le serveur n'est pas remplacé. */
function reglagesDuServeur(reglages, { roles, categories, salons }) {
  const id = (x) => x?.id || null;
  const changements = {
    'bienvenue.salon': id(salons.bienvenue),
    'suggestions.salon': id(salons.idees),
    'tickets.role': id(roles.equipe),
    'tickets.categorie': id(categories.tickets),
    'logs.salon': id(salons.logs),
    'signalement.salon': id(salons.signalements),
    'signalement.role': id(roles.equipe),
    'partenariat.salon': id(salons.nosPartenaires),
    'partenariat.role': id(roles.equipe),
    'partenariat.categorie': id(categories.tickets),
    'reglement.role': id(roles.membre),
  };
  // Un salon ou un rôle que Discord a refusé de créer : son réglage n'est pas touché
  for (const [chemin, valeur] of Object.entries(changements)) if (!valeur) delete changements[chemin];
  const textes = {
    'bienvenue.message': !reglages.bienvenue.message && salons.reglement && salons.aide
      && TEXTES.bienvenue({ reglement: salons.reglement.id, aide: salons.aide.id }),
    'reglement.titre': !reglages.reglement.titre && TEXTES.reglementTitre,
    'reglement.texte': !reglages.reglement.texte && salons.aide && salons.idees && salons.partenariats && roles.membre
      && TEXTES.reglement({ aide: salons.aide.id, idees: salons.idees.id, partenariats: salons.partenariats.id, membre: roles.membre.id }),
    'partenariat.reglement': !reglages.partenariat.reglement && TEXTES.partenariatReglement,
    'partenariat.pub': pubAncienne(reglages.partenariat.pub) && TEXTES.partenariatPub,
    'partenariat.lien': !reglages.partenariat.lien && config.support?.invitation,
  };
  for (const [chemin, texte] of Object.entries(textes)) if (texte) changements[chemin] = texte;
  return changements;
}

/**
 * Les messages posés dans les salons : le salon, le message, sa bannière, et à quoi se reconnaît
 * le même message déjà posé (son motif, ou une phrase de son texte) quand il faut le refaire.
 */
function garniture(reglages, guild, { roles, salons }) {
  const mention = (salon) => (salon ? `<#${salon.id}>` : 'le salon prévu');
  const motif = (nom) => (message) => Habillage.motifDe(message) === nom;
  const phrase = (forme) => (message, texte) => forme.test(texte);
  return [
    ['reglement', reglages.reglement.texte && roles.membre && Reglement.panneau(reglages, roles.membre), 'reglement', motif('reglement')],
    ['notifications', ['annonces', 'maj', 'statut', 'giveaways', 'testeur'].some((cle) => roles[cle]) && panneauNotifications(reglages, roles), 'notifications', phrase(/Choisis tes notifications/)],
    ['faq', panneauFaq(reglages), 'faq', phrase(/Questions fréquentes/)],
    ['aide', panneauSupport(reglages, { idees: salons.idees?.id, faq: salons.faq?.id }), 'panneau', phrase(/Besoin d'aide avec Poulpi/)],
    ['partenariats', !Partenariat.manques(reglages).length && Partenariat.panneau(reglages, guild), 'partenariat', motif('partenariat')],
    ['annonces', {
      embeds: [encart(reglages).setDescription([
        `## ${E('encart')} Bienvenue sur le serveur de Poulpi`,
        "> Ici, on t'aide à installer et à régler Poulpi, on écoute tes idées et on corrige les bugs.",
        VIDE,
        `> **Une question, un bug, une idée ?** Tout part de ${mention(salons.aide)}.`,
        `> **Les réponses rapides** sont dans ${mention(salons.faq)}.`,
        `> **Pour ne rien rater**, choisis tes notifications dans ${mention(salons.notifications)}.`,
      ].join('\n'))],
    }, 'annonce', phrase(/Bienvenue sur le serveur de Poulpi/)],
    ['maj', {
      embeds: [encart(reglages).setDescription([
        `## ${E('fusee')} Poulpi ${config.version || ''}`.trim(),
        `> ${E('poulpi')} **Une seule commande** : \`/poulpi\`. Elle ouvre ton tableau de bord : « Poser ici… » pour tous les panneaux et encarts, « Régler… » pour tous les réglages.`,
        `> ${E('punaise')} **Tout se pose en deux clics** : tickets, règlement, boîte à idées, rôles, signalement, partenariats, présentations, annonces, sondages, giveaways, rappels, salon piège.`,
        `> ${E('image')} **Nouvelles bannières** : le sujet dessiné au trait, sur la couleur de ton serveur, comme le logo de Poulpi.`,
        `> ${E('interdit')} **Ce qui part** : le fun, les images et la modération. Poulpi se concentre sur les panneaux qui servent.`,
        VIDE,
        '> Tape `/poulpi` : tout est là.',
      ].join('\n'))],
    }, 'maj', phrase(/^## \S+ Poulpi \d/)],
    ['statut', {
      embeds: [encart(reglages).setDescription([
        `## ${E('ok')} Le statut de Poulpi`,
        '> Poulpi est en ligne quand il apparaît en vert dans la liste des membres.',
        `> Une panne, un redémarrage, un retour à la normale : c'est écrit ici${roles.statut ? `, et le rôle <@&${roles.statut.id}> est prévenu` : ''}.`,
        `> Pour l'être toi aussi, prends le rôle dans ${mention(salons.notifications)}.`,
      ].join('\n'))],
    }, 'statut', phrase(/Le statut de Poulpi/)],
    ['liens', {
      embeds: [encart(reglages).setDescription([
        `## ${E('lien')} Les liens officiels`,
        ...(config.support?.bot ? [`> **Ajouter Poulpi** : https://discord.com/oauth2/authorize?client_id=${config.support.bot}`] : []),
        ...(config.support?.invitation ? [`> **Son serveur** : ${config.support.invitation}`] : []),
        '> **Ses conditions d\'utilisation** : https://gifnelio.netlify.app/poulpi-conditions',
        '> **Sa confidentialité** : https://gifnelio.netlify.app/poulpi-confidentialite',
        VIDE,
        `${E('alerte')} Ce sont les seuls liens de Poulpi. Un autre lien qui se dit « Poulpi » est une arnaque : signale-le dans ${mention(salons.aide)}.`,
      ].join('\n'))],
    }, 'liens', phrase(/Les liens officiels/)],
    ['aideRapide', {
      embeds: [encart(reglages).setDescription([
        `## ${E('question')} Aide rapide`,
        "> Une petite question sur Poulpi ? Pose-la ici : la communauté et l'équipe répondent.",
        '> Dis quel panneau ou quel réglage, et ce que tu as déjà essayé : une capture aide beaucoup.',
        `> Un souci propre à ton serveur, un bug, une demande privée : ouvre plutôt un ticket dans ${mention(salons.aide)}.`,
        `${E('cadenas')} Ne colle jamais le jeton d'un bot ni un mot de passe, même pour qu'on t'aide.`,
      ].join('\n'))],
    }, 'aiderapide', phrase(/Aide rapide/)],
    ['tutoriels', {
      embeds: [encart(reglages).setDescription([
        `## ${E('reglement')} Poulpi, pas à pas`,
        '**1. Ajoute Poulpi**',
        `> Les liens sont dans ${mention(salons.liens)}. Il te faut « Gérer le serveur » sur ton serveur.`,
        '**2. Ouvre ton tableau de bord**',
        "> Sur ton serveur, tape `/poulpi` : il ne s'affiche que pour toi.",
        '**3. Pose un panneau**',
        '> Va dans le salon voulu, ouvre « Poser ici… » et choisis : tickets, règlement, boîte à idées, rôles… Poulpi le pose avec sa bannière.',
        '**4. Règle-le à ton goût**',
        '> « Régler… » ouvre chaque réglage : la couleur de ton serveur, la bienvenue, les tickets, le signalement, les partenariats, les images.',
        '**5. Change un panneau posé**',
        "> Clic droit sur son message > Applications > **Modifier l'embed**.",
        VIDE,
        `> Bloqué à une étape ? Demande dans ${mention(salons.aideRapide)}, ou ouvre un ticket dans ${mention(salons.aide)}.`,
      ].join('\n'))],
    }, 'tutoriels', phrase(/Poulpi, pas à pas/)],
    ['bugs', {
      embeds: [encart(reglages).setDescription([
        `## ${E('insecte')} Bugs connus`,
        "> Les bugs repérés sont écrits ici par l'équipe, avec où en est leur correction.",
        `> Le tien n'y est pas ? Ouvre un ticket **Bug** dans ${mention(salons.aide)} : dis quel panneau, ce que tu as fait, et ce qui s'est passé.`,
        roles.chasseur ? `> Un bug trouvé et confirmé vaut le rôle <@&${roles.chasseur.id}>. Merci pour ton aide.` : '',
      ].filter(Boolean).join('\n'))],
    }, 'bugs', phrase(/Bugs connus/)],
    ['commandes', {
      embeds: [encart(reglages).setDescription(`## ${E('robot')} À toi de jouer\n> Essaie Poulpi ici : tape \`/poulpi\`, et pose un panneau pour voir.`)],
    }, 'commandes', phrase(/À toi de jouer/)],
    ['nouveautesBeta', {
      embeds: [encart(reglages).setDescription([
        `## ${E('eprouvette')} La bêta de Poulpi`,
        "> Ici, l'équipe montre ce qui arrive avant que ce soit pour tout le monde.",
        `> Ton avis va dans ${mention(salons.retoursBeta)} : ce qui marche, ce qui coince, ce qui manque.`,
        "> Ce qui est en essai peut changer, ou ne jamais sortir : garde-le pour toi tant que ce n'est pas annoncé.",
      ].join('\n'))],
    }, 'beta', phrase(/La bêta de Poulpi/)],
    ['annoncesEquipe', {
      embeds: [encart(reglages).setDescription([
        `## ${E('encart')} Les annonces de l'équipe`,
        "> Les consignes et les nouvelles de l'équipe arrivent ici : lis-les avant de répondre aux tickets.",
        `> Pour en discuter, c'est dans ${mention(salons.equipe)}.`,
      ].join('\n'))],
    }, 'equipe', phrase(/Les annonces de l'équipe/)],
    ['formation', {
      embeds: [encart(reglages).setDescription([
        `## ${E('membre')} Bienvenue dans l'équipe`,
        '**Avant tout**',
        `> Lis ${mention(salons.faq)} et ${mention(salons.tutoriels)} : la plupart des réponses y sont.`,
        '**Dans un ticket**',
        '> **1.** Salue, et demande quel panneau ou quel réglage pose problème.',
        '> **2.** Demande ce qui a déjà été essayé, et une capture si besoin.',
        '> **3.** Une réponse claire, une étape à la fois. Ne promets jamais de date pour une nouveauté.',
        `> **4.** Un bug confirmé : préviens dans ${mention(salons.equipe)}, il sera écrit dans ${mention(salons.bugs)}.`,
        '**Jamais**',
        "> Ne demande ni le jeton d'un bot, ni un mot de passe, ni un accès au serveur d'un membre.",
        roles.essai ? `${VIDE}\n> Les nouveaux portent <@&${roles.essai.id}> : quelques semaines d'aide, puis le rôle du support.` : '',
      ].filter(Boolean).join('\n'))],
    }, 'formation', phrase(/Bienvenue dans l'équipe/)],
    ['vitrine', {
      embeds: [encart(reglages).setDescription(`## ${E('image')} Vos serveurs\n> Montre ce que tu as fait avec Poulpi : un panneau, une bannière, un règlement.\n> Une capture d'écran suffit. Pas de lien d'invitation : pour ça, il y a ${mention(salons.partenariats)}.`)],
    }, 'vitrine', phrase(/Vos serveurs/)],
  ].filter(([cle, message]) => salons[cle] && message);
}

/* ─────────── Refaire les panneaux ─────────── */

/** Le message du bot que `reconnu` désigne dans ce salon (le plus récent), ou null */
async function ancienPanneau(salon, client, reconnu) {
  const recents = await salon.messages.fetch({ limit: 30 }).catch(() => null);
  if (!recents) return null;
  return [...recents.values()].find((message) => {
    if (message.author?.id !== client.user.id) return false;
    const corps = contenu(message);
    return reconnu(message, `${corps?.title || ''}\n${corps?.description || ''}`);
  }) || null;
}

/* Le bouton « Refaire les panneaux » : « support:panneaux » */
async function refaire(interaction) {
  const probleme = empechement(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const { guild, client } = interaction;
  await accuserLeClic(interaction);
  await remplacer(interaction, { content: `${E('sablier')} Je refais les panneaux…`, components: [] });
  const plan = Support.retrouver(guild);
  const refaits = [];
  const poses = [];
  const notes = [];
  // La pub du serveur : celle d'une version d'avant est remplacée, et le lien d'invitation est noté s'il manque
  let reglages = interaction.reglages;
  let pubRefaite = false;
  try {
    const pub = {};
    if (pubAncienne(reglages.partenariat.pub)) pub['partenariat.pub'] = TEXTES.partenariatPub;
    if (!reglages.partenariat.lien && config.support?.invitation) pub['partenariat.lien'] = config.support.invitation;
    if (Object.keys(pub).length) {
      reglages = await Reglages.modifier(guild.id, pub);
      interaction.reglages = reglages;
      pubRefaite = true;
    }
  } catch (e) {
    notes.push(`la pub du serveur : ${expliquer(e, e.message)}`);
  }
  for (const [cle, message, motif, reconnu] of garniture(reglages, guild, plan)) {
    const salon = plan.salons[cle];
    const charge = { ...message, allowedMentions: { parse: [] } };
    try {
      const ancien = await ancienPanneau(salon, client, reconnu);
      if (ancien) {
        // Modifié sur place : les images d'avant sont retirées, les nouvelles jointes
        await ancien.edit({ ...Habillage.poser(charge, { reglages, salon, motif }), attachments: [] });
        refaits.push(salon.name);
      } else {
        await Habillage.envoyer(salon, charge, { reglages, motif });
        poses.push(salon.name);
      }
    } catch (e) {
      notes.push(`le panneau de ${salon.name} : ${expliquer(e, e.message)}`);
    }
  }
  const texte = [
    `${E('ok')} **Les panneaux sont refaits.**`,
    refaits.length ? `> ${refaits.length} modifié(s) sur place : ${refaits.join(', ')}.`.slice(0, 600) : '',
    poses.length ? `> ${poses.length} posé(s) : ${poses.join(', ')}.`.slice(0, 400) : '',
    pubRefaite ? '> La pub du serveur est mise à jour (`/poulpi` (réglage « Partenariats ») pour la relire) : le lien du serveur d\'abord, puis celui du bot, et sa bannière en bas.' : '',
    '> Les tickets, les idées et les messages de bienvenue à venir prennent le nouveau style tout seuls.',
    notes.length ? `${E('non')} **Ce que Discord a refusé**\n${notes.slice(0, 6).map((note) => `> ${note}`.slice(0, 180)).join('\n')}` : '',
  ].filter(Boolean).join('\n');
  await remplacer(interaction, { content: texte.slice(0, 2000), components: [], allowedMentions: { parse: [] } });
}

/* ─────────── Sécuriser le serveur ─────────── */

/* Le bouton « Sécuriser le serveur » : « support:securite » */
async function proteger(interaction) {
  const probleme = empechement(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const { guild } = interaction;
  await accuserLeClic(interaction);
  await remplacer(interaction, { content: `${E('sablier')} Je règle la sécurité du serveur…`, components: [] });
  const bilan = await Support.securiser(guild, Support.retrouver(guild));
  // Le salon piège : tout en haut du serveur, ouvert à tous (c'est là que tombent les robots de spam)
  try {
    const deja = [...guild.channels.cache.values()].find((salon) => Piege.lireMarque(salon.topic));
    if (!deja) {
      const salon = await guild.channels.create({ name: Support.NOM_PIEGE, type: ChannelType.GuildText, position: 0, reason: Support.RAISON });
      const arme = await PanneauPiege.armer(salon);
      bilan.faits.push(arme ? `le salon piège <#${salon.id}>` : `le salon piège <#${salon.id}> (il s'armera tout seul dans quelques minutes)`);
    }
  } catch (e) {
    bilan.echecs.push(`le salon piège : ${expliquer(e, e.message)}`);
  }
  const texte = [
    `${E('bouclier')} **Le serveur est sécurisé.**`,
    bilan.faits.length ? bilan.faits.map((fait) => `> ${E('ok')} ${fait}`).join('\n').slice(0, 900) : '> Tout était déjà en place : rien à changer.',
    bilan.echecs.length ? `${E('non')} **Ce que Discord a refusé**\n${bilan.echecs.slice(0, 6).map((note) => `> ${note}`.slice(0, 180)).join('\n')}` : '',
    '**Ce qu\'il te reste à faire toi-même**',
    '> **1.** Paramètres du serveur > Configuration de Sécurité : exige la double authentification (A2F) pour modérer. Seul le propriétaire peut le faire.',
    '> **2.** Garde un bot anti-raid (Beemo) : je ne surveille ni les arrivées en masse, ni les suppressions de salons.',
    '> **3.** Ne donne « Administrateur » qu\'à des personnes de confiance, et retire-le-moi si tu veux : je garde ce qu\'il me faut dans mes salons.',
  ].filter(Boolean).join('\n');
  await remplacer(interaction, { content: texte.slice(0, 2000), components: [], allowedMentions: { parse: [] } });
}

/* ─────────── Le ménage ─────────── */

/** Des noms à la suite, coupés d'un « … et N autres » s'ils ne tiennent pas dans la place donnée */
function enLigne(noms, place = 700) {
  const gardes = [];
  let longueur = 0;
  for (const nom of noms) {
    longueur += nom.length + 3;
    if (longueur > place) break;
    gardes.push(nom);
  }
  const reste = noms.length - gardes.length;
  return `${gardes.join(' · ')}${reste ? ` … et ${reste} autre${reste > 1 ? 's' : ''}` : ''}` || 'aucun';
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const nomDuBot = (membre) => membre.displayName || membre.user.username;
const NOM_LISTE = 'menage.txt';

/** Tout ce que le ménage toucherait, nom par nom : l'aperçu n'en montre que le début */
function listeDuMenage(roles, archives, bots) {
  const bloc = (titre, noms) => [`${titre} (${noms.length})`, ...(noms.length ? noms.map((nom) => `  ${nom}`) : ['  (rien)']), ''];
  return [
    'LE MÉNAGE DU SERVEUR : la liste complète',
    '',
    ...bloc('RÔLES À RANGER', [...roles.gardes.map((g) => (g.role.name === g.nom ? g.nom : `${g.role.name} ➜ ${g.nom}`)), ...roles.prevus.map((p) => p.nom)]),
    ...bloc('RÔLES QUI NE SERVENT PLUS, À SUPPRIMER', roles.inutiles.map((role) => role.name)),
    ...bloc('SALONS ARCHIVÉS, À SUPPRIMER AVEC LEURS MESSAGES', archives.salons.map((salon) => `#${salon.name}`)),
    ...bloc('CATÉGORIES À SUPPRIMER', archives.categories.map((categorie) => categorie.name)),
    ...bloc('BOTS À RETIRER', bots.map(nomDuBot)),
    ...bloc('RÔLES AU-DESSUS DU MIEN, AUXQUELS JE NE PEUX PAS TOUCHER', roles.horsDePortee.map((role) => role.name)),
  ].join('\n');
}

/** Ce que le ménage ferait : les listes, et un bouton par geste. Rien n'est encore touché. */
async function apercuDuMenage(guild) {
  const roles = Support.etatDesRoles(guild);
  const archives = Support.etatDesArchives(guild);
  const bots = await Support.botsARetirer(guild);
  const aRanger = roles.gardes.length + roles.prevus.length;
  const lignes = [
    `## ${E('outils')} Le ménage du serveur`,
    '> Chaque bouton fait une seule chose. Rien ne part tant que tu n\'as pas cliqué.',
    VIDE,
    `**${pluriel(aRanger, 'rôle')} à ranger** (un nom, une couleur, leur place dans la liste)`,
    `> ${enLigne(roles.gardes.map((g) => (g.role.name === g.nom ? g.nom : `${g.role.name} ➜ ${g.nom}`)), 600)}`,
    VIDE,
    `**${pluriel(roles.inutiles.length, 'rôle')} qui ne ${roles.inutiles.length > 1 ? 'servent' : 'sert'} plus**`,
    `> ${enLigne(roles.inutiles.map((role) => role.name), 1100)}`,
    VIDE,
    `**${pluriel(archives.salons.length, 'salon')} dans « Archives »**, et ${pluriel(archives.categories.length, 'catégorie')} à retirer avec`,
    `> ${enLigne(archives.salons.map((salon) => salon.name), 600)}`,
    VIDE,
    `**${pluriel(bots.length, 'bot')} à retirer**`,
    `> ${enLigne(bots.map(nomDuBot), 300)}`,
  ];
  if (roles.horsDePortee.length) {
    lignes.push(
      VIDE,
      `**${pluriel(roles.horsDePortee.length, 'rôle')} au-dessus du mien** : je ne peux pas y toucher`,
      `> ${enLigne(roles.horsDePortee.map((role) => role.name), 400)}`,
      '> Dans Paramètres du serveur > Rôles, fais glisser mon rôle **Poulpi** tout en haut de la liste, puis relance la commande.',
    );
  }
  lignes.push(
    VIDE,
    `Tous les noms, sans exception, sont dans le fichier **${NOM_LISTE}** joint à ce message.`,
    `${E('alerte')} **Supprimer est définitif** : un rôle supprimé est retiré à tous ceux qui l'avaient, un salon supprimé perd tous ses messages. Seul le propriétaire du serveur peut lancer une suppression, et je redemande avant chacune.`,
  );
  const bouton = (id, texte, nombre, style) => new ButtonBuilder().setCustomId(`support:${id}`).setLabel(texte).setStyle(style).setDisabled(!nombre);
  const rangee = new ActionRowBuilder().addComponents(
    bouton('ranger', 'Ranger les rôles', aRanger, ButtonStyle.Primary),
    bouton('roles', `Supprimer ${pluriel(roles.inutiles.length, 'rôle')}`, roles.inutiles.length, ButtonStyle.Danger),
    bouton('archives', `Supprimer ${pluriel(archives.salons.length, 'salon')}`, archives.salons.length + archives.categories.length, ButtonStyle.Danger),
    bouton('bots', `Retirer ${pluriel(bots.length, 'bot')}`, bots.length, ButtonStyle.Danger),
  );
  // La liste jointe remplace celle d'avant quand l'aperçu est refait
  const liste = new AttachmentBuilder(Buffer.from(listeDuMenage(roles, archives, bots), 'utf8'), { name: NOM_LISTE });
  return { embeds: [encart(null).setDescription(lignes.join('\n').slice(0, 4096))], components: [rangee], files: [liste], attachments: [], allowedMentions: { parse: [] } };
}

/**
 * Les gestes du ménage. `definitif` : une suppression, réservée au propriétaire du serveur et
 * redemandée avant de partir (`quoi` : ce qui va partir ; `suite` : ce que ça entraîne).
 */
const GESTES = {
  ranger: {
    faire: (guild) => Support.rangerLesRoles(guild),
    dire: (b) => `${b.modifies} rôle(s) renommés ou recolorés, et tous remis dans l'ordre.`,
  },
  roles: {
    definitif: true,
    verbe: 'Supprimer',
    quoi: (guild) => pluriel(Support.etatDesRoles(guild).inutiles.length, 'rôle'),
    suite: 'Chacun est retiré à tous les membres qui le portent. Un rôle supprimé ne se retrouve pas.',
    faire: (guild) => Support.supprimerLesRoles(guild),
    dire: (b) => `${b.supprimes} rôle(s) supprimés.`,
  },
  archives: {
    definitif: true,
    verbe: 'Supprimer',
    quoi: (guild) => { const a = Support.etatDesArchives(guild); return `${pluriel(a.salons.length, 'salon')} et ${pluriel(a.categories.length, 'catégorie')}`; },
    suite: 'Tous leurs messages partent avec eux. Un salon supprimé ne se retrouve pas.',
    faire: (guild) => Support.viderLesArchives(guild),
    dire: (b) => `${b.salons} salon(s) et ${b.categories} catégorie(s) supprimés.`,
  },
  bots: {
    definitif: true,
    verbe: 'Retirer',
    quoi: async (guild) => pluriel((await Support.botsARetirer(guild)).length, 'bot'),
    suite: 'Ils peuvent être réinvités, mais leurs réglages pour ce serveur peuvent être perdus.',
    faire: (guild) => Support.retirerLesBots(guild),
    dire: (b) => (b.retires.length ? `${b.retires.length} bot(s) retirés : ${b.retires.join(', ')}.` : 'Aucun bot retiré.'),
  },
};

/** « Tu es sûr ? » : l'aperçu laisse la place à la question, la liste reste jointe */
async function demande(guild, action) {
  const geste = GESTES[action];
  const quoi = await geste.quoi(guild);
  const lignes = [
    `## ${E('alerte')} ${geste.verbe} ${quoi} ?`,
    `> ${geste.suite}`,
    VIDE,
    `Leurs noms sont dans le fichier **${NOM_LISTE}** joint à ce message. Rien ne part tant que tu n'as pas répondu oui.`,
  ];
  const rangee = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`support:oui:${action}`).setLabel(`Oui, ${geste.verbe.toLowerCase()} ${quoi}`.slice(0, 80)).setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('support:menage').setLabel('Annuler').setStyle(ButtonStyle.Secondary),
  );
  return { embeds: [encart(null).setDescription(lignes.join('\n'))], components: [rangee], allowedMentions: { parse: [] } };
}

/*
 * Un bouton du ménage : « support:ranger », « support:roles », « support:archives », « support:bots ».
 * Une suppression passe d'abord par la question (« support:oui:<geste> » la confirme,
 * « support:menage » revient à l'aperçu sans rien faire).
 */
async function menager(interaction, action, confirme) {
  const geste = GESTES[action];
  const probleme = empechement(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  if (geste?.definitif && interaction.user.id !== interaction.guild.ownerId) {
    await refuser(interaction, 'Seul le propriétaire du serveur peut lancer une suppression.');
    return;
  }
  // Chercher les bots demande plusieurs allers-retours avec Discord : le clic est accusé d'abord
  await accuserLeClic(interaction);
  if (!geste) {
    await remplacer(interaction, await apercuDuMenage(interaction.guild));
    return;
  }
  if (geste.definitif && !confirme) {
    await remplacer(interaction, await demande(interaction.guild, action));
    return;
  }
  let texte;
  try {
    const bilan = await geste.faire(interaction.guild);
    const refus = bilan.echecs.length ? `\n${E('non')} Ce que Discord a refusé :\n${bilan.echecs.slice(0, 6).map((note) => `> ${note}`.slice(0, 180)).join('\n')}${bilan.echecs.length > 6 ? `\n> … et ${bilan.echecs.length - 6} autre(s).` : ''}` : '';
    texte = `${E('ok')} ${geste.dire(bilan)}${refus}`;
  } catch (e) {
    texte = `${E('non')} ${expliquer(e, `Le ménage s'est arrêté : ${e.message}`)}`;
  }
  // L'aperçu est refait : ses listes et ses boutons disent ce qu'il reste à faire
  await remplacer(interaction, await apercuDuMenage(interaction.guild));
  await direEnPrive(interaction, texte.slice(0, 2000));
}

/* Les boutons : « support:go:<ranger|laisser> » construit le serveur, les autres font le ménage */
async function installer(interaction, [action, mode]) {
  if (horsServeur(interaction)) return;
  if (action === 'oui' ? GESTES[mode]?.definitif : action === 'menage' || GESTES[action]) {
    await menager(interaction, action === 'oui' ? mode : action, action === 'oui');
    return;
  }
  if (action === 'panneaux') {
    await refaire(interaction);
    return;
  }
  if (action === 'securite') {
    await proteger(interaction);
    return;
  }
  if (action !== 'go') {
    await refuser(interaction, "Ce bouton n'est plus pris en charge.");
    return;
  }
  const probleme = empechement(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const { guild, client } = interaction;
  await accuserLeClic(interaction);
  const dire = (texte) => remplacer(interaction, { content: `${E('sablier')} ${texte}`, components: [] });

  // 1. Les rôles, les catégories, les salons
  let bilan;
  try {
    bilan = await Support.construire(guild, { ranger: mode !== 'laisser', dire });
  } catch (e) {
    await remplacer(interaction, { content: `${E('non')} ${expliquer(e, `L'installation s'est arrêtée : ${e.message}`)} Rien n'a été supprimé. Corrige, puis relance la commande : elle reprend où elle s'est arrêtée.`, components: [] });
    return;
  }
  const notes = [...bilan.echecs];

  // 2. Les réglages de Poulpi pour ce serveur
  await dire('Je règle Poulpi pour ce serveur…');
  let reglages = interaction.reglages;
  let regle = true;
  try {
    reglages = await Reglages.modifier(guild.id, reglagesDuServeur(reglages, bilan));
  } catch (e) {
    regle = false;
    notes.push(`les réglages : ${expliquer(e, e.message)}`);
  }

  // 3. Les panneaux, dans les salons qui n'en portent pas encore
  await dire('Je pose les panneaux…');
  const poses = [];
  for (const [cle, message, motif] of garniture(reglages, guild, bilan)) {
    const salon = bilan.salons[cle];
    try {
      if (!bilan.nouveaux.has(cle) && (await dejaGarni(salon, client))) continue;
      await Habillage.envoyer(salon, { ...message, allowedMentions: { parse: [] } }, { reglages, motif });
      poses.push(salon.name);
    } catch (e) {
      notes.push(`le panneau de ${salon.name} : ${expliquer(e, e.message)}`);
    }
  }

  // 4. Qui installe fait partie de l'équipe
  try {
    const miens = [bilan.roles.equipe, bilan.roles.membre].filter((role) => role && !interaction.member.roles.cache.has(role.id));
    if (miens.length) await interaction.member.roles.add(miens.map((role) => role.id), Support.RAISON);
  } catch (e) {
    notes.push(`tes rôles : ${expliquer(e, e.message)}`);
  }
  await Support.tenirLeCompteur(client).catch(() => {});

  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const fait = [
    `${E('ok')} **Le serveur de support est en place.**`,
    `> ${bilan.crees} rôle(s) et salon(s) créés, ${bilan.repris} déjà là.`,
    bilan.ranges ? `> ${pluriel(bilan.ranges, 'salon')} d'avant dans « Archives » : cachés, leurs messages gardés.` : '',
    regle ? '> Poulpi est réglé pour ce serveur. Tout se retouche avec `/poulpi`.' : '',
    poses.length ? `> ${pluriel(poses.length, 'salon')} garni(s) : ${poses.join(', ')}.`.slice(0, 400) : '',
  ];
  const reste = [
    '**Ce qu\'il te reste à faire**',
    '> **1.** Le nom et l\'icône du serveur : Paramètres du serveur > Vue d\'ensemble.',
    `> **2.** Donne le rôle ${bilan.roles.equipe ? `<@&${bilan.roles.equipe.id}>` : "de l'équipe"} à toute l'équipe, et son rôle d'étage (Support, Modération…) à chacun.`,
    `> **3.** Un nouveau du support reçoit aussi ${bilan.roles.essai ? `<@&${bilan.roles.essai.id}>` : 'le rôle « Support en essai »'}, le temps de faire ses preuves.`,
    '> **4.** `/poulpi` (réglage « Partenariats ») : écris le lien d\'invitation du serveur, et relis la pub.',
    '> **5.** Quand tout te convient, supprime toi-même ce qui est dans « Archives » : moi, je ne supprime rien.',
  ];
  const refus = notes.length
    ? [`${E('non')} **Ce que Discord a refusé** (corrige, puis relance la commande)`, ...notes.slice(0, 8).map((note) => `> ${note}`.slice(0, 180)), notes.length > 8 ? `> … et ${notes.length - 8} autre(s).` : '']
    : [];
  const texte = [fait, reste, refus].map((bloc) => bloc.filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
  await remplacer(interaction, { content: texte.slice(0, 2000), components: [], allowedMentions: { parse: [] } });
}

module.exports = {
  // `reservee` : déclarée sur le seul serveur de support (index.js), absente de /poulpi
  commandes: [{ data, execute, categorie: 'Panneaux', reservee: true }],
  composants: { support: installer, faq: repondre },
  TEXTES,
  FAQ,
  panneauSupport,
  panneauNotifications,
  panneauFaq,
  reglagesDuServeur,
  apercuDuMenage,
};
