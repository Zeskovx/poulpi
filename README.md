# Poulpi

Un bot Discord public : la boîte à outils d'un serveur. Rôles à boutons, embeds, partenariats, sondages, tirages au sort, giveaways, salon piège anti-raid et images.

**Il ne garde aucune donnée.** Pas de base de données, rien d'écrit sur le disque, et il ne lit pas ce que les membres écrivent : Discord ne lui donne pas le contenu des messages. Tout ce qu'il sait tient dans la commande qu'on lui envoie, ou dans le message sur lequel on clique.

## Ce qu'il fait

| Bloc | Commandes |
|---|---|
| Rôles | `/roles` : un panneau où chacun prend ou rend un rôle. Un titre, puis les rôles mentionnés à la suite (boutons ou menu, plusieurs rôles ou un seul à la fois) |
| Annonces | `/embed` : un encart écrit dans un formulaire, avec ses boutons-liens. Clic droit sur un encart > Applications > **Modifier l'embed**. `/partenariat` : la pub d'un partenaire, puis le remerciement |
| Sondages et tirages | `/sondage` (les choix séparés par des virgules), `/tirage` (parmi des noms, ou parmi son salon vocal), `/giveaway`, clic droit > **Tirer au sort (réactions)**, **Terminer le giveaway** |
| Sécurité | `/trap installer`, `/trap retirer` : un salon piège. Qui y écrit est banni aussitôt |
| Images | `/avatar` (avec la bannière), `/icone`, `/emoji`, `/couleur`, `/qr`, clic droit > **Citation en image**, **Avatar en grand** |
| Aide | `/help`, et son bouton **Vie privée** |

## Comment il tient sans données

- Le rôle d'un bouton est inscrit dans le bouton (`role:p:<identifiant>`).
- L'état d'un giveaway (lot, gagnants, organisateur) est relu dans son propre encart.
- Les participants d'un tirage sont les réactions du message : c'est Discord qui les garde.
- Les sondages sont ceux de Discord.
- Un salon piège est marqué dans le **sujet du salon**, et n'est valable que si le panneau d'avertissement posté par le bot s'y trouve encore.
- Les choix d'une commande à formulaire (`/embed`, `/partenariat`) voyagent dans l'identifiant du formulaire.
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

Le dossier `outils/` contient des essais qui tournent dans Chrome, sans Node, contre un faux discord.js qui applique les règles du vrai. Le mode d'emploi est dans `LISEZ-MOI.txt`.

## Garde-fous

- Un panneau de rôles refuse les rôles qui donnent des pouvoirs (administration, modération), et recontrôle à chaque clic.
- Par défaut, rien de ce que le bot écrit ne notifie qui que ce soit. La pub d'un partenaire est publiée sans aucune mention active.
- Le texte écrit par un membre est toujours affiché tel quel, jamais comme un lien déguisé.
- Le salon piège ne prend jamais le staff, le propriétaire, les bots ni les webhooks. Recopier sa marque dans le sujet d'un autre salon n'en fait pas un piège, et son panneau ne peut pas être réécrit. Si Discord est injoignable, personne n'est banni à l'aveugle.
