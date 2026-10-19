// ─────────────────────────────────────────────────────────────
//  habillage.js — la bannière en haut d'un encart, le trait en bas
//
//  Les encarts publics du bot portent une BANNIÈRE : une image dessinée
//  par le bot dans le style de son logo. La couleur de l'encart en aplat,
//  le sujet dessiné au trait blanc (utils/traits.js : un livre pour le
//  règlement, une ampoule pour les idées…), le nom du serveur et le titre.
//  Sur une couleur claire, le trait et le texte passent à l'encre sombre :
//  la bannière va à n'importe quel serveur, quel que soit son thème.
//  Un encart Discord n'a pas de place pour une image en tête : la bannière
//  occupe donc un PREMIER encart, sans texte, collé au suivant. Ils se
//  terminent par un TRAIT : une fine ligne à leur couleur, qui les cale
//  tous à la même largeur.
//
//  Chaque serveur choisit avec /poulpi (« Images des encarts ») : tout (par défaut), le
//  trait seul, ou aucune image. Sans la permission « Joindre des
//  fichiers » dans un salon, ou si le moteur de dessin manque sur
//  l'hébergeur, l'encart part sans image : rien ne casse.
//
//  Rien n'est gardé par le bot. Quand il modifie un de ses messages, il
//  relit son habillage dans le message lui-même (le nom du fichier de la
//  bannière dit quel motif redessiner) et le refait : un encart relu chez
//  Discord ne sait plus retrouver ses images tout seul.
//
//      await Habillage.envoyer(salon, { embeds: [encart] }, { reglages, motif: 'tickets' });
//      await Habillage.repondre(interaction, { embeds: [encart] }, { motif: 'idee' });
//      await Habillage.modifier(message, { embeds: [nouveau] });
// ─────────────────────────────────────────────────────────────

const { EmbedBuilder, AttachmentBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const { contenu } = require('./encarts');

const LARGEUR = 1200;
const HAUTEUR = 260;
const HAUTEUR_TRAIT = 18;

const NOM_TRAIT = 'poulpi-trait.png';
const nomBanniere = (motif) => `poulpi-banniere-${motif}.png`;
const FORME_BANNIERE = /^poulpi[-_]banniere[-_]([a-z]+)\.png$/i;

/** Ce qu'un serveur peut choisir avec /poulpi (« Images des encarts ») */
const MODES = ['tout', 'trait', 'aucune'];
const mode = (reglages) => (MODES.includes(reglages?.images) ? reglages.images : MODES[0]);

/**
 * Les bannières : sur chacune, le sujet est dessiné au trait sur la couleur de l'encart.
 *   titre        le grand mot ;
 *   phrase       la ligne du dessous ;
 *   sujet        le dessin, au trait : une clé de utils/traits.js (« poulpi » : c'est Poulpi lui-même) ;
 *   icone        l'émoji du même sujet (utils/emojis.js), pour qui en a besoin ;
 *   sansServeur  le nom du serveur n'y figure pas ;
 *   titreServeur le grand mot EST le nom du serveur (l'en-tête d'un encart libre).
 * Le titre et la phrase peuvent être donnés à l'appel (le motif d'un ticket, son heure
 * d'ouverture). Le nom d'un motif ne contient que des lettres : il est écrit dans le nom du
 * fichier de la bannière, et c'est là qu'il est relu quand le message est modifié.
 */
const MOTIFS = {
  // Les panneaux
  panneau: { titre: 'L’ÉQUIPE T’ÉCOUTE', phrase: 'Ticket, signalement, partenariat, idée', icone: 'poulpi', sujet: 'poulpi' },
  tickets: { titre: 'TICKETS', phrase: 'Un salon privé avec l’équipe', icone: 'ticket', sujet: 'ticket' },
  signalement: { titre: 'SIGNALEMENT', phrase: 'Entre toi et l’équipe', icone: 'alerte', sujet: 'bouclier' },
  partenariat: { titre: 'PARTENARIATS', phrase: 'Nos serveurs, ensemble', icone: 'partenaire', sujet: 'puzzle' },
  reglement: { titre: 'RÈGLEMENT', phrase: 'À lire avant de se lancer', icone: 'reglement', sujet: 'livre' },
  presentations: { titre: 'PRÉSENTATIONS', phrase: 'Dis-nous qui tu es', icone: 'passeport', sujet: 'badge' },
  roles: { titre: 'RÔLES', phrase: 'Prends ceux qui te ressemblent', icone: 'roles', sujet: 'etiquettes' },
  idees: { titre: 'BOÎTE À IDÉES', phrase: 'Propose une idée, tout le monde vote', icone: 'idee', sujet: 'ampoule' },
  // Ce que le bot publie
  bienvenue: { titre: 'BIENVENUE', phrase: 'Installe-toi, tu es ici chez toi', icone: 'salut', sujet: 'porte' },
  giveaway: { titre: 'GIVEAWAY', phrase: 'Un cadeau à gagner', icone: 'cadeau', sujet: 'cadeau' },
  sondage: { titre: 'SONDAGE', phrase: 'Une réaction, une voix', icone: 'sondage', sujet: 'colonnes' },
  idee: { titre: 'IDÉE', phrase: 'Pour ou contre ? Vote dessous', icone: 'idee', sujet: 'ampoule' },
  rapport: { titre: 'SIGNALEMENT', phrase: 'À traiter par l’équipe', icone: 'alerte', sujet: 'bouclier' },
  ticket: { titre: 'TICKET', phrase: 'Un salon privé avec l’équipe', icone: 'ticket', sujet: 'ticket' },
  partenaire: { titre: 'PARTENARIAT', phrase: 'Ton ticket avec l’équipe', icone: 'partenaire', sujet: 'puzzle' },
  merci: { titre: 'NOUVEAU PARTENAIRE', phrase: 'Passe lui rendre visite', icone: 'partenaire', sujet: 'puzzle' },
  entete: { titre: 'MESSAGE', phrase: '', icone: 'encart', titreServeur: true, sujet: 'megaphone' },
  faq: { titre: 'QUESTIONS FRÉQUENTES', phrase: 'La réponse est peut-être déjà là', icone: 'loupe', sujet: 'bulles' },
  // Les bannières des annonces
  annonce: { titre: 'ANNONCE', phrase: 'Le mot de l’équipe', icone: 'encart', sujet: 'megaphone' },
  nouveaute: { titre: 'NOUVEAUTÉ', phrase: 'Du neuf sur le serveur', icone: 'idee', sujet: 'ampoule' },
  evenement: { titre: 'ÉVÉNEMENT', phrase: 'À ne pas manquer', icone: 'fete', sujet: 'agenda' },
  important: { titre: 'IMPORTANT', phrase: 'À lire par tout le monde', icone: 'alerte', sujet: 'bouclier' },
  maj: { titre: 'MISE À JOUR', phrase: 'Ce qui change', icone: 'boucle', sujet: 'fusee' },
  concours: { titre: 'CONCOURS', phrase: 'À vous de jouer', icone: 'manette', sujet: 'trophee' },
  // Le serveur de support : ses salons
  notifications: { titre: 'NOTIFICATIONS', phrase: 'Choisis ce que tu veux suivre', icone: 'cloche', sujet: 'cloche' },
  commandes: { titre: 'À TOI DE JOUER', phrase: 'Essaie Poulpi ici', icone: 'robot', sujet: 'terminal' },
  vitrine: { titre: 'VOS SERVEURS', phrase: 'Montre ce que tu as fait', icone: 'image', sujet: 'cadres' },
  statut: { titre: 'STATUT', phrase: 'Poulpi est-il en ligne ?', icone: 'ok', sujet: 'statut' },
  liens: { titre: 'LIENS UTILES', phrase: 'Les adresses officielles de Poulpi', icone: 'lien', sujet: 'lien' },
  aiderapide: { titre: 'AIDE RAPIDE', phrase: 'Une petite question, sans ticket', icone: 'question', sujet: 'eclair' },
  tutoriels: { titre: 'TUTORIELS', phrase: 'Chaque panneau, pas à pas', icone: 'reglement', sujet: 'liste' },
  bugs: { titre: 'BUGS CONNUS', phrase: 'Repérés, et bientôt corrigés', icone: 'insecte', sujet: 'insecte' },
  beta: { titre: 'BÊTA', phrase: 'Les nouveautés avant tout le monde', icone: 'eprouvette', sujet: 'eprouvette' },
  equipe: { titre: 'L’ÉQUIPE', phrase: 'Les consignes et les nouvelles', icone: 'encart', sujet: 'megaphone' },
  formation: { titre: 'FORMATION', phrase: 'Bien débuter au support', icone: 'membre', sujet: 'pousse' },
};

/* ─────────── Le moteur de dessin ─────────── */

let atelier; // pas encore demandé ; « null » : il manque sur l'hébergeur

/** Le moteur de dessin et les sujets au trait, chargés à la première image. S'ils manquent, le bot marche sans image. */
function moteur() {
  if (atelier !== undefined) return atelier;
  try {
    atelier = { Dessin: require('./dessin'), Traits: require('./traits') };
  } catch (e) {
    console.error('[habillage] moteur de dessin indisponible, les encarts partent sans image :', e.message);
    atelier = null;
  }
  return atelier;
}

/** Une couleur d'encart (un nombre) ➜ « #f0795a » */
const versHex = (couleur) => `#${(Number.isInteger(couleur) ? couleur : config.couleur).toString(16).padStart(6, '0').slice(-6)}`;

/** La couleur, éclaircie si elle se perdrait sur le fond de nuit des bannières */
function lisible(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lumiere = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lumiere >= 0.3) return hex;
  // Un mélange avec le crème : la teinte reste, la ligne se voit
  const part = 0.55 - lumiere;
  const [cr, cg, cb] = [0xed, 0xe6, 0xd6];
  return `#${[r + (cr - r) * part, g + (cg - g) * part, b + (cb - b) * part].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Le nom d'un serveur tel que la police sait l'écrire, en capitales. La police du bot ne
 * connaît que l'alphabet latin : un nom qui perdrait trop de ses lettres n'est pas écrit du tout.
 */
function nomAffichable(nom) {
  const entier = String(nom ?? '').replace(/\s+/g, ' ').trim();
  // Gardés : les lettres latines, les chiffres, l'espace et la ponctuation courante
  const garde = entier.replace(/[^\p{Script=Latin}\p{Nd}\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e’‘“”«»–…·]/gu, '').replace(/\s+/g, ' ').trim();
  const lettres = (t) => [...t].filter((c) => /[\p{L}\p{Nd}]/u.test(c)).length;
  if (lettres(garde) < 2 || lettres(garde) < lettres(entier) * 0.6) return '';
  return garde.toUpperCase();
}

/* Les images déjà dessinées, en mémoire seulement : une bannière par motif, couleur et nom de serveur */
const MAX_BANNIERES = 60;
const MAX_TRAITS = 200;
const bannieres = new Map();
const traits = new Map();

function garder(reserve, cle, valeur, max) {
  if (reserve.size >= max) reserve.delete(reserve.keys().next().value);
  reserve.set(cle, valeur);
  return valeur;
}

/** Le texte, raccourci d'une ellipse s'il dépasse la largeur */
function tronquer(ctx, texte, largeur) {
  if (ctx.measureText(texte).width <= largeur) return texte;
  let t = texte;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > largeur) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Écrit un texte en espaçant ses lettres (les petites capitales du nom du serveur) */
function ecrireEspace(ctx, texte, x, base, pas) {
  let position = x;
  for (const lettre of texte) {
    ctx.fillText(lettre, position, base);
    position += ctx.measureText(lettre).width + pas;
  }
}
const largeurEspacee = (ctx, texte, pas) => [...texte].reduce((somme, lettre) => somme + ctx.measureText(lettre).width + pas, 0);

/** Une couleur « #rrggbb » mêlée à une autre : part = 0 la laisse, 1 la remplace */
function meler(hex, vers, part) {
  const lire = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [lire(hex), lire(vers)];
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * part).toString(16).padStart(2, '0')).join('')}`;
}

/** La clarté d'une couleur, de 0 (noir) à 1 (blanc) */
function clarte(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** La luminance d'une couleur « #rrggbb », au sens des écrans (0 : noir, 1 : blanc) */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** L'encre d'une bannière sur une couleur claire (sur les autres, elle est blanche) */
const ENCRE_SOMBRE = '#1c1a21';
/** Au-delà de cette luminance, le blanc ne se lit plus : l'encre passe au sombre */
const CLAIRE = 0.42;

/**
 * Dessine une bannière, dans le style du logo de Poulpi : la couleur de l'encart en aplat,
 * deux grands ronds un ton à côté, et le sujet dessiné au trait (utils/traits.js) ; à gauche,
 * le nom du serveur, le grand titre et la phrase. Blanc sur la couleur, encre sombre sur une
 * couleur claire. Aucun thème : la bannière va à n'importe quel serveur. Des aplats seulement :
 * ni dégradé, ni ombre.
 */
function dessinerBanniere(m, motif, hex, serveur, { titre: titreVoulu = '', phrase: phraseVoulue, numero = 0 } = {}) {
  const { createCanvas, police, rectArrondi } = m.Dessin;
  const { sansServeur, titreServeur, sujet } = MOTIFS[motif];
  const nomDuServeur = nomAffichable(serveur);
  const titre = String(titreVoulu || (titreServeur && nomDuServeur) || MOTIFS[motif].titre).toUpperCase();
  const phrase = phraseVoulue ?? MOTIFS[motif].phrase;
  // Le nom du serveur, en petit au-dessus du titre : sauf quand il EST le titre
  const nom = sansServeur || (titreServeur && nomDuServeur && !titreVoulu) ? '' : nomDuServeur;
  const claire = luminance(hex) > CLAIRE;
  const encre = claire ? ENCRE_SOMBRE : '#ffffff';
  const douce = claire ? 'rgba(28, 26, 33, 0.64)' : 'rgba(255, 255, 255, 0.74)';

  const toile = createCanvas(LARGEUR, HAUTEUR);
  const ctx = toile.getContext('2d');
  // Les coins arrondis : hors de la carte, l'image est transparente
  rectArrondi(ctx, 0, 0, LARGEUR, HAUTEUR, 26);
  ctx.clip();
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  // À droite, le sujet au trait, devant deux grands ronds à peine plus clairs (plus sombres sur une couleur claire)
  const CX = 1010;
  const CY = 128;
  const vers = claire ? '#000000' : '#ffffff';
  for (const [rayon, part] of [[250, claire ? 0.04 : 0.035], [168, 0.07]]) {
    ctx.fillStyle = meler(hex, vers, part);
    ctx.beginPath();
    ctx.arc(CX, CY, rayon, 0, Math.PI * 2);
    ctx.fill();
  }
  m.Traits.dessiner(ctx, sujet, { x: CX, y: CY, taille: 190, encre, numero, police });

  // À gauche : le nom du serveur, le grand titre, la phrase. Le bloc reste au milieu de la hauteur.
  const X = 60;
  const PLACE = 700;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let base = nom ? 82 : 128;
  if (!phrase) base += 23;
  if (nom) {
    ctx.font = police(700, 22);
    ctx.fillStyle = douce;
    let court = nom;
    while (court.length > 3 && largeurEspacee(ctx, court, 3.5) > PLACE) court = `${court.slice(0, -2).trimEnd()}…`;
    ecrireEspace(ctx, court, X + 2, base, 3.5);
    base += 74;
  }
  // Le titre rapetisse jusqu'à tenir ; s'il ne tient toujours pas, il est coupé
  let taille = 70;
  ctx.font = police(800, taille);
  while (taille > 40 && ctx.measureText(titre).width > PLACE) {
    taille -= 2;
    ctx.font = police(800, taille);
  }
  ctx.fillStyle = encre;
  ctx.fillText(tronquer(ctx, titre, PLACE), X, base);
  if (phrase) {
    ctx.font = police(500, 27);
    ctx.fillStyle = douce;
    ctx.fillText(tronquer(ctx, phrase, PLACE), X + 2, base + 46);
  }
  return toile.toBuffer('image/png');
}

/** Dessine le trait : une ligne aux bouts ronds, qui finit en deux bulles */
function dessinerTrait(m, hex) {
  const { createCanvas, rectArrondi } = m.Dessin;
  const TAU = Math.PI * 2;
  const toile = createCanvas(LARGEUR, HAUTEUR_TRAIT);
  const ctx = toile.getContext('2d');
  const milieu = HAUTEUR_TRAIT / 2;
  ctx.fillStyle = hex;
  rectArrondi(ctx, 2, milieu - 4, LARGEUR - 74, 8, 4);
  ctx.fill();
  ctx.strokeStyle = hex;
  ctx.lineWidth = 4;
  for (const [x, r] of [[LARGEUR - 48, 6], [LARGEUR - 18, 4]]) {
    ctx.beginPath();
    ctx.arc(x, milieu, r, 0, TAU);
    ctx.stroke();
  }
  return toile.toBuffer('image/png');
}

/**
 * L'image d'une bannière (PNG), dessinée une fois puis gardée en mémoire.
 * @param {string} motif - une clé de MOTIFS
 * @param {object} [o]
 * @param {number} [o.couleur] - celle de l'encart
 * @param {string} [o.serveur] - le nom du serveur
 * @param {string} [o.titre]   - un autre grand mot que celui du motif
 * @param {string} [o.phrase]  - une autre ligne que celle du motif
 * @param {number} [o.numero]  - le numéro d'un ticket : le ticket est dessiné, son numéro écrit dedans
 */
function banniere(motif, { couleur, serveur = '', titre = '', phrase, numero = 0 } = {}) {
  const m = moteur();
  if (!m || !MOTIFS[motif]) return null;
  const hex = versHex(couleur);
  const dessiner = () => dessinerBanniere(m, motif, hex, serveur, { titre, phrase, numero });
  // Une bannière numérotée ne sert qu'une fois : la garder ferait une image par ticket ouvert
  if (numero) return dessiner();
  const cle = [motif, hex, MOTIFS[motif].sansServeur ? '' : nomAffichable(serveur), titre, phrase ?? ''].join('|');
  return bannieres.get(cle) || garder(bannieres, cle, dessiner(), MAX_BANNIERES);
}

/** L'image du trait (PNG) pour une couleur d'encart */
function trait(couleur) {
  const m = moteur();
  if (!m) return null;
  const hex = versHex(couleur);
  return traits.get(hex) || garder(traits, hex, dessinerTrait(m, hex), MAX_TRAITS);
}

/* ─────────── Relire l'habillage d'un message ─────────── */

/** Le nom du fichier au bout d'une adresse (« attachment://x.png », ou l'adresse que Discord en a fait) */
const nomDuFichier = (adresse) => String(adresse || '').split(/[?#]/)[0].split('/').pop();

/** Cette image d'encart est-elle le trait du bot ? */
const estLeTrait = (adresse) => nomDuFichier(adresse) === NOM_TRAIT;

/** Le motif de la bannière d'un message du bot, ou null s'il n'en a pas */
function motifDe(message) {
  const encarts = message?.embeds || [];
  if (encarts.length < 2) return null;
  const lu = FORME_BANNIERE.exec(nomDuFichier(encarts[0]?.image?.url));
  const motif = lu ? lu[1].toLowerCase() : null;
  return motif && MOTIFS[motif] ? motif : null;
}

/** L'encart, sans le trait qu'il portait quand on l'a relu dans un message */
function sansTrait(encart) {
  const copie = EmbedBuilder.from(encart);
  if (estLeTrait(copie.data.image?.url)) copie.setImage(null);
  return copie;
}

/* ─────────── Habiller ─────────── */

/** Le bot peut-il joindre une image dans ce salon ? (Hors d'un serveur, rien ne l'en empêche.) */
function peutJoindre(salon) {
  const moi = salon?.guild?.members?.me;
  if (!moi || typeof salon.permissionsFor !== 'function') return true;
  return Boolean(salon.permissionsFor(moi)?.has(PermissionFlagsBits.AttachFiles));
}

/**
 * Pose la bannière et le trait sur un message d'UN encart. Si quoi que ce soit manque
 * (le moteur de dessin, le motif), le message est rendu tel quel.
 * L'encart reçu n'est pas touché : c'est une copie qui est habillée.
 */
function vetir(charge, { motif = null, avecTrait = true, serveur = '', titre = '', phrase, numero = 0, image = null } = {}) {
  const encarts = charge?.embeds || [];
  if (encarts.length !== 1 || !moteur()) return charge;
  try {
    const corps = sansTrait(encarts[0]);
    const couleur = corps.data.color ?? config.couleur;
    const tous = [corps];
    const pieces = [];
    if (motif && MOTIFS[motif]) {
      // Une carte (utils/cartes.js) prend la place de la bannière du motif, sous le même nom de fichier
      pieces.push(new AttachmentBuilder(image || banniere(motif, { couleur, serveur, titre, phrase, numero }), { name: nomBanniere(motif) }));
      tous.unshift(new EmbedBuilder().setColor(couleur).setImage(`attachment://${nomBanniere(motif)}`));
    }
    // Le trait prend la place de l'image : un encart qui a déjà la sienne la garde
    if (avecTrait && !corps.data.image) {
      pieces.push(new AttachmentBuilder(trait(couleur), { name: NOM_TRAIT }));
      corps.setImage(`attachment://${NOM_TRAIT}`);
    }
    if (!pieces.length) return charge;
    return { ...charge, embeds: tous, files: [...(charge.files || []), ...pieces] };
  } catch (e) {
    console.error('[habillage] image non dessinée, l\'encart part sans elle :', e.message);
    return charge;
  }
}

/**
 * Habille un message avant de l'envoyer, selon ce que le serveur a choisi (/poulpi, « Images des encarts »).
 * @param {object} charge - le message : { embeds: [un encart], components… }
 * @param {object} [o]
 * @param {object} [o.reglages] - ceux du serveur
 * @param {object} [o.salon]    - le salon où il part : sans « Joindre des fichiers », pas d'image
 * @param {string} [o.motif]    - une clé de MOTIFS : la bannière. Sans motif : le trait seul.
 * @param {string} [o.serveur]  - le nom écrit sur la bannière (par défaut : celui du serveur du salon)
 * @param {string} [o.titre]    - un autre grand mot que celui du motif (le motif d'un ticket)
 * @param {string} [o.phrase]   - une autre ligne que celle du motif (« Ouvert le 10 octobre »)
 * @param {number} [o.numero]   - le numéro d'un ticket : le ticket qui le porte est dessiné
 * @param {Buffer} [o.image]    - une carte déjà dessinée (utils/cartes.js) : elle remplace la bannière du motif
 * @returns {object} le message à envoyer (le même, si rien n'est à poser)
 *
 * Un titre, une phrase ou un numéro donnés ici ne sont écrits nulle part ailleurs que sur
 * l'image : si le message est modifié plus tard, sa bannière revient à celle du motif. Les
 * messages qui en portent sont donc marqués (utils/encarts.js) pour ne pas être modifiés.
 */
function poser(charge, { reglages = null, salon = null, motif = null, serveur = null, titre = '', phrase, numero = 0, image = null } = {}) {
  const choisi = mode(reglages);
  if (choisi === 'aucune' || !peutJoindre(salon)) return charge;
  return vetir(charge, { motif: choisi === 'tout' ? motif : null, serveur: serveur ?? salon?.guild?.name ?? '', titre, phrase, numero, image });
}

/**
 * Le message qui remplace celui d'un message déjà posté, avec le MÊME habillage : sa
 * bannière s'il en avait une, son trait s'il en avait un. Les images sont redessinées et
 * jointes de nouveau ; « attachments: [] » retire celles d'avant.
 * @param {object} [o]
 * @param {boolean} [o.avecTrait] - impose le trait (vrai) ou le retire (faux), au lieu de garder ce qu'il y avait
 */
function reposer(message, charge, { avecTrait } = {}) {
  const encarts = charge?.embeds || [];
  if (encarts.length !== 1) return charge;
  const nu = { ...charge, embeds: [sansTrait(encarts[0])], attachments: [] };
  if (!peutJoindre(message?.channel)) return nu;
  const vetu = vetir(nu, {
    motif: motifDe(message),
    avecTrait: avecTrait ?? estLeTrait(contenu(message)?.image?.url),
    serveur: message?.guild?.name || '',
  });
  return { ...vetu, attachments: [] };
}

/* ─────────── Envoyer, répondre, modifier ───────────
   Chacun essaie avec les images ; si Discord les refuse faute de permission, le message part sans. */

const refusDImage = (e) => e?.code === 50013;

/**
 * Ce qu'il faut dire à qui pose un panneau quand ses images ne peuvent pas partir ('' si tout va bien) :
 * le serveur en veut, mais le bot ne peut pas joindre de fichier dans ce salon.
 */
function manque(reglages, salon) {
  if (mode(reglages) === 'aucune' || peutJoindre(salon)) return '';
  return 'Sans la permission « Joindre des fichiers » dans ce salon, mes images (bannière, trait) ne partent pas : donne-la-moi, puis recommence.';
}

/** Envoie un message habillé dans un salon */
async function envoyer(salon, charge, contexte = {}) {
  const vetu = poser(charge, { ...contexte, salon });
  if (vetu === charge) return salon.send(charge);
  try {
    return await salon.send(vetu);
  } catch (e) {
    if (!refusDImage(e)) throw e;
    return salon.send(charge);
  }
}

/** Répond à une interaction par un message habillé (les réglages et le salon sont ceux de l'interaction) */
async function repondre(interaction, charge, contexte = {}) {
  const vetu = poser(charge, { reglages: interaction.reglages, salon: interaction.channel, ...contexte });
  if (vetu === charge) return interaction.reply(charge);
  try {
    return await interaction.reply(vetu);
  } catch (e) {
    if (!refusDImage(e) || interaction.replied || interaction.deferred) throw e;
    return interaction.reply(charge);
  }
}

/** Complète une réponse mise en attente (deferReply) par un message habillé */
async function completer(interaction, charge, contexte = {}) {
  const vetu = poser(charge, { reglages: interaction.reglages, salon: interaction.channel, ...contexte });
  if (vetu === charge) return interaction.editReply(charge);
  try {
    return await interaction.editReply(vetu);
  } catch (e) {
    if (!refusDImage(e)) throw e;
    return interaction.editReply(charge);
  }
}

/** Modifie un message du bot en lui gardant son habillage */
async function modifier(message, charge, options = {}) {
  const vetu = reposer(message, charge, options);
  try {
    return await message.edit(vetu);
  } catch (e) {
    if (!refusDImage(e) || !vetu.files?.length) throw e;
    return message.edit({ ...charge, embeds: [sansTrait(charge.embeds[0])], attachments: [] });
  }
}

/** Met à jour le message sur lequel on vient de cliquer, en lui gardant son habillage */
async function actualiser(interaction, charge, options = {}) {
  const vetu = reposer(interaction.message, charge, options);
  try {
    return await interaction.update(vetu);
  } catch (e) {
    if (!refusDImage(e) || !vetu.files?.length || interaction.replied || interaction.deferred) throw e;
    return interaction.update({ ...charge, embeds: [sansTrait(charge.embeds[0])], attachments: [] });
  }
}

module.exports = {
  LARGEUR, HAUTEUR, HAUTEUR_TRAIT, NOM_TRAIT, MODES, MOTIFS,
  mode, nomBanniere, nomAffichable, lisible, versHex, meler, clarte, luminance, CLAIRE, ENCRE_SOMBRE, banniere, trait,
  estLeTrait, motifDe, sansTrait, peutJoindre, manque, poser, reposer,
  envoyer, repondre, completer, modifier, actualiser,
};
