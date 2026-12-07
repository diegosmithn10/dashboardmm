/* ---------- Conexión con la hoja de Google (Apps Script) ---------- */
(function () {
  const API = String(window.MM_API || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API)) return;
  async function pedir(cuerpo) {
    const r = cuerpo
      ? await fetch(API, { method: 'POST', body: JSON.stringify(cuerpo) })
      : await fetch(API + '?accion=listar&t=' + Date.now());
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!j || !j.ok) throw new Error((j && j.error) || 'Respuesta inválida');
    return j.datos;
  }
  const subs = [];
  let reloj = null;
  async function cargar() {
    try {
      const filas = await pedir();
      const docs = (Array.isArray(filas) ? filas : []).map((r) => ({ id: String(r.fecha), exists: true, data: () => r, metadata: { fromCache: false, hasPendingWrites: false } }));
      const snap = { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false } };
      subs.forEach((s) => s.next(snap));
    } catch (e) {
      subs.forEach((s) => s.error && s.error({ code: 'unavailable', message: String(e && e.message || e) }));
    }
  }
  const db = {
    collection() {
      return {
        onSnapshot(next, error) {
          subs.push({ next, error });
          cargar();
          if (!reloj) reloj = setInterval(() => { if (!document.hidden) cargar(); }, 60000);
          return () => {};
        }
      };
    },
    doc(path) {
      const id = String(path).split('/').pop();
      return {
        async set(row) { await pedir({ accion: 'guardar', registro: { ...row, fecha: id } }); cargar(); },
        async delete() { await pedir({ accion: 'eliminar', fecha: id }); cargar(); }
      };
    }
  };
  window.claude = { use: async (n) => (n === 'db' ? db : null) };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
})();
