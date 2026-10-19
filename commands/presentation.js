// ─────────────────────────────────────────────────────────────
//  presentation.js — se présenter aux autres membres
//
//  /panel-presentation   pose le panneau « Présente-toi » dans le salon
//
//  Un bouton, deux formulaires, une fiche publiée dans le salon. Le premier
//  formulaire suffit à publier ; le second, facultatif, la complète. La
//  fiche s'ouvre sur un PASSEPORT dessiné (utils/passeport.js) : photo,
//  pseudo, trois mots, visa. Chaque fiche a son fil de discussion, et le
//  panneau redescend sous la dernière fiche.
//
//  Les fiches prennent la couleur et le pied du serveur (/poulpi (« Couleur des encarts »),
//  /poulpi (« Pied des encarts »)).
//
//  Rien n'est gardé par le bot : pour modifier une fiche, il la retrouve
//  parmi les derniers messages du salon et relit les réponses dans son
//  propre encart.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  AttachmentBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const Passeport = require('../utils/passeport');
const Habillage = require('../utils/habillage');
const { imageDistante } = require('../utils/dessin');
const { entier, attente } = require('../utils/hasard');
const { brut } = require('../utils/texte');
const { E } = require('../utils/emojis');
const { encart, contenu, MARQUES, marqueDe } = require('../utils/encarts');
const { SALONS_TEXTE, enFile } = require('../utils/salons');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const PIED = MARQUES.presentation; // le début du pied d'une fiche : c'est lui qui la fait reconnaître
const PIED_PANNEAU = MARQUES.presentations;
const UNE_SEMAINE = 10080; // la durée d'un fil sans message, en minutes
const DERNIERS = 100; // la fiche d'un membre est cherchée parmi ces derniers messages
const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart

/**
 * Les questions, rangées dans les cadres de la fiche.
 * `icone` : une clé de utils/emojis.js.
 * `etape` : le formulaire qui la pose (1 publie la fiche, 2 la complète).
 * `court` : l'intitulé sur la fiche. Discord limite une question à 45 caractères.
 */
const CADRES = [
  {
    titre: 'IDENTITÉ',
    icone: 'passeport',
    champs: [
      { id: 'p_nom', etape: 1, question: 'Ton prénom ou pseudo', court: 'Prénom', requis: true, max: 40, aide: "Comment on t'appelle ?" },
      { id: 'p_trois', etape: 1, question: 'Décris-toi en trois mots', court: 'En trois mots', requis: true, max: 60, aide: 'curieux, calme, gourmand…' },
      { id: 'p_age', etape: 1, question: 'Ton âge', court: 'Âge', max: 20, aide: 'Facultatif' },
    ],
  },
  {
    titre: 'CE QUI TE BRANCHE',
    icone: 'manette',
    champs: [
      { id: 'p_passions', etape: 1, question: 'Tes passions', court: 'Passions', max: 120, aide: 'Facultatif · dessin, musique, sport…' },
      { id: 'p_jeux', etape: 1, question: 'Tes jeux du moment', court: 'Jeux', max: 120, aide: 'Facultatif · Minecraft, Valorant…' },
      { id: 'p_musique', etape: 2, question: "L'artiste que tu écoutes en boucle", court: 'En boucle', max: 100 },
      { id: 'p_culte', etape: 2, question: 'Ton anime, ta série ou ton film culte', court: 'Culte', max: 100 },
    ],
  },
  {
    titre: 'PERSONNALITÉ',
    icone: 'cerveau',
    champs: [
      { id: 'p_talent', etape: 2, question: 'Ton talent caché', court: 'Talent caché', max: 100 },
      { id: 'p_defaut', etape: 2, question: 'Un défaut que tu assumes', court: 'Défaut assumé', max: 100 },
    ],
  },
];
const TOUS = CADRES.flatMap((c) => c.champs);

/** Le cadre du hasard : une de ces questions est tirée au sort, pour que les fiches ne se ressemblent pas */
const QUESTIONS = [
  'Si tu étais un animal ?', 'Plutôt chat ou chien ?', 'Team PC, console ou mobile ?', "Le jeu qui t'a le plus marqué ?",
  'Ton perso de fiction préféré ?', 'Un super-pouvoir, lequel ?', 'Ton snack de soirée gaming ?', 'Ta phrase fétiche ?',
  'Ton plat préféré ?', 'Ton émoji préféré ?', 'Un pays que tu rêves de visiter ?', 'Ton rêve le plus fou ?',
  'Plutôt matin ou nuit blanche ?', 'Ce qui te fait rire à coup sûr ?', 'Un truc que peu de gens savent sur toi ?', 'Ta soirée idéale ?',
];
const intitule = (q) => QUESTIONS[q].replace(/ \?$/, '');

// Un lien dans une présentation serait republié par le bot lui-même : pas de lien
const LIEN = /(https?:\/\/|www\.|discord\.gg\/|discord(app)?\.com\/invite)/i;

/* ─────────── Le panneau ─────────── */
function panneau(reglages) {
  const embed = encart(reglages, { marque: PIED_PANNEAU }).setDescription(
    [
      `## ${E('salut')} Présente-toi !`,
      '> Nouveau ou ancien, dis-nous qui tu es.',
      '> Clique, réponds, et ta fiche apparaît ici pour tout le monde.',
      VIDE,
      `${E('passeport')} **Ton passeport**`,
      '> Ta photo, ton pseudo et tes trois mots sur un vrai passeport, puis ce qui te branche.',
      VIDE,
      `${E('ok')} **Deux étapes, seule la première est obligatoire**`,
      '> Elle suffit pour publier ta fiche. La seconde ajoute ta musique, ton talent caché, et une question tirée au sort.',
      VIDE,
      `${E('boucle')} **Tu peux la modifier quand tu veux**`,
      '> Reclique sur le bouton : ta fiche se met à jour au lieu d\'en créer une autre.',
    ].join('\n'),
  );
  const rangee = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('presentation:o').setLabel('Se présenter').setEmoji(E('salut')).setStyle(ButtonStyle.Primary),
  );
  return { embeds: [embed], components: [rangee] };
}

const data = new SlashCommandBuilder()
  .setName('panel-presentation')
  .setDescription('👋・Pose le panneau « Présente-toi » : chaque membre publie sa fiche, avec son passeport')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

/** Ce qui manque au bot pour tenir les présentations dans ce salon ('' si tout va bien) */
function manque(interaction) {
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) return 'Lance cette commande dans un salon de texte : celui des présentations.';
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ReadMessageHistory];
  if (!interaction.appPermissions?.has(besoin)) return 'Il me faut ici : « Voir le salon », « Envoyer des messages », « Intégrer des liens », « Joindre des fichiers » et « Voir les anciens messages ».';
  return '';
}

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    await refuser(interaction, 'Il te faut « Gérer le serveur » pour poser ce panneau.');
    return;
  }
  const probleme = manque(interaction);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  await patienterEnPrive(interaction);
  try {
    // Un seul panneau par salon : l'ancien est retiré une fois le nouveau posé
    const { panneaux } = await relire(interaction.channel, interaction.client, interaction.user.id);
    await Habillage.envoyer(interaction.channel, panneau(interaction.reglages), { reglages: interaction.reglages, motif: 'presentations' });
    for (const ancien of panneaux) await ancien.delete().catch(() => {});
    const fils = interaction.appPermissions.has(PermissionFlagsBits.CreatePublicThreads) ? '' : '\nSans « Créer des fils publics », les fiches n\'auront pas de fil de discussion.';
    await direEnPrive(interaction, `${E('ok')} Panneau posé. Les fiches seront publiées dans ce salon, et le panneau restera en bas.${fils}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
  }
}

/* ─────────── Retrouver, relire ─────────── */

/** Parmi les derniers messages du salon : la fiche de ce membre, et les panneaux */
async function relire(salon, client, userId) {
  const recents = await salon.messages.fetch({ limit: DERNIERS }).catch(() => null);
  const miens = recents ? [...recents.values()].filter((m) => m.author?.id === client.user.id && m.embeds?.length) : [];
  return {
    fiche: miens.find((m) => marqueDe(m) === PIED && String(contenu(m).description || '').includes(`<@${userId}> se présente`)) || null,
    panneaux: miens.filter((m) => marqueDe(m) === PIED_PANNEAU),
  };
}

const motif = (texte) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sansEchappement = (texte) => texte.replace(/\\([\\`*_~|>[\]()#])/g, '$1');

/** Les réponses d'une fiche, relues dans son encart : { reponses, question } */
function lireFiche(message) {
  const texte = String(contenu(message)?.description || '');
  const reponses = {};
  const ligne = (court) => new RegExp(`^[├╰] \\*\\*${motif(court)}\\*\\* : (.*)$`, 'm').exec(texte);
  for (const champ of TOUS) {
    const trouve = ligne(champ.court);
    if (trouve) reponses[champ.id] = sansEchappement(trouve[1]);
  }
  let question = null;
  QUESTIONS.forEach((_, q) => {
    const trouve = ligne(intitule(q));
    if (trouve && question === null) { question = q; reponses.p_q = sansEchappement(trouve[1]); }
  });
  return { reponses, question };
}

/* ─────────── Écrire ─────────── */

/** Un cadre de la fiche, dessiné en arbre ; rien du tout s'il est vide */
function cadre(icone, titre, lignes) {
  if (!lignes.length) return '';
  return `╭─ ${icone} **${titre}**\n${lignes.map(([nom, valeur], i) => `${i === lignes.length - 1 ? '╰' : '├'} **${nom}** : ${brut(valeur)}`).join('\n')}`;
}

/** L'encart d'une fiche. Les réponses vides n'y figurent pas. */
function fiche(reglages, userId, reponses, question) {
  const valeur = (id) => String(reponses[id] || '').trim();
  const blocs = CADRES.map((c) => cadre(E(c.icone), c.titre, c.champs.filter((f) => valeur(f.id)).map((f) => [f.court, valeur(f.id)])));
  if (question !== null && QUESTIONS[question] && valeur('p_q')) blocs.push(cadre(E('de'), 'LE HASARD A DEMANDÉ', [[intitule(question), valeur('p_q')]]));
  return encart(reglages, { marque: PIED }).setDescription(`> <@${userId}> se présente !\n\n${blocs.filter(Boolean).join('\n\n')}`.slice(0, 4000));
}

/** Un champ de formulaire sur une ligne, pré-rempli s'il y a déjà une réponse */
function champ(id, question, requis, max, aide, valeur) {
  const entree = new TextInputBuilder().setCustomId(id).setLabel(question).setStyle(TextInputStyle.Short).setRequired(requis).setMaxLength(max);
  if (aide) entree.setPlaceholder(aide);
  if (valeur) entree.setValue(String(valeur).slice(0, max));
  return new ActionRowBuilder().addComponents(entree);
}

function formulaire(etape, reponses, question) {
  const champs = TOUS.filter((f) => f.etape === etape).map((f) => champ(f.id, f.question, Boolean(f.requis), f.max, f.aide || 'Facultatif', reponses[f.id]));
  if (etape === 2) champs.push(champ('p_q', QUESTIONS[question], false, 120, 'Facultatif', reponses.p_q));
  return new ModalBuilder()
    .setCustomId(etape === 1 ? 'presentation:1' : `presentation:2:${question}`)
    .setTitle(etape === 1 ? 'Présente-toi (1/2)' : 'Complète ta fiche (2/2)')
    .addComponents(champs);
}

/** Les réponses d'un formulaire envoyé, chacune ramenée à une ligne */
function saisies(interaction, etape) {
  const lues = {};
  const ids = [...TOUS.filter((f) => f.etape === etape).map((f) => f.id), ...(etape === 2 ? ['p_q'] : [])];
  for (const id of ids) lues[id] = String(interaction.fields.getTextInputValue(id) || '').replace(/\s+/g, ' ').trim();
  return lues;
}

/* Le bouton du panneau : « presentation:o » (étape 1) ; celui de la suite : « presentation:s » (étape 2) */
async function ouvrir(interaction, [action]) {
  if (horsServeur(interaction)) return;
  // La fiche déjà publiée pré-remplit le formulaire. Discord attend la fenêtre
  // sous trois secondes : si le salon tarde à répondre, elle s'ouvre vide.
  const trouve = await Promise.race([
    relire(interaction.channel, interaction.client, interaction.user.id),
    new Promise((fait) => setTimeout(() => fait(null), 1800)),
  ]);
  const lue = trouve?.fiche ? lireFiche(trouve.fiche) : { reponses: {}, question: null };
  if (action === 's') {
    await interaction.showModal(formulaire(2, lue.reponses, lue.question ?? entier(QUESTIONS.length)));
    return;
  }
  await interaction.showModal(formulaire(1, lue.reponses, null));
}

/* Le formulaire envoyé : « presentation:1 » ou « presentation:2:<question> » */
async function envoye(interaction, [etapeTexte, questionTexte]) {
  if (horsServeur(interaction)) return;
  const etape = etapeTexte === '2' ? 2 : 1;
  const salon = interaction.channel;
  const probleme = manque(interaction);
  if (probleme) {
    await refuser(interaction, 'Je ne peux plus publier ici. Préviens le staff : il me manque une permission dans ce salon.');
    return;
  }
  const nouvelles = saisies(interaction, etape);
  if (LIEN.test(Object.values(nouvelles).join(' '))) {
    await refuser(interaction, 'Les liens ne sont pas autorisés dans une présentation. Retire-le et recommence.');
    return;
  }
  // Chaque fiche coûte un dessin : une courte pause entre deux envois de la même étape
  const secondes = attente(interaction.user.id, `presentation${etape}`, 10000);
  if (secondes) {
    await refuser(interaction, `Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  await patienterEnPrive(interaction);

  try {
    const resultat = await enFile(salon.id, async () => {
      const { fiche: ancienne, panneaux } = await relire(salon, interaction.client, interaction.user.id);
      if (etape === 2 && !ancienne) return { erreur: "Publie d'abord ta fiche avec le bouton « Se présenter »." };
      const lue = ancienne ? lireFiche(ancienne) : { reponses: {}, question: null };
      // Les réponses de l'autre étape sont gardées : modifier son identité n'efface pas sa musique
      const reponses = { ...lue.reponses, ...nouvelles };
      let { question } = lue;
      if (etape === 2) {
        const vue = Number(questionTexte);
        if (Number.isInteger(vue) && QUESTIONS[vue]) question = vue;
      }
      if (!reponses.p_nom || !reponses.p_trois) return { erreur: 'Ton prénom et tes trois mots sont obligatoires.' };

      const { member: membre } = interaction;
      const charge = { embeds: [fiche(interaction.reglages, membre.id, reponses, question)], allowedMentions: { parse: [] } };
      try {
        // Si le dessin échoue, la fiche part sans image : un passeport raté n'empêche personne de se présenter
        const toile = Passeport.dessiner({
          avatar: await imageDistante(membre.displayAvatarURL?.({ extension: 'png', size: 256, forceStatic: true }) || membre.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true })),
          nom: reponses.p_nom,
          troisMots: reponses.p_trois,
          arriveTs: membre.joinedTimestamp,
          delivreTs: ancienne ? (ancienne.createdTimestamp ?? ancienne.createdAt?.getTime()) : Date.now(),
          userId: membre.id,
          serveur: interaction.guild.name,
        });
        charge.files = [new AttachmentBuilder(toile.toBuffer('image/png'), { name: 'passeport.png' })];
        charge.embeds[0].setImage('attachment://passeport.png');
      } catch (e) {
        console.error('[présentation] passeport non dessiné :', e.message);
      }

      if (ancienne) {
        // « attachments: [] » retire l'ancienne image : sinon le passeport d'avant resterait joint
        const message = await ancienne.edit({ ...charge, attachments: [] });
        return { message, nouveau: false, reponses };
      }
      const message = await salon.send(charge);
      // Un fil sous chaque fiche : on y répond sans noyer le salon. Sans la permission, la fiche reste publiée.
      await message.startThread?.({ name: `💬 ${Passeport.propre(reponses.p_nom) || 'Présentation'}`.slice(0, 100), autoArchiveDuration: UNE_SEMAINE }).catch(() => {});
      // Le panneau redescend sous la nouvelle fiche : le nouveau est posé avant que l'ancien soit retiré
      if (panneaux.length) {
        const pose = await Habillage.envoyer(salon, panneau(interaction.reglages), { reglages: interaction.reglages, motif: 'presentations' }).catch(() => null);
        if (pose) for (const vieux of panneaux) await vieux.delete().catch(() => {});
      }
      return { message, nouveau: true, reponses };
    });

    if (resultat.erreur) {
      await refuser(interaction, resultat.erreur);
      return;
    }
    const resteLaSuite = !TOUS.filter((f) => f.etape === 2).some((f) => resultat.reponses[f.id]) && !resultat.reponses.p_q;
    await direEnPrive(interaction, {
      content: `${E('ok')} ${resultat.nouveau ? 'Ta fiche est publiée' : 'Ta fiche est à jour'} : ${resultat.message.url}${resteLaSuite ? '\nTu peux la compléter : musique, film culte, talent caché, et une question tirée au sort.' : ''}`,
      components: resteLaSuite
        ? [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('presentation:s').setLabel('Compléter ma fiche (2/2)').setEmoji(E('manette')).setStyle(ButtonStyle.Secondary))]
        : [],
    });
  } catch (e) {
    await refuser(interaction, expliquer(e, "Ta fiche n'a pas pu être publiée."));
  }
}

/** Le clic (bouton) ouvre un formulaire ; le formulaire envoyé publie */
async function aiguiller(interaction, valeurs) {
  if (interaction.isModalSubmit?.()) await envoye(interaction, valeurs);
  else await ouvrir(interaction, valeurs);
}

module.exports = {
  // Plus de commande « / » : tout se pose et se règle depuis /poulpi
  commandes: [],
  execute,
  composants: { presentation: aiguiller },
  CADRES,
  QUESTIONS,
  PIED,
  PIED_PANNEAU,
  fiche,
  lireFiche,
  panneau,
};
