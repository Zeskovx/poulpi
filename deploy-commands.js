// ============================================
//   Déclaration des commandes, sans démarrer le bot
//
//   Au démarrage, index.js déclare déjà les commandes à Discord, pour tous
//   les serveurs : ce script n'est donc pas obligatoire. Il sert à :
//     · déclarer les commandes sans lancer le bot ;
//     · les essayer sur UN serveur de test, où elles apparaissent tout de
//       suite : mets l'identifiant de ce serveur dans GUILD_ID (.env).
//
//     npm run deploy            GUILD_ID rempli : ce serveur seulement
//                               GUILD_ID vide   : tous les serveurs (global)
//     npm run deploy -- --vider retire les commandes du serveur de test
//                               (sinon il les verrait en double : les
//                               siennes, et celles de tous les serveurs)
//
//   Il lui faut, dans .env : DISCORD_TOKEN, et CLIENT_ID (l'identifiant de
//   l'application ; sans lui, il est retrouvé dans le jeton).
// ============================================
require('dotenv').config();
const path = require('node:path');
const { REST, Routes } = require('discord.js');
const { charger, pourTous } = require('./utils/chargement');

const JETON = process.env.DISCORD_TOKEN || process.env.TOKEN;
if (!JETON) {
  console.error('❌ Il manque le jeton du bot. Crée un fichier .env (le modèle est dans .env.example) avec la ligne : DISCORD_TOKEN=le_jeton_du_bot');
  process.exit(1);
}

/** L'identifiant de l'application : CLIENT_ID, sinon le début du jeton (qui le contient) */
function identifiant() {
  const donne = String(process.env.CLIENT_ID || '').trim();
  if (/^\d{17,20}$/.test(donne)) return donne;
  try {
    const lu = Buffer.from(JETON.split('.')[0], 'base64').toString('utf8');
    return /^\d{17,20}$/.test(lu) ? lu : '';
  } catch {
    return '';
  }
}

const application = identifiant();
const serveur = String(process.env.GUILD_ID || '').trim();
const vider = process.argv.includes('--vider');

if (!application) {
  console.error('❌ Il manque CLIENT_ID dans .env : l\'identifiant de l\'application (portail des développeurs > General Information > Application ID).');
  process.exit(1);
}
if (vider && !serveur) {
  console.error('❌ « --vider » retire les commandes du serveur de test : remplis GUILD_ID dans .env. (Sans lui, ce seraient les commandes de TOUS les serveurs qui partiraient.)');
  process.exit(1);
}

// Les mêmes commandes que le bot : un fichier cassé est signalé et ignoré. Les commandes
// réservées au serveur de support n'en font pas partie : le bot les y déclare lui-même.
charger(path.join(__dirname, 'commands'));
const corps = vider ? [] : pourTous();

(async () => {
  const rest = new REST().setToken(JETON);
  const route = serveur ? Routes.applicationGuildCommands(application, serveur) : Routes.applicationCommands(application);
  let code = 0;
  try {
    console.log(vider
      ? `⏳ Retrait des commandes du serveur de test ${serveur}…`
      : `⏳ Déclaration de ${corps.length} commande(s) ${serveur ? `sur le serveur de test ${serveur}` : 'pour tous les serveurs'}…`);
    const resultat = await rest.put(route, { body: corps });
    console.log(vider ? '✅ Commandes du serveur de test retirées.' : `✅ ${resultat.length} commande(s) déclarée(s).`);
  } catch (e) {
    console.error('❌ Discord a refusé :', e.message);
    code = 1;
  }
  // Rien d'autre à faire : le script s'arrête, même si une bibliothèque garde une connexion ouverte
  process.exit(code);
})();
