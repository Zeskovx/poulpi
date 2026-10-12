// ─────────────────────────────────────────────────────────────
//  config.js — /config : chaque serveur règle Poulpi à son goût
//
//  Réservé aux administrateurs. UNE seule commande, sans option : /config.
//  Elle envoie un encart qui réunit tous les réglages, et un menu
//  déroulant. On y choisit un réglage : sa FICHE s'ouvre à la place (ce
//  qui est réglé, ce qui ne l'est pas), et tout s'y change sur place :
//    · un menu pour un salon, un rôle, une catégorie ou un choix ;
//    · un bouton, qui ouvre un formulaire, pour une couleur, un lien ou un
//      texte (règlement, pub, messages) ;
//    · un bouton pour remettre le réglage par défaut.
//  Un bouton ramène à l'encart de tous les réglages.
//
//  Ce que le menu propose : la couleur, le pied et les images des encarts,
//  la bienvenue, les suggestions, les tickets, les logs, le signalement,
//  les partenariats, le règlement, et « Commandes » : la liste des
//  commandes, où l'on coche celles à désactiver sur ce serveur. Sous
//  l'encart, un bouton remet tout par défaut (il redemande avant).
//
//  Seuls ces réglages sont gardés (utils/reglages.js), par identifiant de
//  serveur. Rien sur les membres.
//
//  Ajouter un réglage : une entrée dans SECTIONS (et, s'il a un texte
//  long, dans FORMULAIRES). Le menu, la fiche, l'encart de tous les
//  réglages et la remise par défaut suivent tout seuls.
// ─────────────────────────────────────────────────────────────

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const config = require('../config');
const Reglages = require('../utils/reglages');
const Couleurs = require('../utils/couleurs');
const Bienvenue = require('../utils/bienvenue');
const Journal = require('../utils/journal');
const Transcription = require('../utils/transcription');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart, reserve } = require('../utils/encarts');
const { brut } = require('../utils/texte');
const { SALONS_TEXTE } = require('../utils/salons');
const { commandesSlash } = require('../utils/chargement');
const { refusDuRole } = require('./roles');
const { PRIVE, patienterEnPrive, accuserLeClic, remplacer, refuser, horsServeur, expliquer } = require('../utils/reponses');
const Signalement = require('./signalement');
const Partenariat = require('./partenariat');
const Reglement = require('./reglement');

const ADMIN = PermissionFlagsBits.Administrator;
const VIDER = /^(aucune?|rien|d[ée]faut|par d[ée]faut)$/i; // écrit à la place d'une valeur : l'efface

/* ─────────── Montrer une valeur ─────────── */
const hexa = (nombre) => `\`#${Number(nombre).toString(16).padStart(6, '0')}\``;
const court = (texte, max = 60) => { const t = String(texte); return [...t].length > max ? `${[...t].slice(0, max - 1).join('')}…` : t; };
const compte = (texte) => `${[...String(texte)].length} caractères`;

function salonMontre(guild, id, sinon) {
  if (!id) return sinon;
  return guild.channels.cache.has(id) ? `<#${id}>` : 'un salon qui n\'existe plus : choisis-en un autre';
}

function roleMontre(guild, id, sinon) {
  if (!id) return sinon;
  return guild.roles.cache.has(id) ? `<@&${id}>` : 'un rôle qui n\'existe plus : choisis-en un autre';
}

function categorieMontree(guild, id, sinon) {
  if (!id) return sinon;
  const categorie = guild.channels.cache.get(id);
  return categorie ? `**${brut(court(categorie.name, 40))}**` : 'une catégorie qui n\'existe plus : choisis-en une autre';
}

/* ─────────── Lire une valeur écrite ─────────── */

/**
 * Une valeur écrite dans une option ou dans un formulaire ➜ ce qui sera gardé.
 * « null » : le réglage est effacé, il reprend sa valeur par défaut.
 * @param {{ sorte: string, max?: number }} champ
 * @returns {{ valeur?: string|number|null, erreur?: string }}
 */
function lireValeur(champ, ecrit) {
  const texte = String(ecrit ?? '').trim();
  if (champ.sorte === 'choix') {
    const choisi = (champ.choix || []).find((c) => c.value === texte);
    if (!choisi) return { erreur: 'Choisis une des valeurs proposées dans la liste.' };
    // Le premier choix est celui d'origine : rien n'est gardé pour lui
    return { valeur: choisi === champ.choix[0] ? null : choisi.value };
  }
  if (!texte || (champ.sorte !== 'texte' && VIDER.test(texte))) return { valeur: null };
  if (champ.sorte === 'couleur') {
    const c = Couleurs.lire(texte);
    if (!c) return { erreur: 'Je n\'ai pas compris cette couleur. Écris-la comme `#f0795a`.' };
    return { valeur: (c.r << 16) | (c.g << 8) | c.b };
  }
  if (champ.sorte === 'image' || champ.sorte === 'lien') {
    // Un lien d'invitation écrit sans « https:// » est complété
    const adresse = champ.sorte === 'lien' && /^(discord\.gg|discord(app)?\.com\/invite)\//i.test(texte) ? `https://${texte}` : texte;
    let valable = /^https:\/\/\S+$/i.test(adresse) && adresse.length <= (champ.max || 300);
    try {
      valable = valable && new URL(adresse).protocol === 'https:';
    } catch {
      valable = false;
    }
    if (!valable) return { erreur: champ.sorte === 'image' ? "Le lien de l'image doit commencer par `https://`." : 'Le lien doit commencer par `https://` (par exemple `https://discord.gg/…`).' };
    return { valeur: adresse };
  }
  if (champ.sorte === 'pied') {
    if (VIDER.test(texte)) return { valeur: null };
    if (reserve(texte)) return { erreur: 'Ce texte est réservé : il me sert à reconnaître mes propres messages. Choisis-en un autre.' };
    return { valeur: [...texte].slice(0, champ.max || 100).join('') };
  }
  return { valeur: [...texte].slice(0, champ.max || 1000).join('') };
}

/** Pourquoi le bot ne peut pas se servir de ce salon ('' si tout va bien) */
function refusDuSalon(interaction, salon) {
  if (!SALONS_TEXTE.includes(salon.type)) return 'Choisis un salon de texte.';
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
  if (!salon.permissionsFor?.(interaction.guild.members.me)?.has(besoin)) return `Je ne peux pas écrire dans ${salon}. Donne-moi « Voir le salon », « Envoyer des messages » et « Intégrer des liens » dedans, puis recommence.`;
  return '';
}

function refusDeLaCategorie(interaction, categorie) {
  if (categorie.type !== ChannelType.GuildCategory) return 'Choisis une catégorie (un dossier de salons), pas un salon.';
  const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels];
  if (!categorie.permissionsFor?.(interaction.guild.members.me)?.has(besoin)) return `Je ne peux pas créer de salon dans la catégorie **${brut(court(categorie.name, 40))}**. Donne-moi « Voir le salon » et « Gérer les salons » dedans, puis recommence.`;
  return '';
}

/** Le rôle d'une équipe : n'importe quel rôle du serveur, sauf @everyone et les rôles des bots */
function refusDuRoleEquipe(interaction, role) {
  if (role.id === interaction.guild.id) return '@everyone ne peut pas être le rôle de ton équipe : tout le monde verrait les tickets. Choisis le rôle de ton staff.';
  if (role.managed) return `**${brut(court(role.name, 40))}** est le rôle d'une application (un bot, ou le boost du serveur). Choisis le rôle de ton staff.`;
  return '';
}

/** Un rôle que le bot donnera à des membres : jamais un rôle à pouvoirs */
function refusDuRoleDonne(interaction, role) {
  if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return 'Il me manque la permission « Gérer les rôles » pour donner un rôle. Ajoute-la à mon rôle, puis recommence.';
  const raison = refusDuRole(role, interaction.member);
  return raison ? `Je ne peux pas donner **${brut(court(role.name, 40))}** : ${raison}.` : '';
}

/* ═══════════ Les réglages ═══════════
   options   : ce qui se donne dans la commande. `sorte` : salon, categorie, role, couleur, image, pied,
               choix (une liste `choix` ; le premier est le réglage d'origine).
   lignes    : la fiche, ligne par ligne.
   ecrire    : les formulaires de la fiche (clés de FORMULAIRES).
   coupe     : le réglage qui met le système en route ; un bouton le retire sans toucher au reste. */
const SECTIONS = {
  couleur: {
    titre: 'Couleur des encarts',
    icone: 'palette',
    description: '🎨・La couleur des encarts de Poulpi sur ce serveur',
    saisir: 'Changer la couleur',
    options: [{ nom: 'hex', sorte: 'couleur', chemin: 'couleur', libelle: 'Couleur (par exemple #f0795a)', description: 'La couleur, par exemple #f0795a (vide : celle de Poulpi)' }],
    lignes: (r) => [
      `**Couleur** ➜ ${r.couleur === null ? `celle de Poulpi, ${hexa(config.couleur)}` : hexa(r.couleur)}`,
      'C\'est la couleur de la barre de cet encart, et de tous ceux que je poste ici.',
    ],
  },
  footer: {
    titre: 'Pied des encarts',
    icone: 'crayon',
    description: '✏️・Le texte en bas des encarts de Poulpi sur ce serveur',
    saisir: 'Changer le pied',
    options: [{ nom: 'texte', sorte: 'pied', chemin: 'footer', max: 100, libelle: 'Texte en bas des encarts', description: 'Le texte en bas des encarts, 100 caractères au plus' }],
    lignes: (r) => [
      `**Pied** ➜ ${r.footer ? brut(r.footer) : 'aucun'}`,
      r.footer ? 'Il est écrit en bas de cet encart, et de tous ceux que je poste ici.' : 'Sans pied, mes encarts n\'ont rien d\'écrit en bas.',
    ],
  },
  images: {
    titre: 'Images des encarts',
    icone: 'image',
    description: '🖼️・Les bannières et le trait de mes encarts : tout, le trait seul, ou rien',
    options: [{
      nom: 'style',
      sorte: 'choix',
      chemin: 'images',
      description: 'Ce que je dessine autour de mes encarts',
      // Le premier est le réglage d'origine
      choix: [
        { name: 'Bannières et trait', value: 'tout' },
        { name: 'Le trait seulement', value: 'trait' },
        { name: 'Aucune image', value: 'aucune' },
      ],
    }],
    lignes: (r) => {
      const style = Habillage.mode(r);
      return [
        `**Images** ➜ ${{ tout: 'bannières et trait', trait: 'le trait seulement', aucune: 'aucune' }[style]}`,
        {
          tout: 'Mes panneaux et mes annonces portent une bannière au nom de ton serveur, et mes encarts publics finissent par un trait à leur couleur.',
          trait: 'Mes encarts publics finissent par un trait à leur couleur, sans bannière au-dessus.',
          aucune: 'Mes encarts partent sans image.',
        }[style],
        'Il me faut « Joindre des fichiers » dans le salon : sans elle, l\'encart part sans image. Un message déjà posté garde son habillage : repose-le après un changement.',
      ];
    },
  },
  bienvenue: {
    titre: 'Bienvenue',
    icone: 'salut',
    description: '👋・Le message d\'arrivée : son salon, son texte, son image, sa couleur',
    options: [
      { nom: 'salon', sorte: 'salon', chemin: 'bienvenue.salon', description: 'Le salon où accueillir les nouveaux membres' },
      { nom: 'image', sorte: 'image', chemin: 'bienvenue.image', max: 300, libelle: "Lien d'une image (https://…)", description: "Le lien d'une image sous le message (https://…), ou « aucune » pour l'enlever" },
      { nom: 'couleur', sorte: 'couleur', chemin: 'bienvenue.couleur', libelle: 'Couleur du message', description: 'La couleur du message, par exemple #70af5c, ou « défaut »' },
    ],
    saisir: 'Image et couleur',
    ecrire: ['bienvenue'],
    coupe: { chemin: 'bienvenue.salon', libelle: 'Désactiver la bienvenue' },
    lignes: (r, guild) => [
      `**Salon** ➜ ${salonMontre(guild, r.bienvenue.salon, 'aucun : la bienvenue est désactivée')}`,
      `**Message** ➜ ${r.bienvenue.message ? `le tien (${compte(r.bienvenue.message)})` : 'celui de Poulpi'}`,
      `**Image** ➜ ${r.bienvenue.image ? court(r.bienvenue.image) : 'aucune'}`,
      `**Couleur** ➜ ${r.bienvenue.couleur === null ? 'celle des encarts du serveur' : hexa(r.bienvenue.couleur)}`,
      `Dans le message : ${Bienvenue.VARIABLES.map((v) => `\`${v}\``).join(' ')}. Pour voir le résultat : \`/bienvenue\`.`,
      ...(Bienvenue.possible(guild.client) ? [] : [`${E('non')} Pour l'instant, je ne suis pas prévenu des arrivées : aucun message de bienvenue ne peut partir (un réglage du bot lui-même, voir \`/bienvenue\`).`]),
    ],
  },
  suggestions: {
    titre: 'Suggestions',
    icone: 'idee',
    description: '💡・Le salon où sont publiées les idées des membres',
    options: [{ nom: 'salon', sorte: 'salon', chemin: 'suggestions.salon', description: 'Le salon où publier les idées' }],
    coupe: { chemin: 'suggestions.salon', libelle: 'Retirer le salon' },
    lignes: (r, guild) => [
      `**Salon** ➜ ${salonMontre(guild, r.suggestions.salon, 'aucun : chaque idée est publiée dans le salon où la commande est tapée')}`,
      'Les membres proposent leurs idées avec `/suggestion`.',
    ],
  },
  tickets: {
    titre: 'Tickets',
    icone: 'ticket',
    description: '🎫・Les tickets : le rôle de l\'équipe, la catégorie où les ranger, la transcription',
    options: [
      { nom: 'role', sorte: 'role', chemin: 'tickets.role', description: 'Le rôle de ton équipe : il voit les tickets et il est prévenu' },
      { nom: 'categorie', sorte: 'categorie', chemin: 'tickets.categorie', description: 'La catégorie où ouvrir les tickets' },
      {
        nom: 'transcription',
        sorte: 'choix',
        chemin: 'tickets.transcription',
        description: 'À la fermeture d\'un ticket, en remettre une copie à l\'équipe dans le salon des logs',
        // Le premier est le réglage d'origine : un ticket fermé ne laisse rien
        choix: [
          { name: 'Non : un ticket fermé ne laisse rien', value: 'non' },
          { name: 'Oui : une transcription dans le salon des logs', value: 'oui' },
        ],
      },
    ],
    lignes: (r, guild) => [
      `**Rôle de l'équipe** ➜ ${roleMontre(guild, r.tickets.role, 'aucun : seules les personnes qui peuvent gérer les salons voient les tickets')}`,
      `**Catégorie** ➜ ${categorieMontree(guild, r.tickets.categorie, 'celle du salon où se trouve le panneau')}`,
      `**Transcription** ➜ ${Transcription.voulue(r) ? 'oui : à la fermeture, le texte du ticket est joint au salon des logs' : 'non : un ticket fermé ne laisse rien'}`,
      ...(Transcription.voulue(r) ? [
        Journal.salonDesLogs(guild, r) ? '' : `${E('alerte')} Il me faut un salon des logs où la joindre : choisis-le avec \`/config\` (réglage « Logs de modération »). Sans lui, aucune transcription ne part.`,
        Transcription.possible(guild?.client) === false ? `${E('alerte')} Discord ne me donne pas encore le contenu des messages : pour l'instant, la transcription ne peut pas être faite.` : '',
        'Chaque ticket prévient le membre dès son ouverture. Si ton panneau dit encore « rien n\'en est gardé », repose-le avec `/ticket-panel`.',
      ].filter(Boolean) : []),
      'Le panneau se pose avec `/ticket-panel`.',
    ],
  },
  logs: {
    titre: 'Logs de modération',
    icone: 'loupe',
    description: '📋・Le salon où noter les actions de modération',
    options: [{ nom: 'salon', sorte: 'salon', chemin: 'logs.salon', description: 'Le salon où noter les actions de modération' }],
    coupe: { chemin: 'logs.salon', libelle: 'Arrêter les logs' },
    lignes: (r, guild) => [
      `**Salon** ➜ ${salonMontre(guild, r.logs.salon, 'aucun : rien n\'est noté')}`,
      'J\'y note les `/clear`, `/timeout`, `/kick` et `/ban`, les tickets fermés et les comptes pris par le salon piège.',
    ],
  },
  signalement: {
    titre: 'Signalement',
    icone: 'alerte',
    description: '🚨・Le signalement : salon de l\'équipe, rôle prévenu, texte du panneau',
    options: [
      { nom: 'salon', sorte: 'salon', chemin: 'signalement.salon', description: 'Le salon de ton équipe, où arrivent les signalements' },
      { nom: 'role', sorte: 'role', chemin: 'signalement.role', description: 'Le rôle prévenu à chaque signalement' },
    ],
    ecrire: ['signalement'],
    coupe: { chemin: 'signalement.salon', libelle: 'Désactiver le signalement' },
    lignes: (r, guild) => [
      `**Salon de l'équipe** ➜ ${salonMontre(guild, r.signalement.salon, 'aucun : le signalement est désactivé')}`,
      `**Rôle prévenu** ➜ ${roleMontre(guild, r.signalement.role, 'aucun')}`,
      `**Titre du panneau** ➜ ${brut(court(r.signalement.titre || Signalement.DEFAUTS.titre))}`,
      `**Texte du panneau** ➜ ${r.signalement.texte ? `le tien (${compte(r.signalement.texte)})` : 'celui de Poulpi'}`,
      `**Couleur du panneau** ➜ ${r.signalement.couleur === null ? 'celle des encarts du serveur' : hexa(r.signalement.couleur)}`,
      `**Texte du bouton** ➜ ${brut(court(r.signalement.bouton || Signalement.DEFAUTS.bouton))}`,
      r.signalement.salon ? 'Le panneau se pose avec `/panel-signalement`. Un panneau déjà posé garde son texte : repose-le après un changement.' : 'Choisis le salon de ton équipe pour mettre le signalement en route.',
    ],
  },
  partenariat: {
    titre: 'Partenariats',
    icone: 'partenaire',
    description: '🤝・Les partenariats : règlement, pub, salon de publication, équipe',
    options: [
      { nom: 'salon', sorte: 'salon', chemin: 'partenariat.salon', description: 'Le salon où publier la pub des partenaires validés' },
      { nom: 'role', sorte: 'role', chemin: 'partenariat.role', description: 'Le rôle de ton équipe : il voit les tickets de partenariat' },
      { nom: 'categorie', sorte: 'categorie', chemin: 'partenariat.categorie', description: 'La catégorie où ouvrir les tickets de partenariat' },
    ],
    ecrire: ['partreglement', 'partpub', 'partpanneau'],
    lignes: (r, guild) => {
      const p = r.partenariat;
      const manque = Partenariat.manques(r);
      return [
        `**Règlement** ➜ ${p.reglement ? `écrit (${compte(p.reglement)})` : 'pas encore écrit'}`,
        `**Pub du serveur** ➜ ${p.pub ? `écrite (${compte(p.pub)})` : 'pas encore écrite'}`,
        `**Lien d'invitation** ➜ ${p.lien ? court(p.lien) : 'aucun'}`,
        `**Image de la pub** ➜ ${p.image ? court(p.image) : 'aucune'}`,
        `**Salon de publication** ➜ ${salonMontre(guild, p.salon, 'aucun : « Partenariat validé » ne publie rien')}`,
        `**Rôle de l'équipe** ➜ ${roleMontre(guild, p.role, 'aucun : seules les personnes qui peuvent gérer les salons voient les tickets')}`,
        `**Catégorie des tickets** ➜ ${categorieMontree(guild, p.categorie, 'celle du salon où se trouve le panneau')}`,
        `**Titre du panneau** ➜ ${brut(court(p.titre || Partenariat.TITRE))}`,
        `**Couleur du panneau** ➜ ${p.couleur === null ? 'celle des encarts du serveur' : hexa(p.couleur)}`,
        manque.length ? `${E('non')} Il manque ${manque.join(' et ')} : écris-les avec les boutons ci-dessous.` : `${E('ok')} Tout est prêt : le panneau se pose avec \`/panel-partenariat\`.`,
      ];
    },
  },
  reglement: {
    titre: 'Règlement du serveur',
    icone: 'reglement',
    description: '📜・Le règlement du serveur : son texte, et le rôle donné à qui l\'accepte',
    options: [{ nom: 'role', sorte: 'role', donne: true, chemin: 'reglement.role', description: 'Le rôle donné à qui accepte le règlement' }],
    ecrire: ['reglement'],
    lignes: (r, guild) => [
      `**Titre** ➜ ${brut(court(r.reglement.titre || Reglement.TITRE))}`,
      `**Texte** ➜ ${r.reglement.texte ? `écrit (${compte(r.reglement.texte)})` : 'pas encore écrit'}`,
      `**Rôle donné à l'acceptation** ➜ ${roleMontre(guild, r.reglement.role, 'aucun : le règlement est posté sans bouton')}`,
      r.reglement.texte ? 'Il se poste avec `/panel-reglement`. Un règlement déjà posté garde son texte : reposte-le après un changement.' : 'Écris le règlement avec le bouton ci-dessous.',
    ],
  },
};

/* ═══════════ Les formulaires ═══════════
   Les textes longs. `sorte` : texte (par défaut), couleur, image, lien. `long` : plusieurs lignes. */
const FORMULAIRES = {
  bienvenue: {
    section: 'bienvenue',
    bouton: 'Écrire le message',
    titre: 'Message de bienvenue',
    champs: [{ id: 'message', chemin: 'bienvenue.message', label: 'Message ({user} {server} {count})', long: true, max: 1500, exemple: 'Bienvenue {user} sur {server} ! Tu es notre {count}e membre. (vide : le message de Poulpi)' }],
  },
  signalement: {
    section: 'signalement',
    bouton: 'Personnaliser le panneau',
    titre: 'Panneau de signalement',
    champs: [
      { id: 'titre', chemin: 'signalement.titre', label: 'Titre du panneau', max: 100, exemple: Signalement.DEFAUTS.titre },
      { id: 'texte', chemin: 'signalement.texte', label: 'Texte du panneau', long: true, max: 1500, exemple: 'Explique à tes membres quand et comment signaler. (vide : le texte de Poulpi)' },
      { id: 'couleur', chemin: 'signalement.couleur', sorte: 'couleur', label: 'Couleur du panneau', max: 20, exemple: '#e2554a (vide : celle du serveur)' },
      { id: 'bouton', chemin: 'signalement.bouton', label: 'Texte du bouton', max: 40, exemple: Signalement.DEFAUTS.bouton },
    ],
  },
  partreglement: {
    section: 'partenariat',
    bouton: 'Écrire le règlement',
    titre: 'Règlement des partenariats',
    champs: [{ id: 'reglement', chemin: 'partenariat.reglement', label: 'Le règlement des partenariats', long: true, max: 3500, obligatoire: true, exemple: 'Ce que tu demandes à un partenaire, ce qu\'il reçoit, comment ça se passe…' }],
  },
  partpub: {
    section: 'partenariat',
    bouton: 'Écrire la pub',
    titre: 'La pub de ton serveur',
    champs: [
      { id: 'texte', chemin: 'partenariat.pub', label: 'Le texte de la pub', long: true, max: 1800, obligatoire: true, exemple: 'La pub que tes partenaires publieront chez eux.' },
      { id: 'lien', chemin: 'partenariat.lien', sorte: 'lien', label: "Lien d'invitation", max: 100, exemple: 'https://discord.gg/…' },
      { id: 'image', chemin: 'partenariat.image', sorte: 'image', label: "Lien d'une image (facultatif)", max: 300, exemple: 'https://…' },
    ],
  },
  partpanneau: {
    section: 'partenariat',
    bouton: 'Personnaliser le panneau',
    titre: 'Panneau des partenariats',
    champs: [
      { id: 'titre', chemin: 'partenariat.titre', label: 'Titre du panneau', max: 100, exemple: Partenariat.TITRE },
      { id: 'couleur', chemin: 'partenariat.couleur', sorte: 'couleur', label: 'Couleur du panneau', max: 20, exemple: '#70af5c (vide : celle du serveur)' },
    ],
  },
  reglement: {
    section: 'reglement',
    bouton: 'Écrire le règlement',
    titre: 'Règlement du serveur',
    champs: [
      { id: 'titre', chemin: 'reglement.titre', label: 'Titre', max: 100, exemple: Reglement.TITRE },
      { id: 'texte', chemin: 'reglement.texte', label: 'Les règles', long: true, max: 3800, obligatoire: true, exemple: '1. Reste respectueux.\n2. Pas de spam ni de pub.\n3. …' },
    ],
  },
};

/** Les commandes qu'un serveur peut désactiver : toutes, sauf /config elle-même */
const desactivables = () => commandesSlash().map((commande) => commande.data.name).filter((nom) => nom !== 'config');

/* ═══════════ La déclaration ═══════════
   Une seule commande, sans sous-commande ni option : tout se choisit dans son encart. */
const data = new SlashCommandBuilder()
  .setName('config')
  .setDescription('⚙️・Tous les réglages de Poulpi pour ton serveur, dans un seul encart et son menu')
  .setDMPermission(false)
  .setDefaultMemberPermissions(ADMIN);

/* ═══════════ La fiche d'un réglage ═══════════ */

/** La ligne qui prévient quand rien ne peut être retenu */
function alerteBase() {
  const etat = Reglages.etat();
  if (etat === 'ok') return '';
  return `${E('non')} ${expliquer({ code: etat === 'absente' ? 'BASE_ABSENTE' : 'BASE_EN_PANNE' })}`;
}

/**
 * La fiche d'un réglage : son état, et les boutons pour le changer.
 * @param {string} cle - une clé de SECTIONS
 * @param {object} o
 * @param {boolean} [o.confirmer] - le bouton « Remettre par défaut » vient d'être cliqué : on demande confirmation
 * @param {string} [o.note] - une phrase en tête (« C'est noté. »)
 */
function fiche(cle, reglages, guild, { confirmer = false, note = '' } = {}) {
  const section = SECTIONS[cle];
  const embed = encart(reglages)
    .setTitle(`${E(section.icone)} Réglages : ${section.titre}`)
    .setDescription(section.lignes(reglages, guild).map((ligne) => `> ${ligne}`).join('\n').slice(0, 4000));
  const boutons = [];
  if (confirmer) {
    boutons.push(
      new ButtonBuilder().setCustomId(`cfg:razok:${cle}`).setLabel('Oui, remettre par défaut').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`cfg:fiche:${cle}`).setLabel('Annuler').setStyle(ButtonStyle.Secondary),
    );
  } else {
    for (const f of section.ecrire || []) boutons.push(new ButtonBuilder().setCustomId(`cfg:ecrire:${f}`).setLabel(FORMULAIRES[f].bouton).setEmoji(E('crayon')).setStyle(ButtonStyle.Primary));
    if (optionsEcrites(section).length) boutons.push(new ButtonBuilder().setCustomId(`cfg:saisir:${cle}`).setLabel(section.saisir || 'Écrire une valeur').setEmoji(E('crayon')).setStyle(ButtonStyle.Primary));
    if (section.coupe && lire(reglages, section.coupe.chemin)) boutons.push(new ButtonBuilder().setCustomId(`cfg:off:${cle}`).setLabel(section.coupe.libelle).setStyle(ButtonStyle.Secondary));
    boutons.push(new ButtonBuilder().setCustomId(`cfg:raz:${cle}`).setLabel('Remettre par défaut').setStyle(ButtonStyle.Secondary));
    boutons.push(new ButtonBuilder().setCustomId('cfg:tout').setLabel('Tous les réglages').setEmoji(E('reglage')).setStyle(ButtonStyle.Secondary));
  }
  const entete = [note, confirmer ? `${E('interdit')} Tout ce réglage sera effacé, ses textes compris. Sûr ?` : '', alerteBase()].filter(Boolean).join('\n');
  const rangees = [new ActionRowBuilder().addComponents(boutons), ...(confirmer ? [] : menus(cle, reglages, guild))];
  return { content: entete || `${E('reglage')} Voici ce réglage, tel qu'il est en ce moment.`, embeds: [embed], components: rangees, allowedMentions: { parse: [] } };
}

/** Les options d'un réglage qui s'écrivent (une couleur, un lien, un texte court) : elles passent par un formulaire */
const ECRITES = ['couleur', 'image', 'pied', 'lien', 'texte'];
const optionsEcrites = (section) => (section.options || []).filter((o) => ECRITES.includes(o.sorte));

/**
 * Les menus d'une fiche : un par salon, catégorie, rôle ou choix du réglage. Ce qui est déjà
 * réglé y est présélectionné ; vider la sélection efface le réglage.
 */
function menus(cle, reglages, guild) {
  const rangees = [];
  for (const o of SECTIONS[cle].options || []) {
    const id = `cfg:sel:${cle}:${o.nom}`;
    const actuel = lire(reglages, o.chemin);
    const invite = court(o.description, 150);
    let menu = null;
    if (o.sorte === 'salon' || o.sorte === 'categorie') {
      menu = new ChannelSelectMenuBuilder().setCustomId(id).setPlaceholder(invite).setMinValues(0).setMaxValues(1)
        .setChannelTypes(...(o.sorte === 'salon' ? SALONS_TEXTE : [ChannelType.GuildCategory]));
      // Un salon supprimé depuis n'est pas présélectionné : Discord refuserait le menu
      if (actuel && guild?.channels.cache.has(actuel)) menu.setDefaultChannels(actuel);
    } else if (o.sorte === 'role') {
      menu = new RoleSelectMenuBuilder().setCustomId(id).setPlaceholder(invite).setMinValues(0).setMaxValues(1);
      if (actuel && guild?.roles.cache.has(actuel)) menu.setDefaultRoles(actuel);
    } else if (o.sorte === 'choix') {
      const choisi = actuel || o.choix[0].value;
      menu = new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(invite)
        .addOptions(o.choix.map((c) => ({ label: c.name, value: c.value, default: c.value === choisi })));
    }
    if (menu) rangees.push(new ActionRowBuilder().addComponents(menu));
  }
  return rangees;
}

/** La valeur d'un réglage d'après son chemin (« bienvenue.salon ») */
function lire(reglages, chemin) {
  return chemin.split('.').reduce((objet, cle) => (objet === null || objet === undefined ? objet : objet[cle]), reglages);
}

/** Enregistre des changements, et rend les réglages à jour (ils remplacent ceux de l'interaction) */
async function enregistrer(interaction, changements) {
  const nouveaux = await Reglages.modifier(interaction.guildId, changements);
  interaction.reglages = nouveaux;
  return nouveaux;
}

/* ═══════════ Les commandes du serveur : la fiche « Commandes » ═══════════
   Un serveur peut désactiver une commande chez lui : le bot refuse alors poliment à qui la tape.
   Un menu ne montre que 25 choix : les commandes sont rangées par ordre alphabétique sur
   plusieurs menus, et l'on coche dans chacun celles à désactiver. */

const PAR_MENU = 25;
const CLE_COMMANDES = 'commandes'; // la valeur du menu de l'encart, à côté des clés de SECTIONS

/** Les commandes désactivables, par ordre alphabétique, en paquets d'un menu */
function pagesDeCommandes() {
  const noms = desactivables().sort((a, b) => a.localeCompare(b, 'fr'));
  const pages = [];
  for (let n = 0; n < noms.length; n += PAR_MENU) pages.push(noms.slice(n, n + PAR_MENU));
  return pages;
}

/** Ce que fait une commande, sans son émoji de tête */
function resumeDe(nom) {
  const commande = commandesSlash().find((c) => c.data.name === nom);
  return court(String(commande?.data.description || '').split('・').pop(), 100);
}

/** La fiche « Commandes » : celles qui sont désactivées, et les menus où les cocher */
function ficheCommandes(reglages, { note = '' } = {}) {
  const coupees = new Set(reglages.commandesCoupees);
  const pages = pagesDeCommandes();
  const embed = encart(reglages)
    .setTitle(`${E('cadenas')} Réglages : Commandes`)
    .setDescription([
      `> **Désactivées ici** ➜ ${coupees.size ? [...coupees].sort().map((nom) => `\`/${nom}\``).join(' ') : 'aucune : toutes mes commandes marchent sur ce serveur'}`,
      '> Coche dans les menus les commandes à **désactiver**. Décoche-les pour les réactiver.',
      '> Une commande désactivée reste visible dans la liste de Discord : je refuse poliment à qui la tape.',
      `> Pour la cacher aussi : Paramètres du serveur > Intégrations > ${config.nom}.`,
    ].join('\n').slice(0, 4000));
  const boutons = [];
  if (coupees.size) boutons.push(new ButtonBuilder().setCustomId('cfg:cmdraz').setLabel('Tout réactiver').setStyle(ButtonStyle.Secondary));
  boutons.push(new ButtonBuilder().setCustomId('cfg:tout').setLabel('Tous les réglages').setEmoji(E('reglage')).setStyle(ButtonStyle.Secondary));
  const menus = pages.map((noms, page) => new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`cfg:cmd:${page}`)
      .setPlaceholder(pages.length > 1 ? `Commandes à désactiver : de /${noms[0]} à /${noms.at(-1)}`.slice(0, 150) : 'Commandes à désactiver')
      .setMinValues(0)
      .setMaxValues(noms.length)
      .addOptions(noms.map((nom) => ({ label: `/${nom}`, value: nom, description: resumeDe(nom) || undefined, default: coupees.has(nom) }))),
  ));
  const entete = [note, alerteBase()].filter(Boolean).join('\n');
  return { content: entete || `${E('reglage')} Voici les commandes de ce serveur.`, embeds: [embed], components: [new ActionRowBuilder().addComponents(boutons), ...menus], allowedMentions: { parse: [] } };
}

/* Un menu de la fiche « Commandes » : « cfg:cmd:<page> ». Ce qui est coché est désactivé ; le reste du menu est réactivé. */
async function commandesChoisies(interaction, page) {
  const noms = pagesDeCommandes()[Number(page)];
  if (!noms) return refuser(interaction, "Ce menu n'est plus pris en charge.");
  const cochees = (interaction.values || []).filter((nom) => noms.includes(nom));
  const coupees = new Set(interaction.reglages.commandesCoupees);
  for (const nom of noms) coupees.delete(nom);
  for (const nom of cochees) coupees.add(nom);
  await accuser(interaction);
  await enregistrer(interaction, { commandesCoupees: [...coupees].sort() });
  return remplacer(interaction, ficheCommandes(interaction.reglages, { note: `${E('ok')} C'est noté.` }));
}

/* ═══════════ L'encart de tous les réglages ═══════════ */
function vueDEnsemble(reglages, guild) {
  const embed = encart(reglages).setTitle(`${E('reglage')} Les réglages de ${court(guild.name, 60)}`);
  const alerte = alerteBase();
  embed.setDescription([alerte, 'Choisis un réglage dans le menu juste en dessous : sa fiche s\'ouvre ici, et tout s\'y change sur place.'].filter(Boolean).join('\n'));
  for (const section of Object.values(SECTIONS)) {
    embed.addFields({ name: `${E(section.icone)} ${section.titre}`, value: section.lignes(reglages, guild).filter((ligne) => ligne.startsWith('**')).map((ligne) => `> ${ligne}`).join('\n').slice(0, 1024) });
  }
  const coupees = reglages.commandesCoupees;
  embed.addFields({ name: `${E('cadenas')} Commandes désactivées`, value: coupees.length ? `> ${coupees.map((nom) => `\`/${nom}\``).join(' ')}`.slice(0, 1024) : '> aucune' });
  // Les rappels se posent dans leur salon, avec /rappel : ils sont seulement comptés ici
  const rappels = (reglages.rappels || []).length;
  if (rappels) embed.addFields({ name: `${E('cloche')} Rappels`, value: `> ${rappels} rappel${rappels > 1 ? 's' : ''} : \`/rappel\` pour les voir, les changer ou les enlever` });
  return embed;
}

/** Tous les réglages dans un seul encart : la vue d'ensemble, et le menu qui ouvre chaque fiche */
function tout(reglages, guild) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('cfg:menu')
    .setPlaceholder('Choisis le réglage à changer')
    .addOptions([
      ...Object.entries(SECTIONS).map(([cle, section]) => ({ label: section.titre, value: cle, description: court(section.description.split('・').pop(), 100), emoji: E(section.icone) })),
      { label: 'Commandes', value: CLE_COMMANDES, description: 'Activer ou désactiver une commande sur ce serveur', emoji: E('cadenas') },
    ]);
  const boutons = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('cfg:reset').setLabel('Tout remettre par défaut').setStyle(ButtonStyle.Secondary));
  return { content: '', embeds: [vueDEnsemble(reglages, guild)], components: [new ActionRowBuilder().addComponents(menu), boutons], allowedMentions: { parse: [] } };
}

/* ═══════════ Tout remettre par défaut ═══════════ */
function demandeDeReset() {
  return {
    content: `${E('interdit')} **Tout remettre par défaut ?**\n> Couleur, pied, images, bienvenue, suggestions, tickets, logs, signalement, partenariats (règlement et pub compris), règlement du serveur, commandes désactivées, rappels : tout sera effacé.\n> Les panneaux déjà posés restent en place.`,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('cfg:resetok').setLabel('Oui, tout remettre par défaut').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('cfg:annuler').setLabel('Annuler').setStyle(ButtonStyle.Secondary),
    )],
  };
}

/* ═══════════ /config ═══════════ */
async function execute(interaction) {
  if (horsServeur(interaction)) return;
  if (!interaction.memberPermissions.has(ADMIN)) {
    await refuser(interaction, 'Les réglages sont réservés aux administrateurs du serveur.');
    return;
  }
  await interaction.reply({ ...tout(interaction.reglages, interaction.guild), ...PRIVE });
}

/* ═══════════ Les boutons et les formulaires des fiches : « cfg:<action>:<quoi> » ═══════════ */

/** Le formulaire d'un texte long, déjà rempli avec ce qui est réglé */
function formulaire(cle, reglages) {
  const f = FORMULAIRES[cle];
  const rangees = f.champs.map((champ) => {
    const entree = new TextInputBuilder()
      .setCustomId(champ.id)
      .setLabel(champ.label)
      .setStyle(champ.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(Boolean(champ.obligatoire))
      .setMaxLength(champ.max);
    if (champ.exemple) entree.setPlaceholder(champ.exemple.slice(0, 100));
    const actuelle = lire(reglages, champ.chemin);
    const texte = actuelle === null || actuelle === undefined || actuelle === '' ? '' : (champ.sorte === 'couleur' ? `#${Number(actuelle).toString(16).padStart(6, '0')}` : String(actuelle));
    if (texte) entree.setValue(texte.slice(0, champ.max));
    return new ActionRowBuilder().addComponents(entree);
  });
  return new ModalBuilder().setCustomId(`cfg:m:${cle}`).setTitle(f.titre).addComponents(rangees);
}

/* Le formulaire envoyé : « cfg:m:<formulaire> » */
async function formulaireEnvoye(interaction, cle) {
  const f = FORMULAIRES[cle];
  if (!f) return refuser(interaction, "Ce formulaire n'est plus pris en charge.");
  const changements = {};
  for (const champ of f.champs) {
    const { valeur, erreur } = lireValeur({ sorte: champ.sorte || 'texte', max: champ.max }, interaction.fields.getTextInputValue(champ.id));
    if (erreur) return refuser(interaction, erreur);
    if (champ.obligatoire && valeur === null) return refuser(interaction, `« ${champ.label} » ne peut pas rester vide.`);
    changements[champ.chemin] = valeur;
  }
  await accuser(interaction);
  try {
    await enregistrer(interaction, changements);
  } catch (e) {
    return refuser(interaction, expliquer(e, "Ce texte n'a pas pu être enregistré. Réessaie dans un instant."));
  }
  return remplacer(interaction, fiche(f.section, interaction.reglages, interaction.guild, { note: `${E('ok')} C'est noté.` }));
}

/** Le formulaire des valeurs courtes d'un réglage (une couleur, un lien, un pied), déjà rempli */
function formulaireCourt(cle, reglages) {
  const section = SECTIONS[cle];
  const rangees = optionsEcrites(section).map((o) => {
    const max = o.max || 30;
    const entree = new TextInputBuilder()
      .setCustomId(o.nom)
      .setLabel(court(o.libelle || o.nom, 45))
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setMaxLength(max)
      .setPlaceholder(court(o.description, 100));
    const actuelle = lire(reglages, o.chemin);
    const texte = actuelle === null || actuelle === undefined || actuelle === '' ? '' : (o.sorte === 'couleur' ? `#${Number(actuelle).toString(16).padStart(6, '0')}` : String(actuelle));
    if (texte) entree.setValue(texte.slice(0, max));
    return new ActionRowBuilder().addComponents(entree);
  });
  return new ModalBuilder().setCustomId(`cfg:s:${cle}`).setTitle(court(section.titre, 45)).addComponents(rangees);
}

/* Ce formulaire envoyé : « cfg:s:<réglage> ». Un champ laissé vide remet sa valeur par défaut. */
async function saisieEnvoyee(interaction, cle) {
  const section = SECTIONS[cle];
  if (!section) return refuser(interaction, "Ce formulaire n'est plus pris en charge.");
  const changements = {};
  for (const o of optionsEcrites(section)) {
    const { valeur, erreur } = lireValeur(o, interaction.fields.getTextInputValue(o.nom));
    if (erreur) return refuser(interaction, erreur);
    changements[o.chemin] = valeur;
  }
  await accuser(interaction);
  try {
    await enregistrer(interaction, changements);
  } catch (e) {
    return refuser(interaction, expliquer(e, "Ce réglage n'a pas pu être enregistré. Réessaie dans un instant."));
  }
  return remplacer(interaction, fiche(cle, interaction.reglages, interaction.guild, { note: `${E('ok')} C'est noté.` }));
}

/* Un menu d'une fiche : « cfg:sel:<réglage>:<option> ». Une sélection vidée efface le réglage. */
async function menuChoisi(interaction, cle, nom) {
  const o = (SECTIONS[cle]?.options || []).find((option) => option.nom === nom);
  if (!o) return refuser(interaction, "Ce menu n'est plus pris en charge.");
  const choisi = interaction.values?.[0] ?? null;
  let valeur = null;
  let erreur = '';
  if (choisi !== null) {
    if (o.sorte === 'salon' || o.sorte === 'categorie') {
      const salon = interaction.guild.channels.cache.get(choisi);
      if (!salon) erreur = 'Je ne vois pas ce salon. Vérifie que j\'y ai accès.';
      else erreur = o.sorte === 'salon' ? refusDuSalon(interaction, salon) : refusDeLaCategorie(interaction, salon);
      valeur = choisi;
    } else if (o.sorte === 'role') {
      const role = interaction.guild.roles.cache.get(choisi);
      if (!role) erreur = 'Je ne vois pas ce rôle.';
      else erreur = o.donne ? refusDuRoleDonne(interaction, role) : refusDuRoleEquipe(interaction, role);
      valeur = choisi;
    } else {
      const lu = lireValeur(o, choisi);
      valeur = lu.valeur ?? null;
      erreur = lu.erreur || '';
    }
  }
  // Refusé : la fiche est refaite, son menu revient à ce qui est vraiment réglé
  if (erreur) return remplacer(interaction, fiche(cle, interaction.reglages, interaction.guild, { note: `${E('non')} ${erreur}` }));
  await accuser(interaction);
  await enregistrer(interaction, { [o.chemin]: valeur });
  return remplacer(interaction, fiche(cle, interaction.reglages, interaction.guild, { note: `${E('ok')} C'est noté.` }));
}

/**
 * Accuse réception avant d'écrire dans la base : Discord n'attend une réponse que trois
 * secondes. Sur une fiche (un bouton, ou un formulaire ouvert depuis elle), la fiche sera
 * mise à jour à la place ; sinon, la réponse arrivera en privé.
 */
function accuser(interaction) {
  const surUneFiche = interaction.isMessageComponent?.() || interaction.isFromMessage?.();
  return surUneFiche ? accuserLeClic(interaction) : patienterEnPrive(interaction);
}

async function composant(interaction, [action, quoi, option]) {
  if (horsServeur(interaction)) return;
  if (!interaction.memberPermissions.has(ADMIN)) {
    await refuser(interaction, 'Les réglages sont réservés aux administrateurs du serveur.');
    return;
  }
  const { reglages, guild } = interaction;
  try {
    if (action === 'm') await formulaireEnvoye(interaction, quoi);
    else if (action === 's') await saisieEnvoyee(interaction, quoi);
    else if (action === 'tout') await remplacer(interaction, tout(reglages, guild));
    else if (action === 'menu' && SECTIONS[interaction.values?.[0]]) await remplacer(interaction, fiche(interaction.values[0], reglages, guild));
    else if (action === 'menu' && interaction.values?.[0] === CLE_COMMANDES) await remplacer(interaction, ficheCommandes(reglages));
    else if (action === 'cmd') await commandesChoisies(interaction, quoi);
    else if (action === 'cmdraz') {
      await accuser(interaction);
      await enregistrer(interaction, { commandesCoupees: [] });
      await remplacer(interaction, ficheCommandes(interaction.reglages, { note: `${E('ok')} Toutes mes commandes sont de nouveau actives sur ce serveur.` }));
    }
    else if (action === 'sel') await menuChoisi(interaction, quoi, option);
    else if (action === 'saisir' && SECTIONS[quoi] && optionsEcrites(SECTIONS[quoi]).length) await interaction.showModal(formulaireCourt(quoi, reglages));
    else if (action === 'reset') await remplacer(interaction, { ...demandeDeReset(), embeds: [] });
    else if (action === 'ecrire' && FORMULAIRES[quoi]) await interaction.showModal(formulaire(quoi, reglages));
    else if (action === 'fiche' && SECTIONS[quoi]) await remplacer(interaction, fiche(quoi, reglages, guild));
    else if (action === 'raz' && SECTIONS[quoi]) await remplacer(interaction, fiche(quoi, reglages, guild, { confirmer: true }));
    else if (action === 'razok' && SECTIONS[quoi]) {
      // La section entière reprend ses valeurs par défaut (« couleur » et « footer » sont leur propre section)
      await accuser(interaction);
      interaction.reglages = await Reglages.remettre(interaction.guildId, [quoi]);
      await remplacer(interaction, fiche(quoi, interaction.reglages, guild, { note: `${E('ok')} Remis par défaut.` }));
    } else if (action === 'off' && SECTIONS[quoi]?.coupe) {
      await accuser(interaction);
      await enregistrer(interaction, { [SECTIONS[quoi].coupe.chemin]: null });
      await remplacer(interaction, fiche(quoi, interaction.reglages, guild, { note: `${E('ok')} C'est fait. Le reste du réglage est gardé.` }));
    } else if (action === 'resetok') {
      await accuser(interaction);
      interaction.reglages = await Reglages.remettre(interaction.guildId);
      await remplacer(interaction, { content: `${E('ok')} Tout est remis par défaut. Poulpi reprend ses réglages d'origine sur ce serveur.`, embeds: [], components: [] });
    } else if (action === 'annuler') {
      await remplacer(interaction, { content: 'Rien n\'a changé.', embeds: [], components: [] });
    } else {
      await refuser(interaction, "Ce bouton n'est plus pris en charge.");
    }
  } catch (e) {
    await refuser(interaction, expliquer(e, "Ce réglage n'a pas pu être changé. Réessaie dans un instant."));
  }
}

module.exports = {
  commandes: [{ data, execute, categorie: 'Réglages' }],
  composants: { cfg: composant },
  SECTIONS,
  FORMULAIRES,
  lireValeur,
  fiche,
  ficheCommandes,
  pagesDeCommandes,
  tout,
  desactivables,
};
