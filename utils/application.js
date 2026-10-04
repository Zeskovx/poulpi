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
//  à la main sur le portail reste la tienne.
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
  PermissionFlagsBits.SendPolls,
  // Pour le salon piège (/trap) : bannir, supprimer le message, marquer le sujet du salon
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.ManageChannels,
].filter(Boolean);

/**
 * Complète la fiche de l'application.
 * @param {import('discord.js').Client} client
 * @returns {Promise<{ modifie: string[], public: boolean }>}
 */
async function preparer(client, permissions = PERMISSIONS) {
  const route = typeof Routes.currentApplication === 'function' ? Routes.currentApplication() : '/applications/@me';
  const fiche = await client.rest.get(route);
  const corps = {};
  const modifie = [];

  if (!fiche.description && config.profil.description) {
    corps.description = config.profil.description;
    modifie.push('description');
  }
  if (!(fiche.tags || []).length && config.profil.tags.length) {
    corps.tags = config.profil.tags;
    modifie.push('mots-clés');
  }
  // L'ajout à un serveur (« 0 ») : les deux portées et les permissions du bot.
  // Les autres réglages d'installation, s'il y en a, sont laissés tels quels.
  const installation = fiche.integration_types_config || {};
  if (!installation['0']?.oauth2_install_params) {
    corps.integration_types_config = {
      ...installation,
      0: { oauth2_install_params: { scopes: PORTEES, permissions: String(new PermissionsBitField(permissions).bitfield) } },
    };
    modifie.push("bouton d'ajout");
  }

  if (modifie.length) await client.rest.patch(route, { body: corps });
  return { modifie, public: fiche.bot_public !== false };
}

module.exports = { preparer, PORTEES, PERMISSIONS };
