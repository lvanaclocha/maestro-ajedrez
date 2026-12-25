// Lo que la app sabe en cada momento, y cómo se guarda.
import { abrir } from './almacen.js';
import { FAMILIAS } from './nucleo/consejos.js';
import { erroresDe, resumen, reloj, control } from './nucleo/estadisticas.js';

export const E = { casa: window.claude?.use ? 'claude' : 'web', almacen: null, perfil: { cuentas: {}, alias: [], sitio: 'lichess', ritmos: 'bullet,blitz,rapid', metas: [] }, fichas: [], repaso: {}, charlas: [], cola: [], filtro: { cuantas: '0', ritmo: '' }, falloDatos: '' };
const oyentes = {}; export const oye = (q, fn) => { (oyentes[q] ??= new Set()).add(fn); return () => oyentes[q].delete(fn); };
export const avisar = (q, d) => oyentes[q]?.forEach(fn => fn(d));

let disp; try { disp = localStorage.getItem('maestro-aparato') ?? Math.random().toString(36).slice(2, 7); localStorage.setItem('maestro-aparato', disp); } catch { disp = Math.random().toString(36).slice(2, 7); }
const lotes = new Map(); let semilla = new Set();
const ordena = () => E.fichas.sort((a, b) => b.t - a.t);

// Tus nombres: uno por sitio, más los que hayas reconocido en ficheros PGN. Antes solo había un usuario, el de Lichess.
export const alDia = ({ usuario, ...p }) => ({ ...p, cuentas: p.cuentas ?? (usuario ? { lichess: usuario } : {}), alias: p.alias ?? [] });
export const cuenta = s => E.perfil.cuentas[s] ?? '';
export const nombres = () => [...new Set([cuenta(E.perfil.sitio), ...Object.values(E.perfil.cuentas), ...E.perfil.alias].filter(Boolean))];
export const ponCuenta = (s, v) => guardaPerfil({ cuentas: { ...E.perfil.cuentas, [s]: v.trim() } });

export async function cargar() {
  E.almacen = await abrir(); let o = {};
  try { o = await E.almacen.todo(); } catch (e) { E.falloDatos = 'No he podido leer tus datos guardados. Lo que hagas ahora no se guardará hasta que recargues la página.'; E.almacen = { ...E.almacen, tipo: 'memoria', guarda: async () => {}, borra: async () => {} }; }
  if (o.perfil) Object.assign(E.perfil, alDia(o.perfil)); E.repaso = o.repaso ?? {}; E.cola = o.cola ?? [];
  for (const [k, v] of Object.entries(o)) { if (k.startsWith('p-')) { lotes.set(k, v.map(f => f.id)); E.fichas.push(...v); } if (k.startsWith('c-')) E.charlas.push(v); }
  E.charlas.sort((a, b) => b.t - a.t);
  // Partidas ya analizadas que acompañan a la copia privada de la app.
  if (document.querySelector('link[href="semilla.json"]')) try { const r = await fetch(new URL('../semilla.json', import.meta.url)); if (r.ok) { const s = await r.json(), hay = new Set(E.fichas.map(f => f.id)), fuera = new Set(E.perfil.borradas ?? []); semilla = new Set(s.map(f => f.id)); E.fichas.push(...s.filter(f => !hay.has(f.id) && !fuera.has(f.id))); if (!nombres().length && s[0]) E.perfil.cuentas = { lichess: s[0].yo }; } } catch { /* la versión pública no lleva partidas dentro */ }
  ordena();
}
const pend = {}; const luego = (k, fn, ms = 600) => { clearTimeout(pend[k]); pend[k] = setTimeout(() => fn().catch(fallo), ms); };
let dicho = 0; const fallo = e => { console.warn('guardar', e); if (Date.now() - dicho > 60000) { dicho = Date.now(); avisar('aviso', e?.code === 'quota_exceeded' ? 'No queda sitio para guardar más. Borra partidas antiguas en Ajustes.' : 'No he podido guardar el último cambio.'); } };
export const guardaPerfil = c => { Object.assign(E.perfil, c); luego('perfil', () => E.almacen.guarda('perfil', E.perfil)); avisar('perfil'); };
export const guardaRepaso = () => { luego('repaso', () => E.almacen.guarda('repaso', E.repaso)); avisar('repaso'); };
export const guardaCola = () => luego('cola', () => { const c = []; let n = 0; for (const p of E.cola) { n += JSON.stringify(p).length; if (n > E.almacen.tope) break; c.push(p); } return E.almacen.guarda('cola', c); }, 300);

// Las fichas se guardan en lotes de hasta 60 para no escribir todo cada vez.
export async function ponFichas(nuevas) {
  const ids = new Set(nuevas.map(f => f.id)); E.fichas = E.fichas.filter(f => !ids.has(f.id)).concat(nuevas); ordena();
  const toca = new Set();
  for (const f of nuevas) { let k = [...lotes].find(([, l]) => l.includes(f.id))?.[0] ?? [...lotes].find(([q, l]) => q.startsWith(`p-${disp}-`) && l.length < 60)?.[0]; if (!k) { k = `p-${disp}-${Date.now().toString(36)}${lotes.size}`; lotes.set(k, []); } const l = lotes.get(k); if (!l.includes(f.id)) l.push(f.id); toca.add(k); }
  avisar('fichas'); const por = new Map(E.fichas.map(f => [f.id, f]));
  for (const k of toca) try { await E.almacen.guarda(k, lotes.get(k).map(id => por.get(id)).filter(Boolean)); } catch (e) { fallo(e); }
}
export async function quitaFicha(id) {
  E.fichas = E.fichas.filter(f => f.id !== id); if (semilla.has(id)) guardaPerfil({ borradas: [...(E.perfil.borradas ?? []), id] });
  const por = new Map(E.fichas.map(f => [f.id, f])); for (const [k, l] of lotes) if (l.includes(id)) { lotes.set(k, l.filter(x => x !== id)); const v = lotes.get(k).map(x => por.get(x)).filter(Boolean); try { v.length ? await E.almacen.guarda(k, v) : (lotes.delete(k), await E.almacen.borra(k)); } catch (e) { fallo(e); } }
  avisar('fichas');
}
export const guardaCharla = c => { const i = E.charlas.findIndex(x => x.id === c.id); if (i < 0) E.charlas.unshift(c); else E.charlas[i] = c; luego('c-' + c.id, () => E.almacen.guarda('c-' + c.id, c)); avisar('charlas'); };
export const borraCharla = id => { E.charlas = E.charlas.filter(c => c.id !== id); clearTimeout(pend['c-' + id]); E.almacen.borra('c-' + id).catch(fallo); avisar('charlas'); };
export async function borraTodo() { for (const k of Object.keys(await E.almacen.todo())) await E.almacen.borra(k); }

// Selecciones habituales.
export const deVerdad = () => E.fichas.filter(f => f.src !== 'maquina');
export function elegidas({ cuantas = E.filtro.cuantas, ritmo = E.filtro.ritmo } = {}) {
  let l = deVerdad(); if (ritmo) l = l.filter(f => f.v === ritmo); const c = String(cuantas);
  return c.endsWith('d') ? l.filter(f => f.t >= Date.now() - parseInt(c) * 864e5) : +c ? l.slice(0, +c) : l;
}
// «Lo último» frente a «lo de antes»: el tramo que pida la persona, o las 25 más recientes.
export function tramos(q = {}) {
  const l = deVerdad().filter(f => !q.ritmo || f.v === q.ritmo); let n = q.ultimas; if (q.desde) n = l.filter(f => f.t >= q.desde).length;
  n = Math.min(n ?? 25, l.length); return { ahora: l.slice(0, n), antes: l.slice(n, n + Math.max(100, n * 4)) };
}
export const ficha = id => E.fichas.find(f => f.id === id);

// Repaso espaciado: cada error es una carta; al acertar se aleja y al fallar vuelve pronto.
const SALTOS = [0, 1, 3, 7, 21, 60];
export const cartaId = (f, e) => `${f.id}:${e.i}`;
export function apuntaRepaso(id, bien) { const c = E.repaso[id] ?? { n: 0, v: 0, b: 0 }; c.n = bien ? Math.min(c.n + 1, SALTOS.length - 1) : 0; c.v++; if (bien) c.b++; c.t = Date.now() + (bien ? SALTOS[c.n] * 864e5 : 6e5); c.u = Date.now(); E.repaso[id] = c; guardaRepaso(); }
export function pendientes({ familia, ids } = {}) {
  let l = erroresDe(deVerdad()).filter(x => x.e.mv); if (ids) { const s = new Set(ids); return l.filter(x => s.has(cartaId(x.f, x.e))); }
  if (familia) l = l.filter(x => x.fam === familia);
  const ya = l.filter(x => E.repaso[cartaId(x.f, x.e)]), toca = ya.filter(x => E.repaso[cartaId(x.f, x.e)].t <= Date.now());
  const peso = Object.fromEntries(resumen(deVerdad().slice(0, 100)).familias.map((q, i) => [q.id, 7 - i])), edad = x => (Date.now() - x.f.t) / 864e5;
  const nuevas = l.filter(x => !E.repaso[cartaId(x.f, x.e)] && x.coste >= 12).sort((a, b) => (b.coste + 4 * peso[b.fam] - edad(b) / 10) - (a.coste + 4 * peso[a.fam] - edad(a) / 10));
  return Object.assign([...toca, ...nuevas], { toca: toca.length });
}

// Metas medibles. Cada una mira solo las partidas jugadas desde que se fijó.
export function estadoMeta(m) {
  const fs = deVerdad().filter(f => f.t >= m.desde && (m.b ? f.b === m.b && f.inc === m.inc : !m.ritmo || f.v === m.ritmo)); let v = null;
  if (m.tipo === 'reloj20') v = reloj(fs).curva.find(c => c.jugada === 20)?.yo ?? null; else if (m.tipo === 'errores') v = fs.length ? resumen(fs).por100 : null; else v = fs.length ? resumen(fs).familias.find(x => x.id === m.tipo)?.por100 ?? null : null;
  return { partidas: fs.length, valor: v, cumple: v != null && (m.tipo === 'reloj20' ? v >= m.valor : v <= m.valor) };
}
// Meta de reloj ligada al ritmo que más juegas: 65 segundos no significan lo mismo a 2 minutos que a 10.
export const conControl = m => { const k = m.tipo === 'reloj20' && !m.b && reloj(deVerdad()).control; return k ? { ...m, b: k.b, inc: k.inc } : m; };
export const nombreMeta = m => m.tipo === 'reloj20' ? `Llegar a la jugada 20 con ${m.valor} segundos o más${m.b ? ` (partidas ${control(m)})` : ''}` : m.tipo === 'errores' ? `Como mucho ${String(m.valor).replace('.', ',')} errores por cada 100 jugadas` : `«${FAMILIAS.find(f => f.id === m.tipo)?.titulo}»: como mucho ${String(m.valor).replace('.', ',')} por cada 100 jugadas`;
