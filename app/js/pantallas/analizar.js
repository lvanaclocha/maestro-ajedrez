// Analizar: el tablero siempre a la vista y, al lado (o debajo en el móvil), el error y la conversación. Lo que se cita en una respuesta se ve en este tablero.
import { h, cambia, boton, fecha, num, reloj, soloIcono, pregunta, icono, recado, ventana, grupo, elige, avisa } from '../ui.js';
import { E, oye, borraCharla, ficha, tramos, deVerdad, elegidas, cartaId } from '../estado.js';
import { jugadasDe, detalle } from '../nucleo/partida.js';
import { deCausa, erroresDe, familia } from '../nucleo/estadisticas.js';
import { FAMILIAS } from '../nucleo/consejos.js';
import { linea, apertura } from '../nucleo/texto.js';
import { cargar } from '../nucleo/tablero.js';
import { Visor } from '../visor.js';
import { Charla } from '../charla.js';
import { analizaFicha } from '../cola.js';
import { filaPartida } from './comun.js';
import { nombreRes } from '../ia/herramientas.js';
import { panelImportar } from './importar.js';
import { abreAyuda } from './ayuda.js';
const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const caros = l => erroresDe(l).filter(x => x.e.mv).sort((a, b) => b.coste - a.coste);
let S = null; // qué se estaba analizando: sobrevive mientras la app siga abierta
export function analizar(host, [id, ply]) {
  if (!E.fichas.length) { cambia(host, h('div.in.pag', h('h1', 'Analizar'), h('p', 'Trae tus partidas y aquí tendrás tus errores en el tablero, con alguien con quien hablarlos.'), panelImportar())); const o = oye('fichas', () => { if (E.fichas.length) { o(); fin = analizar(host, []); } }); let fin; return () => { o(); fin?.(); }; }
  const enc = recado.getItem('pregunta'); recado.removeItem('pregunta'); const movil = matchMedia('(max-width: 759px)').matches;
  let visor, charla, paradas = [], kp = 0; const pedida = id && ficha(id);
  if (pedida) { const l = caros([pedida]); S = { ...S, f: pedida, n: ply != null ? +ply : (l[0]?.e.i ?? jugadasDe(pedida).length - 1) + 1, lista: l, de: 'de esta partida', suelta: null, ...(enc && { charla: null }) }; }
  else { const c = E.charlas.find(x => x.id === id); if (c) S = { ...S, charla: c }; if (enc) S = { ...S, charla: null }; }
  if (!S?.f && !S?.suelta) { const l = caros(tramos().ahora), x = l[0]; S = { ...S, lista: l, de: 'en tus últimas partidas', f: x?.f ?? deVerdad()[0] ?? E.fichas[0], n: x ? x.e.i + 1 : 0 }; }
  if (S.f && ficha(S.f.id)) S.f = ficha(S.f.id);

  const titulo = h('button.cual', { type: 'button', onclick: () => escoge(), title: 'Elegir otra posición' }), pasa = h('div.pasa'), sigue = h('div.sigue', { hidden: true }), tarj = h('div.fallo'), banco = h('section.banco', { 'aria-label': 'Tablero' }), zona = h('div.desliza'), dial = h('section.dialogo', { 'aria-label': 'Conversación' });
  const barraCh = h('div.barra-ch', h('b', 'Conversación'), boton('Anteriores', () => anteriores(), 'suave peq'), boton('Nueva', () => abre(), 'suave peq', 'mas'));
  const contexto = () => S.f ? { partida: S.f, fen: visor.fen, n: visor.n, variante: visor.v?.js.slice(0, visor.v.k) } : { fen: visor.fen, yo: S.yo ?? 'w', variante: visor.v?.js.slice(0, visor.v.k) };
  const js = () => S.f ? jugadasDe(S.f) : [];

  // Pone una partida en el tablero, en la posición que hay tras n jugadas.
  const pone = (f, n) => { S.f = f; S.suelta = null; S.n = n; if (visor.t.blancasAbajo !== (f.c === 'w')) visor.t.girar(f.c === 'w'); visor.carga(js()[0]?.antes ?? INICIAL, js(), n); };
  const poneSuelta = (fen, yo) => { Object.assign(S, { f: null, suelta: fen, yo, n: 0, lista: [] }); if (visor.t.blancasAbajo !== (yo === 'w')) visor.t.girar(yo === 'w'); visor.carga(fen, [], 0); };
  // Enseña lo que cita una respuesta. Si sale de otra partida, el tablero cambia a ella.
  const ensena = (fen, u, k, de) => { const f = de && ficha(de[0]); if (f && f !== S.f) pone(f, de[1]); const l = js(), i = l.findIndex(j => j.antes === fen); if (i >= 0 && (!u.length || (k <= 1 && l[i].uci === u[0]))) { visor.v = null; visor.ir(u.length && k ? i + 1 : i); } else visor.variante(fen, u, k); };
  const irParada = i => { kp = (i + paradas.length) % paradas.length; const p = paradas[kp]; ensena(p.fen, p.u, p.k, p.de); pintaParadas(); };
  const pintaParadas = () => { sigue.hidden = !paradas.length; if (paradas.length) cambia(sigue, soloIcono('atras', 'Posición anterior de la respuesta', () => irParada(kp < 0 ? 0 : kp - 1)), h('span', kp < 0 ? `La respuesta cita ${paradas.length === 1 ? 'una posición' : `${num(paradas.length)} posiciones`}` : `${num(kp + 1)} de ${num(paradas.length)} en la respuesta`), soloIcono('sig', 'Posición siguiente de la respuesta', () => irParada(kp + 1))); };
  const salta = d => { const l = S.lista ?? []; if (!l.length) return; const i = l.findIndex(x => x.f.id === S.f?.id && x.e.i === S.n - 1), x = l[i < 0 ? 0 : (i + d + l.length) % l.length]; pone(x.f, x.e.i + 1); if (movil) zona.scrollTop = 0; };

  const cambio = v => {
    const f = S.f; if (!v.v) S.n = v.n; const e = !v.v && f?.err.find(x => x.i === v.n - 1), l = S.lista ?? [], i = l.findIndex(x => x.f.id === f?.id && x.e.i === S.n - 1);
    cambia(titulo, h('b', f ? `Contra ${f.riv}` : 'Posición suelta'), h('small', f ? `${nombreRes(f)}, ${fecha(f.t, true)}` : 'elegida por ti'), icono('abajo', 18));
    cambia(pasa, l.length > 0 && [soloIcono('atras', 'Error anterior', () => salta(-1)), h('span', { title: `Tus errores ${S.de ?? ''}, del más caro al más barato` }, i >= 0 ? `Error ${num(i + 1)} de ${num(l.length)}` : `${num(l.length)} ${l.length === 1 ? 'error' : 'errores'}`), soloIcono('sig', 'Error siguiente', () => salta(1))]);
    v.barra.style.visibility = (v.v || !f?.wp.length) && !v.conMotor ? 'hidden' : ''; if (!v.conMotor && f?.wp.length) v.barraA(f.wp[v.n]); const alto = tarj.offsetHeight; cambia(tarj, tarjeta(v, f, e)); if (movil && zona.scrollTop >= alto) zona.scrollTop += tarj.offsetHeight - alto; charla?.refresca();
  };
  const tarjeta = (v, f, e) => {
    if (e) { const d = detalle(f, e), fam = deCausa[e.id], rep = e.mio && fam ? deVerdad().reduce((a, x) => a + x.err.filter(q => q.mio && deCausa[q.id] === fam).length, 0) : 0;
      return h('div.nota.' + (e.mio ? 'tu' : 'el'), h('p.que', h('b', `${linea([{ san: d.j.san }], e.i)}${e.mio ? (e.a - e.d >= 20 ? ', error grave' : ', error') : ', error de tu rival'}`), h('span', `${num(e.mio ? e.a : 100 - e.a)} % → ${num(e.mio ? e.d : 100 - e.d)} %`)), h('p', d.mal), h('p', h('b', d.bien)),
        e.mio && h('p.tenue', e.rl != null && `Te quedaban ${reloj(e.rl)} y pensaste ${num(e.gs, 0)} s. `, rep > 1 && [h('a', { href: `#patron-${fam.id}` }, fam.titulo), `: ${num(rep)} veces en tu historial.`]),
        h('div.fila', d.lineaMala.length > 0 && boton('Ver el castigo', () => visor.variante(d.j.despues, e.mc.split(' '), 1), 'peq'), boton('Ver lo mejor', () => visor.variante(d.j.antes, e.mv.split(' '), 1), 'peq'), e.mio && boton('Practicar', () => { recado.setItem('serie', JSON.stringify({ ids: [cartaId(f, e)], titulo: `Contra ${f.riv}` })); location.hash = '#entrenar-serie'; }, 'peq'))); }
    if (f?.sin && !v.v) { const b = boton('Analizarla ahora', async () => { b.disabled = true; try { await analizaFicha(f.id, (p, n, t) => { b.lastChild.textContent = `Analizando… ${num((p === 'rápida' ? 0 : 50) + 50 * n / t)} %`; }); const g = ficha(f.id), l = caros([g]); S.lista = l; S.de = 'de esta partida'; if (host.contains(banco)) pone(g, l[0] ? l[0].e.i + 1 : S.n); } catch (x) { console.warn(x); b.disabled = false; avisa('No he podido analizarla.'); } }, 'fuerte peq', 'motor'); return h('div.nota', h('p', 'El motor aún no ha mirado esta partida.'), h('div.fila', b)); }
    return h('div.nota.corta', h('p', v.v ? 'Variante. Mueve las piezas para probar otras jugadas y pregunta lo que quieras.' : 'Mueve las piezas para probar ideas o pregunta por esta posición.'));
  };

  // La conversación.
  const abre = c => { charla?.soltar(); paradas = []; pintaParadas(); charla = new Charla({ charla: c, fija: true, contexto, alEnviar: () => zona.querySelector('.vacia')?.remove(), alTocar: (b, u, k, de) => ensena(b, u, k, de), alMostrar: t => ensena(t.fen, t.u, t.u.length ? 1 : 0, t.de), alIr: x => { const f = ficha(x.partida); if (f) pone(f, x.n); },
    // Al acabar, las posiciones citadas quedan a un toque. Si habla de otra partida y aún no se ha enseñado, el tablero va a la primera.
    alResponder: (l, x) => { paradas = l; kp = -1; const p = l[0]; if (p?.de && !l.some(q => q.t) && p.de[0] !== x?.partida?.id && visor.fen === (x?.fen ?? visor.fen)) irParada(0); else if (p?.t) { kp = 0; pintaParadas(); } else pintaParadas(); } });
    S.charla = charla.c; cambia(zona, movil && [barraCh, tarj], !charla.c.m.length && h('p.vacia', 'Pregunta por esta posición o por tus partidas. Las jugadas que cite la respuesta se ven en el tablero.'), charla.lista, movil && charla.sug); dial.querySelector('.pie')?.remove(); dial.append(charla.pie); requestAnimationFrame(() => charla?.c.m.length && !charla.ctl && charla.alUltimo()); };
  const anteriores = () => { const l = h('nav.charlas', { 'aria-label': 'Conversaciones anteriores' }), v = ventana('Conversaciones', l), pl = () => cambia(l, !E.charlas.length && h('p', 'Aún no hay ninguna.'), E.charlas.slice(0, 60).map(c => h('div.ch' + (c.id === charla.c.id ? '.act' : ''), h('button', { type: 'button', onclick: () => { v.cerrar(); const u = c.m.findLast(m => m.x?.partida)?.x, f = ficha(u?.partida ?? c.partida); if (f) pone(f, u?.n ?? 0); abre(c); } }, h('span', c.titulo), h('small', fecha(c.t, true))), soloIcono('papelera', `Borrar «${c.titulo}»`, async () => { if (await pregunta('Borrar la conversación', `Se borrará «${c.titulo}».`, 'Borrar', 'rojo')) { borraCharla(c.id); if (charla.c.id === c.id) abre(); pl(); } })))); pl(); };

  // Elegir qué analizar: un error, una partida o una posición cualquiera.
  const escoge = () => {
    let modo = 'errores', q = { cuantas: '25', fam: '' }, busca = '', tope = 30; const dentro = h('div'), v = ventana('¿Qué quieres analizar?', [grupo([['errores', 'Mis errores'], ['partidas', 'Una partida'], ['fen', 'Una posición']], modo, m => { modo = m; tope = 30; pinta(); }, 'Qué analizar'), dentro], { ancho: '640px' });
    const mas = n => n > tope && boton(`Ver más (${num(n - tope)})`, () => { tope += 60; pinta(); }, 'peq');
    const pinta = () => {
      if (modo === 'errores') { const fs = elegidas({ cuantas: q.cuantas, ritmo: '' }), l = caros(fs).filter(x => !q.fam || x.fam === q.fam); return cambia(dentro, h('div.fila.filtros', elige([['25', 'Últimas 25 partidas'], ['100', 'Últimas 100'], ['365d', 'Último año'], ['0', 'Todo el historial']], q.cuantas, x => { q.cuantas = x; pinta(); }, 'De qué partidas', 'an-cuantas'), elige([['', 'Todos los tipos'], ...FAMILIAS.map(f => [f.id, f.titulo])], q.fam, x => { q.fam = x; pinta(); }, 'Tipo de error', 'an-tipo')), l.length ? h('div.caros', l.slice(0, tope).map(x => h('button', { type: 'button', onclick: () => { S.lista = l; S.de = 'elegidos'; pone(x.f, x.e.i + 1); v.cerrar(); } }, h('b', linea([{ san: jugadasDe(x.f)[x.e.i].san }], x.e.i)), h('span', familia(x.fam).titulo, h('small', ` contra ${x.f.riv}, ${fecha(x.f.t, true)}`)), h('em', `−${num(x.coste)}`)))) : h('p', 'No hay errores de ese tipo ahí.'), h('div.fila', mas(l.length))); }
      if (modo === 'partidas') { const lista = h('div.lista'), pie = h('div.fila'), pl = () => { const t = busca.toLowerCase(), l = E.fichas.filter(f => !t || f.riv.toLowerCase().includes(t) || `${f.ap} ${apertura(f.ap)}`.toLowerCase().includes(t)); cambia(lista, l.slice(0, tope).map(f => { const n = filaPartida(f); n.addEventListener('click', e => { e.preventDefault(); const c = caros([f]); S.lista = c; S.de = 'de esta partida'; pone(f, c[0] ? c[0].e.i + 1 : jugadasDe(f).length); v.cerrar(); }); return n; }), !l.length && h('p', 'Ninguna partida coincide.')); cambia(pie, l.length > tope && boton(`Ver más (${num(l.length - tope)})`, () => { tope += 60; pl(); }, 'peq')); }; cambia(dentro, h('div.fila.filtros', h('input', { type: 'search', id: 'an-busca', value: busca, placeholder: 'Rival o apertura', 'aria-label': 'Buscar por rival o apertura', oninput: e => { busca = e.target.value; tope = 30; pl(); } })), lista, pie); return pl(); }
      const t = h('input', { type: 'text', id: 'an-fen', placeholder: INICIAL, autocomplete: 'off', spellcheck: 'false' }), va = fen => { const g = cargar(fen); if (!g) return avisa('Esa posición no es válida.'); poneSuelta(g.fen(), g.turn()); v.cerrar(); };
      cambia(dentro, h('form', { onsubmit: e => { e.preventDefault(); va(t.value.trim()); } }, h('label', 'Posición en formato FEN', t), h('div.fila', h('button.boton.fuerte', { type: 'submit' }, 'Ponerla'), boton('Tablero inicial', () => va(INICIAL)))));
    }; pinta();
  };

  const todo = h('div.analiza', banco, dial); cambia(host, todo);
  // Con el teclado del móvil abierto, el tablero se encoge pero sigue a la vista.
  const vv = window.visualViewport, tecla = () => { const si = movil && vv.height < innerHeight * .78 && document.activeElement?.id === 'pregunta'; todo.classList.toggle('teclea', si); todo.style.setProperty('--vh', `${vv.height}px`); todo.style.setProperty('--vt', `${vv.offsetTop}px`); if (si) charla?.alUltimo(); }; vv?.addEventListener('resize', tecla); vv?.addEventListener('scroll', tecla);
  banco.append(h('div.cabeza', titulo, pasa, h('button.ico.ayu', { type: 'button', 'aria-label': 'Ayuda', title: 'Ayuda', onclick: () => abreAyuda('analizar') }, icono('ayuda'))));
  visor = new Visor(banco, { blancasAbajo: S.f ? S.f.c === 'w' : S.yo === 'w', alCambiar: v => cambio(v), adorno: v => { if (v.v) return {}; const e = S.f?.err.find(x => x.i === v.n - 1); return e ? { flechas: [{ u: e.mv.split(' ')[0], t: 'bien' }] } : {}; } });
  visor.vuelve.querySelector('span').textContent = 'Volver'; visor.vuelve.title = 'Volver a la partida'; visor.caja.querySelector('.mandos').after(h('div.extra', sigue, visor.vuelve)); if (!movil) banco.append(tarj);
  if (!movil) dial.append(barraCh); dial.append(zona);
  if (S.f) visor.carga(js()[0]?.antes ?? INICIAL, js(), S.n); else visor.carga(S.suelta, [], 0);
  abre(enc ? undefined : S.charla ?? undefined); if (enc) charla.envia(enc, { general: !pedida || !!recado.getItem('general') }); recado.removeItem('general');
  const o = [oye('ia', () => charla.refresca()), oye('fichas', () => { if (S.f && !visor.v) { const f = ficha(S.f.id); if (f && f !== S.f) { S.f = f; visor.pinta(false); } } })];
  return () => { vv?.removeEventListener('resize', tecla); vv?.removeEventListener('scroll', tecla); o.forEach(x => x()); visor.soltar(); if (!charla.ctl) charla.soltar(); };
}
