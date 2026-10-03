# Poulpi

Un bot Discord public : la boîte à outils d'un serveur. Rôles à boutons, embeds, sondages, tirages au sort, giveaways et images.

**Il ne garde aucune donnée.** Pas de base de données, rien d'écrit sur le disque, et il ne lit pas les messages des salons. Tout ce qu'il sait tient dans la commande qu'on lui envoie ou dans le message sur lequel on clique.

## Ce qu'il fait

| Bloc | Commandes |
|---|---|
| Rôles à boutons | `/roles panneau` : un panneau où chacun prend ou rend un rôle (boutons ou menu, plusieurs rôles ou un seul à la fois) |
| Embeds et annonces | `/embed creer`, `/embed bouton`, clic droit sur un encart > Applications > **Modifier l'embed** |
| Sondages et tirages | `/sondage`, `/tirage liste`, `/tirage vocal`, `/giveaway`, clic droit > **Tirer au sort (réactions)**, **Terminer le giveaway** |
| Images | `/avatar`, `/banniere`, `/icone`, `/emoji`, `/couleur`, `/qr`, clic droit > **Citation en image**, **Avatar en grand** |
| Aide | `/aide`, `/confidentialite` |

## Comment il tient sans données

- Le rôle d'un bouton est inscrit dans le bouton (`role:p:<identifiant>`).
- L'état d'un giveaway (lot, gagnants, organisateur) est relu dans son propre encart.
- Les participants d'un tirage sont les réactions du message : c'est Discord qui les garde.
- Les sondages sont ceux de Discord.
- Les émojis du bot sont dessinés par le code et mis en ligne comme émojis de l'application au démarrage.

Il n'utilise que deux accès non privilégiés : la liste des serveurs et l'état des salons vocaux.

## Le lancer

Il faut Node 18 ou plus.

1. Crée une application sur le [portail des développeurs Discord](https://discord.com/developers/applications) et copie le jeton du bot.
2. Crée un fichier `.env` à côté de `index.js` (le modèle est dans `.env.exemple`) :
   ```
   TOKEN=le_jeton_du_bot
   ```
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
- Par défaut, rien de ce que le bot écrit ne notifie qui que ce soit.
- Le texte écrit par un membre est toujours affiché tel quel, jamais comme un lien déguisé.
