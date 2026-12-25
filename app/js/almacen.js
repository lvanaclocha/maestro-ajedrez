// Guarda los datos. Dos sitios posibles con las mismas cuatro operaciones: la cuenta de Claude (se sincroniza entre
// aparatos) o este navegador (IndexedDB). Cada clave guarda un valor JSON.
const espera = (p, ms, txt) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(txt)), ms))]);

async function enClaude() {
  const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user && await user.id(); if (!id) return null;
  const col = db.collection('data/users/' + id), cadena = new Map();
  const enFila = (k, fn) => { const p = (cadena.get(k) ?? Promise.resolve()).catch(() => {}).then(fn); cadena.set(k, p); return p; }; // una escritura a la vez por documento
  return { tipo: 'claude', tope: 230000,
    async todo() { const s = await espera(col.get(), 12000, 'Tus datos guardados no responden.'), o = {}; for (const d of s.docs) o[d.id] = structuredClone(d.data()?.v); return o; },
    guarda: (k, v) => enFila(k, () => col.doc(k).set({ v, t: Date.now() })), borra: k => enFila(k, () => col.doc(k).delete()) };
}
function enNavegador() {
  const abre = new Promise((si, no) => { const r = indexedDB.open('maestro-ajedrez', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
  const con = (modo, fn) => abre.then(d => new Promise((si, no) => { const t = d.transaction('kv', modo), r = fn(t.objectStore('kv')); t.oncomplete = () => si(r?.result); t.onerror = () => no(t.error); }));
  return { tipo: 'navegador', tope: 4e6,
    async todo() { await navigator.storage?.persist?.().catch(() => {}); const [ks, vs] = await Promise.all([con('readonly', s => s.getAllKeys()), con('readonly', s => s.getAll())]); return Object.fromEntries(ks.map((k, i) => [k, vs[i]])); },
    guarda: (k, v) => con('readwrite', s => s.put(v, k)), borra: k => con('readwrite', s => s.delete(k)) };
}
function enMemoria() { return { tipo: 'memoria', tope: 4e6, todo: async () => ({}), guarda: async () => {}, borra: async () => {} }; }

export async function abrir() {
  if (window.claude?.use) { try { const a = await espera(enClaude(), 20000, 'sin respuesta'); if (a) return a; } catch (e) { console.warn('almacén de Claude', e); } return enMemoria(); }
  try { const a = enNavegador(); await a.todo(); return a; } catch (e) { console.warn('almacén del navegador', e); return enMemoria(); }
}
