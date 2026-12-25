import { h, cambia, boton, num, cuantos, icono } from '../ui.js';
import { E, oye, elegidas, pendientes, cartaId, tramos } from '../estado.js';
import { resumen, habilidades, habitos, reloj, control, familia, comparar } from '../nucleo/estadisticas.js';
import { linea, san } from '../nucleo/texto.js';
import { cab, filtros, ejemplo, leyenda } from './comun.js';
import { pares, relojes } from '../graficas.js';
import { Tablero } from '../tablero.js';
import { verVariante } from '../charla.js';
import { pide } from './hoy.js';
export function patrones(host) {
  const tabs = []; const pinta = () => {
    tabs.splice(0).forEach(t => t.soltar()); const fs = elegidas(); const cabeza = cab('Tus patrones', 'Ordenados por lo que te cuestan. Un error cuenta cuando pierdes 10 puntos o más de probabilidad de ganar.', filtros(pinta));
    if (!fs.length) { cambia(host, h('div.in.pag', cabeza, h('p', E.fichas.length ? 'No hay partidas con ese filtro.' : 'Importa partidas para ver tus patrones.'))); return; }
    const s = resumen(fs), hab = habilidades(fs), hb = habitos(fs).slice(0, 6), rj = reloj(fs), ord = s.familias.filter(x => x.n);
    cambia(host, h('div.in.pag', cabeza, h('div.cifras', h('div', h('b', num(s.partidas)), h('span', 'partidas')), h('div', h('b', num(s.por100, 1)), h('span', `errores por 100 jugadas${s.por100Rival ? `; tus rivales, ${num(s.por100Rival, 1)}` : ''}`)), h('div', h('b', s.pierde ? `${num(100 * s.porTiempo / s.pierde)} %` : '–'), h('span', 'de tus derrotas, por tiempo'))),
      h('section', h('h2', 'Los errores que repites'), h('p.tenue', 'La barra es lo que te cuesta cada uno, en puntos de probabilidad de ganar por partida.'), h('div.orden', ord.map(x => h('a.pat', { href: `#patron-${x.id}` }, h('span', h('b', familia(x.id).titulo), h('small', `${cuantos(x.n, 'vez', 'veces')} en ${cuantos(x.partidas, 'partida')}. ${num(x.conTiempo)} con más de 30 s en el reloj.`)), h('span.peso', h('i', { style: { width: `${100 * x.coste / ord[0].coste}%` } }), h('em', num(x.coste, 1))))))),
      h('section', h('h2', 'Seis capacidades'), h('p.tenue', 'Tu nota frente a tus rivales de esas mismas partidas: 50 es igual que ellos; más es mejor.'), h('div.seis', hab.map(x => h('div.cap' + (x.nota == null ? '.nada' : x.nota < 47 ? '.floja' : ''), h('b', x.nota ?? '–'), h('span', h('strong', x.nombre), h('small', x.nota == null ? 'Faltan partidas' : `Tú ${num(x.yo, 1)}, ellos ${num(x.rival, 1)}: ${x.dato}`)), h('i.eje', x.nota != null && h('i', { style: { left: `${x.nota}%` } }))))) ),
      rj.curva.length > 5 && h('section', h('h2', 'Tu reloj'), h('p.tenue', `Segundos que quedan en cada jugada, en tus partidas ${control(rj.control)}. Haces ${num(rj.largas, 1)} jugadas largas por partida; tus rivales, ${num(rj.largasRival, 1)}.`), h('p.cla', h('i.yo'), 'Tú', h('i.ri'), 'Tus rivales'), relojes(rj.curva, rj.control.b), boton('¿Qué hago con el reloj?', () => pide('¿Qué me pasa con el reloj y cómo lo arreglo?'), 'peq', 'preguntar')),
      h('section', h('h2', 'Aperturas donde repites una jugada floja'), hb.length ? h('div.habitos', hb.map(o => { const m = h('div.mini'), n = h('button.habito', { type: 'button', onclick: () => verVariante(o.fen, [o.uci], 1, o.c, `${o.c === 'w' ? 'Blancas' : 'Negras'}: ${san(o.san)}`).verMotor(true) }, m, h('span', h('b', `Juegas ${linea([...o.camino, o.san].map(x => ({ san: x })), 0, 40).split(' ').at(-1)}`), h('small', linea(o.camino.map(x => ({ san: x })), 0, 40)), h('span', `${num(o.n)} de ${num(o.total)} veces, ${num(o.puntos)} % de puntos. Pierde ${num(o.pierde)} puntos de probabilidad de ganar.`))); requestAnimationFrame(() => { if (!m.isConnected) return; const b = new Tablero(m, { blancasAbajo: o.c === 'w', coordenadas: false }); b.pon(o.fen, { animado: false, flechas: [{ u: o.uci, t: 'mal' }] }); tabs.push(b); }); return n; })) : h('p', 'No repites ninguna jugada floja al menos tres veces en estas partidas.'))));
  };
  pinta(); const o = oye('fichas', pinta); return () => { o(); tabs.forEach(t => t.soltar()); };
}
export function patron(host, [id]) {
  const fam = familia(id); if (!fam) { location.hash = '#patrones'; return; } const tabs = []; let tope = 6;
  const pinta = () => { tabs.splice(0).forEach(t => t.soltar()); const fs = elegidas(), x = resumen(fs).familias.find(q => q.id === id), t = tramos(), c = comparar(t.ahora, t.antes).familias.find(q => q.id === id), l = x.lista.sort((a, b) => b.coste - a.coste), porFase = ['apertura', 'medio', 'final'].map(f => [f, l.filter(q => q.e.f === f).length]), top = porFase.sort((a, b) => b[1] - a[1])[0];
    cambia(host, h('div.in.pag', h('a.vuelve', { href: '#patrones' }, icono('atras', 18), 'Patrones'), cab(fam.titulo, fam.que, filtros(pinta)), h('p.haz', h('b', 'Qué hacer. '), fam.haz), h('div.fila', h('a.boton.fuerte', { href: `#entrenar-${id}` }, icono('entrenar', 20), 'Practicarlo'), boton('Hablarlo', () => pide(`Explícame con ejemplos míos el patrón «${fam.titulo}»: ¿por qué me pasa y cómo lo evito?`), '', 'preguntar')),
      h('div.dos', h('section', h('h2', 'Cuánto te pasa'), pares([{ t: 'Por cada 100 jugadas', a: x.por100, b: x.por100Rival }]), h('p', `${cuantos(x.n, 'vez', 'veces')} en ${cuantos(x.partidas, 'partida')}. ${x.n ? `Sobre todo en ${top[0] === 'medio' ? 'el medio juego' : top[0] === 'final' ? 'el final' : 'la apertura'} (${num(top[1])}), y ${num(x.conTiempo)} veces con más de 30 segundos en el reloj.` : ''}`)), h('section', h('h2', 'Últimamente'), pares([{ t: 'Por cada 100 jugadas', a: c.por100, b: c.antes }], { a: `Tus últimas ${num(t.ahora.length)}`, b: `Las ${num(t.antes.length)} de antes` }), h('p', c.cambio === 'menos' ? 'Está bajando de verdad.' : c.cambio === 'más' ? 'Está subiendo.' : 'La diferencia puede ser casualidad.'))),
      h('section', h('h2', 'Los que más te han costado'), leyenda(), h('div.ejemplos', l.slice(0, tope).map(q => ejemplo(q, tabs))), l.length > tope && boton(`Ver más (${num(l.length - tope)})`, () => { tope += 9; const y = scrollY; pinta(); scrollTo(0, y); }))));
  };
  pinta(); return () => tabs.forEach(t => t.soltar());
}
export { pendientes, cartaId };
