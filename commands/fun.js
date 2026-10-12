// ─────────────────────────────────────────────────────────────
//  fun.js — de quoi s'amuser, sans rien garder
//
//  /poulpi      une chose étonnante sur les pieuvres, racontée par Poulpi
//  /8ball       la boule magique répond à ta question
//  /pilepoil    pile ou face : annonce ton côté, et vois si tu tombes pile-poil
//
//  Aucun score, aucun compteur : chaque commande répond, puis oublie.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder } = require('discord.js');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { encart } = require('../utils/encarts');
const { entier } = require('../utils/hasard');
const { brut } = require('../utils/texte');

const auHasard = (liste) => liste[entier(liste.length)];

/* ═══════════ /poulpi ═══════════ */
const SAVOIRS = [
  'Une pieuvre a **trois cœurs** : deux pour ses branchies, un pour le reste du corps.',
  "On dit souvent qu'une pieuvre a **neuf cerveaux** : un dans la tête, et un petit dans chacun de ses huit bras.",
  "Le sang d'une pieuvre est **bleu** : il transporte l'oxygène avec du cuivre, pas avec du fer.",
  "Une pieuvre **change de couleur** en moins d'une seconde. Moi, il me faut `/config`.",
  'Une pieuvre passe par un trou **à peine plus large que son bec** : c\'est la seule partie dure de son corps.',
  'Une pieuvre **goûte avec ses ventouses** : elle sait ce qu\'elle touche avant même de le voir.',
  'Certaines pieuvres **se servent d\'outils** : elles transportent des moitiés de noix de coco pour s\'en faire un abri.',
  'Une pieuvre qui perd un bras peut le **faire repousser**.',
  '« Poulpe » et « pieuvre », c\'est le même animal. Le mot « pieuvre » vient de Guernesey, et c\'est Victor Hugo qui l\'a rendu célèbre.',
  'Quand une pieuvre dort, sa peau change parfois de couleur. Les chercheurs se demandent si elle **rêve**.',
  "Une pieuvre n'a **aucun os**. Pratique pour se glisser partout.",
  "La pieuvre géante du Pacifique peut dépasser **quatre mètres** d'un bout de bras à l'autre.",
  'Une pieuvre sait **dévisser un bocal**, même enfermée dedans.',
  "Pour s'enfuir, une pieuvre lâche un **nuage d'encre** et file en arrière, poussée par un jet d'eau.",
  'Une pieuvre a **huit bras**, pas huit tentacules : chez les biologistes, les tentacules sont ceux des calmars et des seiches.',
  "Les deux tiers des neurones d'une pieuvre sont **dans ses bras** : chacun peut explorer tout seul pendant que les autres font autre chose.",
];

const poulpi = {
  categorie: 'Fun',
  data: new SlashCommandBuilder().setName('poulpi').setDescription('🐙・Une chose étonnante sur les pieuvres, racontée par Poulpi'),
  async execute(interaction) {
    const embed = encart(interaction.reglages)
      .setDescription(`## ${E('poulpi')} Le savais-tu ?\n> ${auHasard(SAVOIRS)}`)
      .setThumbnail(interaction.client.user.displayAvatarURL({ size: 256 }));
    await Habillage.repondre(interaction, { embeds: [embed] }, { motif: 'savoir' });
  },
};

/* ═══════════ /8ball ═══════════ */
const REPONSES = {
  oui: [
    "C'est certain.", 'Sans aucun doute.', 'Tu peux compter dessus.', 'Oui, clairement.',
    'Les signes pointent tous vers oui.', 'Très probable.', "C'est écrit d'avance.",
  ],
  mitige: [
    'Redemande plus tard.', 'Je préfère ne pas répondre maintenant.', "Impossible de savoir pour l'instant.",
    'Concentre-toi et redemande.', "N'y compte pas trop.",
  ],
  non: [
    'Mes sources disent non.', 'Les perspectives ne sont pas terribles.', 'Très douteux.', 'Non.', "N'y pense même pas.",
  ],
};
const ICONES = { oui: '✅', mitige: '🤷', non: '❌' };

const boule = {
  categorie: 'Fun',
  data: new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('🎱・Pose une question à la boule magique')
    .addStringOption((o) => o.setName('question').setDescription('Ta question, à laquelle on répond par oui ou par non').setRequired(true).setMaxLength(300)),
  async execute(interaction) {
    const question = interaction.options.getString('question').trim();
    const humeur = auHasard(Object.keys(REPONSES));
    const embed = encart(interaction.reglages).setDescription(
      // La question est écrite par un membre : elle s'affiche telle quelle, sans mise en forme ni lien déguisé
      `## ${E('boule')} Boule magique\n> ${E('membre')} **Question** ➜ ${brut(question)}\n> ${ICONES[humeur]} **Réponse** ➜ *${auHasard(REPONSES[humeur])}*`,
    );
    await Habillage.repondre(interaction, { embeds: [embed], allowedMentions: { parse: [] } }, { motif: 'boule' });
  },
};

/* ═══════════ /pilepoil ═══════════ */
const COTES = { pile: 'Pile', face: 'Face' };

const pilepoil = {
  categorie: 'Fun',
  data: new SlashCommandBuilder()
    .setName('pilepoil')
    .setDescription('🪙・Pile ou face : annonce ton côté, et vois si tu tombes pile-poil')
    .addStringOption((o) => o.setName('pari').setDescription('Le côté que tu annonces (facultatif)').addChoices({ name: 'Pile', value: 'pile' }, { name: 'Face', value: 'face' })),
  async execute(interaction) {
    const tombe = entier(2) === 0 ? 'pile' : 'face';
    const pari = interaction.options.getString('pari');
    const lignes = [`## ${E('piece')} ${COTES[tombe]} !`, `> La pièce est tombée sur **${COTES[tombe]}**.`];
    if (COTES[pari]) lignes.push(pari === tombe ? `> ${E('fete')} Pile-poil : tu l'avais annoncé.` : `> Raté : tu avais annoncé ${COTES[pari]}.`);
    await Habillage.repondre(interaction, { embeds: [encart(interaction.reglages).setDescription(lignes.join('\n'))] }, { motif: 'piece' });
  },
};

module.exports = { commandes: [poulpi, boule, pilepoil], SAVOIRS, REPONSES };
