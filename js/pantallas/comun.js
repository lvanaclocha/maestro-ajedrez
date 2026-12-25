import { h, cambia, boton, num, cuantos, fecha, elige } from '../ui.js';
import { E, avisar } from '../estado.js';
import { chispa } from '../graficas.js';
import { Tablero } from '../tablero.js';
import { nombreRes } from '../ia/herramientas.js';
import { detalle } from '../nucleo/partida.js';
import { apertura } from '../nucleo/texto.js';
import { VELOCIDADES } from '../nucleo/importar.js';
import { trabajo, pausa, arranca } from '../cola.js';
export const cab = (titulo, sub, ...acc) => h('header.cab', h('div', h('h1', titulo), sub && h('p', sub)), acc.length ? h('div.fila', acc) : null);
export function filaPartida(f) { const mal = f.err.filter(e => e.mio), gr = mal.filter(e => e.a - e.d >= 20).length;
  return h('a.partida', { href: `#partida-${f.id}` }, h('i.color.' + (f.c === 'w' ? 'bl' : 'ne'), { title: f.c === 'w' ? 'Con blancas' : 'Con negras' }), h('span.quien', h('b', f.riv, f.er ? h('small', ` ${f.er}`) : ''), h('small', `${fecha(f.t, true)}, ${f.src === 'maquina' ? 'contra la máquina' : (VELOCIDADES[f.v] ?? '').toLowerCase()}. ${apertura(f.ap)}`)), chispa(f), h('span.res.' + (f.r === 1 ? 'g' : f.r === 0 ? 'p' : 't'), h('b', f.r === 1 ? 'Ganada' : f.r === 0 ? 'Perdida' : 'Tablas'), h('small', mal.length ? cuantos(mal.length, 'error', 'errores') + (gr ? `, ${num(gr)} grave${gr > 1 ? 's' : ''}` : '') : f.r === 0 && f.fin === 'outoftime' ? 'por tiempo' : 'sin errores'))); }
// Tablero pequeño con el error y lo que había que jugar.
export function ejemplo(x, tabs, { pie = true } = {}) { const { f, e } = x, d = detalle(f, e), host = h('div.mini'), n = h('a.ejemplo', { href: `#partida-${f.id}-${e.i + 1}` }, host, pie && h('span', h('b', `Contra ${f.riv}, ${fecha(f.t, true)}`), h('span', d.mal), h('span', d.bien)));
  requestAnimationFrame(() => { if (!host.isConnected) return; const b = new Tablero(host, { blancasAbajo: f.c === 'w', coordenadas: false }); b.pon(d.j.antes, { animado: false, flechas: [{ u: d.j.uci, t: 'mal' }, { u: e.mv.split(' ')[0], t: 'bien' }] }); tabs.push(b); }); return n; }
export const leyenda = () => h('p.cla', h('i.yo'), 'Lo que jugaste', h('i.ri'), 'Lo mejor');
export function filtros(alCambiar) { const r = [...new Set(E.fichas.filter(f => f.src !== 'maquina').map(f => f.v))].filter(Boolean); const pon = c => { Object.assign(E.filtro, c); alCambiar(); };
  return h('div.fila.filtros', elige([['0', 'Todas las partidas'], ['25', 'Últimas 25'], ['50', 'Últimas 50'], ['100', 'Últimas 100'], ['7d', 'Últimos 7 días'], ['30d', 'Últimos 30 días'], ['90d', 'Últimos 90 días']], E.filtro.cuantas, v => pon({ cuantas: v }), 'Qué partidas', 'f-cuantas'), r.length > 1 && elige([['', 'Todos los ritmos'], ...r.map(v => [v, VELOCIDADES[v] ?? v])], E.filtro.ritmo, v => pon({ ritmo: v }), 'Ritmo', 'f-ritmo')); }
const dura = s => s < 60 ? 'menos de un minuto' : s < 5400 ? `unos ${num(Math.ceil(s / 60))} minutos` : `unas ${num(s / 3600, 1)} horas`;
export function avance() { const n = h('div.avance', { role: 'status' }), pinta = () => { const q = E.cola.length; n.hidden = !q && !trabajo.activo; if (n.hidden) return; const t = trabajo.total || q, v = trabajo.activo ? (trabajo.hechas + trabajo.parte) / t : 0; cambia(n, h('div', h('b', trabajo.activo ? `Analizando ${num(Math.min(t, trabajo.hechas + 1))} de ${num(t)}` : `${cuantos(q, 'partida')} por analizar`), h('small', trabajo.activo ? (trabajo.seg ? `Quedan ${dura(trabajo.seg * (t - trabajo.hechas))}. Puedes seguir usando la app, sin cerrarla.` : 'Calculando cuánto falta…') : 'En pausa.')), h('div.barra-av', h('i', { style: { width: `${100 * v}%` } })), boton(trabajo.activo ? 'Pausar' : 'Seguir', () => trabajo.activo ? pausa() : arranca(), 'peq')); }; pinta(); n.pinta = pinta; return n; }
export { avisar, nombreRes };
