// ─────────────────────────────────────────────────────────────
//  transcription.js — la copie d'un ticket, remise à l'équipe
//
//  Par défaut, un ticket fermé ne laisse rien. Si le serveur l'a choisi
//  (/config (« Tickets »), « transcription »), le bot relit le ticket au moment
//  de sa fermeture et en joint le texte, dans un fichier .txt, à la ligne
//  du salon des logs. C'est le SEUL moment où le bot lit des messages, et
//  seulement ceux de ce ticket. Il n'en garde rien : le fichier appartient
//  au serveur, comme le reste de son salon des logs. Le membre en est
//  prévenu à l'ouverture de son ticket.
//
//  Discord ne donne le contenu des messages qu'aux bots qui ont l'accès
//  « Message Content Intent » (portail des développeurs, onglet Bot). Sans
//  lui, les messages arrivent vides : la transcription n'est pas jointe,
//  le log le dit, et le ticket se ferme comme avant.
//
//      const copie = await Transcription.pourLeJournal(salon, reglages, { numero, motif, … });
//      await Journal.noter(guild, reglages, { titre, lignes: [..., copie.ligne], fichiers: copie.fichiers });
// ─────────────────────────────────────────────────────────────

const { AttachmentBuilder, PermissionFlagsBits } = require('discord.js');
const Journal = require('./journal');

/** Au-delà, la transcription est coupée, et elle le dit. Un ticket normal en fait bien moins. */
const PLAFOND = 2000;
const LARGEUR = 58;
/** L'accès au contenu des messages, tel que la fiche de l'application le dit : accordé, ou accordé aux petits bots */
const ACCES = (1 << 18) | (1 << 19);
const INVISIBLE = new RegExp(String.fromCharCode(0x200b), 'g');

const HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
const quand = (ms) => HEURE.format(new Date(ms));
const instant = (m) => m.createdTimestamp ?? m.createdAt?.getTime?.() ?? 0;
const valeurs = (liste) => (typeof liste?.values === 'function' ? [...liste.values()] : Array.isArray(liste) ? liste : []);

/** Le serveur a-t-il demandé les transcriptions ? */
const voulue = (reglages) => reglages?.tickets?.transcription === 'oui';

/** Les transcriptions partent-elles vraiment : demandées, et un salon des logs où les joindre */
const active = (guild, reglages) => voulue(reglages) && Boolean(Journal.salonDesLogs(guild, reglages));

/**
 * Discord donne-t-il à ce bot le contenu des messages ? C'est l'accès « Message Content Intent »,
 * écrit dans la fiche de l'application (lue au démarrage).
 * @returns {boolean|null} null si la fiche ne le dit pas
 */
function possible(client) {
  const bits = client?.application?.flags?.bitfield;
  if (bits === undefined || bits === null) return null;
  return (Number(bits) & ACCES) !== 0;
}

/** « Léa (@lea) » : le nom affiché, et le pseudo qui ne change pas */
function nomDe(auteur) {
  if (!auteur) return 'Inconnu';
  const pseudo = auteur.username || 'inconnu';
  return auteur.globalName && auteur.globalName !== pseudo ? `${auteur.globalName} (@${pseudo})` : pseudo;
}

/** Une durée, dite simplement */
function duree(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return "moins d'une minute";
  if (minutes < 60) return `${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `${heures} h ${String(minutes % 60).padStart(2, '0')}`;
  return `${Math.floor(heures / 24)} j ${heures % 24} h`;
}

/**
 * Tous les messages du salon, du plus ancien au plus récent. Discord en donne cent à la fois,
 * les plus récents d'abord : sans cette boucle, un long ticket perdrait son début.
 */
async function toutLire(salon) {
  const tous = [];
  let avant;
  while (tous.length < PLAFOND) {
    const lot = await salon.messages.fetch({ limit: 100, cache: false, ...(avant ? { before: avant } : {}) });
    const page = valeurs(lot);
    if (!page.length) break;
    tous.push(...page);
    avant = page[page.length - 1].id;
    if (page.length < 100) break;
  }
  return { messages: tous.slice(0, PLAFOND).reverse(), coupee: tous.length >= PLAFOND };
}

/** Un texte de Discord, lisible hors de Discord : les mentions en pseudos, les émojis en clair, les dates écrites */
function lisible(texte, guild, noms) {
  return String(texte ?? '')
    .replace(INVISIBLE, '')
    .replace(/<a?:(\w+):\d+>/g, ':$1:')
    .replace(/<@!?(\d+)>/g, (_, id) => `@${noms.get(id) || guild?.members?.cache?.get(id)?.user?.username || id}`)
    .replace(/<@&(\d+)>/g, (_, id) => `@${guild?.roles?.cache?.get(id)?.name || id}`)
    .replace(/<#(\d+)>/g, (_, id) => `#${guild?.channels?.cache?.get(id)?.name || id}`)
    .replace(/<t:(\d+)(?::[tTdDfFR])?>/g, (_, s) => quand(Number(s) * 1000));
}

/** Un encart, retranscrit : son titre, son texte, ses champs, son pied */
function lignesDUnEncart(embed, dire) {
  const lignes = [];
  if (embed.author?.name) lignes.push(embed.author.name);
  if (embed.title) lignes.push(embed.title);
  if (embed.description) lignes.push(...String(embed.description).split('\n'));
  for (const champ of embed.fields || []) {
    lignes.push(`${champ.name} :`, ...String(champ.value).split('\n').map((l) => `  ${l}`));
  }
  if (embed.footer?.text) lignes.push(`· ${embed.footer.text}`);
  return lignes.map(dire).filter((l) => l.trim());
}

function centre(texte) {
  const court = [...String(texte)].slice(0, LARGEUR - 2).join('');
  const espace = LARGEUR - [...court].length;
  const gauche = Math.floor(espace / 2);
  return `║${' '.repeat(gauche)}${court}${' '.repeat(espace - gauche)}║`;
}

/** Un message sans rien : c'est ce que Discord donne quand le bot n'a pas accès au contenu */
const vide = (m) => !m.content?.trim() && !(m.embeds || []).length && !valeurs(m.attachments).length && !valeurs(m.stickers).length && !m.poll;

/**
 * La transcription d'un salon privé.
 * @param {import('discord.js').TextChannel} salon
 * @param {object} [o]
 * @param {string} [o.titre]    - « TICKET », « PARTENARIAT »
 * @param {number} [o.numero]   - le numéro du ticket (0 : un ticket d'avant la numérotation)
 * @param {string} [o.motif]    - « Aide », « Lot gagné »…
 * @param {string} [o.auteurId] - qui a ouvert le ticket
 * @param {import('discord.js').User} [o.fermePar]
 * @returns {Promise<{ texte: string, messages: number, coupee: boolean, illisible: boolean }|null>} null si le salon est vide
 */
async function construire(salon, { titre = 'TICKET', numero = 0, motif = '', auteurId = '', fermePar = null } = {}) {
  const { messages, coupee } = await toutLire(salon);
  if (!messages.length) return null;
  const { guild } = salon;
  const moi = salon.client?.user?.id || guild?.members?.me?.id;

  // Les pseudos de ceux qui ont écrit ou qui sont mentionnés : une mention se lit « @lea », pas « <@1234> »
  const noms = new Map();
  for (const m of messages) {
    if (m.author?.id) noms.set(m.author.id, m.author.username);
    for (const u of valeurs(m.mentions?.users)) if (u?.id) noms.set(u.id, u.username);
  }
  if (fermePar?.id) noms.set(fermePar.id, fermePar.username);
  const dire = (texte) => lisible(texte, guild, noms);

  const humains = messages.filter((m) => !m.author?.bot && !m.system);
  const illisible = humains.length > 0 && humains.every(vide);

  // Qui a écrit, et combien : on voit d'un coup d'œil si le membre a eu une réponse
  const compteurs = new Map();
  for (const m of humains) compteurs.set(nomDe(m.author), (compteurs.get(nomDe(m.author)) || 0) + 1);
  const participants = [...compteurs.entries()].sort((a, b) => b[1] - a[1]).map(([nom, n]) => `${nom} (${n})`);

  const debut = salon.createdTimestamp || instant(messages[0]);
  const fin = Date.now();
  const barre = '─'.repeat(LARGEUR);
  const entete = [
    `╔${'═'.repeat(LARGEUR)}╗`,
    centre(numero ? `TRANSCRIPTION DU ${titre} N°${numero}` : `TRANSCRIPTION DU ${titre}`),
    centre(guild?.name || ''),
    `╚${'═'.repeat(LARGEUR)}╝`,
    '',
    motif ? ` Motif        : ${motif}` : null,
    ` Salon        : ${salon.name}`,
    auteurId ? ` Ouvert par   : ${noms.get(auteurId) ? `@${noms.get(auteurId)}` : auteurId}` : null,
    ` Ouvert le    : ${quand(debut)}`,
    ` Fermé le     : ${quand(fin)}`,
    ` Resté ouvert : ${duree(fin - debut)}`,
    fermePar ? ` Fermé par    : @${fermePar.username}` : null,
    ` Messages     : ${messages.length}${coupee ? ` (les ${PLAFOND} derniers : le ticket en comptait davantage)` : ''}`,
    ` Participants : ${participants.join(', ') || 'aucun'}`,
    ' Les fichiers joints au ticket ne sont pas conservés : seul leur nom est noté.',
    '',
    barre,
    '  CONVERSATION',
    barre,
    '',
  ].filter((ligne) => ligne !== null);

  const corps = [];
  for (const m of messages) {
    const lignes = [];
    if (m.content?.trim()) lignes.push(...dire(m.content.trim()).split('\n'));
    for (const embed of m.embeds || []) {
      const rendu = lignesDUnEncart(embed, dire);
      if (rendu.length) lignes.push('[encart]', ...rendu.map((l) => `  ${l}`));
    }
    for (const pj of valeurs(m.attachments)) {
      // Les bannières et le trait du bot habillent ses messages : ce ne sont pas des pièces du ticket
      if (m.author?.id === moi && /^poulpi-(banniere|trait)/.test(pj.name || '')) continue;
      lignes.push(`[fichier] ${pj.name || 'sans nom'}`);
    }
    for (const autocollant of valeurs(m.stickers)) lignes.push(`[autocollant] ${autocollant.name}`);
    corps.push(
      `[${quand(instant(m))}] ${nomDe(m.author)}${m.author?.bot ? ' [BOT]' : ''}${m.editedTimestamp ? ' (modifié)' : ''}`,
      ...(lignes.length ? lignes : ['(message vide)']).map((l) => `   ${l}`),
      '',
    );
  }

  const texte = [...entete, ...corps, barre, `  Fin de la transcription · ${messages.length} message${messages.length > 1 ? 's' : ''}`, barre, ''].join('\n');
  return { texte, messages: messages.length, coupee, illisible };
}

/** « ticket-4821-aide.txt » : les transcriptions se retrouvent par leur numéro */
function nomDuFichier({ titre = 'TICKET', numero = 0, motif = '' } = {}) {
  // Sans accents, sans espaces : « Lot gagné » ➜ « lot-gagne »
  const propre = (mot) => String(mot).normalize('NFD').replace(/\p{M}+/gu, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
  return `${[propre(titre) || 'ticket', numero || '', propre(motif)].filter(Boolean).join('-').slice(0, 80)}.txt`;
}

/**
 * À la fermeture d'un salon privé : sa transcription, si le serveur l'a demandée. À appeler
 * AVANT la suppression du salon. Ne lève jamais d'erreur : un ticket se ferme toujours.
 * @returns {Promise<{ ligne: string, fichiers: AttachmentBuilder[] }>} la ligne à écrire dans le log, et le fichier à y joindre
 */
async function pourLeJournal(salon, reglages, infos = {}) {
  const rien = (ligne = '') => ({ ligne, fichiers: [] });
  if (!voulue(reglages)) return rien();
  const logs = Journal.salonDesLogs(salon?.guild, reglages);
  if (!logs) return rien();
  if (!logs.permissionsFor(salon.guild.members.me)?.has(PermissionFlagsBits.AttachFiles)) {
    return rien('**Transcription** ➜ non jointe : il me manque « Joindre des fichiers » dans ce salon');
  }
  try {
    const copie = await construire(salon, infos);
    if (!copie) return rien('**Transcription** ➜ aucun message à transcrire');
    if (copie.illisible) return rien('**Transcription** ➜ indisponible : Discord ne me donne pas le contenu des messages (accès « Message Content Intent »)');
    const fichier = new AttachmentBuilder(Buffer.from(copie.texte, 'utf-8'), { name: nomDuFichier(infos) });
    return {
      ligne: `**Transcription** ➜ en pièce jointe · ${copie.messages} message${copie.messages > 1 ? 's' : ''}${copie.coupee ? ` (les ${PLAFOND} derniers)` : ''}`,
      fichiers: [fichier],
    };
  } catch (e) {
    console.error('[transcription] non faite :', e.message);
    return rien('**Transcription** ➜ indisponible : je n\'ai pas pu relire le ticket');
  }
}

module.exports = { PLAFOND, voulue, active, possible, toutLire, construire, nomDuFichier, pourLeJournal };
