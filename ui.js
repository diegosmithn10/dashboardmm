/* ---------- Navegación, filtros y estado general ---------- */
(function () {
  const TABS = ['dashboard', 'graficos', 'captura', 'historial'];
  function showTab(name) {
    if (!TABS.includes(name) || (name === 'captura' && MM.lectura)) name = 'dashboard';
    document.querySelectorAll('.mm-sec').forEach((s) => { s.hidden = s.id !== name; });
    document.querySelectorAll('[role="tab"]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    document.querySelectorAll('.mm-only-dash').forEach((e) => { e.hidden = !(name === 'dashboard' || name === 'graficos'); });
    dash.setLink(name);
    if (name === 'captura') { MM.cargar && MM.cargar(); }
  }
  MM.showTab = showTab;
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('#btn-registrar').forEach((b) => b.addEventListener('click', () => {
    showTab('captura');
    document.querySelectorAll('#form-captura [name="fecha"]').forEach((i) => i.focus());
  }));
  // Quien tiene permiso registra datos; quien solo puede ver, lo ve en modo consulta
  MM.soloLectura = () => {
    MM.lectura = true;
    document.querySelectorAll('.mm').forEach((e) => e.classList.add('mm-lectura'));
    document.querySelectorAll('#modo-consulta').forEach((e) => { e.hidden = false; });
    document.querySelectorAll('#captura').forEach((s) => { if (!s.hidden) showTab('dashboard'); });
  };
  if (window.claude && claude.use) {
    claude.use('user').then(async (u) => {
      if (!u) return;
      let puede = null;
      try { puede = await u.can('data.write'); } catch (e) { puede = null; }
      if (puede === false) MM.soloLectura();
    }).catch(() => {});
  }
  const h = (location.hash || '').slice(1);
  if (TABS.includes(h) && h !== 'dashboard') showTab(h);

  document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => dash.setParams({ vista: b.dataset.vista })));
  document.querySelectorAll('#f-ref').forEach((el) => {
    el.addEventListener('change', () => { if (el.value && el.validity.valid) dash.setParams({ fecha: el.value }); });
    el.addEventListener('blur', () => syncRef());
  });
  document.querySelectorAll('#btn-ultimo').forEach((b) => b.addEventListener('click', () => dash.setParams({ fecha: '' })));

  function syncRef() {
    const p = dash.params();
    const d = dash.data('diario');
    const ref = MM.ref(d.status === 'ok' ? d.data : [], p);
    document.querySelectorAll('#f-ref').forEach((el) => { if (document.activeElement !== el) el.value = ref || ''; });
  }

  dash.onData(() => {
    const p = dash.params();
    const diaria = p.vista === 'diaria';
    document.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.vista === 'diaria') === diaria)));
    document.querySelectorAll('.t-sem').forEach((e) => { e.hidden = diaria; });
    document.querySelectorAll('.t-dia').forEach((e) => { e.hidden = !diaria; });
    syncRef();
  });

  // Impresión: muestra Dashboard e Historial
  let antes = null;
  window.addEventListener('beforeprint', () => {
    if (antes) return;
    antes = [...document.querySelectorAll('.mm-sec')].map((s) => [s, s.hidden]);
    document.querySelectorAll('#dashboard, #graficos, #historial').forEach((s) => { s.hidden = false; });
  });
  window.addEventListener('afterprint', () => {
    if (!antes) return;
    antes.forEach(([s, hd]) => { s.hidden = hd; });
    antes = null;
  });
})();
