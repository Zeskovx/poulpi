// ─────────────────────────────────────────────────────────────
//  tickets.js — parler à l'équipe, en privé
//
//  /ticket-panel   pose le panneau des tickets dans le salon
//
//  Un bouton par MOTIF (utils/ticket-motifs.js : aide, lot gagné,
//  candidature). Le membre répond aux questions du motif dans un
//  formulaire, et un SALON PRIVÉ s'ouvre entre lui et l'équipe : il porte
//  un numéro, et son premier message une bannière où Poulpi tient le
//  ticket numéroté. Deux boutons dans le ticket :
//    « C'est réglé »       le membre prévient l'équipe ;
//    « Fermer le ticket »  l'équipe ferme : le salon est supprimé.
//  L'ouverture et la fermeture laissent chacune une ligne dans le salon
//  des logs du serveur (/poulpi (« Logs de modération »)).
//
//  /poulpi (« Tickets ») choisit le rôle de l'équipe, la catégorie où ranger
//  les tickets, et la transcription. Sans réglage : la catégorie du
//  panneau, les personnes qui peuvent gérer les salons, pas de
//  transcription.
//
//  Rien n'est gardé par le bot : un seul ticket par membre, reconnu au
//  sujet de son salon (utils/salons-prives.js), où sont aussi écrits son
//  motif et son numéro, et aucune copie des échanges. Fermé, le ticket
//  disparaît. Si le serveur a demandé la TRANSCRIPTION, le bot relit le
//  ticket au moment de sa fermeture et en joint le texte à la ligne du
//  salon des logs (utils/transcription.js) : le membre en est prévenu dès
//  l'ouverture, et le bot, lui, n'en garde toujours rien.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const Prives = require('../utils/salons-prives');
const Journal = require('../utils/journal');
const Transcription = require('../utils/transcription');
const Habillage = require('../utils/habillage');
const Motifs = require('../utils/ticket-motifs');
const { attente } = require('../utils/hasard');
const { E } = require('../utils/emojis');
const { encart, MARQUES } = require('../utils/encarts');
const { brut, bloc } = require('../utils/texte');
const { SALONS_TEXTE } = require('../utils/salons');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const SORTE = 't'; // la lettre des tickets dans le sujet de leur salon
const PAUSE = 30000; // entre deux ouvertures par la même personne
const GRIS = 0x5c6b62;
const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart

/* ═══════════ /ticket-panel ═══════════ */
const data = new SlashCommandBuilder()
  .setName('ticket-panel')
  .setDescription('🎫・Pose le panneau des tickets : un salon privé entre un membre et l\'équipe')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) => o
    .setName('motifs')
    .setDescription('Les motifs proposés sur le panneau (sans rien choisir : aide et lot gagné)')
    .addChoices(...Motifs.CHOIX.map((choix) => ({ name: choix.nom, value: choix.cles.join(',') }))));

/** Le bouton d'un motif : « ticket:o:<motif> » */
const boutonDe = (motif, premier) => new ButtonBuilder()
  .setCustomId(`ticket:o:${motif.cle}`)
  .setLabel(motif.bouton)
  .setEmoji(E(motif.icone))
  .setStyle(premier ? ButtonStyle.Primary : ButtonStyle.Secondary);

/**
 * Le panneau : son texte, et un bouton par motif.
 * @param {object} reglages
 * @param {string[]} [cles] - les motifs proposés (utils/ticket-motifs.js)
 * @param {object} [o]
 * @param {boolean} [o.transcription] - le serveur garde une transcription des tickets : le panneau le dit
 */
function panneau(reglages, cles = Motifs.PAR_DEFAUT, { transcription = false } = {}) {
  const motifs = Motifs.lire(cles);
  const plusieurs = motifs.length > 1;
  const embed = encart(reglages).setDescription(
    [
      `## ${E('ticket')} Besoin de l'équipe ?`,
      plusieurs
        ? "> Choisis le motif de ta demande : un salon privé s'ouvre entre toi et l'équipe."
        : "> Clique sur le bouton : un salon privé s'ouvre entre toi et l'équipe.",
      '> Explique ta demande, on te répond dès que possible.',
      ...(plusieurs ? [VIDE, '**Les motifs**', ...motifs.map((m) => `> ${E(m.icone)} **${m.titre}** : ${m.resume}`)] : []),
      VIDE,
      '**Bon à savoir**',
      "> Un seul ticket à la fois, et un peu de patience : l'équipe est bénévole.",
      transcription
        ? "> Fermé, le ticket est supprimé. L'équipe en garde une transcription."
        : "> Fermé, le ticket est supprimé : rien n'en est gardé.",
    ].join('\n'),
  );
  const rangee = new ActionRowBuilder().addComponents(
    plusieurs
      ? motifs.map((m, i) => boutonDe(m, i === 0))
      // Un seul motif : le bouton dit simplement ce qu'il fait
      : [new ButtonBuilder().setCustomId(`ticket:o:${motifs[0].cle}`).setLabel('Ouvrir un ticket').setEmoji(E('ticket')).setStyle(ButtonStyle.Primary)],
  );
  return { embeds: [embed], components: [rangee] };
}

/** Ce que le bot doit pouvoir faire sur le serveur pour ouvrir des tickets ('' si tout va bien) */
function manqueAuBot(interaction) {
  if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    return 'Il me manque la permission « Gérer les salons » : sans elle, je ne peux ni ouvrir ni fermer un ticket. Ajoute-la à mon rôle.';
  }
  return '';
}

/** Pourquoi les tickets ne peuvent pas figurer sur le panneau de /panel ('' s'ils le peuvent) */
const indisponible = (interaction) => (manqueAuBot(interaction) ? 'il me manque la permission « Gérer les salons »' : '');

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) {
    await refuser(interaction, 'Lance cette commande dans un salon de texte : celui qui portera le panneau des tickets.');
    return;
  }
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    await refuser(interaction, 'Il te faut « Gérer le serveur » pour poser ce panneau.');
    return;
  }
  if (!interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    await refuser(interaction, 'Je ne peux pas écrire ici. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».');
    return;
  }
  const probleme = manqueAuBot(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  await patienterEnPrive(interaction);
  const cles = Motifs.depuis(interaction.options.getString('motifs'));
  try {
    await Habillage.envoyer(salon, panneau(interaction.reglages, cles, { transcription: Transcription.active(interaction.guild, interaction.reglages) }), { reglages: interaction.reglages, motif: 'tickets' });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
    return;
  }
  // Ce que le serveur a réglé, et ce qui se passe sans réglage
  const { role: roleId, categorie: categorieId } = interaction.reglages.tickets;
  const role = roleId ? interaction.guild.roles.cache.get(roleId) : null;
  const categorie = categorieId ? interaction.guild.channels.cache.get(categorieId) : null;
  const lignes = [
    `${E('ok')} Panneau des tickets posé, avec : ${Motifs.lire(cles).map((m) => `${E(m.icone)} ${m.titre}`).join(' · ')}.`,
    '> Chaque ticket est un salon privé : seuls le membre, l\'équipe et moi le voyons. Fermé, il est supprimé.',
    role
      ? `> ${E('bouclier')} L'équipe : le rôle **${brut(role.name.slice(0, 40))}**, prévenu à chaque ticket.`
      : `> ${E('bouclier')} Aucun rôle d'équipe n'est réglé : seules les personnes qui peuvent gérer les salons verront les tickets.`,
    categorie
      ? `> ${E('ticket')} Les tickets s'ouvrent dans la catégorie **${brut(categorie.name.slice(0, 40))}**.`
      : `> ${E('ticket')} Les tickets s'ouvrent dans la catégorie de ce salon.`,
    Transcription.active(interaction.guild, interaction.reglages)
      ? `> ${E('citation')} À la fermeture, une transcription du ticket est jointe au salon des logs. Le panneau et chaque ticket le disent aux membres.`
      : '',
    'Pour changer le rôle, la catégorie ou la transcription : `/poulpi` (réglage « Tickets »). Pour d\'autres motifs : repose le panneau, les motifs se cochent dans `/poulpi` > « Poser ici… » > Tickets. Pour changer son texte : clic droit dessus > Applications > Modifier l\'embed.',
    Habillage.manque(interaction.reglages, salon),
  ];
  await direEnPrive(interaction, lignes.filter(Boolean).join('\n'));
}

/* ─────────── Ouvrir ─────────── */

/** Le formulaire d'un motif : ses questions. « ticket:m:<motif> » */
function formulaire(cle) {
  const motif = Motifs.trouver(cle);
  const champs = motif.questions.map((q) => {
    const champ = new TextInputBuilder()
      .setCustomId(q.id)
      .setLabel(q.label)
      .setStyle(q.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(q.requis !== false)
      .setMaxLength(q.max);
    if (q.min) champ.setMinLength(q.min);
    if (q.exemple) champ.setPlaceholder(q.exemple);
    return new ActionRowBuilder().addComponents(champ);
  });
  return new ModalBuilder().setCustomId(`ticket:m:${motif.cle}`).setTitle(motif.formulaire).addComponents(...champs);
}

/**
 * Le bouton « Ticket » de /panel et celui des panneaux posés avant les motifs (« ticket:o »,
 * sans motif) : le membre choisit d'abord le sien, en privé.
 */
async function choisir(interaction) {
  const motifs = Motifs.lire(Motifs.PAR_DEFAUT);
  await direEnPrive(interaction, {
    content: [`${E('ticket')} **Quel est le motif de ta demande ?**`, ...motifs.map((m) => `> ${E(m.icone)} **${m.titre}** : ${m.resume}`)].join('\n'),
    components: [new ActionRowBuilder().addComponents(motifs.map((m, i) => boutonDe(m, i === 0)))],
  });
}

/* Un bouton du panneau : « ticket:o:<motif> » */
async function demander(interaction, cle) {
  const deja = Prives.dejaOuvert(interaction.guild, SORTE, interaction.user.id);
  if (deja) {
    await direEnPrive(interaction, `Tu as déjà un ticket ouvert : <#${deja.id}>. Écris dedans, l'équipe le lira.`);
    return;
  }
  if (!Object.hasOwn(Motifs.MOTIFS, cle || '')) {
    await choisir(interaction);
    return;
  }
  await interaction.showModal(formulaire(cle));
}

/** Les deux boutons d'un ticket. `regle` : le membre a déjà dit que sa demande est réglée. */
function boutons(regle = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket:r').setLabel(regle ? 'Demande réglée' : "C'est réglé").setEmoji(E('ok')).setStyle(regle ? ButtonStyle.Secondary : ButtonStyle.Success).setDisabled(regle),
    new ButtonBuilder().setCustomId('ticket:f').setLabel('Fermer le ticket').setEmoji(E('cadenas')).setStyle(ButtonStyle.Secondary),
  );
}

/* Le formulaire envoyé : « ticket:m:<motif> » ➜ le salon privé */
async function ouvrir(interaction, cle) {
  const { guild, user, reglages } = interaction;
  const motif = Motifs.trouver(cle);
  if (manqueAuBot(interaction)) {
    await refuser(interaction, 'Je ne peux plus ouvrir de ticket : il me manque la permission « Gérer les salons ». Préviens l\'équipe.');
    return;
  }
  const deja = Prives.dejaOuvert(guild, SORTE, user.id);
  if (deja) {
    await direEnPrive(interaction, `Tu as déjà un ticket ouvert : <#${deja.id}>. Écris dedans, l'équipe le lira.`);
    return;
  }
  const secondes = attente(user.id, 'ticket', PAUSE);
  if (secondes) {
    await refuser(interaction, `Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  await patienterEnPrive(interaction);
  // Les réponses du membre, question par question (une question facultative peut rester vide)
  const reponses = motif.questions
    .map((q) => {
      let texte = '';
      try {
        texte = String(interaction.fields.getTextInputValue(q.id) || '').trim().slice(0, q.max);
      } catch {
        // Un formulaire resté ouvert pendant une mise à jour du bot n'a pas forcément ce champ
      }
      return { label: q.label, texte };
    })
    .filter((r) => r.texte);
  const numero = Prives.numeroDe(interaction.id);
  try {
    const role = reglages.tickets.role ? guild.roles.cache.get(reglages.tickets.role) : null;
    const salon = await Prives.ouvrir({
      guild,
      auteur: user,
      sorte: SORTE,
      nom: `${motif.salon}・${numero}・${user.username}`,
      phrase: `Ticket n°${numero} (${motif.titre}) de ${user.username}`,
      // La catégorie réglée, sinon celle du salon qui porte le panneau
      categorieId: reglages.tickets.categorie || interaction.channel?.parentId || null,
      roleId: role?.id || null,
      motif: motif.cle,
      numero,
    });
    // La marque « Ticket » : ce message porte une bannière faite pour lui, il ne se modifie pas à la main
    const embed = encart(reglages, { marque: MARQUES.ticket }).setDescription(
      [
        `## ${E(motif.icone)} ${motif.titre} · ticket n°${numero}`,
        `> Ouvert par <@${user.id}> (${brut(interaction.member?.displayName || user.username)}).`,
        `> ${motif.accueil}`,
        // Le membre sait, avant d'écrire, que l'équipe gardera une copie de ce ticket
        ...(Transcription.active(guild, reglages) ? [`> ${E('citation')} À la fermeture, une transcription de ce ticket est remise à l'équipe.`] : []),
        VIDE,
        // Chaque réponse dans un bloc : rien n'y est interprété, ni lien déguisé ni mention
        ...reponses.flatMap((r) => [`**${r.label}**`, bloc(r.texte)]),
        `> ${E('ok')} Demande réglée ? Clique sur **C'est réglé** : l'équipe fermera le ticket.`,
      ].join('\n').slice(0, 4096),
    );
    // Le membre est prévenu, et le rôle de l'équipe s'il y en a un. Sur la bannière : Poulpi
    // tient le ticket numéroté, et le grand mot est le motif.
    await Habillage.envoyer(salon, {
      content: `<@${user.id}>${role ? ` <@&${role.id}>` : ''}`,
      embeds: [embed],
      components: [boutons()],
      allowedMentions: { users: [user.id], roles: role ? [role.id] : [] },
    }, { reglages, motif: 'ticket', titre: motif.titre, phrase: `Ouvert le ${Prives.jour()}`, numero });
    await direEnPrive(interaction, `${E('ok')} Ton ticket n°${numero} est ouvert : <#${salon.id}>`);
    // Dans le salon des logs : qui, quand, pour quel motif. Jamais ce que le membre a écrit.
    await Journal.noter(guild, reglages, {
      titre: `${E('ticket')} Ticket ouvert`,
      lignes: [`**Ticket** ➜ n°${numero} · ${motif.titre}`, `**Ouvert par** ➜ <@${user.id}>`, `**Salon** ➜ <#${salon.id}>`],
    });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le ticket n'a pas pu être ouvert. Préviens l'équipe : il me faut « Gérer les salons », et la catégorie des tickets ne doit pas être pleine (50 salons)."));
  }
}

/* ─────────── Dans le ticket ─────────── */

/* « C'est réglé » : « ticket:r ». Le membre prévient l'équipe, qui n'a plus qu'à fermer. */
async function regler(interaction) {
  const lu = Prives.lire(interaction.channel);
  if (!lu || lu.sorte !== SORTE) {
    await refuser(interaction, 'Ce bouton ne marche que dans un ticket.');
    return;
  }
  const roleId = interaction.reglages.tickets.role;
  if (interaction.user.id !== lu.auteur && !Prives.estEquipe(interaction, roleId)) {
    await refuser(interaction, 'Seule la personne qui a ouvert le ticket peut faire ça.');
    return;
  }
  // « C'est réglé » se grise ; « Fermer le ticket » reste, pour l'équipe
  await interaction.update({ components: [boutons(true)] });
  const role = roleId ? interaction.guild.roles.cache.get(roleId) : null;
  const embed = encart(interaction.reglages, { couleur: config.couleurOk }).setDescription(
    `## ${E('ok')} Demande réglée\n> <@${interaction.user.id}> indique que la demande est réglée : l'équipe peut fermer le ticket.\n> Une dernière question ? Écris-la ici avant la fermeture.`,
  );
  await interaction.followUp(Habillage.poser({
    ...(role ? { content: `<@&${role.id}>` } : {}),
    embeds: [embed],
    allowedMentions: { roles: role ? [role.id] : [] },
  }, { reglages: interaction.reglages, salon: interaction.channel }));
}

/* « Fermer le ticket » : « ticket:f ». Réservé à l'équipe : le salon est supprimé. */
async function fermer(interaction, anciens) {
  const salon = interaction.channel ?? (await interaction.client.channels.fetch(interaction.channelId).catch(() => null));
  // Les tickets des anciens panneaux étaient des fils privés : ils se ferment encore, à l'ancienne
  if (salon?.isThread?.()) {
    await fermerUnFil(interaction, salon, anciens);
    return;
  }
  const lu = Prives.lire(salon);
  if (!lu || lu.sorte !== SORTE) {
    await refuser(interaction, 'Ce bouton ferme un ticket : il ne marche que dans son salon.');
    return;
  }
  if (!Prives.estEquipe(interaction, interaction.reglages.tickets.role)) {
    await direEnPrive(interaction, {
      embeds: [encart(interaction.reglages, { couleur: GRIS }).setDescription(
        `## ${E('cadenas')} Réservé à l'équipe\n> Seule l'équipe ferme un ticket.\n> Ta demande est réglée ? Clique sur **C'est réglé**, l'équipe s'occupe du reste.`,
      )],
    });
    return;
  }
  const depuis = Prives.ouvertDepuis(salon);
  // Un ticket ouvert avant les motifs n'a ni numéro ni motif dans son sujet
  const motif = lu.numero ? Motifs.trouver(lu.motif).titre : '';
  // La transcription, si le serveur l'a demandée, est faite avant que le salon disparaisse
  const copie = await Prives.fermer(interaction, 'Ticket fermé', {
    note: Transcription.active(interaction.guild, interaction.reglages) ? "Une transcription est remise à l'équipe." : '',
    avant: () => Transcription.pourLeJournal(salon, interaction.reglages, { titre: 'TICKET', numero: lu.numero, motif, auteurId: lu.auteur, fermePar: interaction.user }),
  });
  if (copie === false) return;
  await Journal.noter(interaction.guild, interaction.reglages, {
    titre: `${E('ticket')} Ticket fermé`,
    couleur: GRIS,
    lignes: [
      lu.numero ? `**Ticket** ➜ n°${lu.numero} · ${motif}` : '',
      `**Ticket de** ➜ <@${lu.auteur}>`,
      `**Fermé par** ➜ <@${interaction.user.id}>`,
      depuis ? `**Resté ouvert** ➜ ${depuis}` : '',
      copie?.ligne,
    ],
    fichiers: copie?.fichiers || [],
  });
}

/** Un ancien ticket (un fil privé) : verrouillé puis rangé, comme avant. « ticket:f:<membre>:<rôle> » */
async function fermerUnFil(interaction, fil, [auteurId, roleId]) {
  const duStaff = interaction.memberPermissions.any([PermissionFlagsBits.ManageThreads, PermissionFlagsBits.ManageMessages]) || (roleId && roleId !== '0' && interaction.member.roles.cache.has(roleId));
  if (interaction.user.id !== auteurId && !duStaff) {
    await refuser(interaction, "Seuls l'auteur du ticket et le staff peuvent le fermer.");
    return;
  }
  try {
    await interaction.reply({
      embeds: [encart(interaction.reglages, { couleur: GRIS }).setDescription(`## ${E('cadenas')} Ticket fermé\n> Fermé par <@${interaction.user.id}>. Ce fil est verrouillé et rangé.`)],
    });
    await fil.setLocked(true, `Ticket fermé par ${interaction.user.username}`);
    await fil.setArchived(true, `Ticket fermé par ${interaction.user.username}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le ticket n'a pas pu être fermé : il me faut « Gérer les fils »."));
  }
}

/* Les boutons et le formulaire : « ticket:o:<motif> », « ticket:m:<motif> », « ticket:r », « ticket:f » */
async function aiguiller(interaction, [action, ...suite]) {
  if (horsServeur(interaction)) return;
  if (action === 'm' && interaction.isModalSubmit?.()) await ouvrir(interaction, suite[0]);
  else if (action === 'r') await regler(interaction);
  else if (action === 'f') await fermer(interaction, suite);
  else await demander(interaction, suite[0]);
}

module.exports = {
  // Plus de commande « / » : tout se pose et se règle depuis /poulpi
  commandes: [],
  execute,
  composants: { ticket: aiguiller },
  SORTE,
  panneau,
  formulaire,
  indisponible,
};
