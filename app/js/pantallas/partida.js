import { SITIOS, enlaceChesscom } from '../nucleo/importar.js';
import { h, cambia, boton, num, reloj, fecha, pregunta, icono, recado, avisa } from '../ui.js';
import { ficha, quitaFicha, cartaId } from '../estado.js';
import { analizaFicha } from '../cola.js';
import { pide } from './hoy.js';
import { jugadasDe, detalle } from '../nucleo/partida.js';
import { deCausa, erroresDe } from '../nucleo/estadisticas.js';
import { deVerdad } from '../estado.js';
import { san, apertura } from '../nucleo/texto.js';
import { Visor } from '../visor.js';
import { curva } from '../graficas.js';
import { nombreRes } from '../ia/herramientas.js';

const enlace = f => f.src === 'lichess' ? `https://lichess.org/${f.id}${f.c === 'b' ? '/black' : ''}` : f.src === 'chesscom' ? enlaceChesscom(f.id) : '';
export function partida(host, [id, ply]) {
  const f = ficha(id); if (!f) { cambia(host, h('div.in.pag', h('h1', 'No encuentro esa partida'), h('a.boton', { href: '#partidas' }, 'Ver todas'))); return; }
  const js = jugadasDe(f), mios = f.err.filter(e => e.mio), ini = ply != null ? +ply : mios.length ? [...mios].sort((a, b) => (b.a - b.d) - (a.a - a.d))[0].i + 1 : js.length; let visor;
  const izq = h('div.col1'), arriba = h('div.jugador'), abajo = h('div.jugador'), g = curva(f, n => { visor.v = null; visor.ir(n); }), tarj = h('div.fallo'), movs = h('div.movs'), panel = h('div.panel');
  // Hablar se hace siempre en Analizar, con el tablero delante, y se llega con esta misma posición puesta.
  const habla = t => t ? pide(t, { f, n: visor.n }) : location.hash = `#analizar-${f.id}-${visor.n}`;
  const ahora = () => { const b = boton('Analizarla ahora', async () => { b.disabled = true; try { await analizaFicha(f.id, (p, n, t) => { b.lastChild.textContent = `Analizando… ${num((p === 'rápida' ? 0 : 50) + 50 * n / t)} %`; }); if (host.contains(b)) { fin(); fin2 = partida(host, [id]); } } catch (x) { console.warn(x); b.disabled = false; avisa('No he podido analizarla.'); } }, 'fuerte peq', 'motor'); return b; };
  let fin2; const fin = () => { fin2?.(); fin2 = null; visor.soltar(); };
  const quien = (n, soy, elo) => { const c = soy ? f.c : f.c === 'w' ? 'b' : 'w'; let t = null; for (let i = visor.n - 1; i >= 0; i--) if ((i % 2 === 0) === (c === 'w')) { t = f.ck?.[i]; break; } return [h('i.color.' + (c === 'w' ? 'bl' : 'ne')), h('b', n), elo && h('small', elo), (t != null || f.b) && h('time' + (t != null && t < 200 ? '.poco' : ''), reloj(t != null ? t / 10 : f.b))]; };
  const cambioTab = v => {
    const n = v.n, e = f.err.find(x => x.i === n - 1), ab = v.t.blancasAbajo === (f.c === 'w'); cambia(abajo, ab ? quien(f.yo, true, f.ey) : quien(f.riv, false, f.er)); cambia(arriba, ab ? quien(f.riv, false, f.er) : quien(f.yo, true, f.ey)); v.barra.style.visibility = (v.v || f.sin) && !v.conMotor ? 'hidden' : ''; if (!v.conMotor && !f.sin) v.barraA(f.wp[n]); g.en(n);
    movs.querySelector('.act')?.classList.remove('act'); const b = movs.querySelector(`[data-n="${n}"]`); if (b) { b.classList.add('act'); const r = b.offsetTop - movs.offsetTop; if (r < movs.scrollTop || r > movs.scrollTop + movs.clientHeight - 40) movs.scrollTop = r - 60; }
    if (e) { const d = detalle(f, e), fam = deCausa[e.id], rep = e.mio ? erroresDe(deVerdad()).filter(x => x.fam === fam?.id) : []; cambia(tarj, h('div.nota.' + (e.mio ? 'tu' : 'el'), h('p.que', h('b', e.mio ? (e.a - e.d >= 20 ? 'Error grave' : 'Error') : 'Error de tu rival'), h('span', `${num(e.mio ? e.a : 100 - e.a)} % → ${num(e.mio ? e.d : 100 - e.d)} % de ganar`)), h('p', d.mal), h('p', h('b', d.bien)), e.mio && e.rl != null && h('p.tenue', `Te quedaban ${reloj(e.rl)} y pensaste ${num(e.gs, 0)} s.`), e.mio && fam && rep.length > 1 && h('p.tenue', h('a', { href: `#patron-${fam.id}` }, fam.titulo), `: te ha pasado ${num(rep.length)} veces.`),
        h('div.fila', boton('¿Por qué?', () => habla(e.mio ? '¿Qué he hecho mal aquí y por qué?' : '¿Qué ha hecho mal mi rival y cómo lo aprovecho?'), 'fuerte peq', 'analizar'), d.lineaMala.length > 0 && boton('Ver el castigo', () => visor.variante(d.j.despues, e.mc.split(' '), 1), 'peq'), boton('Ver lo mejor', () => visor.variante(d.j.antes, e.mv.split(' '), 1), 'peq'), e.mio && boton('Practicar', () => { recado.setItem('serie', JSON.stringify({ ids: [cartaId(f, e)], titulo: `Contra ${f.riv}` })); location.hash = '#entrenar-serie'; }, 'peq')))); }
    else { const sig = mios.find(x => x.i >= n) ?? mios[0]; cambia(tarj, h('div.nota', h('p', v.v ? 'Estás probando una variante. Mueve las piezas y mira qué opina el motor.' : n === js.length ? `Final de la partida: ${nombreRes(f)}.` : f.sin ? 'El motor aún no ha mirado esta partida.' : n === 0 ? 'Recorre la partida con las flechas o tocando la curva.' : 'Jugada correcta según el motor.'), h('div.fila', f.sin && !v.v && ahora(), sig && boton(`Ir al ${sig.i >= n ? 'siguiente' : 'primer'} error`, () => { visor.v = null; visor.ir(sig.i + 1); }, 'peq'), boton('Analizar esta posición', () => habla(), 'peq', 'analizar')))); }
  };
  const cel = i => { const j = js[i]; if (!j) return h('span'); const e = f.err.find(x => x.i === i); return h('button' + (e ? (e.mio ? '.mal' : '.malri') : ''), { type: 'button', 'data-n': i + 1, onclick: () => { visor.v = null; visor.ir(i + 1); } }, san(j.san), e && h('small', e.a - e.d >= 20 ? '??' : '?')); };
  for (let i = 0; i < js.length; i += 2) movs.append(h('span.n', (i >> 1) + 1), cel(i), cel(i + 1));
  panel.append(tarj, !f.sin && h('h3', mios.length ? 'Tus errores, del más caro al más barato' : 'No hay errores tuyos de 10 puntos o más'), h('ol.caros', [...mios].sort((a, b) => (b.a - b.d) - (a.a - a.d)).map(e => h('li', h('button', { type: 'button', onclick: () => { visor.v = null; visor.ir(e.i + 1); } }, h('b', `${(e.i >> 1) + 1}${e.i % 2 ? '…' : '.'} ${san(js[e.i].san)}`), h('span', deCausa[e.id]?.titulo ?? e.id), h('em', `−${num(e.a - e.d)}`))))), h('h3', 'Jugadas'), movs,
    h('div.fila.fin', enlace(f) && h('a.boton.peq', { href: enlace(f), target: '_blank', rel: 'noopener' }, icono('fuera', 18), `Verla en ${SITIOS[f.src]}`), boton('Quitar', async () => { if (await pregunta('Quitar la partida', 'Dejará de contar en tus patrones. Puedes volver a importarla cuando quieras.', 'Quitar', 'rojo')) { await quitaFicha(f.id); location.hash = '#partidas'; } }, 'suave peq', 'papelera')));
  cambia(host, h('div.in.revision', h('a.vuelve', { href: '#partidas' }, icono('atras', 18), 'Partidas'), h('header.cab', h('div', h('h1', `Contra ${f.riv}`), h('p', `${nombreRes(f)[0].toUpperCase()}${nombreRes(f).slice(1)} con ${f.c === 'w' ? 'blancas' : 'negras'}, ${fecha(f.t)}. ${apertura(f.ap)}`))), h('div.rev2', izq, h('div.col2', panel))));
  izq.append(arriba); visor = new Visor(izq, { blancasAbajo: f.c === 'w', alCambiar: v => cambioTab(v), adorno: v => { if (v.v) return {}; const e = f.err.find(x => x.i === v.n - 1); return e ? { flechas: [{ u: e.mv.split(' ')[0], t: 'bien' }], casillas: e.c && !['p'].includes(e.p) ? [] : [] } : {}; } }); const tb = visor.caja.querySelector('.marco'); tb.after(abajo); if (matchMedia('(max-width: 899px)').matches) tarj.after(g); else abajo.after(g); visor.carga(js[0].antes, js, ini);
  return fin;
}
