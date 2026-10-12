// ============================================
//   POULPI — Fichier principal
//
//   Un bot que n'importe quel serveur peut inviter, et que chaque serveur
//   règle à son goût avec /config.
//
//   Ce qu'il garde : les RÉGLAGES de chaque serveur, rangés par identifiant
//   de serveur dans MongoDB (utils/reglages.js). Rien sur les membres : ni
//   niveaux, ni profils, ni historique de tickets ou de signalements.
//
//   Ce que Discord lui donne : la liste des serveurs, l'arrivée d'un membre
//   (pour la bienvenue : c'est l'accès « Server Members Intent », à allumer
//   sur le portail des développeurs), et le fait qu'un message vient d'être
//   posté (pour le salon piège). Le CONTENU des messages ne lui est pas
//   donné : il ne lit pas ce qu'on écrit. Seule exception, quand un serveur
//   demande la transcription de ses tickets : le bot relit le ticket au
//   moment de sa fermeture (utils/transcription.js). Pour cela, il lui faut
//   l'accès « Message Content Intent » sur le portail des développeurs.
//
//   Ajouter une commande ou un système : un fichier dans commands/. Il est
//   chargé tout seul (utils/chargement.js), déclaré à Discord au démarrage,
//   et rangé dans /help.
// ============================================
require('dotenv').config();
const path = require('node:path');
const { Client, GatewayIntentBits, Events, ActivityType, Options } = require('discord.js');
const config = require('./config');
const { charger, cle, pourTous, pourLeSupport } = require('./utils/chargement');
const { refuser, expliquer } = require('./utils/reponses');
const Reglages = require('./utils/reglages');
const Emojis = require('./utils/emojis');
const Application = require('./utils/application');
const Piege = require('./utils/piege');
const Rappels = require('./utils/rappels');
const Bienvenue = require('./utils/bienvenue');
const Support = require('./utils/support');

/** Discord refuse un accès privilégié qui n'est pas allumé sur le portail (code 4014) */
const refusDAcces = (e) => e?.code === 'DisallowedIntents' || e?.code === 4014 || /disallowed intent|privileged intent/i.test(String(e?.message || e?.error?.message || e || ''));

// 🛡️ Filet de sécurité : une erreur non prévue ne fait pas tomber le bot
process.on('unhandledRejection', (erreur) => {
  if (refusDAcces(erreur)) return void repartirSansLesArrivees();
  console.error('⚠️ Promesse rejetée non gérée (le bot continue) :', erreur);
});
process.on('uncaughtException', (erreur) => {
  if (refusDAcces(erreur)) return void repartirSansLesArrivees();
  console.error('⚠️ Erreur non capturée (le bot continue) :', erreur);
});

// Le jeton : DISCORD_TOKEN (ou TOKEN, l'ancien nom, toujours accepté)
const JETON = process.env.DISCORD_TOKEN || process.env.TOKEN;
if (!JETON) {
  console.error('❌ Il manque le jeton du bot. Crée un fichier .env à côté de index.js (le modèle est dans .env.example) avec la ligne : DISCORD_TOKEN=le_jeton_du_bot');
  process.exit(1);
}

// La base de données des réglages. Sans elle le bot démarre quand même, avec ses réglages par défaut.
const baseBranchee = Reglages.connecter(process.env.MONGO_URI || process.env.MONGODB_URI);

// Les commandes : un fichier cassé est ignoré, les autres marchent
const { commandes, composants } = charger(path.join(__dirname, 'commands'));

/** Dans une réserve bornée, le bot lui-même n'est jamais écarté */
const moiSeul = (element) => element.id === element.client.user?.id;

let client = null;
let sansLesArrivees = false;

/** Le statut du bot : comment demander de l'aide, et dans combien de serveurs il est */
function afficherStatut() {
  if (!client?.user) return;
  const n = client.guilds.cache.size;
  client.user.setPresence({
    status: 'online',
    activities: [{ name: 'statut', type: ActivityType.Custom, state: `/help | ${n} serveur${n > 1 ? 's' : ''}` }],
  });
}

/**
 * Les commandes réservées au serveur de support (/installer-support) ne sont déclarées
 * que là-bas : aucun autre serveur ne les voit. Si le bot n'y est pas, rien n'est déclaré.
 */
async function declarerAuSupport(c) {
  const serveur = config.support?.serveur;
  const reservees = pourLeSupport();
  if (!serveur || !reservees.length || !c.guilds.cache.has(serveur)) return;
  try {
    await c.application.commands.set(reservees, serveur);
    console.log(`🛟 ${reservees.length} commande(s) déclarée(s) sur le serveur de support`);
  } catch (e) {
    console.error('⚠️ Les commandes du serveur de support n\'ont pas pu être déclarées :', e.message);
  }
}

/** Une fois connecté : les commandes, le statut, les émojis, la fiche publique, les giveaways en cours */
async function auDemarrage(c) {
  console.log(`✅ ${c.user.tag} en ligne dans ${c.guilds.cache.size} serveur(s)`);
  // Les commandes sont déclarées pour TOUS les serveurs, à chaque démarrage :
  // une commande ajoutée ou retirée du code suit toute seule.
  try {
    const toutes = pourTous();
    await c.application.commands.set(toutes);
    console.log(`📮 ${toutes.length} commandes déclarées à Discord`);
  } catch (e) {
    console.error('❌ Les commandes n\'ont pas pu être déclarées :', e);
  }
  await declarerAuSupport(c);
  afficherStatut();
  setInterval(() => {
    afficherStatut();
    Support.tenirLeCompteur(c).catch((e) => console.error('[compteur]', e.message));
  }, 30 * 60 * 1000);
  Support.tenirLeCompteur(c).catch((e) => console.error('[compteur]', e.message));

  // Les émojis du bot : dessinés ici, mis en ligne comme émojis de l'application.
  // Le bot répond déjà pendant ce temps, avec les émojis standards.
  Emojis.mettreEnLigne(c)
    .then(({ total, prevus, crees }) => console.log(`🎨 Émojis : ${total}/${prevus} en ligne${crees ? ` (${crees} nouveau(x))` : ''}`))
    .catch((e) => console.error('⚠️ Émojis non mis en ligne (le bot garde les émojis standards) :', e.message));

  // La fiche publique du bot : description, mots-clés, bouton d'ajout
  Application.preparer(c)
    .then(({ modifie, refus, public: estPublic }) => {
      if (modifie.length) console.log(`🪪 Fiche du bot complétée : ${modifie.join(', ')}`);
      if (refus.length) console.error(`⚠️ Fiche du bot : Discord a refusé ${refus.join(' ; ')}. Règle-le à la main sur le portail des développeurs.`);
      if (!estPublic) console.error('⚠️ Le bot n\'est pas public : portail des développeurs > Bot > allume « Public Bot ».');
    })
    .catch((e) => console.error('⚠️ Fiche du bot non vérifiée :', e.message));

  // Les giveaways lancés avant un redémarrage reprennent leur minuterie
  baseBranchee
    .then((branchee) => (branchee ? require('./commands/giveaway').reprendre(c) : 0))
    .then((repris) => { if (repris) console.log(`🎁 ${repris} giveaway(s) en cours repris`); })
    .catch((e) => console.error('⚠️ Giveaways en cours non repris :', e.message));

  // Les rappels (/rappel) reprennent leur minuterie, eux aussi
  baseBranchee
    .then((branchee) => (branchee ? Rappels.demarrer(c) : 0))
    .then((repris) => { if (repris) console.log(`🔔 ${repris} rappel(s) repris`); })
    .catch((e) => console.error('⚠️ Rappels non repris :', e.message));
}

/** Une commande, un bouton, un menu ou un formulaire : chacun va à son fichier */
async function surInteraction(interaction) {
  const saisie = interaction.isAutocomplete?.();
  try {
    // Les réglages du serveur accompagnent l'interaction : chaque commande les lit dans interaction.reglages
    interaction.reglages = await Reglages.lire(interaction.guildId);

    // La liste proposée pendant qu'on remplit un paramètre
    if (saisie) {
      await commandes.get(cle(1, interaction.commandName))?.autocomplete?.(interaction);
      return;
    }
    if (interaction.isChatInputCommand() || interaction.isContextMenuCommand()) {
      const commande = commandes.get(cle(interaction.commandType, interaction.commandName));
      if (!commande) {
        await refuser(interaction, "Cette commande n'existe plus. Réessaie dans une minute.");
        return;
      }
      // Une commande réservée au serveur de support ne tourne nulle part ailleurs
      if (commande.reservee && !Support.estLeSupport(interaction.guildId)) {
        await refuser(interaction, 'Cette commande ne sert que sur le serveur de support de Poulpi.');
        return;
      }
      // /config (« Commandes ») : un serveur peut désactiver une commande chez lui
      if (interaction.isChatInputCommand() && interaction.commandName !== 'config' && interaction.reglages.commandesCoupees.includes(interaction.commandName)) {
        await refuser(interaction, 'Cette commande est désactivée sur ce serveur par ses admins.');
        return;
      }
      await commande.execute(interaction);
      return;
    }
    if (interaction.isMessageComponent() || interaction.isModalSubmit()) {
      // L'identifiant d'un bouton : « prefixe:valeur:valeur… »
      const [prefixe, ...valeurs] = interaction.customId.split(':');
      const traiter = composants.get(prefixe);
      if (!traiter) {
        await refuser(interaction, "Ce bouton n'est plus pris en charge.");
        return;
      }
      await traiter(interaction, valeurs);
    }
  } catch (e) {
    console.error(`[${interaction.commandName || interaction.customId || 'interaction'}]`, e);
    if (saisie) await interaction.respond?.([]).catch(() => {});
    else await refuser(interaction, expliquer(e));
  }
}

/**
 * Fabrique le client et branche ses écouteurs.
 * @param {boolean} avecLesArrivees - demander à Discord l'arrivée des membres (accès privilégié)
 */
function creerClient(avecLesArrivees) {
  const c = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages, // qu'un message vient d'être posté (salon piège), sans son contenu
      ...(avecLesArrivees ? [GatewayIntentBits.GuildMembers] : []), // l'arrivée d'un membre (bienvenue)
    ],
    // Par défaut, rien de ce que le bot écrit ne notifie qui que ce soit :
    // chaque commande qui doit prévenir quelqu'un le dit elle-même.
    allowedMentions: { parse: [], repliedUser: false },
    // Un bot public voit passer les messages de tous ses serveurs : il n'en garde
    // AUCUN en mémoire, et très peu de membres. Sans ces limites, la mémoire de
    // l'hébergeur se remplirait avec le nombre de serveurs.
    makeCache: Options.cacheWithLimits({
      ...Options.DefaultMakeCacheSettings,
      MessageManager: 0,
      GuildMemberManager: { maxSize: 100, keepOverLimit: moiSeul },
      UserManager: { maxSize: 200, keepOverLimit: moiSeul },
    }),
  });

  c.once(Events.ClientReady, auDemarrage);

  // Le nom du serveur n'est pas écrit dans la console : les journaux du bot ne gardent rien non plus
  c.on(Events.GuildCreate, (guild) => {
    console.log(`➕ Nouveau serveur (${c.guilds.cache.size} au total)`);
    afficherStatut();
    // Le bot arrive sur son serveur de support : ses commandes réservées y sont déclarées
    if (guild?.id && Support.estLeSupport(guild.id)) declarerAuSupport(c);
    Support.tenirLeCompteur(c).catch(() => {});
  });
  // Le bot quitte un serveur : ses réglages sont effacés, il n'en reste rien
  c.on(Events.GuildDelete, (guild) => {
    console.log(`➖ Un serveur en moins (${c.guilds.cache.size} au total)`);
    afficherStatut();
    Support.tenirLeCompteur(c).catch(() => {});
    if (guild?.id && guild.available !== false) Reglages.oublier(guild.id).catch(() => {});
  });

  // Un membre arrive : le message de bienvenue, si le serveur l'a réglé
  c.on(Events.GuildMemberAdd, async (membre) => {
    try {
      await Bienvenue.accueillir(membre, await Reglages.lire(membre.guild.id));
    } catch (e) {
      console.error('[bienvenue]', e.message);
    }
  });

  // Le salon piège : un message posté dans un salon marqué vaut un bannissement
  // (utils/piege.js). Partout ailleurs, le message n'est même pas regardé.
  c.on(Events.MessageCreate, (message) => {
    Piege.surMessage(message).catch((e) => console.error('[piège]', e.message));
    // Le /bump de Disboard relance le rappel du salon (utils/rappels.js) : seuls l'auteur du
    // message et le nom de la commande à laquelle il répond sont regardés
    Rappels.surMessage(message).catch((e) => console.error('[rappel]', e.message));
  });
  // Un message supprimé dans un salon : ce qu'on sait de son piège est à revérifier.
  // Retirer le panneau d'avertissement désarme ainsi le piège tout de suite. Le bot ne
  // gardant aucun message en mémoire, il écoute ce que Discord annonce, sans rien lire d'autre.
  c.on(Events.Raw ?? 'raw', (paquet) => {
    if (paquet?.t === 'MESSAGE_DELETE' || paquet?.t === 'MESSAGE_DELETE_BULK') Piege.oublier(paquet.d?.channel_id);
  });

  c.on(Events.InteractionCreate, surInteraction);

  // Une erreur de connexion ne fait pas tomber le bot ; un accès refusé le fait repartir sans cet accès
  const surErreur = (e) => {
    if (avecLesArrivees && refusDAcces(e)) repartirSansLesArrivees();
    else console.error('⚠️ Erreur de connexion à Discord (le bot continue) :', e?.message || e);
  };
  c.on(Events.Error ?? 'error', surErreur);
  c.on(Events.ShardError ?? 'shardError', surErreur);
  return c;
}

/** Connecte le bot. Si Discord refuse l'accès aux arrivées, il repart sans : tout marche, sauf la bienvenue. */
async function demarrer(avecLesArrivees) {
  client = creerClient(avecLesArrivees);
  try {
    await client.login(JETON);
  } catch (e) {
    if (avecLesArrivees && refusDAcces(e)) {
      await repartirSansLesArrivees();
      return;
    }
    // Un second client a déjà pris le relais : ce refus-là est celui du premier
    if (avecLesArrivees && sansLesArrivees) return;
    console.error('❌ Connexion refusée. Le jeton du fichier .env est-il le bon ?', e.message);
    process.exit(1);
  }
}

async function repartirSansLesArrivees() {
  if (sansLesArrivees) return;
  sansLesArrivees = true;
  console.error(
    '⚠️ Discord refuse l\'accès « Server Members Intent » : il n\'est pas allumé pour ce bot.\n' +
      '   Poulpi démarre quand même, SANS le message de bienvenue.\n' +
      '   Pour l\'activer : https://discord.com/developers/applications > ton application > Bot >\n' +
      '   Privileged Gateway Intents > allume « Server Members Intent », enregistre, puis redémarre le bot.',
  );
  try {
    await client?.destroy();
  } catch {
    // L'ancien client n'était pas connecté : rien à fermer
  }
  await demarrer(false);
}

// Un petit serveur web : Render (et d'autres hébergeurs) attendent qu'un port réponde, et un
// service de surveillance peut l'appeler toutes les cinq minutes pour garder le bot éveillé.
if (process.env.PORT) {
  const web = require('node:http').createServer((requete, reponse) => {
    reponse.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    reponse.end(`${config.nom} en ligne`);
  });
  web.on('error', (e) => console.error('⚠️ Port non ouvert (le bot marche quand même) :', e.message));
  web.listen(process.env.PORT, () => console.log(`🌐 Port ${process.env.PORT} ouvert`));
}

// L'hébergeur arrête le bot (mise à jour, redémarrage) : il se déconnecte proprement
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, async () => {
    console.log(`👋 ${signal} reçu : ${config.nom} se déconnecte`);
    try {
      await client?.destroy();
      await Reglages.fermer();
    } finally {
      process.exit(0);
    }
  });
}

demarrer(true);
