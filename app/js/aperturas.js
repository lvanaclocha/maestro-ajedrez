// Jugadas de apertura que repites y salen mal valoradas. La pasada rápida se equivoca a veces en posiciones de libro,
// así que cada una se comprueba con mucha más calma antes de decir que es floja. El resultado se guarda para no repetirlo.
import { E, guardaLibro } from './estado.js';
import { habitos } from './nucleo/estadisticas.js';
import { victoria } from './nucleo/uci.js';
import { mira } from './motor.js';
export const CALMA = 700000, FLOJA = 4; const visto = new WeakMap();
const candidatas = fs => { if (!visto.has(fs)) visto.set(fs, habitos(fs)); return visto.get(fs); };
export function flojas(fs) { const l = candidatas(fs), ya = l.filter(o => E.libro[o.id]); return { seguras: ya.map(o => ({ ...o, pierde: E.libro[o.id].p, mejor: E.libro[o.id].mv })).filter(o => o.pierde >= FLOJA).sort((a, b) => b.n * b.pierde - a.n * a.pierde), quedan: l.length - ya.length }; }
export const dictamen = (a, d) => ({ p: Math.round(victoria(a) - (100 - victoria(d))), mv: a.pv.slice(0, 8).join(' ') });
export async function repasa(fs, senal, alCambiar) {
  try { for (const o of candidatas(fs)) { if (E.libro[o.id]) continue; const [a] = await mira(o.fen, { nodos: CALMA, senal }), [d] = await mira(o.despues, { nodos: CALMA, senal }); if (senal?.aborted) return; E.libro[o.id] = dictamen(a, d); guardaLibro(); alCambiar?.(); } }
  catch (e) { if (e.name !== 'AbortError') console.warn('aperturas', e); }
}
