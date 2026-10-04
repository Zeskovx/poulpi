// ─────────────────────────────────────────────────────────────
//  suggestion.js — la boîte à idées du serveur
//
//  /suggestion   pose le panneau « Une idée ? » dans le salon
//
//  Un bouton, un formulaire, et l'idée est publiée dans le salon avec les
//  deux réactions du vote et un fil pour en discuter. Le panneau redescend
//  sous la dernière idée. Le staff répond d'un clic (en cours, acceptée,
//  refusée), et l'auteur est prévenu dans le fil de son idée.
//
//  Avant de publier, le bot compare l'idée aux dernières du salon. Si une
//  idée proche existe déjà, il le dit, avec le lien : des votes éparpillés
//  sur trois doublons ne font aboutir aucun des trois.
//
//  Rien n'est gardé par le bot : les votes sont des réactions, que Discord
//  garde, et le statut d'une idée se lit dans son propre encart.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const { attente } = require('../utils/hasard');
const { brut } = require('../utils/texte');
const { E } = require('../utils/emojis');
const { SALONS_TEXTE, enFile } = require('../utils/salons');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const PIED = 'Suggestion'; // le pied d'une idée : c'est lui qui la fait reconnaître
const PIED_PANNEAU = 'Suggestions';
const UNE_SEMAINE = 10080; // la durée d'un fil sans message, en minutes
const DERNIERS = 100; // une idée est comparée à celles des derniers messages du salon
const PAUSE = 60000; // entre deux idées de la même personne
const VIDE = String.fromCharCode(0x200b); // une ligne vide qui garde sa hauteur dans un encart

// Une idée est publiée par le bot lui-même : pas de lien
const LIEN = /(https?:\/\/|www\.|discord\.gg\/|discord(app)?\.com\/invite)/i;

// Les titres des champs : c'est par eux que l'encart d'une idée se relit
const CHAMP_STATUT = '📌 Statut';
const CHAMP_VOTES = '🗳️ Votes';
const CHAMP_PROCHE = '🔎 Une idée proche existe déjà';

/** Les statuts. `bouton` : le libellé du bouton du staff ; `icone` : une clé de utils/emojis.js. */
const STATUTS = {
  attente: { libelle: 'En attente', couleur: config.couleur },
  cours: { libelle: 'En cours', bouton: 'En cours', icone: 'sablier', annonce: 'est **en cours** : le staff s\'en occupe', couleur: 0xf0b232 },
  acceptee: { libelle: 'Acceptée', bouton: 'Accepter', icone: 'ok', annonce: 'est **acceptée**', couleur: config.couleurOk },
  refusee: { libelle: 'Refusée', bouton: 'Refuser', icone: 'non', annonce: 'est **refusée**', couleur: config.couleurErreur },
};

/* ─────────── Deux idées se ressemblent-elles ? ─────────── */

// Au-dessus de ce score, deux idées sont signalées comme proches (0 : rien en commun,
// 1 : les mêmes mots). 0,45 attrape les reformulations sans rapprocher deux idées qui
// ne partagent que leur vocabulaire.
const SEUIL = 0.45;

// Les mots trop courants pour dire quoi que ce soit d'une idée
const MOTS_VIDES = new Set([
  'les', 'des', 'une', 'the', 'pour', 'avec', 'dans', 'sur', 'que', 'qui', 'est', 'sont', 'pas', 'plus', 'tout', 'tous', 'toute',
  'faire', 'fait', 'peut', 'pourrait', 'faudrait', 'voudrais', 'aimerais', 'serait', 'etre', 'avoir', 'comme', 'mais', 'donc',
  'aussi', 'bien', 'trop', 'sans', 'nous', 'vous', 'ils', 'elle', 'elles', 'son', 'ses', 'leur', 'leurs', 'notre', 'votre',
  'cette', 'ces', 'quand', 'alors', 'ajouter', 'ajoute', 'mettre', 'met', 'serveur', 'suggestion', 'suggere', 'propose',
  'proposer', 'idee', 'svp', 'stp', 'merci', 'bonjour', 'salut',
]);

/** Les mots qui portent le sens d'un texte : sans accents, sans ponctuation, sans les mots courants */
function motsUtiles(texte) {
  return String(texte ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((mot) => mot.length > 2 && !MOTS_VIDES.has(mot));
}

/**
 * La ressemblance de deux textes, de 0 à 1 (coefficient de Dice). On compare des
 * ENSEMBLES de mots, pas des phrases : « ajouter un salon musique » et « un salon pour
 * la musique » se ressemblent. Un seul mot en commun ne suffit jamais : « un salon
 * musique » et « un salon dessin » sont deux idées.
 */
function ressemblance(a, b) {
  const A = new Set(motsUtiles(a));
  const B = new Set(motsUtiles(b));
  let communs = 0;
  for (const mot of A) if (B.has(mot)) communs++;
  if (communs < 2) return 0;
  return (2 * communs) / (A.size + B.size);
}

/* ─────────── Le panneau ─────────── */
function panneau() {
  const embed = new EmbedBuilder()
    .setColor(config.couleur)
    .setDescription(
      [
        '## 💡 Une idée pour le serveur ?',
        '> Propose-la : elle est publiée ici, et tout le monde vote.',
        VIDE,
        `${E('ok')} **Chacun vote**`,
        `> Réagis avec ${E('ok')} ou ${E('non')} sous une idée, et discutes-en dans son fil.`,
        VIDE,
        '🔎 **Pas de doublon**',
        '> Si une idée proche existe déjà, je te le dis : mieux vaut voter pour elle que la proposer deux fois.',
        VIDE,
        '📌 **Le staff répond**',
        '> En cours, acceptée ou refusée : tu es prévenu dans le fil de ton idée.',
      ].join('\n'),
    )
    .setFooter({ text: PIED_PANNEAU });
  const rangee = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('suggestion:o').setLabel('Proposer une idée').setEmoji('💡').setStyle(ButtonStyle.Primary),
  );
  return { embeds: [embed], components: [rangee] };
}

const data = new SlashCommandBuilder()
  .setName('suggestion')
  .setDescription('💡・Pose la boîte à idées : chaque idée est publiée ici, avec ses votes et son fil')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

/** Ce qui manque au bot pour tenir la boîte à idées dans ce salon ('' si tout va bien) */
function manque(interaction) {
  const salon = interaction.channel;
  if (!salon || !SALONS_TEXTE.includes(salon.type)) return 'Lance cette commande dans un salon de texte : celui des suggestions.';
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory];
  if (!interaction.appPermissions?.has(besoin)) return 'Il me faut ici : « Voir le salon », « Envoyer des messages », « Intégrer des liens », « Ajouter des réactions » et « Voir les anciens messages ».';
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
    const { panneaux } = await relire(interaction.channel, interaction.client);
    await interaction.channel.send(panneau());
    for (const ancien of panneaux) await ancien.delete().catch(() => {});
    const fils = interaction.appPermissions.has(PermissionFlagsBits.CreatePublicThreads) ? '' : '\nSans « Créer des fils publics », les idées n\'auront pas de fil de discussion.';
    await direEnPrive(interaction, `${E('ok')} Boîte à idées posée. Les idées seront publiées dans ce salon, et le panneau restera en bas.\n> Le staff (« Gérer les messages ») répond avec les boutons sous chaque idée.${fils}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Le panneau n'a pas pu être posé."));
  }
}

/* ─────────── Retrouver, relire ─────────── */

/** Une idée, ou le panneau : son statut se change par les boutons du staff, jamais à la main */
const estSuggestion = (message) => [PIED, PIED_PANNEAU].includes(message?.embeds?.[0]?.footer?.text);

/** Parmi les derniers messages du salon : les idées, et les panneaux */
async function relire(salon, client) {
  const recents = await salon.messages.fetch({ limit: DERNIERS }).catch(() => null);
  const miens = recents ? [...recents.values()].filter((m) => m.author?.id === client.user.id && m.embeds?.length) : [];
  return {
    idees: miens.filter((m) => m.embeds[0].footer?.text === PIED),
    panneaux: miens.filter((m) => m.embeds[0].footer?.text === PIED_PANNEAU),
  };
}

/** Le texte d'une idée, relu dans son encart (sous le titre et la ligne de l'auteur) */
function texteDe(message) {
  return String(message?.embeds?.[0]?.description || '')
    .split('\n')
    .slice(2)
    .map((ligne) => ligne.replace(/^> ?/, ''))
    .join('\n')
    .replace(/\\([\\`*_~|>[\]()#])/g, '$1');
}

/** Ce que dit l'encart d'une idée : son auteur, son statut, et l'idée proche signalée à sa publication */
function lire(message) {
  const encartLu = message?.embeds?.[0];
  const champ = (nom) => encartLu?.fields?.find((f) => f.name === nom)?.value || '';
  const libelle = (/\*\*(.+?)\*\*/.exec(champ(CHAMP_STATUT)) || [])[1];
  return {
    auteurId: (/^> <@(\d{17,20})> propose/m.exec(String(encartLu?.description || '')) || [])[1] || null,
    statut: Object.keys(STATUTS).find((cle) => STATUTS[cle].libelle === libelle) || 'attente',
    proche: champ(CHAMP_PROCHE),
  };
}

/** Les votes d'une idée : les deux réactions posées par le bot, sans compter la sienne */
function compter(message) {
  const miennes = [...(message?.reactions?.cache?.values() || [])].filter((reaction) => reaction.me);
  const trouver = (cle, rang) => {
    const attendu = E(cle);
    return miennes.find((r) => (r.emoji.id ? attendu.includes(r.emoji.id) : r.emoji.name === attendu)) || miennes[rang];
  };
  const compte = (reaction) => (reaction ? Math.max(0, (reaction.count || 0) - 1) : 0);
  return { pour: compte(trouver('ok', 0)), contre: compte(trouver('non', 1)) };
}

/** L'adhésion en un coup d'œil : dix blocs, et le pourcentage de votes pour */
function barre(pour, contre, largeur = 10) {
  const total = pour + contre;
  if (!total) return 'Aucun vote';
  const pleins = Math.round((pour / total) * largeur);
  return `\`${'█'.repeat(pleins)}${'░'.repeat(largeur - pleins)}\` **${Math.round((pour / total) * 100)} %** pour`;
}

/* ─────────── Écrire ─────────── */

/** L'encart d'une idée. `votes` et `parQui` n'apparaissent qu'une fois que le staff a répondu. */
function encart({ description, statut, parQui, votes, proche }) {
  const etat = STATUTS[statut] || STATUTS.attente;
  const embed = new EmbedBuilder()
    .setColor(etat.couleur)
    .setDescription(description)
    .addFields({ name: CHAMP_STATUT, value: `> **${etat.libelle}**${parQui ? ` par <@${parQui}>` : ''}`, inline: true });
  if (votes) embed.addFields({ name: CHAMP_VOTES, value: `> ${E('ok')} **${votes.pour}** · ${E('non')} **${votes.contre}**\n> ${barre(votes.pour, votes.contre)}`, inline: true });
  if (proche) embed.addFields({ name: CHAMP_PROCHE, value: proche });
  return embed.setFooter({ text: PIED });
}

/** Les boutons du staff, sous chaque idée */
function boutonsDuStaff() {
  return new ActionRowBuilder().addComponents(
    Object.entries(STATUTS)
      .filter(([, etat]) => etat.bouton)
      .map(([cle, etat]) => new ButtonBuilder().setCustomId(`suggestion:s:${cle}`).setLabel(etat.bouton).setEmoji(E(etat.icone)).setStyle(ButtonStyle.Secondary)),
  );
}

/* Le bouton du panneau : « suggestion:o » */
async function ouvrir(interaction) {
  const idee = new TextInputBuilder()
    .setCustomId('idee')
    .setLabel('Ton idée')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(10)
    .setMaxLength(1000)
    .setPlaceholder('Un salon, un événement, une règle à changer… Une idée par suggestion.');
  await interaction.showModal(new ModalBuilder().setCustomId('suggestion:1').setTitle('Ta suggestion').addComponents(new ActionRowBuilder().addComponents(idee)));
}

/* Le formulaire envoyé : « suggestion:1 » */
async function envoye(interaction) {
  const salon = interaction.channel;
  if (manque(interaction)) {
    await refuser(interaction, 'Je ne peux plus publier ici. Préviens le staff : il me manque une permission dans ce salon.');
    return;
  }
  // Un texte aéré au plus d'une ligne vide de suite
  const texte = String(interaction.fields.getTextInputValue('idee') || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1000);
  if ([...texte].length < 10) {
    await refuser(interaction, 'Écris ton idée en quelques mots : dix caractères au moins.');
    return;
  }
  if (LIEN.test(texte)) {
    await refuser(interaction, 'Les liens ne sont pas autorisés dans une suggestion. Retire-le et recommence.');
    return;
  }
  const secondes = attente(interaction.user.id, 'suggestion', PAUSE);
  if (secondes) {
    await refuser(interaction, `Doucement : réessaie dans ${secondes} s.`);
    return;
  }
  await patienterEnPrive(interaction);

  try {
    const { message, proche } = await enFile(salon.id, async () => {
      const { idees, panneaux } = await relire(salon, interaction.client);
      // L'idée la plus proche parmi les dernières du salon, si elle l'est assez
      let voisine = null;
      for (const autre of idees) {
        const score = ressemblance(texte, texteDe(autre));
        if (score >= SEUIL && (!voisine || score > voisine.score)) voisine = { score, lien: autre.url };
      }
      const description = `## 💡 Suggestion\n> <@${interaction.user.id}> propose :\n${texte.split('\n').map((ligne) => `> ${brut(ligne)}`).join('\n')}`;
      const publie = await salon.send({
        embeds: [encart({
          description,
          statut: 'attente',
          proche: voisine && `> Elle ressemble à **${Math.round(voisine.score * 100)} %** à [cette idée](${voisine.lien}).\n> Si c'est la même, vote plutôt là-bas : des votes éparpillés ne font aboutir aucune des deux.`,
        })],
        components: [boutonsDuStaff()],
        allowedMentions: { parse: [] },
      });
      // Les deux réactions du vote, puis le fil pour en discuter. Sans la permission, l'idée reste publiée.
      for (const reaction of [E('ok'), E('non')]) await publie.react(reaction).catch(() => {});
      await publie.startThread?.({ name: [...`💬 ${texte.replace(/\s+/g, ' ')}`].slice(0, 60).join(''), autoArchiveDuration: UNE_SEMAINE }).catch(() => {});
      // Le panneau redescend sous la nouvelle idée : le nouveau est posé avant que l'ancien soit retiré
      if (panneaux.length) {
        const pose = await salon.send(panneau()).catch(() => null);
        if (pose) for (const vieux of panneaux) await vieux.delete().catch(() => {});
      }
      return { message: publie, proche: voisine };
    });
    await direEnPrive(interaction, `${E('ok')} Ton idée est publiée : ${message.url}${proche ? `\n> 🔎 Une idée proche existe déjà : ${proche.lien}\n> Si c'est la même, va plutôt voter là-bas.` : ''}`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "Ton idée n'a pas pu être publiée."));
  }
}

/* Un bouton du staff : « suggestion:s:<statut> » */
async function statuer(interaction, cle) {
  const etat = STATUTS[cle];
  const { message } = interaction;
  if (!etat?.bouton || message?.embeds?.[0]?.footer?.text !== PIED) {
    await refuser(interaction, "Ce bouton n'est plus pris en charge.");
    return;
  }
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
    await refuser(interaction, `Ces boutons sont ceux du staff. Toi, tu votes avec ${E('ok')} ou ${E('non')} sous l'idée.`);
    return;
  }
  const avant = lire(message);
  if (avant.statut === cle) {
    await refuser(interaction, `Cette idée est déjà « ${etat.libelle} ».`);
    return;
  }
  // Les votes sont notés au moment où le staff répond : on voit sur quoi la réponse s'appuie
  await interaction.update({
    embeds: [encart({ description: message.embeds[0].description, statut: cle, parQui: interaction.user.id, votes: compter(message), proche: avant.proche })],
  });
  // L'auteur est prévenu dans le fil de son idée, s'il existe encore
  const fil = message.thread ?? null;
  let prevenu = false;
  if (fil && avant.auteurId) {
    prevenu = await fil
      .send({ content: `<@${avant.auteurId}> ton idée ${etat.annonce}.`, allowedMentions: { users: [avant.auteurId] } })
      .then(() => true)
      .catch(() => false);
  }
  await direEnPrive(interaction, `${E('ok')} Statut mis à jour : **${etat.libelle}**.${prevenu ? ' Son auteur est prévenu dans le fil.' : ''}`);
}

/** Le formulaire envoyé publie ; le bouton du panneau l'ouvre ; ceux du staff changent le statut */
async function aiguiller(interaction, [action, cle]) {
  if (horsServeur(interaction)) return;
  if (interaction.isModalSubmit?.()) await envoye(interaction);
  else if (action === 's') await statuer(interaction, cle);
  else await ouvrir(interaction);
}

module.exports = {
  commandes: [{ data, execute }],
  composants: { suggestion: aiguiller },
  PIED,
  PIED_PANNEAU,
  STATUTS,
  SEUIL,
  estSuggestion,
  motsUtiles,
  ressemblance,
  barre,
  panneau,
};
