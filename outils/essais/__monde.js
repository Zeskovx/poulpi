/* Un faux serveur Discord pour les essais : rôles, membres, salons, messages, réactions,
   bannissements, et de fausses interactions qui notent tout ce que le bot leur répond.
   Fichier d'essai : il ne part pas sur l'hébergeur. */

import * as F from './__faux-discord.js';

const P = F.PermissionFlagsBits;
let compteur = 1700000000000000000n;
const identifiant = () => String(compteur++);
const QUATORZE_JOURS = 14 * 86400000;

/**
 * Une rangée telle que le bot la relit dans un message : ses composants se lisent
 * comme ceux du vrai discord.js (customId, minValues…), et la rangée se renvoie telle
 * quelle dans un message (toJSON rend la forme envoyée), comme la vraie.
 */
function rangeeRecue(envoyee) {
  const brut = JSON.parse(JSON.stringify(envoyee));
  return {
    type: 1,
    components: brut.components.map((c) => ({
      type: c.type, customId: c.custom_id, label: c.label, style: c.style, url: c.url, emoji: c.emoji, disabled: Boolean(c.disabled),
      options: c.options, placeholder: c.placeholder, minValues: c.min_values, maxValues: c.max_values,
    })),
    toJSON: () => JSON.parse(JSON.stringify(brut)),
  };
}

/** Un message tel que le bot le reçoit de Discord, fabriqué à partir de ce qu'il a envoyé */
function recu(envoye) {
  return {
    content: envoye.content || '',
    embeds: envoye.embeds.map((e) => JSON.parse(JSON.stringify(e))),
    components: envoye.components.map(rangeeRecue),
  };
}

export function creerMonde(client) {
  const journal = []; // tout ce que le bot fait sur le serveur
  const bannis = [];
  const membres = new Map();
  const guild = {
    id: '1400000000000000000', name: "Serveur d'essai", ownerId: 'proprio',
    memberCount: 1234, createdTimestamp: Date.UTC(2024, 0, 15), premiumSubscriptionCount: 7, premiumTier: 1,
    roles: { cache: new F.Collection(), get everyone() { return guild.roles.cache.get(guild.id); } },
    channels: { cache: new F.Collection() }, voiceStates: { cache: new F.Collection() },
    emojis: { cache: new F.Collection([['1', {}], ['2', {}], ['3', {}]]) },
    members: {
      me: null,
      fetch: async (id) => { const m = membres.get(id); if (!m) throw Object.assign(new Error('Unknown Member'), { code: 10007 }); return m; },
      ban: async (id, options) => { bannis.push({ id, ...options }); journal.push(['ban', id, options]); },
    },
    iconURL: (o = {}) => `https://cdn.discordapp.com/icons/1400000000000000000/abc.${o.extension || 'webp'}?size=${o.size || 128}`,
    bannerURL: () => null, splashURL: () => null,
  };
  client.guilds.cache.set(guild.id, guild);

  function role(nom, position, permissions = 0n, plus = {}) {
    const r = {
      id: plus.id || identifiant(), name: nom, position, guild, managed: Boolean(plus.managed), mentionable: Boolean(plus.mentionable),
      permissions: new F.PermissionsBitField(permissions),
      get editable() { const moi = guild.members.me; return !this.managed && moi.permissions.has(P.ManageRoles) && moi.roles.highest.position > this.position; },
      comparePositionTo(autre) { return this.position - autre.position; },
      toString() { return `<@&${this.id}>`; },
    };
    guild.roles.cache.set(r.id, r);
    return r;
  }
  const everyone = role('@everyone', 0, P.ViewChannel | P.SendMessages | P.SendPolls | P.ReadMessageHistory, { id: guild.id });

  function membre(id, nom, roles = [], plus = {}) {
    const ids = new Set(roles.map((r) => r.id));
    const m = {
      id, guild, client, displayName: plus.surnom || nom, joinedTimestamp: plus.arrivee ?? Date.UTC(2025, 5, 1),
      user: {
        id, client, username: nom.toLowerCase(), globalName: nom, bot: Boolean(plus.bot), avatar: plus.avatar || 'abc', createdTimestamp: Date.UTC(2020, 2, 10),
        displayAvatarURL: (o = {}) => `https://cdn.discordapp.com/avatars/${id}/${plus.avatar || 'abc'}.${o.extension || (String(plus.avatar).startsWith('a_') && !o.forceStatic ? 'gif' : 'webp')}?size=${o.size || 128}`,
        toString() { return `<@${id}>`; },
      },
      avatarURL: (o = {}) => (plus.avatarServeur ? `https://cdn.discordapp.com/guilds/1/users/${id}/avatars/${plus.avatarServeur}.webp?size=${o.size || 128}` : null),
      voice: { channelId: null },
      roles: {
        get cache() { const c = new F.Collection(); for (const r of guild.roles.cache.values()) if (ids.has(r.id) || r.id === guild.id) c.set(r.id, r); return c; },
        get highest() { return [...this.cache.values()].sort((a, b) => b.position - a.position)[0]; },
        add: async (roleId, raison) => { if (plus.refuse) throw Object.assign(new Error('Missing Permissions'), { code: 50013 }); ids.add(roleId); journal.push(['role+', id, roleId, raison]); },
        remove: async (roleId, raison) => { ids.delete(roleId); journal.push(['role-', id, roleId, raison]); },
      },
      get permissions() { return new F.PermissionsBitField(id === guild.ownerId ? P.Administrator : [...this.roles.cache.values()].reduce((s, r) => s | r.permissions.bitfield, 0n)); },
      // Bannissable : le bot en a le droit, et son rôle est plus haut que celui du membre
      get bannable() { const moi = guild.members.me; return id !== guild.ownerId && id !== moi.id && moi.permissions.has(P.BanMembers) && moi.roles.highest.position > this.roles.highest.position; },
      toString() { return `<@${id}>`; },
    };
    membres.set(id, m);
    return m;
  }

  function salon(nom, plus = {}) {
    const messages = new Map();
    const s = {
      id: identifiant(), name: nom, guild, client, type: plus.type ?? 0, topic: plus.sujet ?? null, sujets: [],
      verrou: false, rateLimitPerUser: 0,
      isThread: () => Boolean(plus.fil), isTextBased: () => plus.texte !== false,
      // Les droits d'un salon : ceux du serveur, moins ce que ce salon retire. Verrouillé,
      // @everyone n'y écrit plus (un administrateur, si). `x` est un membre ou un rôle.
      permissionsFor: (x) => {
        let bits = x.permissions.bitfield;
        if (!x.permissions.has(P.Administrator)) {
          bits &= ~(plus.retire?.(x) ?? 0n);
          if (s.verrou) bits &= ~P.SendMessages;
        }
        return new F.PermissionsBitField(bits);
      },
      permissionOverwrites: {
        edit: async (cible, permissions, options = {}) => {
          if (plus.permissionsFigees) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
          if (cible.id === guild.id && 'SendMessages' in permissions) s.verrou = permissions.SendMessages === false;
          journal.push(['permissions', s.id, cible.id, permissions, options.reason]);
        },
      },
      setRateLimitPerUser: async (secondes, raison) => { s.rateLimitPerUser = secondes; journal.push(['lent', s.id, secondes, raison]); return s; },
      messages: {
        // Un message par son identifiant, ou les derniers ({ limit }), du plus récent au plus ancien
        fetch: async (demande) => {
          if (demande && typeof demande === 'object') {
            const c = new F.Collection();
            for (const m of [...messages.values()].reverse().slice(0, demande.limit ?? 50)) c.set(m.id, m);
            return c;
          }
          const m = messages.get(demande);
          if (!m) throw Object.assign(new Error('Unknown Message'), { code: 10008 });
          return m;
        },
      },
      // Suppression en bloc : un nombre (les derniers) ou une liste ; les messages de plus de 14 jours sont laissés
      bulkDelete: async (quoi, sansLesVieux) => {
        const vises = typeof quoi === 'number' ? [...messages.values()].reverse().slice(0, quoi) : [...quoi];
        const supprimes = new F.Collection();
        for (const m of vises) {
          if (sansLesVieux && Date.now() - m.createdAt.getTime() > QUATORZE_JOURS) continue;
          m.supprime = true; messages.delete(m.id); supprimes.set(m.id, m);
        }
        journal.push(['purge', s.id, supprimes.size]);
        return supprimes;
      },
      send: async (charge) => { if (plus.muet) throw Object.assign(new Error('Missing Permissions'), { code: 50013 }); return poster(s, client.user.id, F.validerMessage(charge)); },
      setTopic: async (texte, raison) => {
        if (texte.length > 1024) throw new Error('sujet trop long');
        if (plus.sujetLent) return new Promise(() => {}); // Discord fait patienter : la promesse n'aboutit pas
        s.topic = texte; s.sujets.push(texte); journal.push(['sujet', s.id, texte, raison]);
        return s;
      },
      // Les fils du salon : un ticket en ouvre un (privé), et la liste des fils actifs se relit
      fils: [],
      threads: {
        create: async (o) => {
          if (!(typeof o.name === 'string' && [...o.name].length >= 1 && [...o.name].length <= 100)) throw new Error('nom de fil refusé');
          if (![11, 12].includes(o.type ?? 11)) throw new Error('type de fil inconnu');
          if (o.type === 12 && s.type !== 0) throw Object.assign(new Error('Cannot create private thread here'), { code: 50024 });
          const f = salon(o.name, { fil: true, type: o.type ?? 11, retire: plus.retire });
          Object.assign(f, {
            parentId: s.id, locked: false, archived: false, creation: o, membresAjoutes: [],
            members: { add: async (id) => { f.membresAjoutes.push(id); } },
            setLocked: async (v, raison) => { f.locked = v; journal.push(['fil-verrou', f.id, v, raison]); return f; },
            setArchived: async (v, raison) => { f.archived = v; journal.push(['fil-archive', f.id, v, raison]); return f; },
          });
          s.fils.push(f);
          journal.push(['fil', s.id, f.id, o]);
          return f;
        },
        fetchActive: async () => { const c = new F.Collection(); for (const f of s.fils) if (!f.archived) c.set(f.id, f); return { threads: c }; },
      },
      toString() { return `<#${this.id}>`; },
      _messages: messages,
    };
    // Un salon vocal ou un fil : pas de suppression en bloc, de permissions propres ni de fils dans ces essais
    if (plus.texte === false) { delete s.bulkDelete; delete s.setRateLimitPerUser; delete s.threads; }
    if (plus.fil) { delete s.permissionOverwrites; delete s.threads; }
    guild.channels.cache.set(s.id, s);
    client.channels.cache.set(s.id, s);
    return s;
  }

  /** Pose un message dans un salon (du bot, ou de quelqu'un d'autre) */
  function poster(s, auteurId, envoye, plus = {}) {
    const m = {
      id: identifiant(), channelId: s.id, channel: s, guild, guildId: guild.id, client,
      author: plus.auteur || { id: auteurId, username: 'auteur', globalName: 'Auteur', bot: auteurId === client.user.id, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' },
      member: plus.membre || null, createdAt: plus.date || new Date(Date.now() - 3600000),
      webhookId: plus.webhook || null, system: Boolean(plus.systeme), supprime: false,
      mentions: { users: new F.Collection(), members: new F.Collection() },
      reactions: { cache: new F.Collection() },
      ...recu({ embeds: [], components: [], ...envoye }),
      envois: [],
      get url() { return `https://discord.com/channels/${guild.id}/${s.id}/${this.id}`; },
      edit: async (charge) => {
        // Ce qui n'est pas donné reste tel quel ; une rangée déjà reçue se renvoie par son toJSON
        const v = F.validerMessage({ content: m.content || undefined, embeds: m.embeds, components: m.components, ...charge });
        const neuf = recu(v);
        if (charge.content !== undefined) m.content = neuf.content;
        if (charge.embeds) m.embeds = neuf.embeds;
        if (charge.components) m.components = neuf.components;
        journal.push(['edit', m.id, v]);
        return m;
      },
      delete: async () => { m.supprime = true; s._messages.delete(m.id); journal.push(['delete', m.id]); },
      reply: async (charge) => { if (plus.sansReponse) throw Object.assign(new Error('Cannot reply'), { code: 160002 }); const v = F.validerMessage(charge); m.envois.push(v); journal.push(['reply', m.id, v]); return poster(s, client.user.id, v); },
      // Un fil sous un message (les présentations)
      startThread: async (o) => {
        if (!s.permissionsFor(guild.members.me).has(P.CreatePublicThreads)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (!(typeof o.name === 'string' && [...o.name].length >= 1 && [...o.name].length <= 100)) throw new Error('nom de fil refusé');
        m.fil = o; journal.push(['fil-message', m.id, o]);
        // Comme dans le vrai discord.js : le fil d'un message se retrouve par message.thread, et le bot y écrit
        m.thread = salon(o.name, { fil: true, type: 11 });
        return m.thread;
      },
      react: async (emoji) => { reagir(m, emoji, [{ id: client.user.id, bot: true }]); journal.push(['react', m.id, emoji]); },
    };
    s._messages.set(m.id, m);
    if (auteurId === client.user.id) journal.push(['send', s.id, envoye, m.id]);
    return m;
  }

  /** Ajoute des réactions à un message : `personnes` = [{ id, bot }] */
  function reagir(m, emoji, personnes) {
    const existante = m.reactions.cache.get(emoji);
    const tous = [...(existante ? existante._tous : []), ...personnes];
    m.reactions.cache.set(emoji, {
      // « me » : le bot a-t-il lui-même mis cette réaction ?
      emoji: { name: emoji }, count: tous.length, _tous: tous, me: tous.some((u) => u.id === client.user.id),
      users: { fetch: async ({ limit = 100, after } = {}) => {
        const tries = [...tous].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
        const debut = after ? tries.findIndex((u) => BigInt(u.id) > BigInt(after)) : 0;
        const page = debut < 0 ? [] : tries.slice(debut, debut + limit);
        const c = new F.Collection();
        for (const u of page) c.set(u.id, u);
        return c;
      } },
    });
  }

  /** Une fausse interaction : note chaque réponse du bot dans `i.reponses` */
  function interaction({ membre: m, salon: s, type = 1, nom = '', sous = null, options = {}, customId = '', values = [], champs = {}, cible = null, message = null, horsServeur = false, langue = 'fr' }) {
    const i = {
      client, guild: horsServeur ? null : guild, guildId: horsServeur ? null : guild.id, member: horsServeur ? null : m, user: m.user,
      channel: s, channelId: s?.id, commandName: nom, commandType: type, customId, values, message, locale: langue,
      targetMessage: cible, targetUser: cible?.user || null, targetMember: cible?.user ? cible : null,
      component: message ? message.components.flatMap((r) => r.components).find((c) => c.customId === customId) : null,
      memberPermissions: horsServeur ? null : (s ? s.permissionsFor(m) : m.permissions),
      appPermissions: horsServeur ? null : (s ? s.permissionsFor(guild.members.me) : guild.members.me.permissions),
      replied: false, deferred: false, reponses: [],
      inCachedGuild: () => !horsServeur,
      isChatInputCommand: () => type === 1 && !customId && !Object.keys(champs).length && Boolean(nom),
      isContextMenuCommand: () => (type === 2 || type === 3) && Boolean(nom),
      isMessageComponent: () => Boolean(customId) && Boolean(message),
      isModalSubmit: () => Boolean(customId) && !message,
      options: {
        getSubcommand: () => sous,
        getString: (n) => (options[n] === undefined ? null : String(options[n])),
        getInteger: (n) => options[n] ?? null, getBoolean: (n) => options[n] ?? null,
        getRole: (n) => options[n] ?? null, getChannel: (n) => options[n] ?? null,
        getUser: (n) => (options[n] ? options[n].user : null), getMember: (n) => options[n] ?? null,
      },
      fields: { getTextInputValue: (n) => champs[n] ?? '' },
      reply: async (charge) => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); i.replied = true; i.reponses.push({ sorte: 'reply', charge: F.validerMessage(charge), prive: Boolean((charge.flags || 0) & 64) }); },
      deferReply: async (o = {}) => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); i.deferred = true; i.attentePrivee = Boolean(o.ephemeral) || Boolean((o.flags || 0) & 64); i.reponses.push({ sorte: 'deferReply', options: o }); },
      deferUpdate: async () => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); i.deferred = true; i.reponses.push({ sorte: 'deferUpdate' }); },
      // Le message cliqué est remplacé : il est vérifié comme un envoi, puis vraiment changé
      update: async (charge) => {
        if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied');
        i.replied = true;
        const v = F.validerMessage({ content: message?.content || undefined, embeds: message?.embeds, components: message?.components, ...charge });
        i.reponses.push({ sorte: 'update', charge: v });
        if (message) {
          const neuf = recu(v);
          if (charge.content !== undefined) message.content = neuf.content;
          if (charge.embeds) message.embeds = neuf.embeds;
          if (charge.components) message.components = neuf.components;
        }
      },
      editReply: async (charge) => { if (!i.replied && !i.deferred) throw new Error('InteractionNotReplied'); i.replied = true; const v = F.validerMessage({ content: message?.content || undefined, ...charge }); i.reponses.push({ sorte: 'editReply', charge: v, prive: Boolean(i.attentePrivee) }); if (message && i.reponses.some((r) => r.sorte === 'deferUpdate')) { if (charge.content !== undefined) message.content = charge.content; } },
      followUp: async (charge) => { if (!i.replied && !i.deferred) throw new Error('InteractionNotReplied'); i.reponses.push({ sorte: 'followUp', charge: F.validerMessage(charge), prive: Boolean((charge.flags || 0) & 64) }); },
      showModal: async (modal) => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); i.replied = true; i.reponses.push({ sorte: 'showModal', modal: modal.toJSON() }); },
    };
    return i;
  }

  return { journal, bannis, guild, everyone, role, membre, salon, poster, reagir, interaction, membres };
}

/** Le dernier texte dit à l'utilisateur par une interaction */
export const dernierTexte = (i) => { const r = [...i.reponses].reverse().find((x) => x.charge); return r ? (r.charge.content || '') : ''; };
/** La dernière réponse portant un message */
export const derniere = (i) => [...i.reponses].reverse().find((x) => x.charge) || null;
