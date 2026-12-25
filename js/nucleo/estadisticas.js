// Cuentas sobre las fichas de partidas: qué errores repites, cuánto cuestan, cómo evolucionan y cómo comparas con tus rivales.
import { FAMILIAS } from './consejos.js';
import { jugadasDe } from './partida.js';
export const deCausa = Object.fromEntries(FAMILIAS.flatMap(f => f.causas.map(c => [c, f])));
export const familia = id => FAMILIAS.find(f => f.id === id);
const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const mediana = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const mias = f => Math.ceil((f.wp.length - 1 - (f.c === 'w' ? 0 : 1)) / 2), suyas = f => f.wp.length - 1 - mias(f);
// Pérdida de quien juega la jugada i, en puntos de % de victoria.
const perdida = (f, i) => { const a = f.wp[i], b = f.wp[i + 1]; if (a == null || b == null) return 0; return Math.max(0, i % 2 ? b - a : a - b); };
export const fase = (f, i) => f.div[1] != null && i >= f.div[1] ? 'final' : (f.div[0] != null ? i >= f.div[0] : i >= 24) ? 'medio' : 'apertura';
export const erroresDe = fs => fs.flatMap(f => f.err.filter(e => e.mio).map(e => ({ f, e, fam: deCausa[e.id]?.id ?? 'plan', coste: e.a - e.d })));

export function resumen(fs) {
  const J = fs.reduce((a, f) => a + mias(f), 0), R = fs.filter(f => f.nr).reduce((a, f) => a + suyas(f), 0), todos = erroresDe(fs), rival = fs.filter(f => f.nr).flatMap(f => f.err.filter(e => !e.mio));
  const fams = FAMILIAS.map(({ id }) => { const l = todos.filter(x => x.fam === id), r = rival.filter(e => (deCausa[e.id]?.id ?? 'plan') === id);
    return { id, n: l.length, partidas: new Set(l.map(x => x.f.id)).size, coste: fs.length ? l.reduce((a, x) => a + x.coste, 0) / fs.length : 0, por100: J ? 100 * l.length / J : 0, por100Rival: R ? 100 * r.length / R : null, conTiempo: l.filter(x => (x.e.rl ?? 99) >= 30).length, lista: l }; }).sort((a, b) => b.coste - a.coste);
  return { partidas: fs.length, jugadas: J, jugadasRival: R, errores: todos.length, graves: todos.filter(x => x.coste >= 20).length, por100: J ? 100 * todos.length / J : 0, por100Rival: R ? 100 * rival.length / R : null, familias: fams,
    gana: fs.filter(f => f.r === 1).length, tablas: fs.filter(f => f.r === .5).length, pierde: fs.filter(f => f.r === 0).length, porTiempo: fs.filter(f => f.r === 0 && f.fin === 'outoftime').length };
}
// ¿Hay un cambio real entre dos grupos de partidas o puede ser casualidad? Compara tasas (aproximación de Poisson).
function cambio(n1, j1, n0, j0) {
  if (!j1 || !j0 || n1 + n0 < 5) return 'sin datos'; const t = (n1 + n0) / (j1 + j0), z = (n1 / j1 - n0 / j0) / Math.sqrt(t / j1 + t / j0);
  return z > 1.64 ? 'más' : z < -1.64 ? 'menos' : 'igual';
}
export function comparar(ahora, antes) {
  const a = resumen(ahora), b = resumen(antes);
  return { ahora: a, antes: b, total: cambio(a.errores, a.jugadas, b.errores, b.jugadas), familias: a.familias.map(x => { const y = b.familias.find(q => q.id === x.id); return { ...x, antes: y.por100, nAntes: y.n, cambio: cambio(x.n, a.jugadas, y.n, b.jugadas) }; }) };
}

// Seis capacidades: tú frente a tus rivales de esas mismas partidas. 50 = igual que ellos.
export function habilidades(fs) {
  const nota = (yo, ri, menosEsMejor) => yo == null || ri == null || yo + ri === 0 ? null : Math.round(100 * (menosEsMejor ? ri : yo) / (yo + ri));
  const porFase = q => { const y = [], r = []; for (const f of fs) for (let i = 0; i < f.wp.length - 1; i++) if (fase(f, i) === q) ((i % 2 === 0) === (f.c === 'w') ? y : r).push(perdida(f, i)); return { yo: media(y), rival: media(r), n: y.length }; };
  const mio = (f, i) => f.c === 'w' ? f.wp[i] : 100 - f.wp[i], tramo = (f, g) => f.wp.some((w, i) => i > 8 && w != null && g(mio(f, i)));
  const G = fs.filter(f => tramo(f, v => v >= 80)), P = fs.filter(f => tramo(f, v => v <= 20)), pts = l => l.length ? 100 * media(l.map(f => f.r)) : null;
  const con = pts(G), conR = P.length ? 100 - pts(P) : null, def = pts(P), defR = G.length ? 100 - pts(G) : null, ap = porFase('apertura'), fi = porFase('final'), s = resumen(fs);
  const tac = l => l.filter(x => ['rival', 'propias', 'piezas'].includes(x.id)).reduce((a, x) => a + x.por100, 0), tacR = s.familias.filter(x => ['rival', 'propias', 'piezas'].includes(x.id)).reduce((a, x) => a + (x.por100Rival ?? 0), 0);
  const rj = reloj(fs), a20 = rj.curva.find(c => c.jugada === 20);
  return [
    { id: 'apertura', nombre: 'Apertura', nota: nota(ap.yo, ap.rival, true), yo: ap.yo, rival: ap.rival, dato: 'puntos de victoria que pierdes por jugada', n: ap.n },
    { id: 'tactica', nombre: 'Táctica', nota: s.jugadasRival ? nota(tac(s.familias), tacR, true) : null, yo: tac(s.familias), rival: tacR, dato: 'errores tácticos por cada 100 jugadas', n: s.jugadas },
    { id: 'final', nombre: 'Finales', nota: fi.n > 40 ? nota(fi.yo, fi.rival, true) : null, yo: fi.yo, rival: fi.rival, dato: 'puntos de victoria que pierdes por jugada', n: fi.n },
    { id: 'rematar', nombre: 'Rematar', nota: G.length > 4 && P.length > 4 ? nota(con, conR) : null, yo: con, rival: conR, dato: '% de puntos cuando llegas a ir ganando', n: G.length },
    { id: 'aguantar', nombre: 'Aguantar', nota: G.length > 4 && P.length > 4 ? nota(def, defR) : null, yo: def, rival: defR, dato: '% de puntos cuando llegas a ir perdiendo', n: P.length },
    { id: 'reloj', nombre: 'Reloj', nota: a20 ? nota(a20.yo, a20.rival) : null, yo: a20?.yo, rival: a20?.rival, dato: 'segundos que quedan en la jugada 20', n: a20?.n ?? 0 },
  ];
}
// Ritmo escrito como lo dicen los jugadores: 2+1, 10+0.
export const control = ({ b, inc }) => `${String(Math.round(b / 6) / 10).replace('.', ',')}+${inc}`;
// Solo se mide el ritmo que más juegas: mezclar partidas de 2 y de 10 minutos daría cifras sin sentido.
export function reloj(fs) {
  const curva = {}, r = {}; let largas = 0, largasR = 0, n = 0; const con = fs.filter(f => f.ck && f.b); con.forEach(f => { (r[`${f.b}+${f.inc}`] ??= { b: f.b, inc: f.inc, n: 0 }).n++; }); const k0 = Object.values(r).sort((a, b) => b.n - a.n)[0] ?? null;
  for (const f of con) { if (f.b !== k0.b || f.inc !== k0.inc) continue; n++; const c = f.c === 'w' ? 0 : 1;
    for (let k = 1; k <= 60; k++) { const a = f.ck[(k - 1) * 2 + c], b = f.ck[(k - 1) * 2 + 1 - c]; if (a == null || b == null) break; (curva[k] ??= { a: [], b: [] }).a.push(a / 10); curva[k].b.push(b / 10); }
    f.ck.forEach((t, i) => { if (i < 2) return; if ((f.ck[i - 2] - t) / 10 + f.inc >= Math.max(5, f.b / 12)) (i % 2 === c) ? largas++ : largasR++; }); }
  return { n, control: k0, curva: Object.entries(curva).filter(([, o]) => o.a.length >= Math.max(3, n * .3)).map(([k, o]) => ({ jugada: +k, yo: mediana(o.a), rival: mediana(o.b), n: o.a.length })), largas: n ? largas / n : null, largasRival: n ? largasR / n : null,
    ganando: fs.filter(f => f.r === 0 && f.fin === 'outoftime' && (f.c === 'w' ? f.wp.at(-1) : 100 - f.wp.at(-1)) >= 70) };
}
// Meta y tope por jugada razonables para tu ritmo. Nada si ya vas igual o mejor que tus rivales.
export function planReloj(rj) {
  const a = rj.curva.find(c => c.jugada === 20), k = rj.control; if (!a || !k || a.yo >= a.rival - k.b / 24) return null;
  const valor = Math.max(5, Math.round(Math.min(a.rival, a.yo + k.b / 8) / 5) * 5), t = 2 * (k.b + 20 * k.inc - valor) / 20; return { valor, tope: Math.max(2, t > 20 ? Math.round(t / 5) * 5 : Math.round(t)), tu: Math.round(a.yo), rival: Math.round(a.rival), b: k.b, inc: k.inc };
}
// Partidas que tenías ganadas y no ganaste: el último momento en que te tocaba, ibas claramente mejor y aún te quedaba reloj para jugar.
// Sin reloj en la partida se propone un minuto. `s` y `sr` son los segundos tuyos y del rival; `quedan`, las medias jugadas que duró después.
export const VENTAJA = 85, MINIMO = 8;
export function escapadas(fs) {
  const o = []; for (const f of fs) { if (f.r === 1) continue; const con = f.ck && f.b;
    for (let k = f.wp.length - 2; k > 14; k--) { if ((k % 2 === 0) !== (f.c === 'w') || f.wp[k] == null) continue; const v = f.c === 'w' ? f.wp[k] : 100 - f.wp[k]; if (v < VENTAJA) continue; const s = con ? f.ck[k - 2] / 10 : 60; if (!(s >= MINIMO)) continue; o.push({ f, k, v, s, sr: con ? Math.max(MINIMO, f.ck[k - 1] / 10) : 60, inc: con ? f.inc : 1, quedan: f.wp.length - 1 - k, tiempo: f.r === 0 && f.fin === 'outoftime' }); break; } }
  return o;
}
// De cada 100 partidas en las que llegas a ir ganando, cuántas ganas.
export function remata(fs) { const g = fs.filter(f => f.wp.some((w, i) => i > 14 && w != null && (f.c === 'w' ? w : 100 - w) >= VENTAJA)); return { n: g.length, gana: g.filter(f => f.r === 1).length, tiempo: g.filter(f => f.r === 0 && f.fin === 'outoftime').length }; }
// Posiciones de apertura a las que llegas varias veces y en las que repites una jugada floja.
export function habitos(fs, { minimo = 3, umbral = 5, tope = 24 } = {}) {
  const m = new Map();
  for (const f of fs) if (f.ph?.length) { const js = f.m.split(' ', 24); f.ph.forEach((h, k) => { const i = 2 * k + (f.c === 'w' ? 0 : 1); if (i < 2) return; const s = js[i], q = f.c + h + s, o = m.get(q) ?? { h, i, san: s, c: f.c, l: [], p: [] }; o.l.push(f); o.p.push(perdida(f, i)); m.set(q, o); }); }
  const llega = {}; for (const o of m.values()) llega[o.c + o.h] = (llega[o.c + o.h] ?? 0) + o.l.length;
  return [...m.values()].filter(o => o.l.length >= minimo && mediana(o.p) >= umbral).map(o => ({ ...o, q: o.l.length * mediana(o.p) })).sort((a, b) => b.q - a.q).slice(0, tope).map(o => { const f = o.l[0], j = jugadasDe(f)[o.i];
    return { id: 'h' + o.c + o.h + j.uci, c: o.c, i: o.i, san: o.san, uci: j.uci, fen: j.antes, despues: j.despues, camino: f.m.split(' ').slice(0, o.i), n: o.l.length, total: llega[o.c + o.h], puntos: 100 * media(o.l.map(x => x.r)), pierde: mediana(o.p), ultima: Math.max(...o.l.map(x => x.t)), partidas: o.l }; });
}

// Cómo has ido cambiando: un punto por año, por trimestre o por mes, según lo largo que sea el historial. El ELO es el del ritmo que más juegas.
export function evolucion(fs, analizadas) {
  if (fs.length < 20) return null; const dias = (fs[0].t - fs.at(-1).t) / 864e5, paso = dias > 1100 ? 'año' : dias > 300 ? 'trimestre' : 'mes', g = new Map(), n = {}; fs.forEach(f => { if (f.ey) n[f.v] = (n[f.v] ?? 0) + 1; }); const ritmo = Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
  const llave = t => { const d = new Date(t), a = d.getFullYear(), m = d.getMonth(); return paso === 'año' ? `${a}` : paso === 'trimestre' ? `${a}-${1 + Math.floor(m / 3)}` : `${a}-${String(m + 1).padStart(2, '0')}`; }, pon = (f, k) => { const q = llave(f.t); if (!g.has(q)) g.set(q, { k: q, todas: [], vistas: [] }); g.get(q)[k].push(f); };
  fs.forEach(f => pon(f, 'todas')); analizadas.forEach(f => pon(f, 'vistas'));
  const l = [...g.values()].sort((a, b) => a.k < b.k ? -1 : 1).map(x => { const e = x.todas.filter(f => f.v === ritmo && f.ey).map(f => f.ey), J = x.vistas.reduce((a, f) => a + mias(f), 0), er = x.vistas.flatMap(f => f.err.filter(q => q.mio)); return { k: x.k, partidas: x.todas.length, analizadas: x.vistas.length, elo: e.length >= 5 ? mediana(e) : null, por100: x.vistas.length >= 10 && J ? 100 * er.length / J : null, puntos: 100 * media(x.todas.map(f => f.r)) }; });
  return l.length > 1 ? { paso, ritmo, l } : null;
}
// Qué tienen en común tus errores de una familia, frente al resto de tus errores: fase, tiempo gastado, pieza, motivo y ventaja. Solo lo que se sale de lo normal.
const PZ = { p: 'un peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama' }, FASE = { apertura: 'en la apertura', medio: 'en el medio juego', final: 'en el final' };
export function retrato(lista, todos) {
  if (lista.length < 8) return []; const o = [], pc = n => Math.round(100 * n), parte = (l, t) => l.filter(t).length / Math.max(1, l.length), cmp = (t, txt, min = .25) => { const a = parte(lista, t), b = parte(todos, t); if (a >= min && a - b >= .08) o.push([a - b + .1, txt(pc(a), pc(b))]); };
  const [fa] = ['apertura', 'medio', 'final'].map(q => [q, parte(lista, x => x.e.f === q)]).sort((a, b) => b[1] - a[1])[0]; if (lista.some(x => x.fam !== 'final')) cmp(x => x.e.f === fa, (a, b) => `El ${a} % llegan ${FASE[fa]}; en el resto de tus errores, el ${b} %.`, .4);
  const tm = lista.filter(x => x.e.gs != null); if (tm.length >= 8) { const g = mediana(tm.map(x => x.e.gs)), rap = parte(tm, x => x.e.gs <= 2 && x.e.rl >= 30), ap = parte(tm, x => x.e.rl < 15); if (rap >= .25) o.push([rap, `En el ${pc(rap)} % moviste en 2 segundos o menos con más de 30 en el reloj: ahí había tiempo para comprobarla.`]); if (ap >= .25) o.push([ap, `El ${pc(ap)} % llegan con menos de 15 segundos en el reloj.`]); if (rap < .25 && ap < .25 && g >= 5) o.push([.2, `No es por prisa: en la mitad de ellas pensaste ${Math.round(g)} segundos o más.`]); }
  const pz = {}; lista.forEach(x => { if (x.e.p && x.e.p !== 'k') pz[x.e.p] = (pz[x.e.p] ?? 0) + 1; }); const con = Object.values(pz).reduce((a, b) => a + b, 0), [p, np] = Object.entries(pz).sort((a, b) => b[1] - a[1])[0] ?? []; if (con >= 10 && np / con >= .35) o.push([np / con - .1, `La pieza que más aparece es ${PZ[p]} (${pc(np / con)} %).`]);
  const mo = {}; lista.forEach(x => { const m = x.e.id.split(': ')[1]; if (m) mo[m] = (mo[m] ?? 0) + 1; }); const ms = Object.entries(mo).sort((a, b) => b[1] - a[1]), N = { tenedor: 'el doble', clavada: 'la clavada', enfilada: 'la enfilada', encerrada: 'la pieza encerrada' }; if (ms.length && ms[0][1] >= 5) o.push([.35, `El motivo que más se repite es ${N[ms[0][0]]} (${ms[0][1]} veces)${ms[1] ? `, y después ${N[ms[1][0]]} (${ms[1][1]})` : ''}.`]);
  cmp(x => x.e.a >= 65, (a, b) => `El ${a} % ocurren cuando ibas claramente mejor; en el resto de tus errores, el ${b} %.`, .3);
  return o.sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
}
