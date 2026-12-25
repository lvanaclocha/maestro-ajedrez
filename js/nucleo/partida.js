// Formato propio de una partida ya analizada: pequeño, para guardar cientos en el navegador y sincronizarlas.
import { analizar, conRival, colorDe } from './analizar.js';
import { etiquetar, ERROR } from './patrones.js';
import { victoria } from './uci.js';
import { RAPIDO } from './analizar.js';
import { cargar, jugar } from './tablero.js';
import { causa as buscaCausa } from './etiquetas.js';
import { explicar } from './texto.js';

export const huella = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export const epd = f => f.split(' ').slice(0, 4).join(' ');
const r0 = Math.round;

// Dónde empiezan el medio juego y el final cuando la partida no lo trae (mismo criterio que Lichess, sin la mezcla de piezas).
export function dividir(moves) {
  const g = cargar('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), d = {};
  moves.split(' ').forEach((s, i) => { if (d.end != null) return; g.move(s); const [a, ...r] = g.fen().split(' ')[0].split('/'), pz = (a + r.join('')).replace(/[^nbrqNBRQ]/g, '').length; if (d.middle == null && (pz <= 10 || a.replace(/[^a-z]/g, '').length < 4 || r.at(-1).replace(/[^A-Z]/g, '').length < 4)) d.middle = i + 1; if (pz <= 6) d.end = i + 1; });
  return d;
}
// p: partida con el formato JSON de Lichess. La ficha ligera lleva todo lo que se sabe sin motor; `sin: 1` avisa de que falta analizarla.
export function ligera(p, usuario) {
  const yo = colorDe(p, usuario), otro = yo === 'w' ? 'black' : 'white', mia = yo === 'w' ? 'white' : 'black';
  return { id: p.id, t: p.createdAt, yo: usuario, c: yo, r: !p.winner ? .5 : p.winner[0] === yo ? 1 : 0, fin: p.status, riv: p.players[otro].user?.name ?? p.players[otro].name ?? 'Anónimo',
    er: p.players[otro].rating ?? null, ey: p.players[mia].rating ?? null, v: p.speed ?? null, b: p.clock?.initial ?? null, inc: p.clock?.increment ?? 0, ap: p.opening?.name ?? '', eco: p.opening?.eco ?? '',
    m: p.moves, ck: p.clocks?.map(c => r0(c / 10)) ?? null, div: [p.division?.middle ?? null, p.division?.end ?? null], src: p.origen ?? 'lichess', wp: [], ph: [], nr: 0, err: [], sin: 1 };
}
// Y al revés: la partida entera a partir de su ficha, para analizarla cuando le toque.
export function aPartida(f) {
  const yo = { user: { name: f.yo }, rating: f.ey ?? undefined }, el = { user: { name: f.riv }, rating: f.er ?? undefined }, w = f.c === 'w', [middle, end] = f.div;
  return { id: f.id, variant: 'standard', createdAt: f.t, speed: f.v, status: f.fin, players: w ? { white: yo, black: el } : { white: el, black: yo }, ...(f.r !== .5 && { winner: (f.r === 1) === w ? 'white' : 'black' }), opening: { name: f.ap, eco: f.eco }, moves: f.m,
    ...(f.ck && { clocks: f.ck.map(c => c * 10) }), ...(f.b != null && { clock: { initial: f.b, increment: f.inc } }), ...((middle ?? end) != null && { division: { ...(middle != null && { middle }), ...(end != null && { end }) } }), origen: f.src };
}
// Devuelve la ficha completa, ya con el motor.
export async function fichar(p, usuario, eq, avance, senal, cada) {
  if (!p.division) p = { ...p, division: dividir(p.moves) };
  const { datos: [d], dec } = await analizar([p], usuario, eq, avance, senal, cada); etiquetar(dec);
  const js = d.jugadas, yo = d.color, { sin, ...base } = ligera(p, usuario);
  // % de ganar de las blancas en cada posición (la 0 es la inicial).
  const wp = js.map(j => eq.ver(j.antes, RAPIDO)).map((v, i) => v?.length ? r0(js[i].color === 'w' ? victoria(v[0]) : 100 - victoria(v[0])) : null);
  const u = js.at(-1), vu = eq.ver(u.despues, RAPIDO);
  wp.push(d.fin.mate ? (u.color === 'w' ? 100 : 0) : d.fin.tablas ? 50 : vu?.length ? r0(u.color === 'w' ? 100 - victoria(vu[0]) : victoria(vu[0])) : wp.at(-1));
  return { ...base, m: js.map(j => j.san).join(' '), wp,
    ph: js.slice(0, 24).filter(j => j.color === yo).map(j => huella(epd(j.antes))), nr: +conRival(p, cada),
    err: dec.filter(x => x.error).map(x => ({ i: x.i, mio: +x.mio, a: r0(x.antes), d: r0(x.despues), id: x.causa.id, ...(x.causa.pieza && { p: x.causa.pieza }), ...(x.causa.casilla && { c: x.causa.casilla }), ...(x.causa.dato && { n: x.causa.dato }),
      x: x.pierde, g: x.gana, f: x.ctx.find(c => c.startsWith('fase:')).slice(5), ...(x.reloj != null && { rl: r0(x.reloj), gs: r0(x.gasto * 10) / 10 }), mv: x.mejor.pv.slice(0, 10).join(' '), mc: (x.castigo?.pv ?? []).slice(0, 10).join(' ') })) };
}

// Reproduce una partida guardada. Se recuerda la última para no repetir trabajo al moverse por ella.
const rec = new Map();
export function jugadasDe(f) {
  if (rec.has(f.id)) return rec.get(f.id);
  const g = cargar(f.fen0 ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const js = f.m ? f.m.split(' ').map(s => { const m = g.move(s); return { san: m.san, uci: m.lan, antes: m.before, despues: m.after, color: m.color, captura: m.captured }; }) : [];
  if (rec.size > 60) rec.delete(rec.keys().next().value); rec.set(f.id, js); return js;
}
export const fenEn = (f, n) => { const js = jugadasDe(f); return n > 0 ? js[n - 1].despues : js[0]?.antes ?? f.fen0; };

// Reconstruye el error completo (líneas y texto) a partir de lo guardado.
export function detalle(f, e) {
  const js = jugadasDe(f), j = js[e.i], mal = jugar(j.despues, e.mc.split(' ').filter(Boolean)), bien = jugar(j.antes, e.mv.split(' ').filter(Boolean));
  const x = { i: e.i, j, previa: js[e.i - 1], causa: { id: e.id, pieza: e.p, casilla: e.c, dato: e.n }, pierde: e.x, gana: e.g, lineaMala: mal.jugadas, lineaBuena: bien.jugadas };
  return { ...x, ...explicar(x), perdida: e.a - e.d };
}

// Lo mismo para una jugada que se acaba de hacer (al practicar o jugar), con lo que diga el motor.
export function juzgarJugada({ antes, despues, uci, san, captura, color, ply, mejor, castigo }) {
  const a = victoria(mejor), d = castigo ? 100 - victoria(castigo) : 50, perdida = mejor?.pv?.[0] === uci ? 0 : Math.max(0, a - d);
  const x = { i: ply, j: { antes, despues, uci, san, captura, color }, mejor, castigo, antes: a, despues: d, perdida, ctx: [] };
  if (perdida >= 4) { x.causa = buscaCausa(x); Object.assign(x, explicar(x)); } else { const m = jugar(despues, castigo?.pv); x.lineaMala = m.jugadas; x.lineaBuena = jugar(antes, mejor?.pv).jugadas; }
  return x;
}
export { ERROR, colorDe };
