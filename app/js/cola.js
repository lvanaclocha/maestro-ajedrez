// Importa partidas y las analiza en segundo plano, una detrás de otra.
import { E, avisar, cuenta, nombres, guardaCola, guardaPerfil, ponFichas } from './estado.js';
import { deSitio, valida, jugadores } from './nucleo/importar.js';
import { fichar } from './nucleo/partida.js';
import { equipo, soltarEquipo } from './motor.js';

export const trabajo = { activo: false, total: 0, hechas: 0, parte: 0, fallos: 0, seg: null }; let ctl;
// Con qué nombre juegas esa partida: el de tu cuenta en ese sitio o, en un PGN cualquiera, el que coincida.
const igual = (a, b) => a.toLowerCase() === b.toLowerCase();
export const quienSoy = p => { const l = jugadores(p), mios = [cuenta(p.origen ?? 'lichess'), ...nombres()].filter(Boolean); for (const m of mios) { const x = l.find(y => igual(y, m)); if (x) return x; } };
// Una misma partida puede llegar con dos identificadores (descargada y en PGN): si coinciden jugadas y nombres con menos de día y medio de diferencia, es la misma.
const firma = (m, a, b) => `${m}|${[a, b].map(x => (x ?? '').toLowerCase()).sort().join('|')}`;
export function candidatas(l) {
  const ids = new Set([...E.fichas, ...E.cola].map(x => x.id)), fir = new Map(), apunta = (k, t) => fir.set(k, [...(fir.get(k) ?? []), t]);
  E.fichas.forEach(f => apunta(firma(f.m, f.yo, f.riv), f.t)); E.cola.forEach(p => apunta(firma(p.moves, ...jugadores(p)), p.createdAt));
  return l.filter(p => { if (!valida(p) || ids.has(p.id) || !quienSoy(p)) return false; const k = firma(p.moves, ...jugadores(p)); if (fir.get(k)?.some(t => Math.abs(t - p.createdAt) < 1.3e8)) return false; ids.add(p.id); apunta(k, p.createdAt); return true; }).sort((a, b) => b.createdAt - a.createdAt);
}
export function encolar(l, max = Infinity) {
  const n = candidatas(l).slice(0, max); if (!n.length) return { nuevas: 0, vistas: l.length };
  E.cola = [...n, ...E.cola].sort((a, b) => b.createdAt - a.createdAt); guardaCola(); if (trabajo.activo) trabajo.total += n.length; avisar('cola'); arranca(); return { nuevas: n.length, vistas: l.length };
}
export async function importaSitio(sitio, { max, desde }, control) { const l = await deSitio(sitio, cuenta(sitio), { max, desde, ritmos: E.perfil.ritmos }, control); guardaPerfil({ importado: Date.now(), sitio }); return encolar(l); }

export async function arranca() {
  if (trabajo.activo || !E.cola.length) return;
  Object.assign(trabajo, { activo: true, total: E.cola.length, hechas: 0, parte: 0, fallos: 0, seg: null }); ctl = new AbortController(); avisar('cola'); let pantalla;
  try { pantalla = await navigator.wakeLock?.request('screen'); } catch { /* sin permiso: seguirá mientras la pantalla esté encendida */ }
  const eq = equipo(), lote = []; let ultimo = Date.now(), ini = Date.now();
  while (E.cola.length && !ctl.signal.aborted) {
    const p = E.cola[0]; let base = 0;
    try { lote.push(await fichar(p, quienSoy(p), eq, (paso, x, t) => { trabajo.parte = paso === 'rápida' ? .5 * x / t : .5 + .5 * x / t; if (Date.now() - base > 200) { base = Date.now(); avisar('avance'); } }, ctl.signal)); }
    catch (e) { if (ctl.signal.aborted) break; console.warn('partida', p.id, e); trabajo.fallos++; }
    E.cola = E.cola.filter(x => x.id !== p.id); trabajo.hechas++; trabajo.parte = 0; trabajo.seg = (Date.now() - ini) / 1000 / trabajo.hechas; if (eq.mem.size > 20000) eq.olvidar();
    if (Date.now() - ultimo > 8000 || !E.cola.length) { const l = lote.splice(0); await ponFichas(l); guardaCola(); ultimo = Date.now(); }
    avisar('avance');
  }
  if (lote.length) await ponFichas(lote); guardaCola(); pantalla?.release().catch(() => {}); const par = ctl.signal.aborted; trabajo.activo = false; if (!E.cola.length) soltarEquipo(); avisar('cola', { fin: !par, hechas: trabajo.hechas, fallos: trabajo.fallos });
}
export const pausa = () => { ctl?.abort(); };
export const vacia = () => { pausa(); E.cola = []; guardaCola(); avisar('cola'); };
// Analiza ya una sola partida (la que acabas de jugar contra la máquina).
export async function analizaYa(p, usuario, avance, senal) { const f = await fichar(p, usuario, equipo(), avance, senal); await ponFichas([f]); return f; }
