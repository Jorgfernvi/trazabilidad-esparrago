/**
 * Conexión entre la hoja "Trazabilidad espárrago" y la app (GitHub Pages).
 * Pegar en la hoja: Extensiones → Apps Script. Cambiar CLAVE antes de implementar.
 */
const CLAVE = 'CAMBIA-ESTA-CLAVE';

const ACC = {rec: 'Recepción', mue: 'Control de calidad', cam: 'Cámara de frío', exh: 'Exhibición', ven: 'Venta', mer: 'Merma / descarte'};
const DEF = {esp: 'Espigado (punta abierta)', tor: 'Torcido / curvo', cal: 'Fuera de calibre', que: 'Quebrado / daño', des: 'Deshidratado / arrugado', ama: 'Amarillamiento', pud: 'Pudrición / hongos'};
const ACCR = Object.fromEntries(Object.entries(ACC).map(([k, v]) => [v, k]));
const H = {
  Lotes: ['Código', 'Producto ID', 'Producto', 'Calibre', 'Precio S/ kg', 'Vida en frío (días)', 'Vida desde cosecha (días)', 'Proveedor', 'Calidad', 'Fecha cosecha', 'Kg recibidos', 'Jabas', 'Recibido', 'Kg vendidos', 'Merma kg', 'Saldo kg', 'Lugar / comerciante'],
  Movimientos: ['Fecha y hora', 'Código', 'Acción', 'Kg vendidos', 'Merma kg', 'Motivo', 'Temperatura °C', 'Responsable', 'Fuera de orden', 't', 'Lugar', 'Turiones evaluados', 'Con defecto', '% con defecto', 'Calidad', 'Detalle de defectos', 'Notas', 'Latitud', 'Longitud', 'Precisión GPS (m)'],
  Productos: ['N°', 'Producto', 'Calibre', 'S/ por kg', 'Vida en frío (días)', 'Vida desde cosecha (días)'],
  Etiquetas: ['Código', 'Producto ID', 'Producto', 'Calibre', 'Precio S/ kg', 'Vida en frío (días)', 'Vida desde cosecha (días)', 'Proveedor', 'Kg', 'Jabas', 'Fecha cosecha', 'Generada'],
  Config: ['Clave', 'Valor']
};
const TEXT_COLS = {Lotes: [1, 2], Movimientos: [2], Productos: [1], Etiquetas: [1, 2]};

function sh_(name) {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, 1, H[name].length).setValues([H[name]]).setFontWeight('bold');
    s.setFrozenRows(1);
  } else if (s.getLastColumn() < H[name].length) {
    s.getRange(1, 1, 1, H[name].length).setValues([H[name]]).setFontWeight('bold');
  }
  (TEXT_COLS[name] || []).forEach(c => s.getRange(1, c, s.getMaxRows(), 1).setNumberFormat('@'));
  return s;
}
function rows_(s) {
  const n = s.getLastRow() - 1;
  if (n < 1) return {v: [], d: []};
  const r = s.getRange(2, 1, n, s.getLastColumn());
  return {v: r.getValues(), d: r.getDisplayValues()};
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function rev_() { return Number(PropertiesService.getScriptProperties().getProperty('rev') || 0); }
function bump_() { PropertiesService.getScriptProperties().setProperty('rev', String(rev_() + 1)); }
function onEdit() { bump_(); }

function doGet(e) {
  // El histórico (GeoJSON) es público, igual que data/muestras.geojson en GitHub. Para todo lo demás se pide la clave.
  if (e.parameter.action === 'geojson') return json_(geojson_(readAll_()));
  if ((e.parameter.key || '') !== CLAVE) return json_({error: 'clave'});
  if (e.parameter.action === 'rev') return json_({rev: rev_()});
  return json_(readAll_());
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({error: 'json'}); }
  if ((body.key || '') !== CLAVE) return json_({error: 'clave'});
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    (body.ops || []).forEach(apply_);
    bump_();
    SpreadsheetApp.flush();
    return json_({ok: true, rev: rev_()});
  } catch (err) {
    return json_({error: String(err)});
  } finally {
    lock.releaseLock();
  }
}

function apply_(o) {
  if (o.op === 'lot') upsertLot_(o.lot);
  else if (o.op === 'dellot') delLot_(o.code);
  else if (o.op === 'products') writeAll_('Productos', (o.list || []).map(p => [p.id, p.name, p.cal, p.price, p.life, p.lifeH]));
  else if (o.op === 'cfg') writeAll_('Config', Object.entries(o.cfg || {}).map(([k, v]) => [k, v]));
  else if (o.op === 'label') upsertLabel_(o.label);
  else if (o.op === 'replace') replace_(o.data || {});
}

function writeAll_(name, data) {
  const s = sh_(name);
  if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, s.getLastColumn()).clearContent();
  if (!data.length) return;
  const w = Math.max(...data.map(r => r.length));
  data = data.map(r => r.concat(Array(w - r.length).fill('')));
  s.getRange(2, 1, data.length, w).setValues(data);
}

function defTxt_(d) {
  return Object.entries(d || {}).filter(([, v]) => v > 0).map(([k, v]) => `${DEF[k] || k} ${v}`).join(' · ');
}
function defParse_(t) {
  const out = {}, inv = Object.fromEntries(Object.entries(DEF).map(([k, v]) => [v, k]));
  String(t || '').split(' · ').forEach(p => {
    const m = p.match(/^(.*) (\d+)$/);
    if (m && inv[m[1]]) out[inv[m[1]]] = Number(m[2]);
  });
  return out;
}
function evRow_(code, e) {
  const s = Object.values(e.d || {}).reduce((a, b) => a + b, 0);
  return [new Date(e.t), code, ACC[e.a] || e.a, e.a === 'ven' ? Number(e.kg) || 0 : '', Number(e.merma) || '', e.mot || '',
    e.temp == null ? '' : e.temp, e.who || '', e.fefo ? 'Sí' : '', e.t,
    e.lugar || '', e.n || '', e.n ? s : '', e.n ? e.dp : '', e.q || '', defTxt_(e.d), e.notas || '',
    e.lat == null ? '' : e.lat, e.lng == null ? '' : e.lng, e.acc == null ? '' : e.acc];
}

function upsertLot_(l) {
  const L = sh_('Lotes'), {d} = rows_(L);
  let r = d.findIndex(x => x[0] === l.code);
  r = r < 0 ? L.getLastRow() + 1 : r + 2;
  L.getRange(r, 1, 1, 13).setValues([[l.code, l.pid || '', l.name || '', l.cal || '', l.price || 0, l.life || 0, l.lifeH || 0,
    l.prov || '', l.q || '', l.harvest ? new Date(l.harvest) : '', l.kg0 || 0, l.jabas || 0, new Date(l.events[0].t)]]);
  L.getRange(r, 14, 1, 3).setFormulas([[
    `=SUMIFS(Movimientos!D:D,Movimientos!B:B,$A${r},Movimientos!C:C,"Venta")`,
    `=SUMIFS(Movimientos!E:E,Movimientos!B:B,$A${r})`,
    `=K${r}-N${r}-O${r}`]]);
  L.getRange(r, 17).setValue(l.lugar || '');
  const M = sh_('Movimientos'), mv = rows_(M);
  const old = mv.v.map((x, i) => ({t: Number(x[9]), c: mv.d[i][1]})).filter(x => x.c === l.code).map(x => x.t);
  const evs = l.events || [];
  const prefix = old.length <= evs.length && old.every((t, i) => t === evs[i].t);
  if (prefix) {
    const add = evs.slice(old.length).map(e => evRow_(l.code, e));
    if (add.length) M.getRange(M.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
  } else {
    const keep = mv.v.filter((x, i) => mv.d[i][1] !== l.code).map((x, i) => x);
    writeAll_('Movimientos', keep.concat(evs.map(e => evRow_(l.code, e))));
  }
}

function delLot_(code) {
  const L = sh_('Lotes'), {d} = rows_(L);
  const r = d.findIndex(x => x[0] === code);
  if (r >= 0) L.deleteRow(r + 2);
  const M = sh_('Movimientos'), mv = rows_(M);
  writeAll_('Movimientos', mv.v.filter((x, i) => mv.d[i][1] !== code));
}

function upsertLabel_(b) {
  const E = sh_('Etiquetas'), {d} = rows_(E);
  let r = d.findIndex(x => x[0] === b.code);
  r = r < 0 ? E.getLastRow() + 1 : r + 2;
  E.getRange(r, 1, 1, 12).setValues([[b.code, b.pid || '', b.name || '', b.cal || '', b.price || 0, b.life || 0, b.lifeH || 0,
    b.prov || '', b.kg || 0, b.jabas || 0, b.harvest ? new Date(b.harvest) : '', new Date(b.t || Date.now())]]);
}

function replace_(data) {
  ['Lotes', 'Movimientos', 'Etiquetas'].forEach(n => writeAll_(n, []));
  (data.lots || []).forEach(upsertLot_);
  Object.entries(data.labels || {}).forEach(([c, b]) => upsertLabel_({...b, code: c}));
  if (data.products) apply_({op: 'products', list: data.products});
  if (data.cfg) apply_({op: 'cfg', cfg: data.cfg});
}

function readAll_() {
  const num = v => (v === '' || v == null ? 0 : Number(v));
  const ms = v => (v instanceof Date ? v.getTime() : null);
  const mv = rows_(sh_('Movimientos')), ev = {};
  mv.v.forEach((x, i) => {
    const c = mv.d[i][1];
    if (!c) return;
    (ev[c] = ev[c] || []).push({a: ACCR[x[2]] || 'rec', t: Number(x[9]) || ms(x[0]) || Date.now(), kg: num(x[3]), merma: num(x[4]),
      mot: String(x[5] || ''), temp: x[6] === '' ? null : Number(x[6]), who: String(x[7] || ''), fefo: x[8] === 'Sí',
      lugar: String(x[10] || ''), notas: String(x[16] || ''),
      ...(x[17] !== '' && x[17] != null && x[18] !== '' && x[18] != null ? {lat: Number(x[17]), lng: Number(x[18]), acc: x[19] === '' ? null : Number(x[19])} : {}),
      ...(Number(x[11]) > 0 ? {n: Number(x[11]), dp: num(x[13]), q: String(x[14] || ''), d: defParse_(x[15])} : {})});
  });
  const lt = rows_(sh_('Lotes'));
  const lots = lt.v.map((x, i) => {
    const code = lt.d[i][0];
    if (!code) return null;
    const events = (ev[code] || []).sort((a, b) => a.t - b.t);
    if (!events.length) events.push({a: 'rec', t: ms(x[12]) || Date.now(), kg: 0, merma: 0, mot: '', temp: null, who: 'Hoja', fefo: false});
    return {code, pid: lt.d[i][1], name: String(x[2]), cal: String(x[3]), price: num(x[4]), life: num(x[5]) || 10, lifeH: num(x[6]) || 16,
      prov: String(x[7]), q: String(x[8]) || 'Buena', harvest: ms(x[9]), kg0: num(x[10]), jabas: num(x[11]), lugar: String(x[16] || ''), events};
  }).filter(Boolean);
  const pr = rows_(sh_('Productos'));
  const products = pr.v.map((x, i) => ({id: String(pr.d[i][0]).padStart(2, '0'), name: String(x[1]), cal: String(x[2]), price: num(x[3]), life: num(x[4]), lifeH: num(x[5])})).filter(p => p.name);
  const et = rows_(sh_('Etiquetas')), labels = {};
  et.v.forEach((x, i) => {
    const c = et.d[i][0];
    if (c) labels[c] = {code: c, pid: et.d[i][1], name: String(x[2]), cal: String(x[3]), price: num(x[4]), life: num(x[5]), lifeH: num(x[6]),
      prov: String(x[7]), kg: num(x[8]), jabas: num(x[9]), harvest: ms(x[10]), t: ms(x[11]) || Date.now()};
  });
  const cf = rows_(sh_('Config')), cfg = {};
  cf.v.forEach(x => { if (x[0] !== '') cfg[String(x[0])] = Number(x[1]); });
  return {rev: rev_(), lots, products, labels, cfg};
}

/** Historial completo como GeoJSON: un punto por registro (sin GPS: geometry null). */
function geojson_(all) {
  const features = [];
  all.lots.forEach(l => {
    let saldo = l.kg0;
    l.events.forEach(e => {
      saldo = Math.round((saldo - (e.a === 'ven' ? e.kg || 0 : 0) - (e.merma || 0)) * 10) / 10;
      features.push({
        type: 'Feature',
        geometry: e.lat != null && e.lng != null ? {type: 'Point', coordinates: [e.lng, e.lat]} : null,
        properties: {
          codigo: l.code, producto: l.name, producto_id: l.pid, calibre: l.cal, proveedor: l.prov,
          lugar: e.lugar || l.lugar || '', accion: ACC[e.a] || e.a, accion_id: e.a,
          fecha: new Date(e.t).toISOString(), t: e.t, temperatura_c: e.temp,
          turiones_evaluados: e.n || null, porc_defectos: e.n ? e.dp : null, calidad: e.q || null, defectos: e.d || {},
          kg_vendidos: e.a === 'ven' ? e.kg : null, merma_kg: e.merma || null, motivo_merma: e.mot || null,
          saldo_kg: saldo, responsable: e.who || '', notas: e.notas || '', fuera_de_orden: !!e.fefo, precision_gps_m: e.acc == null ? null : e.acc,
          lote_kg_recibidos: l.kg0, lote_jabas: l.jabas, lote_calidad_recepcion: l.q, lote_cosecha: l.harvest,
          lote_precio: l.price, lote_vida_frio: l.life, lote_vida_cosecha: l.lifeH
        }
      });
    });
  });
  return {type: 'FeatureCollection', name: 'muestreo_esparrago', generado: new Date().toISOString(), rev: all.rev,
    productos: all.products, features};
}
