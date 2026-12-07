/* ---------- Captura diaria e Historial ---------- */
(function () {
  const RUTA = 'data/distribucion/registros';
  const NUM = ['demanda_total', 'equipos_despachados', 'tiempo_carga_min', 'camiones_utilizados', 'stu_cargadas', 'costo_stu', 'otif', 'fill_rate'];
  const PCT = ['otif', 'fill_rate'];
  const REQ = ['equipos_despachados', 'camiones_utilizados'];
  const form = document.getElementById('form-captura');
  const campo = (n) => form && form.elements.namedItem(n);
  const val = (n) => { const e = campo(n); return e ? MM.n(e.value) : null; };
  const ocultar = (...ids) => ids.forEach((id) => document.querySelectorAll('#' + id).forEach((e) => { e.hidden = true; }));
  const mostrar = (id, si) => document.querySelectorAll('#' + id).forEach((e) => { e.hidden = !si; });
  const hoy = d3.timeFormat('%Y-%m-%d')(new Date());

  function registro(fecha) {
    const c = dash.data('captura');
    if (c.status !== 'ok') return null;
    return c.data.find((r) => String(r.fecha || r.id) === fecha) || null;
  }

  MM.cargar = function (fecha) {
    if (!form) return;
    const f = campo('fecha');
    if (fecha) f.value = fecha;
    if (!f.value) f.value = hoy;
    const rec = registro(f.value);
    NUM.forEach((n) => { const e = campo(n); if (e) { e.value = rec && rec[n] != null ? rec[n] : ''; e.removeAttribute('aria-invalid'); } });
    campo('frecuencia').value = rec && rec.frecuencia ? rec.frecuencia : '';
    mostrar('aviso-existe', !!rec);
    mostrar('btn-eliminar', !!rec);
    desarmar();
    ocultar('aviso-faltan', 'aviso-rango', 'msg-ok', 'msg-fail', 'msg-borrado', 'msg-borrado-fail');
    dash.draw('preview');
  };

  // Eliminar el registro de la fecha elegida: primer toque pide confirmar, segundo elimina
  let tConf = null;
  const legible = (iso) => String(iso || '').split('-').reverse().join('/');
  function desarmar() {
    clearTimeout(tConf);
    document.querySelectorAll('#btn-eliminar').forEach((b) => { b.dataset.confirm = ''; b.textContent = 'Eliminar este día'; b.disabled = false; });
  }
  function vaciar() {
    NUM.forEach((n) => { const e = campo(n); if (e) { e.value = ''; e.removeAttribute('aria-invalid'); } });
    campo('frecuencia').value = '';
  }

  MM.editar = function (fecha) { MM.showTab('captura'); MM.cargar(fecha); };

  if (form) {
    campo('fecha').value = hoy;
    campo('fecha').addEventListener('change', () => { const f = campo('fecha'); if (f.value && f.validity.valid) MM.cargar(); });
    form.addEventListener('input', (ev) => { if (ev.target.name !== 'fecha') { ev.target.removeAttribute('aria-invalid'); ocultar('msg-ok'); dash.draw('preview'); } });
    document.querySelectorAll('#btn-limpiar').forEach((b) => b.addEventListener('click', () => {
      NUM.forEach((n) => { campo(n).value = ''; campo(n).removeAttribute('aria-invalid'); });
      campo('frecuencia').value = '';
      ocultar('aviso-faltan', 'aviso-rango', 'msg-ok', 'msg-fail');
      dash.draw('preview');
    }));

    document.querySelectorAll('#btn-eliminar').forEach((b) => b.addEventListener('click', async () => {
      const f = campo('fecha');
      if (!f.value || !f.validity.valid) return;
      if (b.dataset.confirm !== '1') {
        b.dataset.confirm = '1';
        b.textContent = '¿Eliminar el ' + legible(f.value) + '? Toca otra vez';
        clearTimeout(tConf);
        tConf = setTimeout(desarmar, 5000);
        return;
      }
      clearTimeout(tConf);
      b.disabled = true;
      ocultar('msg-ok', 'msg-fail', 'msg-borrado', 'msg-borrado-fail');
      let ok = true;
      try {
        const db = await claude.use('db');
        if (!db) throw new Error('sin db');
        await db.doc(`${RUTA}/${f.value}`).delete();
      } catch (e) { ok = false; }
      desarmar();
      if (ok) {
        vaciar();
        ocultar('aviso-existe', 'btn-eliminar');
        dash.draw('preview');
      }
      mostrar('msg-borrado', ok);
      mostrar('msg-borrado-fail', !ok);
    }));

    let guardando = false;
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (guardando) return;
      ocultar('aviso-faltan', 'aviso-rango', 'msg-ok', 'msg-fail', 'msg-borrado', 'msg-borrado-fail');
      const f = campo('fecha');
      let faltan = false;
      if (!f.value || !f.validity.valid) { f.setAttribute('aria-invalid', 'true'); faltan = true; } else f.removeAttribute('aria-invalid');
      REQ.forEach((n) => { if (val(n) == null) { campo(n).setAttribute('aria-invalid', 'true'); faltan = true; } });
      NUM.forEach((n) => { const v = val(n); if (v != null && v < 0) { campo(n).setAttribute('aria-invalid', 'true'); faltan = true; } });
      if (faltan) { mostrar('aviso-faltan', true); return; }
      const fuera = PCT.filter((n) => val(n) != null && val(n) > 100);
      if (fuera.length) { fuera.forEach((n) => campo(n).setAttribute('aria-invalid', 'true')); mostrar('aviso-rango', true); return; }
      const row = { fecha: f.value, frecuencia: String(campo('frecuencia').value || '').trim().slice(0, 60), actualizado: new Date().toISOString() };
      NUM.forEach((n) => { row[n] = val(n); });
      guardando = true;
      document.querySelectorAll('#btn-guardar').forEach((b) => { b.disabled = true; });
      let ok = true;
      try {
        const db = await claude.use('db');
        if (!db) throw new Error('sin db');
        await db.doc(`${RUTA}/${f.value}`).set(row);
      } catch (e) { ok = false; if (e && e.code === 'invalid_argument' && MM.soloLectura) MM.soloLectura(); }
      guardando = false;
      document.querySelectorAll('#btn-guardar').forEach((b) => { b.disabled = false; });
      mostrar('msg-ok', ok);
      mostrar('msg-fail', !ok);
      if (ok) { mostrar('aviso-existe', true); mostrar('btn-eliminar', true); }
    });
  }

  dash.draw('preview', (el) => {
    el.replaceChildren();
    const div = (a, b) => (a == null || b == null || b === 0) ? null : a / b;
    const eq = val('equipos_despachados'), cam = val('camiones_utilizados'), stu = val('stu_cargadas');
    const items = [
      ['STU por camión', 'stu_camion', MM.r(div(stu, cam), 1)],
      ['Equipos por camión', 'equipos_camion', MM.r(div(eq, cam), 1)],
      ['Costo / STU', 'costo_stu', val('costo_stu')],
      ['Tiempo de carga', 'tiempo_carga', val('tiempo_carga_min')],
      ['% OTIF', 'otif', val('otif')],
      ['% Fill Rate', 'fill_rate', val('fill_rate')]
    ];
    items.forEach(([lab, id, v]) => {
      const dt = document.createElement('dt'); dt.textContent = lab;
      const dd = document.createElement('dd'); dd.textContent = MM.fmtFull(id, v);
      el.append(dt, dd);
    });
  });

  const F = {
    demanda_total: 'equipos', equipos_despachados: 'equipos', camiones_utilizados: 'equipos', stu_cargadas: 'equipos', stu_camion: 'stu_camion',
    equipos_camion: 'equipos_camion', tiempo_carga_min: 'tiempo_carga', costo_stu: 'costo_stu', otif: 'otif', fill_rate: 'fill_rate'
  };
  // ---- Rango de fechas del Historial ----
  const iso = d3.timeFormat('%Y-%m-%d');
  const rango = { desde: '', hasta: '', preset: 'todo' };
  const dIn = document.getElementById('h-desde'), hIn = document.getElementById('h-hasta');
  function limites() {
    let a = rango.desde, z = rango.hasta;
    if (a && z && a > z) [a, z] = [z, a];
    return [a, z];
  }
  function enRango(rows) {
    const [a, z] = limites();
    return rows.filter((r) => (!a || r.fecha >= a) && (!z || r.fecha <= z));
  }
  function redibujar() {
    document.querySelectorAll('[data-rango]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rango === rango.preset)));
    dash.draw('h-resumen'); dash.draw('tabla-hist'); dash.draw('tabla-hist-total');
  }
  function fijar(desde, hasta, preset) {
    rango.desde = desde; rango.hasta = hasta; rango.preset = preset || '';
    if (dIn && document.activeElement !== dIn) dIn.value = desde;
    if (hIn && document.activeElement !== hIn) hIn.value = hasta;
    redibujar();
  }
  [dIn, hIn].forEach((inp) => inp && inp.addEventListener('change', () => {
    if (inp.value && !inp.validity.valid) return;
    fijar(dIn.value || '', hIn.value || '', '');
  }));
  document.querySelectorAll('[data-rango]').forEach((b) => b.addEventListener('click', () => {
    const hoyD = new Date(); hoyD.setHours(0, 0, 0, 0);
    const t = b.dataset.rango;
    if (t === 'semana') { const lun = new Date(hoyD); lun.setDate(hoyD.getDate() - ((hoyD.getDay() + 6) % 7)); fijar(iso(lun), iso(hoyD), t); }
    else if (t === 'mes') fijar(iso(new Date(hoyD.getFullYear(), hoyD.getMonth(), 1)), iso(hoyD), t);
    else if (t === 'mes-ant') fijar(iso(new Date(hoyD.getFullYear(), hoyD.getMonth() - 1, 1)), iso(new Date(hoyD.getFullYear(), hoyD.getMonth(), 0)), t);
    else fijar('', '', 'todo');
  }));
  document.querySelectorAll('[data-rango="todo"]').forEach((b) => b.setAttribute('aria-pressed', 'true'));
  const larga = (f) => f.split('-').reverse().join('/');
  dash.draw('h-resumen', (el) => {
    const d = dash.data('diario');
    el.replaceChildren();
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    const [a, z] = limites();
    const n = enRango(d.data).length;
    const b1 = document.createElement('b');
    b1.textContent = a && z ? `Del ${larga(a)} al ${larga(z)}` : a ? `Desde el ${larga(a)}` : z ? `Hasta el ${larga(z)}` : 'Todos los días';
    el.append(b1, ` · ${n} ${n === 1 ? 'día' : 'días'} con registro`);
  });
  dash.draw('tabla-hist-total', (el) => {
    const d = dash.data('diario');
    el.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = enRango(d.data);
    if (!rows.length) return;
    const vals = (rs, k) => rs.map((r) => r[k]).filter((x) => x != null);
    const suma = (k) => { const v = vals(rows, k); return v.length ? d3.sum(v) : null; };
    const prom = (k) => { const v = vals(rows, k); return v.length ? d3.mean(v) : null; };
    // STU y equipos por camión: total cargado entre total de camiones de los días que tienen ambos datos
    const porCamion = (k) => {
      const rs = rows.filter((r) => r[k] != null && r.camiones_utilizados);
      const cam = d3.sum(rs, (r) => r.camiones_utilizados);
      return cam ? d3.sum(rs, (r) => r[k]) / cam : null;
    };
    const tot = {
      demanda_total: suma('demanda_total'), equipos_despachados: suma('equipos_despachados'), camiones_utilizados: suma('camiones_utilizados'),
      stu_cargadas: suma('stu_cargadas'), stu_camion: porCamion('stu_cargadas'), equipos_camion: porCamion('equipos_despachados'),
      tiempo_carga_min: prom('tiempo_carga_min'), costo_stu: prom('costo_stu'), otif: prom('otif'), fill_rate: prom('fill_rate')
    };
    const tr = el.insertRow();
    const t0 = tr.insertCell(); t0.colSpan = 2; t0.textContent = `Total del periodo (${rows.length} ${rows.length === 1 ? 'día' : 'días'})`; t0.style.whiteSpace = 'nowrap';
    Object.keys(F).forEach((k) => {
      const td = tr.insertCell(); td.className = 'num';
      td.textContent = tot[k] == null ? '—' : MM.fmt(F[k], tot[k]) + (MM.UNI[F[k]] === '%' ? '%' : '');
    });
    tr.insertCell().className = 'mm-noprint';
  });

  dash.draw('tabla-hist', (el) => {
    const d = dash.data('diario');
    el.replaceChildren();
    if (d.status !== 'ok') {
      if (d.status === 'error') { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.className = 'mm-empty'; td.textContent = 'No se pudo cargar el historial.'; }
      return;
    }
    if (!d.data.length) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.className = 'mm-empty'; td.textContent = 'Aún no hay días registrados. Usa “+ Registrar datos” para agregar el primero.'; return; }
    const filas = enRango(d.data);
    if (!filas.length) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.className = 'mm-empty'; td.textContent = 'No hay días registrados entre esas fechas.'; return; }
    filas.forEach((r) => {
      const tr = el.insertRow();
      tr.dataset.key = r.fecha;
      const td0 = tr.insertCell(); td0.textContent = MM.fDia(MM.parse(r.fecha)) + ' ' + r.fecha.slice(0, 4); td0.style.whiteSpace = 'nowrap';
      const tf = tr.insertCell(); tf.textContent = r.frecuencia || '—';
      Object.keys(F).forEach((k) => {
        const td = tr.insertCell(); td.className = 'num';
        td.textContent = r[k] == null ? '—' : MM.fmt(F[k], r[k]) + (MM.UNI[F[k]] === '%' ? '%' : '');
      });
      const ta = tr.insertCell(); ta.className = 'mm-noprint'; ta.style.whiteSpace = 'nowrap';
      if (r.origen === 'captura') {
        const be = document.createElement('button'); be.type = 'button'; be.className = 'mm-rowbtn'; be.textContent = 'Editar';
        be.addEventListener('click', () => MM.editar(r.fecha));
        const bd = document.createElement('button'); bd.type = 'button'; bd.className = 'mm-rowbtn del'; bd.textContent = 'Eliminar';
        let t = null;
        bd.addEventListener('click', async () => {
          if (bd.dataset.confirm !== '1') {
            bd.dataset.confirm = '1'; bd.textContent = '¿Confirmar?';
            t = setTimeout(() => { bd.dataset.confirm = ''; bd.textContent = 'Eliminar'; }, 4000);
            return;
          }
          clearTimeout(t);
          bd.disabled = true;
          let ok = true;
          try { const db = await claude.use('db'); if (!db) throw new Error('sin db'); await db.doc(`${RUTA}/${r.fecha}`).delete(); } catch (e) { ok = false; }
          document.querySelectorAll('#msg-hist-fail').forEach((p) => { p.hidden = ok; });
          if (!ok) { bd.disabled = false; bd.dataset.confirm = ''; bd.textContent = 'Eliminar'; }
        });
        ta.append(be, bd);
      } else {
        ta.textContent = 'Ejemplo';
        ta.style.color = 'var(--color-fg-muted)';
        ta.style.fontSize = 'var(--cds-font-size-caption)';
      }
    });
  });
})();
