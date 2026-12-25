// Lo que la IA puede consultar. Todo sale de Stockfish o de tus partidas; la IA solo lo explica.
import { E, nombres, conControl, deVerdad, todas, elegidas, comparado, recuerda, ficha, cartaId, pendientes, estadoMeta, nombreMeta } from '../estado.js';
import { FAMILIAS } from '../nucleo/consejos.js';
import { cargar, casillas, cambio, cambiaTurno, jugar } from '../nucleo/tablero.js';
import { san, linea, apertura } from '../nucleo/texto.js';
import { victoria } from '../nucleo/uci.js';
import { jugadasDe, fenEn, detalle, epd } from '../nucleo/partida.js';
import { resumen, habilidades, reloj, control, planReloj, erroresDe, evolucion, retrato, familia, fase } from '../nucleo/estadisticas.js';
import { flojas } from '../aperturas.js';
import { NIVELES, nivel } from '../nucleo/nivel.js';
import { VELOCIDADES } from '../nucleo/importar.js';
import { mira } from '../motor.js';
import { notaEval, pliesDe } from '../visor.js';
import { fechaISO } from '../ui.js';

const EN = { C: 'N', A: 'B', T: 'R', D: 'Q', R: 'K' }, r1 = x => x == null ? null : Math.round(x * 10) / 10;
export const aIngles = s => s.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').replace(/^[CATDR](?=[a-hx1-8])/, c => EN[c]).replace(/=([CATD])/, (_, c) => '=' + EN[c]).replace(/[!?]+$/, '');
// Intenta jugar un movimiento escrito en español, en inglés o como «e2e4».
export function intenta(g, s) { s = s.trim().replace(/^\d+\s*(\.+|…)\s*/, ''); for (const q of [aIngles(s), s]) try { return g.move(q); } catch { /* prueba la otra notación */ } if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s)) try { return g.move({ from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] }); } catch { /* ilegal */ } return null; }
export const trocea = s => (Array.isArray(s) ? s : String(s ?? '').replace(/\d+\s*(\.+|…)\s*/g, ' ').split(/[\s,]+/)).map(x => String(x).trim()).filter(Boolean);

// Memoria de una pregunta: posiciones vistas y jugadas que ha mirado el motor. Sirve para comprobar después la respuesta.
export class Vistas {
  constructor(bases = []) { this.pos = new Map(); this.ok = new Set(); this.origen = new Map(); this.tarjetas = []; bases.forEach(f => this.ver(f)); }
  ver(fen) { this.pos.delete(fen); this.pos.set(fen, pliesDe(fen)); }
  linea(js) { for (const j of js) { this.pos.has(j.before ?? j.antes) || this.pos.set(j.before ?? j.antes, pliesDe(j.before ?? j.antes)); this.ok.add(epd(j.before ?? j.antes) + '|' + (j.lan ?? j.uci)); } }
  // De qué partida sale cada posición, para llevar allí el tablero al tocar una jugada.
  de(f, n, js) { for (const j of js) this.origen.set(epd(j.before ?? j.antes), [f.id, n]); }
}

const NOM = { k: 'rey', q: 'dama', r: 'torre', b: 'alfil', n: 'caballo', p: 'peón' }, ORDEN = 'kqrbnp';
export function describe(fen) {
  const c = Object.entries(casillas(fen)), de = col => c.filter(([, p]) => p.color === col).sort((a, b) => ORDEN.indexOf(a[1].tipo) - ORDEN.indexOf(b[1].tipo)).map(([q, p]) => `${NOM[p.tipo]} ${q}`).join(', '), g = cargar(fen);
  const regaladas = col => { const f = fen.split(' ')[1] === col ? (g.inCheck() ? null : cambiaTurno(fen)) : fen; return f && cargar(f) ? c.filter(([q, p]) => p.color === col && p.tipo !== 'k' && cambio(f, q) > 0).map(([q, p]) => `${NOM[p.tipo]} ${q}`) : []; };
  return { blancas: de('w'), negras: de('b'), mueven: g.turn() === 'w' ? 'blancas' : 'negras', jaque: g.inCheck(), capturables_con_ganancia: { de_blancas: regaladas('w'), de_negras: regaladas('b') } };
}
// % de ganar visto desde un bando.
const pct = (l, turno, yo) => Math.round(turno === yo ? victoria(l) : 100 - victoria(l));
export async function estudio(fen, { yo = 'w', probar = [], lineas = 3, vistas, senal } = {}) {
  const g = cargar(fen); if (!g) throw new Error('Posición no válida.'); vistas?.ver(fen); const p = pliesDe(fen), out = { posicion: describe(fen), numero_de_jugada: (p >> 1) + 1 };
  if (g.isGameOver()) return { ...out, fin: g.isCheckmate() ? 'jaque mate' : 'tablas' };
  const v = await mira(fen, { lineas, nodos: 700000, senal }), t = g.turn(), corto = l => { const js = jugar(fen, l.pv, 7); vistas?.linea(js.jugadas); return { jugada: san(js.jugadas[0].san), variante: linea(js.jugadas, p, 7), valoracion_blancas: notaEval(l, t), prob_ganar_usuario: pct(l, t, yo), material: js.delta }; };
  out.mejores = v.map(corto);
  if (probar.length) { out.probadas = []; for (const s of probar.slice(0, 5)) { const q = cargar(fen), m = intenta(q, s); if (!m) { out.probadas.push({ jugada: s, error: 'no es legal en esta posición' }); continue; }
    vistas?.linea([m]); if (q.isCheckmate()) { out.probadas.push({ jugada: san(m.san), resultado: 'es jaque mate' }); continue; } if (q.isGameOver()) { out.probadas.push({ jugada: san(m.san), resultado: 'tablas' }); continue; }
    const [r] = await mira(m.after, { nodos: 500000, senal }), js = jugar(m.after, r.pv, 6); vistas?.linea(js.jugadas); const antes = pct(v[0], t, yo), des = pct(r, q.turn(), yo);
    out.probadas.push({ jugada: san(m.san), prob_ganar_usuario: des, diferencia_con_la_mejor: v[0].pv[0] === m.lan ? 0 : t === yo ? des - antes : antes - des, respuesta: linea(js.jugadas, p + 1, 6), material_para_quien_responde: js.delta }); } }
  if (!g.inCheck()) { const f = cambiaTurno(fen); if (cargar(f)) { const [a] = await mira(f, { nodos: 150000, senal }), js = jugar(f, a?.pv, 5); if (js.jugadas.length) out.amenaza_si_pasara_el_turno = { jugadas: js.jugadas.map(m => san(m.san)).join(' '), material: js.delta, ...(a.mate > 0 && { mate_en: a.mate }) }; } }
  return out;
}
export const nombreRes = f => f.r === 1 ? 'ganada' : f.r === 0 ? (f.fin === 'outoftime' ? 'perdida por tiempo' : f.fin === 'mate' ? 'perdida por mate' : 'perdida') : 'tablas';
const turnoDe = i => i % 2 ? 'negras' : 'blancas', breve = f => ({ id: f.id, fecha: fechaISO(f.t), rival: f.riv, elo_rival: f.er, color: f.c === 'w' ? 'blancas' : 'negras', resultado: nombreRes(f), ritmo: VELOCIDADES[f.v] ?? f.v, apertura: apertura(f.ap), jugadas: Math.ceil(jugadasDe(f).length / 2), errores: f.err.filter(e => e.mio).length, ...(f.sin && { sin_analizar: true }), peor_error: Math.max(0, ...f.err.filter(e => e.mio).map(e => e.a - e.d)) });
const fila = (x, vistas) => { const d = detalle(x.f, x.e); if (vistas) { vistas.ver(d.j.antes); const js = [{ antes: d.j.antes, uci: d.j.uci }, ...d.lineaMala, ...d.lineaBuena]; vistas.linea(js); vistas.de(x.f, x.e.i, js); }
  return { partida: x.f.id, rival: x.f.riv, fecha: fechaISO(x.f.t), numero: (x.e.i >> 1) + 1, turno: turnoDe(x.e.i), jugada: san(d.j.san), que_paso: d.mal, mejor: d.bien, tipo: familia(x.fam)?.titulo, coste: x.coste, fase: x.e.f, ...(x.e.rl != null && { reloj_antes: x.e.rl, segundos_pensados: x.e.gs }), carta: cartaId(x.f, x.e) }; };
const tabla = s => s.familias.filter(x => x.n).map(x => ({ tipo: x.id, nombre: familia(x.id).titulo, veces: x.n, partidas: x.partidas, puntos_por_partida: r1(x.coste), por_100_jugadas: r1(x.por100), rivales_por_100: r1(x.por100Rival), con_30s_o_mas: x.conTiempo }));
export function comparacion({ ultimas, dias, ritmo } = {}) {
  const { ahora, antes, c } = comparado({ ultimas, ritmo, ...(dias && { desde: Math.floor(Date.now() / 6e5) * 6e5 - dias * 864e5 }) }), ra = reloj(ahora), rb = reloj(antes), j20 = r => r.curva.find(x => x.jugada === 20)?.yo ?? null;
  return { ahora, antes, c, dato: { recientes: { partidas: ahora.length, desde: ahora.length ? fechaISO(ahora.at(-1).t) : null, hasta: ahora.length ? fechaISO(ahora[0].t) : null, ganadas: c.ahora.gana, perdidas: c.ahora.pierde, perdidas_por_tiempo: c.ahora.porTiempo, errores_por_100: r1(c.ahora.por100), reloj_en_jugada_20: j20(ra) }, anteriores: { partidas: antes.length, ganadas: c.antes.gana, perdidas: c.antes.pierde, perdidas_por_tiempo: c.antes.porTiempo, errores_por_100: r1(c.antes.por100), reloj_en_jugada_20: j20(rb) },
    cambio_total: c.total, por_tipo: c.familias.map(x => ({ tipo: x.id, nombre: familia(x.id).titulo, veces_ahora: x.n, por_100_ahora: r1(x.por100), por_100_antes: r1(x.antes), cambio: x.cambio })), nota: '«igual» significa que la diferencia puede ser casualidad con estas partidas.' } };
}
export const vistaGeneral = () => recuerda('general', general1);
function general1() {
  const l = deVerdad(), t = todas(), s = resumen(l), err = erroresDe(l), rj = reloj(t), ev = evolucion(t, l), nv = E.nivel, h20 = rj.curva.find(x => x.jugada === 20);
  return { usuario: nombres().join(', '), partidas_en_total: t.length, partidas_analizadas: l.length, desde: l.length ? fechaISO(l.at(-1).t) : null, hasta: l.length ? fechaISO(l[0].t) : null, elo_actual: t[0]?.ey ?? null, nivel: { nombre: NIVELES.find(x => x.id === nivel()).nombre, ...(nv && { elo: nv.elo, ritmo: VELOCIDADES[nv.ritmo] ?? nv.ritmo }) }, ganadas: s.gana, tablas: s.tablas, perdidas: s.pierde, perdidas_por_tiempo: s.porTiempo, errores_por_100: r1(s.por100), rivales_por_100: r1(s.por100Rival), por_tipo: tabla(s).map(x => ({ ...x, rasgos: retrato(s.familias.find(q => q.id === x.tipo).lista, err) })), ...(ev && { evolucion: { por: ev.paso, elo_en: VELOCIDADES[ev.ritmo] ?? ev.ritmo, tramos: ev.l.map(x => ({ tramo: x.k, partidas: x.partidas, elo: x.elo, errores_por_100: r1(x.por100) })) } }),
    capacidades: habilidades(l).map(x => ({ nombre: x.nombre, nota_50_es_igual_que_rivales: x.nota, tu: r1(x.yo), rivales: r1(x.rival), mide: x.dato })), reloj: { jugada_20: h20 ? { tu: Math.round(h20.yo), rival: Math.round(h20.rival) } : null, ritmo_medido: rj.control ? control(rj.control) : null, propuesta: (({ valor, tope } = {}) => valor ? { segundos_en_jugada_20: valor, tope_por_jugada: tope } : null)(planReloj(rj) ?? undefined), jugadas_largas_por_partida: r1(rj.largas), rivales: r1(rj.largasRival) },
    aperturas_flojas: flojas(l).seguras.slice(0, 6).map(o => ({ color: o.c === 'w' ? 'blancas' : 'negras', camino: linea(o.camino.map(x => ({ san: x })), 0, 30), jugada: san(o.san), veces: o.n, de: o.total, puntos: Math.round(o.puntos), pierde: o.pierde, mejor: linea(jugar(o.fen, o.mejor.split(' ')).jugadas, o.i, 5) })), metas: (E.perfil.metas ?? []).map(m => ({ meta: nombreMeta(m), ...estadoMeta(m) })) };
}

const F = FAMILIAS.map(f => f.id), n = (v, d, min = 1, max = 100) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(max, Math.max(min, Math.round(+v))) : d;
const REF = { partida: { type: 'string', description: 'id de la partida' }, numero: { type: 'integer', description: 'número de jugada' }, turno: { type: 'string', enum: ['blancas', 'negras'], description: 'a quién le toca mover' }, fen: { type: 'string', description: 'solo si no es de una partida' } };
// Herramientas para una pregunta concreta. ctx es la posición que la persona tiene delante (si hay).
export function herramientas(ctx, vistas) {
  const yoDe = f => f?.c ?? ctx?.partida?.c ?? 'w';
  const lugar = i => { if (i.fen) { if (!cargar(i.fen)) throw new Error('FEN no válido'); return { fen: i.fen, f: null }; } const f = i.partida ? ficha(String(i.partida)) : ctx?.partida; if (i.partida && !f) throw new Error(`No hay ninguna partida con id ${i.partida}. Usa buscar_partidas.`);
    if (f && i.numero) { const p = (n(i.numero, 1, 1, 400) - 1) * 2 + (i.turno === 'negras' ? 1 : 0), js = jugadasDe(f); if (p > js.length) throw new Error(`La partida solo tiene ${Math.ceil(js.length / 2)} jugadas.`); return { fen: fenEn(f, p), f, p }; } if (ctx?.fen) return { fen: ctx.fen, f: ctx.partida }; throw new Error('Falta decir la partida y el número de jugada.'); };
  const avanza = (fen, s) => { const g = cargar(fen); for (const x of trocea(s)) if (!intenta(g, x)) throw new Error(`${x} no es legal ahí.`); return g.fen(); };
  return [
    { name: 'analizar_posicion', description: 'Analiza con Stockfish una posición: piezas, mejores jugadas con su variante, qué amenaza el rival y cuánto cambia cada jugada que quieras probar. Sin partida ni fen usa la posición que la persona tiene delante. Úsala antes de afirmar que una jugada es buena o mala.',
      inputSchema: { type: 'object', properties: { ...REF, secuencia: { type: 'string', description: 'jugadas que hacer antes de analizar, p. ej. "Txg5 Rxg5"' }, probar: { type: 'array', items: { type: 'string' }, description: 'hasta 5 jugadas que comparar' } } },
      execute: async (i, x) => { let { fen, f } = lugar(i); const pr = trocea(i.probar);
        // Delante de una jugada ya hecha, «¿y si juego otra?» se refiere a la posición de antes.
        if (pr.length && !i.fen && !i.numero && !i.secuencia && ctx?.partida && !ctx.variante?.length && ctx.n > 0) { const a = fenEn(ctx.partida, ctx.n - 1), va = q => pr.some(s => intenta(cargar(q), s)); if (!va(fen) && va(a)) fen = a; }
        return estudio(i.secuencia ? avanza(fen, i.secuencia) : fen, { yo: yoDe(f), probar: pr, vistas, senal: x?.signal }); } },
    { name: 'buscar_partidas', description: 'Lista partidas de la persona, de la más reciente a la más antigua, con id, rival, resultado, apertura y número de errores.',
      inputSchema: { type: 'object', properties: { ultimas: { type: 'integer' }, dias: { type: 'integer', description: 'solo las de los últimos N días' }, resultado: { type: 'string', enum: ['ganada', 'perdida', 'tablas', 'perdida por tiempo'] }, color: { type: 'string', enum: ['blancas', 'negras'] }, rival: { type: 'string' }, apertura: { type: 'string', description: 'parte del nombre, en español o en inglés' }, limite: { type: 'integer' } } },
      execute: i => { let l = E.fichas; if (i.dias) l = l.filter(f => f.t >= Date.now() - i.dias * 864e5); if (i.ultimas) l = l.slice(0, n(i.ultimas, 25, 1, 500)); if (i.resultado) l = l.filter(f => nombreRes(f).startsWith(i.resultado)); if (i.color) l = l.filter(f => f.c === (i.color === 'blancas' ? 'w' : 'b')); if (i.rival) l = l.filter(f => f.riv.toLowerCase().includes(String(i.rival).toLowerCase())); if (i.apertura) l = l.filter(f => `${f.ap} ${apertura(f.ap)}`.toLowerCase().includes(String(i.apertura).toLowerCase()));
        return { encontradas: l.length, partidas: l.slice(0, n(i.limite, 15, 1, 40)).map(breve) }; } },
    { name: 'ver_partida', description: 'Una partida entera: jugadas, probabilidad de ganar de la persona tras cada una, reloj y sus errores explicados.', inputSchema: { type: 'object', properties: { partida: REF.partida }, required: ['partida'] },
      execute: i => { const f = i.partida ? ficha(String(i.partida)) : ctx?.partida; if (!f) throw new Error('No encuentro esa partida.'); const js = jugadasDe(f); vistas.linea(js); js.forEach((j, k) => vistas.de(f, k, [j])); return { ...breve(f), jugadas_con_datos: js.map((j, k) => `${k % 2 ? '' : (k >> 1) + 1 + '.'}${san(j.san)}(${f.sin ? '' : `${f.c === 'w' ? f.wp[k + 1] : 100 - f.wp[k + 1]}%`}${f.ck?.[k] != null ? ' ' + Math.round(f.ck[k] / 10) + 's' : ''})`).join(' '), errores: f.err.filter(e => e.mio).map(e => fila({ f, e, coste: e.a - e.d, fam: erroresDe([f]).find(q => q.e === e)?.fam }, vistas)) }; } },
    { name: 'buscar_errores', description: 'Errores concretos de la persona ya explicados, del más caro al más barato. Sirve para dar ejemplos reales de un patrón.',
      inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: F }, ultimas: { type: 'integer', description: 'mirar solo las N partidas más recientes' }, dias: { type: 'integer' }, fase: { type: 'string', enum: ['apertura', 'medio', 'final'] }, con_tiempo: { type: 'boolean', description: 'solo con 30 s o más en el reloj' }, limite: { type: 'integer' } } },
      execute: i => { let l = deVerdad(); if (i.dias) l = l.filter(f => f.t >= Date.now() - i.dias * 864e5); if (i.ultimas) l = l.slice(0, n(i.ultimas, 25, 1, 1000)); let e = erroresDe(l); if (F.includes(i.tipo)) e = e.filter(x => x.fam === i.tipo); if (i.fase) e = e.filter(x => x.e.f === i.fase); if (i.con_tiempo) e = e.filter(x => x.e.rl >= 30); e.sort((a, b) => b.coste - a.coste); return { partidas_miradas: l.length, encontrados: e.length, errores: e.slice(0, n(i.limite, 6, 1, 15)).map(x => fila(x, vistas)) }; } },
    { name: 'comparar_periodos', description: 'Compara las partidas recientes con las anteriores: qué errores se repiten, cuáles bajan, resultados y reloj. Úsala para «mis últimas partidas», «esta semana» o «¿sigo repitiendo…?».', inputSchema: { type: 'object', properties: { ultimas: { type: 'integer', description: 'cuántas partidas recientes (25 si no se dice)' }, dias: { type: 'integer', description: 'o las de los últimos N días' } } }, execute: i => comparacion({ ultimas: i.ultimas && n(i.ultimas, 25, 1, 500), dias: i.dias && n(i.dias, 7, 1, 2000) }).dato },
    { name: 'mostrar_tablero', description: 'Lleva el tablero que la persona tiene siempre delante a una posición y, si quieres, a una variante que puede recorrer. Úsalo cada vez que hables de una posición distinta de la que ya está viendo, por ejemplo al poner un ejemplo de otra partida.', inputSchema: { type: 'object', properties: { ...REF, jugadas: { type: 'string', description: 'variante desde esa posición' }, titulo: { type: 'string', description: 'pocas palabras' } }, required: ['titulo'] },
      execute: i => { const { fen, f, p } = lugar(i), g = cargar(fen), u = [], malas = []; for (const s of trocea(i.jugadas)) { const m = intenta(g, s); if (!m) { malas.push(s); break; } u.push(m.lan); } vistas.ver(fen); if (f && p != null) vistas.origen.set(epd(fen), [f.id, p]); const tj = { tipo: 'tablero', fen, u, titulo: String(i.titulo || 'La posición').slice(0, 90), abajo: yoDe(f), ...(f && p != null && { de: [f.id, p] }) }; vistas.tarjetas.push(tj); vistas.alMostrar?.(tj); return malas.length ? `Tablero puesto, pero ${malas[0]} no es legal y la variante se corta ahí.` : 'Tablero puesto.'; } },
    { name: 'crear_practica', description: 'Prepara una serie de ejercicios con posiciones reales de la persona y pone un botón para empezarla.', inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: F }, cartas: { type: 'array', items: { type: 'string' }, description: 'valores «carta» de buscar_errores, si quieres unas concretas' }, cuantas: { type: 'integer' }, titulo: { type: 'string' } } },
      execute: i => { const l = pendientes({ ids: i.cartas?.length ? i.cartas.map(String) : null, familia: F.includes(i.tipo) ? i.tipo : null }).slice(0, n(i.cuantas, 10, 1, 30)); if (!l.length) throw new Error('No hay posiciones que cumplan eso.'); vistas.tarjetas.push({ tipo: 'practica', ids: l.map(x => cartaId(x.f, x.e)), titulo: String(i.titulo ?? familia(i.tipo)?.titulo ?? 'Tus errores').slice(0, 90) }); return `Serie de ${l.length} ejercicios lista.`; } },
    { name: 'proponer_meta', description: 'Propone una meta medible que la app irá siguiendo sola. La persona decide si la acepta. tipo reloj20 = segundos que quedan en la jugada 20 (mínimo); errores = errores por 100 jugadas (máximo); o un tipo de error por 100 jugadas (máximo).', inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: ['reloj20', 'errores', ...F] }, valor: { type: 'number' } }, required: ['tipo', 'valor'] },
      execute: i => { if (!['reloj20', 'errores', ...F].includes(i.tipo) || !(+i.valor > 0)) throw new Error('Meta no válida.'); vistas.tarjetas.push({ tipo: 'meta', meta: conControl({ tipo: i.tipo, valor: r1(+i.valor) }) }); return 'Meta propuesta; la persona verá un botón para aceptarla.'; } },
  ];
}
export { fase, elegidas };
