// Utilidades de posición: valor de piezas, cambios en una casilla y material tras una línea.
import { Chess } from 'chess.js';
export const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const casillas = fen => { const o = {}; fen.split(' ')[0].split('/').forEach((f, r) => { let c = 0; for (const x of f) { if (x > '0' && x < '9') c += +x; else { o['abcdefgh'[c] + (8 - r)] = { tipo: x.toLowerCase(), color: x === x.toLowerCase() ? 'b' : 'w' }; c++; } } }); return o; };
export const material = (fen, color) => Object.values(casillas(fen)).reduce((a, p) => p.tipo === 'k' ? a : a + (p.color === color ? 1 : -1) * VALOR[p.tipo], 0);
export const cambiaTurno = fen => { const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; return p.join(' '); };
export const cargar = fen => { try { return new Chess(fen); } catch { return null; } };
// Ganancia neta de material si quien mueve empieza a capturar en esa casilla con su pieza menos valiosa.
export function cambio(fen, casilla, prof = 0) {
  const g = cargar(fen); if (!g || prof > 12) return 0;
  const cap = g.moves({ verbose: true }).filter(m => m.to === casilla && m.captured);
  if (!cap.length) return 0;
  cap.sort((a, b) => VALOR[a.piece] - VALOR[b.piece] || (b.promotion === 'q') - (a.promotion === 'q'));
  const m = cap[0]; const extra = m.promotion ? VALOR[m.promotion] - 1 : 0;
  return Math.max(0, VALOR[m.captured] + extra - cambio(m.after, casilla, prof + 1));
}
// Juega una línea UCI y devuelve sus jugadas y el balance de material cuando se calma (sin capturas a medias).
export function jugar(fen, pv, max = 8) {
  const g = cargar(fen); if (!g) return { jugadas: [], delta: 0 };
  const yo = g.turn(), ini = material(fen, yo), js = [];
  for (const u of pv ?? []) {
    let m; try { m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; }
    if (js.length >= max && !m.captured) break;
    js.push(m);
  }
  let n = js.length; if (!g.isCheckmate()) while (n > 1 && js[n - 1].captured && n === (pv ?? []).length) n--;
  return { jugadas: js.slice(0, n), delta: n ? material(js[n - 1].after, yo) - ini : 0, mate: n === js.length && g.isCheckmate() };
}

// Dónde cortar una línea al enseñarla para que el material que se cita sea el que se ve: la primera pausa entre
// capturas cuyo saldo ya es el de la línea entera (o casi: un peón que cambia de manos mucho después no cuenta).
export function corte(jugadas, total, comida = 0) {
  if (!jugadas.length) return { n: 0, puntos: total };
  const yo = jugadas[0].color, ini = material(jugadas[0].before, yo);
  let casi = null;
  for (let n = 1; n <= jugadas.length; n++) {
    if (jugadas[n]?.captured) continue;
    const puntos = material(jugadas[n - 1].after, yo) - ini - comida;
    if (puntos === total) return casi && n > casi.n + 3 ? casi : { n, puntos };
    if (!casi && Math.abs(puntos - total) <= 1 && puntos > 0 && jugadas[n - 1].captured) casi = { n, puntos };
  }
  return casi ?? { n: Math.min(6, jugadas.length), puntos: null }; // la línea guardada se acaba antes: sin cifra
}
