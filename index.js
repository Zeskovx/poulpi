// ============================================
//   BOT PUBLIC — Fichier principal
//
//   Un bot que n'importe quel serveur peut inviter. Il ne garde AUCUNE
//   donnée : pas de base de données, rien d'écrit sur le disque. Tout ce
//   qu'il sait tient dans la commande qu'on lui envoie, ou dans le message
//   sur lequel on clique.
//
//   Il ne demande aucun accès « privilégié » à Discord : la liste des
//   serveurs, qui est dans quel salon vocal (pour le tirage en vocal), et
//   le fait qu'un message vient d'être posté (pour le salon piège). Le
//   CONTENU des messages ne lui est pas donné : il ne lit pas ce qu'on écrit.
// ============================================
require('dotenv').config();
const path = require('node:path');
const { Client, GatewayIntentBits, Events, ActivityType, Options } = require('discord.js');
const config = require('./config');
const { charger, cle } = require('./utils/chargement');
const { refuser, expliquer } = require('./utils/reponses');
const Emojis = require('./utils/emojis');
const Application = require('./utils/application');
const Piege = require('./utils/piege');

// 🛡️ Filet de sécurité : une erreur non prévue ne fait pas tomber le bot
process.on('unhandledRejection', (erreur) => {
  console.error('⚠️ Promesse rejetée non gérée (le bot continue) :', erreur);
});
process.on('uncaughtException', (erreur) => {
  console.error('⚠️ Erreur non capturée (le bot continue) :', erreur);
});

if (!process.env.TOKEN) {
  console.error('❌ Il manque le jeton du bot. Crée un fichier .env à côté de index.js avec la ligne : TOKEN=le_jeton_du_bot');
  process.exit(1);
}

/** Dans une réserve bornée, le bot lui-même n'est jamais écarté */
const moiSeul = (element) => element.id === element.client.user?.id;

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMessages],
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

const { commandes, composants } = charger(path.join(__dirname, 'commands'));

/** Le statut du bot : comment demander de l'aide, et dans combien de serveurs il est */
function afficherStatut() {
  if (!client.user) return;
  const n = client.guilds.cache.size;
  client.user.setPresence({
    status: 'online',
    activities: [{ name: 'statut', type: ActivityType.Custom, state: `/help | ${n} serveur${n > 1 ? 's' : ''}` }],
  });
}

client.once(Events.ClientReady, async (c) => {
  console.log(`✅ ${c.user.tag} en ligne dans ${c.guilds.cache.size} serveur(s)`);
  // Les commandes sont déclarées pour TOUS les serveurs, à chaque démarrage :
  // une commande ajoutée ou retirée du code suit toute seule.
  try {
    await c.application.commands.set([...commandes.values()].map((commande) => commande.data.toJSON()));
    console.log(`📮 ${commandes.size} commandes déclarées à Discord`);
  } catch (e) {
    console.error('❌ Les commandes n\'ont pas pu être déclarées :', e);
  }
  afficherStatut();
  setInterval(afficherStatut, 30 * 60 * 1000);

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
});

// Le nom du serveur n'est pas écrit dans la console : le bot ne garde rien, ses journaux non plus
client.on(Events.GuildCreate, () => {
  console.log(`➕ Nouveau serveur (${client.guilds.cache.size} au total)`);
  afficherStatut();
});
client.on(Events.GuildDelete, () => {
  console.log(`➖ Un serveur en moins (${client.guilds.cache.size} au total)`);
  afficherStatut();
});

// Le salon piège : un message posté dans un salon marqué vaut un bannissement
// (utils/piege.js). Partout ailleurs, le message n'est même pas regardé.
client.on(Events.MessageCreate, (message) => {
  Piege.surMessage(message).catch((e) => console.error('[piège]', e.message));
});
// Un message supprimé dans un salon : ce qu'on sait de son piège est à revérifier.
// Retirer le panneau d'avertissement désarme ainsi le piège tout de suite. Le bot ne
// gardant aucun message en mémoire, il écoute ce que Discord annonce, sans rien lire d'autre.
client.on(Events.Raw ?? 'raw', (paquet) => {
  if (paquet?.t === 'MESSAGE_DELETE' || paquet?.t === 'MESSAGE_DELETE_BULK') Piege.oublier(paquet.d?.channel_id);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand() || interaction.isContextMenuCommand()) {
      const commande = commandes.get(cle(interaction.commandType, interaction.commandName));
      if (!commande) {
        await refuser(interaction, "Cette commande n'existe plus. Réessaie dans une minute.");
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
    await refuser(interaction, expliquer(e));
  }
});

// Certains hébergeurs attendent qu'un port réponde : il n'est ouvert que si on le demande
if (process.env.PORT) {
  require('node:http')
    .createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`${config.nom} en ligne`);
    })
    .listen(process.env.PORT, () => console.log(`🌐 Port ${process.env.PORT} ouvert`));
}

client.login(process.env.TOKEN).catch((e) => {
  console.error('❌ Connexion refusée. Le jeton du fichier .env est-il le bon ?', e.message);
  process.exit(1);
});
