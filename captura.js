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
  dash.draw('tabla-hist', (el) => {
    const d = dash.data('diario');
    el.replaceChildren();
    if (d.status !== 'ok') {
      if (d.status === 'error') { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.className = 'mm-empty'; td.textContent = 'No se pudo cargar el historial.'; }
      return;
    }
    if (!d.data.length) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.className = 'mm-empty'; td.textContent = 'Aún no hay días registrados. Usa “+ Registrar datos” para agregar el primero.'; return; }
    d.data.forEach((r) => {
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
