// Respuestas sin IA: las mismas cuentas y el mismo motor, redactados con frases fijas.
import { QUE_ES, SECCIONES } from '../ayuda.js';
import { cargar, jugar } from '../nucleo/tablero.js';
import { comparacion, vistaGeneral, estudio, nombreRes, intenta } from './herramientas.js';
import { deVerdad, todas, pendientes, cartaId } from '../estado.js';
import { flojas } from '../aperturas.js';
import { retrato } from '../nucleo/estadisticas.js';
import { familia, erroresDe, deCausa, reloj, control, planReloj } from '../nucleo/estadisticas.js';
import { detalle } from '../nucleo/partida.js';
import { san, linea } from '../nucleo/texto.js';
import { pliesDe } from '../visor.js';
import { num, cuantos } from '../ui.js';
const rasgos = id => { const e = erroresDe(deVerdad()), r = retrato(e.filter(x => x.fam === id), e).slice(0, 2); return r.length ? r.join(' ') + ' ' : ''; };
const tit = id => `«${familia(id).titulo}»`;
export function sobreErrores(q = {}) {
  const { ahora, c } = comparacion(q); if (!ahora.length) return { texto: 'Aún no hay partidas analizadas en ese tramo. Importa las últimas y te lo cuento.' };
  const l = c.familias.filter(x => x.n), a = l[0], sube = l.filter(x => x.cambio === 'más'), baja = c.familias.filter(x => x.cambio === 'menos'), p = [`En tus últimas ${cuantos(ahora.length, 'partida')} cometes ${num(c.ahora.por100, 1)} errores por cada 100 jugadas; antes, ${num(c.antes.por100, 1)}.${c.total === 'igual' ? ' La diferencia puede ser casualidad.' : c.total === 'menos' ? ' Es una mejora real.' : c.total === 'más' ? ' Has empeorado un poco.' : ''}`];
  if (a) p.push(`Lo que más puntos te cuesta ahora: **${familia(a.id).titulo.toLowerCase()}**. Ha pasado ${cuantos(a.n, 'vez', 'veces')} en ${cuantos(a.partidas, 'partida')}. ${rasgos(a.id)}${familia(a.id).haz}`);
  if (sube.length) p.push(`Va a más: ${sube.map(x => tit(x.id)).join(', ')}.`); if (baja.length) p.push(`Va a menos: ${baja.map(x => tit(x.id)).join(', ')}.`);
  if (c.ahora.porTiempo) p.push(`${num(c.ahora.porTiempo)} de tus ${num(c.ahora.pierde)} derrotas recientes fueron por tiempo.`);
  const t = []; if (a) { const e = a.lista.sort((x, y) => y.coste - x.coste)[0], d = detalle(e.f, e.e); p.push(`Un ejemplo, contra ${e.f.riv}: ${d.mal} ${d.bien}`); t.push({ tipo: 'tablero', fen: d.j.antes, u: [d.j.uci, ...d.lineaMala.map(m => m.lan)], titulo: `Contra ${e.f.riv}`, abajo: e.f.c, de: [e.f.id, e.e.i] }, { tipo: 'practica', ids: pendientes({ familia: a.id }).slice(0, 10).map(x => cartaId(x.f, x.e)), titulo: familia(a.id).titulo }); }
  return { texto: p.join('\n\n'), tarjetas: t };
}
export function sobreMejorar() {
  const g = vistaGeneral(); if (!g.partidas_analizadas) return { texto: 'Primero necesito partidas tuyas. Importa las últimas y te digo por dónde empezar.' }; const a = [...g.por_tipo].filter(x => x.tipo !== 'plan').sort((x, y) => y.puntos_por_partida - x.puntos_por_partida)[0], r = planReloj(reloj(deVerdad())), p = [], t = [];
  if (r) { p.push(`**Primero, el reloj.** Llegas a la jugada 20 con ${r.tu} segundos y tus rivales con ${r.rival}. ${num(g.perdidas_por_tiempo)} de tus ${num(g.perdidas)} derrotas son por tiempo. Ponte un tope de ${num(r.tope)} segundos por jugada hasta la 20.`); t.push({ tipo: 'meta', meta: { tipo: 'reloj20', valor: r.valor, b: r.b, inc: r.inc } }); }
  if (a) { p.push(`**${p.length ? 'Después' : 'Primero'}, ${a.nombre.toLowerCase()}.** Te ha pasado ${cuantos(a.veces, 'vez', 'veces')} en ${num(a.partidas)} partidas. ${rasgos(a.tipo)}${familia(a.tipo).haz}`); t.push({ tipo: 'practica', ids: pendientes({ familia: a.tipo }).slice(0, 10).map(x => cartaId(x.f, x.e)), titulo: a.nombre }, { tipo: 'ir', cual: 'problemas' }); }
  return { texto: p.join('\n\n'), tarjetas: t };
}
export function sobreAperturas() { const { seguras, quedan } = flojas(deVerdad()), l = seguras.slice(0, 3); return { texto: l.length ? 'Estas jugadas las repites y el motor, mirándolas con calma, las ve flojas:\n\n' + l.map(o => `- Con ${o.c === 'w' ? 'blancas' : 'negras'}, tras ${linea(o.camino.map(s => ({ san: s })), 0, 30)}, juegas ${san(o.san)} (${o.n} de ${o.total} veces): pierde unos ${num(o.pierde)} puntos de probabilidad de ganar. Mejor ${linea(jugar(o.fen, o.mejor.split(' ')).jugadas, o.i, 5)}.`).join('\n') : quedan ? 'Todavía estoy comprobando tus aperturas. Abre Patrones y espera un poco: salen allí según las voy mirando.' : 'No veo ninguna jugada floja que repitas en la apertura.', tarjetas: [...l.map(o => ({ tipo: 'tablero', fen: o.fen, u: [o.uci], titulo: `Tu jugada habitual: ${san(o.san)}`, abajo: o.c })), { tipo: 'ir', cual: 'repertorio' }] }; }
export function sobreReloj() { const rj = reloj(todas()), r = planReloj(rj), a = rj.curva.find(c => c.jugada === 20); if (!a) return { texto: 'Tus partidas no traen los relojes, así que no puedo mirar tu tiempo.' }; const l = todas(), pi = l.filter(f => f.r === 0), pt = pi.filter(f => f.fin === 'outoftime').length;
  return { texto: [`En tus partidas ${control(rj.control)} llegas a la jugada 20 con ${num(a.yo)} segundos; tus rivales, con ${num(a.rival)}. Haces ${num(rj.largas, 1)} jugadas largas por partida y ellos ${num(rj.largasRival, 1)}.`, `${num(pt)} de tus ${num(pi.length)} derrotas (${num(100 * pt / Math.max(1, pi.length))} %) son por tiempo.${rj.ganando.length ? ` En ${num(rj.ganando.length)} de ellas ibas claramente mejor.` : ''}`, r ? `Prueba a no pasar de ${num(r.tope)} segundos por jugada hasta la 20 y mira si llegas con ${num(r.valor)}.` : 'No vas peor de tiempo que tus rivales: ahí no está el problema.'].join('\n\n'), tarjetas: [...(rj.ganando.length ? [{ tipo: 'ir', cual: 'remate' }] : []), ...(r ? [{ tipo: 'meta', meta: { tipo: 'reloj20', valor: r.valor, b: r.b, inc: r.inc } }] : [])] }; }
export async function sobrePosicion(ctx, vistas, senal) {
  const f = ctx.partida, e = ctx.error ?? f?.err.find(x => x.i === ctx.n - 1);
  if (e && !ctx.variante?.length) { const d = detalle(f, e), rep = e.mio ? erroresDe(deVerdad()).filter(x => x.fam === deCausa[e.id]?.id) : []; vistas.linea([...d.lineaMala, ...d.lineaBuena]); vistas.ver(d.j.antes); return { texto: [`${d.mal} ${d.bien}`, `Tu probabilidad de ganar pasa del ${num(e.mio ? e.a : 100 - e.a)} % al ${num(e.mio ? e.d : 100 - e.d)} %.`, rep.length > 1 ? `Es de los que repites: ${tit(rep[0].fam)} te ha pasado ${cuantos(rep.length, 'vez', 'veces')} en ${num(new Set(rep.map(x => x.f.id)).size)} partidas. ${rasgos(rep[0].fam)}` : ''].filter(Boolean).join('\n\n') }; }
  const s = await estudio(ctx.fen, { yo: f?.c ?? ctx.yo ?? 'w', vistas, senal }); if (s.fin) return { texto: `La partida ha terminado: ${s.fin}.` }; const [a, b] = s.mejores, am = s.amenaza_si_pasara_el_turno;
  return { texto: [`Mueven ${s.posicion.mueven}. Lo mejor es ${a.variante}.`, b && `La alternativa es ${b.variante}.`, am && (am.material > 1 || am.mate_en) ? `Ojo a la amenaza del otro bando: ${am.jugadas}${am.mate_en ? `, mate en ${am.mate_en}` : ''}.` : '', `Tu probabilidad de ganar aquí es del ${a.prob_ganar_usuario} %.`].filter(Boolean).join('\n\n') };
}
// «¿Y si juego Txd8?»: compara esa jugada con la mejor, en la posición que se está viendo o justo antes de tu error.
async function sobreJugada(js, ctx, vistas, senal) {
  const f = ctx.partida, yo = f?.c ?? ctx.yo ?? 'w', e = ctx.variante?.length ? null : ctx.error ?? f?.err.find(x => x.i === ctx.n - 1), bases = [e && detalle(f, e).j.antes, ctx.fen].filter(Boolean);
  const fen = bases.find(b => js.some(s => intenta(cargar(b), s))); if (!fen) return { texto: `${js.join(', ')} no se puede jugar en esta posición.` };
  const s = await estudio(fen, { yo, probar: js.filter(x => intenta(cargar(fen), x)), vistas, senal }), a = s.mejores[0]; vistas.ver(fen);
  return { texto: [...s.probadas.map(x => x.resultado ? `**${x.jugada}** ${x.resultado}.` : `**${x.jugada}** ${x.diferencia_con_la_mejor === 0 ? 'es la mejor' : Math.abs(x.diferencia_con_la_mejor) < 5 ? 'está bien, casi tan buena como la mejor' : Math.abs(x.diferencia_con_la_mejor) < 10 ? 'es algo floja' : 'es un error'}: tu probabilidad de ganar quedaría en el ${num(x.prob_ganar_usuario)} %. Lo que seguiría: ${x.respuesta}.`), s.probadas.some(x => x.diferencia_con_la_mejor) ? `Lo mejor era ${a.variante}, con un ${num(a.prob_ganar_usuario)} %.` : ''].filter(Boolean).join('\n\n') };
}
// Preguntas sobre la propia app: contesta con los mismos textos de la ayuda.
const sobreLaApp = q => ({ texto: `${/import|anad/.test(q) ? SECCIONES[1].haz[0][1] : `${QUE_ES}\n\n${SECCIONES.map(s => `- **${s.t}**: ${s.que}`).join('\n')}`}\n\nLa guía completa está en el botón **?** de arriba.` });
export async function sinIA(texto, ctx, vistas, senal) {
  const js = ctx?.fen ? [...texto.matchAll(/(?<![\p{L}\d])(?:[O0]-[O0](?:-[O0])?|[CATDR][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8])(?:=[CATD])?(?![\p{L}\d])/gu)].map(m => m[0]).slice(0, 3) : []; if (js.length) return sobreJugada(js, ctx, vistas, senal);
  const q = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), dias = q.match(/(\d+) dias/)?.[1] ?? (/semana/.test(q) ? 7 : /\bmes\b/.test(q) ? 30 : null), ult = q.match(/ultim\w* (\d+)/)?.[1];
  if (/(como (funciona|se usa|uso)|que (puedo|se puede) hacer (aqui|con|en) |que puedes hacer|para que sirve|ayuda con la app|instal|import|anad\w* partidas)/.test(q)) return sobreLaApp(q);
  if (/repito este/.test(q) && ctx?.partida) { const e = ctx.partida.err.find(x => x.i === ctx.n - 1), fam = deCausa[e?.id]; if (fam) { const l = erroresDe(deVerdad()).filter(x => x.fam === fam.id), o = l.filter(x => x.e !== e).sort((a, b) => b.f.t - a.f.t)[0]; return { texto: `Sí: es del tipo ${tit(fam.id)}, y te ha pasado ${cuantos(l.length, 'vez', 'veces')} en ${cuantos(new Set(l.map(x => x.f.id)).size, 'partida')}. ${rasgos(fam.id)}${fam.haz}`, tarjetas: [...(o ? [{ tipo: 'tablero', fen: detalle(o.f, o.e).j.antes, u: [detalle(o.f, o.e).j.uci], titulo: `Otra vez, contra ${o.f.riv}`, abajo: o.f.c, de: [o.f.id, o.e.i] }] : []), { tipo: 'practica', ids: pendientes({ familia: fam.id }).slice(0, 10).map(x => cartaId(x.f, x.e)), titulo: fam.titulo }] }; } }
  if (/(maestro|magistral|repertorio)/.test(q)) return { texto: 'En «Tu repertorio» comparo tus aperturas con lo que juegan los maestros, jugada a jugada. En «Adivina la jugada» te sientas en el lado del maestro y propones cada jugada antes de verla.', tarjetas: [{ tipo: 'ir', cual: 'repertorio' }, { tipo: 'ir', cual: 'adivina' }] };
  if (/(problema|tactica|puzzle)/.test(q)) return { texto: 'Tengo problemas de partidas reales, elegidos por lo que más te cuesta y ajustados a tu nivel.', tarjetas: [{ tipo: 'ir', cual: 'problemas' }] };
  if (/reloj|tiempo|segundos/.test(q) && !/esta (jugada|posicion)/.test(q)) return sobreReloj();
  const deTodo = /(repit|mis (ultim|partid)|patron|mejoro|por donde emp|apertura)/.test(q);
  if (ctx?.fen && !deTodo && /(por que|que hice|que tendria|mejor jugada|esta jugada|esta posicion|amenaza|plan|que juego)/.test(q)) return sobrePosicion(ctx, vistas, senal);
  if (/(apertura|defensa|siciliana|escandinava)/.test(q)) return sobreAperturas(); if (/(mejor(o|ar)|entren|plan|empiezo)/.test(q)) return sobreMejorar(); if (/(error|repit|ultim|semana|partidas|patron|fall)/.test(q)) return sobreErrores({ dias: dias && +dias, ultimas: ult && +ult }); if (ctx?.fen) return sobrePosicion(ctx, vistas, senal);
  return { texto: 'Para conversar libremente necesito la IA, que ahora no está conectada. Sin ella puedo contarte qué errores repites, por dónde empezar a mejorar, qué falla en tus aperturas o qué pasa en una posición.' };
}
export { nombreRes, pliesDe };
