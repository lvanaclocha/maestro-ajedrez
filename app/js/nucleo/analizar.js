// Evalúa las jugadas de los dos bandos en dos pasadas: rápida para todas y profunda para las sospechosas.
import { Chess } from 'chess.js';
import { victoria } from './uci.js';
// Medido con 50 partidas (1.470 jugadas) frente a un análisis 10 veces más largo: la pasada de 3.000 nodos ya señala 128 de sus 136 errores y confirmar con 60.000
// acierta 113, con 1,7 puntos de diferencia mediana. A cambio cuesta seis veces menos, que es lo que permite mirar miles de partidas.
// Todas las partidas se miden igual: si las nuevas se mirasen más a fondo que las viejas, parecería que ahora fallas más.
export const RAPIDO = 3000, HONDO = 60000, UMBRAL = 6;
export function posiciones(partida) {
  const g = new Chess(), out = [];
  for (const san of partida.moves.split(' ')) { const m = g.move(san); out.push({ san: m.san, uci: m.lan, antes: m.before, despues: m.after, color: m.color, captura: m.captured }); }
  return { jugadas: out, fin: { mate: g.isCheckmate(), tablas: g.isDraw() || g.isStalemate() } };
}
export const colorDe = (p, u) => p.players.white.user?.name?.toLowerCase() === u.toLowerCase() ? 'w' : 'b';
// % de victoria de quien acaba de mover (la posición resultante la juega el otro, así que se invierte).
function tras(eq, x, nodos) {
  if (x.i === x.d.jugadas.length - 1) { if (x.d.fin.mate) return 100; if (x.d.fin.tablas) return 50; }
  const v = eq.ver(x.j.despues, nodos, 1); return v?.length ? 100 - victoria(v[0]) : null;
}
// Los rivales sirven de referencia: basta con mirarlos a fondo en una de cada `cada` partidas.
export const conRival = (p, cada = 2) => parseInt(p.id.slice(-2), 36) % cada === 0;
export async function analizar(partidas, usuario, eq, avance, senal, cada) {
  const datos = partidas.map(p => ({ p, color: colorDe(p, usuario), ...posiciones(p) }));
  await eq.todas(datos.flatMap(d => d.jugadas.flatMap(j => [j.antes, j.despues])), RAPIDO, 1, (h, t) => avance?.("rápida", h, t), senal);
  const dec = [];
  for (const d of datos) { const suyas = [];
    d.jugadas.forEach((j, i) => {
      const x = { d, i, j, mio: j.color === d.color }, a = eq.ver(j.antes, RAPIDO); suyas.push(x); if (!a?.length) return;
      const wd = tras(eq, x, RAPIDO); if (wd == null) return;
      x.antes = victoria(a[0]); x.despues = wd; x.rapida = a[0].pv[0]; x.perdida = x.rapida === j.uci ? 0 : Math.max(0, x.antes - wd);
      if (x.mio || conRival(d.p, cada)) dec.push(x);
    });
    suyas.forEach((x, i) => { x.previaRival = suyas[i - 1]?.perdida ?? 0; x.previaMia = suyas[i - 2]?.perdida ?? 0; });
  }
  const sos = dec.filter(x => x.perdida >= UMBRAL);
  await eq.todas(sos.map(x => x.j.antes), HONDO, 2, (h, t) => avance?.("profunda", h, t), senal);
  await eq.todas(sos.map(x => x.j.despues), HONDO, 1, (h, t) => avance?.("profunda", h, t), senal);
  for (const x of sos) {
    const a = eq.ver(x.j.antes, HONDO, 2), wd = tras(eq, x, HONDO); if (!a?.length || wd == null) continue;
    x.antes = victoria(a[0]); x.despues = wd; x.perdida = a[0].pv[0] === x.j.uci ? 0 : Math.max(0, x.antes - wd);
    x.mejor = a[0]; x.segunda = a[1]; x.castigo = eq.ver(x.j.despues, HONDO, 1)?.[0]; x.confirmado = true;
  }
  return { datos, dec };
}
