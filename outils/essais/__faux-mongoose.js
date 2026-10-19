/* Un FAUX mongoose pour essayer le bot dans Chrome, sans Node ni base de données.
   Une base en mémoire, qui comprend ce dont utils/reglages.js se sert, et qui applique
   les règles du vrai : un chemin absent du schéma est refusé, un mauvais type aussi, et
   sans connexion une demande échoue (ou reste en attente, si « bufferCommands » n'a pas
   été coupé). Fichier d'essai : il ne part pas sur l'hébergeur. */

const exiger = (vrai, message) => { if (!vrai) throw new Error(`[faux mongoose] ${message}`); };
const copie = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

export function creerMongoose() {
  const documents = new Map(); // identifiant ➜ document
  const ecouteurs = {};
  const reglages = {};
  /** Ce que les essais règlent et relisent */
  const essais = { panne: false, lenteur: 0, refusConnexion: false, connexions: [], operations: [], documents };
  const connection = {
    readyState: 0,
    on: (evenement, f) => { (ecouteurs[evenement] ||= []).push(f); },
    emettre: (evenement) => { for (const f of ecouteurs[evenement] || []) f(); },
  };

  class Schema {
    constructor(definition, options = {}) {
      exiger(definition && typeof definition === 'object', 'schéma sans définition');
      this.definition = definition;
      this.options = options;
    }
  }

  /** Le type attendu à ce chemin du schéma (« bienvenue.salon »), ou undefined s'il n'existe pas */
  function typeDe(definition, chemin) {
    let ici = definition;
    for (const morceau of chemin.split('.')) {
      if (Array.isArray(ici)) ici = ici[0];
      if (ici === String || ici === Number || !ici || typeof ici !== 'object') return undefined;
      ici = ici[morceau];
    }
    return ici;
  }

  /** La valeur convient-elle à ce type ? */
  function convient(type, valeur) {
    if (type === String) return typeof valeur === 'string';
    if (type === Number) return typeof valeur === 'number' && Number.isFinite(valeur);
    if (Array.isArray(type)) return Array.isArray(valeur) && valeur.every((v) => convient(type[0], v));
    if (type && typeof type === 'object') return valeur && typeof valeur === 'object' && Object.entries(valeur).every(([cle, v]) => cle in type && (type[cle] === false || convient(type[cle], v)));
    return false;
  }

  const lire = (objet, chemin) => chemin.split('.').reduce((o, cle) => (o === null || o === undefined ? undefined : o[cle]), objet);
  function ecrire(objet, chemin, valeur) {
    const morceaux = chemin.split('.');
    let o = objet;
    for (const cle of morceaux.slice(0, -1)) { if (typeof o[cle] !== 'object' || o[cle] === null) o[cle] = {}; o = o[cle]; }
    o[morceaux.at(-1)] = valeur;
  }
  function effacer(objet, chemin) {
    const morceaux = chemin.split('.');
    let o = objet;
    for (const cle of morceaux.slice(0, -1)) { o = o?.[cle]; if (o === undefined || o === null) return; }
    delete o[morceaux.at(-1)];
  }

  /** Une demande à la base : s'attend (await), ou se termine par .exec() ; .lean() ne change rien ici */
  class Requete {
    constructor(nom, travail) { this.nom = nom; this.travail = travail; }
    lean() { return this; }
    exec() { return this.lancer(); }
    then(suite, echec) { return this.lancer().then(suite, echec); }
    async lancer() {
      essais.operations.push(this.nom);
      // Sans connexion : le vrai mongoose garde la demande en attente, sauf si « bufferCommands » est coupé
      if (connection.readyState !== 1) {
        if (reglages.bufferCommands !== false) return new Promise(() => {});
        throw new Error('Cannot call the operation before initial connection is complete if `bufferCommands = false`');
      }
      if (essais.lenteur) await new Promise((fait) => setTimeout(fait, essais.lenteur));
      if (essais.panne) throw new Error('connexion à la base perdue');
      return copie(this.travail());
    }
  }

  function model(nom, schema) {
    exiger(schema instanceof Schema, `modèle « ${nom} » sans schéma`);
    const { definition } = schema;
    exiger(definition._id === String, 'ce bot range un document par serveur : _id doit être un texte');

    /** Applique $set, $unset, $push et $pull à un document, en contrôlant chaque chemin */
    function appliquer(doc, maj) {
      for (const operateur of Object.keys(maj)) exiger(['$set', '$unset', '$push', '$pull'].includes(operateur), `opérateur inconnu : ${operateur}`);
      for (const [chemin, valeur] of Object.entries(maj.$set || {})) {
        const type = typeDe(definition, chemin);
        exiger(type !== undefined, `chemin absent du schéma : ${chemin}`);
        exiger(convient(type, valeur), `mauvais type pour ${chemin} : ${JSON.stringify(valeur)}`);
        exiger(!(chemin in (maj.$unset || {})), `${chemin} est à la fois posé et retiré`);
        ecrire(doc, chemin, copie(valeur));
      }
      for (const chemin of Object.keys(maj.$unset || {})) {
        exiger(typeDe(definition, chemin) !== undefined, `chemin absent du schéma : ${chemin}`);
        effacer(doc, chemin);
      }
      for (const [chemin, valeur] of Object.entries(maj.$push || {})) {
        const type = typeDe(definition, chemin);
        exiger(Array.isArray(type) && convient(type[0], valeur), `$push refusé sur ${chemin}`);
        ecrire(doc, chemin, [...(lire(doc, chemin) || []), copie(valeur)]);
      }
      for (const [chemin, filtre] of Object.entries(maj.$pull || {})) {
        exiger(Array.isArray(typeDe(definition, chemin)), `$pull refusé sur ${chemin}`);
        ecrire(doc, chemin, (lire(doc, chemin) || []).filter((element) => !Object.entries(filtre).every(([cle, v]) => element[cle] === v)));
      }
      // Comme la vraie base avec « minimize » : une section vidée disparaît
      for (const [cle, v] of Object.entries(doc)) if (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) delete doc[cle];
      return doc;
    }

    /** Un document répond-il à ce filtre ? ({ _id }, ou { 'liste.0': { $exists: true } }) */
    function repond(doc, filtre) {
      return Object.entries(filtre).every(([chemin, attendu]) => {
        const valeur = lire(doc, chemin);
        if (attendu && typeof attendu === 'object' && '$exists' in attendu) return (valeur !== undefined) === attendu.$exists;
        return valeur === attendu;
      });
    }

    const trouverOuCreer = (id, options) => {
      exiger(typeof id === 'string' && id.length > 0, 'identifiant de serveur manquant');
      if (!documents.has(id)) {
        if (!options?.upsert) return null;
        documents.set(id, { _id: id });
      }
      return documents.get(id);
    };

    const Modele = {
      modelName: nom,
      findById: (id) => new Requete('findById', () => documents.get(id) ?? null),
      findByIdAndUpdate: (id, maj, options = {}) => new Requete('findByIdAndUpdate', () => {
        exiger(options.returnDocument === 'after', 'findByIdAndUpdate : demande le document APRÈS la mise à jour (returnDocument)');
        const doc = trouverOuCreer(id, options);
        return doc ? appliquer(doc, maj) : null;
      }),
      updateOne: (filtre, maj, options = {}) => new Requete('updateOne', () => {
        const doc = trouverOuCreer(filtre._id, options);
        if (doc) appliquer(doc, maj);
        return { matchedCount: doc ? 1 : 0 };
      }),
      deleteOne: (filtre) => new Requete('deleteOne', () => ({ deletedCount: documents.delete(filtre._id) ? 1 : 0 })),
      find: (filtre = {}, projection = null) => new Requete('find', () => [...documents.values()].filter((doc) => repond(doc, filtre)).map((doc) => (projection ? Object.fromEntries([['_id', doc._id], ...Object.keys(projection).map((cle) => [cle, doc[cle]])]) : doc))),
    };
    mongoose.models[nom] = Modele;
    return Modele;
  }

  const mongoose = {
    Schema,
    models: {},
    model,
    connection,
    essais,
    set: (cle, valeur) => { reglages[cle] = valeur; },
    connect: async (adresse, options = {}) => {
      essais.connexions.push({ adresse, options });
      exiger(typeof adresse === 'string' && /^mongodb(\+srv)?:\/\//.test(adresse), `adresse de base refusée : ${adresse}`);
      if (essais.refusConnexion) throw new Error('connexion refusée');
      connection.readyState = 1;
      return mongoose;
    },
    disconnect: async () => { connection.readyState = 0; },
  };
  return mongoose;
}
