// Importa partidas y las analiza en segundo plano, de la más reciente a la más antigua.
import { E, avisar, cuenta, nombres, guardaPerfil, ponFichas, ficha } from './estado.js';
import { deSitio, cuantasHay, valida, jugadores } from './nucleo/importar.js';
import { fichar, ligera, aPartida } from './nucleo/partida.js';
import { equipo, soltarEquipo } from './motor.js';

const hechos = new Map(); // analizadas que aún no se han guardado
export const trabajo = { activo: false, hechas: 0, parte: 0, fallos: 0, seg: null, baja: null, get quedan() { return hechos.size ? E.cola.filter(f => !hechos.has(f.id)).length : E.cola.length; }, get total() { return this.hechas + this.quedan; } }; let ctl;
// Con qué nombre juegas esa partida: el de tu cuenta en ese sitio o, en un PGN cualquiera, el que coincida.
const igual = (a, b) => a.toLowerCase() === b.toLowerCase();
export const quienSoy = p => { const l = jugadores(p), mios = [cuenta(p.origen ?? 'lichess'), ...nombres()].filter(Boolean); for (const m of mios) { const x = l.find(y => igual(y, m)); if (x) return x; } };
// Una misma partida puede llegar con dos identificadores (descargada y en PGN): si coinciden jugadas y nombres con menos de día y medio de diferencia, es la misma.
const firma = (m, a, b) => `${m}|${[a, b].map(x => (x ?? '').toLowerCase()).sort().join('|')}`;
export function candidatas(l) {
  const ids = new Set(E.fichas.map(x => x.id)), fir = new Map(), apunta = (k, t) => fir.set(k, [...(fir.get(k) ?? []), t]); E.fichas.forEach(f => apunta(firma(f.m, f.yo, f.riv), f.t));
  return l.filter(p => { if (!valida(p) || ids.has(p.id) || !quienSoy(p)) return false; const k = firma(p.moves, ...jugadores(p)); if (fir.get(k)?.some(t => Math.abs(t - p.createdAt) < 1.3e8)) return false; ids.add(p.id); apunta(k, p.createdAt); return true; }).sort((a, b) => b.createdAt - a.createdAt);
}
// Entran todas al momento, con su resultado, sus relojes y su apertura; el motor las va mirando después.
export async function encolar(l, max = Infinity) {
  const n = candidatas(l).slice(0, max); if (n.length) { await ponFichas(n.map(p => ligera(p, quienSoy(p)))); avisar('cola'); arranca(); } return { nuevas: n.length, vistas: l.length };
}
// Con `todo` se baja el historial entero por tandas. Si se corta, la próxima vez sigue por donde iba.
export async function importaSitio(sitio, q, control) { try { return await trae(sitio, q, control); } finally { trabajo.baja = null; avisar('cola'); } }
async function trae(sitio, { max, desde, todo, sola }, { avance, ...control } = {}) {
  const u = cuenta(sitio), ritmos = E.perfil.ritmos, r = { nuevas: 0, vistas: 0 }; if (!sola) guardaPerfil({ sitio });
  if (!todo) { const l = await deSitio(sitio, u, { max, desde, ritmos }, { avance, ...control }); guardaPerfil({ importado: Date.now() }); return encolar(l); }
  const pon = c => guardaPerfil({ hist: { ...E.perfil.hist, [sitio]: { u, ritmos, ...E.perfil.hist?.[sitio], ...c } } }); let h = E.perfil.hist?.[sitio]; if (h && (h.u !== u || h.ritmos !== ritmos)) { h = null; guardaPerfil({ hist: { ...E.perfil.hist, [sitio]: undefined } }); }
  const b = trabajo.baja = { van: E.fichas.filter(f => f.src === sitio).length, total: null }; cuantasHay(sitio, u, ritmos).then(n => { b.total = n; avisar('avance'); });
  const alLote = async l => { const x = await encolar(l); r.nuevas += x.nuevas; r.vistas += x.vistas; b.van += x.nuevas; avisar('avance'); avance?.(r.vistas); };
  if (h?.hasta) { const ult = E.fichas.find(f => f.src === sitio); if (ult) await deSitio(sitio, u, { desde: ult.t + 1, ritmos }, { alLote, ...control }); }
  if (!h?.fin) { await deSitio(sitio, u, { hasta: h?.hasta, ritmos }, { ...control, alLote: async l => { await alLote(l); pon({ hasta: Math.min(...l.map(p => p.createdAt)) }); } }); pon({ fin: true }); }
  guardaPerfil({ importado: Date.now() }); return r;
}

// Si una descarga del historial se quedó a medias, se retoma al abrir la app.
export function retoma() { const [s] = Object.entries(E.perfil.hist ?? {}).find(([s, h]) => h && !h.fin && h.u === cuenta(s)) ?? []; if (s && E.casa === 'web') importaSitio(s, { todo: true }).catch(e => console.warn('historial', e)); }
export async function arranca() {
  if (E.viejas?.length) { const v = E.viejas; E.viejas = null; E.almacen.borra('cola').catch(() => {}); return encolar(v); }
  if (trabajo.activo || !E.cola.length) return;
  Object.assign(trabajo, { activo: true, hechas: 0, parte: 0, fallos: 0, seg: null }); ctl = new AbortController(); avisar('cola'); let pantalla;
  try { pantalla = await navigator.wakeLock?.request('screen'); } catch { /* sin permiso: seguirá mientras la pantalla esté encendida */ }
  const eq = equipo(), guarda = async () => { const l = [...hechos.values()]; await ponFichas(l); hechos.clear(); }; let ultimo = Date.now(), ini = Date.now();
  while (!ctl.signal.aborted) {
    const f = E.cola.find(x => !hechos.has(x.id)); if (!f) break; let base = 0;
    try { hechos.set(f.id, await fichar(aPartida(f), f.yo, eq, (paso, x, t) => { trabajo.parte = paso === 'rápida' ? .5 * x / t : .5 + .5 * x / t; if (Date.now() - base > 200) { base = Date.now(); avisar('avance'); } }, ctl.signal, E.fichas.length > 400 ? 4 : 2)); }
    catch (e) { if (ctl.signal.aborted) break; console.warn('partida', f.id, e); trabajo.fallos++; hechos.set(f.id, { ...f, sin: 2 }); }
    trabajo.hechas++; trabajo.parte = 0; trabajo.seg = (Date.now() - ini) / 1000 / trabajo.hechas; if (eq.mem.size > 20000) eq.olvidar();
    if (Date.now() - ultimo > (E.fichas.length > 400 ? 30000 : 8000) || !trabajo.quedan) { await guarda(); ultimo = Date.now(); }
    avisar('avance');
  }
  if (hechos.size) await guarda(); pantalla?.release().catch(() => {}); const par = ctl.signal.aborted; trabajo.activo = false; if (!E.cola.length) soltarEquipo(); avisar('cola', { fin: !par, hechas: trabajo.hechas, fallos: trabajo.fallos });
}
export const pausa = () => { ctl?.abort(); };
// Analiza ya una sola partida: la que acabas de jugar contra la máquina o una que aún esperaba turno.
export async function analizaYa(p, usuario, avance, senal) { const f = await fichar(p, usuario, equipo(), avance, senal); await ponFichas([f]); return f; }
export const analizaFicha = (id, avance, senal) => { const f = ficha(id); return analizaYa(aPartida(f), f.yo, avance, senal); };
