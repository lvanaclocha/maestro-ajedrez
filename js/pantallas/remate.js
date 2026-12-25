// Rematar contra el reloj: tus posiciones ganadas que se escaparon, con los segundos que te quedaban y un rival del mismo nivel.
import { h, cambia, boton, grupo, num, fecha } from '../ui.js';
import { E, recuerda, deVerdad, apuntaRepaso, guardaPerfil } from '../estado.js';
import { escapadas, remata } from '../nucleo/estadisticas.js';
import { jugadasDe } from '../nucleo/partida.js';
import { linea, san } from '../nucleo/texto.js';
import { victoria } from '../nucleo/uci.js';
import { Tablero } from '../tablero.js';
import { cercano } from '../maia.js';
import { mira } from '../motor.js';
import { pasos, pliesDe } from '../visor.js';
import { Juego } from './jugar.js';
import { cab, marco, acaba } from './comun.js';

const SERIE = 5, carta = x => `r:${x.f.id}:${x.k}`, seg = s => `${num(s, s < 10 && s % 1 ? 1 : 0)} s`;
export const ganadas = () => recuerda('escapadas', () => escapadas(deVerdad()));
// Resultado de los entrenamientos: [cuándo, 1 si la remató, segundos con los que empezó].
export const balance = () => { const l = E.perfil.remates ?? [], b = q => ({ n: q.length, ok: q.filter(x => x[1]).length }); return { ...b(l), ultimos: b(l.slice(-20)), antes: b(l.slice(-40, -20)) }; };
// Primero las que tocan de otros días; luego las más recientes, y antes las que se perdieron por tiempo.
function proximas(n) {
  const l = ganadas(), ya = l.filter(x => E.repaso[carta(x)]), toca = ya.filter(x => E.repaso[carta(x)].t <= Date.now()), nuevas = l.filter(x => !E.repaso[carta(x)]).sort((a, b) => (b.tiempo - a.tiempo) || b.f.t - a.f.t);
  const r = [...toca, ...nuevas]; return (r.length ? r : ya).slice(0, n);
}

export function remate(host) {
  const l = ganadas(); if (!l.length) { cambia(host, h('div.in.pag', cab('Remata contra el reloj'), h('p', 'Cuando tengas alguna partida ganada que se te haya escapado, la practicarás aquí.'), h('a.boton', { href: '#entrenar' }, 'Volver'))); return; }
  const r = recuerda('remata', () => remata(deVerdad())), b = balance(), a = { ritmo: '1', ...E.perfil.remate }; let limpia;
  cambia(host, h('div.in.pag', cab('Remata contra el reloj', 'Vuelves a posiciones que tenías ganadas, con los segundos que te quedaban, y las juegas hasta el final contra alguien del nivel de tu rival.'),
    h('div.cifras', h('div', h('b', `${num(100 * r.gana / r.n)} %`), h('span', `de las ${num(r.n)} partidas en las que ibas ganando, las ganaste`)), h('div', h('b', num(r.tiempo)), h('span', 'las perdiste por tiempo')), b.n > 0 && h('div', h('b', `${num(b.ultimos.ok)} de ${num(b.ultimos.n)}`), h('span', b.antes.n >= 10 ? `rematadas en tus últimos intentos; antes, ${num(b.antes.ok)} de ${num(b.antes.n)}` : 'rematadas aquí, en tus últimos intentos'))),
    h('section', h('span.eti', 'Con cuánto tiempo'), grupo([['1', 'El que te quedaba'], ['2', 'El doble'], ['0', 'Sin reloj']], a.ritmo, v => { a.ritmo = v; guardaPerfil({ remate: { ritmo: v } }); }, 'Con cuánto tiempo'), h('p.tenue', 'Si se te resisten, empieza con el doble y baja cuando te salgan.')),
    h('div.fila', boton(`Empezar una serie de ${Math.min(SERIE, l.length)}`, () => { limpia = serie(host, a.ritmo); }, 'fuerte grande', 'reloj'), h('a.boton', { href: '#entrenar' }, 'Volver'))));
  return () => limpia?.();
}

function serie(host, ritmo) {
  const l = proximas(SERIE); let k = 0, bien = 0, juego, tab, vivo = true, otra;
  const suelta = () => { juego?.desmonta(); juego = null; tab?.soltar(); tab = null; };
  const previa = () => {
    suelta(); if (k >= l.length) return acaba(host, bien, l.length, () => { otra = serie(host, ritmo); }, bien === l.length ? 'Rematar así de deprisa es justo lo que te faltaba en esas partidas.' : 'Las que se han escapado volverán pronto. Con poco tiempo vale más una jugada segura que la mejor.');
    const x = l[k], { f } = x, js = jugadasDe(f), fen = js[x.k].antes, m = marco('Remata contra el reloj'), caja = h('div.tablero'); m.pr.textContent = `${k + 1} de ${l.length}`; cambia(host, m.nodo); cambia(m.izq, h('div.marco', caja));
    tab = new Tablero(caja, { blancasAbajo: f.c === 'w' }); tab.pon(fen, { ultima: js[x.k - 1]?.uci, animado: false }); const q = +ritmo, mio = x.s * q, suyo = x.sr * q;
    const despues = Math.ceil(x.quedan / 2), como = x.tiempo ? `Perdiste por tiempo ${despues > 1 ? `${num(despues)} jugadas después` : 'en la jugada siguiente'}.` : f.r === .5 ? 'Acabó en tablas.' : 'Acabaste perdiendo.';
    cambia(m.der, h('div.nota', h('p.que', h('b', `Juegas con ${f.c === 'w' ? 'blancas' : 'negras'}`), h('span', `${num(x.v)} % de ganar`)), h('p', `Contra ${f.riv}${f.er ? ` (${f.er})` : ''}, ${fecha(f.t)}. ${como}`), h('p', q ? `Tendrás ${seg(mio)} y tu rival ${seg(suyo)}${x.inc ? `, más ${seg(x.inc)} por jugada` : ''}. El reloj arranca al empezar.` : 'Sin reloj: tómate el tiempo que quieras.')),
      h('div.fila', boton('Empezar', () => { tab?.soltar(); tab = null; juega(x, fen, js, q, mio, suyo); }, 'fuerte', 'reloj'), boton('Saltar', () => { k++; previa(); }))); m.der.querySelector('button').focus({ preventScroll: true });
  };
  const juega = (x, fen, js, q, mio, suyo) => {
    const { f } = x, w = f.c === 'w';
    juego = new Juego({ fen, color: f.c, persona: cercano(f.er ?? f.ey ?? 1500), nombre: f.riv, reloj: q ? `0+${x.inc}` : '0', ...(q && { tiempos: { w: w ? mio : suyo, b: w ? suyo : mio } }), corre: true, examen: true, avisos: false, previas: js.slice(Math.max(0, x.k - 7), x.k).map(j => j.antes), titulo: 'Remata contra el reloj', sub: `${k + 1} de ${l.length}. Ibas ganando al ${num(x.v)} %.`,
      alAcabar: (g, texto) => { if (vivo) cuenta(x, g, texto, () => juega(x, fen, js, q, mio, suyo)); } }); cambia(host); juego.monta(host);
  };
  let contadas = new Set();
  const cuenta = async (x, g, texto, repite) => {
    const ok = g.fin.gana?.[0] === x.f.c, mias = g.js.filter(m => m.color === x.f.c).length; if (!contadas.has(x)) { contadas.add(x); if (ok) bien++; apuntaRepaso(carta(x), ok); guardaPerfil({ remates: [...(E.perfil.remates ?? []), [Date.now(), +ok, Math.round(x.s * +ritmo)]].slice(-400) }); }
    const gasto = g.a.tiempos && mias ? (g.a.tiempos[x.f.c] + g.inc * mias - g.t[x.f.c]) / mias : null, sigue = h('p', 'Mirando qué ha pasado…');
    cambia(g.nota, h('div.nota.' + (ok ? 'bien' : 'tu'), h('p.que', h('b', ok ? 'Rematada' : 'Se ha escapado')), h('p', `${texto}${gasto != null ? ` Has hecho ${num(mias)} ${mias === 1 ? 'jugada' : 'jugadas'} a ${num(gasto, 1)} s de media.` : ''}`), sigue)); cambia(g.acc, boton(k + 1 < l.length ? 'Siguiente' : 'Terminar', () => { k++; previa(); }, 'fuerte', 'sig'), boton('Repetirla', () => { suelta(); repite(); }, '', 'deshacer'), h('a.boton', { href: `#partida-${x.f.id}-${x.k}` }, 'Ver la partida')); g.acc.querySelector('button').focus({ preventScroll: true });
    try { const d = await repaso(g, x.f.c); if (!vivo || juego !== g) return; cambia(sigue, ok ? (d.peor ? `Lo más arriesgado fue ${d.peor.txt}` : 'Sin dejar escapar la ventaja en ningún momento.') : d.peor && d.peor.a - d.peor.d >= 20 ? `La ventaja se fue con ${d.peor.txt}` : g.fin.status === 'outoftime' ? `Seguías ganando al ${num(d.final)} %: solo faltó tiempo. Con la ventaja en la mano, juega la primera jugada segura y cambia piezas siempre que puedas.` : g.fin.status === 'resign' ? `Aún tenías un ${num(d.final)} % de ganar.` : 'La ventaja se fue poco a poco.');
      if (d.peor) { g.tab.pon(d.peor.antes, { ultima: null }); g.tab.flechas([{ u: d.peor.uci, t: 'mal' }, { u: d.peor.mejor, t: 'bien' }]); } } catch (e) { console.warn(e); sigue.remove(); }
  };
  previa(); return () => { vivo = false; suelta(); otra?.(); };
}
// Recorre lo jugado y busca la jugada propia que más costó.
async function repaso(g, yo) {
  const v = async fen => { const [l] = await mira(fen, { nodos: 60000 }); return { w: victoria(l), pv: l?.pv ?? [] }; }; let peor = null; const mias = g.js.map((m, i) => ({ m, i })).filter(x => x.m.color === yo).slice(-40);
  for (const { m, i } of mias) { const a = await v(m.before), mate = m.san.includes('#'), d = mate ? 100 : i === g.js.length - 1 && g.fin.status === 'draw' || g.fin.status === 'stalemate' && i === g.js.length - 1 ? 50 : 100 - (await v(m.after)).w; const c = a.pv[0] === m.lan ? 0 : a.w - d;
    if (c >= 10 && (!peor || c > peor.a - peor.d)) { const n = pliesDe(m.before), nota = `${(n >> 1) + 1}${n % 2 ? '…' : '.'}`; peor = { a: a.w, d, uci: m.lan, mejor: a.pv[0], antes: m.before, txt: `${nota}${san(m.san)}: del ${num(a.w)} % al ${num(d)} %. Mejor ${linea(pasos(m.before, a.pv).map(j => ({ san: j.san })), n, 3)}.` }; } }
  const f = g.js.at(-1)?.after ?? g.ini, u = (await v(f)).w; return { peor, final: f.split(' ')[1] === yo ? u : 100 - u };
}
