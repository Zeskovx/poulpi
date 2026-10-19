// ─────────────────────────────────────────────────────────────
//  panel.js — /panel : un seul panneau pour joindre l'équipe
//
//  /panel   réunit dans UN message ce que les autres panneaux proposent
//           chacun de leur côté : ouvrir un ticket, signaler un membre,
//           proposer un partenariat, proposer une idée.
//
//  La commande montre d'abord, à l'admin seul, un menu : il y coche ce que
//  le panneau doit proposer (tout ce qui est prêt est coché d'avance), puis
//  clique sur « Poser le panneau ici ». Ce qui n'est pas encore réglé sur le
//  serveur n'est pas dans le menu, et la commande dit quoi régler.
//
//  Le panneau n'a rien à lui : chaque bouton est celui du panneau d'origine
//  (« ticket:o », « sig:o », « part:o »…), traité par son propre fichier. Un
//  réglage changé avec /poulpi vaut donc aussitôt pour lui aussi. Son texte
//  se change par clic droit > Applications > Modifier l'embed.
//
//  Rien n'est gardé par le bot : le choix de l'admin tient dans le menu du
//  message qu'il a sous les yeux, le temps de cliquer.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const Tickets = require('./tickets');
const Signalement = require('./signalement');
const Partenariat = require('./partenariat');
const Suggestion = require('./suggestion');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart } = require('../utils/encarts');
const { SALONS_TEXTE } = require('../utils/salons');
const { PRIVE, accuserLeClic, remplacer, refuser, horsServeur, expliquer } = require('../utils/reponses');

const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart

/**
 * Ce que le panneau peut proposer, dans l'ordre de ses boutons.
 *   nom          dans le menu de l'admin
 *   titre, texte sur le panneau
 *   bouton       l'identifiant du bouton (celui du panneau d'origine), son libellé, son style
 *   indisponible pourquoi il ne peut pas y figurer ('' s'il le peut)
 */
const SERVICES = [
  {
    cle: 'tickets',
    nom: 'Tickets',
    resume: 'Un salon privé entre un membre et l\'équipe',
    icone: 'ticket',
    titre: 'Ouvrir un ticket',
    texte: () => "Une question, un souci ? Un salon privé s'ouvre entre toi et l'équipe.",
    bouton: () => ({ id: 'ticket:o', libelle: 'Ticket', style: ButtonStyle.Primary }),
    indisponible: Tickets.indisponible,
  },
  {
    cle: 'signalement',
    nom: 'Signalement',
    resume: 'Un formulaire, et l\'équipe est prévenue',
    icone: 'alerte',
    titre: 'Signaler un membre',
    texte: () => "Quelqu'un pose problème ? Ton signalement arrive à l'équipe, et reste entre vous.",
    // Le texte du bouton choisi avec /poulpi (« Signalement ») vaut aussi ici
    bouton: (reglages) => ({ id: 'sig:o', libelle: (reglages.signalement.bouton || Signalement.DEFAUTS.bouton).slice(0, 80), style: ButtonStyle.Danger }),
    indisponible: Signalement.indisponible,
  },
  {
    cle: 'partenariat',
    nom: 'Partenariats',
    resume: 'Le règlement à accepter, puis un ticket privé',
    icone: 'partenaire',
    titre: 'Proposer un partenariat',
    texte: () => 'Tu représentes un serveur ? Lis notre règlement, puis parle-nous de ton projet.',
    bouton: () => ({ id: 'part:o', libelle: 'Partenariat', style: ButtonStyle.Secondary }),
    indisponible: Partenariat.indisponible,
  },
  {
    cle: 'suggestions',
    nom: 'Idées',
    resume: 'Une idée publiée, et tout le monde vote',
    icone: 'idee',
    titre: 'Proposer une idée',
    texte: (reglages) => `Une idée pour le serveur ? Elle est publiée dans <#${reglages.suggestions.salon}>, et tout le monde vote.`,
    bouton: () => ({ id: 'suggestion:h', libelle: 'Une idée', style: ButtonStyle.Secondary }),
    indisponible: Suggestion.indisponible,
  },
];

/* ─────────── Le panneau ─────────── */

/** Le panneau, pour les services choisis : son texte, et un bouton par service */
function panneau(reglages, cles) {
  const choisis = SERVICES.filter((s) => cles.includes(s.cle));
  const embed = encart(reglages).setDescription(
    [
      `## ${E('poulpi')} Besoin de l'équipe ?`,
      "> Choisis ce qui correspond à ta demande : l'équipe s'en occupe.",
      ...choisis.flatMap((s) => [VIDE, `${E(s.icone)} **${s.titre}**`, `> ${s.texte(reglages)}`]),
    ].join('\n'),
  );
  const rangee = new ActionRowBuilder().addComponents(
    choisis.map((s) => {
      const b = s.bouton(reglages);
      return new ButtonBuilder().setCustomId(b.id).setLabel(b.libelle).setEmoji(E(s.icone)).setStyle(b.style);
    }),
  );
  return { embeds: [embed], components: [rangee] };
}

/* ─────────── Le choix de l'admin ─────────── */

/** Les services prêts sur ce serveur, et ceux qui ne le sont pas, avec la raison */
function etat(interaction) {
  const prets = [];
  const absents = [];
  for (const s of SERVICES) {
    const raison = s.indisponible(interaction);
    if (raison) absents.push({ service: s, raison });
    else prets.push(s);
  }
  return { prets, absents };
}

/** Le message montré à l'admin : le menu où cocher, et le bouton qui pose le panneau */
function choix(interaction, coches = null) {
  const { prets, absents } = etat(interaction);
  if (!prets.length) return null;
  // Sans choix encore fait : tout ce qui est prêt est coché
  const retenus = coches ? prets.filter((s) => coches.includes(s.cle)) : prets;
  const menu = new StringSelectMenuBuilder()
    .setCustomId('panel:c')
    .setPlaceholder('Ce que le panneau propose')
    .setMinValues(1)
    .setMaxValues(prets.length)
    .addOptions(prets.map((s) => ({ label: s.nom, value: s.cle, description: s.resume, emoji: E(s.icone), default: retenus.includes(s) })));
  const poser = new ButtonBuilder().setCustomId('panel:p').setLabel('Poser le panneau ici').setEmoji(E('punaise')).setStyle(ButtonStyle.Primary);
  const lignes = [
    `${E('outils')} **Un seul panneau pour joindre l'équipe**`,
    '> Un message, un bouton par service : tes membres choisissent, et chaque demande arrive au bon endroit.',
    '> Coche dans le menu ce qu\'il doit proposer, puis clique sur **Poser le panneau ici**.',
  ];
  if (absents.length) {
    lignes.push('', 'Pas encore prêts sur ce serveur (ils ne sont pas dans le menu) :');
    for (const { service, raison } of absents) lignes.push(`> ${E(service.icone)} **${service.nom}** : ${raison}.`);
  }
  return {
    content: lignes.join('\n').slice(0, 2000),
    components: [new ActionRowBuilder().addComponents(menu), new ActionRowBuilder().addComponents(poser)],
    allowedMentions: { parse: [] },
  };
}

/** Ce qui est coché dans le menu du message de choix */
function coches(message) {
  const menu = (message?.components || []).flatMap((rangee) => rangee.components || []).find((c) => c.customId === 'panel:c');
  return (menu?.options || []).filter((option) => option.default).map((option) => option.value);
}

/** Ce qui empêche de poser un panneau dans ce salon ('' si tout va bien) */
function empechement(interaction) {
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) return 'Lance cette commande dans un salon de texte : celui qui portera le panneau.';
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return 'Il te faut « Gérer le serveur » pour poser ce panneau.';
  if (!interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    return 'Je ne peux pas écrire ici. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».';
  }
  return '';
}

/** La phrase à dire quand rien n'est prêt : ce qu'il faut régler, service par service */
function rienDePret(interaction) {
  const { absents } = etat(interaction);
  return ['Rien n\'est encore prêt pour un panneau sur ce serveur :', ...absents.map(({ service, raison }) => `> ${E(service.icone)} **${service.nom}** : ${raison}.`)].join('\n').slice(0, 1900);
}

/* ═══════════ /panel ═══════════ */
const data = new SlashCommandBuilder()
  .setName('panel')
  .setDescription('🧩・Pose un seul panneau pour tout : tickets, signalements, partenariats, idées')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const probleme = empechement(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const message = choix(interaction);
  if (!message) {
    await refuser(interaction, rienDePret(interaction));
    return;
  }
  await interaction.reply({ ...message, ...PRIVE });
}

/* Le menu : « panel:c ». Ce qui vient d'être coché est écrit dans le menu lui-même. */
async function cocher(interaction) {
  const message = choix(interaction, interaction.values || []);
  if (!message) {
    await remplacer(interaction, { content: `${E('non')} ${rienDePret(interaction)}`, components: [] });
    return;
  }
  await remplacer(interaction, message);
}

/* Le bouton « Poser le panneau ici » : « panel:p » */
async function poser(interaction) {
  const voulus = coches(interaction.message);
  if (!voulus.length) {
    await refuser(interaction, 'Coche au moins un service dans le menu, puis reclique.');
    return;
  }
  await poserServices(interaction, voulus);
}

/**
 * Pose le panneau avec ces services, s'ils sont prêts : le bouton « Poser le panneau ici », et
 * la boîte à idées de /poulpi (le seul service « suggestions »).
 */
async function poserServices(interaction, voulus) {
  const probleme = empechement(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  // Un réglage a pu changer depuis l'ouverture du menu : seuls les services encore prêts sont posés
  const { prets, absents } = etat(interaction);
  const retenus = prets.filter((s) => voulus.includes(s.cle));
  if (!retenus.length) {
    const raisons = absents.filter(({ service }) => voulus.includes(service.cle)).map(({ service, raison }) => `> ${E(service.icone)} **${service.nom}** : ${raison}.`);
    await refuser(interaction, raisons.length ? ['Ce n\'est pas encore prêt sur ce serveur :', ...raisons].join('\n') : 'Coche au moins un service dans le menu, puis reclique.');
    return;
  }
  const { reglages, channel: salon } = interaction;
  await accuserLeClic(interaction);
  try {
    await Habillage.envoyer(salon, panneau(reglages, retenus.map((s) => s.cle)), { reglages, motif: retenus.length === 1 && retenus[0].cle === 'suggestions' ? 'idees' : 'panneau' });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
    return;
  }
  await remplacer(interaction, {
    content: [
      `${E('ok')} Panneau posé, avec : ${retenus.map((s) => `${E(s.icone)} ${s.nom}`).join(' · ')}.`,
      '> Chaque bouton fait ce que ferait son panneau séparé. Les réglages restent ceux de `/poulpi` (menu « Régler »).',
      'Pour changer son texte : clic droit dessus > Applications > Modifier l\'embed. Pour le retirer : supprime le message.',
      Habillage.manque(reglages, salon),
    ].filter(Boolean).join('\n'),
    embeds: [],
    components: [],
  });
}

/* Le menu et le bouton du message de choix : « panel:c », « panel:p » */
async function aiguiller(interaction, [action]) {
  if (horsServeur(interaction)) return;
  if (action === 'c') await cocher(interaction);
  else if (action === 'p') await poser(interaction);
  else await refuser(interaction, "Ce bouton n'est plus pris en charge.");
}

module.exports = {
  // Plus de commande « / » : on le pose depuis /poulpi (« Poser ici… »)
  commandes: [],
  composants: { panel: aiguiller },
  execute,
  poserServices,
  SERVICES,
  panneau,
  coches,
};
