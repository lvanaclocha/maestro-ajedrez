// Encuentra las jugadas citadas en un texto, las sitúa en una posición conocida y dice si el motor las ha mirado.
import { cargar } from '../nucleo/tablero.js';
import { epd } from '../nucleo/partida.js';
import { intenta } from './herramientas.js';
import { mira } from '../motor.js';
import { victoria } from '../nucleo/uci.js';
const J = '(?:[O0]-[O0](?:-[O0])?|[CATDRNBQK][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[CATDNBRQ])?|[a-h][1-8](?:=[CATDNBRQ])?)[+#]?', NUM = '\\d{1,3}\\s?(?:\\.{1,3}|…)\\s?';
const TIRA = new RegExp(`(?<![\\p{L}\\d/])(?:${NUM})?${J}(?:[!?]{1,2})?(?:\\s+(?:${NUM})?${J}(?:[!?]{1,2})?)*(?![\\p{L}\\d])`, 'gu'), UNA = new RegExp(`(${NUM})?(${J})[!?]*`, 'gu');
// vistas.pos: posiciones conocidas (fen → número de media jugada), de la más antigua a la más reciente.
export function citas(texto, vistas, principal) {
  const out = [], bases = [...vistas.pos].reverse(); if (principal) bases.unshift([principal, vistas.pos.get(principal)]);
  for (const m of texto.matchAll(TIRA)) {
    const js = [...m[0].matchAll(UNA)], n0 = js[0][1]?.match(/(\d+)\s?(\.{1,3}|…)/), ply = n0 ? (+n0[1] - 1) * 2 + (n0[2] === '.' ? 0 : 1) : null, suelta = !n0 && js.length === 1 && /^[a-h][1-8]$/.test(js[0][2]);
    let mejor = null; for (const [fen, p] of bases) { if (ply != null && p !== ply) continue; const g = cargar(fen), u = []; let ok = 0; for (const x of js) { const q = g && intenta(g, x[2]); if (!q) break; u.push({ uci: q.lan, antes: q.before, despues: q.after }); if (vistas.ok.has(epd(q.before) + '|' + q.lan)) ok++; } if (u.length && (!mejor || u.length > mejor.u.length || (u.length === mejor.u.length && ok > mejor.ok))) mejor = { fen, u, ok }; if (mejor?.ok === js.length) break; }
    if (suelta) continue; // «defiende e4» habla de la casilla, no de la jugada: esas llevan número
    let i = m.index; const partes = js.map((x, k) => { const ini = m.index + x.index, r = { ini, fin: ini + x[0].length, texto: x[0], k, legal: !!mejor && k < mejor.u.length, ok: !!mejor && k < mejor.u.length && vistas.ok.has(epd(mejor.u[k].antes) + '|' + mejor.u[k].uci) }; i = r.fin; return r; });
    out.push({ fen: mejor?.fen, u: mejor?.u ?? [], partes });
  }
  return out;
}
// Después de responder: el motor mira las jugadas que la IA citó sin haberlas consultado.
export async function comprueba(cs, vistas, senal) {
  const r = { bien: new Set(), malas: [], fuera: [] };
  let quedan = 6; for (const c of cs) for (const p of c.partes) { const t = p.texto.trim(); if (!p.legal) { if (/[CATDRO0x]/.test(t)) r.fuera.push(t); continue; } if (p.ok) { r.bien.add(c.u[p.k].antes + c.u[p.k].uci); continue; } if (quedan-- <= 0) continue;
    const u = c.u[p.k], g = cargar(u.despues); if (g.isGameOver()) { r.bien.add(u.antes + u.uci); continue; }
    const [a] = await mira(u.antes, { nodos: 200000, senal }), [d] = await mira(u.despues, { nodos: 200000, senal }), pierde = a.pv[0] === u.uci ? 0 : victoria(a) - (100 - victoria(d)); p.ok = true; vistas.ok.add(epd(u.antes) + '|' + u.uci); if (pierde >= 10) r.malas.push({ texto: t, pierde: Math.round(pierde) }); else r.bien.add(u.antes + u.uci); }
  return { bien: r.bien.size, malas: r.malas, fuera: [...new Set(r.fuera)] };
}
