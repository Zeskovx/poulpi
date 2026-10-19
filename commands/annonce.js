// ─────────────────────────────────────────────────────────────
//  annonce.js — /annonce : une annonce, avec sa bannière
//
//  /annonce                    dans le salon voulu : ouvre un formulaire (titre,
//                              texte, couleur, image, boutons-liens) et publie
//                              l'annonce sous une bannière dessinée par le bot
//  /annonce banniere:Événement une autre bannière : Annonce, Nouveauté,
//                              Événement, Important, Mise à jour, Concours
//  /annonce mention:@rôle      prévient un rôle avec l'annonce
//
//  La bannière porte le nom du serveur et prend la couleur de l'annonce
//  (celle du serveur, ou celle écrite dans le formulaire). Le formulaire
//  est celui de /embed (commands/embed.js) : une annonce se modifie de la
//  même façon, par clic droit > Applications > Modifier l'embed, et elle
//  garde sa bannière.
//
//  Réservé au staff (« Gérer les messages »). Le bot ne garde rien :
//  l'annonce est un message du salon.
// ─────────────────────────────────────────────────────────────

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Embed = require('./embed');
const Habillage = require('../utils/habillage');
const { E } = require('../utils/emojis');
const { patienterEnPrive, direEnPrive, refuser, horsServeur, expliquer } = require('../utils/reponses');

/** Les bannières proposées : une clé de Habillage.MOTIFS, et son nom dans la liste. La première est celle d'origine. */
const BANNIERES = [
  ['annonce', 'Annonce'],
  ['nouveaute', 'Nouveauté'],
  ['evenement', 'Événement'],
  ['important', 'Important'],
  ['maj', 'Mise à jour'],
  ['concours', 'Concours'],
];
const [[PAR_DEFAUT]] = BANNIERES;

/* ═══════════ /annonce ═══════════ */
const data = new SlashCommandBuilder()
  .setName('annonce')
  .setDescription('📣・Publie une annonce ici, sous sa bannière : tu l\'écris dans un formulaire')
  .setDMPermission(false)
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addStringOption((o) => o.setName('banniere').setDescription('La bannière au-dessus de l\'annonce (par défaut : Annonce)').addChoices(...BANNIERES.map(([value, name]) => ({ name, value }))))
  .addRoleOption((o) => o.setName('mention').setDescription('Un rôle à prévenir avec l\'annonce (facultatif)'));

async function execute(interaction) {
  if (horsServeur(interaction)) return;
  // L'annonce est publiée dans le salon où la commande est lancée
  const salon = interaction.channel;
  if (!salon) {
    await refuser(interaction, 'Lance cette commande dans le salon où publier l\'annonce.');
    return;
  }
  const probleme = Embed.controle(interaction, salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const choisie = interaction.options.getString('banniere');
  const motif = BANNIERES.some(([cle]) => cle === choisie) ? choisie : PAR_DEFAUT;
  const mention = interaction.options.getRole('mention');
  await interaction.showModal(Embed.formulaire(`annonce:${salon.id}:${mention ? mention.id : '0'}:${motif}`, 'Nouvelle annonce'));
}

/* ═══════════ Le formulaire envoyé : « annonce:<salon>:<rôle>:<bannière> » ═══════════ */
async function formulaireEnvoye(interaction, [salonId, roleId, choisie]) {
  if (horsServeur(interaction)) return;
  await patienterEnPrive(interaction);
  const salon = interaction.guild.channels.cache.get(salonId);
  if (!salon?.isTextBased?.()) {
    await refuser(interaction, "Ce salon n'existe plus.");
    return;
  }
  const probleme = Embed.controle(interaction, salon);
  if (probleme) {
    await refuser(interaction, probleme);
    return;
  }
  const { reglages } = interaction;
  const { embed, boutons, erreur } = Embed.encart((id) => interaction.fields.getTextInputValue(id) || '', { reglages });
  if (erreur) {
    await refuser(interaction, erreur);
    return;
  }
  const motif = BANNIERES.some(([cle]) => cle === choisie) ? choisie : PAR_DEFAUT;
  const { prevenir, note } = Embed.mention(interaction, salon, roleId);
  try {
    const message = await Habillage.envoyer(salon, { embeds: [embed], components: Embed.rangeeDe(boutons), ...prevenir }, { reglages, motif });
    // Pourquoi l'annonce est partie sans sa bannière, quand c'est le cas
    const sansBanniere = Habillage.mode(reglages) !== 'tout'
      ? 'Sans bannière : elles sont coupées sur ce serveur. Pour les remettre : `/poulpi` (réglage « Images des encarts »).'
      : Habillage.manque(reglages, salon);
    await direEnPrive(interaction, `${E('ok')} Annonce publiée : ${message.url}${note}${sansBanniere ? `\n${sansBanniere}` : ''}\nPour la changer : clic droit dessus > Applications > Modifier l'embed.`);
  } catch (e) {
    await refuser(interaction, expliquer(e, "L'annonce n'a pas pu être publiée."));
  }
}

module.exports = {
  // Plus de commande « / » : tout se pose et se règle depuis /poulpi
  commandes: [],
  execute,
  composants: { annonce: formulaireEnvoye },
  BANNIERES,
};
