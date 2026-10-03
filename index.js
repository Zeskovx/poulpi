// ============================================
//   BOT PUBLIC — Fichier principal
//
//   Un bot que n'importe quel serveur peut inviter. Il ne garde AUCUNE
//   donnée : pas de base de données, rien d'écrit sur le disque. Tout ce
//   qu'il sait tient dans la commande qu'on lui envoie, ou dans le message
//   sur lequel on clique.
//
//   Il ne lit pas les messages des salons et ne demande aucun accès
//   « privilégié » à Discord : seulement la liste des serveurs, et qui est
//   dans quel salon vocal (pour le tirage au sort en vocal).
// ============================================
require('dotenv').config();
const path = require('node:path');
const { Client, GatewayIntentBits, Events, ActivityType } = require('discord.js');
const config = require('./config');
const { charger, cle } = require('./utils/chargement');
const { refuser, expliquer } = require('./utils/reponses');
const Emojis = require('./utils/emojis');
const Application = require('./utils/application');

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

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
  // Par défaut, rien de ce que le bot écrit ne notifie qui que ce soit :
  // chaque commande qui doit prévenir quelqu'un le dit elle-même.
  allowedMentions: { parse: [], repliedUser: false },
});

const { commandes, composants } = charger(path.join(__dirname, 'commands'));

/** Le statut du bot : comment demander de l'aide, et dans combien de serveurs il est */
function afficherStatut() {
  if (!client.user) return;
  const n = client.guilds.cache.size;
  client.user.setPresence({
    status: 'online',
    activities: [{ name: 'statut', type: ActivityType.Custom, state: `/aide · ${n} serveur${n > 1 ? 's' : ''}` }],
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
    .then(({ modifie, public: estPublic }) => {
      if (modifie.length) console.log(`🪪 Fiche du bot complétée : ${modifie.join(', ')}`);
      if (!estPublic) console.error('⚠️ Le bot n\'est pas public : portail des développeurs > Bot > allume « Public Bot ».');
    })
    .catch((e) => console.error('⚠️ Fiche du bot non vérifiée :', e.message));
});

client.on(Events.GuildCreate, (guild) => {
  console.log(`➕ Nouveau serveur (${client.guilds.cache.size} au total) : ${guild.name}`);
  afficherStatut();
});
client.on(Events.GuildDelete, () => {
  console.log(`➖ Un serveur en moins (${client.guilds.cache.size} au total)`);
  afficherStatut();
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
