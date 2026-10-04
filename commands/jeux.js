// ─────────────────────────────────────────────────────────────
//  jeux.js — /morpion : un morpion à deux, joué avec des boutons
//
//  Aucun score n'est tenu. La partie tient tout entière dans ses boutons :
//  les deux joueurs et la grille sont inscrits dans leur identifiant
//  (« morpion:<joueur X>:<joueur O>:<grille>:<case> »).
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { E } = require('../utils/emojis');
const { refuser, horsServeur } = require('../utils/reponses');

const VIDE = '​'; // un bouton sans texte
const LIGNES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const PION = { x: '❌', o: '⭕' };

/** La ligne gagnante d'une grille (« x-o-x---- »), ou null */
const alignement = (grille) => LIGNES.find(([a, b, c]) => grille[a] !== '-' && grille[a] === grille[b] && grille[b] === grille[c]) || null;

/** À qui de jouer : X commence, puis chacun son tour */
const trait = (grille) => ([...grille].filter((c) => c === 'x').length === [...grille].filter((c) => c === 'o').length ? 'x' : 'o');

/** Le message d'une partie : qui joue, qui a gagné, et la grille en boutons */
function partie(joueurX, joueurO, grille) {
  const gagne = alignement(grille);
  const pleine = !grille.includes('-');
  const finie = Boolean(gagne) || pleine;
  const joueurs = { x: joueurX, o: joueurO };
  let etat;
  if (gagne) etat = `${E('fete')} <@${joueurs[grille[gagne[0]]]}> gagne la partie !`;
  else if (pleine) etat = '🤝 Égalité : la grille est pleine.';
  else etat = `À <@${joueurs[trait(grille)]}> de jouer (${PION[trait(grille)]}).`;

  const rangees = [];
  for (let ligne = 0; ligne < 3; ligne++) {
    rangees.push(new ActionRowBuilder().addComponents(
      [0, 1, 2].map((colonne) => {
        const numero = ligne * 3 + colonne;
        const pion = grille[numero];
        return new ButtonBuilder()
          .setCustomId(`morpion:${joueurX}:${joueurO}:${grille}:${numero}`)
          .setLabel(pion === '-' ? VIDE : PION[pion])
          .setStyle(gagne?.includes(numero) ? ButtonStyle.Success : ButtonStyle.Secondary)
          .setDisabled(finie || pion !== '-');
      }),
    ));
  }
  return { content: `## ❌⭕ Morpion\n❌ <@${joueurX}> contre ⭕ <@${joueurO}>\n${etat}`, components: rangees };
}

const morpion = {
  data: new SlashCommandBuilder()
    .setName('morpion')
    .setDescription('❌・Défie un membre au morpion')
    .setDMPermission(false)
    .addUserOption((o) => o.setName('adversaire').setDescription('Contre qui tu joues').setRequired(true)),
  async execute(interaction) {
    if (horsServeur(interaction)) return;
    const adversaire = interaction.options.getUser('adversaire');
    if (adversaire.bot) {
      await refuser(interaction, 'Les bots ne jouent pas au morpion. Choisis un membre.');
      return;
    }
    if (adversaire.id === interaction.user.id) {
      await refuser(interaction, 'Il te faut un adversaire : choisis quelqu\'un d\'autre que toi.');
      return;
    }
    // L'adversaire est prévenu ; lui seul, et personne d'autre
    await interaction.reply({ ...partie(interaction.user.id, adversaire.id, '---------'), allowedMentions: { users: [adversaire.id] } });
  },
};

/* Le clic sur une case : « morpion:<X>:<O>:<grille>:<case> » */
async function jouer(interaction, [joueurX, joueurO, grille, numero]) {
  const cas = Number(numero);
  if (!/^[xo-]{9}$/.test(grille || '') || !(cas >= 0 && cas <= 8)) {
    await refuser(interaction, 'Cette partie est illisible. Relance-en une avec `/morpion`.');
    return;
  }
  const joueurs = { x: joueurX, o: joueurO };
  if (![joueurX, joueurO].includes(interaction.user.id)) {
    await refuser(interaction, 'Tu ne joues pas dans cette partie. Lance la tienne avec `/morpion`.');
    return;
  }
  if (alignement(grille) || !grille.includes('-') || grille[cas] !== '-') {
    await refuser(interaction, 'Cette case ne se joue plus.');
    return;
  }
  const tour = trait(grille);
  if (joueurs[tour] !== interaction.user.id) {
    await refuser(interaction, "Ce n'est pas ton tour.");
    return;
  }
  const suite = `${grille.slice(0, cas)}${tour}${grille.slice(cas + 1)}`;
  // Le message de la partie est remplacé par le coup joué : personne n'est notifié de nouveau
  await interaction.update({ ...partie(joueurX, joueurO, suite), allowedMentions: { parse: [] } });
}

module.exports = {
  commandes: [morpion],
  composants: { morpion: jouer },
  alignement,
  trait,
};
