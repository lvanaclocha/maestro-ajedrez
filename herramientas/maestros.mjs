// Con las partidas de partidas-maestros.py (stdin, una por línea) hace los datos de maestros que lleva la app:
//   app/maestros/arbol.txt     qué juegan en cada posición de apertura y cómo les va
//   app/maestros/nombres.txt   nombre de cada apertura (lichess-org/chess-openings, CC0)
//   app/maestros/{A..E}.txt    partidas elegidas para «Adivina la jugada», con la valoración de Stockfish de Lichess
//   cat *.ndjson | node herramientas/maestros.mjs carpeta-con-los-tsv
import fs from 'node:fs'; import zlib from 'node:zlib'; import readline from 'node:readline';
import { Chess } from 'chess.js';
import { huella, epd } from '../app/js/nucleo/partida.js';
const HONDO = 26, VECES = 6, dir = new URL('../app/maestros/', import.meta.url), raiz = { n: 0, h: new Map() }, elegibles = {}; fs.mkdirSync(dir, { recursive: true });
const graba = (n, t) => { const b = zlib.gzipSync(t, { level: 9 }).toString('base64'); fs.writeFileSync(new URL(n + '.txt', dir), b); return `${n} ${Math.round(b.length / 1024)} KB`; };
// Probabilidad de ganar de las blancas, 0-100, como en el resto de la app.
const gana = e => e == null ? null : e[0] === '#' ? (e[1] === '-' ? 0 : 100) : 50 + 50 * (2 / (1 + Math.exp(-0.368208 * Math.max(-10, Math.min(10, +e)))) - 1);
const lento = c => !c || !/^(\d+)\s*\+\s*(\d+)$/.test(c) || (([, b, i]) => (+b < 300 ? +b * 60 : +b) + 40 * +i >= 1500)(c.match(/^(\d+)\s*\+\s*(\d+)$/));
// Nombres con una sola forma: «Carlsen, Magnus», aunque en otra retransmisión ponga «GM Magnus Carlsen» o «Carlsen Magnus».
const limpia = s => (s ?? '').replace(/\([A-Z]{3}\)/g, '').replace(/[|\s]+/g, ' ').trim(), nombre = s => limpia(s).replace(/^(W?[GIFC]M) /, '').replace(/ (19|20)\d\d$/, ''), fichas = new Map(), llave = s => nombre(s).toLowerCase().replace(/,/g, ' ').split(/\s+/).sort().join(' '), RAPIDAS = /speed|blitz|bullet|rel[aá]mpago|titled|online/i;
let total = 0;
for await (const l of readline.createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!l) continue; const p = JSON.parse(l), m = p.m.split(' '), r = p.r === '1-0' ? 0 : p.r === '0-1' ? 2 : 1; total++; for (const q of [p.b, p.n]) if (q?.includes(', ')) fichas.set(llave(q), nombre(q)); let x = raiz; x.n++;
  for (const s of m.slice(0, HONDO)) { let y = x.h.get(s); if (!y) x.h.set(s, y = { n: 0, r: [0, 0, 0], h: new Map() }); y.n++; y.r[r]++; x = y; }
  // Para adivinar: gana alguien muy fuerte, a ritmo lento, sin regalos del ganador y con una partida que se decide jugando.
  if (r === 1 || !p.e || m.length < 40 || m.length > 100 || Math.max(p.eb, p.en) < 2550 || !lento(p.c) || RAPIDAS.test(p.t) || /\d/.test(nombre(p.b) + nombre(p.n)) || !/^[A-E]\d\d$/.test(p.eco)) continue; const w = [50, ...p.e.map(gana)]; if (w.length < m.length) continue;
  const g = r === 0 ? 0 : 1, v = i => g ? 100 - w[i] : w[i]; let peor = 0, suma = 0, k = 0; for (let i = g; i < Math.min(m.length, w.length - 1); i += 2) { if (w[i] == null || w[i + 1] == null) continue; const c = Math.max(0, v(i) - v(i + 1)); peor = Math.max(peor, c); suma += c; k++; } if (peor > 12 || k < 15) continue;
  const elo = g ? p.en : p.eb, nota = elo / 10 + (g ? p.eb : p.en) / 25 - 3 * suma / k - peor; (elegibles[p.eco] ??= []).push({ ...p, w, nota });
}
// Árbol: se funden las posiciones a las que se llega por otro orden de jugadas.
const pos = new Map(), g = new Chess(); const baja = x => { const k = huella(epd(g.fen())), o = pos.get(k) ?? new Map(); for (const [s, y] of x.h) { if (y.n < 2) continue; let j; try { j = g.move(s); } catch { continue; } const q = o.get(j.san) ?? [0, 0, 0]; y.r.forEach((a, i) => q[i] += a); o.set(j.san, q); baja(y); g.undo(); } if (o.size) pos.set(k, o); }; baja(raiz);
const lin = []; for (const [k, o] of pos) { const l = [...o].map(([s, r]) => [s, r, r[0] + r[1] + r[2]]).sort((a, b) => b[2] - a[2]), n = l.reduce((a, x) => a + x[2], 0); if (n < VECES) continue; lin.push(`${k} ${l.filter(x => x[2] >= Math.max(2, n / 200)).slice(0, 12).map(x => `${x[0]}:${x[1].join('/')}`).join(' ')}`); }
console.log(graba('arbol', `${total}\n${lin.join('\n')}`), lin.length, 'posiciones de', total, 'partidas');
// Nombres.
const nom = []; for (const f of 'abcde') for (const l of fs.readFileSync(`${process.argv[2]}/${f}.tsv`, 'utf8').split('\n').slice(1)) { const [eco, n, pgn] = l.split('\t'); if (!pgn) continue; const c = new Chess(); c.loadPgn(pgn); nom.push(`${huella(epd(c.fen()))} ${eco} ${n}`); } console.log(graba('nombres', nom.join('\n')), nom.length);
// Partidas: de cada código, las mejores, sin repetir demasiado al mismo jugador.
const quienes = s => fichas.get(llave(s)) ?? nombre(s); let n = 0; for (const L of 'ABCDE') { const o = []; for (const [eco, l] of Object.entries(elegibles).filter(x => x[0][0] === L)) { const v = {}; let k = 0; for (const p of l.sort((a, b) => b.nota - a.nota)) { if (!quienes(p.b).includes(',') || !quienes(p.n).includes(',')) continue; const quien = quienes(p.r === '1-0' ? p.b : p.n); if ((v[quien] = (v[quien] ?? 0) + 1) > 2) continue; o.push([p.u, quienes(p.b), p.eb, quienes(p.n), p.en, p.r[0] === '1' ? 'w' : 'b', p.d.slice(0, 4), limpia(p.t), eco, limpia(p.ap), p.m, p.w.map(x => x == null ? '~' : String.fromCharCode(33 + Math.round(x * .9))).join('')].join('|')); if (++k >= 10) break; } } n += o.length; console.log(graba(L, o.join('\n')), o.length); } console.log(n, 'partidas');
