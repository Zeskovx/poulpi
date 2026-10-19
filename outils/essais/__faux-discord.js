/* Un FAUX discord.js pour essayer le bot dans Chrome, sans Node.
   Il reprend les règles que le vrai applique (longueurs, noms, nombre d'options…) :
   une commande mal déclarée, qui ferait échouer l'enregistrement au démarrage,
   échoue ici aussi. Fichier d'essai : il ne part pas sur l'hébergeur. */

const bit = (n) => 1n << BigInt(n);
const exiger = (vrai, message) => { if (!vrai) throw new Error(`[faux discord.js] ${message}`); };
const longueur = (t) => [...String(t)].length;

export const PermissionFlagsBits = {
  CreateInstantInvite: bit(0), KickMembers: bit(1), BanMembers: bit(2), Administrator: bit(3), ManageChannels: bit(4),
  ManageGuild: bit(5), AddReactions: bit(6), ViewAuditLog: bit(7), ViewChannel: bit(10), SendMessages: bit(11),
  ManageMessages: bit(13), EmbedLinks: bit(14), AttachFiles: bit(15), ReadMessageHistory: bit(16), MentionEveryone: bit(17),
  UseExternalEmojis: bit(18), ViewGuildInsights: bit(19), Connect: bit(20), Speak: bit(21), MuteMembers: bit(22),
  DeafenMembers: bit(23), MoveMembers: bit(24), ChangeNickname: bit(26), ManageNicknames: bit(27), ManageRoles: bit(28),
  ManageWebhooks: bit(29), ManageEmojisAndStickers: bit(30), ManageGuildExpressions: bit(30), UseApplicationCommands: bit(31),
  ManageEvents: bit(33), ManageThreads: bit(34), CreatePublicThreads: bit(35), CreatePrivateThreads: bit(36),SendMessagesInThreads: bit(38), ModerateMembers: bit(40), CreateGuildExpressions: bit(43), SendPolls: bit(49),
};

export class PermissionsBitField {
  constructor(bits = 0n) { this.bitfield = PermissionsBitField.resoudre(bits); }
  static resoudre(bits) {
    if (bits instanceof PermissionsBitField) return bits.bitfield;
    if (Array.isArray(bits)) return bits.reduce((somme, b) => somme | PermissionsBitField.resoudre(b), 0n);
    if (typeof bits === 'bigint') return bits;
    if (typeof bits === 'number') return BigInt(bits);
    if (bits == null) return 0n;
    throw new Error(`[faux discord.js] permission illisible : ${String(bits)}`);
  }
  has(bits, admin = true) {
    if (admin && (this.bitfield & PermissionFlagsBits.Administrator)) return true;
    const voulu = PermissionsBitField.resoudre(bits);
    return (this.bitfield & voulu) === voulu;
  }
  any(bits, admin = true) {
    if (admin && (this.bitfield & PermissionFlagsBits.Administrator)) return true;
    return (this.bitfield & PermissionsBitField.resoudre(bits)) !== 0n;
  }
}

export class Collection extends Map {
  find(f) { for (const [k, v] of this) if (f(v, k, this)) return v; return undefined; }
  filter(f) { const c = new Collection(); for (const [k, v] of this) if (f(v, k, this)) c.set(k, v); return c; }
  map(f) { return [...this].map(([k, v]) => f(v, k, this)); }
  some(f) { for (const [k, v] of this) if (f(v, k, this)) return true; return false; }
  first() { return this.values().next().value; }
  lastKey() { return [...this.keys()].pop(); }
}

export const version = '14.16.3';
export const MessageFlags = { Ephemeral: 64 };
export const ButtonStyle = { Primary: 1, Secondary: 2, Success: 3, Danger: 4, Link: 5 };
export const TextInputStyle = { Short: 1, Paragraph: 2 };
export const ComponentType = { ActionRow: 1, Button: 2, StringSelect: 3, TextInput: 4 };
export const ApplicationCommandType = { ChatInput: 1, User: 2, Message: 3 };
export const ChannelType = { GuildText: 0, GuildVoice: 2, GuildCategory: 4, GuildAnnouncement: 5, PublicThread: 11, PrivateThread: 12, GuildStageVoice: 13, GuildForum: 15 };
export const PollLayoutType = { Default: 1 };
export const OverwriteType = { Role: 0, Member: 1, 0: 'Role', 1: 'Member' };
export const ActivityType = { Playing: 0, Listening: 2, Custom: 4 };
// Les accès dont le bot se sert. GuildMembers est privilégié (l'arrivée des membres, pour la bienvenue).
// MessageContent (lire les messages) n'existe pas ici : le demander ferait échouer les essais.
export const GatewayIntentBits = { Guilds: 1, GuildMembers: 2, GuildMessages: 512 };
export const Events = { ClientReady: 'ready', InteractionCreate: 'interactionCreate', GuildCreate: 'guildCreate', GuildDelete: 'guildDelete', GuildMemberAdd: 'guildMemberAdd', MessageCreate: 'messageCreate', Raw: 'raw', Error: 'error', ShardError: 'shardError' };
export const Options = {
  DefaultMakeCacheSettings: { MessageManager: 200 },
  cacheWithLimits: (reglages) => {
    for (const [nom, r] of Object.entries(reglages)) {
      exiger(/^[A-Z][A-Za-z]+Manager$/.test(nom), `réserve inconnue : ${nom}`);
      exiger(typeof r === 'number' || (r && Number.isInteger(r.maxSize) && (!r.keepOverLimit || typeof r.keepOverLimit === 'function')), `réglage de réserve refusé : ${nom}`);
    }
    return reglages;
  },
};
export const OAuth2Scopes = { Bot: 'bot', ApplicationsCommands: 'applications.commands' };
export const Routes = {
  currentApplication: () => '/applications/@me',
  applicationCommands: (application) => { exiger(/^[0-9]{17,20}$/.test(String(application)), `identifiant d'application refusé : ${application}`); return `/applications/${application}/commands`; },
  applicationGuildCommands: (application, serveur) => { exiger(/^[0-9]{17,20}$/.test(String(application)) && /^[0-9]{17,20}$/.test(String(serveur)), 'identifiants refusés'); return `/applications/${application}/guilds/${serveur}/commands`; },
};

/** Le client REST de deploy-commands.js : note ce qu'on lui fait déclarer */
export class REST {
  static appels = [];
  static refuse = false;
  setToken(jeton) { exiger(typeof jeton === 'string' && jeton.length > 0, 'REST sans jeton'); this.jeton = jeton; return this; }
  async put(route, { body }) {
    exiger(this.jeton, 'REST.put sans jeton');
    exiger(Array.isArray(body), 'REST.put attend une liste de commandes');
    if (REST.refuse) throw new Error('Missing Access');
    REST.appels.push({ route, body, jeton: this.jeton });
    return body;
  }
}

/** « <:nom:id> », « nom:id » ou un émoji standard ➜ { id, name, animated }, comme le vrai */
function lireEmoji(texte) {
  if (typeof texte !== 'string') return texte;
  if (!texte.includes(':')) return { animated: false, name: texte, id: undefined };
  const m = texte.match(/<?(?:(a):)?(\w{2,32}):(\d{17,19})?>?/);
  return m && { animated: Boolean(m[1]), name: m[2], id: m[3] };
}

/* ─────────── Les commandes ─────────── */
const NOM_COMMANDE = /^[\p{Ll}\p{Lm}\p{Lo}\p{N}\p{sc=Devanagari}\p{sc=Thai}_-]{1,32}$/u;
const NOM_MENU = /^( *[\p{P}\p{L}\p{N}\p{sc=Devanagari}\p{sc=Thai}]+ *)+$/u;

class Nommee {
  setName(nom) { exiger(typeof nom === 'string' && NOM_COMMANDE.test(nom), `nom refusé : « ${nom} »`); this.name = nom; return this; }
  setDescription(d) { exiger(typeof d === 'string' && longueur(d) >= 1 && longueur(d) <= 100, `description de « ${this.name} » : ${longueur(d)} caractères (1 à 100)`); this.description = d; return this; }
}

class OptionDeCommande extends Nommee {
  constructor(type) { super(); this.type = type; this.required = false; }
  setRequired(v) { exiger(typeof v === 'boolean', 'setRequired attend un booléen'); this.required = v; return this; }
  setMaxLength(n) { exiger(this.type === 3 && Number.isInteger(n) && n >= 1 && n <= 6000, `setMaxLength(${n}) sur « ${this.name} »`); this.max_length = n; return this; }
  setMinLength(n) { exiger(this.type === 3 && Number.isInteger(n) && n >= 0 && n <= 6000, 'setMinLength'); this.min_length = n; return this; }
  setMinValue(n) { exiger([4, 10].includes(this.type) && Number.isFinite(n), 'setMinValue'); this.min_value = n; return this; }
  setMaxValue(n) { exiger([4, 10].includes(this.type) && Number.isFinite(n), 'setMaxValue'); this.max_value = n; return this; }
  addChoices(...choix) {
    exiger([3, 4, 10].includes(this.type), `des choix sur « ${this.name} » (type ${this.type})`);
    this.choices = [...(this.choices || []), ...choix.flat()];
    exiger(this.choices.length <= 25, 'plus de 25 choix');
    for (const c of this.choices) {
      exiger(typeof c.name === 'string' && longueur(c.name) >= 1 && longueur(c.name) <= 100, `nom de choix refusé : ${c.name}`);
      exiger(this.type === 3 ? (typeof c.value === 'string' && longueur(c.value) >= 1 && longueur(c.value) <= 100) : typeof c.value === 'number', `valeur de choix refusée : ${c.value}`);
    }
    return this;
  }
  setAutocomplete(v) { exiger(this.type === 3 && typeof v === 'boolean', 'setAutocomplete hors option de texte'); this.autocomplete = v; return this; }
  addChannelTypes(...types) { exiger(this.type === 7, 'addChannelTypes hors option de salon'); this.channel_types = types.flat(); exiger(this.channel_types.every(Number.isInteger), 'type de salon inconnu'); return this; }
  toJSON() {
    exiger(this.name && this.description, `option sans nom ou sans description (${this.name})`);
    exiger(!(this.autocomplete && this.choices?.length), `« ${this.name} » : saisie assistée et choix ne vont pas ensemble`);
    const { name, description, type, required, choices, max_length, min_length, min_value, max_value, channel_types, autocomplete } = this;
    return JSON.parse(JSON.stringify({ name, description, type, required, choices, max_length, min_length, min_value, max_value, channel_types, autocomplete }));
  }
}

const AJOUTS = { addStringOption: 3, addIntegerOption: 4, addBooleanOption: 5, addUserOption: 6, addChannelOption: 7, addRoleOption: 8, addNumberOption: 10, addAttachmentOption: 11 };

class AvecOptions extends Nommee {
  constructor() { super(); this.options = []; }
  _ajouter(type, fabrique) {
    const option = new OptionDeCommande(type);
    const rendu = fabrique(option);
    exiger(rendu === option, `la fonction d'une option de « ${this.name} » doit rendre l'option`);
    exiger(!this.options.some((o) => o instanceof SlashCommandSubcommandBuilder), `« ${this.name} » mélange options et sous-commandes`);
    this.options.push(option);
    exiger(this.options.length <= 25, `plus de 25 options sur « ${this.name} »`);
    return this;
  }
  _options() {
    const json = this.options.map((o) => o.toJSON());
    const noms = json.map((o) => o.name);
    exiger(new Set(noms).size === noms.length, `deux options du même nom sur « ${this.name} »`);
    let facultative = false;
    for (const o of json) {
      if (o.type <= 2) continue;
      exiger(!(o.required && facultative), `« ${this.name} » : l'option obligatoire « ${o.name} » vient après une option facultative`);
      if (!o.required) facultative = true;
    }
    return json;
  }
}
for (const [methode, type] of Object.entries(AJOUTS)) AvecOptions.prototype[methode] = function (fabrique) { return this._ajouter(type, fabrique); };

export class SlashCommandSubcommandBuilder extends AvecOptions {
  toJSON() { exiger(this.name && this.description, 'sous-commande sans nom ou sans description'); return { type: 1, name: this.name, description: this.description, options: this._options() }; }
}

export class SlashCommandBuilder extends AvecOptions {
  setDMPermission(v) { this.dm_permission = v; return this; }
  setDefaultMemberPermissions(bits) { this.default_member_permissions = bits == null ? null : String(PermissionsBitField.resoudre(bits)); return this; }
  addSubcommand(fabrique) {
    const sous = new SlashCommandSubcommandBuilder();
    const rendu = fabrique(sous);
    exiger(rendu === sous, `la fonction d'une sous-commande de « ${this.name} » doit rendre la sous-commande`);
    exiger(this.options.every((o) => o instanceof SlashCommandSubcommandBuilder), `« ${this.name} » mélange options et sous-commandes`);
    this.options.push(sous);
    exiger(this.options.length <= 25, 'plus de 25 sous-commandes');
    return this;
  }
  toJSON() {
    exiger(this.name && this.description, `commande sans nom ou sans description (${this.name})`);
    const json = { type: 1, name: this.name, description: this.description, options: this._options(), dm_permission: this.dm_permission, default_member_permissions: this.default_member_permissions };
    exiger(JSON.stringify(json).length <= 8000, `« ${this.name} » dépasse 8000 caractères`);
    return json;
  }
}

export class ContextMenuCommandBuilder {
  setName(nom) { exiger(typeof nom === 'string' && longueur(nom) >= 1 && longueur(nom) <= 32 && NOM_MENU.test(nom), `nom de menu refusé : « ${nom} »`); this.name = nom; return this; }
  setType(t) { exiger(t === 2 || t === 3, 'type de menu inconnu'); this.type = t; return this; }
  setDMPermission(v) { this.dm_permission = v; return this; }
  setDefaultMemberPermissions(bits) { this.default_member_permissions = bits == null ? null : String(PermissionsBitField.resoudre(bits)); return this; }
  toJSON() { exiger(this.name && this.type, 'menu sans nom ou sans type'); return { type: this.type, name: this.name, dm_permission: this.dm_permission, default_member_permissions: this.default_member_permissions }; }
}

/* ─────────── Les encarts ─────────── */
const adresseValable = (u, protocoles = ['http:', 'https:', 'attachment:']) => { try { return protocoles.includes(new URL(u).protocol); } catch { return false; } };

export class EmbedBuilder {
  constructor(data = {}) { this.data = JSON.parse(JSON.stringify(data)); }
  static from(autre) {
    const d = autre.data ? autre.data : {
      title: autre.title ?? undefined, description: autre.description ?? undefined, color: autre.color ?? undefined,
      footer: autre.footer ? { text: autre.footer.text } : undefined, image: autre.image ? { url: autre.image.url } : undefined, thumbnail: autre.thumbnail ? { url: autre.thumbnail.url } : undefined,
      timestamp: autre.timestamp ?? undefined, fields: autre.fields ? autre.fields.map((f) => ({ ...f })) : undefined,
    };
    return new EmbedBuilder(JSON.parse(JSON.stringify(d)));
  }
  setTitle(t) { exiger(t === null || (typeof t === 'string' && longueur(t) >= 1 && longueur(t) <= 256), `titre d'encart refusé (${t === null ? 'null' : longueur(t)})`); this.data.title = t ?? undefined; return this; }
  setDescription(t) { exiger(t === null || (typeof t === 'string' && longueur(t) >= 1 && longueur(t) <= 4096), `description d'encart refusée (${t === null ? 'null' : longueur(t)})`); this.data.description = t ?? undefined; return this; }
  setColor(c) { exiger(c === null || (Number.isInteger(c) && c >= 0 && c <= 0xffffff), `couleur d'encart refusée : ${c}`); this.data.color = c ?? undefined; return this; }
  setImage(u) { exiger(u === null || adresseValable(u), `image d'encart refusée : ${u}`); this.data.image = u ? { url: u } : undefined; return this; }
  setThumbnail(u) { exiger(u === null || adresseValable(u), 'vignette refusée'); this.data.thumbnail = u ? { url: u } : undefined; return this; }
  setFooter(f) { exiger(f === null || (typeof f.text === 'string' && longueur(f.text) >= 1 && longueur(f.text) <= 2048), 'pied refusé'); this.data.footer = f ? { text: f.text } : undefined; return this; }
  setTimestamp(d = Date.now()) { this.data.timestamp = d === null ? undefined : new Date(d).toISOString(); return this; }
  addFields(...champs) {
    this.data.fields = [...(this.data.fields || []), ...champs.flat()];
    exiger(this.data.fields.length <= 25, 'plus de 25 champs');
    for (const c of this.data.fields) exiger(longueur(c.name) >= 1 && longueur(c.name) <= 256 && longueur(c.value) >= 1 && longueur(c.value) <= 1024, `champ refusé : ${c.name} (${longueur(c.value)})`);
    return this;
  }
  toJSON() {
    const d = JSON.parse(JSON.stringify(this.data));
    const total = longueur(d.title || '') + longueur(d.description || '') + longueur(d.footer?.text || '') + (d.fields || []).reduce((s, c) => s + longueur(c.name) + longueur(c.value), 0);
    exiger(total <= 6000, `encart trop long : ${total}`);
    exiger(d.title || d.description || d.image || d.fields?.length || d.thumbnail, 'encart vide');
    return d;
  }
}

/* ─────────── Les boutons, menus et formulaires ─────────── */
export class ButtonBuilder {
  constructor(data = {}) { this.data = { type: 2, ...data }; }
  static from(autre) { return new ButtonBuilder({ style: autre.style, label: autre.label ?? undefined, custom_id: autre.customId ?? autre.custom_id ?? undefined, url: autre.url ?? undefined }); }
  setCustomId(id) { exiger(typeof id === 'string' && longueur(id) >= 1 && longueur(id) <= 100, `identifiant de bouton refusé : ${id}`); this.data.custom_id = id; return this; }
  setLabel(t) { exiger(typeof t === 'string' && longueur(t) >= 1 && longueur(t) <= 80, `libellé de bouton refusé (${longueur(t)})`); this.data.label = t; return this; }
  setStyle(s) { exiger([1, 2, 3, 4, 5].includes(s), 'style de bouton inconnu'); this.data.style = s; return this; }
  setURL(u) { exiger(adresseValable(u, ['http:', 'https:', 'discord:']) && longueur(u) <= 512, `lien de bouton refusé : ${u}`); this.data.url = u; return this; }
  setEmoji(e) { const lu = lireEmoji(e); exiger(lu && (lu.id || lu.name), `émoji de bouton refusé : ${e}`); this.data.emoji = lu; return this; }
  setDisabled(v = true) { exiger(typeof v === 'boolean', 'setDisabled attend un booléen'); this.data.disabled = v; return this; }
  toJSON() {
    const d = { ...this.data };
    exiger(d.style, 'bouton sans style');
    exiger(d.label, 'bouton sans libellé');
    if (d.style === 5) exiger(d.url && !d.custom_id, 'un bouton-lien a un lien et pas d\'identifiant');
    else exiger(d.custom_id && !d.url, 'un bouton a un identifiant et pas de lien');
    return d;
  }
}

export class StringSelectMenuBuilder {
  constructor() { this.data = { type: 3, options: [] }; }
  setCustomId(id) { exiger(typeof id === 'string' && longueur(id) >= 1 && longueur(id) <= 100, 'identifiant de menu refusé'); this.data.custom_id = id; return this; }
  setPlaceholder(t) { exiger(longueur(t) <= 150, 'texte du menu trop long'); this.data.placeholder = t; return this; }
  setMinValues(n) { exiger(Number.isInteger(n) && n >= 0 && n <= 25, 'setMinValues'); this.data.min_values = n; return this; }
  setMaxValues(n) { exiger(Number.isInteger(n) && n >= 1 && n <= 25, 'setMaxValues'); this.data.max_values = n; return this; }
  addOptions(...options) {
    this.data.options.push(...options.flat().map((o) => (o.data ? o.data : o)));
    exiger(this.data.options.length <= 25, 'plus de 25 lignes dans le menu');
    for (const o of this.data.options) exiger(longueur(o.label) >= 1 && longueur(o.label) <= 100 && longueur(o.value) >= 1 && longueur(o.value) <= 100, `ligne de menu refusée : ${o.label}`);
    return this;
  }
  toJSON() {
    const d = JSON.parse(JSON.stringify(this.data));
    exiger(d.custom_id && d.options.length >= 1, 'menu sans identifiant ou sans ligne');
    exiger(new Set(d.options.map((o) => o.value)).size === d.options.length, 'deux lignes de menu de même valeur');
    exiger((d.max_values ?? 1) <= d.options.length && (d.min_values ?? 1) <= (d.max_values ?? 1), 'min ou max du menu incohérent');
    return d;
  }
}

/* Les menus de salons (type 8) et de rôles (type 6) : Discord en propose lui-même la liste */
class MenuDeChoix {
  constructor(type) { this.data = { type }; }
  setCustomId(id) { exiger(typeof id === 'string' && longueur(id) >= 1 && longueur(id) <= 100, 'identifiant de menu refusé'); this.data.custom_id = id; return this; }
  setPlaceholder(t) { exiger(longueur(t) <= 150, 'texte du menu trop long'); this.data.placeholder = t; return this; }
  setMinValues(n) { exiger(Number.isInteger(n) && n >= 0 && n <= 25, 'setMinValues'); this.data.min_values = n; return this; }
  setMaxValues(n) { exiger(Number.isInteger(n) && n >= 1 && n <= 25, 'setMaxValues'); this.data.max_values = n; return this; }
  toJSON() {
    const d = JSON.parse(JSON.stringify(this.data));
    exiger(d.custom_id, 'menu sans identifiant');
    exiger((d.min_values ?? 1) <= (d.max_values ?? 1), 'min ou max du menu incohérent');
    exiger((d.default_values || []).length <= (d.max_values ?? 1), 'plus de valeurs présélectionnées que le menu n\'en accepte');
    for (const v of d.default_values || []) exiger(/^\d{17,20}$/.test(String(v.id)), 'valeur présélectionnée refusée');
    return d;
  }
}
export class ChannelSelectMenuBuilder extends MenuDeChoix {
  constructor() { super(8); }
  setChannelTypes(...types) { exiger(types.flat().every((t) => Number.isInteger(t)), 'type de salon inconnu'); this.data.channel_types = types.flat(); return this; }
  setDefaultChannels(...ids) { this.data.default_values = ids.flat().map((id) => ({ id, type: 'channel' })); return this; }
}
export class RoleSelectMenuBuilder extends MenuDeChoix {
  constructor() { super(6); }
  setDefaultRoles(...ids) { this.data.default_values = ids.flat().map((id) => ({ id, type: 'role' })); return this; }
}

export class TextInputBuilder {
  constructor() { this.data = { type: 4 }; }
  setCustomId(id) { exiger(longueur(id) >= 1 && longueur(id) <= 100, 'identifiant de champ refusé'); this.data.custom_id = id; return this; }
  setLabel(t) { exiger(longueur(t) >= 1 && longueur(t) <= 45, `libellé de champ refusé (${longueur(t)}) : ${t}`); this.data.label = t; return this; }
  setStyle(s) { exiger(s === 1 || s === 2, 'style de champ inconnu'); this.data.style = s; return this; }
  setRequired(v) { this.data.required = Boolean(v); return this; }
  setMaxLength(n) { exiger(Number.isInteger(n) && n >= 1 && n <= 4000, 'setMaxLength'); this.data.max_length = n; return this; }
  setMinLength(n) { exiger(Number.isInteger(n) && n >= 0 && n <= 4000, 'setMinLength'); this.data.min_length = n; return this; }
  setPlaceholder(t) { exiger(longueur(t) <= 100, 'exemple trop long'); this.data.placeholder = t; return this; }
  setValue(t) { exiger(typeof t === 'string' && longueur(t) >= 1 && longueur(t) <= 4000, 'valeur de champ refusée'); this.data.value = t; return this; }
  toJSON(dansUneEtiquette = false) {
    const d = { ...this.data };
    exiger(d.custom_id && d.style && (dansUneEtiquette || d.label), 'champ incomplet');
    if (d.value !== undefined && d.max_length) exiger(longueur(d.value) <= d.max_length, `valeur plus longue que le maximum du champ « ${d.custom_id} »`);
    return d;
  }
}

export class ActionRowBuilder {
  constructor() { this.components = []; }
  static from(rangee) {
    const r = new ActionRowBuilder();
    for (const c of rangee.components) {
      if (c.type === 2) r.components.push(ButtonBuilder.from(c));
      else if (c.type === 3) { const m = new StringSelectMenuBuilder(); m.data = { type: 3, custom_id: c.customId, placeholder: c.placeholder, min_values: c.minValues, max_values: c.maxValues, options: c.options.map((o) => ({ ...o })) }; r.components.push(m); }
    }
    return r;
  }
  addComponents(...composants) { this.components.push(...composants.flat()); return this; }
  toJSON() {
    const liste = this.components.map((c) => c.toJSON());
    exiger(liste.length >= 1 && liste.length <= 5, `une rangée contient 1 à 5 composants (${liste.length})`);
    if (liste.some((c) => c.type !== 2)) exiger(liste.length === 1, 'un menu ou un champ est seul dans sa rangée');
    return { type: 1, components: liste };
  }
}

/* Les formulaires récents : chaque question est une « étiquette » (son intitulé, une aide)
   qui porte un champ de texte ou un sélecteur de membre. */
export class UserSelectMenuBuilder {
  constructor() { this.data = { type: 5 }; }
  setCustomId(id) { exiger(typeof id === 'string' && longueur(id) >= 1 && longueur(id) <= 100, 'identifiant de sélecteur refusé'); this.data.custom_id = id; return this; }
  setPlaceholder(t) { exiger(longueur(t) <= 150, 'texte du sélecteur trop long'); this.data.placeholder = t; return this; }
  setMinValues(n) { exiger(Number.isInteger(n) && n >= 0 && n <= 25, 'setMinValues'); this.data.min_values = n; return this; }
  setMaxValues(n) { exiger(Number.isInteger(n) && n >= 1 && n <= 25, 'setMaxValues'); this.data.max_values = n; return this; }
  toJSON() { exiger(this.data.custom_id, 'sélecteur sans identifiant'); return { ...this.data }; }
}

export class LabelBuilder {
  constructor() { this.data = { type: 18 }; this.composant = null; }
  setLabel(t) { exiger(typeof t === 'string' && longueur(t) >= 1 && longueur(t) <= 45, `intitulé refusé (${longueur(t)}) : ${t}`); this.data.label = t; return this; }
  setDescription(t) { exiger(typeof t === 'string' && longueur(t) >= 1 && longueur(t) <= 100, `aide refusée (${longueur(t)}) : ${t}`); this.data.description = t; return this; }
  setTextInputComponent(c) { exiger(c instanceof TextInputBuilder, 'setTextInputComponent attend un champ de texte'); this.composant = c; return this; }
  setUserSelectMenuComponent(c) { exiger(c instanceof UserSelectMenuBuilder, 'setUserSelectMenuComponent attend un sélecteur de membre'); this.composant = c; return this; }
  toJSON() {
    exiger(this.data.label && this.composant, 'étiquette sans intitulé ou sans composant');
    // Dans une étiquette, le champ de texte n'a pas d'intitulé à lui : c'est l'étiquette qui le porte
    const composant = this.composant instanceof TextInputBuilder ? this.composant.toJSON(true) : this.composant.toJSON();
    return { ...this.data, component: composant };
  }
}

export class ModalBuilder {
  constructor() { this.data = {}; this.components = []; this.etiquettes = []; }
  setCustomId(id) { exiger(longueur(id) >= 1 && longueur(id) <= 100, 'identifiant de formulaire refusé'); this.data.custom_id = id; return this; }
  setTitle(t) { exiger(longueur(t) >= 1 && longueur(t) <= 45, 'titre de formulaire refusé'); this.data.title = t; return this; }
  addComponents(...rangees) { this.components.push(...rangees.flat()); return this; }
  addLabelComponents(...etiquettes) { for (const e of etiquettes.flat()) exiger(e instanceof LabelBuilder, 'addLabelComponents attend des étiquettes'); this.etiquettes.push(...etiquettes.flat()); return this; }
  toJSON() {
    exiger(this.data.custom_id && this.data.title, 'formulaire incomplet');
    if (this.etiquettes.length) {
      exiger(!this.components.length, 'un formulaire ne mélange pas rangées et étiquettes');
      exiger(this.etiquettes.length <= 5, 'cinq questions au plus dans un formulaire');
      const etiquettes = this.etiquettes.map((e) => e.toJSON());
      const ids = etiquettes.map((e) => e.component.custom_id);
      exiger(new Set(ids).size === ids.length, 'deux questions avec le même identifiant');
      return { ...this.data, etiquettes, components: [] };
    }
    const rangees = this.components.map((r) => r.toJSON());
    exiger(rangees.length >= 1 && rangees.length <= 5, 'formulaire incomplet');
    exiger(rangees.every((r) => r.components.length === 1 && r.components[0].type === 4), 'un formulaire ne contient que des champs de texte');
    return { ...this.data, components: rangees };
  }
}

export class AttachmentBuilder {
  constructor(attachment, data = {}) { this.attachment = attachment; this.name = data.name; }
}

/* ─────────── Ce qu'un message accepte ─────────── */
const json = (x) => (x && typeof x.toJSON === 'function' ? x.toJSON() : x);

/** Vérifie un message comme Discord le ferait, et le rend sous sa forme envoyée */
export function validerMessage(charge) {
  const m = typeof charge === 'string' ? { content: charge } : { ...charge };
  if (m.content !== undefined) exiger(typeof m.content === 'string' && longueur(m.content) <= 2000, `message trop long (${longueur(m.content || '')})`);
  m.embeds = (m.embeds || []).map(json);
  exiger(m.embeds.length <= 10, 'plus de 10 encarts');
  m.components = (m.components || []).map(json);
  exiger(m.components.length <= 5, 'plus de 5 rangées');
  const ids = m.components.flatMap((r) => r.components.map((c) => c.custom_id || c.customId).filter(Boolean));
  exiger(new Set(ids).size === ids.length, 'deux composants avec le même identifiant');
  if (m.poll) {
    exiger(longueur(m.poll.question.text) >= 1 && longueur(m.poll.question.text) <= 300, 'question du sondage refusée');
    exiger(m.poll.answers.length >= 1 && m.poll.answers.length <= 10 && m.poll.answers.every((a) => longueur(a.text) >= 1 && longueur(a.text) <= 55), 'choix du sondage refusés');
    exiger(Number.isInteger(m.poll.duration) && m.poll.duration >= 1 && m.poll.duration <= 768, 'durée du sondage refusée');
    exiger(typeof m.poll.allowMultiselect === 'boolean', 'allowMultiselect attendu');
  }
  exiger(m.content || m.embeds.length || m.components.length || m.files?.length || m.poll, 'message vide');
  for (const piece of m.files || []) exiger(piece instanceof AttachmentBuilder && piece.name && piece.attachment, 'pièce jointe sans nom ou sans contenu');
  return m;
}

/* ─────────── Le client ─────────── */
export class Client {
  /** Les accès que le portail refuse (essais) : login échoue si le client en demande un */
  static accesRefuses = [];
  /** Tous les clients qui ont tenté de se connecter, dans l'ordre */
  static connexions = [];
  constructor(options) {
    Client.dernier = this;
    this.options = options;
    this.ecouteurs = {};
    this.guilds = { cache: new Collection() };
    this.channels = { cache: new Collection(), fetch: async (id) => this.channels.cache.get(id) ?? null };
    this.users = { fetch: async (id) => ({ id, username: 'inconnu', bannerURL: () => null, hexAccentColor: null }) };
    // La fiche de l'application telle que Discord la rend, et ce que le bot y change
    // Une application neuve : pas de description, et un bouton d'ajout qui ne propose que les commandes
    const commandesSeules = () => ({ oauth2_install_params: { scopes: ['applications.commands'], permissions: '0' } });
    this.fiche = { description: '', tags: [], bot_public: true, integration_types_config: { 0: commandesSeules(), 1: commandesSeules() } };
    this.patchRefuse = () => false;
    this.corrections = [];
    this.rest = {
      get: async (route) => { exiger(route === '/applications/@me', `route inconnue : ${route}`); return JSON.parse(JSON.stringify(this.fiche)); },
      patch: async (route, { body }) => {
        exiger(route === '/applications/@me', `route inconnue : ${route}`);
        if (body.description !== undefined) exiger(longueur(body.description) <= 400, 'description de plus de 400 caractères');
        if (body.tags) exiger(body.tags.length <= 5 && body.tags.every((t) => longueur(t) >= 1 && longueur(t) <= 20), 'mots-clés refusés');
        for (const reglage of Object.values(body.integration_types_config || {})) {
          const p = reglage.oauth2_install_params;
          if (p) exiger(Array.isArray(p.scopes) && p.scopes.length >= 1 && /^\d+$/.test(p.permissions), "réglage d'installation refusé");
        }
        if (this.patchRefuse(body)) throw new Error('Invalid Form Body');
        this.corrections.push(body);
        Object.assign(this.fiche, JSON.parse(JSON.stringify(body)));
        return this.fiche;
      },
    };
    // Les émojis de l'application
    this.emojisEnLigne = [];
    this.emojisRefuses = () => false;
    let numero = 1900000000000000000n;
    const emojis = {
      fetch: async () => { const c = new Collection(); for (const e of this.emojisEnLigne) c.set(e.id, e); return c; },
      create: async ({ attachment, name }) => {
        exiger(/^[A-Za-z0-9_]{2,32}$/.test(name), `nom d'émoji refusé : ${name}`);
        exiger(attachment, `émoji ${name} sans image`);
        if (this.emojisRefuses(name)) throw new Error('envoi refusé');
        const e = { id: String(numero++), name, image: attachment, delete: async () => { this.emojisEnLigne.splice(this.emojisEnLigne.indexOf(e), 1); } };
        this.emojisEnLigne.push(e);
        return e;
      },
    };
    this._emojis = emojis;
    this.declarees = null;
    this.ws = { ping: 42.4 };
    this.uptime = 3 * 3600000 + 5 * 60000;
    this.presence = null;
    this.jeton = null;
    this.user = { id: '1500000000000000001', tag: 'Bot#0001', setPresence: (p) => { this.presence = p; }, displayAvatarURL: (o = {}) => `https://cdn.discordapp.com/avatars/1500000000000000001/logo.webp?size=${o.size || 128}` };
    this.application = { id: '1500000000000000001', emojis, commands: { cache: new Collection(), set: async (liste, serveur) => { if (serveur) { this.declareesAuServeur = { serveur, liste }; return new Collection(); } this.declarees = liste; liste.forEach((c, i) => this.application.commands.cache.set(String(i), { id: `16000000000000000${String(i).padStart(2, '0')}`, name: c.name, type: c.type })); return this.application.commands.cache; } } };
  }
  once(evenement, f) { (this.ecouteurs[evenement] ||= []).push(f); return this; }
  on(evenement, f) { (this.ecouteurs[evenement] ||= []).push(f); return this; }
  async emettre(evenement, ...arguments_) { for (const f of this.ecouteurs[evenement] || []) await f(...arguments_); }
  // Comme Discord : un accès privilégié qui n'est pas allumé sur le portail fait échouer la connexion
  async login(jeton) {
    Client.connexions.push(this);
    if (Client.accesRefuses.some((acces) => (this.options.intents || []).includes(acces))) throw new Error('Used disallowed intents');
    this.jeton = jeton;
    return jeton;
  }
  async destroy() { this.detruit = true; }
  generateInvite({ scopes, permissions }) {
    exiger(scopes?.length, 'generateInvite sans portée');
    return `https://discord.com/oauth2/authorize?client_id=${this.application.id}&scope=${scopes.join('+')}&permissions=${PermissionsBitField.resoudre(permissions)}`;
  }
}
