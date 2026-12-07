/* ---------- Pestaña Gráficos: uno o varios indicadores en el mismo gráfico ---------- */
(function () {
  // Unidad de cada indicador: los que comparten unidad comparten eje
  MM.UKEY = { equipos: 'equipos', demanda: 'equipos', camiones: 'camiones', tiempo_carga: 'min', stu_camion: 'STU',
    equipos_camion: 'eq/camión', costo_stu: 'L', otif: '%', fill_rate: '%' };
  MM.GCOL = ['var(--mm-red)', 'var(--color-fg)', '#8d949a', '#c8860b'];
  MM.GMAX = 4;
  MM.selGraf = (p) => {
    const raw = p && p.grafico;
    const arr = Array.isArray(raw) ? raw : (typeof raw === 'string' && raw ? raw.split(',') : []);
    const out = [];
    arr.forEach((id) => { if (MM.IND[id] && !out.includes(id) && out.length < MM.GMAX) out.push(id); });
    return out.length ? out : ['equipos'];
  };
})();

dash.calc('serie_graf', {
  inputs: ['diario', 'serie'],
  title: 'Periodos del gráfico',
  description: 'Sin rango de fechas: las últimas 8 semanas o 14 días hasta la fecha de referencia. Con rango: cada semana (o día con registro) entre las dos fechas.',
  fn: (diario, serie) => {
    const p = dash.params();
    let a = p.g_desde || '', z = p.g_hasta || '';
    if (!a && !z) return serie || [];
    const d = diario || [];
    if (!d.length) return [];
    if (a && z && a > z) [a, z] = [z, a];
    const fechas = d.map((x) => x.fecha);
    if (!a) a = d3.min(fechas);
    if (!z) z = d3.max(fechas);
    const dias = d.filter((x) => x.fecha >= a && x.fecha <= z).sort((x, y) => (x.fecha < y.fecha ? -1 : 1));
    const ids = Object.keys(MM.IND);
    const fila = (clave, etiqueta, corta, rs) => {
      const o = { clave, etiqueta, corta, dias: rs.length, actual: false };
      ids.forEach((id) => { o[id] = MM.agregar(id, rs); });
      return o;
    };
    let out;
    if (p.vista === 'diaria') {
      out = dias.map((x) => fila(x.fecha, MM.fDia(MM.parse(x.fecha)), MM.fNum(MM.parse(x.fecha)), [x]));
    } else {
      out = [];
      for (let s = MM.semana(MM.parse(a)); MM.iso(s) <= z; s = d3.utcDay.offset(s, 7)) {
        const ini = MM.iso(s), fin = MM.iso(d3.utcDay.offset(s, 7));
        out.push(fila(ini, MM.etiquetaSemana(s), 'S' + (+MM.fSem(s)), dias.filter((x) => x.fecha >= ini && x.fecha < fin)));
      }
    }
    if (out.length) out[out.length - 1].actual = true;
    return out;
  }
});

dash.calc('grafico', {
  inputs: ['serie_graf', 'catalogo'],
  title: 'Indicadores elegidos en Gráficos',
  description: 'Valores por periodo de cada indicador elegido en la pestaña Gráficos, con su meta.',
  fn: (serie, catalogo) => {
    const sel = MM.selGraf(dash.params());
    const out = [];
    sel.forEach((id) => {
      const c = (catalogo || []).find((x) => x.id === id) || {};
      const meta = c.meta == null ? null : +c.meta;
      (serie || []).forEach((r) => out.push({
        clave: r.clave, etiqueta: r.etiqueta, corta: r.corta, actual: r.actual,
        indicador: id, nombre: c.indicador || id, valor: r[id], meta,
        en_meta: meta == null || r[id] == null ? null : (c.mejor === 'bajo' ? r[id] <= meta : r[id] >= meta)
      }));
    });
    return out;
  }
});

dash.calc('grafico_resumen', {
  inputs: ['grafico'],
  title: 'Resumen de los indicadores elegidos',
  description: 'Por indicador: valor del periodo elegido, promedio, máximo y mínimo entre los periodos del gráfico.',
  fn: (grafico) => {
    const g = grafico || [];
    const ids = [...new Set(g.map((r) => r.indicador))];
    return ids.map((id) => {
      const rows = g.filter((r) => r.indicador === id);
      const v = rows.filter((r) => r.valor != null);
      const cur = rows.find((r) => r.actual);
      const conMeta = rows.length && rows[0].meta != null;
      const enMeta = conMeta ? v.filter((r) => r.en_meta === true).length : null;
      return {
        indicador: id, nombre: rows.length ? rows[0].nombre : id,
        ultimo: cur && cur.valor != null ? cur.valor : null,
        promedio: v.length ? MM.r(d3.mean(v, (r) => r.valor), MM.DEC[id]) : null,
        maximo: v.length ? d3.max(v, (r) => r.valor) : null,
        minimo: v.length ? d3.min(v, (r) => r.valor) : null,
        en_meta: enMeta, periodos: v.length,
        en_meta_txt: conMeta ? `${enMeta} de ${v.length}` : 'Sin meta'
      };
    });
  }
});

(function () {
  const mostrarMax = (si) => document.querySelectorAll('#aviso-max').forEach((e) => { e.hidden = !si; });

  document.querySelectorAll('[data-grafico]').forEach((b) => b.addEventListener('click', () => {
    const cur = MM.selGraf(dash.params());
    const id = b.dataset.grafico;
    let next;
    if (cur.includes(id)) {
      next = cur.filter((x) => x !== id);
      if (!next.length) return;
    } else {
      if (cur.length >= MM.GMAX) { mostrarMax(true); return; }
      next = cur.concat([id]);
    }
    mostrarMax(false);
    dash.setParams({ grafico: next });
  }));
  document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    mostrarMax(false);
    dash.setParams({ grafico: b.dataset.preset.split(',') });
  }));
  document.querySelectorAll('#btn-limpiar-graf').forEach((b) => b.addEventListener('click', () => {
    mostrarMax(false);
    dash.setParams({ grafico: [MM.selGraf(dash.params())[0]] });
  }));
  document.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => dash.setParams({ tipo: b.dataset.tipo })));

  // Rango de fechas del gráfico
  const iso = d3.timeFormat('%Y-%m-%d');
  const gD = document.getElementById('g-desde'), gH = document.getElementById('g-hasta');
  [gD, gH].forEach((inp) => inp && inp.addEventListener('change', () => {
    if (inp.value && !inp.validity.valid) return;
    dash.setParams({ g_desde: gD.value || '', g_hasta: gH.value || '', g_preset: '' });
  }));
  document.querySelectorAll('[data-grango]').forEach((b) => b.addEventListener('click', () => {
    const h = new Date(); h.setHours(0, 0, 0, 0);
    const t = b.dataset.grango;
    let a = '', z = '';
    if (t === 'mes') { a = iso(new Date(h.getFullYear(), h.getMonth(), 1)); z = iso(h); }
    else if (t === 'mes-ant') { a = iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)); z = iso(new Date(h.getFullYear(), h.getMonth(), 0)); }
    else if (t === '3m') { a = iso(new Date(h.getFullYear(), h.getMonth() - 2, 1)); z = iso(h); }
    dash.setParams({ g_desde: a, g_hasta: z, g_preset: t });
  }));

  dash.onData(() => {
    const p = dash.params();
    const sel = MM.selGraf(p);
    const tipo = p.tipo === 'lineas' ? 'lineas' : 'barras';
    const unidades = [...new Set(sel.map((id) => MM.UKEY[id]))];
    document.querySelectorAll('[data-grafico]').forEach((b) => {
      const i = sel.indexOf(b.dataset.grafico);
      b.setAttribute('aria-pressed', String(i >= 0));
      b.style.setProperty('--c', i >= 0 ? MM.GCOL[i] : '');
    });
    document.querySelectorAll('[data-tipo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tipo === tipo)));
    document.querySelectorAll('[data-def]').forEach((e) => { e.hidden = !sel.includes(e.dataset.def); });
    document.querySelectorAll('.g-nota-barras').forEach((e) => { e.hidden = !(tipo === 'barras' && sel.length > 1 && unidades.length <= 2); });
    document.querySelectorAll('.g-nota-dual').forEach((e) => { e.hidden = unidades.length !== 2; });
    document.querySelectorAll('.g-nota-indice').forEach((e) => { e.hidden = unidades.length <= 2; });
    document.querySelectorAll('#btn-limpiar-graf').forEach((e) => { e.hidden = sel.length < 2; });
    const conRango = !!(p.g_desde || p.g_hasta);
    document.querySelectorAll('[data-grango]').forEach((b) => b.setAttribute('aria-pressed', String(conRango ? b.dataset.grango === p.g_preset : b.dataset.grango === 'todo')));
    if (gD && document.activeElement !== gD) gD.value = p.g_desde || '';
    if (gH && document.activeElement !== gH) gH.value = p.g_hasta || '';
  });

  dash.draw('g-periodo', (el) => {
    const p = dash.params();
    const larga = (f) => f.split('-').reverse().join('/');
    let a = p.g_desde || '', z = p.g_hasta || '';
    if (a && z && a > z) [a, z] = [z, a];
    const s = dash.data('serie_graf');
    const n = s.status === 'ok' ? (s.data || []).length : 0;
    const unidad = p.vista === 'diaria' ? (n === 1 ? 'día con registro' : 'días con registro') : (n === 1 ? 'semana' : 'semanas');
    if (!a && !z) el.textContent = p.vista === 'diaria' ? 'Últimos 14 días con registro hasta la fecha de referencia.' : 'Últimas 8 semanas hasta la fecha de referencia.';
    else el.textContent = (a && z ? `Del ${larga(a)} al ${larga(z)}` : a ? `Desde el ${larga(a)}` : `Hasta el ${larga(z)}`) + ` · ${n} ${unidad}.` + (p.vista === 'diaria' ? '' : ' La primera y la última semana solo cuentan los días dentro del rango.');
  });

  dash.draw('g-titulo', (el) => {
    const g = dash.data('grafico');
    const sel = MM.selGraf(dash.params());
    const rows = g.status === 'ok' ? (g.data || []) : [];
    const nombres = sel.map((id) => { const r = rows.find((x) => x.indicador === id); return r ? r.nombre : null; }).filter(Boolean);
    el.textContent = nombres.length ? nombres.join(' vs ') : '—';
  });

  dash.draw('g-leyenda', (el) => {
    const g = dash.data('grafico');
    const p = dash.params();
    const sel = MM.selGraf(p);
    const tipo = p.tipo === 'lineas' ? 'lineas' : 'barras';
    const rows = g.status === 'ok' ? (g.data || []) : [];
    const unidades = [...new Set(sel.map((id) => MM.UKEY[id]))];
    el.replaceChildren();
    sel.forEach((id, i) => {
      const r = rows.find((x) => x.indicador === id);
      if (!r) return;
      const li = document.createElement('li');
      const sw = document.createElement('span');
      sw.className = 'mm-sw' + (tipo === 'barras' && i === 0 && unidades.length <= 2 ? ' bar' : '');
      sw.style.background = MM.GCOL[i];
      li.append(sw, document.createTextNode(r.nombre + (unidades.length === 2 ? (MM.UKEY[id] === unidades[0] ? ' · eje izquierdo' : ' · eje derecho') : '')));
      el.append(li);
    });
  });

  dash.draw('g-tabla', (el) => {
    const r = dash.data('grafico_resumen');
    const sel = MM.selGraf(dash.params());
    el.replaceChildren();
    if (r.status !== 'ok') {
      if (r.status === 'error') { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 5; td.className = 'mm-empty'; td.textContent = 'No se pudo calcular el resumen.'; }
      return;
    }
    (r.data || []).forEach((x) => {
      const tr = el.insertRow();
      tr.dataset.key = x.indicador;
      const td0 = tr.insertCell();
      const dot = document.createElement('span'); dot.className = 'mm-gdot'; dot.style.background = MM.GCOL[Math.max(0, sel.indexOf(x.indicador))];
      td0.append(dot, document.createTextNode(x.nombre));
      ['ultimo', 'promedio', 'maximo', 'minimo'].forEach((f) => { const td = tr.insertCell(); td.className = 'num'; td.textContent = MM.fmtFull(x.indicador, x[f]); });
    });
  });

  function tip(el) {
    const t = document.createElement('div');
    t.className = 'mm-tip'; t.hidden = true; el.append(t);
    return {
      show(nodes, x, y) {
        t.replaceChildren(...nodes); t.hidden = false;
        const w = t.offsetWidth, W = el.clientWidth;
        t.style.left = Math.max(w / 2, Math.min(W - w / 2, x)) + 'px';
        t.style.top = Math.max(t.offsetHeight + 8, y) + 'px';
      },
      hide() { t.hidden = true; }
    };
  }
  const linea = (color, label, val) => {
    const d = document.createElement('div');
    const dot = document.createElement('span'); dot.className = 'mm-gdot'; dot.style.background = color; dot.style.width = '8px'; dot.style.height = '8px';
    const s = document.createElement('span'); s.textContent = label + ' ';
    const b = document.createElement('b'); b.textContent = val;
    d.append(dot, s, b); return d;
  };
  const titulo = (txt) => { const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = txt; d.append(b); return d; };
  const corto = (u, t) => (u === 'L' ? 'L ' : '') + d3.format(',~f')(t) + (u === '%' ? '%' : '');

  dash.draw('ch-grafico', (el) => {
    const g = dash.data('grafico');
    if (g.status !== 'loading') el.classList.remove('dash-skeleton');
    if (g.status === 'loading') return;
    const p = dash.params();
    const sel = MM.selGraf(p);
    const tipo = p.tipo === 'lineas' ? 'lineas' : 'barras';
    const rows = g.status === 'ok' ? (g.data || []) : [];
    el.replaceChildren();
    let series = sel.map((id, i) => ({ id, i, color: MM.GCOL[i], u: MM.UKEY[id], pts: rows.filter((r) => r.indicador === id).map((r) => ({ ...r })) }));
    series = series.filter((s) => s.pts.some((r) => r.valor != null));
    if (!series.length) {
      const pe = document.createElement('p'); pe.className = 'mm-empty';
      pe.textContent = g.status === 'error' ? 'No se pudieron cargar los datos de este gráfico.' : 'Sin datos para el periodo elegido.';
      el.append(pe); return;
    }
    const unidades = [...new Set(sel.map((id) => MM.UKEY[id]))];
    const indice = unidades.length > 2;
    series.forEach((s) => {
      const media = d3.mean(s.pts, (r) => r.valor);
      s.pts.forEach((r) => { r.y = r.valor == null ? null : (indice ? (media ? r.valor / media * 100 : null) : r.valor); });
      s.meta = indice ? null : s.pts[0].meta;
      s.axis = indice || s.u === unidades[0] ? 'L' : 'R';
      s.bar = !indice && tipo === 'barras' && s.i === 0;
    });
    const periodos = series[0].pts.map((r) => r);
    const W = el.clientWidth || 600, H = 340;

    const dominio = (lado) => {
      const ss = series.filter((s) => s.axis === lado);
      if (!ss.length) return null;
      const vals = ss.flatMap((s) => s.pts.map((r) => r.y).concat(s.meta != null ? [s.meta] : [])).filter((v) => v != null);
      const u = indice ? 'idx' : ss[0].u;
      let lo, hi = d3.max(vals), mn = d3.min(vals);
      if (u === '%') { lo = Math.max(0, Math.floor((mn - 3) / 5) * 5); hi = 100; return { sc: d3.scaleLinear().domain([lo, hi]), u }; }
      if (ss.some((s) => s.bar)) { lo = 0; hi = hi * 1.12; }
      else { const span = (hi - mn) || hi || 1; lo = Math.max(0, mn - span * 0.35); hi = hi + span * 0.2; }
      return { sc: d3.scaleLinear().domain([lo, hi]).nice(5), u };
    };
    const L = dominio('L'), R = dominio('R');
    const tL = L.sc.ticks(5), tR = R ? R.sc.ticks(5) : [];
    const fmtEje = (ax, t) => (ax.u === 'idx' ? d3.format(',~f')(t) : corto(ax.u, t));
    const m = { t: 26, b: 30, l: 14 + 7 * d3.max(tL, (t) => fmtEje(L, t).length), r: R ? 14 + 7 * d3.max(tR, (t) => fmtEje(R, t).length) : 14 };
    L.sc.range([H - m.b, m.t]); if (R) R.sc.range([H - m.b, m.t]);
    const yOf = (s) => (s.axis === 'L' ? L.sc : R.sc);
    const x = d3.scaleBand().domain(periodos.map((r) => r.clave)).range([m.l, W - m.r]).padding(0.28);
    const xc = (r) => x(r.clave) + x.bandwidth() / 2;

    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Gráfico comparativo por periodo de: ' + series.map((s) => s.pts[0].nombre).join(', '));
    svg.selectAll('line.grid').data(tL).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (t) => L.sc(t)).attr('y2', (t) => L.sc(t)).style('stroke', 'var(--cds-chart-grid)');
    svg.selectAll('text.yl').data(tL).join('text').attr('x', m.l - 8).attr('y', (t) => L.sc(t) + 4).attr('text-anchor', 'end').text((t) => fmtEje(L, t));
    if (R) svg.selectAll('text.yr').data(tR).join('text').attr('x', W - m.r + 8).attr('y', (t) => R.sc(t) + 4).attr('text-anchor', 'start').text((t) => fmtEje(R, t));
    if (indice) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', L.sc(100)).attr('y2', L.sc(100)).style('stroke', 'var(--cds-chart-axis)').style('stroke-dasharray', '2 3');

    // barras (solo el primer indicador en modo «Barras y líneas»)
    series.filter((s) => s.bar).forEach((s) => {
      const y = yOf(s), base = y.domain()[0];
      const bw = x.bandwidth() * (series.length > 1 ? 0.7 : 1), off = (x.bandwidth() - bw) / 2;
      svg.selectAll(null).data(s.pts.filter((r) => r.y != null)).join('rect')
        .attr('x', (r) => x(r.clave) + off).attr('width', bw).attr('y', (r) => y(r.y)).attr('height', (r) => Math.max(0, y(base) - y(r.y))).attr('rx', 3)
        .style('fill', s.color).style('opacity', (r) => (r.actual ? 1 : (series.length > 1 ? 0.35 : 0.45)));
      if (series.length === 1 && bw >= 26) {
        svg.selectAll(null).data(s.pts.filter((r) => r.y != null)).join('text')
          .attr('x', xc).attr('y', (r) => y(r.y) - 6).attr('text-anchor', 'middle').attr('class', (r) => (r.actual ? 'cur' : null))
          .text((r) => MM.fmtMeta(s.id, r.valor) + (s.u === '%' ? '%' : ''));
      }
    });
    // metas
    series.filter((s) => s.meta != null).forEach((s) => {
      const y = yOf(s);
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(s.meta)).attr('y2', y(s.meta))
        .style('stroke', s.color).style('stroke-dasharray', '5 4').style('stroke-width', 1.25).style('opacity', 0.8);
      svg.append('text').attr('x', s.axis === 'L' ? m.l + 4 : W - m.r - 4).attr('y', y(s.meta) - 5).attr('text-anchor', s.axis === 'L' ? 'start' : 'end')
        .style('fill', s.color).text('Meta ' + (MM.PRE[s.id] || '') + MM.fmtMeta(s.id, s.meta) + (MM.UNI[s.id] || ''));
    });
    // líneas
    series.filter((s) => !s.bar).forEach((s) => {
      const y = yOf(s);
      svg.append('path').datum(s.pts).attr('d', d3.line().defined((r) => r.y != null).x(xc).y((r) => y(r.y)))
        .style('fill', 'none').style('stroke', s.color).style('stroke-width', 2.5).style('stroke-linejoin', 'round');
      svg.selectAll(null).data(s.pts.filter((r) => r.y != null)).join('circle')
        .attr('cx', xc).attr('cy', (r) => y(r.y)).attr('r', (r) => (r.actual ? 5.5 : 3.5))
        .style('fill', (r) => (r.actual ? s.color : 'var(--color-panel)')).style('stroke', s.color).style('stroke-width', 2);
      if (series.length === 1 && x.step() >= 40) {
        svg.selectAll(null).data(s.pts.filter((r) => r.y != null)).join('text')
          .attr('x', xc).attr('y', (r) => y(r.y) - 11).attr('text-anchor', 'middle').attr('class', (r) => (r.actual ? 'cur' : null))
          .text((r) => MM.fmtMeta(s.id, r.valor) + (s.u === '%' ? '%' : ''));
      }
    });
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-axis)');
    const paso = Math.max(1, Math.ceil(44 / (x.step() || 44)));
    svg.selectAll('text.xt').data(periodos).join('text').attr('x', xc).attr('y', H - 9).attr('text-anchor', 'middle')
      .attr('class', (r) => (r.actual ? 'cur' : null)).text((r, i) => ((periodos.length - 1 - i) % paso === 0 ? r.corta : ''));

    const rule = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-axis)').style('opacity', 0);
    const tt = tip(el);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev);
        const k = d3.leastIndex(periodos, (r) => Math.abs(xc(r) - px));
        const per = periodos[k];
        rule.attr('x1', xc(per)).attr('x2', xc(per)).style('opacity', 1);
        const nodes = [titulo(per.etiqueta)];
        series.forEach((s) => {
          const r = s.pts[k];
          let txt = MM.fmtFull(s.id, r.valor);
          if (r.en_meta != null) txt += r.en_meta ? ' · en meta' : ' · fuera de meta';
          nodes.push(linea(s.color, r.nombre, txt));
        });
        tt.show(nodes, xc(per), m.t + 40);
      })
      .on('pointerleave', () => { tt.hide(); rule.style('opacity', 0); });
  });
})();
