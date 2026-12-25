import { h, cambia, boton, num, cuantos, fecha, recado } from '../ui.js';
import { E, oye, deVerdad, todas, comparado, recuerda, pendientes, estadoMeta, nombreMeta, guardaPerfil } from '../estado.js';
import { familia, reloj, planReloj, resumen, remata } from '../nucleo/estadisticas.js';
import { tema } from '../nucleo/temas.js';
import { ganadas } from './remate.js';
import { tuyos } from './problemas.js';
import { detalle } from '../nucleo/partida.js';
import { Tablero } from '../tablero.js';
import { filaPartida, avance } from './comun.js';
import { panelImportar, abreImportar } from './importar.js';
import { icono } from '../ui.js';
import { avisoVersion } from './windows.js';

const DIA = 864e5;
// Lleva una pregunta a Analizar; `x` ({ f, e } o { f, n }) es la posición que debe estar en el tablero.
export const pide = (t, x) => { recado.setItem('pregunta', t); location.hash = '#analizar' + (x ? `-${x.f.id}-${x.n ?? x.e.i + 1}` : ''); };
const TRAMOS = [['25', 'Últimas 25'], ['7d', '7 días'], ['30d', '30 días']];
export function hoy(host) {
  const tabs = []; let tramo = '25';
  if (!deVerdad().length) { const av = avance(), ya = todas().length; cambia(host, h('section.portada', h('div.in', h('div', h('h1', ya ? 'Ya tengo tus partidas' : 'Descubre qué errores repites'), h('p', ya ? `Stockfish está repasando ${cuantos(ya, 'partida')}, empezando por las más recientes. En cuanto termine las primeras verás aquí qué te cuesta más puntos.` : 'Conecta tu cuenta de Lichess o de Chess.com, o pasa un fichero PGN. Stockfish repasa las partidas en tu aparato y aquí verás qué te cuesta más puntos, con tus propias posiciones y la jugada que había que hacer.'), h('a.como', { href: '#ayuda' }, 'Cómo funciona')))), h('div.in.pag', avisoVersion(), av, h('h2', ya ? 'Traer más partidas' : 'Trae tus partidas'), panelImportar(() => av.pinta()))); let luego; const a = oye('avance', av.pinta), b = oye('fichas', () => { if (deVerdad().length) { a(); b(); luego = hoy(host); } }); return () => { a(); b(); luego?.(); }; }
  const pinta = () => {
    tabs.splice(0).forEach(t => t.soltar()); const q = tramo.endsWith('d') ? { desde: Math.floor(Date.now() / 6e5) * 6e5 - parseInt(tramo) * DIA } : { ultimas: +tramo }, { ahora, antes, c } = comparado(q), l = c.familias.filter(x => x.n), top = l[0], p = pendientes(), av = avance();
    const peor = top?.lista.filter(x => x.e.mv).sort((a, b) => b.coste - a.coste)[0], d = peor && detalle(peor.f, peor.e), caja = h('a.mini', { href: peor && `#analizar-${peor.f.id}-${peor.e.i + 1}`, 'aria-label': 'Analizar esta posición' });
    const frase = !ahora.length ? 'Aún no hay partidas en estos días' : !top ? 'Ni un error importante en estas partidas' : familia(top.id).titulo;
    const cambioTxt = x => x.cambio === 'más' ? 'va a más' : x.cambio === 'menos' ? 'va a menos' : x.cambio === 'igual' ? 'se mantiene' : 'pocos datos';
    cambia(host, h('section.portada', h('div.in', h('div.dice', h('div.grupo.oscuro', { role: 'group', 'aria-label': 'Tramo' }, TRAMOS.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': v === tramo, onclick: () => { tramo = v; pinta(); } }, t))), h('h1', frase),
      top ? h('p', `${cuantos(top.n, 'vez', 'veces')} en ${num(top.partidas)} de tus últimas ${cuantos(ahora.length, 'partida')}. Es lo que más puntos te cuesta ahora${top.nAntes ? `, y en todo tu historial te ha pasado ${num(top.n + top.nAntes)} veces` : ''}. ${familia(top.id).haz}`) : h('p', ahora.length ? 'Sigue así. Mira abajo cómo evolucionas.' : `La más reciente es de ${fecha(deVerdad()[0].t)}. Trae las nuevas para ver cómo vas.`),
      h('div.fila', top && boton('¿Por qué me pasa?', () => pide(`En mis últimas ${ahora.length} partidas lo que más se repite es «${frase}». ¿Por qué me pasa y qué hago para evitarlo?`, peor), 'fuerte', 'analizar'), top && h('a.boton', { href: `#entrenar-${top.id}` }, icono('entrenar', 20), 'Practicarlo'), boton('Añadir partidas', abreImportar, top ? '' : 'fuerte', 'mas'))),
      peor && h('figure', caja, h('figcaption', d.mal, ' ', h('b', d.bien))))),
    h('div.in.pag', avisoVersion(), av, E.falloDatos && h('p.ojo', E.falloDatos),
      h('div.dos', h('section', h('h2', 'Qué sigues repitiendo'), h('p.tenue', antes.length ? `Errores por cada 100 jugadas: ahora y en las ${num(antes.length)} partidas anteriores.` : 'Errores por cada 100 jugadas. Con más partidas verás si van a más o a menos.'), h('div.evo', c.familias.filter(x => x.n || x.nAntes).map(x => h('a.evo1.' + (x.cambio === 'más' ? 'sube' : x.cambio === 'menos' ? 'baja' : 'igual'), { href: `#patron-${x.id}` }, h('span', familia(x.id).titulo), h('em', antes.length > 0 && [num(x.antes, 1), ' → '], h('b', num(x.por100, 1))), antes.length > 0 && h('small', cambioTxt(x)))))),
        h('section', h('h2', 'Pregunta a tu entrenador'), h('div.chips', ['Céntrate en mis últimas partidas: ¿qué errores sigo repitiendo?', '¿Cómo mejoro? Dime por dónde empezar', '¿Qué me pasa con el reloj?'].map(t => h('button.chip', { type: 'button', onclick: () => pide(t) }, t))),
          h('h2.sep', 'Tus metas'), metas(pinta), h('h2.sep', 'Qué entrenar hoy'), entreno(p))),
      h('section', h('h2', 'Últimas partidas'), h('div.lista', E.fichas.slice(0, 6).map(filaPartida)), h('a.mas', { href: '#partidas' }, `Ver las ${num(E.fichas.length)}`))));
    if (peor) requestAnimationFrame(() => { if (!caja.isConnected) return; const b = new Tablero(caja, { blancasAbajo: peor.f.c === 'w', coordenadas: false }); b.pon(d.j.antes, { animado: false, flechas: [{ u: d.j.uci, t: 'mal' }, { u: peor.e.mv.split(' ')[0], t: 'bien' }] }); tabs.push(b); }); host.av = av;
  };
  pinta(); const f = [oye('fichas', pinta), oye('avance', () => host.av?.pinta()), oye('cola', () => host.av?.pinta())]; return () => { f.forEach(x => x()); tabs.forEach(t => t.soltar()); };
}
// Tres entrenamientos, con el que más puntos puede darte primero.
function entreno(p) {
  const ult = deVerdad().slice(0, 100), r = remata(ult), t = tuyos().slice(0, 2).map(x => tema(x.id).nombre.toLowerCase()), l = [];
  const re = r.tiempo >= 3 && ganadas().length && ['#entrenar-remate', 'reloj', 'Remata contra el reloj', `En tus últimas ${num(ult.length)} partidas, ${num(r.tiempo)} en las que ibas ganando se fueron por tiempo.`], rep = p.length && ['#entrenar-repaso', 'entrenar', 'Repite tus errores', p.toca ? `Hoy te tocan ${cuantos(p.toca, 'repaso')}.` : `Hay ${num(p.length)} posiciones tuyas preparadas.`], pr = ['#problemas', 'pieza', 'Problemas a tu medida', t.length ? `De ${t.join(' y ')}, que es lo que más te cuesta.` : 'A tu nivel.'];
  l.push(...[re, rep, pr].filter(Boolean)); return h('div.entreno', l.map(([href, ic, n, d]) => h('a.tarjeta', { href }, icono(ic, 28), h('span', h('b', n), h('small', d)))));
}
function metas(repinta) {
  const l = E.perfil.metas ?? []; if (!l.length) { const pl = recuerda('planReloj', () => planReloj(reloj(todas()))), m = pl ? { tipo: 'reloj20', valor: pl.valor, b: pl.b, inc: pl.inc } : { tipo: 'errores', valor: Math.max(.5, Math.round(resumen(deVerdad().slice(0, 100)).por100 * 8.5) / 10) }; return h('div', h('p', pl ? `No tienes ninguna. Una buena para empezar: llegar a la jugada 20 con más tiempo. Ahora llegas con ${num(pl.tu)} segundos y tus rivales con ${num(pl.rival)}.` : 'No tienes ninguna. Una buena para empezar: bajar un poco tus errores.'), boton(pl ? `Fijar ${num(pl.valor)} segundos en la jugada 20` : `Fijar un máximo de ${num(m.valor, 1)} errores por cada 100 jugadas`, () => { guardaPerfil({ metas: [{ ...m, desde: Date.now() }] }); repinta(); }, 'peq', 'bandera')); }
  return h('div.metas', l.map((m, i) => { const s = estadoMeta(m); return h('div.meta' + (s.cumple ? '.si' : ''), h('span', h('b', nombreMeta(m)), h('small', s.partidas ? `Vas en ${num(s.valor, m.tipo === 'reloj20' ? 0 : 1)}${m.tipo === 'reloj20' ? ' s' : ''} tras ${cuantos(s.partidas, 'partida')} desde ${fecha(m.desde)}.` : `Fijada ${fecha(m.desde)}. Aún no has añadido partidas nuevas.`)), h('button.quita', { type: 'button', 'aria-label': `Quitar la meta: ${nombreMeta(m)}`, onclick: () => { guardaPerfil({ metas: l.filter((_, k) => k !== i) }); repinta(); } }, 'Quitar')); }));
}
