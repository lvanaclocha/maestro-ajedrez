// Tu repertorio: qué juegas en cada apertura, cómo te va y qué hacen los maestros en la misma posición.
import { h, cambia, boton, grupo, num, cuantos, recado } from '../ui.js';
import { elegidas, recuerda, E } from '../estado.js';
import { desvios, familias, siguientes, recorre, deMaestros, clave, INICIAL } from '../nucleo/repertorio.js';
import { apertura, linea } from '../nucleo/texto.js';
import { Visor, pasos } from '../visor.js';
import { Tablero } from '../tablero.js';
import { Charla } from '../charla.js';
import { arbol, nombres, partidasDe, comoSeLlama, corto, ORIGEN } from '../maestros.js';
import { cab, filtros, filaPartida } from './comun.js';

const INI = INICIAL, media = l => l.length ? 100 * l.reduce((a, f) => a + f.r, 0) / l.length : 0;
export const via = (c, js) => `#repertorio-${c}${js.length ? '-' + js.map(j => j.uci).join('.') : ''}`;
const llega = camino => linea(camino.map(s => ({ san: s })), 0, 40), tuyo = c => c === 'w' ? 'blancas' : 'negras';
const sinDatos = (host, otra) => cambia(host, h('div.in.pag', cab('Tu repertorio'), h('p', 'No he podido traer la base de maestros. La primera vez hace falta conexión; después queda guardada.'), h('div.fila', boton('Probar otra vez', otra, 'fuerte'), h('a.boton', { href: '#patrones' }, 'Volver'))));

export function repertorio(host, [c, camino] = []) {
  c = c === 'b' ? 'b' : 'w'; let vivo = true, limpia; cambia(host, h('div.in.pag', cab('Tu repertorio', 'Preparando la base de maestros…')));
  const abre = () => Promise.all([arbol(), nombres()]).then(([ar, nom]) => { if (vivo) limpia = camino ? explora(host, c, camino.split('.'), ar, nom) : resumen(host, c, ar); }).catch(e => { console.warn(e); if (vivo) sinDatos(host, abre); }); abre();
  return () => { vivo = false; limpia?.(); };
}

function resumen(host, c, ar) {
  const tabs = []; const pinta = () => {
    tabs.splice(0).forEach(t => t.soltar()); const fs = elegidas().filter(f => f.c === c), cabeza = cab('Tu repertorio', `Qué juegas, cómo te va y qué hacen ahí los maestros, según ${num(ar.total)} partidas entre jugadores de 2.300 puntos o más.`, filtros(pinta)), lado = h('div.fila', grupo([['w', 'Con blancas'], ['b', 'Con negras']], c, v => { location.hash = `#repertorio-${v}`; }, 'Color'), h('a.boton', { href: via(c, recorre(c === 'w' ? ['e4'] : ['e4', 'c5']).slice(0, 1)) }, 'Abrir el explorador'));
    if (!fs.length) { cambia(host, h('div.in.pag', cabeza, lado, h('p', E.fichas.length ? `No hay partidas con ${tuyo(c)} en ese filtro.` : 'Importa partidas para ver tu repertorio.'))); return; }
    const k = `${c}|${E.filtro.cuantas}|${E.filtro.ritmo}`, d = recuerda('desvios' + k, () => desvios(fs, ar)), fam = recuerda('familias' + k, () => familias(fs, c)), tot = media(fs), l = d.l.filter(o => o.puntos < tot).sort((a, b) => b.n * (tot - b.puntos) - a.n * (tot - a.puntos)).slice(0, 6), bien = d.l.filter(o => o.puntos >= tot).sort((a, b) => b.n - a.n).slice(0, 4);
    const ficha = o => { const m = h('div.mini'), js = recorre([...o.camino, o.san]), n = h('a.habito', { href: via(c, js.slice(0, -1)) }, m, h('span', h('b', `Juegas ${linea([{ san: o.san }], o.i)}`), h('small', llega(o.camino)), h('span', `${cuantos(o.n, 'vez', 'veces')}, ${num(o.puntos)} % de puntos.`), h('span', 'Los maestros: ', h('b', o.ellos.slice(0, 2).map(x => `${linea([{ san: x.san }], o.i)} (${num(x.parte)} %)`).join(' o '))))); requestAnimationFrame(() => { if (!m.isConnected) return; const b = new Tablero(m, { blancasAbajo: c === 'w', coordenadas: false }), al = recorre([...o.camino, o.ellos[0].san]).at(-1); b.pon(js.at(-1).antes, { animado: false, flechas: [{ u: js.at(-1).uci, t: 'mal' }, { u: al.uci, t: 'bien' }] }); tabs.push(b); }); return n; };
    cambia(host, h('div.in.pag', cabeza, lado, h('div.cifras', h('div', h('b', `${num(tot)} %`), h('span', `de los puntos con ${tuyo(c)}, en ${cuantos(fs.length, 'partida')}`)), h('div', h('b', num(d.siguen, 1)), h('span', 'jugadas tuyas, de media, por el camino de los maestros'))),
      h('section', h('h2', 'Donde dejas el camino y te va peor'), h('p.tenue', 'Jugadas que repites y los maestros casi no hacen en esa posición. No siempre son malas, pero estas no te están dando puntos.'), l.length ? h('div.habitos', l.map(ficha)) : h('p', 'Ninguna que se repita al menos tres veces en estas partidas.')),
      bien.length > 0 && h('section', h('h2', 'Vas por tu cuenta y te funciona'), h('p.tenue', 'También te apartas de los maestros, pero puntúas igual o mejor que de costumbre. No hace falta que las cambies.'), h('div.habitos', bien.map(ficha))),
      h('section', h('h2', 'Tus aperturas'), h('div.tabla', h('table', h('thead', h('tr', h('th', 'Apertura'), h('th', 'Partidas'), h('th', 'Tus puntos'))), h('tbody', fam.slice(0, 12).map(x => { const p = x.puntos - tot; return h('tr', h('td', h('a', { href: via(c, recorre(x.camino)) }, apertura(x.nombre)), h('small', llega(x.camino))), h('td', num(x.n)), h('td' + (x.n >= 15 && Math.abs(p) >= 4 ? (p > 0 ? '.mas' : '.menos') : ''), `${num(x.puntos)} %`)); }))))),
      h('p.tenue', ORIGEN)));
  }; pinta(); return () => tabs.forEach(t => t.soltar());
}

// Explorador: el tablero a un lado y, al otro, lo que se juega desde la posición que tienes delante.
function explora(host, c, ucis, ar, nom) {
  const fs = recuerda(`rep${c}|${E.filtro.cuantas}|${E.filtro.ritmo}`, () => elegidas().filter(f => f.c === c)), izq = h('div.col1'), der = h('div.col2'), tit = h('h1'), sub = h('p.tenue'), zona = h('div'); let charla, vivo = true, vez = 0;
  cambia(host, h('div.in.revision', h('header.cab', h('div', tit, sub), h('a.boton.peq', { href: `#repertorio-${c}` }, 'Tu repertorio')), h('div.rev2', izq, h('div', der, zona))));
  const visor = new Visor(izq, { blancasAbajo: c === 'w', alCambiar: v => ve(v) }); const camino = () => visor.js.slice(0, visor.n);
  const ir = js => { visor.carga(INI, js, js.length); history.replaceState(null, '', via(c, js)); };
  visor.mueve = u => { const g = visor.js[visor.n]; if (g?.uci === u) return visor.paso(1); const j = recorreUci([...camino().map(x => x.uci), u]); if (j.length > visor.n) ir(j); };
  function ve(v) {
    if (!vivo || !v.js) return; const js = v.js.slice(0, v.n), s = js.map(j => j.san), fen = v.fen, turno = js.length % 2 ? 'b' : 'w', mio = turno === c, yo = siguientes(fs, s), ma = deMaestros(ar, clave(fen)), n = comoSeLlama(nom, js), esta = ++vez;
    tit.textContent = n ? apertura(n.nombre) : 'Explorador de aperturas'; sub.textContent = `${tuyo(c)[0].toUpperCase()}${tuyo(c).slice(1)}. ${yo.total ? `Has llegado aquí en ${cuantos(yo.total, 'partida')}, con el ${num(media(yo.l.flatMap(x => x.partidas)))} % de los puntos.` : 'Aquí no has llegado en estas partidas.'}`;
    const filas = new Map(); yo.l.slice(0, 7).forEach(x => filas.set(x.san, { san: x.san, yo: x })); (ma?.l ?? []).slice(0, 7).forEach(x => { const f = filas.get(x.san) ?? { san: x.san }; f.ma = x; filas.set(x.san, f); });
    const l = [...filas.values()].sort((a, b) => (b.ma?.parte ?? 0) + (b.yo?.parte ?? 0) - (a.ma?.parte ?? 0) - (a.yo?.parte ?? 0)).slice(0, 9), top = yo.l[0], t1 = ma?.l[0], rara = x => ma?.n >= 25 && (ma.l.find(y => y.san === x.san)?.parte ?? 0) < 3, raro = mio && top && rara(top), aparte = mio && !raro && yo.l.slice(1).find(x => x.n >= 3 && x.parte >= 5 && rara(x)), i = js.length;
    const consejo = !ma ? (js.length ? 'Los maestros apenas han llegado a esta posición: desde aquí mandan las ideas, no la memoria.' : '') : raro ? `Sueles jugar ${linea([{ san: top.san }], i)}, que los maestros casi no juegan. Lo suyo es ${linea([{ san: t1.san }], i)}, en ${num(t1.parte)} de cada 100 partidas.` : mio && top && t1 ? (top.san === t1.san ? `Juegas lo mismo que la mayoría de los maestros: ${linea([{ san: t1.san }], i)}.` : `Tu ${linea([{ san: top.san }], i)} es una jugada conocida. La más frecuente es ${linea([{ san: t1.san }], i)}.`) : mio ? `Lo más jugado aquí es ${linea([{ san: t1.san }], i)}.` : '';
    cambia(der, h('div.nota' + (raro ? '.tu' : ''), h('p.que', h('b', mio ? `Te toca a ti` : 'Juega tu rival'), ma && h('span', `${cuantos(ma.n, 'partida')} de maestros`)), consejo && h('p', consejo), aparte && h('p', `A veces juegas ${linea([{ san: aparte.san }], i)}, que entre maestros casi no se ve: ${cuantos(aparte.n, 'vez', 'veces')}, ${num(aparte.puntos)} % de puntos.`)),
      l.length > 0 && h('div.tabla.libro', h('table', h('thead', h('tr', h('th', 'Jugada'), h('th', mio ? 'Tú' : 'Tus rivales'), h('th', 'Maestros'), h('th.anc', 'Cómo acaban'))), h('tbody', l.map(x => h('tr', { onclick: () => juega(x.san) }, h('td', h('button.enl', { type: 'button' }, h('b', linea([{ san: x.san }], i)))), h('td', x.yo ? [`${num(x.yo.n)}`, h('small', `${num(x.yo.puntos)} % puntos`)] : '–'), h('td', x.ma ? `${x.ma.parte < 1 ? 'menos de 1' : num(x.ma.parte)} %` : '–'), h('td.anc', x.ma && bnt(x.ma))))))),
      ma && h('p.cla.bnt-l', h('i.b'), 'Ganan blancas', h('i.t'), 'Tablas', h('i.n'), 'Ganan negras'),
      h('div.fila', boton('Jugar desde aquí', () => { recado.setItem('jugar', JSON.stringify({ fen, color: c, titulo: `Desde ${tit.textContent}` })); location.hash = '#jugar'; }, '', 'jugar'), boton('¿Qué ideas hay aquí?', () => { charla?.soltar(); charla = new Charla({ compacta: true, contexto: () => ({ fen: visor.fen, yo: c }), alTocar: (b, u) => { const j = recorreUci([...camino().map(q => q.uci), ...(b === visor.fen ? u : [])]); if (j.length > visor.n) ir(j); } }); cambia(zona, charla.nodo); charla.envia(`Estoy en la ${tit.textContent}, con ${tuyo(c)}. ¿Qué planes tiene cada bando y qué debo recordar?`); }, '', 'preguntar')), h('div.suyas'));
    const pie = der.lastChild, tuyas = yo.l.flatMap(x => x.partidas).sort((a, b) => b.t - a.t).slice(0, 3), pon = mg => cambia(pie, mg?.length > 0 && [h('h3', 'Adivina la jugada en esta línea'), h('div.lista', mg.map(filaMaestra))], js.length > 1 && tuyas.length > 0 && [h('h3', 'Tus últimas partidas por aquí'), h('div.lista', tuyas.map(filaPartida))]); pon();
    if (n && js.length > 1) partidasDe(n.eco[0]).then(p => { if (vivo && esta === vez) { const q = s.join(' ') + ' '; pon(p.filter(x => x.m.startsWith(q)).sort((a, b) => (b.c === c) - (a.c === c)).slice(0, 3)); } }).catch(e => console.warn(e));
  }
  const juega = s => { const j = recorre([...camino().map(x => x.san), s]); if (j.length > visor.n) ir(j); };
  ir(recorreUci(ucis)); return () => { vivo = false; visor.soltar(); charla?.soltar(); };
}
const recorreUci = u => pasos(INI, u);
const bnt = x => h('span.bnt', { title: `Ganan blancas ${num(100 * x.b / x.q)} %, tablas ${num(100 * x.t / x.q)} %, ganan negras ${num(100 * x.n / x.q)} %` }, h('i.b', { style: { width: `${100 * x.b / x.q}%` } }), h('i.t', { style: { width: `${100 * x.t / x.q}%` } }), h('i.n', { style: { width: `${100 * x.n / x.q}%` } }));
export function filaMaestra(p) { const g = p.c === 'w', hecha = E.perfil.adivina?.[p.id]; return h('a.partida.mae', { href: `#adivina-${p.eco[0]}${p.id}` }, h('i.color.' + (g ? 'bl' : 'ne'), { title: `Gana con ${tuyo(p.c)}` }), h('span.quien', h('b', `${corto(g ? p.b : p.n)} gana a ${corto(g ? p.n : p.b)}`), h('small', `${p.torneo}${p.torneo.includes(p.a) ? '' : `, ${p.a}`}. ${apertura(p.ap)}`)), h('span.res', h('b', hecha ? `${num(hecha.p)} %` : `${Math.ceil(p.m.split(' ').length / 2)}`), h('small', hecha ? 'tu nota' : 'jugadas'))); }
