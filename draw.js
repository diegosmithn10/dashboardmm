/* ---------- Dibujos del dashboard ---------- */
(function () {
  const quitarSkel = (el, st) => { if (st !== 'loading') el.classList.remove('dash-skeleton'); };
  const fila = (id) => { const r = dash.data('resumen'); return r.status === 'ok' ? (r.data || []).find((x) => x.id === id) : null; };

  dash.draw('kv', (el) => {
    const r = dash.data('resumen');
    quitarSkel(el, r.status);
    const row = fila(el.dataset.ind);
    el.textContent = row && row.actual != null ? MM.fmt(row.id, row.actual) : '—';
    const box = el.closest('.mm-kpi-val');
    if (box) box.classList.toggle('is-null', !(row && row.actual != null));
  });

  dash.draw('kc', (el) => {
    const row = fila(el.dataset.ind);
    const chip = el.closest('.mm-chg');
    const v = row ? row.variacion : null;
    el.textContent = v == null ? '—' : (v > 0 ? '+' : '') + d3.format(',.1f')(v);
    if (chip) {
      chip.classList.toggle('is-null', v == null);
      chip.classList.toggle('up', v != null && v > 0);
      chip.classList.toggle('down', v != null && v < 0);
      chip.classList.toggle('good', !!row && row.mejora > 0);
      chip.classList.toggle('bad', !!row && row.mejora < 0);
    }
  });

  dash.draw('per-act', (el) => { const r = dash.data('resumen'); el.textContent = r.status === 'ok' && r.data[0] && r.data[0].periodo ? r.data[0].periodo : '—'; });
  dash.draw('per-ant', (el) => { const r = dash.data('resumen'); el.textContent = r.status === 'ok' && r.data[0] && r.data[0].periodo_anterior ? r.data[0].periodo_anterior : '—'; });
  dash.draw('dias', (el) => { const row = fila('equipos'); el.textContent = row ? String(row.dias) : '—'; });
  dash.draw('lede-periodo', (el) => {
    const r = dash.data('resumen');
    const t = r.status === 'ok' && r.data[0] ? r.data[0].periodo : '';
    el.textContent = t ? t.charAt(0).toUpperCase() + t.slice(1) : '—';
  });
  dash.draw('lede-estado', (el) => {
    const r = dash.data('resumen');
    const box = el.parentElement;
    const ok = r.status === 'ok';
    const hay = ok && r.data[0] && r.data[0].dias > 0;
    box.querySelectorAll('[data-when]').forEach((s) => {
      const w = s.dataset.when;
      s.hidden = !ok || (w === 'datos' ? !hay : !!hay);
    });
  });

  dash.draw('spark', (el) => {
    const s = dash.data('serie');
    const id = el.dataset.ind;
    el.replaceChildren();
    if (s.status !== 'ok') return;
    const rows = s.data.filter((r) => r[id] != null);
    if (rows.length < 2) return;
    const W = el.clientWidth || 200, H = 40;
    const x = d3.scalePoint().domain(s.data.map((r) => r.clave)).range([3, W - 3]);
    const ext = d3.extent(rows, (r) => r[id]);
    const pad = (ext[1] - ext[0]) * 0.15 || 1;
    const y = d3.scaleLinear().domain([ext[0] - pad, ext[1] + pad]).range([H - 3, 3]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Tendencia del indicador en los últimos periodos');
    svg.append('path').datum(s.data)
      .attr('d', d3.line().defined((r) => r[id] != null).x((r) => x(r.clave)).y((r) => y(r[id])))
      .style('fill', 'none').style('stroke', 'var(--mm-red)').style('stroke-width', 1.75).style('stroke-linejoin', 'round');
    const cur = s.data.find((r) => r.actual && r[id] != null);
    if (cur) svg.append('circle').attr('cx', x(cur.clave)).attr('cy', y(cur[id])).attr('r', 3.5).style('fill', 'var(--mm-red)');
  });

  function vacio(el, st, msg) {
    el.replaceChildren();
    const p = document.createElement('p');
    p.className = 'mm-empty';
    p.textContent = st === 'error' ? 'No se pudieron cargar los datos de esta gráfica.' : (msg || 'Sin datos para el periodo elegido.');
    el.append(p);
  }

  function tip(el) {
    const t = document.createElement('div');
    t.className = 'mm-tip'; t.hidden = true; el.append(t);
    return {
      show(html, x, y) {
        t.replaceChildren(...html); t.hidden = false;
        const w = t.offsetWidth, W = el.clientWidth;
        t.style.left = Math.max(w / 2, Math.min(W - w / 2, x)) + 'px';
        t.style.top = Math.max(t.offsetHeight + 8, y) + 'px';
      },
      hide() { t.hidden = true; }
    };
  }
  const line = (label, val) => { const d = document.createElement('div'); const s = document.createElement('span'); s.textContent = label + ' '; const b = document.createElement('b'); b.textContent = val; d.append(s, b); return d; };
  const head = (txt) => { const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = txt; d.append(b); return d; };

  dash.draw('ch-volumen', (el) => {
    const s = dash.data('serie');
    quitarSkel(el, s.status);
    if (s.status === 'loading') return;
    if (s.status !== 'ok' || !s.data.length || !s.data.some((r) => r.equipos != null)) return vacio(el, s.status);
    el.replaceChildren();
    const rows = s.data;
    const W = el.clientWidth || 320, H = 230, m = { t: 22, r: 4, b: 26, l: 4 };
    const x = d3.scaleBand().domain(rows.map((r) => r.clave)).range([m.l, W - m.r]).padding(0.28);
    const max = d3.max(rows, (r) => Math.max(r.equipos || 0, r.demanda || 0)) || 1;
    const y = d3.scaleLinear().domain([0, max * 1.1]).range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Barras de equipos despachados por periodo');
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-axis)');
    const bw = x.bandwidth();
    const g = svg.selectAll('g.b').data(rows).join('g').attr('class', 'b');
    g.append('rect').attr('x', (r) => x(r.clave)).attr('width', bw)
      .attr('y', (r) => y(r.equipos || 0)).attr('height', (r) => y(0) - y(r.equipos || 0)).attr('rx', 3)
      .style('fill', (r) => (r.actual ? 'var(--mm-red)' : 'var(--mm-bar)'));
    if (bw >= 20) {
      g.append('text').attr('x', (r) => x(r.clave) + bw / 2).attr('y', y(0) - 8).attr('text-anchor', 'middle')
        .style('fill', (r) => (r.actual ? '#fff' : 'var(--color-fg)')).style('font-weight', 600)
        .text((r) => (r.equipos == null || y(0) - y(r.equipos) < 22 ? '' : d3.format(',d')(r.equipos)));
    }
    const paso = Math.max(1, Math.ceil(36 / (x.step() || 36)));
    g.append('text').attr('x', (r) => x(r.clave) + bw / 2).attr('y', H - 8).attr('text-anchor', 'middle')
      .attr('class', (r) => (r.actual ? 'cur' : null))
      .text((r, i) => ((rows.length - 1 - i) % paso === 0 ? r.corta : ''));
    if (rows.some((r) => r.demanda != null)) {
      svg.append('path').datum(rows).attr('d', d3.line().defined((r) => r.demanda != null).x((r) => x(r.clave) + bw / 2).y((r) => y(r.demanda)))
        .style('fill', 'none').style('stroke', 'var(--color-fg)').style('stroke-width', 2).style('stroke-dasharray', '1 0');
      svg.selectAll('circle.dm').data(rows.filter((r) => r.demanda != null)).join('circle')
        .attr('cx', (r) => x(r.clave) + bw / 2).attr('cy', (r) => y(r.demanda)).attr('r', 3.5)
        .style('fill', 'var(--color-panel)').style('stroke', 'var(--color-fg)').style('stroke-width', 2);
    }
    const tt = tip(el);
    g.append('rect').attr('x', (r) => x(r.clave) - (x.step() - bw) / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.t - m.b)
      .style('fill', 'transparent')
      .on('pointerenter pointermove', (ev, r) => tt.show([head(r.etiqueta), line('Equipos', MM.fmt('equipos', r.equipos)), line('Demanda total', MM.fmt('demanda', r.demanda)), line('Camiones', MM.fmt('camiones', r.camiones)), line('Días con dato', String(r.dias))], x(r.clave) + bw / 2, y(r.equipos || 0)))
      .on('pointerleave', () => tt.hide());
  });

  dash.draw('ch-costo', (el) => {
    const s = dash.data('serie');
    const c = dash.data('catalogo');
    quitarSkel(el, s.status === 'loading' || c.status === 'loading' ? 'loading' : s.status);
    if (s.status === 'loading' || c.status === 'loading') return;
    const rows = s.data || [];
    const id = 'costo_stu';
    if (s.status !== 'ok' || !rows.some((r) => r[id] != null)) return vacio(el, s.status);
    el.replaceChildren();
    const cat = c.status === 'ok' ? c.data.find((x) => x.id === id) : null;
    const meta = cat && cat.meta != null ? +cat.meta : null;
    const vals = rows.map((r) => r[id]).filter((v) => v != null).concat(meta != null ? [meta] : []);
    const mn = d3.min(vals), mx = d3.max(vals), span = (mx - mn) || mx || 1;
    const y0 = d3.scaleLinear().domain([Math.max(0, mn - span * 0.4), mx + span * 0.25]).nice(4);
    const ticks = y0.ticks(4);
    const W = el.clientWidth || 320, H = 230, m = { t: 14, r: 12, b: 26, l: 14 + 7 * d3.max(ticks, (t) => ('L ' + d3.format(',~f')(t)).length) };
    const y = y0.range([H - m.b, m.t]);
    const x = d3.scalePoint().domain(rows.map((r) => r.clave)).range([m.l + 10, W - m.r - 10]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Línea del costo de transporte por STU en cada periodo, con la meta');
    svg.selectAll('line.grid').data(ticks).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).style('stroke', 'var(--cds-chart-grid)');
    svg.selectAll('text.yt').data(ticks).join('text').attr('x', m.l - 6).attr('y', (t) => y(t) + 4).attr('text-anchor', 'end').text((t) => 'L ' + d3.format(',~f')(t));
    if (meta != null) {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(meta)).attr('y2', y(meta)).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '4 4');
      svg.append('text').attr('x', W - m.r).attr('y', y(meta) - 4).attr('text-anchor', 'end').text('Meta L ' + MM.fmtMeta(id, meta));
    }
    svg.append('path').datum(rows).attr('d', d3.line().defined((r) => r[id] != null).x((r) => x(r.clave)).y((r) => y(r[id])))
      .style('fill', 'none').style('stroke', 'var(--mm-red)').style('stroke-width', 2.25).style('stroke-linejoin', 'round');
    svg.selectAll('circle.p').data(rows.filter((r) => r[id] != null)).join('circle')
      .attr('cx', (r) => x(r.clave)).attr('cy', (r) => y(r[id])).attr('r', (r) => (r.actual ? 5 : 3))
      .style('fill', (r) => (r.actual ? 'var(--mm-red)' : 'var(--color-panel)')).style('stroke', 'var(--mm-red)').style('stroke-width', 2);
    const cur = rows.find((r) => r.actual && r[id] != null);
    if (cur) svg.append('text').attr('x', x(cur.clave)).attr('y', y(cur[id]) - 10).attr('text-anchor', 'end').attr('class', 'cur').text(MM.fmtFull(id, cur[id]));
    const paso = Math.max(1, Math.ceil(40 / (x.step() || 40)));
    svg.selectAll('text.xt').data(rows).join('text').attr('x', (r) => x(r.clave)).attr('y', H - 8).attr('text-anchor', 'middle')
      .attr('class', (r) => (r.actual ? 'cur' : null)).text((r, i) => ((rows.length - 1 - i) % paso === 0 ? r.corta : ''));
    const rule = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-axis)').style('opacity', 0);
    const tt = tip(el);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev);
        const r = rows[d3.leastIndex(rows, (d) => Math.abs(x(d.clave) - px))];
        rule.attr('x1', x(r.clave)).attr('x2', x(r.clave)).style('opacity', 1);
        const nodes = [head(r.etiqueta), line('Costo / STU', MM.fmtFull(id, r[id])), line('STU por camión', MM.fmtFull('stu_camion', r.stu_camion))];
        if (meta != null && r[id] != null) nodes.push(line('Estado', r[id] <= meta ? 'En meta' : 'Fuera de meta'));
        tt.show(nodes, x(r.clave), m.t + 30);
      })
      .on('pointerleave', () => { tt.hide(); rule.style('opacity', 0); });
  });

  const FILL = [['otif', '% OTIF', 'var(--mm-red)'], ['fill_rate', '% Fill Rate', 'var(--color-fg)']];
  dash.draw('ch-fill', (el) => {
    const s = dash.data('serie');
    const c = dash.data('catalogo');
    quitarSkel(el, s.status === 'loading' || c.status === 'loading' ? 'loading' : s.status);
    if (s.status === 'loading' || c.status === 'loading') return;
    const rows = s.data || [];
    if (s.status !== 'ok' || !rows.some((r) => FILL.some(([k]) => r[k] != null))) return vacio(el, s.status);
    el.replaceChildren();
    const metas = FILL.map(([k, , col]) => { const x = c.status === 'ok' ? c.data.find((d) => d.id === k) : null; return x && x.meta != null ? { k, v: +x.meta, col } : null; }).filter(Boolean);
    const vals = rows.flatMap((r) => FILL.map(([k]) => r[k])).filter((v) => v != null).concat(metas.map((m) => m.v));
    const lo = Math.max(0, Math.floor((d3.min(vals) - 2) / 5) * 5);
    const W = el.clientWidth || 320, H = 230, m = { t: 14, r: 12, b: 26, l: 40 };
    const x = d3.scalePoint().domain(rows.map((r) => r.clave)).range([m.l + 10, W - m.r - 10]);
    const y = d3.scaleLinear().domain([lo, 100]).range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Líneas de % OTIF y % Fill Rate por periodo, con sus metas');
    const ticks = y.ticks(4);
    svg.selectAll('line.grid').data(ticks).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).style('stroke', 'var(--cds-chart-grid)');
    svg.selectAll('text.yt').data(ticks).join('text').attr('x', m.l - 6).attr('y', (t) => y(t) + 4).attr('text-anchor', 'end').text((t) => t + '%');
    metas.forEach((mt, i) => {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(mt.v)).attr('y2', y(mt.v)).style('stroke', mt.col).style('stroke-dasharray', '4 4').style('opacity', 0.7);
      const top = mt.v === d3.max(metas, (d) => d.v);
      svg.append('text').attr('x', top ? W - m.r : m.l + 4).attr('y', y(mt.v) - 4).attr('text-anchor', top ? 'end' : 'start').style('fill', mt.col).text('Meta ' + mt.v + '%');
    });
    FILL.forEach(([k, , col]) => {
      svg.append('path').datum(rows).attr('d', d3.line().defined((r) => r[k] != null).x((r) => x(r.clave)).y((r) => y(r[k])))
        .style('fill', 'none').style('stroke', col).style('stroke-width', 2.25).style('stroke-linejoin', 'round');
      svg.selectAll(null).data(rows.filter((r) => r[k] != null)).join('circle')
        .attr('cx', (r) => x(r.clave)).attr('cy', (r) => y(r[k])).attr('r', (r) => (r.actual ? 5 : 3))
        .style('fill', (r) => (r.actual ? col : 'var(--color-panel)')).style('stroke', col).style('stroke-width', 2);
    });
    const paso = Math.max(1, Math.ceil(40 / (x.step() || 40)));
    svg.selectAll('text.xt').data(rows).join('text').attr('x', (r) => x(r.clave)).attr('y', H - 8).attr('text-anchor', 'middle')
      .attr('class', (r) => (r.actual ? 'cur' : null)).text((r, i) => ((rows.length - 1 - i) % paso === 0 ? r.corta : ''));
    const rule = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-axis)').style('opacity', 0);
    const tt = tip(el);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev);
        const r = rows[d3.leastIndex(rows, (d) => Math.abs(x(d.clave) - px))];
        rule.attr('x1', x(r.clave)).attr('x2', x(r.clave)).style('opacity', 1);
        tt.show([head(r.etiqueta), ...FILL.map(([k, n]) => line(n, MM.fmtFull(k, r[k])))], x(r.clave), m.t + 30);
      })
      .on('pointerleave', () => { tt.hide(); rule.style('opacity', 0); });
  });

  dash.draw('tabla-ind', (el) => {
    const r = dash.data('resumen');
    el.replaceChildren();
    if (r.status !== 'ok') {
      if (r.status === 'error') { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 6; td.className = 'mm-empty'; td.textContent = 'No se pudo calcular el detalle.'; }
      return;
    }
    r.data.forEach((x) => {
      const tr = el.insertRow();
      tr.dataset.key = x.id;
      const cell = (txt, cls) => { const td = tr.insertCell(); td.textContent = txt; if (cls) td.className = cls; return td; };
      cell(x.area, 'area');
      cell(x.indicador);
      cell(x.responsable);
      cell(MM.fmtFull(x.id, x.actual), 'num');
      cell(MM.fmtFull(x.id, x.anterior), 'num');
      cell(x.variacion == null ? '—' : (x.variacion > 0 ? '+' : '') + d3.format(',.1f')(x.variacion) + (x.variacion_unidad === 'pp' ? ' pp' : '%'),
        'num' + (x.mejora > 0 ? ' good' : x.mejora < 0 ? ' bad' : ''));
    });
  });
})();
