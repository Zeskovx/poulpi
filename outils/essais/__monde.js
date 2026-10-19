/* Un faux serveur Discord pour les essais : rôles, membres, salons, catégories, messages,
   réactions, bannissements, salons privés, et de fausses interactions qui notent tout ce que
   le bot leur répond. Fichier d'essai : il ne part pas sur l'hébergeur. */

import * as F from './__faux-discord.js';

const P = F.PermissionFlagsBits;
let compteur = 1700000000000000000n;
const identifiant = () => String(compteur++);
const QUATORZE_JOURS = 14 * 86400000;
const bits = (liste) => F.PermissionsBitField.resoudre(liste || []);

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

/** L'adresse que Discord donne à une image jointe : c'est elle qu'on relit ensuite dans l'encart, plus « attachment://… » */
const adresseJointe = (nom) => `https://cdn.discordapp.com/attachments/1300000000000000000/${identifiant()}/${nom}?ex=6718a1&is=67174f&hm=0abc`;
const estUneJointe = (adresse) => typeof adresse === 'string' && adresse.startsWith('https://cdn.discordapp.com/attachments/');
const nomDeLaJointe = (adresse) => adresse.split('?')[0].split('/').pop();

/**
 * Les encarts tels que Discord les garde : une image écrite « attachment://nom » doit être
 * jointe au message (sinon Discord la refuse), et son adresse devient celle de la pièce jointe.
 * `disponibles` : les noms des fichiers joints. Rend aussi les fichiers qu'aucun encart ne
 * montre : Discord les affiche alors en vrac, hors des encarts.
 */
function jointes(encarts, disponibles) {
  const montres = new Set();
  const embeds = encarts.map((e) => {
    const copie = JSON.parse(JSON.stringify(e));
    for (const cle of ['image', 'thumbnail']) {
      const adresse = copie[cle]?.url;
      if (typeof adresse !== 'string' || !adresse.startsWith('attachment://')) continue;
      const nom = adresse.slice('attachment://'.length);
      if (!disponibles.includes(nom)) throw new Error(`[faux Discord] un encart montre « ${nom} », qui n'est pas joint au message`);
      montres.add(nom);
      copie[cle].url = adresseJointe(nom);
    }
    return copie;
  });
  return { embeds, enVrac: disponibles.filter((nom) => !montres.has(nom)) };
}

/** Un message tel que le bot le reçoit de Discord, fabriqué à partir de ce qu'il a envoyé */
function recu(envoye) {
  const fichiers = (envoye.files || []).map((f) => f.name);
  const { embeds, enVrac } = jointes(envoye.embeds, fichiers);
  return {
    content: envoye.content || '',
    embeds,
    components: envoye.components.map(rangeeRecue),
    fichiers, // tout ce qui est joint au message
    enVrac, // ce qui s'affiche hors des encarts
  };
}

/**
 * Un message modifié, tel que Discord le garde. Comme le vrai :
 *   · sans `files` ni `attachments`, les pièces jointes d'avant restent ; un encart renvoyé avec
 *     l'ADRESSE d'une image jointe (relue dans le message) ne la « tient » plus : elle sort de
 *     l'encart et s'affiche en vrac, une seconde fois ;
 *   · avec `attachments: []` (ou des `files` seuls), celles d'avant sont retirées : un encart
 *     qui pointe encore vers l'une d'elles montrerait une image cassée.
 */
function modifie(ancien, charge, v) {
  const gardees = charge.attachments === undefined && !charge.files ? ancien.fichiers || [] : [];
  const fichiers = [...gardees, ...(v.files || []).map((f) => f.name)];
  // Les encarts ne sont pas touchés : ils gardent leurs images comme elles étaient
  if (!charge.embeds) return { content: v.content || '', embeds: ancien.embeds, components: v.components.map(rangeeRecue), fichiers, enVrac: ancien.enVrac || [] };
  for (const e of v.embeds) {
    for (const cle of ['image', 'thumbnail']) {
      const adresse = e[cle]?.url;
      if (!estUneJointe(adresse) || !(ancien.fichiers || []).includes(nomDeLaJointe(adresse))) continue;
      if (!gardees.length) throw new Error(`[faux Discord] l'encart modifié montre encore « ${nomDeLaJointe(adresse)} », retirée du message`);
    }
  }
  const { embeds, enVrac } = jointes(v.embeds, fichiers);
  return { content: v.content || '', embeds, components: v.components.map(rangeeRecue), fichiers, enVrac };
}

export function creerMonde(client) {
  const journal = []; // tout ce que le bot fait sur le serveur
  const bannis = [];
  const membres = new Map();
  const reglages = { emojisPleins: false, creationRefusee: null };
  const guild = {
    id: '1400000000000000000', name: "Serveur d'essai", ownerId: 'proprio', available: true, client,
    memberCount: 1234, createdTimestamp: Date.UTC(2024, 0, 15), premiumSubscriptionCount: 7, premiumTier: 1,
    roles: {
      cache: new F.Collection(),
      get everyone() { return guild.roles.cache.get(guild.id); },
      // Un rôle créé par le bot : Discord exige « Gérer les rôles », ne laisse donner que des
      // permissions que le bot a lui-même, et pose le nouveau rôle tout en bas de la liste
      create: async (o = {}) => {
        const moi = guild.members.me;
        if (!moi.permissions.has(P.ManageRoles)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (!(typeof o.name === 'string' && [...o.name].length >= 1 && [...o.name].length <= 100)) throw new Error('nom de rôle refusé');
        if (o.color !== undefined && !(Number.isInteger(o.color) && o.color >= 0 && o.color <= 0xffffff)) throw new Error('couleur de rôle refusée');
        const donnees = bits(o.permissions);
        if (!moi.permissions.has(P.Administrator) && (donnees & ~moi.permissions.bitfield) !== 0n) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        const r = role(o.name, 1, donnees, { mentionable: o.mentionable });
        r.color = o.color ?? 0; r.hoist = Boolean(o.hoist); r.creation = o;
        journal.push(['role-cree', r.id, o]);
        return r;
      },
      get everyone() { return guild.roles.cache.get(guild.id); },
      // L'ordre des rôles : le bot ne déplace que des rôles sous son rôle le plus haut, et les laisse dessous
      setPositions: async (liste) => {
        const moi = guild.members.me;
        const sommet = moi.roles.highest.position;
        if (!moi.permissions.has(P.ManageRoles)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        for (const { role: id, position } of liste) {
          const r = guild.roles.cache.get(id);
          if (!r || !Number.isInteger(position) || position < 1) throw new Error('ordre de rôles mal écrit');
          if (r.position >= sommet || position >= sommet) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        }
        for (const { role: id, position } of liste) guild.roles.cache.get(id).position = position;
        journal.push(['roles-ordre', liste]);
      },
    },
    channels: {
      cache: new F.Collection(),
      // Un salon créé par le bot (un ticket) : Discord exige « Gérer les salons », et ne laisse
      // donner dans le salon que des permissions que le bot a lui-même
      create: async (o) => {
        const moi = guild.members.me;
        if (!moi.permissions.has(P.ManageChannels)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (reglages.creationRefusee) throw Object.assign(new Error('refus'), { code: reglages.creationRefusee });
        if (!(typeof o.name === 'string' && [...o.name].length >= 1 && [...o.name].length <= 100)) throw new Error('nom de salon refusé');
        if (o.topic !== undefined && !(typeof o.topic === 'string' && [...o.topic].length <= 1024)) throw new Error('sujet de salon refusé');
        if (o.parent !== undefined && guild.channels.cache.get(o.parent)?.type !== 4) throw Object.assign(new Error('catégorie inconnue'), { code: 50035 });
        for (const acces of o.permissionOverwrites || []) {
          if (!(typeof acces.id === 'string' && (acces.type === 0 || acces.type === 1))) throw new Error('permission de salon mal écrite : il faut un identifiant et un type');
          const donnees = bits(acces.allow) | bits(acces.deny);
          if (!moi.permissions.has(P.Administrator) && (donnees & ~moi.permissions.bitfield) !== 0n) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        }
        const s = salon(o.name, { type: o.type ?? 0, sujet: o.topic ?? null });
        s.parentId = o.parent ?? null;
        s.overwrites = (o.permissionOverwrites || []).map((acces) => ({ id: acces.id, type: acces.type, allow: bits(acces.allow), deny: bits(acces.deny) }));
        s.creation = o;
        journal.push(['salon+', s.id, o]);
        return s;
      },
      // L'ordre des salons, donné d'un coup
      setPositions: async (liste) => {
        if (!guild.members.me.permissions.has(P.ManageChannels)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        for (const { channel, position } of liste) {
          const s = guild.channels.cache.get(channel);
          if (!s || !Number.isInteger(position)) throw new Error('ordre de salons mal écrit');
          s.rawPosition = position;
        }
        journal.push(['ordre', liste]);
      },
    },
    // La sécurité du serveur : le niveau de vérification, le filtre des images, les règles d'AutoMod
    verificationLevel: 0,
    explicitContentFilter: 0,
    safetyAlertsChannelId: null,
    setVerificationLevel: async (n) => { if (![0, 1, 2, 3, 4].includes(n)) throw new Error('niveau de vérification inconnu'); guild.verificationLevel = n; journal.push(['verification', n]); return guild; },
    setExplicitContentFilter: async (n) => { if (![0, 1, 2].includes(n)) throw new Error('filtre inconnu'); guild.explicitContentFilter = n; journal.push(['filtre', n]); return guild; },
    setSafetyAlertsChannel: async (salonChoisi) => { guild.safetyAlertsChannelId = salonChoisi.id; return guild; },
    autoModerationRules: {
      cache: new F.Collection(),
      fetch: async () => guild.autoModerationRules.cache,
      create: async (o) => {
        if (!guild.members.me.permissions.has(P.ManageGuild)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        const regles = [...guild.autoModerationRules.cache.values()];
        if (!(typeof o.name === 'string' && [...o.name].length >= 1 && [...o.name].length <= 100)) throw new Error('nom de règle refusé');
        if (![1, 3, 4, 5].includes(o.triggerType) || o.eventType !== 1) throw new Error('règle mal écrite');
        // Une seule règle de spam, de listes et de mentions ; six de mots-clés
        if (regles.filter((x) => x.triggerType === o.triggerType).length >= (o.triggerType === 1 ? 6 : 1)) throw Object.assign(new Error('Maximum number of rules of this type reached'), { code: 50035 });
        if (!o.actions?.length || o.actions.some((a) => ![1, 2].includes(a.type) || (a.type === 2 && !guild.channels.cache.has(a.metadata?.channel)) || [...(a.metadata?.customMessage || '')].length > 150)) throw new Error('action de règle refusée');
        if ((o.triggerMetadata?.keywordFilter || []).some((mot) => [...mot].length < 1 || [...mot].length > 60)) throw new Error('mot-clé refusé');
        if ((o.exemptRoles || []).some((id) => !guild.roles.cache.has(id))) throw new Error('rôle dispensé inconnu');
        const regle = { id: identifiant(), ...o };
        regle.edit = async (m) => { const { triggerType, ...reste } = m; if (triggerType !== undefined) throw new Error('le déclencheur ne se change pas'); Object.assign(regle, reste); journal.push(['automod~', regle.id]); return regle; };
        guild.autoModerationRules.cache.set(regle.id, regle);
        journal.push(['automod+', regle.id, o.name]);
        return regle;
      },
    },
    voiceStates: { cache: new F.Collection() },
    emojis: {
      cache: new F.Collection([['1', {}], ['2', {}], ['3', {}]]),
      create: async ({ attachment, name, reason }) => {
        if (reglages.emojisPleins) throw Object.assign(new Error('Maximum number of emojis reached'), { code: 30008 });
        if (!/^[A-Za-z0-9_]{2,32}$/.test(String(name))) throw Object.assign(new Error('Invalid Form Body'), { code: 50035 });
        if (typeof attachment !== 'string' || !attachment.startsWith('https://')) throw new Error('image d\'émoji refusée');
        const e = { id: identifiant(), name, toString() { return `<:${name}:${this.id}>`; } };
        guild.emojis.cache.set(e.id, e);
        journal.push(['emoji+', e.id, name, attachment, reason]);
        return e;
      },
    },
    members: {
      me: null,
      fetch: async (id) => { const m = membres.get(id); if (!m) throw Object.assign(new Error('Unknown Member'), { code: 10007 }); return m; },
      // La recherche par pseudo : ceux dont le pseudo ou le surnom commence par ce qui est écrit
      search: async ({ query, limit = 1 }) => {
        const q = String(query).toLowerCase();
        const c = new F.Collection();
        for (const m of membres.values()) {
          if (c.size >= limit) break;
          if ([m.user.username, m.displayName].some((nom) => String(nom).toLowerCase().startsWith(q))) c.set(m.id, m);
        }
        return c;
      },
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
      setPermissions: async (bits) => {
        if (!guild.members.me.permissions.has(P.ManageRoles)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        r.permissions = new F.PermissionsBitField(bits);
        journal.push(['role-permissions', r.id]);
        return r;
      },
      // Un rôle se modifie et se supprime seulement s'il est sous le rôle le plus haut du bot
      edit: async (o = {}) => {
        if (!r.editable) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (o.name !== undefined && !(typeof o.name === 'string' && [...o.name].length >= 1 && [...o.name].length <= 100)) throw new Error('nom de rôle refusé');
        if (o.color !== undefined && !(Number.isInteger(o.color) && o.color >= 0 && o.color <= 0xffffff)) throw new Error('couleur de rôle refusée');
        if (o.name !== undefined) r.name = o.name;
        if (o.color !== undefined) r.color = o.color;
        if (o.hoist !== undefined) r.hoist = Boolean(o.hoist);
        journal.push(['role-modifie', r.id, o]);
        return r;
      },
      delete: async (raison) => {
        if (!r.editable) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        guild.roles.cache.delete(r.id);
        journal.push(['role-supprime', r.id, r.name, raison]);
      },
      comparePositionTo(autre) { return this.position - autre.position; },
      toString() { return `<@&${this.id}>`; },
    };
    guild.roles.cache.set(r.id, r);
    return r;
  }
  const everyone = role('@everyone', 0, P.ViewChannel | P.SendMessages | P.ReadMessageHistory, { id: guild.id });

  function membre(id, nom, roles = [], plus = {}) {
    const ids = new Set(roles.map((r) => r.id));
    /** Le bot peut-il agir sur ce membre ? Son rôle doit être plus haut, et il lui faut la permission. */
    const aPortee = (permission) => { const moi = guild.members.me; return id !== guild.ownerId && id !== moi.id && moi.permissions.has(permission) && moi.roles.highest.position > m.roles.highest.position; };
    const m = {
      id, guild, client, displayName: plus.surnom || nom, joinedTimestamp: plus.arrivee ?? Date.UTC(2025, 5, 1),
      user: {
        id, client, username: nom.toLowerCase(), globalName: nom, bot: Boolean(plus.bot), avatar: plus.avatar || 'abc', createdTimestamp: Date.UTC(2020, 2, 10),
        displayAvatarURL: (o = {}) => `https://cdn.discordapp.com/avatars/${id}/${plus.avatar || 'abc'}.${o.extension || (String(plus.avatar).startsWith('a_') && !o.forceStatic ? 'gif' : 'webp')}?size=${o.size || 128}`,
        toString() { return `<@${id}>`; },
      },
      avatarURL: (o = {}) => (plus.avatarServeur ? `https://cdn.discordapp.com/guilds/1/users/${id}/avatars/${plus.avatarServeur}.webp?size=${o.size || 128}` : null),
      displayAvatarURL: (o = {}) => m.avatarURL(o) || m.user.displayAvatarURL(o),
      voice: { channelId: null },
      roles: {
        get cache() { const c = new F.Collection(); for (const r of guild.roles.cache.values()) if (ids.has(r.id) || r.id === guild.id) c.set(r.id, r); return c; },
        get highest() { return [...this.cache.values()].sort((a, b) => b.position - a.position)[0]; },
        // Un rôle, ou plusieurs d'un coup
        add: async (roleId, raison) => { if (plus.refuse) throw Object.assign(new Error('Missing Permissions'), { code: 50013 }); for (const r of [].concat(roleId)) { ids.add(r); journal.push(['role+', id, r, raison]); } },
        remove: async (roleId, raison) => { ids.delete(roleId); journal.push(['role-', id, roleId, raison]); },
      },
      get permissions() { return new F.PermissionsBitField(id === guild.ownerId ? P.Administrator : [...this.roles.cache.values()].reduce((s, r) => s | r.permissions.bitfield, 0n)); },
      get bannable() { return aPortee(P.BanMembers); },
      get kickable() { return aPortee(P.KickMembers); },
      // Discord ne laisse pas exclure temporairement un administrateur
      get moderatable() { return !this.permissions.has(P.Administrator) && aPortee(P.ModerateMembers); },
      exclusion: undefined,
      timeout: async (ms, raison) => {
        if (plus.refuse) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (!(ms === null || (Number.isInteger(ms) && ms > 0 && ms <= 28 * 86400000))) throw new Error('durée d\'exclusion refusée');
        m.exclusion = ms; journal.push(['exclusion', id, ms, raison]);
        return m;
      },
      kick: async (raison) => { if (plus.refuse) throw Object.assign(new Error('Missing Permissions'), { code: 50013 }); journal.push(['kick', id, raison]); membres.delete(id); return m; },
      toString() { return `<@${id}>`; },
    };
    membres.set(id, m);
    return m;
  }

  function salon(nom, plus = {}) {
    const messages = new Map();
    const s = {
      id: identifiant(), name: nom, guild, client, type: plus.type ?? 0, topic: plus.sujet ?? null, sujets: [],
      createdTimestamp: Date.now(),
      parentId: plus.parent ?? null, overwrites: null, supprime: false,
      verrou: false, rateLimitPerUser: 0,
      isThread: () => Boolean(plus.fil), isTextBased: () => plus.texte !== false && (plus.type ?? 0) !== 4,
      // Les droits d'un salon : ceux du serveur, moins ce que ce salon retire, puis ses permissions
      // propres (celles d'un ticket : @everyone ne le voit pas, son auteur et l'équipe si).
      // `x` est un membre ou un rôle. Un administrateur garde tout.
      permissionsFor: (x) => {
        let b = x.permissions.bitfield;
        if (x.permissions.has(P.Administrator)) return new F.PermissionsBitField(b);
        b &= ~(plus.retire?.(x) ?? 0n);
        if (s.verrou) b &= ~P.SendMessages;
        if (s.overwrites) {
          const de = (id) => s.overwrites.find((o) => o.id === id);
          const tous = de(guild.id);
          if (tous) b = (b & ~tous.deny) | tous.allow;
          if (x.roles) {
            let permis = 0n; let interdit = 0n;
            for (const r of x.roles.cache.values()) { const o = r.id !== guild.id && de(r.id); if (o) { permis |= o.allow; interdit |= o.deny; } }
            b = (b & ~interdit) | permis;
            const perso = de(x.id);
            if (perso) b = (b & ~perso.deny) | perso.allow;
          } else if (x.id !== guild.id && de(x.id)) {
            b = (b & ~de(x.id).deny) | de(x.id).allow;
          }
        }
        return new F.PermissionsBitField(b);
      },
      permissionOverwrites: {
        edit: async (cible, permissions, options = {}) => {
          if (plus.permissionsFigees) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
          if (cible.id === guild.id && 'SendMessages' in permissions) s.verrou = permissions.SendMessages === false;
          journal.push(['permissions', s.id, cible.id, permissions, options.reason]);
        },
      },
      setRateLimitPerUser: async (secondes, raison) => { s.rateLimitPerUser = secondes; journal.push(['lent', s.id, secondes, raison]); return s; },
      // Le salon change de catégorie ; « lockPermissions » lui donne les permissions de la catégorie
      setParent: async (categorieId, o = {}) => {
        if (!guild.members.me.permissions.has(P.ManageChannels)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (plus.figeDansSaCategorie) throw Object.assign(new Error('Cannot update a channel required for onboarding'), { code: 350003 });
        const categorie = guild.channels.cache.get(categorieId);
        if (categorie?.type !== 4) throw Object.assign(new Error('catégorie inconnue'), { code: 50035 });
        if ([...guild.channels.cache.values()].filter((x) => x.parentId === categorieId).length >= 50) throw Object.assign(new Error('Maximum number of channels in category reached'), { code: 50035 });
        s.parentId = categorieId;
        if (o.lockPermissions !== false) s.overwrites = categorie.overwrites ? categorie.overwrites.map((x) => ({ ...x })) : null;
        journal.push(['rangement', s.id, categorieId, o.reason]);
        return s;
      },
      setName: async (nom, raison) => {
        if (!guild.members.me.permissions.has(P.ManageChannels)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (!(typeof nom === 'string' && [...nom].length >= 1 && [...nom].length <= 100)) throw new Error('nom de salon refusé');
        s.name = nom; journal.push(['nom', s.id, nom, raison]);
        return s;
      },
      messages: {
        // Un message par son identifiant, ou les derniers ({ limit }), du plus récent au plus ancien ;
        // « before » : ceux d'avant ce message (la page suivante d'un long salon)
        fetch: async (demande) => {
          if (demande && typeof demande === 'object') {
            const c = new F.Collection();
            const tous = [...messages.values()].reverse();
            const depart = demande.before ? tous.findIndex((m) => m.id === demande.before) + 1 : 0;
            for (const m of tous.slice(depart, depart + (demande.limit ?? 50))) c.set(m.id, m);
            return c;
          }
          const m = messages.get(demande);
          if (!m) throw Object.assign(new Error('Unknown Message'), { code: 10008 });
          return m;
        },
        // Supprime un message par son identifiant (un rappel remplacé)
        delete: async (id) => {
          const m = messages.get(id);
          if (!m) throw Object.assign(new Error('Unknown Message'), { code: 10008 });
          await m.delete();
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
      // Le salon est supprimé (un ticket fermé) : il disparaît du serveur
      delete: async (raison) => {
        if (!guild.members.me.permissions.has(P.ManageChannels)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        s.supprime = true; guild.channels.cache.delete(s.id); client.channels.cache.delete(s.id); journal.push(['salon-', s.id, raison]);
      },
      // Les fils du salon (les tickets des anciens panneaux en ouvraient un, privé)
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
    // Un salon vocal, un fil, une catégorie : pas de suppression en bloc, de permissions propres ni de fils dans ces essais
    if (plus.texte === false || s.type === 4) { delete s.bulkDelete; delete s.setRateLimitPerUser; delete s.threads; }
    if (plus.fil) { delete s.permissionOverwrites; delete s.threads; }
    guild.channels.cache.set(s.id, s);
    client.channels.cache.set(s.id, s);
    return s;
  }

  /** Une catégorie (un dossier de salons) */
  const categorie = (nom, plus = {}) => salon(nom, { ...plus, type: 4 });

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
        const neuf = modifie(m, charge, v);
        if (charge.content !== undefined) m.content = neuf.content;
        if (charge.embeds) m.embeds = neuf.embeds;
        if (charge.components) m.components = neuf.components;
        m.fichiers = neuf.fichiers; m.enVrac = neuf.enVrac;
        journal.push(['edit', m.id, v]);
        return m;
      },
      delete: async () => { m.supprime = true; s._messages.delete(m.id); journal.push(['delete', m.id]); },
      reply: async (charge) => { if (plus.sansReponse) throw Object.assign(new Error('Cannot reply'), { code: 160002 }); const v = F.validerMessage(charge); m.envois.push(v); journal.push(['reply', m.id, v]); return poster(s, client.user.id, v); },
      // Un fil sous un message (les présentations, les suggestions)
      startThread: async (o) => {
        if (!s.permissionsFor(guild.members.me).has(P.CreatePublicThreads)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        if (!(typeof o.name === 'string' && [...o.name].length >= 1 && [...o.name].length <= 100)) throw new Error('nom de fil refusé');
        m.fil = o; journal.push(['fil-message', m.id, o]);
        // Comme dans le vrai discord.js : le fil d'un message se retrouve par message.thread, et le bot y écrit
        m.thread = salon(o.name, { fil: true, type: 11 });
        return m.thread;
      },
      react: async (emoji) => {
        if (!s.permissionsFor(guild.members.me).has(P.AddReactions)) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
        reagir(m, emoji, [{ id: client.user.id, bot: true }]); journal.push(['react', m.id, emoji]);
      },
    };
    s._messages.set(m.id, m);
    // Comme le vrai discord.js : le salon retient l'identifiant de son dernier message
    s.lastMessageId = m.id;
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

  /**
   * Une fausse interaction : note chaque réponse du bot dans `i.reponses`.
   * `modal: true` : un formulaire envoyé depuis un message (un bouton d'une fiche) ;
   * `saisie` : le texte en cours de frappe, pour la liste proposée par une commande ;
   * `selection` : ce qui est choisi dans les sélecteurs d'un formulaire récent ({ membre: [membre] }).
   */
  function interaction({ membre: m, salon: s, type = 1, nom = '', sous = null, options = {}, customId = '', values = [], champs = {}, cible = null, message = null, horsServeur = false, langue = 'fr', modal = false, saisie = null, selection = null }) {
    /** Applique au message cliqué ce que le bot vient d'y changer */
    const changer = (charge, v) => {
      if (!message) return;
      const neuf = modifie(message, charge, v);
      if (charge.content !== undefined) message.content = neuf.content;
      if (charge.embeds) message.embeds = neuf.embeds;
      if (charge.components) message.components = neuf.components;
      message.fichiers = neuf.fichiers; message.enVrac = neuf.enVrac;
    };
    const i = {
      // Comme chez Discord : l'identifiant d'une interaction porte l'heure, à la milliseconde
      id: String((BigInt(Date.now() - 1420070400000) << 22n) + (compteur++ % 4096n)),
      client, guild: horsServeur ? null : guild, guildId: horsServeur ? null : guild.id, member: horsServeur ? null : m, user: m.user,
      channel: s, channelId: s?.id, commandName: nom, commandType: type, customId, values, message, locale: langue,
      targetMessage: cible, targetUser: cible?.user || null, targetMember: cible?.user ? cible : null,
      component: message ? message.components.flatMap((r) => r.components).find((c) => c.customId === customId) : null,
      memberPermissions: horsServeur ? null : (s ? s.permissionsFor(m) : m.permissions),
      appPermissions: horsServeur ? null : (s ? s.permissionsFor(guild.members.me) : guild.members.me.permissions),
      replied: false, deferred: false, surLeMessage: false, reponses: [],
      inCachedGuild: () => !horsServeur,
      isAutocomplete: () => saisie !== null,
      isChatInputCommand: () => saisie === null && type === 1 && !customId && !Object.keys(champs).length && Boolean(nom),
      isContextMenuCommand: () => (type === 2 || type === 3) && Boolean(nom),
      isMessageComponent: () => Boolean(customId) && Boolean(message) && !modal,
      isModalSubmit: () => Boolean(customId) && (modal || !message),
      isFromMessage: () => Boolean(message),
      options: {
        getSubcommand: () => sous,
        getFocused: () => saisie ?? '',
        getString: (n) => (options[n] === undefined ? null : String(options[n])),
        getInteger: (n) => options[n] ?? null, getBoolean: (n) => options[n] ?? null,
        getRole: (n) => options[n] ?? null, getChannel: (n) => options[n] ?? null,
        getAttachment: (n) => options[n] ?? null,
        // `absent` : la personne n'est pas (ou plus) sur le serveur ; Discord ne rend alors que son profil
        getUser: (n) => (options[n] ? options[n].user : null), getMember: (n) => (options[n] && !options[n].absent ? options[n] : null),
      },
      fields: { getTextInputValue: (n) => champs[n] ?? '' },
      respond: async (choix) => {
        if (saisie === null) throw new Error('respond hors saisie assistée');
        if (!(Array.isArray(choix) && choix.length <= 25 && choix.every((c) => [...String(c.name)].length >= 1 && [...String(c.name)].length <= 100 && [...String(c.value)].length >= 1 && [...String(c.value)].length <= 100))) throw new Error('liste de choix refusée');
        i.reponses.push({ sorte: 'respond', choix });
      },
      // Une réponse qui joint des images : chaque « attachment://… » de ses encarts doit être joint
      reply: async (charge) => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); const v = F.validerMessage(charge); recu(v); i.replied = true; i.reponses.push({ sorte: 'reply', charge: v, prive: Boolean((charge.flags || 0) & 64) }); },
      deferReply: async (o = {}) => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); i.deferred = true; i.attentePrivee = Boolean(o.ephemeral) || Boolean((o.flags || 0) & 64); i.reponses.push({ sorte: 'deferReply', options: o }); },
      deferUpdate: async () => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); if (!message) throw new Error('deferUpdate sans message'); i.deferred = true; i.surLeMessage = true; i.reponses.push({ sorte: 'deferUpdate' }); },
      // Le message cliqué est remplacé : il est vérifié comme un envoi, puis vraiment changé
      update: async (charge) => {
        if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied');
        if (!message) throw new Error('update sans message');
        i.replied = true; i.surLeMessage = true;
        const v = F.validerMessage({ content: message.content || undefined, embeds: message.embeds, components: message.components, ...charge });
        i.reponses.push({ sorte: 'update', charge: v });
        changer(charge, v);
      },
      // Après un clic accusé (deferUpdate) ou un message remplacé (update), editReply modifie ce même message
      editReply: async (charge) => {
        if (!i.replied && !i.deferred) throw new Error('InteractionNotReplied');
        i.replied = true;
        const base = i.surLeMessage && message ? { content: message.content || undefined, embeds: message.embeds, components: message.components } : {};
        const v = F.validerMessage({ ...base, ...charge });
        i.reponses.push({ sorte: 'editReply', charge: v, prive: Boolean(i.attentePrivee) });
        if (i.surLeMessage) changer(charge, v);
      },
      followUp: async (charge) => { if (!i.replied && !i.deferred) throw new Error('InteractionNotReplied'); i.reponses.push({ sorte: 'followUp', charge: F.validerMessage(charge), prive: Boolean((charge.flags || 0) & 64) }); },
      showModal: async (modal_) => { if (i.replied || i.deferred) throw new Error('InteractionAlreadyReplied'); i.replied = true; i.reponses.push({ sorte: 'showModal', modal: modal_.toJSON() }); },
    };
    // Les sélecteurs n'existent que dans les formulaires récents : sans eux, la méthode n'existe pas
    if (selection) i.fields.getSelectedUsers = (n) => { const c = new F.Collection(); for (const x of selection[n] || []) c.set(x.id, x.user || x); return c.size ? c : null; };
    return i;
  }

  return { journal, bannis, guild, everyone, role, membre, salon, categorie, poster, reagir, interaction, membres, reglages };
}

/** Le dernier texte dit à l'utilisateur par une interaction */
export const dernierTexte = (i) => { const r = [...i.reponses].reverse().find((x) => x.charge); return r ? (r.charge.content || '') : ''; };
/** La dernière réponse portant un message */
export const derniere = (i) => [...i.reponses].reverse().find((x) => x.charge) || null;
