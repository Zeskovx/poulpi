# Poulpi

Un bot Discord public : la boîte à outils d'un serveur. Présentations avec passeport dessiné, tickets en fils privés, boîte à idées qui repère les doublons, rôles à boutons, règlement à accepter, embeds, partenariats, sondages, tirages au sort, giveaways, salon piège anti-raid et modération.

**Il ne garde aucune donnée.** Pas de base de données, rien d'écrit sur le disque, et il ne lit pas ce que les membres écrivent : Discord ne lui donne pas le contenu des messages. Tout ce qu'il sait tient dans la commande qu'on lui envoie, ou dans le message sur lequel on clique.

## Ce qu'il fait

| Bloc | Commandes |
|---|---|
| Accueil | `/presentation` : un panneau « Présente-toi ». Chaque membre publie sa fiche, ouverte par un **passeport dessiné** (photo, pseudo, trois mots, visa), avec son fil de discussion. `/reglement` : le règlement, avec un bouton pour l'accepter et recevoir un rôle. `/roles` : un panneau où chacun prend ou rend un rôle (boutons ou menu, plusieurs rôles ou un seul à la fois) |
| Annonces | `/embed` : un encart écrit dans un formulaire, avec ses boutons-liens. Clic droit sur un encart > Applications > **Modifier l'embed**. `/partenariat` : la pub d'un partenaire, puis le remerciement |
| Idées, sondages et tirages | `/suggestion` : une **boîte à idées**. Chaque idée est publiée avec ses deux réactions de vote et son fil, les idées proches d'une autre sont signalées, et le staff répond d'un clic (en cours, acceptée, refusée). `/sondage` (les choix séparés par des virgules), `/tirage` (parmi des noms, ou parmi son salon vocal), `/giveaway`, clic droit > **Tirer au sort (réactions)**, **Terminer le giveaway** |
| Staff et sécurité | `/ticket` : un panneau de tickets, chaque demande dans un **fil privé** entre le membre et le staff. `/trap installer`, `/trap retirer` : un salon piège, qui y écrit est banni aussitôt. `/clear`, `/lock`, `/unlock`, `/slowmode` |
| Images et fiches | `/avatar` (avec la bannière), `/membre`, `/serveur`, `/couleur`, `/qr`, clic droit > **Citation en image**, **Avatar en grand** |
| Jeu | `/morpion` : une partie à deux, avec des boutons |
| Aide | `/help`, et son bouton **Vie privée** |

27 commandes : 22 « / », 4 au clic droit sur un message, 1 au clic droit sur un membre.

## Des commandes simples

- Aucune commande ne demande de désigner un salon : elle agit dans le salon où on la lance.
- Aucun paramètre « True / False » : les choix sont écrits en français (« Un seul rôle à la fois », « Un menu déroulant », « Plusieurs choix »).
- Quatre paramètres au plus par commande, presque tous facultatifs. Ce qui demande du texte (un encart, un règlement, une présentation, un ticket, une idée) s'écrit dans un formulaire.

## Comment il tient sans données

- Le rôle d'un bouton est inscrit dans le bouton (`role:p:<identifiant>`).
- Une présentation est relue dans son propre encart : pour la modifier, le bot retrouve la fiche du membre parmi les derniers messages du salon.
- Un ticket est un fil privé du salon : c'est Discord qui le garde. Le rôle du staff à prévenir voyage dans les boutons du panneau.
- Les votes d'une idée sont ses réactions, gardées par Discord. Son statut se lit dans son encart, et les doublons se cherchent parmi les dernières idées du salon.
- L'état d'un giveaway (lot, gagnants, organisateur) est relu dans son propre encart.
- Les participants d'un tirage sont les réactions du message : c'est Discord qui les garde.
- Les sondages sont ceux de Discord.
- Un salon piège est marqué dans le **sujet du salon**, et n'est valable que si le panneau d'avertissement posté par le bot s'y trouve encore.
- Une partie de morpion tient dans les boutons de sa grille.
- Les choix d'une commande à formulaire (`/embed`, `/partenariat`, `/reglement`) voyagent dans l'identifiant du formulaire.
- Les émojis du bot sont dessinés par le code et mis en ligne comme émojis de l'application au démarrage.

Il n'utilise que trois accès **non privilégiés** : la liste des serveurs, l'état des salons vocaux, et l'arrivée d'un message (sans son contenu), pour le salon piège. Il ne garde aucun message en mémoire.

## Le lancer

Il faut Node 18 ou plus.

1. Crée une application sur le [portail des développeurs Discord](https://discord.com/developers/applications) et copie le jeton du bot.
2. Crée un fichier `.env` à côté de `index.js` (le modèle est dans `.env.exemple`) :
   ```
   TOKEN=le_jeton_du_bot
   ```
   Le jeton ne va **que** dans `.env`, qui ne quitte jamais l'hébergeur.
3. Installe et démarre :
   ```bash
   npm install
   node index.js
   ```

Au démarrage, le bot déclare ses commandes, met ses émojis en ligne et complète sa fiche publique (description, mots-clés, bouton d'ajout) si elle est vide.

Le nom, les couleurs et les liens se changent dans `config.js`.

## Vérifier le code

Le dossier `outils/` contient des essais qui tournent dans Chrome, sans Node, contre un faux discord.js qui applique les règles du vrai (404 essais). Le mode d'emploi est dans `LISEZ-MOI.txt`.

## Garde-fous

- Un panneau de rôles refuse les rôles qui donnent des pouvoirs (administration, modération), et recontrôle à chaque clic.
- Par défaut, rien de ce que le bot écrit ne notifie qui que ce soit. La pub d'un partenaire est publiée sans aucune mention active.
- Le texte écrit par un membre est toujours affiché tel quel, jamais comme un lien déguisé.
- Une présentation n'accepte aucun lien, et seul son auteur la modifie : ni un autre membre, ni le staff ne peuvent la réécrire à sa place.
- Une idée n'accepte aucun lien non plus, et son texte reste celui du membre : le staff change son statut, pas ses mots.
- Un ticket ne prévient que son auteur et le rôle du staff. La demande s'affiche dans un bloc où rien n'est interprété.
- Le salon piège ne prend jamais le staff, le propriétaire, les bots ni les webhooks. Recopier sa marque dans le sujet d'un autre salon n'en fait pas un piège, et son panneau ne peut pas être réécrit. Si Discord est injoignable, personne n'est banni à l'aveugle.
