// Tu repertorio frente al de los maestros: qué juegas, cómo te va y dónde dejas el camino.
import { huella, epd } from './partida.js';
import { Chess } from '../../lib/ajedrez.js';
export const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const media = l => l.reduce((a, b) => a + b, 0) / l.length;
// Árbol de maestros: una línea por posición con sus jugadas y victorias blancas/tablas/victorias negras. Se lee cada posición al pedirla.
export function leeArbol(t) { const l = t.split('\n'), m = new Map(); for (let i = 1; i < l.length; i++) { const k = l[i].indexOf(' '); m.set(l[i].slice(0, k), l[i].slice(k + 1)); } return { total: +l[0], m }; }
export const leeNombres = t => new Map(t.split('\n').map(l => { const [k, eco, ...n] = l.split(' '); return [k, { eco, nombre: n.join(' ') }]; }));
export function deMaestros(ar, clave) {
  const v = ar.m.get(clave); if (!v) return null; if (typeof v !== 'string') return v;
  const l = v.split(' ').map(x => { const i = x.lastIndexOf(':'), [b, t, n] = x.slice(i + 1).split('/').map(Number); return { san: x.slice(0, i), b, t, n, q: b + t + n }; }), n = l.reduce((a, x) => a + x.q, 0), o = { n, l: l.map(x => ({ ...x, parte: 100 * x.q / n, blancas: 100 * (x.b + x.t / 2) / x.q })) }; ar.m.set(clave, o); return o;
}
export const clave = fen => huella(epd(fen));
// Primera jugada tuya que los maestros casi no hacen teniendo ellos mucha experiencia en esa posición. Agrupa las que repites.
export function desvios(fs, ar, { minimo = 3, poco = 3, base = 25 } = {}) {
  const m = new Map(); let siguen = 0, hondo = 0; for (const f of fs) if (f.ph?.length) { const js = f.m.split(' ', 24); let k = 0; for (; k < f.ph.length; k++) { const i = 2 * k + (f.c === 'w' ? 0 : 1), p = deMaestros(ar, f.ph[k]); if (!p || p.n < base || !js[i]) break; const x = p.l.find(q => q.san === js[i]); if (x && x.parte >= poco) continue; const q = f.c + f.ph[k] + js[i], o = m.get(q) ?? { c: f.c, h: f.ph[k], i, san: js[i], l: [], p, x }; o.l.push(f); m.set(q, o); break; } hondo += k; siguen++; }
  return { siguen: siguen ? hondo / siguen : 0, l: [...m.values()].filter(o => o.l.length >= minimo).map(o => ({ ...o, n: o.l.length, puntos: 100 * media(o.l.map(f => f.r)), camino: o.l[0].m.split(' ').slice(0, o.i), ellos: o.p.l.slice(0, 3), raro: o.x?.parte ?? 0 })).sort((a, b) => b.n * (110 - b.puntos) - a.n * (110 - a.puntos)) };
}
// Posición y jugada en notación de motor de un camino de jugadas SAN.
export function recorre(camino) { const g = new Chess(), js = []; for (const s of camino) { try { const m = g.move(s); js.push({ uci: m.lan, san: m.san, antes: m.before, despues: m.after, color: m.color, captura: m.captured }); } catch { break; } } return js; }
// Familias de apertura de un color: cuántas veces, cómo te va y por dónde empieza lo que comparten esas partidas.
export function familias(fs, c) {
  const m = new Map(); for (const f of fs) if (f.c === c && f.ap) { const k = f.ap.split(':')[0]; (m.get(k) ?? m.set(k, []).get(k)).push(f); } const n = [...m.values()].reduce((a, l) => a + l.length, 0);
  return [...m].map(([nombre, l]) => ({ nombre, l, n: l.length, parte: 100 * l.length / n, puntos: 100 * media(l.map(f => f.r)), camino: tronco(l) })).sort((a, b) => b.n - a.n);
}
// Lo que se repite en al menos seis de cada diez partidas del grupo.
function tronco(l) { let v = l.map(f => f.m.split(' ', 14)), o = []; const min = .6 * l.length; for (let i = 0; i < 14; i++) { const q = {}; for (const x of v) if (x[i]) q[x[i]] = (q[x[i]] ?? 0) + 1; const [s, n] = Object.entries(q).sort((a, b) => b[1] - a[1])[0] ?? []; if (!s || n < min) break; o.push(s); v = v.filter(x => x[i] === s); } return o; }
// Qué has jugado (tú o tus rivales) después de un camino.
export function siguientes(fs, camino) {
  const p = camino.join(' '), m = new Map(); let total = 0; for (const f of fs) { if (p && !f.m.startsWith(p + ' ')) continue; const s = f.m.slice(p ? p.length + 1 : 0).split(' ', 1)[0]; if (!s) continue; total++; (m.get(s) ?? m.set(s, []).get(s)).push(f); }
  return { total, l: [...m].map(([san, l]) => ({ san, n: l.length, parte: 100 * l.length / total, puntos: 100 * media(l.map(f => f.r)), partidas: l })).sort((a, b) => b.n - a.n) };
}
// Partidas de maestros elegidas para adivinar la jugada. La valoración va en un carácter por posición: probabilidad de ganar de las blancas.
export const leePartidas = t => t.split('\n').filter(Boolean).map(l => { const [u, b, eb, n, en, c, a, torneo, eco, ap, m, w] = l.split('|'); return { id: u.split('/')[1], u, b, eb: +eb, n, en: +en, c, a, torneo, eco, ap, m, w: [...w].map(x => x === '~' ? null : (x.charCodeAt(0) - 33) / .9) }; });
