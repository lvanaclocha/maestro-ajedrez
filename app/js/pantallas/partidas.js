import { h, cambia, boton, num, elige, cuantos } from '../ui.js';
import { E, oye } from '../estado.js';
import { cab, filaPartida, avance } from './comun.js';
import { abreImportar, panelImportar } from './importar.js';
import { apertura } from '../nucleo/texto.js';
const f = { res: '', col: '', q: '', src: '' };
export function partidas(host) {
  let tope = 40; const av = avance(), lista = h('div.lista'), pie = h('div.fila'), cuenta = h('p.tenue', { role: 'status' });
  const pinta = () => { const q = f.q.toLowerCase(), l = E.fichas.filter(x => (f.res === '' || (f.res === 't0' ? x.r === 0 && x.fin === 'outoftime' : x.r === +f.res)) && (!f.col || x.c === f.col) && (!f.src || (f.src === 'maquina') === (x.src === 'maquina')) && (!q || x.riv.toLowerCase().includes(q) || (x.ap + ' ' + apertura(x.ap)).toLowerCase().includes(q))); cuenta.textContent = cuantos(l.length, 'partida'); cambia(lista, l.slice(0, tope).map(filaPartida), !l.length && h('p', E.fichas.length ? 'Ninguna partida cumple esos filtros.' : 'Todavía no hay partidas.')); cambia(pie, l.length > tope && boton(`Ver más (${num(l.length - tope)})`, () => { tope += 60; pinta(); })); };
  cambia(host, h('div.in.pag', cab('Partidas', null, boton('Añadir partidas', abreImportar, 'fuerte', 'mas')), av, !E.fichas.length && panelImportar(() => av.pinta()), h('div.fila.filtros', h('input', { type: 'search', id: 'busca', value: f.q, placeholder: 'Rival o apertura', 'aria-label': 'Buscar por rival o apertura', oninput: e => { f.q = e.target.value; pinta(); } }), elige([['', 'Todos los resultados'], ['1', 'Ganadas'], ['0', 'Perdidas'], ['t0', 'Perdidas por tiempo'], ['0.5', 'Tablas']], f.res, v => { f.res = v; pinta(); }, 'Resultado', 'p-res'), elige([['', 'Los dos colores'], ['w', 'Blancas'], ['b', 'Negras']], f.col, v => { f.col = v; pinta(); }, 'Color', 'p-col'), E.fichas.some(x => x.src === 'maquina') && elige([['', 'En línea y máquina'], ['linea', 'En línea'], ['maquina', 'Contra la máquina']], f.src, v => { f.src = v; pinta(); }, 'Origen', 'p-src')), cuenta, lista, pie));
  pinta(); const o = [oye('fichas', pinta), oye('avance', av.pinta), oye('cola', av.pinta)]; return () => o.forEach(x => x());
}
