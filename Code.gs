/**
 * CARTES ALS REIS — servidor (Google Apps Script)
 * Les dades es guarden al full de càlcul on enganxes aquest codi,
 * a les pestanyes "Cartes" i "Regals" (es creen soles la primera vegada).
 */
const FULL_CARTES = 'Cartes';
const FULL_REGALS = 'Regals';
const COL_CARTES = ['id', 'nom', 'familia', 'rei', 'text', 'creat', 'actualitzat'];
const COL_REGALS = ['id', 'cartaId', 'text', 'qui', 'quan'];

/* La web (GitHub Pages) parla amb aquest servidor per POST amb JSON: {fn, args}. */
const API_PERMESA = ['obtenirDades', 'desarCarta', 'esborrarCarta', 'reservarRegal', 'alliberarRegal'];

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    if (API_PERMESA.indexOf(req.fn) < 0) throw new Error('Funció desconeguda');
    const fns = { obtenirDades: obtenirDades, desarCarta: desarCarta, esborrarCarta: esborrarCarta,
      reservarRegal: reservarRegal, alliberarRegal: alliberarRegal };
    return json_({ ok: true, result: fns[req.fn].apply(null, req.args || []) });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function doGet() {
  // Si al projecte hi ha un fitxer HTML "Index", el serveix (opció sense GitHub).
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('Cartes als Reis')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (e) {
    return ContentService.createTextOutput('Cartes als Reis: el servidor funciona correctament.');
  }
}

/* ---------- utilitats ---------- */
function full_(nom, capcalera) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nom);
  if (!sh) {
    sh = ss.insertSheet(nom);
    sh.getRange(1, 1, 1, capcalera.length).setValues([capcalera])
      .setFontWeight('bold').setBackground('#e9b949');
    sh.setFrozenRows(1);
  }
  return sh;
}
function files_(sh, capcalera) {
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, capcalera.length).getValues()
    .map(function (r, i) {
      const o = { _fila: i + 2 };
      capcalera.forEach(function (h, j) { o[h] = r[j]; });
      return o;
    })
    .filter(function (o) { return o.id; });
}
function net_(s, max) {
  s = String(s == null ? '' : s).trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita que el text es converteixi en fórmula
  return s;
}
function norm_(s) {
  return String(s || '').trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function bloqueja_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function sensePrivat_(o) { const c = Object.assign({}, o); delete c._fila; return c; }

/* ---------- API que crida la web ---------- */
function obtenirDades() {
  const cartes = files_(full_(FULL_CARTES, COL_CARTES), COL_CARTES).map(function (c) {
    const o = sensePrivat_(c);
    o.creat = c.creat ? new Date(c.creat).getTime() : 0;
    o.actualitzat = c.actualitzat ? new Date(c.actualitzat).getTime() : 0;
    o.nom = String(c.nom); o.familia = String(c.familia); o.text = String(c.text); o.rei = String(c.rei);
    return o;
  });
  const regals = files_(full_(FULL_REGALS, COL_REGALS), COL_REGALS).map(function (r) {
    return { id: String(r.id), cartaId: String(r.cartaId), text: String(r.text), qui: String(r.qui || '') };
  });
  return { cartes: cartes, regals: regals };
}

function desarCarta(carta) {
  return bloqueja_(function () {
    const nom = net_(carta.nom, 40);
    if (!nom) throw new Error('Falta el nom.');
    const sc = full_(FULL_CARTES, COL_CARTES);
    const sr = full_(FULL_REGALS, COL_REGALS);
    const ara = new Date();
    const fila = [nom, net_(carta.familia, 40), net_(carta.rei, 20), net_(carta.text, 3000)];
    let id = carta.id ? String(carta.id) : '';
    const existent = id ? files_(sc, COL_CARTES).filter(function (c) { return String(c.id) === id; })[0] : null;
    if (existent) {
      sc.getRange(existent._fila, 2, 1, 4).setValues([fila]);
      sc.getRange(existent._fila, 7).setValue(ara);
    } else {
      id = Utilities.getUuid();
      sc.appendRow([id].concat(fila).concat([ara, ara]));
    }
    // regals: conserva qui els regala si el regal continua a la llista
    const nous = (carta.regals || []).map(function (g) { return { id: g.id ? String(g.id) : '', text: net_(g.text, 120) }; })
      .filter(function (g) { return g.text; }).slice(0, 30);
    const actuals = files_(sr, COL_REGALS).filter(function (r) { return String(r.cartaId) === id; });
    const idsNous = nous.map(function (g) { return g.id; });
    actuals.filter(function (r) { return idsNous.indexOf(String(r.id)) < 0; })
      .map(function (r) { return r._fila; }).sort(function (a, b) { return b - a; })
      .forEach(function (f) { sr.deleteRow(f); });
    const restants = files_(sr, COL_REGALS);
    nous.forEach(function (g) {
      const r = g.id ? restants.filter(function (x) { return String(x.id) === g.id && String(x.cartaId) === id; })[0] : null;
      if (r) sr.getRange(r._fila, 3).setValue(g.text);
      else sr.appendRow([Utilities.getUuid(), id, g.text, '', '']);
    });
    return { ok: true, id: id, dades: obtenirDades() };
  });
}

function esborrarCarta(id) {
  return bloqueja_(function () {
    id = String(id);
    const sc = full_(FULL_CARTES, COL_CARTES);
    const sr = full_(FULL_REGALS, COL_REGALS);
    files_(sr, COL_REGALS).filter(function (r) { return String(r.cartaId) === id; })
      .map(function (r) { return r._fila; }).sort(function (a, b) { return b - a; })
      .forEach(function (f) { sr.deleteRow(f); });
    files_(sc, COL_CARTES).filter(function (c) { return String(c.id) === id; })
      .map(function (c) { return c._fila; }).sort(function (a, b) { return b - a; })
      .forEach(function (f) { sc.deleteRow(f); });
    return { ok: true, dades: obtenirDades() };
  });
}

function reservarRegal(regalId, nom) {
  return bloqueja_(function () {
    nom = net_(nom, 40);
    if (!nom) return { ok: false, msg: 'Primer escriu el teu nom.', dades: obtenirDades() };
    const sr = full_(FULL_REGALS, COL_REGALS);
    const r = files_(sr, COL_REGALS).filter(function (x) { return String(x.id) === String(regalId); })[0];
    if (!r) return { ok: false, msg: 'Aquest regal ja no existeix.', dades: obtenirDades() };
    if (r.qui && norm_(r.qui) !== norm_(nom)) return { ok: false, msg: 'Ja el regala ' + r.qui + '.', dades: obtenirDades() };
    sr.getRange(r._fila, 4, 1, 2).setValues([[nom, new Date()]]);
    return { ok: true, dades: obtenirDades() };
  });
}

function alliberarRegal(regalId, nom) {
  return bloqueja_(function () {
    const sr = full_(FULL_REGALS, COL_REGALS);
    const r = files_(sr, COL_REGALS).filter(function (x) { return String(x.id) === String(regalId); })[0];
    if (r && norm_(r.qui) === norm_(nom)) sr.getRange(r._fila, 4, 1, 2).setValues([['', '']]);
    return { ok: true, dades: obtenirDades() };
  });
}
