// Lo que la app sabe en cada momento, y cómo se guarda.
import { abrir } from './almacen.js';
import { FAMILIAS } from './nucleo/consejos.js';
import { erroresDe, resumen, reloj, control, comparar } from './nucleo/estadisticas.js';
import { mideNivel, ponNivel } from './nucleo/nivel.js';

// casa: dónde corre, 'claude' o 'web'. El programa de Windows es la versión web con W (windows.js).
export const E = { casa: window.claude?.use ? 'claude' : 'web', almacen: null, perfil: { cuentas: {}, alias: [], sitio: 'lichess', ritmos: 'ultraBullet,bullet,blitz,rapid,classical', metas: [] }, fichas: [], repaso: {}, libro: {}, charlas: [], filtro: { cuantas: '0', ritmo: '' }, falloDatos: '' };
const oyentes = {}; export const oye = (q, fn) => { (oyentes[q] ??= new Set()).add(fn); return () => oyentes[q].delete(fn); };
export const avisar = (q, d) => oyentes[q]?.forEach(fn => fn(d));

let disp; try { disp = localStorage.getItem('maestro-aparato') ?? Math.random().toString(36).slice(2, 7); localStorage.setItem('maestro-aparato', disp); } catch { disp = Math.random().toString(36).slice(2, 7); }
const lotes = new Map(), loteDe = new Map(); let semilla = new Set(), hueco; // qué fichas van en cada lote, y en cuál está cada una
// Con miles de partidas, lo ya calculado se recuerda hasta que cambian.
const memo = new Map(); export const recuerda = (k, fn) => { if (!memo.has(k)) memo.set(k, fn()); return memo.get(k); };
const nivelar = () => { E.nivel = mideNivel(E.fichas); ponNivel(E.perfil.nivel || E.nivel?.id || 'club'); };
const ordena = () => { E.fichas.sort((a, b) => b.t - a.t); memo.clear(); nivelar(); };
// Las que faltan por analizar son fichas como las demás, con lo que no necesita motor: resultado, relojes, apertura y jugadas.
Object.defineProperty(E, 'cola', { get: () => recuerda('cola', () => E.fichas.filter(f => f.sin === 1)) });

// Tus nombres: uno por sitio, más los que hayas reconocido en ficheros PGN. Antes solo había un usuario, el de Lichess.
export const alDia = ({ usuario, ...p }) => ({ ...p, cuentas: p.cuentas ?? (usuario ? { lichess: usuario } : {}), alias: p.alias ?? [] });
export const cuenta = s => E.perfil.cuentas[s] ?? '';
export const nombres = () => [...new Set([cuenta(E.perfil.sitio), ...Object.values(E.perfil.cuentas), ...E.perfil.alias].filter(Boolean))];
export const ponCuenta = (s, v) => guardaPerfil({ cuentas: { ...E.perfil.cuentas, [s]: v.trim() } });

// Texto comprimido con gzip: las copias y las partidas que acompañan a la app ocupan la tercera parte.
export const infla = async bytes => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
export const comprime = async texto => new Uint8Array(await new Response(new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
export async function cargar() {
  E.almacen = await abrir(); let o = {};
  try { o = await E.almacen.todo(); } catch (e) { E.falloDatos = 'No he podido leer tus datos guardados. Lo que hagas ahora no se guardará hasta que recargues la página.'; E.almacen = { ...E.almacen, tipo: 'memoria', guarda: async () => {}, borra: async () => {} }; }
  if (o.perfil) Object.assign(E.perfil, alDia(o.perfil)); E.repaso = o.repaso ?? {}; E.libro = o.libro ?? {}; E.viejas = o.cola ?? []; // hasta la versión 0.3 la cola guardaba las partidas enteras
  for (const [k, v] of Object.entries(o)) { if (k.startsWith('p-')) { lotes.set(k, v.map(f => f.id)); v.forEach(f => { loteDe.set(f.id, k); E.fichas.push(f); }); } if (k.startsWith('c-')) E.charlas.push(v); }
  E.charlas.sort((a, b) => b.t - a.t);
  // Partidas ya analizadas que acompañan a la copia privada de la app.
  if (document.querySelector('link[href="semilla.txt"]')) try { const r = await fetch(new URL('../semilla.txt', import.meta.url)); if (r.ok) { const { fichas: s, libro } = JSON.parse(await infla(Uint8Array.from(atob(await r.text()), c => c.charCodeAt(0)))), hay = new Set(E.fichas.map(f => f.id)), fuera = new Set(E.perfil.borradas ?? []); semilla = new Set(s.map(f => f.id)); E.libro = { ...libro, ...E.libro }; for (const f of s) if (!hay.has(f.id) && !fuera.has(f.id)) E.fichas.push(f); if (!nombres().length && s[0]) E.perfil.cuentas = { lichess: s[0].yo }; } } catch { /* la versión pública no lleva partidas dentro */ }
  ordena();
}
const pend = {}; const luego = (k, fn, ms = 600) => { clearTimeout(pend[k]); pend[k] = setTimeout(() => fn().catch(fallo), ms); };
let dicho = 0; const fallo = e => { console.warn('guardar', e); if (Date.now() - dicho > 60000) { dicho = Date.now(); avisar('aviso', e?.code === 'quota_exceeded' ? 'No queda sitio para guardar más. Borra partidas antiguas en Ajustes.' : 'No he podido guardar el último cambio.'); } };
export const guardaPerfil = c => { Object.assign(E.perfil, c); if ('nivel' in c) { memo.clear(); nivelar(); } luego('perfil', () => E.almacen.guarda('perfil', E.perfil)); avisar('perfil'); };
export const guardaLibro = () => luego('libro', () => E.almacen.guarda('libro', E.libro), 2000);
export const guardaRepaso = () => { luego('repaso', () => E.almacen.guarda('repaso', E.repaso)); avisar('repaso'); };

// Las fichas se guardan en lotes de hasta 60 para no escribir todo cada vez.
const POR_LOTE = 60;
export async function ponFichas(nuevas) {
  if (!nuevas.length) return; const por = new Map(E.fichas.map(f => [f.id, f])); nuevas.forEach(f => por.set(f.id, f)); E.fichas = [...por.values()]; ordena(); const toca = new Set();
  for (const f of nuevas) { let k = loteDe.get(f.id);
    if (!k) { if (!hueco || lotes.get(hueco)?.length >= POR_LOTE) hueco = [...lotes].find(([q, l]) => q.startsWith(`p-${disp}-`) && l.length < POR_LOTE)?.[0]; if (!hueco) { hueco = `p-${disp}-${Date.now().toString(36)}${lotes.size}`; lotes.set(hueco, []); } k = hueco; lotes.get(k).push(f.id); loteDe.set(f.id, k); } toca.add(k); }
  avisar('fichas');
  for (const k of toca) try { await E.almacen.guarda(k, lotes.get(k).map(id => por.get(id)).filter(Boolean)); } catch (e) { fallo(e); }
}
export async function quitaFicha(id) {
  E.fichas = E.fichas.filter(f => f.id !== id); ordena(); if (semilla.has(id)) guardaPerfil({ borradas: [...(E.perfil.borradas ?? []), id] });
  const k = loteDe.get(id); loteDe.delete(id); if (k) { const por = new Map(E.fichas.map(f => [f.id, f])), l = lotes.get(k).filter(x => x !== id); lotes.set(k, l); try { l.length ? await E.almacen.guarda(k, l.map(x => por.get(x)).filter(Boolean)) : (lotes.delete(k), await E.almacen.borra(k)); } catch (e) { fallo(e); } }
  avisar('fichas');
}
export const guardaCharla = c => { const i = E.charlas.findIndex(x => x.id === c.id); if (i < 0) E.charlas.unshift(c); else E.charlas[i] = c; luego('c-' + c.id, () => E.almacen.guarda('c-' + c.id, c)); avisar('charlas'); };
export const borraCharla = id => { E.charlas = E.charlas.filter(c => c.id !== id); clearTimeout(pend['c-' + id]); E.almacen.borra('c-' + id).catch(fallo); avisar('charlas'); };
export async function borraTodo() { for (const k of Object.keys(await E.almacen.todo())) await E.almacen.borra(k); }

// Selecciones habituales. `todas` son las jugadas en línea o traídas de un PGN; `deVerdad`, las que ya ha mirado el motor.
export const todas = () => recuerda('todas', () => E.fichas.filter(f => f.src !== 'maquina'));
export const deVerdad = () => recuerda('deVerdad', () => todas().filter(f => !f.sin));
const elige = (l, { cuantas = E.filtro.cuantas, ritmo = E.filtro.ritmo } = {}) => { if (ritmo) l = l.filter(f => f.v === ritmo); const c = String(cuantas); return c.endsWith('d') ? l.filter(f => f.t >= Date.now() - parseInt(c) * 864e5) : c[0] === 'a' ? l.filter(f => new Date(f.t).getFullYear() === +c.slice(1)) : +c ? l.slice(0, +c) : l; };
const llave = (q = {}) => `${q.cuantas ?? E.filtro.cuantas}|${q.ritmo ?? E.filtro.ritmo}`;
export const elegidas = q => recuerda('elegidas' + llave(q), () => elige(deVerdad(), q));
export const elegidasTodas = q => recuerda('elegidasTodas' + llave(q), () => elige(todas(), q));
// «Lo último» frente a todo lo anterior: el tramo que pida la persona, o las 25 más recientes.
export function tramos(q = {}) {
  const l = deVerdad().filter(f => !q.ritmo || f.v === q.ritmo); let n = q.ultimas; if (q.desde) n = l.filter(f => f.t >= q.desde).length;
  n = Math.min(n ?? 25, l.length); return { ahora: l.slice(0, n), antes: l.slice(n) };
}
export const comparado = q => { const { ahora, antes } = tramos(q); return { ahora, antes, c: recuerda(`comparado${JSON.stringify(q ?? {})}`, () => comparar(ahora, antes)) }; };
export const ficha = id => recuerda('ids', () => new Map(E.fichas.map(f => [f.id, f]))).get(id);

// Repaso espaciado: cada error es una carta; al acertar se aleja y al fallar vuelve pronto.
const SALTOS = [0, 1, 3, 7, 21, 60];
export const cartaId = (f, e) => `${f.id}:${e.i}`;
export function apuntaRepaso(id, bien) { const c = E.repaso[id] ?? { n: 0, v: 0, b: 0 }; c.n = bien ? Math.min(c.n + 1, SALTOS.length - 1) : 0; c.v++; if (bien) c.b++; c.t = Date.now() + (bien ? SALTOS[c.n] * 864e5 : 6e5); c.u = Date.now(); E.repaso[id] = c; guardaRepaso(); }
export function pendientes({ familia, ids } = {}) {
  let l = recuerda('errores', () => erroresDe(deVerdad()).filter(x => x.e.mv)); if (ids) { const s = new Set(ids); return l.filter(x => s.has(cartaId(x.f, x.e))); }
  if (familia) l = l.filter(x => x.fam === familia);
  const ya = l.filter(x => E.repaso[cartaId(x.f, x.e)]), toca = ya.filter(x => E.repaso[cartaId(x.f, x.e)].t <= Date.now());
  const peso = recuerda('peso', () => Object.fromEntries(resumen(deVerdad().slice(0, 100)).familias.map((q, i) => [q.id, 7 - i]))), edad = x => (Date.now() - x.f.t) / 864e5;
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
