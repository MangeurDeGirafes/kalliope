/**
 * Tirage des paniers de Pâques — Club Volleyball de la Capitale
 * Serveur (Google Apps Script) relié à une feuille Google.
 *
 *  - Page client  : <url de l'application>               (formulaire de vente)
 *  - Page gérant·e: <url de l'application>?page=gerant   (tableau de bord, protégé par code)
 *
 * Toutes les données vivent dans la feuille Google : onglets « Ventes », « Athlètes », « Config ».
 */

var PRIX_UN = 5;        // 1 billet : 5 $
var PRIX_CINQ = 20;     // 5 billets : 20 $
var MAX_BILLETS = 100;  // garde-fou par vente

var ENTETES_VENTES = ['ID', 'Date', 'Athlète', 'Acheteur', 'Téléphone', 'Nb billets', 'Montant ($)',
                      'Paiement', 'Argent reçu', 'Billet début', 'Billet fin', 'Note'];

/* ---------- Pages ---------- */

function doGet(e) {
  ensureSetup_();
  var page = (e && e.parameter && e.parameter.page) || '';
  var t;
  if (page === 'gerant') {
    t = HtmlService.createTemplateFromFile('Gerant');
  } else {
    t = HtmlService.createTemplateFromFile('Client');
    t.athlete = (e && e.parameter && e.parameter.athlete) || '';
  }
  t.url = ScriptApp.getService().getUrl();
  return t.evaluate()
    .setTitle('Tirage des paniers de Pâques')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/* ---------- Mise en place ---------- */

/** À lancer une fois depuis l'éditeur (menu Exécuter) : crée les onglets. */
function setup() {
  ensureSetup_();
  SpreadsheetApp.getActive().toast('Onglets prêts. Changez le code gérant dans l’onglet Config.');
}

function ensureSetup_() {
  var ss = SpreadsheetApp.getActive();
  var v = ss.getSheetByName('Ventes');
  if (!v) {
    v = ss.insertSheet('Ventes');
    v.appendRow(ENTETES_VENTES);
    v.setFrozenRows(1);
    v.getRange(1, 1, 1, ENTETES_VENTES.length).setFontWeight('bold');
  }
  var a = ss.getSheetByName('Athlètes');
  if (!a) {
    a = ss.insertSheet('Athlètes');
    a.appendRow(['Nom', 'Objectif ($)']);
    a.setFrozenRows(1);
    a.getRange(1, 1, 1, 2).setFontWeight('bold');
  }
  var c = ss.getSheetByName('Config');
  if (!c) {
    c = ss.insertSheet('Config');
    c.getRange(1, 1, 4, 2).setValues([
      ['Paramètre', 'Valeur'],
      ['Code gérant', 'paques2027'],
      ['Nom de l’équipe', 'Mon équipe'],
      ['Objectif par défaut ($)', 100]
    ]);
    c.getRange(1, 1, 1, 2).setFontWeight('bold');
    c.setColumnWidth(1, 200);
  }
}

function config_() {
  var vals = SpreadsheetApp.getActive().getSheetByName('Config').getDataRange().getValues();
  var out = {};
  vals.forEach(function (r) { out[String(r[0]).trim()] = r[1]; });
  return {
    code: String(out['Code gérant'] || '').trim(),
    equipe: String(out['Nom de l’équipe'] || out["Nom de l'équipe"] || '').trim(),
    objectif: Number(out['Objectif par défaut ($)']) || 100
  };
}

function checkCode_(code) {
  var c = config_();
  if (!c.code || String(code || '').trim() !== c.code) throw new Error('Code gérant invalide.');
}

/* ---------- Calculs ---------- */

function prix_(n) {
  return Math.floor(n / 5) * PRIX_CINQ + (n % 5) * PRIX_UN;
}

function athletes_() {
  var def = config_().objectif;
  var rows = SpreadsheetApp.getActive().getSheetByName('Athlètes').getDataRange().getValues().slice(1);
  return rows
    .filter(function (r) { return String(r[0]).trim(); })
    .map(function (r) { return { nom: String(r[0]).trim(), objectif: Number(r[1]) || def }; });
}

function ventes_() {
  var sh = SpreadsheetApp.getActive().getSheetByName('Ventes');
  var rows = sh.getDataRange().getValues().slice(1);
  var tz = Session.getScriptTimeZone();
  return rows.filter(function (r) { return r[0]; }).map(function (r) {
    return {
      id: String(r[0]),
      date: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd HH:mm') : String(r[1]),
      athlete: String(r[2]),
      acheteur: String(r[3]),
      tel: String(r[4]),
      nb: Number(r[5]) || 0,
      montant: Number(r[6]) || 0,
      paiement: String(r[7]),
      recu: String(r[8]) === 'Oui',
      debut: Number(r[9]) || 0,
      fin: Number(r[10]) || 0,
      note: String(r[11] || '')
    };
  });
}

/* ---------- API page client ---------- */

function getInfoPublique() {
  var c = config_();
  return {
    equipe: c.equipe,
    athletes: athletes_().map(function (a) { return a.nom; }),
    prixUn: PRIX_UN,
    prixCinq: PRIX_CINQ
  };
}

function enregistrerVente(d) {
  d = d || {};
  var athlete = String(d.athlete || '').trim();
  var acheteur = String(d.acheteur || '').trim().slice(0, 80);
  var tel = String(d.tel || '').replace(/[^\d+]/g, '');
  var nb = Math.floor(Number(d.nb));
  var paiement = d.paiement === 'Virement' ? 'Virement' : 'Comptant';
  var note = String(d.note || '').trim().slice(0, 200);

  if (athletes_().map(function (a) { return a.nom; }).indexOf(athlete) < 0) throw new Error('Choisissez un·e athlète de la liste.');
  if (acheteur.length < 2) throw new Error('Entrez le nom de l’acheteur.');
  if (tel.replace(/\D/g, '').length < 10) throw new Error('Entrez un numéro de téléphone à 10 chiffres.');
  if (!(nb >= 1 && nb <= MAX_BILLETS)) throw new Error('Nombre de billets invalide (1 à ' + MAX_BILLETS + ').');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = SpreadsheetApp.getActive().getSheetByName('Ventes');
    var last = sh.getLastRow();
    var prochain = 1;
    if (last > 1) {
      var fins = sh.getRange(2, 11, last - 1, 1).getValues();
      fins.forEach(function (r) { if (Number(r[0]) >= prochain) prochain = Number(r[0]) + 1; });
    }
    var id = 'V' + Utilities.getUuid().slice(0, 8).toUpperCase();
    var montant = prix_(nb);
    // L'apostrophe force le texte (garde le 0 initial / le +1)
    sh.appendRow([id, new Date(), athlete, acheteur, "'" + tel, nb, montant, paiement, 'Non',
                  prochain, prochain + nb - 1, note]);
    SpreadsheetApp.flush();
    return { id: id, athlete: athlete, acheteur: acheteur, nb: nb, montant: montant,
             debut: prochain, fin: prochain + nb - 1, paiement: paiement };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- API page gérant·e ---------- */

function getTableau(code) {
  checkCode_(code);
  return {
    equipe: config_().equipe,
    athletes: athletes_(),
    ventes: ventes_(),
    feuille: SpreadsheetApp.getActive().getUrl()
  };
}

function rowOf_(sh, id) {
  var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (var i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  throw new Error('Vente introuvable.');
}

function marquerRecu(code, id, recu) {
  checkCode_(code);
  var sh = SpreadsheetApp.getActive().getSheetByName('Ventes');
  sh.getRange(rowOf_(sh, id), 9).setValue(recu ? 'Oui' : 'Non');
  return true;
}

function supprimerVente(code, id) {
  checkCode_(code);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = SpreadsheetApp.getActive().getSheetByName('Ventes');
    sh.deleteRow(rowOf_(sh, id));
  } finally { lock.releaseLock(); }
  return true;
}

function ajouterAthlete(code, nom, objectif) {
  checkCode_(code);
  nom = String(nom || '').trim().slice(0, 60);
  if (nom.length < 2) throw new Error('Nom trop court.');
  if (athletes_().some(function (a) { return a.nom.toLowerCase() === nom.toLowerCase(); }))
    throw new Error('Cet·te athlète existe déjà.');
  SpreadsheetApp.getActive().getSheetByName('Athlètes')
    .appendRow([nom, Number(objectif) || config_().objectif]);
  return true;
}

function retirerAthlete(code, nom) {
  checkCode_(code);
  if (ventes_().some(function (v) { return v.athlete === nom; }))
    throw new Error('Impossible : cet·te athlète a déjà des ventes.');
  var sh = SpreadsheetApp.getActive().getSheetByName('Athlètes');
  var vals = sh.getDataRange().getValues();
  for (var i = vals.length - 1; i >= 1; i--) {
    if (String(vals[i][0]).trim() === nom) { sh.deleteRow(i + 1); return true; }
  }
  throw new Error('Athlète introuvable.');
}
