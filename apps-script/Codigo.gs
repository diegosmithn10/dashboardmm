/**
 * Control de distribución · Motomundo / Ultramotor
 * Conexión entre la web (GitHub Pages) y esta hoja de cálculo.
 *
 * - La web lee los días con GET (?accion=listar) y guarda o borra con POST.
 * - Los datos quedan en la pestaña "Registros" de esta hoja: un día por fila.
 * - Publícalo como Aplicación web: Ejecutar como "Yo", acceso "Cualquier usuario".
 */

// Hoja de cálculo «DATA DASHBOARD» donde se guardan los días registrados
const ID_LIBRO = '1uMQZwVjwrB3h6B3AEc2J0cGl5Ht57slBgDL-KydkJek';
const HOJA = 'Registros';
const COLUMNAS = [
  'fecha', 'frecuencia', 'demanda_total', 'equipos_despachados', 'tiempo_carga_min',
  'camiones_utilizados', 'stu_cargadas', 'costo_stu', 'otif', 'fill_rate', 'actualizado'
];
const NUMERICAS = [
  'demanda_total', 'equipos_despachados', 'tiempo_carga_min', 'camiones_utilizados',
  'stu_cargadas', 'costo_stu', 'otif', 'fill_rate'
];

function doGet() {
  return json_(function () { return listar(); });
}

function doPost(e) {
  return json_(function () {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.accion === 'guardar') return guardar(d.registro || {});
    if (d.accion === 'eliminar') return eliminar(d.fecha);
    throw new Error('Acción desconocida');
  });
}

function json_(fn) {
  let out;
  try { out = { ok: true, datos: fn() }; }
  catch (err) { out = { ok: false, error: String((err && err.message) || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Devuelve la pestaña de registros; la crea con sus encabezados si no existe. */
function hoja_() {
  const libro = SpreadsheetApp.openById(ID_LIBRO);
  let h = libro.getSheetByName(HOJA);
  if (!h) {
    // Si la primera pestaña está vacía (p. ej. «Hoja 1»), se usa esa; si no, se crea una nueva
    const primera = libro.getSheets()[0];
    if (primera && primera.getLastRow() === 0 && primera.getLastColumn() === 0) h = primera.setName(HOJA);
    else h = libro.insertSheet(HOJA);
    h.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS]).setFontWeight('bold');
    h.setFrozenRows(1);
    h.getRange('A:A').setNumberFormat('@');
  }
  return h;
}

function texto_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : String(v).trim();
}

function numero_(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
}

/** Todos los días registrados, como lista de objetos. */
function listar() {
  const h = hoja_();
  const n = h.getLastRow();
  if (n < 2) return [];
  const valores = h.getRange(2, 1, n - 1, COLUMNAS.length).getValues();
  const filas = [];
  valores.forEach(function (fila) {
    const fecha = texto_(fila[0]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return;
    const r = {};
    COLUMNAS.forEach(function (c, i) {
      r[c] = NUMERICAS.indexOf(c) >= 0 ? numero_(fila[i]) : texto_(fila[i]);
    });
    r.fecha = fecha;
    filas.push(r);
  });
  return filas;
}

/** Guarda un día: si la fecha ya existe la reemplaza, si no la agrega. */
function guardar(r) {
  const fecha = texto_(r && r.fecha);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('Fecha inválida');
  const fila = COLUMNAS.map(function (c) {
    if (c === 'fecha') return fecha;
    if (c === 'actualizado') return new Date().toISOString();
    if (NUMERICAS.indexOf(c) >= 0) { const v = numero_(r[c]); return v === null ? '' : v; }
    return texto_(r[c]).slice(0, 60);
  });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const h = hoja_();
    const pos = buscar_(h, fecha);
    const rango = pos ? h.getRange(pos, 1, 1, COLUMNAS.length) : h.getRange(h.getLastRow() + 1, 1, 1, COLUMNAS.length);
    rango.offset(0, 0, 1, 1).setNumberFormat('@');
    rango.setValues([fila]);
  } finally {
    lock.releaseLock();
  }
  return true;
}

/** Elimina el día con esa fecha. */
function eliminar(fecha) {
  fecha = texto_(fecha);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const h = hoja_();
    const pos = buscar_(h, fecha);
    if (pos) h.deleteRow(pos);
  } finally {
    lock.releaseLock();
  }
  return true;
}

function buscar_(h, fecha) {
  const n = h.getLastRow();
  if (n < 2) return 0;
  const col = h.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < col.length; i++) {
    if (texto_(col[i][0]) === fecha) return i + 2;
  }
  return 0;
}
