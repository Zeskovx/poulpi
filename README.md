# Poulpi

Un bot Discord public qui **pose les panneaux d'un serveur** : tickets, règlement, boîte à idées, rôles à boutons, signalement, partenariats, présentations, annonces, sondages, giveaways, rappels, salon piège. Chacun sous sa bannière, dessinée au trait à la couleur du serveur.

**Une seule commande : `/poulpi`.** Elle ouvre, pour qui la lance et lui seul, le tableau de bord du serveur : « Poser ici… » pour poser un panneau dans le salon où l'on est, « Régler… » pour les réglages.

**Aucune donnée de membre n'est gardée** : ni niveaux, ni profils, ni historique de tickets ou de signalements. La seule chose que Poulpi garde, ce sont les **réglages de chaque serveur**, rangés par identifiant de serveur dans MongoDB (un document par serveur). Il ne lit pas ce que les membres écrivent : Discord ne lui donne pas le contenu des messages.

## `/poulpi` : le tableau de bord

Il faut « Gérer le serveur » pour l'ouvrir ; les réglages sont réservés aux administrateurs.

| « Poser ici… » | Ce qui est posé |
|---|---|
| Panneau d'aide | un seul panneau pour tout : l'admin coche ce qu'il propose (ticket, signalement, partenariat, idée) |
| Tickets | un bouton par motif (les motifs se cochent dans un menu), un salon privé et numéroté par demande, supprimé à la fermeture |
| Boîte à idées | un bouton « Une idée » : l'idée est publiée avec 👍 👎, l'équipe lui donne un statut |
| Règlement | les règles, et un bouton « J'accepte » qui donne un rôle |
| Rôles à choisir | jusqu'à cinq rôles en boutons |
| Signalement | un formulaire, et l'équipe est prévenue |
| Partenariats | le règlement à accepter, puis un ticket privé |
| Présentations | chacun publie sa fiche, avec son passeport |
| Annonce, Encart libre | écrits dans un formulaire, sous leur bannière, avec un rôle prévenu si on veut |
| Sondage, Giveaway | écrits dans un formulaire |
| Rappel, Voir les rappels | un message qui revient tout seul (le `/bump` de Disboard…), et la liste pour les enlever |
| Salon piège, Retirer le salon piège | anti-raid : qui écrit dans ce salon est banni |
| Aperçu de la bienvenue | le message qu'un nouveau membre recevra |

Plus deux menus au clic droit sur un message : **Modifier l'embed** et **Terminer le giveaway**.

| « Régler… » | Ce que ça règle |
|---|---|
| Couleur des encarts | la couleur des encarts et des bannières (par défaut : le bordeaux du logo) |
| Pied des encarts | le texte en bas des encarts |
| Images des encarts | bannières et trait, le trait seulement, ou aucune |
| Bienvenue | le salon, le message (variables `{user}` `{server}` `{count}`), l'image, la couleur |
| Suggestions | le salon des idées |
| Tickets | le rôle de l'équipe, la catégorie des tickets, la transcription (non par défaut) |
| Logs | le salon des logs |
| Signalement | le salon de l'équipe, le rôle à prévenir, le titre, le texte et la couleur du panneau, le texte du bouton |
| Partenariats | le règlement, la pub (texte, lien d'invitation, image), le salon de publication, le rôle de l'équipe, la catégorie, le titre et la couleur du panneau |
| Règlement du serveur | le règlement, le rôle donné à qui l'accepte |

Choisir un réglage ouvre sa fiche à la place du tableau de bord : un menu pour un salon, un rôle, une catégorie ou un choix, un bouton qui ouvre un formulaire pour une couleur, un lien ou un texte long, un bouton pour le remettre par défaut. Sous le tableau de bord, « Tout remettre par défaut » (avec confirmation). Un réglage s'ajoute dans `SECTIONS` (`commands/config.js`) ; un panneau, dans `PANNEAUX` (`commands/poulpi.js`).

Sans réglage, chaque panneau prend sa valeur par défaut. Si la base de données ne répond pas, le bot continue avec ces valeurs par défaut.

## Les bannières (5.0)

Chaque bannière (`utils/habillage.js`) est dessinée dans le style du logo : la couleur de l'encart en aplat, deux grands ronds un ton à côté, et le sujet dessiné au trait blanc (`utils/traits.js` : un livre pour le règlement, une ampoule pour les idées, un ticket numéroté dans un ticket ouvert…). À gauche, le nom du serveur, le grand titre et une phrase. Sur une couleur claire, le trait et le texte passent à l'encre sombre : la bannière va à n'importe quel serveur, quel que soit son thème. Les encarts finissent par un trait à leur couleur. La bienvenue porte une **carte** à la place de la bannière (`utils/cartes.js`, 1200 × 380 : l'avatar du membre, son nom, son rang d'arrivée), sauf si le serveur a choisi sa propre image.

## Les émojis (5.0)

Chacun des 42 émojis du bot est le sujet dessiné au trait blanc sur une tuile bordeaux, comme le logo (`utils/traits.js` : `EMOJIS` et `emoji()`). Les partenariats sont une pièce de puzzle. Les bannières du profil (fond du serveur de support, bannière du bot) sont dans `profil/`.

## Le serveur de support

Poulpi a un serveur à lui (`config.support.serveur`), qu'il construit lui-même : `/installer-support` n'est déclarée **que sur ce serveur** (`commands/support.js`, plan dans `utils/support.js`). Comme les serveurs de support des grands bots :

- **Une équipe par étages** : Fondateur, Administration, Développement, Modération, Support, puis **Support en essai** pour les nouveaux, Responsable des partenariats ; toute l'équipe porte aussi « Équipe Poulpi », qui ouvre ses salons et les tickets.
- **Des remerciements** : Chasseur de bugs, Contributeur. **Des notifications à la carte** : Annonces, Mises à jour, Statut, Giveaways, et Testeurs (qui ouvre la catégorie Bêta). Un rôle ou un salon qui porte encore un nom d'avant est repris, puis renommé.
- **Huit catégories, vingt-huit salons** : l'accueil (bienvenue, règlement, annonces, mises à jour, statut, questions fréquentes, liens utiles, notifications), le support (tickets, aide rapide, tutoriels, bugs connus, idées), la communauté, les partenaires, la bêta (nouveautés et retours, pour les testeurs), l'équipe (annonces de l'équipe, discussion, formation, signalements, logs), les tickets, et un compteur de serveurs.

Elle règle Poulpi pour le serveur et pose ses panneaux. Construire ne supprime rien : les salons d'avant sont rangés dans une catégorie « Archives » cachée, ou laissés où ils sont, et un salon ou un rôle qui porte déjà le bon nom est repris. Elle peut être relancée : elle complète ce qui manque et range les salons dans l'ordre du plan. Ses autres actions : « Faire le ménage » (ranger les rôles, supprimer ce qui ne sert plus : réservé au propriétaire, chaque suppression redemande « Oui »), « Refaire les panneaux », « Sécuriser le serveur » (vérification, filtre des images, AutoMod, permissions de @everyone, salon piège). Le temps de l'installation, il faut au bot la permission « Administrateur ».

## Les systèmes

- **Les rappels** (`commands/rappel.js`, `utils/rappels.js`) : un message qui revient tout seul dans un salon, toutes les N heures, par exemple pour le `/bump` de Disboard ; le texte s'écrit dans un formulaire, un rôle peut être prévenu. Ce sont des réglages du serveur : une minuterie par rappel, réarmée au démarrage. Le `/bump` de Disboard relance le compte à rebours (le bot voit qu'un message de Disboard répond à la commande « bump », sans lire son texte).
- **Signalement** : un bouton « Signaler », un formulaire (membre concerné, raison, preuves), et le signalement arrive, numéroté, dans le salon de l'équipe avec « Traité » et « Ignorer ».
- **Partenariat** : le règlement s'affiche pour le membre seul (« J'accepte » ou « Je refuse »), puis un ticket privé et numéroté s'ouvre. Poulpi y poste la pub du serveur et demande au partenaire la sienne. L'équipe tranche : « Partenariat validé » (sa pub est publiée), « Refusé », « Fermer ».
- **Tickets** : un bouton par motif (`utils/ticket-motifs.js` : aide, lot gagné, candidature, question, bug), un formulaire par motif, puis un salon privé numéroté. L'ouverture et la fermeture laissent une ligne dans le salon des logs. Si le serveur le demande (réglage « Tickets », transcription), le bot relit le ticket à sa fermeture et joint son texte en `.txt` à la ligne des logs : le membre en est prévenu à l'ouverture, et le bot n'en garde rien. Il lui faut alors l'accès « Message Content Intent » sur le portail des développeurs. Rien dans la base : le membre, le motif et le numéro sont écrits dans le sujet du salon. Fermé, le salon est supprimé.

## Ce qui est gardé

Un document par serveur dans MongoDB : couleur, pied, choix des images, salons, rôles, catégories, textes écrits par les admins, rappels, et l'adresse des giveaways en cours (salon, message, heure de fin) le temps qu'ils se terminent. « Tout remettre par défaut » efface tout, et le document est effacé quand le bot quitte le serveur. Aucun identifiant de membre n'y figure : les essais automatiques le vérifient.

## Structure

```
index.js              le bot : chargement des commandes, événements, petit serveur web
deploy-commands.js    déclarer les commandes sans démarrer le bot (global, ou GUILD_ID de test)
config.js             l'identité du bot : nom, couleurs, liens
commands/poulpi.js    la commande /poulpi : le tableau de bord, « Poser ici… »
commands/config.js    « Régler… » : les fiches des réglages
commands/             un fichier par panneau ou par système
utils/                les réglages (MongoDB), les encarts et leurs bannières, les salons privés, les émojis…
outils/               les essais, qui tournent dans Chrome sans Node (jamais sur l'hébergeur)
```

## Le lancer

Il faut Node 20 ou plus, et une base MongoDB (Atlas, gratuit).

1. Sur le [portail des développeurs Discord](https://discord.com/developers/applications) : onglet Bot, allume **Server Members Intent** (pour la bienvenue) et copie le jeton. Sans cet accès, le bot démarre quand même, sans la bienvenue.
2. Crée un fichier `.env` à la racine du bot, puis remplis-le :
   ```
   DISCORD_TOKEN=le_jeton_du_bot
   CLIENT_ID=l_identifiant_de_l_application
   GUILD_ID=
   MONGO_URI=mongodb+srv://…
   ```
   Le fichier `.env` ne se partage jamais.
3. Installe et démarre :
   ```bash
   npm install
   npm start
   ```

Au démarrage, le bot déclare ses commandes pour tous les serveurs, met ses émojis en ligne et complète sa fiche publique si elle est vide. `npm run deploy` les déclare sans démarrer le bot (sur un seul serveur si `GUILD_ID` est rempli).

### Sur Render

Web Service, `npm install` pour construire, `node index.js` pour démarrer, et `DISCORD_TOKEN`, `CLIENT_ID`, `MONGO_URI` dans l'onglet Environment. Le bot ouvre un petit serveur web sur le port donné par Render (il répond « Poulpi en ligne ») : un service de surveillance qui l'appelle toutes les cinq minutes le garde éveillé. Le pas-à-pas complet (Windows, PowerShell, MongoDB Atlas, Render) est dans `LISEZ-MOI.txt`.

## Garde-fous

- Un panneau de rôles refuse les rôles qui donnent des pouvoirs (administration, modération), et recontrôle à chaque clic.
- Par défaut, rien de ce que le bot écrit ne notifie qui que ce soit. La pub d'un partenaire est publiée sans aucune mention active.
- Le texte écrit par un membre est toujours affiché tel quel, jamais comme un lien déguisé.
- Le salon piège ne prend jamais le staff, le propriétaire, les bots ni les webhooks.
- Le bot ne demande, à l'ajout, que les permissions dont ses panneaux se servent : ni Administrateur, ni exclure, ni rendre muet.
