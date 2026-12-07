/* ---------- Ayudantes compartidos ---------- */
(function () {
  const es = d3.timeFormatLocale({
    dateTime: '%A, %e de %B de %Y, %X', date: '%d/%m/%Y', time: '%H:%M:%S', periods: ['a. m.', 'p. m.'],
    days: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
    shortDays: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
    months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    shortMonths: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']
  });
  const MM = window.MM = {};
  MM.parse = d3.utcParse('%Y-%m-%d');
  MM.iso = d3.utcFormat('%Y-%m-%d');
  MM.fDia = es.utcFormat('%a %-d %b');
  MM.fCorto = es.utcFormat('%-d %b');
  MM.fNum = es.utcFormat('%-d/%-m');
  MM.fSem = d3.utcFormat('%V');
  MM.r = (v, d) => (v == null || !isFinite(v)) ? null : Math.round(v * 10 ** d) / 10 ** d;
  MM.mean = (arr) => { const a = arr.filter((v) => v != null && isFinite(v)); return a.length ? d3.mean(a) : null; };
  MM.rango = (ini, fin) => ini.getUTCMonth() === fin.getUTCMonth()
    ? `${ini.getUTCDate()}–${MM.fCorto(fin)}` : `${MM.fCorto(ini)} – ${MM.fCorto(fin)}`;
  MM.semana = (d) => d3.utcMonday.floor(d);
  MM.etiquetaSemana = (ini) => `Semana ${+MM.fSem(ini)} (${MM.rango(ini, d3.utcDay.offset(ini, 6))})`;
  // indicador -> columna diaria
  MM.IND = { equipos: 'equipos_despachados', demanda: 'demanda_total', camiones: 'camiones_utilizados',
    tiempo_carga: 'tiempo_carga_min', stu_camion: 'stu_camion', equipos_camion: 'equipos_camion',
    costo_stu: 'costo_stu', otif: 'otif', fill_rate: 'fill_rate' };
  MM.SUMA = new Set(['equipos', 'demanda', 'camiones']);
  MM.DEC = { equipos: 0, demanda: 0, camiones: 0, tiempo_carga: 1, stu_camion: 1, equipos_camion: 1, costo_stu: 2, otif: 1, fill_rate: 1 };
  MM.UNI = { equipos: '', demanda: '', camiones: '', tiempo_carga: ' min', stu_camion: '', equipos_camion: '', costo_stu: '', otif: '%', fill_rate: '%' };
  MM.PRE = { costo_stu: 'L ' };
  MM.agregar = (id, dias) => {
    const f = MM.IND[id];
    if (!f || !dias.length) return null;
    const vals = dias.map((d) => d[f]).filter((v) => v != null);
    if (!vals.length) return null;
    return MM.r(MM.SUMA.has(id) ? d3.sum(vals) : d3.mean(vals), MM.DEC[id]);
  };
  MM.ref = (diario, p) => (p && /^\d{4}-\d{2}-\d{2}$/.test(p.fecha || '')) ? p.fecha : (diario.length ? diario[0].fecha : null);
  MM.periodos = (diario, p) => {
    const vista = p && p.vista === 'diaria' ? 'diaria' : 'semanal';
    const ref = MM.ref(diario, p);
    if (!ref) return null;
    const rd = MM.parse(ref);
    if (vista === 'diaria') {
      const prev = diario.find((d) => d.fecha < ref);
      return { vista, act: diario.filter((d) => d.fecha === ref), ant: prev ? [prev] : [],
        lAct: MM.fDia(rd), lAnt: prev ? MM.fDia(MM.parse(prev.fecha)) : 'sin registro previo' };
    }
    const ws = MM.semana(rd), pws = d3.utcDay.offset(ws, -7), we = d3.utcDay.offset(ws, 7);
    const a = MM.iso(ws), b = MM.iso(we), c = MM.iso(pws);
    return { vista, act: diario.filter((d) => d.fecha >= a && d.fecha < b), ant: diario.filter((d) => d.fecha >= c && d.fecha < a),
      lAct: MM.etiquetaSemana(ws), lAnt: MM.etiquetaSemana(pws) };
  };
  MM.fmt = (id, v) => v == null ? '—' : d3.format(`,.${MM.DEC[id] ?? 1}f`)(v);
  MM.fmtFull = (id, v) => v == null ? '—' : (MM.PRE[id] || '') + MM.fmt(id, v) + (MM.UNI[id] || '');
  MM.fmtMeta = (id, v) => v == null ? '—' : d3.format(`,.${MM.DEC[id] ?? 1}~f`)(v);
  MM.n = (v) => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
})();

/* ---------- Cálculos (visibles en Fuentes) ---------- */
dash.calc('registros', {
  inputs: ['captura', 'ejemplo'],
  title: 'Registros diarios en uso',
  description: 'Los días guardados con Registrar datos; mientras no haya ninguno, los datos de ejemplo.',
  fn: (captura, ejemplo) => {
    const n = (v) => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
    const reales = (captura || []).filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.fecha || r.id || '')));
    const usar = reales.length ? reales : (ejemplo || []);
    const origen = reales.length ? 'captura' : 'ejemplo';
    return usar.map((r) => ({
      fecha: String(r.fecha || r.id), origen,
      equipos_despachados: n(r.equipos_despachados), demanda_total: n(r.demanda_total), camiones_utilizados: n(r.camiones_utilizados),
      frecuencia: r.frecuencia ? String(r.frecuencia) : '',
      stu_cargadas: n(r.stu_cargadas), tiempo_carga_min: n(r.tiempo_carga_min), costo_stu: n(r.costo_stu),
      otif: n(r.otif), fill_rate: n(r.fill_rate)
    })).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  }
});

dash.calc('diario', {
  inputs: ['registros'],
  title: 'Indicadores por día',
  description: 'Cada día registrado, con STU por camión y equipos por camión calculados. El costo / STU, el % OTIF y el % Fill Rate se toman tal como se registraron.',
  fn: (registros) => {
    const div = (a, b) => (a == null || b == null || b === 0) ? null : a / b;
    const rd = (v, d) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d;
    return (registros || []).map((r) => ({
      ...r,
      stu_camion: rd(div(r.stu_cargadas, r.camiones_utilizados), 1),
      equipos_camion: rd(div(r.equipos_despachados, r.camiones_utilizados), 1)
    }));
  }
});

dash.calc('resumen', {
  inputs: ['diario', 'catalogo'],
  title: 'Detalle de indicadores del periodo',
  description: 'Cada indicador en el periodo elegido y en el anterior. Equipos y camiones se suman; el resto se promedia entre los días con dato.',
  fn: (diario, catalogo) => {
    const p = dash.params();
    const per = MM.periodos(diario || [], p);
    return (catalogo || []).slice().sort((a, b) => a.orden - b.orden).map((c) => {
      const actual = per ? MM.agregar(c.id, per.act) : null;
      const anterior = per ? MM.agregar(c.id, per.ant) : null;
      const esPct = c.unidad === '%';
      let variacion = null;
      if (actual != null && anterior != null) {
        variacion = esPct ? MM.r(actual - anterior, 1) : (anterior === 0 ? null : MM.r((actual - anterior) / anterior * 100, 1));
      }
      const meta = c.meta == null ? null : +c.meta;
      let estado = 'Sin meta';
      if (meta != null) estado = actual == null ? 'Sin dato' : ((c.mejor === 'bajo' ? actual <= meta : actual >= meta) ? 'En meta' : 'Fuera de meta');
      const mejora = (variacion == null || c.mejor === 'neutro' || variacion === 0) ? 0 : (c.mejor === 'bajo' ? -Math.sign(variacion) : Math.sign(variacion));
      return { id: c.id, area: c.area, indicador: c.indicador, responsable: c.responsable, unidad: c.unidad, mejor: c.mejor,
        actual, anterior, variacion, variacion_unidad: esPct ? 'pp' : '%', meta, estado, mejora,
        periodo: per ? per.lAct : '', periodo_anterior: per ? per.lAnt : '',
        dias: per ? per.act.length : 0, dias_anterior: per ? per.ant.length : 0 };
    });
  }
});

dash.calc('serie', {
  inputs: ['diario'],
  title: 'Evolución por periodo',
  description: 'Las últimas 8 semanas (vista semanal) o los últimos 14 días con registro (vista diaria) hasta la fecha de referencia.',
  fn: (diario) => {
    const p = dash.params();
    const d = diario || [];
    const ref = MM.ref(d, p);
    if (!ref) return [];
    const ids = Object.keys(MM.IND);
    const fila = (clave, etiqueta, corta, dias, actual) => {
      const o = { clave, etiqueta, corta, dias: dias.length, actual };
      ids.forEach((id) => { o[id] = MM.agregar(id, dias); });
      return o;
    };
    if (p.vista === 'diaria') {
      return d.filter((x) => x.fecha <= ref).slice(0, 14).reverse()
        .map((x) => fila(x.fecha, MM.fDia(MM.parse(x.fecha)), MM.fNum(MM.parse(x.fecha)), [x], x.fecha === ref));
    }
    const ws = MM.semana(MM.parse(ref));
    const out = [];
    for (let i = 7; i >= 0; i--) {
      const s = d3.utcDay.offset(ws, -7 * i), a = MM.iso(s), b = MM.iso(d3.utcDay.offset(s, 7));
      out.push(fila(a, MM.etiquetaSemana(s), 'S' + (+MM.fSem(s)), d.filter((x) => x.fecha >= a && x.fecha < b), i === 0));
    }
    return out;
  }
});
