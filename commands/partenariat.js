// ─────────────────────────────────────────────────────────────
//  partenariat.js — les partenariats, du premier clic à la publication
//
//  /panel-partenariat   pose le panneau « Faire un partenariat »
//
//  1. Le membre clique : le RÈGLEMENT du serveur s'affiche, pour lui seul,
//     avec « J'accepte » et « Je refuse ».
//  2. S'il accepte, un TICKET privé s'ouvre (un seul par membre, supprimé
//     à la fermeture). Il porte un numéro, et son premier message la
//     bannière des partenariats : Poulpi et son copain vert.
//  3. Dès l'ouverture, le bot y poste la PUB DU SERVEUR, puis demande au
//     partenaire d'envoyer la sienne (bouton « Envoyer ma pub »).
//  4. L'équipe tranche avec ses boutons : « Partenariat validé » (la pub
//     du partenaire est publiée dans le salon choisi), « Refusé », « Fermer ».
//
//  Tout se règle avec /poulpi (« Partenariats ») : le règlement, la pub (texte,
//  lien d'invitation, image), le salon de publication, le rôle de
//  l'équipe, la catégorie des tickets, le titre et la couleur du panneau.
//  Sans règlement ou sans pub, le bot ne plante pas : il dit à l'admin
//  quoi régler.
//
//  L'ouverture, la validation et la fermeture laissent chacune une ligne
//  dans le salon des logs du serveur (/poulpi (« Logs de modération »)).
//
//  Rien n'est gardé par le bot : le ticket est reconnu au sujet de son
//  salon, et la pub du partenaire est relue dans le message où le bot l'a
//  affichée.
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
const { attente } = require('../utils/hasard');
const { E } = require('../utils/emojis');
const { encart, MARQUES } = require('../utils/encarts');
const { brut } = require('../utils/texte');
const { SALONS_TEXTE } = require('../utils/salons');
const { patienterEnPrive, accuserLeClic, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const SORTE = 'p'; // la lettre des partenariats dans le sujet de leur salon
const PAUSE = 30000; // entre deux ouvertures par la même personne
const PUB_MAX = 1900; // un message Discord fait 2000 caractères, et une pub est publiée telle quelle
const DERNIERS = 100; // la pub du partenaire est cherchée parmi ces derniers messages du ticket
const BOUTON_PUB = 'part:e:pub'; // le bouton du message qui porte la pub du partenaire : c'est lui qui la fait retrouver
const GRIS = 0x5c6b62;
const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart

const TITRE = 'Partenariats'; // le titre du panneau, tant que le serveur n'a pas écrit le sien

/* ─────────── Ce que le serveur a réglé ─────────── */

/** Ce qui manque pour ouvrir les partenariats : le règlement, la pub */
function manques(reglages) {
  const p = reglages.partenariat;
  return [!p.reglement && 'le règlement des partenariats', !p.pub && 'la pub de ton serveur'].filter(Boolean);
}

/** La phrase à dire quand le partenariat n'est pas prêt : à un admin, quoi régler ; à un membre, qui prévenir */
function pasPret(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return "Les partenariats ne sont pas encore ouverts sur ce serveur. Préviens un admin.";
  return `Avant d'ouvrir les partenariats, il me faut ${manques(interaction.reglages).join(' et ')}. Tout s'écrit avec \`/poulpi\` (réglage « Partenariats »), dans des formulaires.`;
}

/** La pub du serveur, telle qu'elle part : son texte, puis son lien d'invitation s'il n'y est pas déjà écrit */
function pubDuServeur(reglages) {
  const { pub, lien } = reglages.partenariat;
  return [pub, lien && !String(pub || '').includes(lien) ? lien : ''].filter(Boolean).join('\n').slice(0, 2000);
}

/** Le salon où publier la pub d'un partenaire, s'il est réglé et que le bot peut y écrire */
function salonDePublication(interaction) {
  const id = interaction.reglages.partenariat.salon;
  const salon = id ? interaction.guild.channels.cache.get(id) : null;
  if (!salon?.isTextBased?.()) return null;
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
  return salon.permissionsFor(interaction.guild.members.me)?.has(besoin) ? salon : null;
}

/* ─────────── Le panneau ─────────── */
function panneau(reglages, guild) {
  const p = reglages.partenariat;
  const embed = encart(reglages, { couleur: p.couleur })
    .setTitle(`${E('partenaire')} ${p.titre || TITRE}`.slice(0, 256))
    .setDescription(
      [
        `> Tu veux un partenariat avec **${brut(guild.name)}** ?`,
        "> Clique sur le bouton : lis notre règlement, puis un salon privé s'ouvre avec l'équipe.",
        VIDE,
        "> Notre pub t'y attend, et tu nous envoies la tienne.",
      ].join('\n'),
    );
  const rangee = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('part:o').setLabel('Faire un partenariat').setEmoji(E('partenaire')).setStyle(ButtonStyle.Primary),
  );
  return { embeds: [embed], components: [rangee] };
}

/** Pourquoi les partenariats ne peuvent pas figurer sur le panneau de /panel ('' s'ils le peuvent) */
function indisponible(interaction) {
  const manque = manques(interaction.reglages);
  if (manque.length) return `écris d'abord ${manque.join(' et ')} avec \`/poulpi\` (réglage « Partenariats »)`;
  if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) return 'il me manque la permission « Gérer les salons »';
  return '';
}

/* ═══════════ /panel-partenariat ═══════════ */
const data = new SlashCommandBuilder()
  .setName('panel-partenariat')
  .setDescription('🤝・Pose le panneau des partenariats : règlement à accepter, puis ticket privé')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) {
    await refuser(interaction, 'Lance cette commande dans un salon de texte : celui qui portera le panneau.');
    return;
  }
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    await refuser(interaction, 'Il te faut « Gérer le serveur » pour poser ce panneau.');
    return;
  }
  const manque = manques(interaction.reglages);
  if (manque.length) {
    await refuser(interaction, `Avant de poser ce panneau, il me faut ${manque.join(' et ')}. Tout s'écrit avec \`/poulpi\` (réglage « Partenariats »), dans des formulaires.`);
    return;
  }
  if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await refuser(interaction, 'Il me manque la permission « Gérer les salons » : sans elle, je ne peux pas ouvrir le ticket d\'un partenaire. Ajoute-la à mon rôle.');
    return;
  }
  if (!interaction.appPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    await refuser(interaction, 'Je ne peux pas écrire ici. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens ».');
    return;
  }
  await patienterEnPrive(interaction);
  try {
    await Habillage.envoyer(salon, panneau(interaction.reglages, interaction.guild), { reglages: interaction.reglages, motif: 'partenariat' });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
    return;
  }
  const p = interaction.reglages.partenariat;
  const role = p.role ? interaction.guild.roles.cache.get(p.role) : null;
  const publication = salonDePublication(interaction);
  await direEnPrive(
    interaction,
    [
      `${E('ok')} Panneau des partenariats posé.`,
      '> Le membre lit le règlement, l\'accepte, et son ticket s\'ouvre avec la pub du serveur dedans.',
      role
        ? `> ${E('bouclier')} L'équipe : le rôle **${brut(role.name.slice(0, 40))}**, prévenu à chaque ticket.`
        : `> ${E('bouclier')} Aucun rôle d'équipe n'est réglé : seules les personnes qui peuvent gérer les salons verront les tickets.`,
      publication
        ? `> ${E('encart')} « Partenariat validé » publie la pub du partenaire dans ${publication}.`
        : `> ${E('encart')} Aucun salon de publication n'est réglé : « Partenariat validé » ne publiera rien.`,
      'Pour changer tout ça : `/poulpi` (réglage « Partenariats »).',
      Habillage.manque(interaction.reglages, salon),
    ].filter(Boolean).join('\n'),
  );
}

/* ─────────── 1. Le règlement ─────────── */

/* Le bouton du panneau : « part:o ». Le règlement s'affiche, pour le membre seul. */
async function lireLeReglement(interaction) {
  if (manques(interaction.reglages).length) {
    await refuser(interaction, pasPret(interaction));
    return;
  }
  const deja = Prives.dejaOuvert(interaction.guild, SORTE, interaction.user.id);
  if (deja) {
    await direEnPrive(interaction, `Tu as déjà un ticket de partenariat ouvert : <#${deja.id}>.`);
    return;
  }
  const embed = encart(interaction.reglages, { couleur: interaction.reglages.partenariat.couleur })
    .setTitle(`${E('reglement')} Règlement des partenariats`)
    .setDescription(interaction.reglages.partenariat.reglement.slice(0, 4000));
  const choix = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('part:a').setLabel("J'accepte").setEmoji(E('ok')).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('part:n').setLabel('Je refuse').setEmoji(E('non')).setStyle(ButtonStyle.Secondary),
  );
  await direEnPrive(interaction, { content: 'Lis notre règlement. En l\'acceptant, ton ticket de partenariat s\'ouvre.', embeds: [embed], components: [choix] });
}

/* « Je refuse » : « part:n » */
async function refuserLeReglement(interaction) {
  await interaction.update({ content: 'Pas de souci : rien n\'est ouvert. Tu peux revenir quand tu veux.', embeds: [], components: [] });
}

/* ─────────── 2 et 3. Le ticket, la pub du serveur ─────────── */

/** Les boutons de l'équipe. `tranche` : le partenariat est validé ou refusé, il ne reste qu'à fermer. */
function boutonsEquipe(tranche = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('part:v').setLabel('Partenariat validé').setEmoji(E('ok')).setStyle(ButtonStyle.Success).setDisabled(tranche),
    new ButtonBuilder().setCustomId('part:r').setLabel('Refusé').setEmoji(E('non')).setStyle(ButtonStyle.Danger).setDisabled(tranche),
    new ButtonBuilder().setCustomId('part:f').setLabel('Fermer').setEmoji(E('cadenas')).setStyle(ButtonStyle.Secondary),
  );
}

/* « J'accepte » : « part:a » ➜ le ticket s'ouvre, la pub du serveur y est postée */
async function accepter(interaction) {
  const { guild, user, reglages } = interaction;
  if (manques(reglages).length) {
    await refuser(interaction, pasPret(interaction));
    return;
  }
  const deja = Prives.dejaOuvert(guild, SORTE, user.id);
  if (deja) {
    await interaction.update({ content: `Tu as déjà un ticket de partenariat ouvert : <#${deja.id}>.`, embeds: [], components: [] });
    return;
  }
  if (!guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await refuser(interaction, 'Je ne peux pas ouvrir ton ticket : il me manque la permission « Gérer les salons ». Préviens l\'équipe.');
    return;
  }
  const secondes = attente(user.id, 'partenariat', PAUSE);
  if (secondes) {
    await refuser(interaction, `Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  // Le règlement laisse place à l'attente, puis au lien du ticket
  await interaction.update({ content: `${E('sablier')} J'ouvre ton ticket…`, embeds: [], components: [] });
  const p = reglages.partenariat;
  const numero = Prives.numeroDe(interaction.id);
  try {
    const role = p.role ? guild.roles.cache.get(p.role) : null;
    const salon = await Prives.ouvrir({
      guild,
      auteur: user,
      sorte: SORTE,
      nom: `🤝・${numero}・${user.username}`,
      phrase: `Partenariat n°${numero} avec ${user.username}`,
      // La catégorie réglée, sinon celle du salon qui porte le panneau
      categorieId: p.categorie || interaction.channel?.parentId || null,
      roleId: role?.id || null,
      motif: 'partenariat',
      numero,
    });
    const publication = salonDePublication(interaction);

    // 1. L'accueil, avec les boutons de l'équipe. La marque « Ticket » : ce message porte une
    //    bannière faite pour lui, il ne se modifie pas à la main.
    const accueil = encart(reglages, { couleur: p.couleur, marque: MARQUES.ticket }).setDescription(
      [
        `## ${E('partenaire')} Partenariat avec ${brut(interaction.member?.displayName || user.username)} · n°${numero}`,
        `> Ouvert par <@${user.id}>, qui a lu et accepté notre règlement.`,
        // Le partenaire sait, avant d'écrire, que l'équipe gardera une copie de ce ticket
        ...(Transcription.active(guild, reglages) ? [`> ${E('citation')} À la fermeture, une transcription de ce ticket est remise à l'équipe.`] : []),
        VIDE,
        '**Comment ça se passe**',
        '> **1.** Notre pub est juste en dessous : publie-la sur ton serveur.',
        '> **2.** Envoie la tienne avec le bouton **Envoyer ma pub**.',
        publication
          ? `> **3.** L'équipe relit, puis valide : ta pub est publiée dans <#${publication.id}>.`
          : "> **3.** L'équipe relit, puis valide le partenariat.",
      ].join('\n'),
    );
    await Habillage.envoyer(salon, {
      content: `<@${user.id}>${role ? ` <@&${role.id}>` : ''}`,
      embeds: [accueil],
      components: [boutonsEquipe()],
      allowedMentions: { users: [user.id], roles: role ? [role.id] : [] },
    }, { reglages, motif: 'partenaire', phrase: `Ticket n°${numero} · ouvert le ${Prives.jour()}` });

    // 2. La pub du serveur, telle qu'elle doit être publiée chez le partenaire : elle ne notifie personne
    const pub = { content: pubDuServeur(reglages), allowedMentions: { parse: [] } };
    if (p.image) {
      try {
        pub.embeds = [encart(reglages, { couleur: p.couleur }).setImage(p.image)];
      } catch {
        // Une image devenue invalide n'empêche pas de poster la pub
      }
    }
    pub.components = [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('part:c').setLabel('Copier notre pub').setEmoji(E('citation')).setStyle(ButtonStyle.Secondary),
    )];
    await salon.send(pub);

    // 3. Au partenaire d'envoyer la sienne
    await salon.send({
      content: `${E('encart')} <@${user.id}> à toi : envoie la pub de ton serveur avec le bouton ci-dessous. Elle s'affichera ici telle qu'elle sera publiée.`,
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('part:e').setLabel('Envoyer ma pub').setEmoji(E('crayon')).setStyle(ButtonStyle.Primary),
      )],
      allowedMentions: { parse: [] },
    });

    await interaction.editReply({ content: `${E('ok')} Règlement accepté. Ton ticket n°${numero} est ouvert : <#${salon.id}>` });
    // Dans le salon des logs : qui et quand. Jamais ce qui se dit dans le ticket.
    await Journal.noter(guild, reglages, {
      titre: `${E('partenaire')} Ticket de partenariat ouvert`,
      lignes: [`**Ticket** ➜ n°${numero}`, `**Ouvert par** ➜ <@${user.id}>`, `**Salon** ➜ <#${salon.id}>`],
    });
  } catch (e) {
    await interaction.editReply({ content: `${E('non')} ${expliquer(e, "Ton ticket n'a pas pu être ouvert. Préviens l'équipe : il me faut « Gérer les salons », et la catégorie des tickets ne doit pas être pleine (50 salons).")}` }).catch(() => {});
  }
}

/* « Copier notre pub » : « part:c ». Dans un bloc : copiée depuis le message, elle perdrait sa mise en forme. */
async function copier(interaction) {
  const texte = pubDuServeur(interaction.reglages);
  if (!texte) {
    await refuser(interaction, "La pub de ce serveur n'est plus réglée.");
    return;
  }
  const entete = `${E('citation')} **Notre pub, à publier sur ton serveur**\nCopie tout le bloc ci-dessous et colle-le tel quel.\n`;
  await direEnPrive(interaction, `${entete}\`\`\`\n${texte.replace(/`/g, 'ˋ').slice(0, 1990 - entete.length - 8)}\n\`\`\``);
}

/* ─────────── La pub du partenaire ─────────── */

/** Le ticket de partenariat où l'on se trouve : { auteur }, ou null */
function ticketIci(interaction) {
  const lu = Prives.lire(interaction.channel);
  return lu && lu.sorte === SORTE ? lu : null;
}

/** Parmi les derniers messages du ticket : celui où le bot a affiché la pub du partenaire */
async function messageDeLaPub(salon, client) {
  const recents = await salon.messages.fetch({ limit: DERNIERS }).catch(() => null);
  if (!recents) return null;
  return [...recents.values()].find((m) => m.author?.id === client.user.id
    && (m.components || []).some((rangee) => (rangee.components || []).some((c) => c.customId === BOUTON_PUB))) || null;
}

/* « Envoyer ma pub » ou « Modifier ma pub » : « part:e ». Le partenaire, ou l'équipe à sa place. */
async function ecrireLaPub(interaction) {
  const ticket = ticketIci(interaction);
  if (!ticket) {
    await refuser(interaction, 'Ce bouton ne marche que dans un ticket de partenariat.');
    return;
  }
  if (interaction.user.id !== ticket.auteur && !Prives.estEquipe(interaction, interaction.reglages.partenariat.role)) {
    await refuser(interaction, "Seuls le partenaire et l'équipe peuvent envoyer cette pub.");
    return;
  }
  // La pub déjà envoyée pré-remplit le formulaire. Discord attend la fenêtre sous trois
  // secondes : si le salon tarde à répondre, elle s'ouvre vide.
  const ancienne = await Promise.race([
    messageDeLaPub(interaction.channel, interaction.client),
    new Promise((fait) => setTimeout(() => fait(null), 1800)),
  ]);
  const champ = new TextInputBuilder()
    .setCustomId('pub')
    .setLabel("Ta pub, telle qu'elle sera publiée")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(20)
    .setMaxLength(PUB_MAX)
    .setPlaceholder('Colle ici la pub de ton serveur : nom, description, lien d\'invitation…');
  if (ancienne?.content) champ.setValue(ancienne.content.slice(0, PUB_MAX));
  await interaction.showModal(new ModalBuilder().setCustomId('part:p').setTitle('La pub de ton serveur').addComponents(new ActionRowBuilder().addComponents(champ)));
}

/* Le formulaire envoyé : « part:p » ➜ la pub s'affiche dans le ticket, telle qu'elle sera publiée */
async function recevoirLaPub(interaction) {
  const ticket = ticketIci(interaction);
  if (!ticket) {
    await refuser(interaction, 'Ce formulaire ne marche que dans un ticket de partenariat.');
    return;
  }
  if (interaction.user.id !== ticket.auteur && !Prives.estEquipe(interaction, interaction.reglages.partenariat.role)) {
    await refuser(interaction, "Seuls le partenaire et l'équipe peuvent envoyer cette pub.");
    return;
  }
  const texte = String(interaction.fields.getTextInputValue('pub') || '').trim().slice(0, PUB_MAX);
  if ([...texte].length < 20) {
    await refuser(interaction, 'Cette pub est bien courte : vingt caractères au moins.');
    return;
  }
  await patienterEnPrive(interaction);
  // Publiée telle quelle, avec ses émojis et sa mise en forme, mais sans notifier personne
  const charge = {
    content: texte,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(BOUTON_PUB).setLabel('Modifier ma pub').setEmoji(E('crayon')).setStyle(ButtonStyle.Secondary),
    )],
    allowedMentions: { parse: [] },
  };
  try {
    const ancienne = await messageDeLaPub(interaction.channel, interaction.client);
    if (ancienne) await ancienne.edit(charge);
    else await interaction.channel.send(charge);
    await direEnPrive(interaction, `${E('ok')} ${ancienne ? 'Ta pub est mise à jour' : 'Ta pub est affichée dans le ticket'}, telle qu'elle sera publiée. Une faute ? Clique sur « Modifier ma pub ».`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Ta pub n'a pas pu être affichée."));
  }
}

/* ─────────── 4. L'équipe tranche ─────────── */

/** Le clic vient-il de l'équipe, dans un ticket de partenariat ? Sinon, la raison est dite. */
async function ticketPourLEquipe(interaction) {
  const ticket = ticketIci(interaction);
  if (!ticket) {
    await refuser(interaction, 'Ce bouton ne marche que dans un ticket de partenariat.');
    return null;
  }
  if (!Prives.estEquipe(interaction, interaction.reglages.partenariat.role)) {
    await refuser(interaction, "Ces boutons sont ceux de l'équipe.");
    return null;
  }
  return ticket;
}

/* « Partenariat validé » : « part:v ». La pub du partenaire part dans le salon de publication. */
async function valider(interaction) {
  const ticket = await ticketPourLEquipe(interaction);
  if (!ticket) return;
  const { reglages, guild } = interaction;
  const publication = salonDePublication(interaction);
  await accuserLeClic(interaction);
  let suite = '';
  try {
    if (publication) {
      const pub = await messageDeLaPub(interaction.channel, interaction.client);
      if (!pub?.content) {
        await refuser(interaction, 'Le partenaire n\'a pas encore envoyé sa pub avec le bouton « Envoyer ma pub ». Demande-lui de le faire (ou colle-la toi-même avec ce bouton), puis reclique.');
        return;
      }
      // La pub d'abord, seule et sans notifier personne ; puis le remerciement
      await publication.send({ content: pub.content.slice(0, 2000), allowedMentions: { parse: [] } });
      await Habillage.envoyer(publication, {
        embeds: [encart(reglages, { couleur: config.couleurOk }).setDescription(
          `## ${E('partenaire')} Nouveau partenaire !\n> Un grand merci à <@${ticket.auteur}> pour ce partenariat.\n> Passe faire un tour sur son serveur, ça fait toujours plaisir.`,
        )],
        allowedMentions: { parse: [] },
      }, { reglages, motif: 'merci' });
      suite = ` Ta pub est en ligne dans <#${publication.id}>.`;
    }
    await interaction.editReply({ components: [boutonsEquipe(true)] });
    await interaction.followUp({
      content: `${E('ok')} <@${ticket.auteur}> ton partenariat est **validé** par <@${interaction.user.id}> !${suite}`,
      allowedMentions: { users: [ticket.auteur] },
    });
    if (!publication) {
      await direEnPrive(interaction, reglages.partenariat.salon
        ? "Je n'ai rien publié : je ne peux pas écrire dans le salon de publication. Publie sa pub toi-même, ou corrige le salon avec `/poulpi` (réglage « Partenariats »)."
        : "Je n'ai rien publié : aucun salon de publication n'est réglé. Publie sa pub toi-même, ou choisis le salon avec `/poulpi` (réglage « Partenariats »).");
    }
    await Journal.noter(guild, reglages, {
      titre: `${E('partenaire')} Partenariat validé`,
      couleur: config.couleurOk,
      lignes: [
        ticket.numero ? `**Ticket** ➜ n°${ticket.numero}` : '',
        `**Partenaire** ➜ <@${ticket.auteur}>`,
        `**Validé par** ➜ <@${interaction.user.id}>`,
        publication ? `**Publié dans** ➜ <#${publication.id}>` : '',
      ],
    });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le partenariat n'a pas pu être validé."));
  }
}

/* « Refusé » : « part:r » */
async function decliner(interaction) {
  const ticket = await ticketPourLEquipe(interaction);
  if (!ticket) return;
  await interaction.update({ components: [boutonsEquipe(true)] });
  await interaction.followUp({
    content: `${E('non')} <@${ticket.auteur}> ce partenariat est **refusé** par <@${interaction.user.id}>. Merci de l'avoir proposé.`,
    allowedMentions: { users: [ticket.auteur] },
  });
}

/* « Fermer » : « part:f ». Le salon est supprimé. */
async function fermer(interaction) {
  const ticket = await ticketPourLEquipe(interaction);
  if (!ticket) return;
  const salon = interaction.channel;
  const depuis = Prives.ouvertDepuis(salon);
  // La transcription, si le serveur l'a demandée (/poulpi (« Tickets »)), est faite avant que le salon disparaisse
  const copie = await Prives.fermer(interaction, 'Partenariat fermé', {
    note: Transcription.active(interaction.guild, interaction.reglages) ? "Une transcription est remise à l'équipe." : '',
    avant: () => Transcription.pourLeJournal(salon, interaction.reglages, { titre: 'PARTENARIAT', numero: ticket.numero, auteurId: ticket.auteur, fermePar: interaction.user }),
  });
  if (copie === false) return;
  await Journal.noter(interaction.guild, interaction.reglages, {
    titre: `${E('partenaire')} Ticket de partenariat fermé`,
    couleur: GRIS,
    lignes: [
      ticket.numero ? `**Ticket** ➜ n°${ticket.numero}` : '',
      `**Partenaire** ➜ <@${ticket.auteur}>`,
      `**Fermé par** ➜ <@${interaction.user.id}>`,
      depuis ? `**Resté ouvert** ➜ ${depuis}` : '',
      copie?.ligne,
    ],
    fichiers: copie?.fichiers || [],
  });
}

const ACTIONS = { o: lireLeReglement, a: accepter, n: refuserLeReglement, c: copier, e: ecrireLaPub, v: valider, r: decliner, f: fermer };

/* Tous les boutons et le formulaire du partenariat : « part:<action> » */
async function aiguiller(interaction, [action]) {
  if (horsServeur(interaction)) return;
  if (action === 'p' && interaction.isModalSubmit?.()) {
    await recevoirLaPub(interaction);
    return;
  }
  const traiter = ACTIONS[action];
  if (!traiter) {
    await refuser(interaction, "Ce bouton n'est plus pris en charge.");
    return;
  }
  await traiter(interaction);
}

module.exports = {
  // Plus de commande « / » : tout se pose et se règle depuis /poulpi
  commandes: [],
  execute,
  composants: { part: aiguiller },
  SORTE,
  PUB_MAX,
  TITRE,
  manques,
  panneau,
  pubDuServeur,
  indisponible,
};
