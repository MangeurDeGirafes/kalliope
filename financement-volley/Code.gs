/**
 * Tirage des paniers de Pâques — Club Volleyball de la Capitale
 * Serveur Google Apps Script. Un seul site pour toutes les équipes du club.
 *
 *  - Formulaire de vente : <url de l'application>               (mot de passe de l'équipe demandé)
 *  - Tableau de bord     : <url de l'application>?page=gerant   (code gérant ou code administrateur)
 *
 * Données : feuille Google, onglets « Équipes », « Athlètes », « Ventes », « Config ».
 */

var PRIX_UN = 5;        // 1 billet : 5 $
var PRIX_CINQ = 20;     // 5 billets : 20 $
var MAX_BILLETS = 100;  // garde-fou par vente

var H_VENTES = ['ID', 'Date', 'Équipe', 'Athlète', 'Acheteur', 'Téléphone', 'Nb billets', 'Montant ($)',
                'Paiement', 'Argent reçu', 'Billet début', 'Billet fin', 'Note'];
var H_ATHLETES = ['Équipe', 'Nom', 'Objectif ($)'];
var H_EQUIPES = ['Équipe', 'Mot de passe vendeurs', 'Code gérant'];
// Index (0-based) des colonnes de « Ventes »
var V = { id: 0, date: 1, equipe: 2, athlete: 3, acheteur: 4, tel: 5, nb: 6, montant: 7, paiement: 8,
          recu: 9, debut: 10, fin: 11, note: 12 };

/* ---------- Pages ---------- */

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    ensureSetup_();
  } catch (err) {
    return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:20px">Erreur de configuration : ' +
      String(err.message).replace(/</g, '&lt;') + '</p>');
  }
  var t = HtmlService.createTemplateFromFile(p.page === 'gerant' ? 'Gerant' : 'Client');
  t.athlete = p.athlete || '';
  t.url = ScriptApp.getService().getUrl();
  return t.evaluate()
    .setTitle('Tirage des paniers de Pâques')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ---------- Feuille ---------- */

/** Fonctionne que le script soit relié à une feuille (Extensions → Apps Script) ou non. */
function ss_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (ss) return ss;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  ss = SpreadsheetApp.create('Paniers de Pâques 2027');
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function sheet_(nom) { return ss_().getSheetByName(nom); }

/** À lancer une fois depuis l'éditeur (Exécuter) : crée les onglets et affiche le lien de la feuille. */
function setup() {
  ensureSetup_();
  Logger.log('Feuille : ' + ss_().getUrl());
  Logger.log('Code administrateur actuel : ' + config_().admin + ' (à changer dans l’onglet Config)');
}

function entetes_(sh, h) {
  sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
  sh.setFrozenRows(1);
}

function ensureSetup_() {
  var ss = ss_();
  var v = ss.getSheetByName('Ventes');
  if (!v) { v = ss.insertSheet('Ventes'); entetes_(v, H_VENTES); }
  else if (String(v.getRange(1, 3).getValue()) !== 'Équipe') { v.insertColumnBefore(3); entetes_(v, H_VENTES); }

  var a = ss.getSheetByName('Athlètes');
  if (!a) { a = ss.insertSheet('Athlètes'); entetes_(a, H_ATHLETES); }
  else if (String(a.getRange(1, 1).getValue()) !== 'Équipe') { a.insertColumnBefore(1); entetes_(a, H_ATHLETES); }

  var q = ss.getSheetByName('Équipes');
  if (!q) {
    q = ss.insertSheet('Équipes'); entetes_(q, H_EQUIPES);
    q.getRange('B:C').setNumberFormat('@');
    // Équipe d'essai pour tester tout de suite (à effacer ensuite dans la feuille)
    q.appendRow(['Équipe test', 'test', 'gerant-test']);
    if (a.getLastRow() < 2) a.appendRow(['Équipe test', 'Athlète test', 100]);
  }

  var c = ss.getSheetByName('Config');
  if (!c) {
    c = ss.insertSheet('Config');
    c.getRange(1, 1, 3, 2).setValues([
      ['Paramètre', 'Valeur'],
      ['Code administrateur', 'club2027'],
      ['Objectif par défaut ($)', 100]
    ]);
    c.getRange(1, 1, 1, 2).setFontWeight('bold');
    c.setColumnWidth(1, 220);
  } else {
    // Feuille créée par la première version : ajouter les paramètres manquants
    var cles = c.getRange(1, 1, Math.max(c.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]).trim(); });
    if (cles.indexOf('Code administrateur') < 0) c.appendRow(['Code administrateur', 'club2027']);
    if (cles.indexOf('Objectif par défaut ($)') < 0) c.appendRow(['Objectif par défaut ($)', 100]);
  }
  // Les colonnes de mots de passe et téléphones restent du texte
  q.getRange('B:C').setNumberFormat('@');
  v.getRange('F:F').setNumberFormat('@');
}

function config_() {
  var out = {};
  sheet_('Config').getDataRange().getValues().forEach(function (r) { out[String(r[0]).trim()] = r[1]; });
  return {
    admin: String(out['Code administrateur'] || '').trim(),
    objectif: Number(out['Objectif par défaut ($)']) || 100
  };
}

function equipes_() {
  return sheet_('Équipes').getDataRange().getValues().slice(1)
    .map(function (r, i) {
      return { nom: String(r[0]).trim(), mdp: String(r[1]).trim(), code: String(r[2]).trim(), row: i + 2 };
    })
    .filter(function (q) { return q.nom; });
}

function athletes_(equipe) {
  var def = config_().objectif;
  return sheet_('Athlètes').getDataRange().getValues().slice(1)
    .map(function (r) { return { equipe: String(r[0]).trim(), nom: String(r[1]).trim(), objectif: r[2] === '' ? def : Number(r[2]) }; })
    .filter(function (a) { return a.nom && (!equipe || a.equipe === equipe); });
}

function ventes_(equipe) {
  var tz = Session.getScriptTimeZone();
  return sheet_('Ventes').getDataRange().getValues().slice(1)
    .filter(function (r) { return r[V.id] && (!equipe || String(r[V.equipe]) === equipe); })
    .map(function (r) {
      return {
        id: String(r[V.id]),
        date: r[V.date] instanceof Date ? Utilities.formatDate(r[V.date], tz, 'yyyy-MM-dd HH:mm') : String(r[V.date]),
        equipe: String(r[V.equipe]), athlete: String(r[V.athlete]), acheteur: String(r[V.acheteur]),
        tel: String(r[V.tel]), nb: Number(r[V.nb]) || 0, montant: Number(r[V.montant]) || 0,
        paiement: String(r[V.paiement]), recu: String(r[V.recu]) === 'Oui',
        debut: Number(r[V.debut]) || 0, fin: Number(r[V.fin]) || 0, note: String(r[V.note] || '')
      };
    });
}

function prix_(n) { return Math.floor(n / 5) * PRIX_CINQ + (n % 5) * PRIX_UN; }

function lock_(fn) {
  var l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}

/* ---------- Accès ---------- */

function equipeParMdp_(mdp) {
  mdp = String(mdp || '').trim();
  var q = mdp && equipes_().filter(function (e) { return e.mdp && e.mdp === mdp; })[0];
  if (!q) { Utilities.sleep(800); throw new Error('Mot de passe invalide. Demandez-le à votre gérant·e.'); }
  return q;
}

/** Retourne {role:'admin'} ou {role:'gerant', equipe:'...'} ; sinon erreur. */
function auth_(code) {
  code = String(code || '').trim();
  if (!code) throw new Error('Entrez votre code.');
  var c = config_();
  if (c.admin && code === c.admin) return { role: 'admin', equipe: '' };
  var q = equipes_().filter(function (e) { return e.code && e.code === code; })[0];
  if (q) return { role: 'gerant', equipe: q.nom };
  Utilities.sleep(800);
  throw new Error('Code invalide.');
}

/** L'équipe que ce code a le droit de modifier. */
function equipePermise_(a, equipe) {
  if (a.role === 'gerant') return a.equipe;
  equipe = String(equipe || '');
  if (!equipes_().some(function (q) { return q.nom === equipe; })) throw new Error('Choisissez d’abord une équipe.');
  return equipe;
}

/* ---------- API formulaire de vente ---------- */

function estAdmin_(mdp) {
  var admin = config_().admin;
  return !!admin && String(mdp || '').trim() === admin;
}

function ouvrirEquipe(mdp) {
  if (estAdmin_(mdp)) {
    // Code administrateur = mot de passe universel : on choisit l'équipe dans le formulaire
    var tous = athletes_('');
    return { admin: true, equipes: equipes_().map(function (q) {
      return { nom: q.nom, athletes: tous.filter(function (a) { return a.equipe === q.nom; }).map(function (a) { return a.nom; }) };
    }) };
  }
  var q = equipeParMdp_(mdp);
  return { equipe: q.nom, athletes: athletes_(q.nom).map(function (a) { return a.nom; }) };
}

function enregistrerVente(mdp, d) {
  d = d || {};
  var q;
  if (estAdmin_(mdp)) {
    q = equipes_().filter(function (e) { return e.nom === String(d.equipe || ''); })[0];
    if (!q) throw new Error('Choisissez une équipe.');
  } else {
    q = equipeParMdp_(mdp);
  }
  var athlete = String(d.athlete || '').trim();
  var acheteur = String(d.acheteur || '').trim().slice(0, 80);
  var tel = String(d.tel || '').trim().slice(0, 25);
  var nb = Math.floor(Number(d.nb));
  var paiement = d.paiement === 'Virement' ? 'Virement' : 'Comptant';
  var note = String(d.note || '').trim().slice(0, 200);

  if (athletes_(q.nom).map(function (a) { return a.nom; }).indexOf(athlete) < 0) throw new Error('Choisissez un·e athlète de la liste.');
  if (acheteur.length < 2) throw new Error('Entrez le nom de l’acheteur.');
  if (tel.replace(/\D/g, '').length < 10) throw new Error('Entrez un numéro de téléphone à 10 chiffres.');
  if (!(nb >= 1 && nb <= MAX_BILLETS)) throw new Error('Nombre de billets invalide (1 à ' + MAX_BILLETS + ').');

  return lock_(function () {
    var sh = sheet_('Ventes');
    var last = sh.getLastRow(), prochain = 1;
    if (last > 1) sh.getRange(2, V.fin + 1, last - 1, 1).getValues().forEach(function (r) {
      if (Number(r[0]) >= prochain) prochain = Number(r[0]) + 1;
    });
    var montant = prix_(nb);
    var row = ['V' + Utilities.getUuid().slice(0, 8).toUpperCase(), new Date(), q.nom, athlete, acheteur, tel,
               nb, montant, paiement, 'Non', prochain, prochain + nb - 1, note];
    sh.appendRow(row);
    return { equipe: q.nom, athlete: athlete, acheteur: acheteur, nb: nb, montant: montant,
             debut: prochain, fin: prochain + nb - 1, paiement: paiement };
  });
}

/* ---------- API tableau de bord ---------- */

function getTableau(code, equipe) {
  var a = auth_(code);
  var voir = a.role === 'gerant' ? a.equipe : String(equipe || '');
  var eqs = equipes_();
  return {
    role: a.role,
    equipe: voir,
    equipes: a.role === 'admin'
      ? eqs.map(function (q) { return { nom: q.nom, mdp: q.mdp, code: q.code }; })
      : eqs.filter(function (q) { return q.nom === a.equipe; }).map(function (q) { return { nom: q.nom, mdp: q.mdp }; }),
    athletes: athletes_(voir),
    ventes: ventes_(voir),
    feuille: a.role === 'admin' ? ss_().getUrl() : ''
  };
}

function trouverVente_(a, id) {
  var sh = sheet_('Ventes');
  var vals = sh.getRange(1, 1, sh.getLastRow(), V.equipe + 1).getValues();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][V.id]) === String(id)) {
      if (a.role === 'gerant' && String(vals[i][V.equipe]) !== a.equipe) break;
      return { sh: sh, row: i + 1 };
    }
  }
  throw new Error('Vente introuvable.');
}

function marquerRecu(code, id, recu) {
  var a = auth_(code);
  var t = trouverVente_(a, id);
  t.sh.getRange(t.row, V.recu + 1).setValue(recu ? 'Oui' : 'Non');
  return true;
}

function supprimerVente(code, id) {
  var a = auth_(code);
  return lock_(function () { var t = trouverVente_(a, id); t.sh.deleteRow(t.row); return true; });
}

function ajouterAthlete(code, equipe, nom, objectif) {
  var eq = equipePermise_(auth_(code), equipe);
  nom = String(nom || '').trim().slice(0, 60);
  if (nom.length < 2) throw new Error('Nom trop court.');
  if (athletes_(eq).some(function (x) { return x.nom.toLowerCase() === nom.toLowerCase(); }))
    throw new Error('Cet·te athlète existe déjà dans cette équipe.');
  sheet_('Athlètes').appendRow([eq, nom, Number(objectif) >= 0 && objectif !== '' ? Number(objectif) : config_().objectif]);
  return true;
}

function retirerAthlete(code, equipe, nom) {
  var eq = equipePermise_(auth_(code), equipe);
  if (ventes_(eq).some(function (v) { return v.athlete === nom; }))
    throw new Error('Impossible : cet·te athlète a déjà des ventes.');
  var sh = sheet_('Athlètes'), vals = sh.getDataRange().getValues();
  for (var i = vals.length - 1; i >= 1; i--) {
    if (String(vals[i][0]).trim() === eq && String(vals[i][1]).trim() === nom) { sh.deleteRow(i + 1); return true; }
  }
  throw new Error('Athlète introuvable.');
}

/** Le ou la gérant·e choisit le mot de passe que les parents de son équipe utiliseront. */
function definirMotDePasse(code, equipe, mdp) {
  var a = auth_(code);
  var eq = equipePermise_(a, equipe);
  mdp = String(mdp || '').trim();
  if (mdp.length < 4) throw new Error('Le mot de passe doit avoir au moins 4 caractères.');
  var eqs = equipes_();
  if (mdp === config_().admin || eqs.some(function (q) { return q.nom !== eq && (q.mdp === mdp || q.code === mdp); }) ||
      eqs.some(function (q) { return q.nom === eq && q.code === mdp; }))
    throw new Error('Ce mot de passe est déjà utilisé. Choisissez-en un autre (différent de votre code gérant).');
  var q = eqs.filter(function (x) { return x.nom === eq; })[0];
  sheet_('Équipes').getRange(q.row, 2).setValue(mdp);
  return true;
}

/** Administrateur : créer une équipe et son code gérant. */
function ajouterEquipe(code, nom, codeGerant) {
  if (auth_(code).role !== 'admin') throw new Error('Réservé à l’administrateur du club.');
  nom = String(nom || '').trim().slice(0, 60);
  codeGerant = String(codeGerant || '').trim();
  if (nom.length < 2) throw new Error('Nom d’équipe trop court.');
  if (codeGerant.length < 4) throw new Error('Le code gérant doit avoir au moins 4 caractères.');
  var eqs = equipes_();
  if (eqs.some(function (q) { return q.nom.toLowerCase() === nom.toLowerCase(); })) throw new Error('Cette équipe existe déjà.');
  if (codeGerant === config_().admin || eqs.some(function (q) { return q.code === codeGerant || q.mdp === codeGerant; }))
    throw new Error('Ce code est déjà utilisé.');
  sheet_('Équipes').appendRow([nom, '', codeGerant]);
  return true;
}
