// ─────────────────────────────────────────────────────────────
//  habillage.js — la bannière en haut d'un encart, le trait en bas
//
//  Les encarts publics du bot portent une BANNIÈRE : une image dessinée
//  par le bot (le nom du serveur et le titre sur la nuit, puis un grand
//  aplat à la couleur de l'encart où le sujet est dessiné : une boîte aux
//  lettres pour les tickets, un cadeau pour un giveaway…). Un encart Discord
//  n'a pas de place pour une image en tête : la bannière occupe donc un
//  PREMIER encart, sans texte, collé au suivant. Ils se terminent par un
//  TRAIT : une fine ligne à leur couleur, qui les cale tous à la même
//  largeur.
//
//  Chaque serveur choisit avec /config (« Images des encarts ») : tout (par défaut), le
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
//      await Habillage.repondre(interaction, { embeds: [encart] }, { motif: 'serveur' });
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

/** Ce qu'un serveur peut choisir avec /config (« Images des encarts ») */
const MODES = ['tout', 'trait', 'aucune'];
const mode = (reglages) => (MODES.includes(reglages?.images) ? reglages.images : MODES[0]);

/**
 * Les bannières : sur chacune, le sujet est dessiné sur l'aplat de couleur.
 *   titre        le grand mot ;
 *   phrase       la ligne du dessous ;
 *   scene        le dessin du sujet : une clé de utils/scenes.js (« poulpi » : c'est Poulpi lui-même) ;
 *   icone        l'émoji du même sujet (utils/emojis.js), pour qui en a besoin ;
 *   sansServeur  le nom du serveur n'y figure pas ;
 *   titreServeur le grand mot EST le nom du serveur (l'en-tête d'un encart libre).
 * Le titre et la phrase peuvent être donnés à l'appel (le motif d'un ticket, son heure
 * d'ouverture). Le nom d'un motif ne contient que des lettres : il est écrit dans le nom du
 * fichier de la bannière, et c'est là qu'il est relu quand le message est modifié.
 */
const MOTIFS = {
  // Les panneaux
  panneau: { titre: 'L’ÉQUIPE T’ÉCOUTE', phrase: 'Ticket, signalement, partenariat, idée', icone: 'poulpi', scene: 'poulpi' },
  tickets: { titre: 'TICKETS', phrase: 'Un salon privé avec l’équipe', icone: 'ticket', scene: 'boite' },
  signalement: { titre: 'SIGNALEMENT', phrase: 'Entre toi et l’équipe', icone: 'alerte', scene: 'bouclier' },
  partenariat: { titre: 'PARTENARIATS', phrase: 'Nos serveurs, main dans la main', icone: 'partenaire', scene: 'puzzle' },
  reglement: { titre: 'RÈGLEMENT', phrase: 'À lire avant de se lancer', icone: 'reglement', scene: 'livre' },
  presentations: { titre: 'PRÉSENTATIONS', phrase: 'Dis-nous qui tu es', icone: 'passeport', scene: 'badge' },
  roles: { titre: 'RÔLES', phrase: 'Prends ceux qui te ressemblent', icone: 'roles', scene: 'etiquettes' },
  // Ce que le bot publie
  bienvenue: { titre: 'BIENVENUE', phrase: 'Installe-toi, tu es ici chez toi', icone: 'salut', scene: 'porte' },
  giveaway: { titre: 'GIVEAWAY', phrase: 'Un cadeau à gagner', icone: 'cadeau', scene: 'cadeau' },
  sondage: { titre: 'SONDAGE', phrase: 'Une réaction, une voix', icone: 'sondage', scene: 'colonnes' },
  idee: { titre: 'IDÉE', phrase: 'Pour ou contre ? Vote dessous', icone: 'idee', scene: 'ampoule' },
  rapport: { titre: 'SIGNALEMENT', phrase: 'À traiter par l’équipe', icone: 'alerte', scene: 'bouclier' },
  ticket: { titre: 'TICKET', phrase: 'Un salon privé avec l’équipe', icone: 'ticket', scene: 'boite' },
  partenaire: { titre: 'PARTENARIAT', phrase: 'Ton ticket avec l’équipe', icone: 'partenaire', scene: 'puzzle' },
  merci: { titre: 'NOUVEAU PARTENAIRE', phrase: 'Passe lui rendre visite', icone: 'partenaire', scene: 'puzzle' },
  entete: { titre: 'MESSAGE', phrase: '', icone: 'encart', titreServeur: true, scene: 'megaphone' },
  // Les réponses publiques
  aide: { titre: 'POULPI', phrase: 'La boîte à outils de ton serveur', icone: 'poulpi', sansServeur: true, scene: 'poulpi' },
  savoir: { titre: 'LE SAVAIS-TU ?', phrase: 'La minute pieuvre', icone: 'poulpi', sansServeur: true, scene: 'poulpi' },
  boule: { titre: 'BOULE MAGIQUE', phrase: 'Elle sait tout, ou presque', icone: 'boule', sansServeur: true, scene: 'cristal' },
  piece: { titre: 'PILE OU FACE', phrase: 'La pièce décide', icone: 'piece', sansServeur: true, scene: 'jeton' },
  studio: { titre: 'STUDIO GIF', phrase: 'Anime ton logo en boucle', icone: 'image', sansServeur: true, scene: 'clap' },
  serveur: { titre: 'LE SERVEUR', phrase: 'Sa fiche, en un coup d’œil', icone: 'maison', scene: 'maison' },
  faq: { titre: 'QUESTIONS FRÉQUENTES', phrase: 'La réponse est peut-être déjà là', icone: 'loupe', scene: 'bulles' },
  profil: { titre: 'PROFIL', phrase: '', icone: 'membre', sansServeur: true, scene: 'badge' },
  // Les bannières de /annonce
  annonce: { titre: 'ANNONCE', phrase: 'Le mot de l’équipe', icone: 'encart', scene: 'megaphone' },
  nouveaute: { titre: 'NOUVEAUTÉ', phrase: 'Du neuf sur le serveur', icone: 'idee', scene: 'ampoule' },
  evenement: { titre: 'ÉVÉNEMENT', phrase: 'À ne pas manquer', icone: 'fete', scene: 'agenda' },
  important: { titre: 'IMPORTANT', phrase: 'À lire par tout le monde', icone: 'alerte', scene: 'bouclier' },
  maj: { titre: 'MISE À JOUR', phrase: 'Ce qui change', icone: 'boucle', scene: 'fusee' },
  concours: { titre: 'CONCOURS', phrase: 'À vous de jouer', icone: 'manette', scene: 'coffre' },
  // Le serveur de support : ses salons
  notifications: { titre: 'NOTIFICATIONS', phrase: 'Choisis ce que tu veux suivre', icone: 'cloche', scene: 'cloche' },
  commandes: { titre: 'COMMANDES', phrase: 'Essaie-les ici', icone: 'robot', scene: 'terminal' },
  vitrine: { titre: 'VOS SERVEURS', phrase: 'Montre ce que tu as fait', icone: 'image', scene: 'cadres' },
};

/* ─────────── Le moteur de dessin ─────────── */

let atelier; // pas encore demandé ; « null » : il manque sur l'hébergeur

/** Le moteur de dessin et les dessins, chargés à la première image. S'ils manquent, le bot marche sans image. */
function moteur() {
  if (atelier !== undefined) return atelier;
  try {
    atelier = {
      Dessin: require('./dessin'),
      Atelier: require('./emojis-atelier'),
      DESSINS: { ...require('./emojis-dessins').DESSINS, ...require('./emojis-dessins-suite').DESSINS, ...require('./emojis-dessins-plus').DESSINS },
      Mascotte: require('./mascotte'),
      SCENES: require('./scenes').SCENES,
    };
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

/**
 * Le ticket numéroté que Poulpi tient dans un ticket ouvert : le papier crème, sa souche
 * corail, la ligne de perforation et ses deux encoches, et le numéro écrit en grand.
 * Dessiné à part, puis posé penché sur la bannière.
 */
function billet(m, numero) {
  const { createCanvas, police, rectArrondi } = m.Dessin;
  const { C, TAU } = m.Atelier;
  const L = 268;
  const H = 136;
  const B = 8; // le contour d'encre
  const toile = createCanvas(L, H);
  const ctx = toile.getContext('2d');
  const PLI = 190; // la ligne de perforation
  // Le contour, puis le papier et sa souche
  rectArrondi(ctx, 0, 0, L, H, 22);
  ctx.fillStyle = C.ENCRE;
  ctx.fill();
  ctx.save();
  rectArrondi(ctx, B, B, L - B * 2, H - B * 2, 15);
  ctx.clip();
  ctx.fillStyle = C.CREME;
  ctx.fillRect(0, 0, L, H);
  ctx.fillStyle = C.CORAIL;
  ctx.fillRect(PLI, 0, L - PLI, H);
  ctx.fillStyle = C.CREME_OMBRE;
  ctx.fillRect(B, H - B - 14, PLI - B, 14);
  ctx.fillStyle = C.CORAIL_OMBRE;
  ctx.fillRect(PLI, H - B - 14, L - PLI, 14);
  ctx.restore();
  // La perforation : des points d'encre, et une encoche à chaque bout
  ctx.fillStyle = C.ENCRE;
  for (let y = 32; y <= H - 30; y += 15) { ctx.beginPath(); ctx.arc(PLI, y, 3.4, 0, TAU); ctx.fill(); }
  for (const y of [0, H]) { ctx.beginPath(); ctx.arc(PLI, y, 17, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'destination-out';
  for (const y of [0, H]) { ctx.beginPath(); ctx.arc(PLI, y, 10, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  // Le numéro
  ctx.fillStyle = C.ENCRE;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = police(700, 19);
  ctx.fillText('TICKET N°', (B + PLI) / 2, 46);
  const texte = String(numero).padStart(4, '0').slice(-6);
  let taille = 62;
  ctx.font = police(800, taille);
  while (taille > 34 && ctx.measureText(texte).width > PLI - B - 30) { taille -= 4; ctx.font = police(800, taille); }
  ctx.fillText(texte, (B + PLI) / 2, 104);
  // Sur la souche : trois traits, comme un code
  ctx.fillStyle = C.CREME;
  for (const [y, l] of [[38, 34], [60, 22], [82, 34]]) { rectArrondi(ctx, PLI + 22, y, l, 9, 4.5); ctx.fill(); }
  return toile;
}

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

/**
 * Dessine une bannière. À gauche, sur la nuit : le nom du serveur, le grand titre, la phrase.
 * À droite, un grand aplat à la couleur de l'encart, coupé en biais : le dessin du sujet
 * (utils/scenes.js) y est posé sur un sol, entre quelques formes simples. Aucun thème : la
 * bannière va à n'importe quel serveur. Poulpi ne se montre que sur ses propres bannières
 * (l'aide, le panneau, le savais-tu). Des aplats seulement : ni dégradé, ni ombre floue.
 */
function dessinerBanniere(m, motif, hex, serveur, { titre: titreVoulu = '', phrase: phraseVoulue, numero = 0 } = {}) {
  const { createCanvas, police, rectArrondi } = m.Dessin;
  const { dessinerIcone, TAU } = m.Atelier;
  const p = config.palette;
  const { icone, sansServeur, titreServeur } = MOTIFS[motif];
  const accent = lisible(hex);
  const nomDuServeur = nomAffichable(serveur);
  const titre = String(titreVoulu || (titreServeur && nomDuServeur) || MOTIFS[motif].titre).toUpperCase();
  const phrase = phraseVoulue ?? MOTIFS[motif].phrase;
  // Le nom du serveur, en petit au-dessus du titre : sauf quand il EST le titre
  const nom = sansServeur || (titreServeur && nomDuServeur && !titreVoulu) ? '' : nomDuServeur;

  const toile = createCanvas(LARGEUR, HAUTEUR);
  const ctx = toile.getContext('2d');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Les coins arrondis : hors de la carte, l'image est transparente
  rectArrondi(ctx, 0, 0, LARGEUR, HAUTEUR, 30);
  ctx.clip();
  ctx.fillStyle = p.nuit;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  // À droite, l'aplat de couleur, coupé en biais, et son liseré crème
  const HAUT = 790; // où le biais touche le haut de l'image
  const BAS = 706; // et le bas
  ctx.fillStyle = hex;
  ctx.beginPath();
  ctx.moveTo(HAUT, 0);
  ctx.lineTo(LARGEUR, 0);
  ctx.lineTo(LARGEUR, HAUTEUR);
  ctx.lineTo(BAS, HAUTEUR);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.creme;
  ctx.beginPath();
  ctx.moveTo(HAUT - 12, 0);
  ctx.lineTo(HAUT, 0);
  ctx.lineTo(BAS, HAUTEUR);
  ctx.lineTo(BAS - 12, HAUTEUR);
  ctx.closePath();
  ctx.fill();
  // Le décor, dans la couleur : tout ce qui suit reste dans l'aplat
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(HAUT, 0);
  ctx.lineTo(LARGEUR, 0);
  ctx.lineTo(LARGEUR, HAUTEUR);
  ctx.lineTo(BAS, HAUTEUR);
  ctx.closePath();
  ctx.clip();
  // Des formes simples, un ton à côté (plus sombres sur une couleur claire, plus claires sinon) :
  // des anneaux, des croix, des pastilles. Rien qui raconte un thème : la bannière va à tout serveur.
  const ton = clarte(hex) < 0.3 ? meler(hex, '#ffffff', 0.2) : meler(hex, '#000000', 0.16);
  ctx.strokeStyle = ton;
  ctx.fillStyle = ton;
  ctx.lineWidth = 6;
  for (const [bx, by, r] of [[1150, 44, 20], [836, 52, 11], [1128, 196, 9]]) {
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, TAU);
    ctx.stroke();
  }
  for (const [bx, by, d] of [[1172, 118, 10], [820, 150, 8], [866, 96, 6]]) {
    ctx.beginPath();
    ctx.moveTo(bx - d, by);
    ctx.lineTo(bx + d, by);
    ctx.moveTo(bx, by - d);
    ctx.lineTo(bx, by + d);
    ctx.stroke();
  }
  for (const [bx, by, r] of [[1104, 32, 5], [802, 100, 5], [1180, 168, 6], [846, 196, 4]]) {
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, TAU);
    ctx.fill();
  }
  // Le sol : une bande plus sombre, la couleur de l'encart tirée vers la nuit
  const SOL = 232;
  ctx.fillStyle = meler(hex, p.nuit, 0.7);
  ctx.fillRect(BAS - 20, SOL, LARGEUR - BAS + 20, HAUTEUR - SOL);
  const CX = 992;
  // L'ombre du sujet, sur le sol
  ctx.fillStyle = meler(hex, p.nuit, 0.86);
  ctx.beginPath();
  ctx.ellipse(CX, SOL + 9, 112, 9, 0, 0, TAU);
  ctx.fill();

  // Le sujet, posé sur le sol : un dessin de utils/scenes.js
  const scene = MOTIFS[motif].scene;
  if (numero) {
    // Un ticket ouvert : le ticket numéroté, planté de travers dans le sable
    const ticket = billet(m, numero);
    ctx.save();
    ctx.translate(CX, 128);
    ctx.rotate(-0.12);
    ctx.scale(0.94, 0.94);
    ctx.drawImage(ticket, -ticket.width / 2, -ticket.height / 2);
    ctx.restore();
  } else if (scene === 'poulpi' || !m.SCENES[scene]) {
    // Poulpi lui-même : seulement sur ses propres bannières. Un disque sombre est derrière
    // lui : sans lui, il se perdrait dans une couleur proche de la sienne.
    ctx.fillStyle = meler(hex, p.nuit, 0.84);
    ctx.beginPath();
    ctx.arc(CX, 122, 108, 0, TAU);
    ctx.fill();
    const k = 232 / m.Mascotte.LARGEUR;
    ctx.save();
    ctx.translate(CX, SOL - (m.Mascotte.HAUTEUR * k) / 2);
    ctx.scale(k, k);
    ctx.translate(-m.Mascotte.CENTRE.x, -m.Mascotte.CENTRE.y);
    m.Mascotte.dessiner(ctx, { bulles: false });
    ctx.restore();
  } else {
    const COTE = 236;
    ctx.drawImage(dessinerIcone(m.SCENES[scene], COTE), CX - COTE / 2, SOL - COTE * 0.945);
  }
  ctx.restore();

  // À gauche : le nom du serveur, le grand titre, puis la pastille de couleur et la phrase
  const X = 60;
  const PLACE = 626;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Le titre rapetisse jusqu'à tenir ; s'il ne tient toujours pas, il est coupé
  let taille = 92;
  ctx.font = police(800, taille);
  while (taille > 46 && ctx.measureText(titre).width > PLACE) {
    taille -= 4;
    ctx.font = police(800, taille);
  }
  const ecrit = tronquer(ctx, titre, PLACE);
  // Un titre plus petit est moins haut : le nom du serveur descend et le titre remonte
  // d'autant, pour que le bloc reste serré et au milieu de la bannière
  const serre = ((92 - taille) * 0.7) / 2;
  if (nom) {
    // Le nom du serveur, en petites capitales espacées
    ctx.font = police(700, 26);
    ctx.fillStyle = accent;
    let court = nom;
    while (court.length > 3 && largeurEspacee(ctx, court, 3) > PLACE) court = `${court.slice(0, -2).trimEnd()}…`;
    ecrireEspace(ctx, court, X + 2, 60 + serre, 3);
  }
  ctx.font = police(800, taille);
  ctx.fillStyle = p.creme;
  // Sous le nom du serveur, le titre garde la place de ses accents (RÈGLEMENT, RÔLES)
  const base = (nom ? 160 : 146) - serre;
  ctx.fillText(ecrit, X, base);

  const ligne = base + 54;
  rectArrondi(ctx, X + 2, ligne - 18, 58, 10, 5);
  ctx.fillStyle = accent;
  ctx.fill();
  if (phrase) {
    ctx.font = police(500, 32);
    ctx.fillStyle = p.cremeDoux;
    ctx.fillText(tronquer(ctx, phrase, PLACE - 82), X + 76, ligne);
  }
  return toile.toBuffer('image/png');
}

/** Dessine le trait : une ligne aux bouts ronds, qui finit en deux bulles */
function dessinerTrait(m, hex) {
  const { createCanvas, rectArrondi } = m.Dessin;
  const { TAU } = m.Atelier;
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
 * @param {number} [o.numero]  - le numéro d'un ticket : Poulpi tient le ticket qui le porte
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
 * Habille un message avant de l'envoyer, selon ce que le serveur a choisi (/config (« Images des encarts »)).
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
  mode, nomBanniere, nomAffichable, lisible, versHex, meler, clarte, banniere, trait,
  estLeTrait, motifDe, sansTrait, peutJoindre, manque, poser, reposer,
  envoyer, repondre, completer, modifier, actualiser,
};
