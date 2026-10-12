// ─────────────────────────────────────────────────────────────
//  moderation.js — tenir un serveur, sans rien garder
//
//  /clear      supprime les derniers messages d'un salon
//  /timeout    exclut temporairement un membre (ou lève son exclusion)
//  /kick       expulse un membre
//  /ban        bannit un membre
//
//  Chaque commande suit les permissions de Discord, vérifie la hiérarchie
//  des rôles (on n'agit pas sur quelqu'un placé au-dessus de soi, ni
//  au-dessus du bot), répond en privé, et laisse une ligne dans le salon
//  des logs du serveur (/config (« Logs de modération »)). Le bot ne tient aucun registre :
//  pas d'avertissements comptés, pas d'historique de sanctions.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const { E } = require('../utils/emojis');
const { brut } = require('../utils/texte');
const Journal = require('../utils/journal');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

const ORANGE = 0xf0b232;
const GRIS = 0x5c6b62;

/** La raison inscrite dans le journal d'audit de Discord : qui a demandé, et pourquoi */
const raisonAudit = (interaction, motif) => `${interaction.user.username} : ${motif || 'aucune raison donnée'}`.slice(0, 500);

/** « pseudo » d'un membre, tel qu'on l'écrit dans une phrase */
const nomDe = (utilisateur, membre) => brut(membre?.displayName || utilisateur.globalName || utilisateur.username);

/** Les lignes communes d'un log : qui est visé, par qui, pourquoi */
function lignesDuLog(interaction, utilisateur, motif, plus = []) {
  return [
    `**Membre** ➜ <@${utilisateur.id}> · \`${utilisateur.username}\``,
    `**Par** ➜ <@${interaction.user.id}>`,
    ...plus,
    `**Raison** ➜ ${motif ? brut(motif) : 'aucune raison donnée'}`,
  ];
}

/**
 * Ce qui empêche d'agir sur cette personne ('' si tout va bien).
 * @param {import('discord.js').User} utilisateur
 * @param {import('discord.js').GuildMember|null} membre - null si la personne n'est pas sur le serveur
 * @param {object} action - une entrée de ACTIONS
 */
function empechement(interaction, utilisateur, membre, action) {
  const { guild, member: auteur } = interaction;
  if (utilisateur.id === interaction.user.id) return action.soi;
  if (utilisateur.id === interaction.client.user.id) return action.bot;
  if (utilisateur.id === guild.ownerId) return `Le propriétaire du serveur ne peut pas être ${action.participe}.`;
  if (!membre) return '';
  const nom = nomDe(utilisateur, membre);
  if (auteur.id !== guild.ownerId && auteur.roles.highest.comparePositionTo(membre.roles.highest) <= 0) {
    return `**${nom}** a un rôle au niveau du tien, ou au-dessus : tu ne peux pas ${action.le}${action.infinitif}.`;
  }
  if (action.pouvoir === 'moderatable' && membre.permissions.has(PermissionFlagsBits.Administrator)) {
    return `**${nom}** est administrateur : Discord ne laisse pas exclure temporairement un administrateur.`;
  }
  if (!membre[action.pouvoir]) {
    return `Je ne peux pas ${action.infinitif} **${nom}** : son rôle est au niveau du mien, ou au-dessus. Monte mon rôle dans Paramètres du serveur > Rôles.`;
  }
  return '';
}

const ACTIONS = {
  timeout: {
    infinitif: 'exclure', le: "l'", participe: 'exclu', pouvoir: 'moderatable',
    soi: "Tu ne peux pas t'exclure toi-même.", bot: "Je ne vais pas m'exclure moi-même.",
    permission: PermissionFlagsBits.ModerateMembers, nomPermission: 'Exclure temporairement des membres',
  },
  kick: {
    infinitif: 'expulser', le: "l'", participe: 'expulsé', pouvoir: 'kickable',
    soi: "Tu ne peux pas t'expulser toi-même.", bot: "Je ne vais pas m'expulser moi-même.",
    permission: PermissionFlagsBits.KickMembers, nomPermission: 'Expulser des membres',
  },
  ban: {
    infinitif: 'bannir', le: 'le ', participe: 'banni', pouvoir: 'bannable',
    soi: 'Tu ne peux pas te bannir toi-même.', bot: 'Je ne vais pas me bannir moi-même.',
    permission: PermissionFlagsBits.BanMembers, nomPermission: 'Bannir des membres',
  },
};

/** Les contrôles communs : la permission du membre, celle du bot, puis la hiérarchie. Rend '' si tout va bien. */
function controle(interaction, utilisateur, membre, action) {
  if (!interaction.memberPermissions.has(action.permission)) return `Il te faut la permission « ${action.nomPermission} ».`;
  if (!interaction.guild.members.me?.permissions.has(action.permission)) return `Il me manque la permission « ${action.nomPermission} ». Ajoute-la à mon rôle, puis recommence.`;
  return empechement(interaction, utilisateur, membre, action);
}

/* ═══════════ /clear ═══════════ */
const clear = {
  categorie: 'Modération',
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('🧹・Supprime les derniers messages de ce salon')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) => o.setName('nombre').setDescription('Combien de messages (1 à 100)').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption((o) => o.setName('membre').setDescription('Seulement les messages de ce membre (facultatif)')),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const salon = interaction.channel;
    if (!salon || typeof salon.bulkDelete !== 'function') {
      await refuser(interaction, 'Cette commande marche dans un salon de texte.');
      return;
    }
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
      await refuser(interaction, 'Il te faut « Gérer les messages » dans ce salon.');
      return;
    }
    const besoin = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ReadMessageHistory];
    if (!interaction.appPermissions?.has(besoin)) {
      await refuser(interaction, 'Il me faut ici « Voir le salon », « Gérer les messages » et « Voir les anciens messages ».');
      return;
    }
    const nombre = interaction.options.getInteger('nombre');
    const cible = interaction.options.getUser('membre');
    await patienterEnPrive(interaction);
    try {
      let supprimes;
      if (cible) {
        // Les messages de ce membre parmi les cent derniers du salon
        const recents = await salon.messages.fetch({ limit: 100 });
        const siens = [...recents.values()].filter((m) => m.author?.id === cible.id).slice(0, nombre);
        supprimes = siens.length ? await salon.bulkDelete(siens, true) : new Map();
      } else {
        supprimes = await salon.bulkDelete(nombre, true);
      }
      const n = supprimes.size;
      const de = cible ? ` de <@${cible.id}>` : '';
      const note = n < nombre ? '\nDiscord ne laisse pas supprimer en bloc les messages de plus de 14 jours.' : '';
      await direEnPrive(interaction, n
        ? `${E('ok')} ${n} message${n > 1 ? 's' : ''}${de} supprimé${n > 1 ? 's' : ''}.${note}`
        : `Aucun message${de} à supprimer ici.${note}`);
      if (n) {
        await Journal.noter(interaction.guild, interaction.reglages, {
          titre: '🧹 Messages supprimés',
          couleur: GRIS,
          lignes: [
            `**Salon** ➜ <#${salon.id}>`,
            `**Nombre** ➜ ${n}${cible ? ` (ceux de <@${cible.id}>)` : ''}`,
            `**Par** ➜ <@${interaction.user.id}>`,
          ],
        });
      }
    } catch (e) {
      await refuser(interaction, expliquer(e, "Les messages n'ont pas pu être supprimés."));
    }
  },
};

/* ═══════════ /timeout ═══════════ */
const DUREES = [
  ['60 secondes', 60], ['5 minutes', 300], ['10 minutes', 600], ['1 heure', 3600],
  ['1 jour', 86400], ['1 semaine', 604800], ["Lever l'exclusion", 0],
];

const timeout = {
  categorie: 'Modération',
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('🔇・Exclut temporairement un membre : il ne peut plus écrire ni parler')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('membre').setDescription('Le membre à exclure').setRequired(true))
    .addIntegerOption((o) => o.setName('duree').setDescription("Pendant combien de temps (ou lever l'exclusion)").setRequired(true).addChoices(...DUREES.map(([name, value]) => ({ name, value }))))
    .addStringOption((o) => o.setName('raison').setDescription('Pourquoi (noté dans les logs)').setMaxLength(300)),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const utilisateur = interaction.options.getUser('membre');
    const membre = interaction.options.getMember('membre');
    const probleme = controle(interaction, utilisateur, membre, ACTIONS.timeout);
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    if (!membre) {
      await refuser(interaction, "Cette personne n'est pas sur ce serveur.");
      return;
    }
    const secondes = interaction.options.getInteger('duree');
    const choisie = DUREES.find(([, valeur]) => valeur === secondes);
    if (!choisie) {
      await refuser(interaction, 'Choisis une durée dans la liste.');
      return;
    }
    const motif = (interaction.options.getString('raison') || '').trim();
    await patienterEnPrive(interaction);
    try {
      // « null » lève l'exclusion
      await membre.timeout(secondes ? secondes * 1000 : null, raisonAudit(interaction, motif));
    } catch (e) {
      await refuser(interaction, expliquer(e, "L'exclusion n'a pas pu être posée."));
      return;
    }
    const nom = nomDe(utilisateur, membre);
    if (!secondes) {
      await direEnPrive(interaction, `${E('ok')} L'exclusion de **${nom}** est levée.`);
      await Journal.noter(interaction.guild, interaction.reglages, { titre: '🔊 Exclusion levée', couleur: config.couleurOk, lignes: lignesDuLog(interaction, utilisateur, motif) });
      return;
    }
    const fin = Math.floor((Date.now() + secondes * 1000) / 1000);
    await direEnPrive(interaction, `${E('ok')} **${nom}** est exclu pendant ${choisie[0]} (jusqu'à <t:${fin}:t>).`);
    await Journal.noter(interaction.guild, interaction.reglages, {
      titre: '🔇 Exclusion temporaire',
      couleur: ORANGE,
      lignes: lignesDuLog(interaction, utilisateur, motif, [`**Durée** ➜ ${choisie[0]} (fin <t:${fin}:R>)`]),
    });
  },
};

/* ═══════════ /kick ═══════════ */
const kick = {
  categorie: 'Modération',
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('👢・Expulse un membre du serveur (il peut revenir avec une invitation)')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((o) => o.setName('membre').setDescription('Le membre à expulser').setRequired(true))
    .addStringOption((o) => o.setName('raison').setDescription('Pourquoi (noté dans les logs)').setMaxLength(300)),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const utilisateur = interaction.options.getUser('membre');
    const membre = interaction.options.getMember('membre');
    const probleme = controle(interaction, utilisateur, membre, ACTIONS.kick);
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    if (!membre) {
      await refuser(interaction, "Cette personne n'est pas sur ce serveur.");
      return;
    }
    const motif = (interaction.options.getString('raison') || '').trim();
    await patienterEnPrive(interaction);
    try {
      await membre.kick(raisonAudit(interaction, motif));
    } catch (e) {
      await refuser(interaction, expliquer(e, "L'expulsion n'a pas pu être faite."));
      return;
    }
    await direEnPrive(interaction, `${E('ok')} **${nomDe(utilisateur, membre)}** est expulsé du serveur.`);
    await Journal.noter(interaction.guild, interaction.reglages, { titre: '👢 Expulsion', couleur: ORANGE, lignes: lignesDuLog(interaction, utilisateur, motif) });
  },
};

/* ═══════════ /ban ═══════════ */
const MENAGES = [['Ne rien supprimer', 0], ['Ses messages de la dernière heure', 3600], ['Ses messages des dernières 24 heures', 86400], ['Ses messages des 7 derniers jours', 604800]];

const ban = {
  categorie: 'Modération',
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('🔨・Bannit un membre : il ne peut plus revenir sur le serveur')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName('membre').setDescription('Le membre à bannir').setRequired(true))
    .addStringOption((o) => o.setName('raison').setDescription('Pourquoi (noté dans les logs)').setMaxLength(300))
    .addIntegerOption((o) => o.setName('menage').setDescription('Supprimer aussi ses messages récents (par défaut : rien)').addChoices(...MENAGES.map(([name, value]) => ({ name, value })))),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const utilisateur = interaction.options.getUser('membre');
    const membre = interaction.options.getMember('membre');
    const probleme = controle(interaction, utilisateur, membre, ACTIONS.ban);
    if (probleme) {
      await refuser(interaction, probleme);
      return;
    }
    const motif = (interaction.options.getString('raison') || '').trim();
    const menage = MENAGES.find(([, valeur]) => valeur === interaction.options.getInteger('menage')) || MENAGES[0];
    await patienterEnPrive(interaction);
    try {
      // Une personne qui n'est pas (ou plus) sur le serveur se bannit aussi : par son identifiant
      await interaction.guild.members.ban(utilisateur.id, { reason: raisonAudit(interaction, motif), deleteMessageSeconds: menage[1] });
    } catch (e) {
      await refuser(interaction, expliquer(e, "Le bannissement n'a pas pu être fait."));
      return;
    }
    await direEnPrive(interaction, `${E('ok')} **${nomDe(utilisateur, membre)}** est banni du serveur.${menage[1] ? ` ${menage[0]} sont supprimés.` : ''}`);
    await Journal.noter(interaction.guild, interaction.reglages, {
      titre: '🔨 Bannissement',
      couleur: config.couleurErreur,
      lignes: lignesDuLog(interaction, utilisateur, motif, menage[1] ? [`**Ménage** ➜ ${menage[0].toLowerCase()}`] : []),
    });
  },
};

module.exports = { commandes: [clear, timeout, kick, ban], ACTIONS, DUREES, empechement };
