// Lee dos líneas del motor, la que castiga tu jugada y la buena, y saca hechos: qué material cambia de manos, qué motivo táctico hay y en qué se diferencian las posiciones finales.
import { cargar, casillas, cambiaTurno, material, VALOR } from './tablero.js';
const CON = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' }, NUM = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco'], otro = c => c === 'w' ? 'b' : 'w';
// Material que se cambia, dicho como en un club: «la calidad», «una pieza por dos peones».
const grupo = l => { const n = { q: 0, r: 0, m: 0, p: 0 }; l.forEach(x => n['nb'.includes(x) ? 'm' : x]++); const f = (k, uno, varios) => n[k] ? [n[k] === 1 ? uno : `${NUM[n[k]] ?? n[k]} ${varios}`] : [];
  const t = [...f('q', 'la dama', 'damas'), ...f('r', 'una torre', 'torres'), ...f('m', 'una pieza', 'piezas'), ...f('p', 'un peón', 'peones')]; return t.length > 1 ? `${t.slice(0, -1).join(', ')} y ${t.at(-1)}` : t[0] ?? ''; };
export function enPalabras(da, recibe) {
  const a = [...da], b = [...recibe]; for (const eq of ['q', 'r', 'nb', 'p']) for (;;) { const i = a.findIndex(x => eq.includes(x)), j = b.findIndex(x => eq.includes(x)); if (i < 0 || j < 0) break; a.splice(i, 1); b.splice(j, 1); }
  if (!a.length) return null; const m = b.findIndex(x => 'nb'.includes(x)); if (a.length === 1 && a[0] === 'r' && m >= 0) { b.splice(m, 1); return 'la calidad' + (b.length ? ` por ${grupo(b)}` : ''); }
  return grupo(a) + (b.length ? ` por ${grupo(b)}` : '');
}
// Lo que pierde `quien` en las n primeras jugadas de la línea. `ya` es lo que acababa de comer.
export function saldo(js, n, quien, ya) { const da = [], recibe = ya ? [ya] : []; js.slice(0, n).forEach(m => { if (m.captured) (m.color === quien ? recibe : da).push(m.captured); if (m.promotion) (m.color === quien ? recibe : da).push(m.promotion); }); return enPalabras(da, recibe); }

const reyDe = (g, c) => g.board().flat().find(p => p?.type === 'k' && p.color === c).square;
const entre = (a, x, b) => { const v = s => [s.charCodeAt(0), +s[1]], [ax, ay] = v(a), [mx, my] = v(x), [bx, by] = v(b); return (mx - ax) * (by - ay) === (my - ay) * (bx - ax) && Math.min(ax, bx) <= mx && mx <= Math.max(ax, bx) && Math.min(ay, by) <= my && my <= Math.max(ay, by); };
// Motivo de una secuencia que favorece a quien hace la primera jugada. `previa` es la jugada anterior, si la hay. Solo dice lo que se puede comprobar en el tablero.
export function motivo(js, previa) {
  if (!js.length) return null; const yo = js[0].color, el = otro(yo), fin = js.at(-1), mias = js.map((m, i) => [m, i]).filter(([m]) => m.color === yo);
  if (fin.san.endsWith('#') && fin.color === yo && 'rq'.includes(fin.piece)) { const g = cargar(fin.after), k = reyDe(g, el), f = el === 'w' ? 1 : -1, casa = el === 'w' ? '1' : '8'; if (k[1] === casa && fin.to[1] === casa) { const del = [-1, 0, 1].map(d => String.fromCharCode(k.charCodeAt(0) + d)).filter(c => c >= 'a' && c <= 'h').map(c => g.get(c + (+k[1] + f))); if (del.every(p => p?.color === el) && del.some(p => p.type === 'p')) return 'el mate del pasillo'; } }
  if (previa?.captura && js[0].to !== previa.uci.slice(2, 4) && (js[0].captured || /[+]/.test(js[0].san)) && mias.slice(1, 3).some(([m]) => m.to === previa.uci.slice(2, 4) && m.captured)) return `la jugada intermedia ${es(js[0].san)}`;
  for (const [m, i] of mias.slice(0, 3)) {
    const g = cargar(m.after), k = reyDe(g, el), jaques = g.attackers(k, yo); if (jaques.length > 1) return 'un jaque doble';
    if (jaques.length === 1 && jaques[0] !== m.to && m.piece !== 'k') return 'un jaque a la descubierta';
    const luego = js.slice(i + 1, i + 4).find(x => x.color === yo && x.captured && 'brq'.includes(x.piece) && x.from !== m.to && VALOR[x.captured] >= 3 && entre(x.from, m.from, x.to) && x.from !== m.from); if (luego && g.get(luego.from)?.type === luego.piece && g.get(luego.to)?.color === el) return 'un ataque a la descubierta';
  }
  const m0 = js[0], r = js[1];
  if (m0.captured && VALOR[m0.captured] >= 3) { const g = cargar(m0.before), sig = js.slice(2, 5).find(x => x.color === yo && x.captured && VALOR[x.captured] >= 3 && x.to !== m0.to); if (sig && g.get(sig.to)?.color === el && g.attackers(sig.to, el).includes(m0.to) && g.attackers(sig.to, el).length <= g.attackers(sig.to, yo).length) return `la eliminación del defensor de ${sig.to}`; }
  if (r?.captured && r.to === m0.to && js[2]?.to !== m0.to && VALOR[m0.piece] - (m0.captured ? VALOR[m0.captured] : 0) >= 2 && js[2] && material(js[2].after, yo) - material(m0.before, yo) <= -2) return `el sacrificio de ${CON[m0.piece]} en ${m0.to}`;
  if (js.some(x => x.color === yo && x.promotion)) return 'la coronación de un peón';
  return null;
}
const es = s => s.replace(/[NBRQK]/g, c => ({ N: 'C', B: 'A', R: 'T', Q: 'D', K: 'R' })[c]);

// Rasgos de una posición para un bando que se pueden contar sin opinar.
function rasgos(fen, c) {
  const cas = casillas(fen), l = Object.entries(cas).map(([q, p]) => ({ q, f: q.charCodeAt(0) - 97, r: +q[1], ...p })), de = (t, x = c) => l.filter(p => p.tipo === t && p.color === x), el = otro(c), P = de('p'), Q = de('p', el), s = c === 'w' ? 1 : -1, k = de('k')[0], casa = c === 'w' ? 1 : 8;
  const col = P.map(p => p.f), pasados = P.filter(p => !Q.some(e => Math.abs(e.f - p.f) <= 1 && (e.r - p.r) * s > 0)), abierta = f => !P.some(p => p.f === f), g = cargar(fen.split(' ')[1] === c ? fen : cambiaTurno(fen));
  return { damas: de('q').length + de('q', el).length, alfiles: de('b').length >= 2, pasados: pasados.map(p => p.q), aislados: P.filter(p => !col.includes(p.f - 1) && !col.includes(p.f + 1)).map(p => 'abcdefgh'[p.f]), doblados: [...new Set(col.filter((f, i) => col.indexOf(f) !== i))].map(f => 'abcdefgh'[f]),
    escudo: k.r === casa && (k.f <= 2 || k.f >= 5) ? P.filter(p => Math.abs(p.f - k.f) <= 1 && (p.r - k.r) * s > 0 && (p.r - k.r) * s <= 2).length : null, centro: k.r === casa && k.f >= 3 && k.f <= 4, rey: Math.max(Math.abs(k.f - 3.5), Math.abs(k.r - 4.5)) - .5,
    columna: de('r').filter(t => abierta(t.f) && !Q.some(p => p.f === t.f)).map(t => 'abcdefgh'[t.f]), septima: de('r').some(t => t.r === (c === 'w' ? 7 : 2)), jugadas: g && !g.isCheck() ? g.moves().length : null, piezas: l.filter(p => 'nbrq'.includes(p.tipo)).length };
}
// En qué sales peor si juegas lo que jugaste. Compara el final de las dos líneas y devuelve como mucho dos diferencias claras.
export function diferencias(finMala, finBuena, yo) {
  let a, b, x, y; try { a = rasgos(finMala, yo); b = rasgos(finBuena, yo); x = rasgos(finMala, otro(yo)); y = rasgos(finBuena, otro(yo)); } catch { return []; }
  const o = [], final = a.piezas <= 6, nuevas = (p, q) => p.filter(k => !q.includes(k));
  if (a.damas && a.escudo != null && b.escudo != null && b.escudo - a.escudo >= 1) o.push([5 + b.escudo - a.escudo, 'tu rey se queda con menos peones delante']);
  if (a.damas && !final && a.centro && !b.centro) o.push([5, 'tu rey se queda en el centro']);
  if (x.pasados.length > y.pasados.length) { const n = nuevas(x.pasados, y.pasados)[0]; if (n) o.push([final ? 7 : 5, `el rival consigue un peón pasado en ${n}`]); }
  if (a.pasados.length < b.pasados.length) { const n = nuevas(b.pasados, a.pasados)[0]; if (n) o.push([final ? 6 : 3, `te quedas sin el peón pasado de la columna ${n[0]}`]); }
  if (x.septima && !y.septima) o.push([5, 'el rival mete una torre en tu séptima']); else { const n = nuevas(x.columna, y.columna)[0]; if (n && !a.columna.includes(n)) o.push([4, `el rival se queda la columna ${n}`]); }
  if (b.alfiles && !a.alfiles && !final) o.push([4, 'cedes la pareja de alfiles']); if (x.alfiles && !y.alfiles && !final) o.push([3, 'dejas al rival con la pareja de alfiles']);
  const ai = nuevas(a.aislados, b.aislados)[0], dob = nuevas(a.doblados, b.doblados)[0]; if (dob && a.doblados.length > b.doblados.length) o.push([3.5, `te quedas con peones doblados en la columna ${dob}`]); else if (ai && a.aislados.length > b.aislados.length) o.push([3, `te queda aislado el peón de la columna ${ai}`]);
  if (final && a.rey - b.rey >= 2) o.push([5, 'tu rey queda más lejos del centro']);
  if (a.jugadas != null && b.jugadas != null && x.jugadas != null && y.jugadas != null) { const d = (b.jugadas - y.jugadas) - (a.jugadas - x.jugadas); if (d >= 14 && !final) o.push([3 + d / 14, 'tus piezas quedan bastante más pasivas que las del rival']); }
  return o.sort((p, q) => q[0] - p[0]).slice(0, 2).map(p => p[1]);
}
