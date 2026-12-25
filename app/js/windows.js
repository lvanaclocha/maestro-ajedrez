// Lo que solo puede hacer el programa de Windows: Stockfish nativo, el plan de ChatGPT, guardar donde se quiera, avisos y actualizarse. En la web y dentro de Claude, W es null.
const T = window.__TAURI__, manda = (o, x, op) => T.core.invoke(o, x, op);
// Motor nativo con la misma forma que el del navegador. Si no arranca o se muere a medias, sigue con el del navegador desde donde iba.
function motorNativo(respaldo, { fondo = false } = {}) {
  let oir, id, otro, cerrado = false, va = Promise.resolve(), mesa = []; const cola = [], dicho = new Map(), canal = new T.core.Channel();
  const cambia = () => { if (otro || cerrado) return; console.warn('motor nativo parado: sigo con el del navegador'); otro = respaldo(); otro.escuchar(oir); ['uci', ...[...dicho].filter(([k]) => !k.endsWith('Threads')).map(([, v]) => v), ...mesa].forEach(s => otro.enviar(s)); };
  canal.onmessage = t => { if (t === 'cerrado') return cambia(); if (otro) return; mesa = []; t.split('\n').forEach(l => oir(l)); };
  const listo = W.motor.then(m => { if (!m) throw new Error('sin motor nativo'); return manda('motor_abre', { canal, fondo }); }).then(x => { id = x; if (cerrado) manda('motor_cierra', { id }); }).catch(cambia);
  // Lo que se pide de una vez viaja en un solo mensaje y en orden: así una posición no cuesta cuatro viajes.
  const enviar = s => {
    if (s.startsWith('setoption')) dicho.set(s.split(' value ')[0], s); else if (s.startsWith('position')) mesa = [s]; else if (s.startsWith('go')) mesa.push(s);
    if (otro) return otro.enviar(s); if (cola.push(s) === 1) va = Promise.all([va, listo]).then(() => { const texto = cola.splice(0).join('\n'); if (!otro && !cerrado) return manda('motor_envia', { id, texto }).catch(() => {}); });
  };
  return { enviar, escuchar: f => { oir = f; }, cerrar: () => { cerrado = true; otro ? otro.cerrar() : id != null && manda('motor_cierra', { id }).catch(() => {}); } };
}
// Pregunta con el plan de ChatGPT. Devuelve la respuesta como texto que va llegando; si OpenAI la rechaza, el error lleva su estado y su código.
let peticion = 0;
const plan = (cuerpo, senal) => new Promise((ok, mal) => {
  const id = ++peticion, canal = new T.core.Channel(); let c, van = 0, total = null, dado = false; const texto = new ReadableStream({ start(x) { c = x; } }), corta = () => manda('chatgpt_corta', { id }).catch(() => {});
  const da = () => { if (!dado) { dado = true; ok(texto); } }, fin = () => { if (total != null && van >= total) c.close(); }; canal.onmessage = t => { van++; c.enqueue(t); da(); fin(); }; senal?.addEventListener('abort', corta, { once: true });
  manda('chatgpt_pide', { id, cuerpo, canal }).then(r => { if (r.estado >= 300) { const e = r.cuerpo?.error ?? {}; throw Object.assign(new Error(e.message ?? r.cuerpo?.detail ?? (typeof r.cuerpo === 'string' ? r.cuerpo : '')), { estado: r.estado, codigo: e.code }); } total = r.trozos; da(); fin(); })
    .catch(e => { const x = e instanceof Error ? e : e === 'cancelado' ? new DOMException('Detenido', 'AbortError') : Object.assign(new Error(String(e)), { estado: e === 'sesion' ? 401 : 0, codigo: String(e) }); dado ? c.error(x) : mal(x); }).finally(() => senal?.removeEventListener('abort', corta));
});
export const W = T ? {
  motor: manda('motor_prueba').then(m => { console.info('motor', m.nombre, m.nucleos); return m; }).catch(e => { console.warn('motor nativo', e); return null; }), motorNativo, plan,
  async guarda(nombre, blob) { if (!await manda('guarda_fichero', new Uint8Array(await blob.arrayBuffer()), { headers: { nombre } })) throw Object.assign(new Error('cancelado'), { code: 'cancelled' }); },
  pgn: () => manda('pgn_abiertos'), ajustes: () => manda('ajustes'), ponAjustes: x => manda('pon_ajustes', x), aLaVista: () => manda('a_la_vista'), avisa: (titulo, texto, ruta) => manda('avisa', { titulo, texto, ruta }), oye: (q, f) => T.event.listen(q, e => f(e.payload)),
  openrouter: () => manda('openrouter_entra'), cancela: () => manda('conexion_cancela'), entra: (nueva = false) => manda('chatgpt_entra', { nueva }), sale: () => manda('chatgpt_sale'), sesion: () => manda('chatgpt_estado'), modelos: () => manda('chatgpt_modelos'),
  version: () => T.app.getVersion(),
  // La última versión publicada, si es más nueva que esta.
  async nueva() {
    const mia = await T.app.getVersion(), r = await fetch('https://api.github.com/repos/lvanaclocha/maestro-ajedrez/releases/latest'); if (!r.ok) return null; const o = await r.json(), v = (o.tag_name ?? '').replace(/^v/, ''), a = o.assets?.find(x => x.name.endsWith('.exe')), n = s => s.split('.').reduce((t, x) => t * 1000 + (parseInt(x) || 0), 0);
    return a && n(v) > n(mia) ? { v, url: a.browser_download_url, huella: (a.digest ?? '').replace('sha256:', ''), pagina: o.html_url } : null;
  },
  actualiza: n => manda('actualiza', { url: n.url, huella: n.huella }),
} : null;
// El menú del botón derecho del navegador no pinta nada en un programa, salvo para copiar y pegar.
if (W) addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea,a') && !String(getSelection())) e.preventDefault(); });
