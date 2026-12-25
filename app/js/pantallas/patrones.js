import { h, cambia, boton, num, cuantos, icono } from '../ui.js';
import { E, oye, elegidas, elegidasTodas, pendientes, cartaId, comparado, recuerda } from '../estado.js';
import { resumen, habilidades, reloj, control, familia, evolucion, retrato, erroresDe } from '../nucleo/estadisticas.js';
import { linea, san } from '../nucleo/texto.js';
import { jugar } from '../nucleo/tablero.js';
import { VELOCIDADES } from '../nucleo/importar.js';
import { flojas, repasa } from '../aperturas.js';
import { cab, filtros, ejemplo, leyenda } from './comun.js';
import { pares, relojes, serie } from '../graficas.js';
import { Tablero } from '../tablero.js';
import { verVariante } from '../charla.js';
import { pide } from './hoy.js';
const clave = () => `${E.filtro.cuantas}|${E.filtro.ritmo}`, cuentas = fs => recuerda('patrones' + clave(), () => ({ s: resumen(fs), hab: habilidades(fs), rj: reloj(elegidasTodas()), ev: evolucion(elegidasTodas(), fs) }));
const CADA = { año: 'Un punto por año', trimestre: 'Un punto por trimestre', mes: 'Un punto por mes' };
// Aperturas flojas: se enseñan solo las que el motor ha confirmado mirándolas con calma, y van saliendo según las comprueba.
function aperturas(fs, tabs) {
  const caja = h('div'), est = h('p.tenue', { role: 'status' }), ctl = new AbortController(); let ya = '';
  const pinta = () => { const { seguras, quedan } = flojas(fs), l = seguras.slice(0, 6), k = l.map(o => o.id).join(); est.textContent = quedan ? `Comprobando con calma ${quedan === 1 ? 'una jugada' : `${num(quedan)} jugadas`} que repites…` : l.length ? '' : 'No repites ninguna jugada floja al menos tres veces en estas partidas.'; if (k === ya) return; ya = k;
    cambia(caja, h('div.habitos', l.map(o => { const m = h('div.mini'), n = h('button.habito', { type: 'button', onclick: () => verVariante(o.fen, [o.uci], 1, o.c, `${o.c === 'w' ? 'Blancas' : 'Negras'}: ${san(o.san)}`).verMotor(true) }, m, h('span', h('b', `Juegas ${linea([{ san: o.san }], o.i)}`), h('small', linea(o.camino.map(x => ({ san: x })), 0, 40)), h('span', `${num(o.n)} de ${num(o.total)} veces, ${num(o.puntos)} % de puntos. Pierde ${num(o.pierde)} puntos de probabilidad de ganar.`), h('span', 'Mejor ', h('b', linea(jugar(o.fen, o.mejor.split(' ')).jugadas, o.i, 4)))));
      requestAnimationFrame(() => { if (!m.isConnected) return; const b = new Tablero(m, { blancasAbajo: o.c === 'w', coordenadas: false }); b.pon(o.fen, { animado: false, flechas: [{ u: o.uci, t: 'mal' }, { u: o.mejor.split(' ')[0], t: 'bien' }] }); tabs.push(b); }); return n; }))); };
  pinta(); repasa(fs, ctl.signal, pinta); return { nodo: h('section', h('h2', 'Aperturas donde repites una jugada floja'), est, caja, h('div.fila', h('a.boton', { href: '#repertorio' }, icono('libro', 20), 'Tu repertorio y los maestros'))), para: () => ctl.abort() };
}
export function patrones(host) {
  const tabs = []; let ap; const pinta = () => {
    tabs.splice(0).forEach(t => t.soltar()); ap?.para(); ap = null; const fs = elegidas(), tot = elegidasTodas(); const cabeza = cab('Tus patrones', 'Ordenados por lo que te cuestan. Un error cuenta cuando pierdes 10 puntos o más de probabilidad de ganar.', filtros(pinta));
    if (!fs.length) { cambia(host, h('div.in.pag', cabeza, h('p', tot.length ? 'El motor aún no ha llegado a esas partidas.' : E.fichas.length ? 'No hay partidas con ese filtro.' : 'Importa partidas para ver tus patrones.'))); return; }
    const { s, hab, rj, ev } = cuentas(fs), ord = s.familias.filter(x => x.n); ap = aperturas(fs, tabs); const rit = ev && (VELOCIDADES[ev.ritmo] ?? ev.ritmo).toLowerCase(), g = ev && [serie(ev.l, ev.paso, { clave: 'elo', titulo: `Tu ELO en ${rit}`, nota: x => `en ${dice(x.k, ev.paso)}, con ${cuantos(x.partidas, 'partida')}` }), serie(ev.l, ev.paso, { clave: 'por100', dec: 1, titulo: 'Errores por cada 100 jugadas', nota: x => `en ${dice(x.k, ev.paso)}, en ${cuantos(x.analizadas, 'partida analizada', 'partidas analizadas')}` })].filter(Boolean);
    cambia(host, h('div.in.pag', cabeza, h('div.cifras', h('div', h('b', num(s.partidas)), h('span', tot.length > s.partidas ? `partidas analizadas de ${num(tot.length)}` : 'partidas analizadas')), h('div', h('b', num(s.por100, 1)), h('span', `errores por 100 jugadas${s.por100Rival ? `; tus rivales, ${num(s.por100Rival, 1)}` : ''}`)), h('div', h('b', s.pierde ? `${num(100 * s.porTiempo / s.pierde)} %` : '–'), h('span', 'de tus derrotas, por tiempo'))),
      h('section', h('h2', 'Los errores que repites'), h('p.tenue', 'La barra es lo que te cuesta cada uno, en puntos de probabilidad de ganar por partida.'), h('div.orden', ord.map(x => h('a.pat', { href: `#patron-${x.id}` }, h('span', h('b', familia(x.id).titulo), h('small', `${cuantos(x.n, 'vez', 'veces')} en ${cuantos(x.partidas, 'partida')}. ${num(x.conTiempo)} con más de 30 s en el reloj.`)), h('span.peso', h('i', { style: { width: `${100 * x.coste / ord[0].coste}%` } }), h('em', num(x.coste, 1))))))),
      g?.length > 0 && h('section', h('h2', 'Tu evolución'), h('p.tenue', `${CADA[ev.paso]}.`), h('div.dos.series', g)),
      h('section', h('h2', 'Seis capacidades'), h('p.tenue', 'Tu nota frente a tus rivales de esas mismas partidas: 50 es igual que ellos; más es mejor.'), h('div.seis', hab.map(x => h('div.cap' + (x.nota == null ? '.nada' : x.nota < 47 ? '.floja' : ''), h('b', x.nota ?? '–'), h('span', h('strong', x.nombre), h('small', x.nota == null ? 'Faltan partidas' : `Tú ${num(x.yo, 1)}, ellos ${num(x.rival, 1)}: ${x.dato}`)), h('i.eje', x.nota != null && h('i', { style: { left: `${x.nota}%` } }))))) ),
      rj.curva.length > 5 && h('section', h('h2', 'Tu reloj'), h('p.tenue', `Segundos que quedan en cada jugada, en tus partidas ${control(rj.control)}. Haces ${num(rj.largas, 1)} jugadas largas por partida; tus rivales, ${num(rj.largasRival, 1)}.`), h('p.cla', h('i.yo'), 'Tú', h('i.ri'), 'Tus rivales'), relojes(rj.curva, rj.control.b), boton('¿Qué hago con el reloj?', () => pide('¿Qué me pasa con el reloj y cómo lo arreglo?'), 'peq', 'analizar')),
      ap.nodo));
  };
  pinta(); const o = oye('fichas', pinta); return () => { o(); ap?.para(); tabs.forEach(t => t.soltar()); };
}
const dice = (k, paso) => paso === 'año' ? k : paso === 'trimestre' ? `el ${k.slice(5)}.º trimestre de ${k.slice(0, 4)}` : new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(+k.slice(0, 4), +k.slice(5) - 1, 1));
export function patron(host, [id]) {
  const fam = familia(id); if (!fam) { location.hash = '#patrones'; return; } const tabs = []; let tope = 6;
  const pinta = () => { tabs.splice(0).forEach(t => t.soltar()); const fs = elegidas(), x = cuentas(fs).s.familias.find(q => q.id === id), t = comparado(), c = t.c.familias.find(q => q.id === id), l = x.lista.sort((a, b) => b.coste - a.coste), rasgos = retrato(l, erroresDe(fs));
    cambia(host, h('div.in.pag', h('a.vuelve', { href: '#patrones' }, icono('atras', 18), 'Patrones'), cab(fam.titulo, fam.que, filtros(pinta)), h('p.haz', h('b', 'Qué hacer. '), fam.haz), h('div.fila', h('a.boton.fuerte', { href: `#entrenar-${id}` }, icono('entrenar', 20), 'Practicarlo'), boton('Hablarlo', () => pide(`Explícame con ejemplos míos el patrón «${fam.titulo}»: ¿por qué me pasa y cómo lo evito?`, l[0]), '', 'analizar')),
      h('div.dos', h('section', h('h2', 'Cuánto te pasa'), pares([{ t: 'Por cada 100 jugadas', a: x.por100, b: x.por100Rival }]), h('p', `${cuantos(x.n, 'vez', 'veces')} en ${cuantos(x.partidas, 'partida')}. ${x.n ? `${num(x.conTiempo)} con más de 30 segundos en el reloj.` : ''}`)), h('section', h('h2', 'Últimamente'), pares([{ t: 'Por cada 100 jugadas', a: c.por100, b: c.antes }], { a: `Tus últimas ${num(t.ahora.length)}`, b: `Las ${num(t.antes.length)} de antes` }), h('p', c.cambio === 'menos' ? 'Está bajando de verdad.' : c.cambio === 'más' ? 'Está subiendo.' : 'La diferencia puede ser casualidad.'))),
      rasgos.length > 0 && h('section', h('h2', 'Qué tienen en común'), h('ul.rasgos', rasgos.map(r => h('li', r)))),
      h('section', h('h2', 'Los que más te han costado'), leyenda(), h('div.ejemplos', l.slice(0, tope).map(q => ejemplo(q, tabs))), l.length > tope && h('div.fila', boton(`Ver más (${num(l.length - tope)})`, () => { tope += 9; const y = scrollY; pinta(); scrollTo(0, y); })))));
  };
  pinta(); return () => tabs.forEach(t => t.soltar());
}
export { pendientes, cartaId };
