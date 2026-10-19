// ─────────────────────────────────────────────────────────────
//  support.js — le serveur de support de Poulpi
//
//  Poulpi a UN serveur à lui : celui où ses utilisateurs viennent demander
//  de l'aide (config.support.serveur). Ce fichier en est le PLAN : ses
//  rôles, ses catégories, ses salons et leurs permissions. La commande
//  /installer-support (commands/support.js), qui n'existe que sur ce
//  serveur, déroule ce plan, puis règle Poulpi et pose ses panneaux.
//
//  Ce que le plan ne fait jamais : supprimer. Un rôle ou un salon qui
//  porte déjà le nom prévu est repris tel quel (la commande peut donc
//  être relancée), et les salons d'avant sont, au choix, laissés où ils
//  sont ou rangés dans une catégorie « Archives » que seule l'équipe voit.
//
//  Rien n'est gardé par le bot : il retrouve ses rôles et ses salons à
//  leur nom. Le compteur de serveurs (un salon vocal fermé, renommé de
//  temps en temps) ne dit que ce que le statut du bot dit déjà.
// ─────────────────────────────────────────────────────────────

const { ChannelType, OverwriteType, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const Prives = require('./salons-prives');

const RAISON = 'Installation du serveur de support';
const PAR_CATEGORIE = 50; // Discord ne range pas plus de 50 salons dans une catégorie

/** Ce serveur est-il le serveur de support ? */
const estLeSupport = (guildId) => Boolean(config.support?.serveur) && guildId === config.support.serveur;

/* ─────────── Les rôles ─────────── */

/**
 * `apart` : affiché à part dans la liste des membres ; `pouvoirs` : ses permissions de
 * serveur (les autres rôles n'en ont aucune : ce sont des étiquettes) ; `sous` : le rôle
 * gardé (GARDES) juste sous lequel il se range ; `avant` : ses anciens noms (un rôle qui
 * les porte encore est repris, puis renommé). Comme sur les serveurs de support des grands
 * bots : une équipe par étages, des remerciements, et des notifications à la carte.
 * Les couleurs (5.0) vont ensemble : le rose du logo pour l'équipe, une teinte franche par
 * étage, des tons clairs pour les remerciements, un gris bleuté pour les membres.
 */
const ROLES = [
  // Toute l'équipe le porte, les supports en essai compris : il ouvre les salons de l'équipe et les tickets
  { cle: 'equipe', nom: '🐙 Équipe Poulpi', couleur: 0xe8546b, apart: true, pouvoirs: ['ManageMessages', 'ModerateMembers', 'ManageThreads'] },
  // Les nouveaux du support, le temps de faire leurs preuves (avec « Équipe Poulpi »)
  { cle: 'essai', nom: '🌱 Support en essai', couleur: 0x9fe6bf, apart: true, sous: '🎧 Support' },
  // Des remerciements, donnés à la main par l'équipe
  { cle: 'chasseur', nom: '🐞 Chasseur de bugs', couleur: 0xffd166 },
  { cle: 'contributeur', nom: '🏆 Contributeur', couleur: 0x5fd3e8 },
  // Pris dans #notifications, comme les rôles qui suivent : il ouvre la catégorie « Bêta »
  { cle: 'testeur', nom: '🧪 Testeurs', couleur: 0x8fe3d0 },
  { cle: 'membre', nom: '🫧 Membre', avant: '✅ Membre', couleur: 0xb7c3d0 },
  // Les notifications : chacun les prend ou les rend dans #notifications
  { cle: 'annonces', nom: '📣 Annonces', avant: '📢 Annonces' },
  { cle: 'maj', nom: '🚀 Mises à jour', avant: '🆕 Mises à jour' },
  { cle: 'statut', nom: '📡 Statut', avant: '🟢 Statut' },
  { cle: 'giveaways', nom: '🎁 Giveaways' },
];

/**
 * Les rôles d'AVANT que le serveur garde, sous un nouveau nom et à une couleur de Poulpi.
 * `avant` : ses noms d'avant (celui du temps de BASE, puis ceux des versions précédentes).
 * Dans l'ordre où ils sont rangés, du haut vers le bas.
 */
const GARDES = [
  { avant: ['👑 Owner', '👑 Fondateur'], nom: '💎 Fondateur', couleur: 0xffc24b, apart: true },
  // Le rôle à part du bot BASE devient celui de Poulpi, qui le reçoit
  { avant: '🔮 Base Industrie', nom: '🐙 Poulpi', couleur: 0xe8546b, apart: true, pourLeBot: true },
  { avant: ['🛡️ Admins', '🛡️ Administration'], nom: '⚡ Administration', couleur: 0xff5c5c, apart: true },
  { avant: ['📆 Développeur', '💻 Développement'], nom: '🛠️ Développement', couleur: 0x4da3ff, apart: true },
  { avant: ['🎖️ Modérateurs', '🛟 Modération'], nom: '🚨 Modération', couleur: 0xff8c42, apart: true },
  { avant: ['👕 Support', '🎫 Support'], nom: '🎧 Support', couleur: 0x2ecc8f, apart: true },
  // Les partenariats : la pièce de puzzle, comme partout ailleurs (plus de poignée de main)
  { avant: ['🪄 Gestion Partenariats', '🤝 Responsable des partenariats'], nom: '🧩 Responsable des partenariats', couleur: 0xa77bff },
  { avant: ['🎫 Partner', '🤝 Partenaire'], nom: '🧩 Partenaire', couleur: 0xcbb2ff },
  { avant: '🧠 Bots', nom: '🤖 Bots', couleur: 0x7f8c9b, apart: true },
];

/** Tous les noms d'un rôle, d'une catégorie ou d'un salon du plan : le nouveau, puis ceux d'avant */
const nomsDe = (prevu) => [prevu.nom, ...[].concat(prevu.avant || [])];

/**
 * Les bots que Matteo a choisi de retirer du serveur (11/10/2026), au nom de leur compte ou à
 * leur surnom d'ici. Les autres bots restent.
 */
// DISBOARD n'y est plus : le serveur est référencé sur disboard.org, qui a besoin de son bot (/bump)
const BOTS_A_RETIRER = ['ASCEND', 'Sky', 'Base Sky', 'Boogie', 'Boogie → music', 'Dyno', 'Wick', 'Service'];

/* ─────────── Les permissions des salons ─────────── */

const LIRE = ['ViewChannel', 'ReadMessageHistory'];
const ECRIRE = ['SendMessages', 'EmbedLinks', 'AttachFiles', 'AddReactions', 'UseExternalEmojis', 'SendMessagesInThreads'];
const FILS = ['CreatePublicThreads', 'CreatePrivateThreads'];
const PARLER = ['Connect', 'Speak', 'UseVAD', 'Stream'];
/** Ce qu'il faut au bot dans ses propres salons */
const ROBOT = [...LIRE, ...ECRIRE, 'ManageMessages', 'ManageThreads', 'CreatePublicThreads'];

/**
 * Qui fait quoi, par sorte de salon. `tous` : @everyone ; `membre` : qui a accepté le
 * règlement ; `testeur` : les testeurs ; `equipe` : l'équipe. `oui` : permis ; `non` : refusé.
 */
const ACCES = {
  // Tout le monde lit, seuls l'équipe et le bot écrivent (annonces, panneaux)
  lecture: { tous: { oui: LIRE, non: ['SendMessages', ...FILS] }, equipe: { oui: ECRIRE } },
  // Comme « lecture », mais les membres discutent dans le fil ouvert sous chaque idée
  idees: { tous: { oui: LIRE, non: ['SendMessages', ...FILS] }, membre: { oui: ['SendMessagesInThreads'] }, equipe: { oui: ECRIRE } },
  // Tout le monde lit, il faut avoir accepté le règlement pour écrire
  membres: { tous: { oui: LIRE, non: ['SendMessages', ...FILS] }, membre: { oui: ECRIRE }, equipe: { oui: [...ECRIRE, 'ManageMessages'] } },
  // L'équipe seulement
  equipe: { tous: { non: ['ViewChannel'] }, equipe: { oui: [...LIRE, ...ECRIRE] } },
  // La bêta : les testeurs et l'équipe seulement
  beta: { tous: { non: ['ViewChannel'] }, testeur: { oui: [...LIRE, ...ECRIRE] }, equipe: { oui: [...LIRE, ...ECRIRE] } },
  // Ses nouveautés : les testeurs lisent, l'équipe écrit
  betaLecture: { tous: { non: ['ViewChannel'] }, testeur: { oui: LIRE, non: ['SendMessages', ...FILS] }, equipe: { oui: [...LIRE, ...ECRIRE] } },
  // Le compteur : un salon vocal qu'on voit sans pouvoir y entrer
  compteur: { tous: { oui: ['ViewChannel'], non: ['Connect'] } },
  // Le salon vocal : il faut avoir accepté le règlement pour y entrer
  vocal: { tous: { oui: ['ViewChannel'], non: ['Connect'] }, membre: { oui: PARLER }, equipe: { oui: PARLER } },
  // Les salons d'avant : cachés
  archives: { tous: { non: ['ViewChannel'] } },
};

const drapeaux = (noms) => noms.map((nom) => PermissionFlagsBits[nom]).filter(Boolean);

/**
 * Les permissions d'un salon, prêtes pour Discord. Discord ne laisse écrire dans un salon
 * que des permissions que le bot a lui-même : celles qu'il n'a pas sont laissées de côté.
 * @param {string} profil - une clé de ACCES
 * @param {import('discord.js').Guild} guild
 * @param {object} roles - { membre, testeur, equipe } : les rôles du plan
 */
function permissions(profil, guild, roles = {}) {
  const moi = guild.members.me;
  const miennes = (noms) => drapeaux(noms || []).filter((p) => moi.permissions.has(p));
  const regle = ACCES[profil] || ACCES.lecture;
  const vocal = profil === 'compteur' || profil === 'vocal';
  const liste = [];
  const ajouter = (id, type, quoi) => {
    if (!id || !quoi) return;
    const allow = miennes(quoi.oui);
    const deny = miennes(quoi.non);
    if (allow.length || deny.length) liste.push({ id, type, allow, deny });
  };
  ajouter(guild.id, OverwriteType.Role, regle.tous);
  ajouter(roles.membre?.id, OverwriteType.Role, regle.membre);
  ajouter(roles.testeur?.id, OverwriteType.Role, regle.testeur);
  ajouter(roles.equipe?.id, OverwriteType.Role, regle.equipe);
  ajouter(moi.id, OverwriteType.Member, { oui: vocal ? ['ViewChannel', 'Connect'] : ROBOT });
  return liste;
}

/* ─────────── Les catégories et les salons ─────────── */

/** Le nom du compteur : « 🐙・12 serveurs » */
const nomDuCompteur = (n) => `🐙・${n} serveur${n > 1 ? 's' : ''}`;
const EST_LE_COMPTEUR = /^🐙・\d+ serveurs?$/u;

/**
 * Le plan, du haut vers le bas. `acces` d'une catégorie : celui de ses salons, sauf
 * quand un salon donne le sien. `type: 'vocal'` : un salon vocal ; sinon, un salon de texte.
 */
const PLAN = [
  { cle: 'chiffres', nom: '📊 Poulpi en chiffres', acces: 'compteur', salons: [
    { cle: 'compteur', nom: nomDuCompteur(0), type: 'vocal' },
  ] },
  { cle: 'accueil', nom: '🐙 Poulpi', acces: 'lecture', salons: [
    { cle: 'bienvenue', nom: '👋・bienvenue', sujet: 'Les nouveaux arrivants. Bienvenue à eux !' },
    { cle: 'reglement', nom: '📜・règlement', sujet: 'À lire et à accepter pour écrire sur le serveur.' },
    { cle: 'annonces', nom: '📢・annonces', sujet: 'Les nouvelles de Poulpi et de son serveur.' },
    { cle: 'maj', nom: '🆕・mises-à-jour', sujet: 'Ce qui change dans Poulpi, version après version.' },
    { cle: 'statut', nom: '🟢・statut', sujet: 'Poulpi est-il en ligne ? Les pannes, les redémarrages et les retours à la normale.' },
    { cle: 'faq', nom: '❓・questions-fréquentes', sujet: "Les réponses aux questions qu'on nous pose le plus." },
    { cle: 'liens', nom: '🔗・liens-utiles', sujet: "Les liens officiels de Poulpi : l'ajouter, son serveur, ses pages légales." },
    { cle: 'notifications', nom: '🔔・notifications', sujet: 'Choisis ce dont tu veux être prévenu.' },
  ] },
  { cle: 'support', nom: '🛟 Support', acces: 'lecture', salons: [
    { cle: 'aide', nom: '🎫・support', sujet: "Une question, un bug, une idée : tout part d'ici." },
    { cle: 'aideRapide', nom: '⚡・aide-rapide', acces: 'membres', sujet: "Une petite question sur Poulpi ? Pose-la ici : la communauté et l'équipe répondent." },
    { cle: 'tutoriels', nom: '📚・tutoriels', sujet: 'Pas à pas : chaque panneau de Poulpi, posé avec /poulpi.' },
    { cle: 'bugs', nom: '🐞・bugs-connus', sujet: 'Les bugs repérés, et où en est leur correction.' },
    { cle: 'idees', nom: '💡・idées', acces: 'idees', sujet: 'Les idées proposées pour Poulpi. On vote avec les réactions.' },
  ] },
  { cle: 'communaute', nom: '💬 Communauté', acces: 'membres', salons: [
    { cle: 'discussion', nom: '💬・discussion', sujet: 'Pour parler de Poulpi, de vos serveurs, et du reste.' },
    { cle: 'vitrine', nom: '📸・vos-serveurs', sujet: 'Montre ce que tu as fait avec Poulpi sur ton serveur.' },
    { cle: 'commandes', nom: '🤖・commandes', sujet: 'Essaie Poulpi ici : tout commence par /poulpi.' },
    { cle: 'giveaways', nom: '🎁・giveaways', acces: 'lecture', sujet: 'Les giveaways du serveur.' },
    { cle: 'vocal', nom: '🔊 Salon vocal', type: 'vocal', acces: 'vocal' },
  ] },
  { cle: 'partenaires', nom: '🧩 Partenaires', avant: '🤝 Partenaires', acces: 'lecture', salons: [
    { cle: 'partenariats', nom: '🧩・partenariats', avant: '🤝・partenariats', sujet: 'Proposer un partenariat avec Poulpi.' },
    { cle: 'nosPartenaires', nom: '📑・nos-partenaires', sujet: 'Les serveurs et les projets partenaires de Poulpi.' },
  ] },
  // Les testeurs seulement : ils prennent leur rôle dans #notifications
  { cle: 'beta', nom: '🧪 Bêta', acces: 'beta', salons: [
    { cle: 'nouveautesBeta', nom: '🧪・nouveautés-bêta', acces: 'betaLecture', sujet: 'Ce qui arrive bientôt dans Poulpi, à essayer avant tout le monde.' },
    { cle: 'retoursBeta', nom: '💬・retours-bêta', sujet: 'Ton avis sur les nouveautés en essai : ce qui marche, ce qui coince.' },
  ] },
  { cle: 'coulisses', nom: '🔒 Équipe', acces: 'equipe', salons: [
    { cle: 'annoncesEquipe', nom: '📣・annonces-équipe', sujet: "Les consignes et les nouvelles de l'équipe." },
    { cle: 'equipe', nom: '💬・équipe', sujet: "Le salon de l'équipe." },
    { cle: 'formation', nom: '🌱・formation', sujet: 'Pour bien débuter au support : les réponses types et les bons réflexes.' },
    { cle: 'signalements', nom: '🚨・signalements', sujet: 'Les signalements des membres arrivent ici.' },
    { cle: 'logs', nom: '📋・logs', sujet: 'Ce que fait la modération, et les tickets ouverts et fermés.' },
  ] },
  // Les tickets et les partenariats s'ouvrent ici : un salon privé par demande
  { cle: 'tickets', nom: '🎫 Tickets', acces: 'equipe', salons: [] },
];

const NOM_ARCHIVES = '📦 Archives';
const nomDesArchives = (n) => (n ? `${NOM_ARCHIVES} ${n + 1}` : NOM_ARCHIVES);
const estUneArchive = (salon) => salon?.type === ChannelType.GuildCategory && salon.name.startsWith(NOM_ARCHIVES);

const typeDe = (salon) => (salon.type === 'vocal' ? ChannelType.GuildVoice : ChannelType.GuildText);

/**
 * Deux noms sont-ils le même ? Discord réécrit un peu les noms qu'on lui donne (minuscules
 * pour un salon de texte, sélecteur de variante d'un émoji retiré) : la comparaison n'en
 * tient pas compte, pour qu'une relance reconnaisse ce qui est déjà là.
 */
const VARIANTE = new RegExp(String.fromCharCode(0xfe0f), 'g');
const lisse = (nom) => String(nom ?? '').normalize('NFC').replace(VARIANTE, '').toLowerCase();
const memeNom = (a, b) => lisse(a) === lisse(b);
/** Ce nom est-il celui du rôle, de la catégorie ou du salon du plan, ou l'un de ses noms d'avant ? */
const porteLeNom = (nom, prevu) => nomsDe(prevu).some((n) => memeNom(nom, n));

/** Une catégorie du plan, si elle existe déjà sur le serveur */
const categorieExistante = (guild, prevue) => guild.channels.cache.find((s) => s.type === ChannelType.GuildCategory && porteLeNom(s.name, prevue)) || null;

/** Un salon du plan, s'il existe déjà dans sa catégorie */
function salonExistant(guild, prevu, categorie) {
  if (!categorie) return null;
  const type = typeDe(prevu);
  return guild.channels.cache.find((s) => s.type === type && s.parentId === categorie.id
    && (prevu.cle === 'compteur' ? EST_LE_COMPTEUR.test(s.name) : porteLeNom(s.name, prevu))) || null;
}

/** Les salons d'avant : ni ceux du plan, ni un ticket ouvert, ni déjà rangés */
function anciens(guild, gardes) {
  return [...guild.channels.cache.values()].filter((s) => s.type !== ChannelType.GuildCategory
    && !s.isThread?.()
    && !gardes.has(s.id)
    && !gardes.has(s.parentId)
    && !Prives.lire(s)
    && !estUneArchive(guild.channels.cache.get(s.parentId)));
}

/**
 * Ce que l'installation va faire, sans rien toucher : pour le résumé montré avant de lancer.
 * @returns {{ roles: number, categories: number, salons: number, anciens: number }} ce qui reste à créer, et les salons d'avant
 */
function apercu(guild) {
  const gardes = new Set();
  let categories = 0;
  let salons = 0;
  for (const c of PLAN) {
    const categorie = categorieExistante(guild, c);
    if (categorie) gardes.add(categorie.id); else categories++;
    for (const s of c.salons) {
      const salon = salonExistant(guild, s, categorie);
      if (salon) gardes.add(salon.id); else salons++;
    }
  }
  return {
    roles: ROLES.filter((r) => !guild.roles.cache.some((x) => porteLeNom(x.name, r) && !x.managed)).length,
    categories,
    salons,
    anciens: anciens(guild, gardes).length,
  };
}

/**
 * Déroule le plan sur le serveur : les rôles, les catégories, les salons, leur ordre, puis
 * le rangement des salons d'avant. Chaque étape est tentée seule : ce que Discord refuse est
 * noté dans `echecs`, et la suite continue.
 * @param {import('discord.js').Guild} guild
 * @param {object} [o]
 * @param {boolean} [o.ranger] - ranger les salons d'avant dans « Archives »
 * @param {(texte: string) => any} [o.dire] - où en est l'installation
 * @returns {Promise<{ roles: object, categories: object, salons: object, nouveaux: Set<string>, crees: number, repris: number, ranges: number, echecs: string[] }>}
 */
async function construire(guild, { ranger = true, dire = () => {} } = {}) {
  const moi = guild.members.me;
  const bilan = { roles: {}, categories: {}, salons: {}, nouveaux: new Set(), crees: 0, repris: 0, ranges: 0, echecs: [] };
  const noter = (quoi, e) => bilan.echecs.push(`${quoi} : ${e?.message || e}`);

  // 1. Les rôles. Sans eux, les permissions des salons ne voudraient rien dire : un refus arrête tout.
  await dire('Je crée les rôles…');
  for (const r of ROLES) {
    let role = guild.roles.cache.find((x) => porteLeNom(x.name, r) && !x.managed);
    if (role) {
      bilan.repris++;
      if (role.name !== r.nom) await role.edit({ name: r.nom, ...(r.couleur ? { color: r.couleur } : {}), reason: RAISON }).catch((e) => noter(`le nom du rôle ${role.name}`, e));
    }
    else {
      role = await guild.roles.create({
        name: r.nom,
        ...(r.couleur ? { color: r.couleur } : {}),
        hoist: Boolean(r.apart),
        mentionable: false,
        permissions: drapeaux(r.pouvoirs || []).filter((p) => moi.permissions.has(p)),
        reason: RAISON,
      });
      bilan.crees++;
    }
    bilan.roles[r.cle] = role;
  }

  // 2. Les catégories et leurs salons
  await dire('Je crée les catégories et les salons…');
  for (const c of PLAN) {
    let categorie = categorieExistante(guild, c);
    if (categorie) {
      bilan.repris++;
      if (categorie.name !== c.nom) await categorie.setName(c.nom, RAISON).catch((e) => noter(`le nom de la catégorie ${categorie.name}`, e));
    }
    else {
      try {
        categorie = await guild.channels.create({ name: c.nom, type: ChannelType.GuildCategory, permissionOverwrites: permissions(c.acces, guild, bilan.roles), reason: RAISON });
        bilan.crees++;
      } catch (e) {
        noter(`la catégorie ${c.nom}`, e);
        continue;
      }
    }
    bilan.categories[c.cle] = categorie;
    for (const s of c.salons) {
      let salon = salonExistant(guild, s, categorie);
      if (salon) {
        bilan.repris++;
        if (s.cle !== 'compteur' && !memeNom(salon.name, s.nom)) await salon.setName(s.nom, RAISON).catch((e) => noter(`le nom du salon ${salon.name}`, e));
      }
      else {
        try {
          salon = await guild.channels.create({
            name: s.nom,
            type: typeDe(s),
            parent: categorie.id,
            ...(s.sujet ? { topic: s.sujet } : {}),
            permissionOverwrites: permissions(s.acces || c.acces, guild, bilan.roles),
            reason: RAISON,
          });
          bilan.crees++;
          bilan.nouveaux.add(s.cle);
        } catch (e) {
          noter(`le salon ${s.nom}`, e);
          continue;
        }
      }
      bilan.salons[s.cle] = salon;
    }
  }

  // 3. Les salons d'avant, rangés dans « Archives » : ils gardent leurs messages, on ne les voit plus
  const gardes = new Set([...Object.values(bilan.categories), ...Object.values(bilan.salons)].map((s) => s.id));
  const archives = [];
  /** La première archive qui a encore de la place, ou une nouvelle */
  const archiveLibre = async () => {
    let archive = archives.find((a) => a.place > 0);
    for (let n = archives.length; !archive; n++) {
      const nom = nomDesArchives(n);
      const categorie = categorieExistante(guild, { nom })
        || (await guild.channels.create({ name: nom, type: ChannelType.GuildCategory, permissionOverwrites: permissions('archives', guild, bilan.roles), reason: RAISON }));
      const place = PAR_CATEGORIE - [...guild.channels.cache.values()].filter((s) => s.parentId === categorie.id).length;
      archives.push({ categorie, place });
      if (place > 0) archive = archives.at(-1);
    }
    return archive;
  };
  if (ranger) {
    const aRanger = anciens(guild, gardes);
    if (aRanger.length) await dire(`Je range les ${aRanger.length} salons d'avant dans « Archives »…`);
    for (const salon of aRanger) {
      let archive;
      try {
        archive = await archiveLibre();
      } catch (e) {
        // Sans catégorie où les ranger, inutile d'essayer les suivants
        noter('la catégorie « Archives » (les salons d\'avant ne sont pas rangés)', e);
        break;
      }
      try {
        await salon.setParent(archive.categorie.id, { lockPermissions: true, reason: RAISON });
        archive.place--;
        bilan.ranges++;
      } catch (e) {
        noter(`le salon ${salon.name} (non rangé)`, e);
      }
    }
  }

  // 4. L'ordre : le plan en haut, les catégories d'avant ensuite, les archives tout en bas
  try {
    const prevues = PLAN.map((c) => bilan.categories[c.cle]).filter(Boolean);
    const rangees = [...guild.channels.cache.values()].filter(estUneArchive);
    const autres = [...guild.channels.cache.values()]
      .filter((s) => s.type === ChannelType.GuildCategory && !prevues.includes(s) && !rangees.includes(s))
      .sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0));
    await guild.channels.setPositions([...prevues, ...autres, ...rangees].map((s, position) => ({ channel: s.id, position })));
  } catch (e) {
    noter("l'ordre des catégories", e);
  }
  // Puis, dans chaque catégorie du plan, ses salons dans l'ordre prévu : un salon ajouté par une
  // version récente du plan se range à sa place, au lieu de finir en bas. Ceux d'en plus suivent.
  try {
    const places = [];
    for (const c of PLAN) {
      const categorie = bilan.categories[c.cle];
      const prevus = c.salons.map((s) => bilan.salons[s.cle]).filter(Boolean);
      if (!categorie || !prevus.length) continue;
      const autres = [...guild.channels.cache.values()]
        .filter((s) => s.parentId === categorie.id && !prevus.includes(s))
        .sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0));
      [...prevus, ...autres].forEach((s, position) => places.push({ channel: s.id, position }));
    }
    if (places.length) await guild.channels.setPositions(places);
  } catch (e) {
    noter("l'ordre des salons", e);
  }
  return bilan;
}

/** Un salon du plan, retrouvé à son nom (pour y renvoyer depuis un texte), ou null */
function salonDuPlan(guild, cle) {
  for (const c of PLAN) {
    const prevu = c.salons.find((s) => s.cle === cle);
    if (prevu) return salonExistant(guild, prevu, categorieExistante(guild, c));
  }
  return null;
}

/* ─────────── Le ménage : les rôles, les archives et les bots d'avant ───────────
   Quatre gestes, chacun lancé par un bouton de /installer-support (action « Faire le ménage ») :
   ranger les rôles gardés, supprimer les rôles qui ne servent plus, supprimer les salons
   archivés, retirer les bots. Rien de tout cela ne part tout seul : la commande montre
   d'abord les listes, et les suppressions, qui sont définitives, sont réservées au
   propriétaire du serveur. */

/**
 * Où en sont les rôles du serveur.
 *   gardes       les rôles d'avant qu'on garde (GARDES), que le bot peut modifier
 *   prevus       les rôles du plan (ROLES), que le bot peut modifier
 *   inutiles     les autres : ni gardés, ni du plan, ni gérés par une application, ni portés par le bot
 *   horsDePortee ceux qui sont au niveau du rôle le plus haut du bot, ou au-dessus : il ne peut pas y toucher
 */
function etatDesRoles(guild) {
  const moi = guild.members.me;
  const sommet = moi.roles.highest;
  const etat = { gardes: [], prevus: [], inutiles: [], horsDePortee: [] };
  for (const role of guild.roles.cache.values()) {
    if (role.id === guild.id || role.managed) continue;
    const garde = GARDES.find((g) => porteLeNom(role.name, g));
    const prevu = ROLES.find((r) => porteLeNom(role.name, r));
    const aPortee = role.comparePositionTo(sommet) < 0;
    if (!garde && !prevu && moi.roles.cache.has(role.id)) continue; // un rôle que le bot porte lui-même reste tel quel
    if (!aPortee) etat.horsDePortee.push(role);
    else if (garde) etat.gardes.push({ role, ...garde });
    else if (prevu) etat.prevus.push({ role, ...prevu });
    else etat.inutiles.push(role);
  }
  // Du haut de la liste vers le bas, comme dans les paramètres du serveur
  etat.inutiles.sort((a, b) => b.comparePositionTo(a));
  etat.horsDePortee.sort((a, b) => b.comparePositionTo(a));
  return etat;
}

/**
 * Range les rôles : les rôles gardés prennent leur nouveau nom et leur couleur, ceux du plan
 * leur couleur, et tous se placent dans l'ordre, juste sous le rôle le plus haut du bot ; les
 * autres rôles suivent, sans changer d'ordre entre eux.
 * Le bot reçoit le rôle à part qui portait le bot d'avant.
 * @returns {Promise<{ modifies: number, echecs: string[] }>}
 */
async function rangerLesRoles(guild) {
  const moi = guild.members.me;
  const { gardes, prevus } = etatDesRoles(guild);
  const bilan = { modifies: 0, echecs: [] };
  for (const r of [...gardes, ...prevus]) {
    const voulu = { name: r.nom, color: r.couleur ?? 0, hoist: Boolean(r.apart) };
    if (r.role.name === voulu.name && r.role.color === voulu.color && r.role.hoist === voulu.hoist) continue;
    try {
      await r.role.edit({ ...voulu, reason: RAISON });
      bilan.modifies++;
    } catch (e) {
      bilan.echecs.push(`le rôle ${r.role.name} : ${e.message}`);
    }
  }
  const mien = gardes.find((g) => g.pourLeBot);
  if (mien && !moi.roles.cache.has(mien.role.id)) {
    await moi.roles.add(mien.role.id, RAISON).catch((e) => bilan.echecs.push(`mon rôle ${mien.nom} : ${e.message}`));
  }
  try {
    // Les rôles gardés, chacun suivi des rôles du plan qui se rangent sous lui (`sous`), puis les autres rôles du plan
    const duPlan = (r) => prevus.find((x) => x.cle === r.cle)?.role;
    const places = new Set(GARDES.map((g) => g.nom));
    const tete = [
      ...GARDES.flatMap((g) => [gardes.find((x) => x.avant === g.avant)?.role, ...ROLES.filter((r) => r.sous === g.nom).map(duPlan)]),
      ...ROLES.filter((r) => !places.has(r.sous)).map(duPlan),
    ].filter(Boolean);
    // Discord veut une place par rôle, sans doublon : tous les rôles sous celui du bot sont
    // replacés d'un coup, de la place la plus haute jusqu'à 1 (0 est celle de @everyone)
    const suite = [...guild.roles.cache.values()]
      .filter((role) => role.id !== guild.id && role.comparePositionTo(moi.roles.highest) < 0 && !tete.includes(role))
      .sort((a, b) => b.comparePositionTo(a));
    const ordre = [...tete, ...suite];
    if (tete.length) await guild.roles.setPositions(ordre.map((role, n) => ({ role: role.id, position: ordre.length - n })));
  } catch (e) {
    bilan.echecs.push(`l'ordre des rôles : ${e.message}`);
  }
  return bilan;
}

/** Supprime les rôles qui ne servent plus. Définitif. */
async function supprimerLesRoles(guild) {
  const bilan = { supprimes: 0, echecs: [] };
  for (const role of etatDesRoles(guild).inutiles) {
    try {
      await role.delete(RAISON);
      bilan.supprimes++;
    } catch (e) {
      bilan.echecs.push(`le rôle ${role.name} : ${e.message}`);
    }
  }
  return bilan;
}

/**
 * Ce que le rangement a laissé derrière lui : les salons des catégories « Archives », et les
 * catégories à supprimer avec eux (les archives, et les catégories d'avant restées vides).
 */
function etatDesArchives(guild) {
  const tous = [...guild.channels.cache.values()];
  const archives = tous.filter(estUneArchive);
  const duPlan = PLAN.flatMap(nomsDe);
  const vides = tous.filter((s) => s.type === ChannelType.GuildCategory && !estUneArchive(s)
    && !duPlan.some((nom) => memeNom(s.name, nom)) && !tous.some((x) => x.parentId === s.id));
  return { salons: tous.filter((s) => archives.some((a) => a.id === s.parentId)), categories: [...vides, ...archives] };
}

/** Supprime les salons archivés et leurs messages, puis les catégories vides. Définitif. */
async function viderLesArchives(guild) {
  const { salons, categories } = etatDesArchives(guild);
  const bilan = { salons: 0, categories: 0, echecs: [] };
  // 50074 : Discord garde le salon des règles et celui des nouveautés d'un serveur « communauté »
  const refus = (e) => (e.code === 50074 ? "Discord le garde, c'est le salon des règles ou des nouveautés de la communauté : choisis-en un autre dans Paramètres du serveur > Communauté" : e.message);
  for (const salon of salons) {
    try {
      await salon.delete(RAISON);
      bilan.salons++;
    } catch (e) {
      bilan.echecs.push(`le salon ${salon.name} : ${refus(e)}`);
    }
  }
  for (const categorie of categories) {
    // Une archive dont un salon n'a pas pu partir reste, pour qu'il ne redevienne pas visible
    if ([...guild.channels.cache.values()].some((s) => s.parentId === categorie.id)) continue;
    try {
      await categorie.delete(RAISON);
      bilan.categories++;
    } catch (e) {
      bilan.echecs.push(`la catégorie ${categorie.name} : ${e.message}`);
    }
  }
  return bilan;
}

/** Les bots à retirer qui sont encore sur le serveur : cherchés à leur nom, jamais un humain, jamais le bot lui-même */
async function botsARetirer(guild) {
  const trouves = new Map();
  for (const nom of BOTS_A_RETIRER) {
    const liste = await guild.members.search({ query: nom.slice(0, 32), limit: 10 }).catch(() => null);
    for (const membre of liste?.values() || []) {
      if (!membre.user?.bot || membre.id === guild.members.me.id) continue;
      if ([membre.user.username, membre.displayName, membre.user.globalName].some((x) => memeNom(x, nom))) trouves.set(membre.id, membre);
    }
  }
  return [...trouves.values()];
}

/** Retire du serveur les bots de la liste. Ils peuvent être réinvités ; leurs réglages d'ici peuvent être perdus. */
async function retirerLesBots(guild) {
  const bilan = { retires: [], echecs: [] };
  for (const membre of await botsARetirer(guild)) {
    try {
      await membre.kick(RAISON);
      bilan.retires.push(membre.displayName || membre.user.username);
    } catch (e) {
      bilan.echecs.push(`le bot ${membre.displayName || membre.user.username} : ${e.message}`);
    }
  }
  return bilan;
}

/* ─────────── Retrouver le plan, sans rien créer ─────────── */

/** Les rôles, les catégories et les salons du plan qui existent déjà sur le serveur : { roles, categories, salons } */
function retrouver(guild) {
  const roles = {};
  for (const r of ROLES) {
    const role = guild.roles.cache.find((x) => porteLeNom(x.name, r) && !x.managed);
    if (role) roles[r.cle] = role;
  }
  const categories = {};
  const salons = {};
  for (const c of PLAN) {
    const categorie = categorieExistante(guild, c);
    if (!categorie) continue;
    categories[c.cle] = categorie;
    for (const s of c.salons) {
      const salon = salonExistant(guild, s, categorie);
      if (salon) salons[s.cle] = salon;
    }
  }
  return { roles, categories, salons };
}

/* ─────────── La sécurité du serveur ───────────
   Ce que Discord sait faire lui-même, réglé d'un coup : le niveau de vérification, le filtre des
   médias, les permissions de @everyone, et quatre règles d'AutoMod. C'est Discord qui lit les
   messages et les bloque : Poulpi, lui, ne lit toujours rien. Le salon piège est posé à part
   (commands/support.js). Rien n'est supprimé, rien n'est gardé. */

const RAISON_SECURITE = 'Sécurité du serveur de support';
const NOM_PIEGE = '⛔・n-écris-pas-ici';

/** Ce que @everyone ne doit jamais pouvoir faire */
const INTERDITES_A_TOUS = [
  'Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageWebhooks', 'ManageMessages', 'ManageThreads',
  'ManageNicknames', 'ManageGuildExpressions', 'ManageEvents', 'KickMembers', 'BanMembers', 'ModerateMembers', 'ViewAuditLog',
  'MoveMembers', 'MuteMembers', 'DeafenMembers', 'PrioritySpeaker', 'MentionEveryone', 'SendTTSMessages', 'UseExternalApps',
];

/** Les arnaques courantes et les invitations : bloquées par l'AutoMod de Discord (« * » : n'importe quoi avant ou après) */
const ARNAQUES = [
  '*discord.gg/*', '*discord.com/invite/*', '*discordapp.com/invite/*',
  'free nitro', 'nitro gratuit', 'steam gift', 'free crypto', 'crypto giveaway', 'crypto casino', 'airdrop',
  '*bit.ly/*', '*cutt.ly/*', '*tinyurl.com/*', '*t.me/*', '*telegra.ph/*',
  '*claim-nitro*', '*discord-nitro*', '*discordgift*', '*steamcommunlty*', '*steamcommunity.ru*',
];

/**
 * Les règles d'AutoMod. Les nombres sont ceux de l'API de Discord : déclencheur 1 = mots-clés,
 * 3 = spam, 4 = listes de Discord (2 : contenu sexuel, 3 : insultes graves), 5 = mentions en masse ;
 * action 1 = bloquer le message, 2 = prévenir dans un salon. `unique` : Discord n'en accepte qu'une
 * de cette sorte, celle qui existe est donc reprise.
 */
function reglesAutoMod({ equipe, logs }) {
  const bloquer = { type: 1, metadata: { customMessage: 'Ce message est bloqué par la protection du serveur.' } };
  const actions = [bloquer, ...(logs ? [{ type: 2, metadata: { channel: logs.id } }] : [])];
  const commun = { eventType: 1, enabled: true, exemptRoles: equipe ? [equipe.id] : [] };
  return [
    { ...commun, unique: true, name: 'Poulpi : mentions en masse', triggerType: 5, triggerMetadata: { mentionTotalLimit: 6, mentionRaidProtectionEnabled: true }, actions },
    { ...commun, unique: true, name: 'Poulpi : spam', triggerType: 3, actions: [{ type: 1 }, ...actions.slice(1)] },
    { ...commun, unique: true, name: 'Poulpi : contenus choquants', triggerType: 4, triggerMetadata: { presets: [2, 3] }, actions },
    { ...commun, name: 'Poulpi : arnaques et invitations', triggerType: 1, triggerMetadata: { keywordFilter: ARNAQUES }, actions },
  ];
}

/**
 * Règle la sécurité du serveur. Chaque geste est tenté seul : ce que Discord refuse est noté, la suite continue.
 * @returns {Promise<{ faits: string[], echecs: string[] }>}
 */
async function securiser(guild, { roles = {}, salons = {} } = {}) {
  const bilan = { faits: [], echecs: [] };
  const tenter = async (quoi, geste) => {
    try {
      const fait = await geste();
      if (fait !== false) bilan.faits.push(typeof fait === 'string' ? fait : quoi);
    } catch (e) {
      bilan.echecs.push(`${quoi} : ${e.message}`);
    }
  };
  // 2 : il faut un compte Discord vérifié depuis plus de cinq minutes pour écrire
  await tenter('le niveau de vérification (moyen)', async () => (guild.verificationLevel >= 2 ? false : guild.setVerificationLevel(2, RAISON_SECURITE)));
  // 2 : les images de tous les membres sont analysées
  await tenter('le filtre des images, pour tous les membres', async () => (guild.explicitContentFilter >= 2 ? false : guild.setExplicitContentFilter(2, RAISON_SECURITE)));
  await tenter('les permissions de @everyone', async () => {
    const tous = guild.roles.everyone;
    const retirees = INTERDITES_A_TOUS.filter((nom) => PermissionFlagsBits[nom] && tous.permissions.has(PermissionFlagsBits[nom]));
    if (!retirees.length) return false;
    const reste = retirees.reduce((bits, nom) => bits & ~PermissionFlagsBits[nom], tous.permissions.bitfield);
    await tous.setPermissions(reste, RAISON_SECURITE);
    return `${retirees.length} permission(s) retirée(s) à @everyone`;
  });
  let existantes = null;
  try {
    existantes = [...(await guild.autoModerationRules.fetch()).values()];
  } catch (e) {
    bilan.echecs.push(`les règles d'AutoMod : ${e.message}`);
  }
  for (const { unique, ...regle } of existantes ? reglesAutoMod({ equipe: roles.equipe, logs: salons.logs }) : []) {
    await tenter(`la règle « ${regle.name} »`, async () => {
      const deja = existantes.find((r) => r.name === regle.name || (unique && r.triggerType === regle.triggerType));
      if (!deja) return guild.autoModerationRules.create({ ...regle, reason: RAISON_SECURITE });
      // Le déclencheur d'une règle ne se change pas : le reste est mis à jour
      const { triggerType, ...modifiable } = regle;
      return deja.edit({ ...modifiable, reason: RAISON_SECURITE });
    });
  }
  // Discord prévient lui-même des raids qu'il détecte : dans le salon des logs
  if (salons.logs && typeof guild.setSafetyAlertsChannel === 'function' && guild.safetyAlertsChannelId !== salons.logs.id) {
    await tenter('les alertes de sécurité de Discord, dans le salon des logs', () => guild.setSafetyAlertsChannel(salons.logs, RAISON_SECURITE));
  }
  return bilan;
}

/* ─────────── Le compteur de serveurs ─────────── */

const ENTRE_DEUX_NOMS = 6 * 60 * 1000; // Discord ne laisse renommer un salon que deux fois par dix minutes
let dernierNom = 0;

/**
 * Met le compteur à jour : le salon vocal « 🐙・N serveurs » du serveur de support.
 * @returns {Promise<boolean>} vrai si le salon a été renommé
 */
async function tenirLeCompteur(client) {
  const guild = client.guilds.cache.get(config.support?.serveur);
  const salon = guild?.channels.cache.find((s) => s.type === ChannelType.GuildVoice && EST_LE_COMPTEUR.test(s.name));
  if (!salon) return false;
  const nom = nomDuCompteur(client.guilds.cache.size);
  if (salon.name === nom || Date.now() - dernierNom < ENTRE_DEUX_NOMS) return false;
  dernierNom = Date.now();
  await salon.setName(nom, 'Nombre de serveurs');
  return true;
}

module.exports = {
  RAISON, ROLES, GARDES, BOTS_A_RETIRER, ACCES, PLAN, NOM_ARCHIVES, EST_LE_COMPTEUR,
  estLeSupport, permissions, nomDuCompteur, memeNom, apercu, construire, salonDuPlan, tenirLeCompteur,
  etatDesRoles, rangerLesRoles, supprimerLesRoles, etatDesArchives, viderLesArchives, botsARetirer, retirerLesBots,
  retrouver, securiser, reglesAutoMod, NOM_PIEGE, INTERDITES_A_TOUS, ARNAQUES,
};
