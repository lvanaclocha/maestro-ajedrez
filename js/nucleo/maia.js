// Maia (CSSLab, Universidad de Toronto, GPL-3): redes entrenadas para jugar como personas de un ELO concreto.
// Aquí se leen los pesos originales, en formato Leela, y se calcula la red entera en JavaScript: son tan pequeñas que no hace falta otra biblioteca.
import { cargar } from './tablero.js';

// Lector de protobuf, lo justo para sacar las capas. Devuelve [campo, valor] con los bloques sin copiar.
function* campos(b) {
  let i = 0; const v = new DataView(b.buffer, b.byteOffset, b.length), entero = () => { let r = 0, m = 1; for (;;) { const x = b[i++]; r += (x & 127) * m; if (x < 128) return r; m *= 128; } };
  while (i < b.length) { const t = entero(), f = Math.floor(t / 8), w = t & 7; if (w === 0) yield [f, entero()]; else if (w === 5) { yield [f, v.getFloat32(i, true)]; i += 4; } else if (w === 1) { yield [f, null]; i += 8; } else if (w === 2) { const n = entero(); yield [f, b.subarray(i, i + n)]; i += n; } else throw new Error('Pesos ilegibles'); }
}
const mapa = b => { const o = {}; for (const [f, x] of campos(b)) (o[f] ??= []).push(x); return o; };
// Cada capa va en enteros de 16 bits entre su mínimo y su máximo.
function capa(b) { if (!b) return null; const { 1: [min = 0] = [], 2: [max = 0] = [], 3: [p] } = mapa(b), n = p.length >> 1, v = new DataView(p.buffer, p.byteOffset, p.length), o = new Float32Array(n), k = (max - min) / 65535; for (let i = 0; i < n; i++) o[i] = min + k * v.getUint16(2 * i, true); return o; }
// Convolución con la normalización ya metida dentro de los pesos.
function conv(b) {
  const { 1: [w], 2: [bi] = [], 3: [me] = [], 4: [va] = [], 5: [ga] = [], 6: [be] = [] } = mapa(b), W = capa(w), B = capa(bi), M = capa(me); if (!M) return { w: W, b: B, sale: B.length };
  const V = capa(va), G = capa(ga), T = capa(be), n = M.length, por = W.length / n, sesgo = new Float32Array(n);
  for (let o = 0; o < n; o++) { const e = (G ? G[o] : 1) / Math.sqrt(V[o] + 1e-5); for (let i = o * por; i < (o + 1) * por; i++) W[i] *= e; sesgo[o] = (T ? T[o] : 0) - M[o] * e; } return { w: W, b: sesgo, sale: n };
}
export function lee(bytes) {
  const { 10: [pesos] } = mapa(bytes), p = mapa(pesos);
  return { entra: conv(p[1][0]), torre: p[2].map(r => { const { 1: [a], 2: [b], 3: [se] } = mapa(r), s = mapa(se); return { a: conv(a), b: conv(b), w1: capa(s[1][0]), b1: capa(s[2][0]), w2: capa(s[3][0]), b2: capa(s[4][0]) }; }), pol1: conv(p[11][0]), pol: conv(p[3][0]) };
}

// Convolución 3×3 sobre el tablero de 8×8. Los planos vacíos, casi todos en la entrada, se saltan.
const BORDE = new Float32Array(100);
function pasa(x, c, sesgo = true) {
  const nE = x.length / 64, y = new Float32Array(c.sale * 64), W = c.w, llenos = [];
  for (let i = 0; i < nE; i++) { let hay = false; for (let s = 0; s < 64 && !hay; s++) hay = x[i * 64 + s] !== 0; if (hay) llenos.push(i); }
  for (const i of llenos) {
    const P = BORDE; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) P[(r + 1) * 10 + f + 1] = x[i * 64 + r * 8 + f];
    for (let o = 0; o < c.sale; o++) {
      const k = (o * nE + i) * 9, a = W[k], b = W[k + 1], d = W[k + 2], e = W[k + 3], g = W[k + 4], h = W[k + 5], l = W[k + 6], m = W[k + 7], n = W[k + 8]; let q = o * 64;
      for (let r = 0; r < 80; r += 10) for (let z = r; z < r + 8; z++) y[q++] += a * P[z] + b * P[z + 1] + d * P[z + 2] + e * P[z + 10] + g * P[z + 11] + h * P[z + 12] + l * P[z + 20] + m * P[z + 21] + n * P[z + 22];
    }
  }
  if (sesgo) for (let o = 0; o < c.sale; o++) for (let s = o * 64; s < (o + 1) * 64; s++) y[s] += c.b[o]; return y;
}
const relu = x => { for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0; return x; };
const densa = (x, w, b) => { const y = new Float32Array(b.length), n = x.length; for (let o = 0; o < y.length; o++) { let s = b[o]; for (let i = 0; i < n; i++) s += w[o * n + i] * x[i]; y[o] = s; } return y; };
// Entre bloque y bloque se cede el paso, para que la pantalla no se quede parada mientras piensa.
const respira = typeof MessageChannel === 'undefined' ? () => Promise.resolve() : () => new Promise(si => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); si(); }; c.port2.postMessage(0); });
async function red(R, planos) {
  let x = relu(pasa(planos, R.entra));
  for (const t of R.torre) {
    await respira(); const y = pasa(relu(pasa(x, t.a)), t.b), n = t.b.sale, m = new Float32Array(n); for (let c = 0; c < n; c++) { let s = 0; for (let i = c * 64; i < (c + 1) * 64; i++) s += y[i]; m[c] = s / 64; }
    const z = densa(relu(densa(m, t.w1, t.b1)), t.w2, t.b2); for (let c = 0; c < n; c++) { const g = 1 / (1 + Math.exp(-z[c])), b = z[n + c]; for (let i = c * 64; i < (c + 1) * 64; i++) { const v = g * y[i] + b + x[i]; y[i] = v > 0 ? v : 0; } } x = y;
  }
  await respira(); return pasa(relu(pasa(x, R.pol1)), R.pol);
}

// Posición en 112 planos: las ocho últimas posiciones vistas por quien mueve, más enroques, color y regla de las 50 jugadas.
const PZ = 'PNBRQK', VACIA = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
export function planos(fens) { // de la más antigua a la actual
  const x = new Float32Array(112 * 64), act = fens.at(-1).split(' '), negras = act[1] === 'b', epds = fens.map(f => f.split(' ').slice(0, 4).join(' ')), lleno = (p, v = 1) => x.fill(v, p * 64, (p + 1) * 64);
  for (let i = 0; i < 8; i++) {
    const k = fens.length - 1 - i, tab = fens[Math.max(0, k)].split(' ')[0]; if (k < 0 && tab === VACIA) break;
    tab.split('/').forEach((fila, r) => { let c = 0; for (const s of fila) { if (s >= '1' && s <= '8') { c += +s; continue; } const blanca = s < 'a', fl = negras ? r : 7 - r; x[(i * 13 + PZ.indexOf(s.toUpperCase()) + (blanca !== negras ? 0 : 6)) * 64 + fl * 8 + c] = 1; c++; } });
    if (k > 0 && epds.indexOf(epds[k]) < k) lleno(i * 13 + 12);
  }
  const [cd, cl, rd, rl] = negras ? 'kqKQ' : 'KQkq'; if (act[2].includes(cl)) lleno(104); if (act[2].includes(cd)) lleno(105); if (act[2].includes(rl)) lleno(106); if (act[2].includes(rd)) lleno(107); if (negras) lleno(108); lleno(109, +act[4] || 0); lleno(111); return x;
}
// Dónde está cada jugada en la salida: un plano por dirección y distancia, otro por salto de caballo y nueve para coronar.
const DIR = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]], CAB = ['1,2', '2,1', '2,-1', '1,-2', '-1,-2', '-2,-1', '-2,1', '-1,2'];
export function lugar(m) {
  const s = m.color === 'b' ? -1 : 1, col = c => c.charCodeAt(0) - 97, a = col(m.from), b = m.isKingsideCastle?.() ? 7 : m.isQueensideCastle?.() ? 0 : col(m.to), dx = b - a, dy = s * (m.to[1] - m.from[1]), sale = (s === 1 ? m.from[1] - 1 : 8 - m.from[1]) * 8 + a;
  if (m.promotion && m.promotion !== 'n') return (64 + 3 * (dx + 1) + 'rbq'.indexOf(m.promotion)) * 64 + sale; const n = m.piece === 'n' ? CAB.indexOf(`${dx},${dy}`) : -1; if (n >= 0) return (56 + n) * 64 + sale;
  const d = Math.max(Math.abs(dx), Math.abs(dy)); return (7 * DIR.findIndex(([x, y]) => x === Math.sign(dx) && y === Math.sign(dy)) + d - 1) * 64 + sale;
}
// Qué jugaría una persona de ese nivel: [{ uci, san, p }] de más a menos probable.
export async function predice(R, fens) {
  const g = cargar(fens.at(-1)), y = await red(R, planos(fens)), l = g.moves({ verbose: true }).map(m => ({ uci: m.lan, san: m.san, v: y[lugar(m)] })), t = Math.max(...l.map(m => m.v)); let s = 0; for (const m of l) s += m.p = Math.exp(m.v - t);
  return l.map(m => ({ uci: m.uci, san: m.san, p: m.p / s })).sort((a, b) => b.p - a.p);
}
// Una persona no juega siempre lo mismo: se elige al azar entre lo probable, con más peso para lo más natural.
export function escoge(l, azar = Math.random()) { const c = l.filter(m => m.p >= Math.max(.04, l[0].p * .15)), w = c.map(m => m.p ** 1.5); let r = azar * w.reduce((a, b) => a + b, 0); for (let i = 0; i < c.length; i++) if ((r -= w[i]) <= 0) return c[i]; return l[0]; }
