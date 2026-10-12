// ─────────────────────────────────────────────────────────────
//  ticket-motifs.js — les motifs d'un ticket
//
//  Un ticket s'ouvre pour un MOTIF. Chacun a son bouton sur le panneau,
//  ses questions dans le formulaire, son émoji dans le nom du salon et
//  son mot sur la bannière du ticket.
//
//  Ajouter un motif : une entrée dans MOTIFS, puis une ligne dans CHOIX
//  pour qu'il puisse être proposé par /ticket-panel. Les motifs « question »
//  et « bug » servent aussi au serveur de support de Poulpi (commands/support.js). Sa clé ne contient
//  que des lettres minuscules : elle est écrite dans l'identifiant de son
//  bouton et dans le sujet du salon du ticket.
//
//      titre       sur le panneau, la bannière et le journal
//      bouton      le libellé de son bouton
//      icone       un dessin de utils/emojis.js
//      salon       l'émoji standard au début du nom du salon
//      resume      la ligne qui le présente sur le panneau
//      formulaire  le titre de la fenêtre où le membre répond
//      questions   une à cinq : { id, label, long, min, max, requis, exemple }
//      accueil     ce que le membre lit en arrivant dans son ticket
// ─────────────────────────────────────────────────────────────

const MOTIFS = {
  aide: {
    titre: 'Aide',
    bouton: 'Aide',
    icone: 'outils',
    salon: '🛠️',
    resume: 'Une question, un souci sur le serveur.',
    formulaire: "Demander de l'aide",
    questions: [
      { id: 'demande', label: 'Explique ta demande', long: true, min: 10, max: 1000, exemple: 'Ce qui se passe, depuis quand, avec qui…' },
    ],
    accueil: "Un membre de l'équipe te répond ici dès que possible.",
  },
  lot: {
    titre: 'Lot gagné',
    bouton: 'Lot gagné',
    icone: 'cadeau',
    salon: '🎁',
    resume: 'Tu as gagné un giveaway : viens chercher ton lot.',
    formulaire: 'Réclamer un lot',
    questions: [
      { id: 'giveaway', label: 'Quel giveaway as-tu gagné ?', max: 100, exemple: 'Le lot, ou le jour du tirage' },
      { id: 'demande', label: 'Ce qu\'il faut savoir pour te le remettre', long: true, max: 1000, requis: false, exemple: 'Ton pseudo en jeu, ta plateforme…' },
    ],
    accueil: "L'équipe vérifie le tirage, puis te remet ton lot ici.",
  },
  // Le support d'un bot, d'un jeu, d'un projet : une question, ou un bug à signaler
  question: {
    titre: 'Question',
    bouton: 'Une question',
    icone: 'loupe',
    salon: '❓',
    resume: 'Tu ne sais pas comment faire quelque chose.',
    formulaire: 'Poser une question',
    questions: [
      { id: 'demande', label: 'Ta question', long: true, min: 10, max: 1000, exemple: 'Ce que tu veux faire, et ce que tu as déjà essayé…' },
    ],
    accueil: "Un membre de l'équipe te répond ici dès que possible.",
  },
  bug: {
    titre: 'Bug',
    bouton: 'Un bug',
    icone: 'outils',
    salon: '🐛',
    resume: 'Quelque chose ne marche pas comme prévu.',
    formulaire: 'Signaler un bug',
    questions: [
      { id: 'commande', label: 'Quelle commande, ou quel bouton ?', max: 100, exemple: '/ticket-panel, le bouton « Fermer »…' },
      { id: 'demande', label: 'Ce qui se passe, et ce que tu attendais', long: true, min: 20, max: 1000, exemple: "Ce que tu as fait, le message d'erreur, depuis quand…" },
    ],
    accueil: "Merci ! L'équipe regarde, et te tient au courant ici.",
  },
  candidature: {
    titre: 'Candidature',
    bouton: 'Candidature',
    icone: 'crayon',
    salon: '📝',
    resume: "Tu veux rejoindre l'équipe du serveur.",
    formulaire: 'Proposer sa candidature',
    questions: [
      { id: 'role', label: 'Pour quel rôle ?', max: 100, exemple: 'Modérateur, animateur, graphiste…' },
      { id: 'demande', label: 'Parle-nous de toi', long: true, min: 30, max: 1000, exemple: 'Tes disponibilités, ton expérience, ce qui te motive…' },
    ],
    accueil: "L'équipe lit ta candidature et te répond ici.",
  },
};

/** Les motifs d'un panneau posé sans rien préciser, et ceux que propose le bouton « Ticket » de /panel */
const PAR_DEFAUT = ['aide', 'lot'];

/** Ce que /ticket-panel laisse choisir (le premier est celui d'un panneau posé sans option) */
const CHOIX = [
  { nom: 'Aide et lot gagné', cles: ['aide', 'lot'] },
  { nom: 'Aide, lot gagné et candidature', cles: ['aide', 'lot', 'candidature'] },
  { nom: 'Aide et candidature', cles: ['aide', 'candidature'] },
  { nom: 'Aide seulement', cles: ['aide'] },
  { nom: 'Question et bug (le support d\'un bot, d\'un projet)', cles: ['question', 'bug'] },
];

/** Les motifs de ces clés, dans l'ordre : chacun avec sa clé. Une clé inconnue est ignorée. */
const lire = (cles) => (cles || []).filter((cle) => Object.hasOwn(MOTIFS, cle)).map((cle) => ({ cle, ...MOTIFS[cle] }));

/** Les clés écrites dans l'option de /ticket-panel (« aide,lot »), ou celles par défaut */
function depuis(valeur) {
  const cles = String(valeur || '').split(',').filter((cle) => Object.hasOwn(MOTIFS, cle));
  return cles.length ? cles : PAR_DEFAUT;
}

/** Le motif d'une clé, ou celui d'aide : un ticket ouvert avant les motifs n'en a pas */
const trouver = (cle) => (Object.hasOwn(MOTIFS, cle) ? { cle, ...MOTIFS[cle] } : { cle: 'aide', ...MOTIFS.aide });

module.exports = { MOTIFS, PAR_DEFAUT, CHOIX, lire, depuis, trouver };
