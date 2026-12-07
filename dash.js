/* ---------- Motor del dashboard: datos, cálculos y dibujos ---------- */
(function () {
  const RUTA = 'data/distribucion/registros';
  const DEF = { vista: 'semanal', fecha: '', grafico: ['equipos'], tipo: 'barras' };
  let params = { ...DEF };
  try {
    const s = JSON.parse(localStorage.getItem('mm-params') || 'null');
    if (s && typeof s === 'object') {
      if (s.vista === 'diaria' || s.vista === 'semanal') params.vista = s.vista;
      if (Array.isArray(s.grafico) && s.grafico.length) params.grafico = s.grafico.map(String).slice(0, 4);
      if (typeof s.tipo === 'string') params.tipo = s.tipo;
    }
  } catch (e) { /* sin almacenamiento local */ }

  const sources = {
    captura: { status: 'loading', data: [] },
    ejemplo: { status: 'ok', data: window.MM_EJEMPLO || [] },
    catalogo: { status: 'ok', data: window.MM_CATALOGO || [] }
  };
  const calcs = {}, draws = {}, onDatas = [];
  let memo = {}, pend = false;

  function guardarParams() {
    try { localStorage.setItem('mm-params', JSON.stringify({ vista: params.vista, grafico: params.grafico, tipo: params.tipo })); } catch (e) { /* nada */ }
  }
  function correr() {
    pend = false;
    onDatas.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach((n) => {
      document.querySelectorAll('[data-draw="' + n + '"]').forEach((el) => {
        if (el.closest('[hidden]')) return;
        try { draws[n](el); } catch (e) { console.error('draw ' + n, e); }
      });
    });
  }
  function programar() {
    if (pend) return;
    pend = true;
    requestAnimationFrame(correr);
  }

  const dash = window.dash = {
    colors: ['#E30613', '#1f1e1c', '#8a8f98', '#c8860b'],
    params: () => ({ ...params, grafico: [...(params.grafico || [])] }),
    setParams(p) { Object.assign(params, p || {}); memo = {}; guardarParams(); programar(); },
    resetParams() { params = { ...DEF }; memo = {}; guardarParams(); programar(); },
    data(id) {
      if (sources[id]) return sources[id];
      const c = calcs[id];
      if (!c) return { status: 'missing', data: [] };
      if (memo[id]) return memo[id];
      const ins = c.inputs.map((i) => dash.data(i));
      const mal = ins.find((x) => x.status !== 'ok');
      let r;
      if (mal) r = { status: mal.status === 'loading' ? 'loading' : 'error', data: null, message: mal.message };
      else {
        try { r = { status: 'ok', data: c.fn(...ins.map((x) => x.data)) }; }
        catch (e) { console.error('calc ' + id, e); r = { status: 'error', data: null, message: String(e && e.message || e) }; }
      }
      memo[id] = r;
      return r;
    },
    calc(id, spec) { calcs[id] = spec; },
    loader() {},
    refresh() {},
    draw(name, fn) {
      if (typeof fn === 'function') { draws[name] = fn; return; }
      const f = draws[name];
      if (f) document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { if (!el.closest('[hidden]')) { try { f(el); } catch (e) { console.error('draw ' + name, e); } } });
    },
    onData(fn) { onDatas.push(fn); try { fn(); } catch (e) { console.error(e); } },
    setLink(name) {
      try { if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name); } catch (e) { /* nada */ }
    },
    __programar: programar
  };

  function ponerCaptura(v) { sources.captura = v; memo = {}; programar(); }
  // Sin conexión a la hoja no se pueden leer los días registrados: no mostrar números de ejemplo como si fueran reales
  function sinSesion() {
    document.querySelectorAll('#aviso-sesion').forEach((p) => { p.hidden = false; });
    const ro = () => { if (typeof MM !== 'undefined' && MM.soloLectura) MM.soloLectura(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ro); else ro();
    ponerCaptura({ status: 'error', data: [], message: 'sin sesión' });
  }
  function aviso(ver) { document.querySelectorAll('#aviso-conexion').forEach((p) => { p.hidden = !ver; }); }

  // Registros guardados: compartidos por todos los que abren el dashboard
  const espera = setTimeout(() => { if (sources.captura.status === 'loading') aviso(true); }, 10000);
  if (window.claude && claude.use) {
    claude.use('db').then((db) => {
      if (!db) { clearTimeout(espera); sinSesion(); return; }
      db.collection(RUTA).onSnapshot((snap) => {
        if (!snap.metadata.fromCache) { clearTimeout(espera); aviso(false); }
        ponerCaptura({ status: 'ok', data: snap.docs.map((d) => ({ ...d.data(), id: d.id })) });
      }, (err) => {
        clearTimeout(espera); aviso(true);
        if (sources.captura.status === 'loading') ponerCaptura({ status: 'error', data: [], message: err && err.code });
      });
    }).catch(() => { clearTimeout(espera); sinSesion(); });
  } else {
    clearTimeout(espera);
    setTimeout(sinSesion, 0);
  }

  // Redibujar al cambiar de pestaña y de ancho
  new MutationObserver((ms) => { if (ms.some((m) => (m.oldValue !== null) !== m.target.hidden)) programar(); })
    .observe(document.getElementById('dash-root'), { attributes: true, subtree: true, attributeFilter: ['hidden'], attributeOldValue: true });
  let ancho = 0;
  const ro = new ResizeObserver(() => { const w = document.body.clientWidth; if (Math.abs(w - ancho) > 2) { ancho = w; programar(); } });
  ro.observe(document.body);
  window.addEventListener('load', programar);
})();
