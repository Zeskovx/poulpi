// ─────────────────────────────────────────────────────────────
//  application.js — la fiche publique du bot, réglée par le bot
//
//  Pour qu'un bot soit « public », il lui faut une description, des
//  mots-clés, et de quoi être ajouté d'un clic depuis son profil (le
//  bouton « Ajouter l'application » de Discord). Au démarrage, le bot
//  complète lui-même ce qui manque sur sa fiche : rien à régler à la main
//  sur le portail des développeurs.
//
//  Il ne remplace JAMAIS ce qui est déjà rempli : une description écrite
//  à la main sur le portail reste la tienne. Seule exception : un bouton
//  d'ajout qui n'amènerait pas le bot dans le serveur (réglage d'origine
//  d'une application neuve) est complété.
//
//  Deux réglages ne peuvent pas être changés par le bot, seulement
//  vérifiés : « Public Bot » (allumé d'office sur une application neuve)
//  et le jeton.
// ─────────────────────────────────────────────────────────────

const { Routes, PermissionsBitField, PermissionFlagsBits } = require('discord.js');
const config = require('../config');

const PORTEES = ['bot', 'applications.commands'];

/** Les permissions que le bot demande quand on l'ajoute : celles dont ses commandes se servent */
const PERMISSIONS = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.SendMessagesInThreads,
  PermissionFlagsBits.EmbedLinks,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.AddReactions,
  PermissionFlagsBits.UseExternalEmojis,
  PermissionFlagsBits.ManageRoles,
  // Pour les tickets et les partenariats (un salon privé par demande), /clear, et le salon piège
  // (supprimer le message, marquer le sujet du salon)
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageMessages,
  // Pour la modération : /timeout, /kick, /ban (et le salon piège, qui bannit)
  PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.BanMembers,
  // Pour /emoji-ajouter (selon la version de discord.js, la permission porte l'un ou l'autre nom)
  PermissionFlagsBits.CreateGuildExpressions,
  PermissionFlagsBits.ManageGuildExpressions ?? PermissionFlagsBits.ManageEmojisAndStickers,
  // Pour les présentations et les suggestions (un fil sous chaque fiche, sous chaque idée),
  // et pour fermer les tickets des anciens panneaux, qui étaient des fils privés
  PermissionFlagsBits.CreatePublicThreads,
  PermissionFlagsBits.ManageThreads,
].filter(Boolean);

/**
 * Complète la fiche de l'application.
 * @param {import('discord.js').Client} client
 * @returns {Promise<{ modifie: string[], refus: string[], public: boolean }>}
 *   `refus` : les réglages que Discord a refusés, avec sa raison
 */
async function preparer(client, permissions = PERMISSIONS) {
  const route = typeof Routes.currentApplication === 'function' ? Routes.currentApplication() : '/applications/@me';
  const fiche = await client.rest.get(route);
  const modifie = [];
  const refus = [];
  // Chaque réglage part seul : si Discord en refuse un, les autres passent quand même
  const poser = async (nom, corps) => {
    try {
      await client.rest.patch(route, { body: corps });
      modifie.push(nom);
    } catch (e) {
      refus.push(`${nom} (${e.message})`);
    }
  };

  if (!fiche.description && config.profil.description) await poser('description', { description: config.profil.description });
  if (!(fiche.tags || []).length && config.profil.tags.length) await poser('mots-clés', { tags: config.profil.tags });

  // L'ajout à un serveur (« 0 ») doit amener le bot lui-même (portée « bot ») avec ses
  // permissions. Une application neuve ne propose que ses commandes : sans le bot dans le
  // serveur, elles ne marcheraient pas. Un réglage qui a déjà la portée « bot » est gardé
  // tel quel, comme les autres façons d'installer.
  const installation = fiche.integration_types_config || {};
  const actuel = installation['0']?.oauth2_install_params;
  if (!(actuel?.scopes || []).includes('bot')) {
    await poser("bouton d'ajout", {
      integration_types_config: {
        ...installation,
        0: { oauth2_install_params: { scopes: PORTEES, permissions: String(new PermissionsBitField(permissions).bitfield) } },
      },
    });
  }

  return { modifie, refus, public: fiche.bot_public !== false };
}

module.exports = { preparer, PORTEES, PERMISSIONS };
