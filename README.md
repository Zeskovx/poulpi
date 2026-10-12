# Poulpi

Un bot Discord public : la boîte à outils d'un serveur, que **chaque serveur règle à son goût** avec `/config`. Un seul panneau pour joindre l'équipe (tickets, signalements, partenariats, idées), des tickets à motifs et numérotés, une bannière dessinée sur chaque encart public, bienvenue, modération, giveaways, sondages, rôles à boutons.

**Aucune donnée de membre n'est gardée** : ni niveaux, ni profils, ni historique de tickets ou de signalements. La seule chose que Poulpi garde, ce sont les **réglages de chaque serveur**, rangés par identifiant de serveur dans MongoDB (un document par serveur). Il ne lit pas ce que les membres écrivent : Discord ne lui donne pas le contenu des messages.

## Ses commandes

| Rubrique | Commandes |
|---|---|
| Serveur | `/annonce` (une annonce écrite dans un formulaire, publiée sous sa bannière), `/embed` (un encart écrit dans un formulaire, sous une bannière au nom du serveur), `/roles-menu` (jusqu'à 5 rôles en boutons), `/bienvenue` (l'aperçu du message d'arrivée), `/rappel` (un rappel qui revient dans le salon toutes les N heures, avec un rôle prévenu si on veut ; sans option : la liste ; l'option `action`, un menu et des boutons pour en enlever un ou tous) |
| Communauté | `/sondage` (2 à 4 choix, réactions), `/giveaway` (prix, durée, gagnants, réaction 🎉), `/suggestion` (une idée publiée avec 👍 👎), `/emoji-ajouter` (un nom, une image) |
| Modération | `/clear`, `/timeout`, `/kick`, `/ban` : permissions de Discord, hiérarchie des rôles vérifiée, ligne dans le salon des logs |
| Fun | `/poulpi`, `/8ball`, `/pilepoil`, `/avatar`, `/banniere` |
| Utilitaires | `/gif`, `/help`, `/infos-serveur` |
| Panneaux | `/panel` (un seul panneau pour tout : l'admin coche ce qu'il propose), `/ticket-panel` (un bouton par motif, un salon privé et numéroté par demande, un seul par membre, supprimé à la fermeture), `/panel-signalement`, `/panel-partenariat`, `/panel-reglement`, `/panel-presentation`, `/panel-piege` |
| Réglages | `/config` |

Plus deux menus au clic droit sur un message : **Modifier l'embed** et **Terminer le giveaway**.

## `/config` : un bot personnalisable par serveur

Réservé aux administrateurs. **Une seule commande, sans sous-commande ni option** : `/config` envoie un encart (privé) qui réunit tous les réglages, et un menu déroulant. Choisir un réglage ouvre sa fiche à la place : un menu pour un salon, un rôle, une catégorie ou un choix, un bouton qui ouvre un formulaire pour une couleur, un lien ou un texte long, un bouton pour le remettre par défaut, un autre pour revenir à l'encart. Sous l'encart, « Tout remettre par défaut » (avec confirmation).

| Dans le menu | Ce que ça règle |
|---|---|
| Couleur des encarts | la couleur des encarts |
| Pied des encarts | le texte en bas des encarts |
| Images des encarts | bannières et trait, le trait seulement, ou aucune |
| Bienvenue | le salon, le message (variables `{user}` `{server}` `{count}`), l'image, la couleur |
| Suggestions | le salon des idées |
| Tickets | le rôle de l'équipe, la catégorie des tickets, la transcription (non par défaut) |
| Logs de modération | le salon des logs |
| Signalement | le salon de l'équipe, le rôle à prévenir, le titre, le texte et la couleur du panneau, le texte du bouton |
| Partenariats | le règlement, la pub (texte, lien d'invitation, image), le salon de publication, le rôle de l'équipe, la catégorie, le titre et la couleur du panneau |
| Règlement du serveur | le règlement, le rôle donné à qui l'accepte |
| Commandes | les commandes du serveur, à cocher pour les désactiver (deux menus : Discord n'en montre que 25 à la fois) |

Un réglage s'ajoute dans `SECTIONS` (`commands/config.js`) : le menu, la fiche et l'encart suivent tout seuls.

Sans réglage, chaque commande prend sa valeur par défaut. Si la base de données ne répond pas, le bot continue avec ces valeurs par défaut.

## Le serveur de support

Poulpi a un serveur à lui (`config.support.serveur`), qu'il construit lui-même : `/installer-support` n'est déclarée **que sur ce serveur** (`commands/support.js`, plan dans `utils/support.js`). Elle crée cinq rôles, sept catégories et dix-neuf salons avec leurs permissions, règle Poulpi pour le serveur (bienvenue, règlement, tickets, idées, signalement, partenariats, logs) et pose ses panneaux : règlement, notifications, questions fréquentes, support (une question, un bug, une idée, signaler un membre), partenariats. Construire ne supprime rien : les salons d'avant sont rangés dans une catégorie « Archives » cachée, ou laissés où ils sont. Elle peut être relancée : elle complète ce qui manque. Son action « Faire le ménage » finit le travail sur l'ancien serveur : elle montre les listes (jointes en entier dans `menage.txt`), puis un bouton par geste : ranger les rôles gardés (tableau `GARDES` : nom, couleur, ordre), supprimer les rôles qui ne servent plus, supprimer les salons archivés, retirer les bots de `BOTS_A_RETIRER`. Les suppressions sont définitives : réservées au propriétaire du serveur, et chacune redemande « Oui ». Un bot ne touche qu'aux rôles placés sous le sien. Deux autres actions (4.5) : « Refaire les panneaux » redessine sur place chaque panneau du serveur, et « Sécuriser le serveur » règle le niveau de vérification, le filtre des images, les permissions de @everyone et quatre règles d'AutoMod (`reglesAutoMod` dans `utils/support.js`), puis crée le salon piège.

## Les bannières (4.5)

Chaque bannière (`utils/habillage.js`) porte le nom du serveur et le titre sur la nuit, puis un aplat à la couleur de l'encart, coupé en biais, où le sujet est dessiné (une boîte aux lettres pour les tickets, un cadeau pour un giveaway : des objets que tout le monde reconnaît, sans thème particulier) : les dessins sont dans `utils/scenes.js` (un carré de 512, avec l'atelier des émojis), et chaque motif nomme le sien (`scene`). Poulpi n'apparaît que sur ses propres bannières (`scene: 'poulpi'`). Deux messages portent une **carte** à la place de la bannière (`utils/cartes.js`, 1200 × 380) : la bienvenue (l'avatar du membre, son nom, son rang d'arrivée) et `/infos-serveur` (l'icône du serveur, son nom, ses chiffres) ; le portrait est téléchargé, dessiné, oublié, et sans lui la carte montre une initiale. Pas de carte si le serveur a mis sa propre image de bienvenue ou si `/config` (réglage « Images des encarts ») ne vaut pas « tout ». Sous sa carte, la fiche de `/infos-serveur` (`fiche()` dans `commands/utilitaires.js`) range les chiffres du serveur en six colonnes (membres et membres en ligne, propriétaire, création, salons, rôles et émojis, boosts avec leur jauge), puis sa sécurité, et finit par des boutons vers l'icône et la bannière ; le nombre de membres en ligne est demandé à Discord à chaque fois (`guild.fetch()`), jamais gardé. La pub du serveur de support (`TEXTES.partenariatPub` dans `commands/support.js`) finit par ses liens : l'invitation du serveur, le lien du bot, puis l'adresse de sa bannière (`config.support.banniere`, un fichier du site), que Discord montre en image. `/config` réunit tous les réglages dans un seul encart : un menu ouvre chaque fiche, qui se règle sur place avec des menus et des boutons. Le temps de l'installation, il faut au bot la permission « Administrateur » (Discord ne laisse un bot écrire dans un salon que les permissions qu'il a lui-même). Un salon vocal fermé y affiche le nombre de serveurs de Poulpi.

## Les systèmes

- **Les rappels** (`/rappel`, `utils/rappels.js`) : un message qui revient tout seul dans un salon, toutes les N heures (1 à 168), par exemple pour le `/bump` de Disboard ; le texte s'écrit dans un formulaire, un rôle peut être prévenu. Ce sont des réglages du serveur (liste `rappels` du document : salon, rythme, rôle, texte, prochain passage, dernier rappel posté) : une minuterie par rappel, réarmée au démarrage sans rattraper les passages manqués. Un seul par salon, cinq par serveur ; si personne n'a écrit depuis le rappel précédent, il est remplacé au lieu de s'empiler. Le `/bump` de Disboard relance le compte à rebours (`surMessage` : le bot voit qu'un message de Disboard répond à la commande « bump », sans lire son texte ; une réponse arrivée moins de deux heures après le dernier bump est un refus) : le rappel arrive alors N heures après chaque bump, une seule fois.
- **Le panneau unique** (`/panel`) : un menu, pour l'admin seul, où tout ce qui est prêt sur le serveur est coché ; il décoche ce qu'il ne veut pas, et le bot pose un panneau avec un bouton par service (ticket, signalement, partenariat, idée). Chaque bouton est celui du panneau d'origine, traité par son propre fichier.
- **Les bannières et le trait** (`utils/habillage.js`) : chaque encart public porte une bannière dessinée par le bot, au nom du serveur et à la couleur de l'encart, où Poulpi tient l'objet du sujet (un ticket numéroté, un cadeau, une ampoule…) ; il finit par un trait. Les réponses privées et les lignes de logs restent sans image. Un encart Discord n'ayant pas de place pour une image en tête, la bannière occupe un premier encart, sans texte. Quand le bot modifie un de ses messages, il relit l'habillage dans le message et le redessine. Sans la permission « Joindre des fichiers », ou si un serveur les coupe (`/config` (réglage « Images des encarts »)), les encarts partent sans image.
- **Signalement** (facultatif) : un bouton « Signaler », un formulaire (membre concerné, raison, preuves), et le signalement arrive, numéroté, dans le salon de l'équipe avec « Traité » et « Ignorer ».
- **Partenariat** : le règlement s'affiche pour le membre seul (« J'accepte » ou « Je refuse »), puis un ticket privé et numéroté s'ouvre. Poulpi y poste la pub du serveur et demande au partenaire la sienne. L'équipe tranche : « Partenariat validé » (sa pub est publiée), « Refusé », « Fermer ». Sans règlement ou sans pub, le bot dit à l'admin quoi écrire au lieu de planter.
- **Tickets** : un bouton par motif (`utils/ticket-motifs.js` : aide, lot gagné, candidature, question, bug ; l'admin choisit lesquels en posant le panneau), un formulaire par motif, puis un salon privé qui porte un numéro et, en tête, une bannière où Poulpi tient le ticket numéroté. L'ouverture et la fermeture laissent une ligne dans le salon des logs (par défaut, jamais le contenu). Si le serveur le demande (`/config` (réglage « Tickets »), réglage « transcription »), le bot relit le ticket au moment de sa fermeture et joint son texte, en `.txt`, à la ligne des logs (`utils/transcription.js`) : le membre en est prévenu à l'ouverture, les tickets de partenariat suivent le même réglage, et le bot n'en garde rien. Il lui faut l'accès « Message Content Intent » sur le portail des développeurs (onglet Bot) : sans lui, Discord donne des messages vides et le log dit que la transcription est indisponible. Rien dans la base : le membre, le motif et le numéro sont écrits dans le sujet du salon, et le numéro est tiré de l'identifiant du clic (rien n'est compté). Fermé, le salon est supprimé.

## Ce qui est gardé

Un document par serveur dans MongoDB : couleur, pied, choix des images, salons, rôles, catégories, textes écrits par les admins, commandes désactivées, et l'adresse des giveaways en cours (salon, message, heure de fin) le temps qu'ils se terminent. `/config` (bouton « Tout remettre par défaut ») efface tout, et le document est effacé quand le bot quitte le serveur. Aucun identifiant de membre n'y figure : les essais automatiques le vérifient.

## Structure

```
index.js              le bot : chargement des commandes, événements, petit serveur web
deploy-commands.js    déclarer les commandes sans démarrer le bot (global, ou GUILD_ID de test)
config.js             l'identité du bot : nom, couleurs, liens
commands/             un fichier par commande ou par système
utils/                les réglages (MongoDB), les encarts et leur habillage, les salons privés, les émojis, la mascotte…
outils/               les essais, qui tournent dans Chrome sans Node (jamais sur l'hébergeur)
```

Ajouter une commande : un fichier de plus dans `commands/`. Elle est chargée, déclarée à Discord et rangée dans `/help` toute seule.

## Le lancer

Il faut Node 20 ou plus, et une base MongoDB (Atlas, gratuit).

1. Sur le [portail des développeurs Discord](https://discord.com/developers/applications) : onglet Bot, allume **Server Members Intent** (pour la bienvenue) et copie le jeton. Sans cet accès, le bot démarre quand même, sans la bienvenue.
2. Copie `.env.example` en `.env`, puis remplis-le :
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
- La modération vérifie la hiérarchie : on n'agit ni sur quelqu'un placé au-dessus de soi, ni au-dessus du bot.
- Le salon piège ne prend jamais le staff, le propriétaire, les bots ni les webhooks.
