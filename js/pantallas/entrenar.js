import { h, cambia, boton, num, cuantos, icono, recado } from '../ui.js';
import { E, pendientes, apuntaRepaso, cartaId, deVerdad, elegidas } from '../estado.js';
import { familia, erroresDe } from '../nucleo/estadisticas.js';
import { FAMILIAS } from '../nucleo/consejos.js';
import { detalle, juzgarJugada, jugadasDe } from '../nucleo/partida.js';
import { cargar } from '../nucleo/tablero.js';
import { san, linea } from '../nucleo/texto.js';
import { victoria } from '../nucleo/uci.js';
import { Visor, pliesDe, pasos } from '../visor.js';
import { Charla } from '../charla.js';
import { mira } from '../motor.js';
import { flojas } from '../aperturas.js';
import { segun } from '../nucleo/nivel.js';
import { cab } from './comun.js';

const mezcla = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function entrenar(host, [que]) {
  if (que === 'serie') { let s; try { s = JSON.parse(recado.getItem('serie')); } catch { /* sin serie guardada */ } if (s?.ids?.length) return sesion(host, pendientes({ ids: s.ids }).sort((a, b) => s.ids.indexOf(cartaId(a.f, a.e)) - s.ids.indexOf(cartaId(b.f, b.e))), { titulo: s.titulo }); }
  if (que === 'segura') return segura(host); if (que === 'aperturas') return aperturas(host);
  const fam = familia(que); if (fam || que === 'repaso') return sesion(host, pendientes({ familia: fam?.id }).slice(0, 10), { titulo: fam?.titulo ?? 'Repite tus errores' });
  const p = pendientes(), conv = porRematar(), hechas = Object.values(E.repaso), hoy = hechas.filter(c => new Date(c.u).toDateString() === new Date().toDateString()).length, sabidas = hechas.filter(c => c.n >= 3).length, por = FAMILIAS.map(f => [f, pendientes({ familia: f.id }).length]).filter(x => x[1]);
  const ap = flojas(deVerdad());
  const modo = (href, ic, t, d, off) => h('a.modo1' + (off ? '.off' : ''), off ? { 'aria-disabled': 'true' } : { href }, icono(ic, 34), h('span', h('b', t), h('span', d)));
  cambia(host, h('div.in.pag', cab('Entrenar', hechas.length ? `${cuantos(hoy, 'ejercicio')} hoy, ${cuantos(sabidas, 'posición aprendida', 'posiciones aprendidas')}. Las que fallas vuelven pronto; las que aciertas, cada vez más tarde.` : 'Con posiciones de tus partidas. Las que fallas vuelven pronto; las que aciertas, cada vez más tarde.'),
    h('div.modos', modo('#entrenar-repaso', 'entrenar', 'Repite tus errores', p.length ? `Encuentra la jugada que se te escapó. ${p.toca ? `Hoy te tocan ${num(p.toca)}.` : `Hay ${num(p.length)} preparadas.`}` : 'Necesita partidas analizadas.', !p.length), modo('#entrenar-segura', 'ok', '¿Segura o no?', 'Te enseño una jugada y decides, en 8 segundos, si se puede hacer. Entrena justo lo que se te escapa con prisa.', !p.length), modo('#entrenar-aperturas', 'partidas', 'Tus aperturas', ap.seguras.length ? 'Cambia las jugadas flojas que repites por la buena.' : ap.quedan ? 'Se preparan solas la primera vez que abres Patrones.' : 'No repites ninguna jugada floja.', !ap.seguras.length), modo('#entrenar-remate', 'jugar', 'Remata la ventaja', conv.length ? `Juega contra la máquina desde ${num(conv.length)} posiciones que tenías ganadas y se te escaparon.` : 'No hay partidas ganadas que se te hayan escapado.', !conv.length)),
    por.length > 0 && h('section', h('h2', 'Solo un tipo de error'), h('div.chips', por.map(([f, n]) => h('a.chip', { href: `#entrenar-${f.id}` }, `${f.titulo} (${num(n)})`))))));
  if (que === 'remate' && conv.length) { const x = conv[Math.floor(Math.random() * Math.min(20, conv.length))]; recado.setItem('jugar', JSON.stringify({ fen: x.fen, color: x.f.c, titulo: `Tenías el ${x.v} % contra ${x.f.riv}. Remátala.` })); location.replace('#jugar'); }
}
// Posiciones con mucha ventaja en partidas que no acabaste ganando.
function porRematar() { return deVerdad().filter(f => f.r < 1).map(f => { const v = i => f.c === 'w' ? f.wp[i] : 100 - f.wp[i]; let m = 0, i = 0; f.wp.forEach((w, k) => { if (k > 14 && k < f.wp.length - 1 && (k % 2 === 0) === (f.c === 'w') && w != null && v(k) > m) { m = v(k); i = k; } }); return m >= 82 && m < 100 ? { f, v: m, get fen() { return jugadasDe(f)[i].antes; } } : null; }).filter(Boolean); }

const marco = (titulo, sub) => { const izq = h('div.col1'), der = h('div.col2'), pr = h('p.tenue'); return { izq, der, pr, nodo: h('div.in.revision', h('header.cab', h('div', h('h1', titulo), pr), h('a.boton.peq', { href: '#entrenar' }, 'Salir')), h('div.rev2', izq, der)), sub }; };
const acaba = (host, bien, total, otra) => cambia(host, h('div.in.pag.acaba', h('h1', bien === total ? 'Todas bien' : `${num(bien)} de ${num(total)}`), h('p', bien === total ? 'Volverán dentro de unos días, para que no se te olviden.' : 'Las que has fallado volverán en la próxima sesión.'), h('div.fila', boton('Otra serie', otra, 'fuerte'), h('a.boton', { href: '#entrenar' }, 'Volver'))));

// Encontrar la jugada: vale cualquiera que casi no pierda respecto a la mejor.
function sesion(host, l, { titulo }) {
  if (!l.length) { cambia(host, h('div.in.pag', cab(titulo), h('p', 'No hay posiciones de este tipo por practicar ahora.'), h('a.boton', { href: '#entrenar' }, 'Volver'))); return; }
  const m = marco(titulo); cambia(host, m.nodo); let k = 0, bien = 0, visor, charla, vivo = true, intentos; const total = l.length;
  const pon = () => {
    if (k >= total) return acaba(host, bien, total, () => { soltar(); const n = pendientes().slice(0, 10); limpia = sesion(host, n, { titulo: 'Repite tus errores' }); });
    visor?.soltar(); charla?.soltar(); charla = null; intentos = 0; const { f, e } = l[k], d = detalle(f, e), id = cartaId(f, e); m.pr.textContent = `${k + 1} de ${total}. Contra ${f.riv}.`; cambia(m.izq); let abierto = true;
    visor = new Visor(m.izq, { blancasAbajo: f.c === 'w', motor: false }); visor.caja.classList.add('examen'); visor.carga(d.j.antes, [], 0); visor.ver = false;
    const listo = (ok, texto, extra) => { abierto = false; if (!intentos || !ok) { apuntaRepaso(id, ok); if (ok) bien++; } visor.caja.classList.remove('examen'); visor.mueve = Visor.prototype.mueve; visor.carga(d.j.antes, pasos(d.j.antes, e.mv.split(' ')), 0); visor.t.flechas([{ u: d.j.uci, t: 'mal' }, { u: e.mv.split(' ')[0], t: 'bien' }]);
      const zona = h('div'); cambia(m.der, h('div.nota.' + (ok ? 'bien' : 'tu'), h('p.que', h('b', ok ? 'Bien visto' : 'La jugada era otra')), h('p', texto), extra && h('p', extra)), h('div.nota', h('p', h('b', 'En la partida: '), d.mal), h('p', d.bien)), h('div.fila', boton(k + 1 < total ? 'Siguiente' : 'Terminar', () => { k++; pon(); }, 'fuerte', 'sig'), boton('¿Por qué?', () => { if (charla) return; charla = new Charla({ compacta: true, contexto: () => ({ partida: f, fen: visor.fen, n: e.i + 1, error: e, variante: visor.v?.js.slice(0, visor.v.k) }), alTocar: (b, u, q) => visor.variante(b, u, q) }); zona.append(charla.nodo); charla.envia('¿Por qué era mala mi jugada y cómo podía ver la buena?'); }, '', 'preguntar'), h('a.boton', { href: `#partida-${f.id}-${e.i + 1}` }, 'Ver la partida')), zona); m.der.querySelector('button').focus({ preventScroll: true }); };
    const pista = h('p.tenue'); cambia(m.der, h('div.nota', h('p.que', h('b', `Juegan ${f.c === 'w' ? 'blancas' : 'negras'}: eres tú`)), h('p', d.gana >= 2 ? 'Hay una jugada que gana algo.' : 'En la partida te equivocaste aquí.'), pista), h('div.fila', boton('Una pista', () => { const u = e.mv.split(' ')[0], c = cargar(d.j.antes).get(u.slice(0, 2)), N = { p: 'un peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' }; pista.textContent = pista.textContent ? `Sale de ${u.slice(0, 2)}.` : `Mueve ${N[c.type]}.`; intentos ||= 1; }, '', 'idea'), boton('Ver la solución', () => listo(false, 'No pasa nada: volverá pronto.'))));
    visor.mueve = async u => { if (!abierto) return; const [j] = pasos(d.j.antes, [u]); if (!j) return; visor.t.pon(j.despues, { ultima: u }); visor.t.quieto(); if (u === e.mv.split(' ')[0]) return listo(true, `${san(j.san)} es la mejor.`); if (u === d.j.uci) { intentos ||= 1; pista.textContent = 'Es la misma que jugaste en la partida. Prueba otra.'; visor.pinta(); return; }
      pista.textContent = 'Comprobando con el motor…'; const q = cargar(j.despues); if (q.isCheckmate()) return listo(true, '¡Mate!'); const [a] = await mira(d.j.antes, { nodos: 300000 }), v = q.isGameOver() ? [{ cp: 0, pv: [] }] : await mira(j.despues, { nodos: 300000 }); if (!vivo || !abierto) return;
      const x = juzgarJugada({ ...j, ply: pliesDe(d.j.antes), mejor: a, castigo: v[0] }); if (x.perdida < 5) return listo(true, `${san(j.san)} también vale.`); if (intentos >= 2) return listo(false, x.mal ?? `${san(j.san)} pierde ${num(x.perdida)} puntos.`); intentos++; pista.textContent = `${x.mal ?? `${san(j.san)} pierde ${num(x.perdida)} puntos de probabilidad de ganar.`} Prueba otra.`; setTimeout(() => vivo && abierto && visor.pinta(), 900); };
    visor.pinta(false);
  };
  let limpia; const soltar = () => { vivo = false; visor?.soltar(); charla?.soltar(); }; pon(); return () => { soltar(); limpia?.(); };
}
// Decidir deprisa si una jugada se puede hacer.
function segura(host) {
  const l = mezcla(erroresDe(elegidas({ cuantas: '0' })).filter(x => ['piezas', 'rival', 'peones', 'propias'].includes(x.fam) && x.coste >= 15 && x.e.mv).slice(0, 150)).slice(0, 10).map(x => ({ ...x, mala: Math.random() < .55 })); if (!l.length) { location.hash = '#entrenar'; return; }
  const m = marco('¿Segura o no?'); cambia(host, m.nodo); let k = 0, bien = 0, visor, t, conReloj = true;
  const pon = () => {
    clearInterval(t); if (k >= l.length) return acaba(host, bien, l.length, () => { visor?.soltar(); fin = segura(host); }); visor?.soltar(); const { f, e, mala } = l[k], d = detalle(f, e), u = mala ? d.j.uci : e.mv.split(' ')[0], [j] = pasos(d.j.antes, [u]); m.pr.textContent = `${k + 1} de ${l.length}. Aciertos: ${bien}.`; cambia(m.izq); let abierto = true;
    visor = new Visor(m.izq, { blancasAbajo: f.c === 'w', motor: false }); visor.caja.classList.add('examen'); visor.mueve = () => {}; visor.adorno = () => abierto ? { flechas: [{ u, t: 'info' }] } : {}; visor.carga(d.j.antes, [], 0); visor.t.quieto();
    const di = r => { if (!abierto) return; abierto = false; clearInterval(t); const ok = r != null && r === !mala; if (ok) bien++; apuntaRepaso(cartaId(f, e), ok); visor.caja.classList.remove('examen'); visor.mueve = Visor.prototype.mueve; const js = pasos(d.j.antes, mala ? [u, ...e.mc.split(' ')] : e.mv.split(' ')); visor.carga(d.j.antes, js, Math.min(mala ? 2 : 1, js.length));
      cambia(m.der, h('div.nota.' + (ok ? 'bien' : 'tu'), h('p.que', h('b', r == null ? 'Se acabó el tiempo' : ok ? 'Correcto' : mala ? 'No era segura' : 'Sí se podía')), h('p', mala ? d.mal : `${linea(js.map(q => ({ san: q.san })), pliesDe(d.j.antes), 5)} era lo mejor. En la partida jugaste ${san(d.j.san)}.`), mala && h('p', d.bien)), h('div.fila', boton(k + 1 < l.length ? 'Siguiente' : 'Terminar', () => { k++; pon(); }, 'fuerte', 'sig'), h('a.boton', { href: `#partida-${f.id}-${e.i + 1}` }, 'Ver la partida'))); m.der.querySelector('button').focus({ preventScroll: true }); };
    const barra = h('i', { style: { width: '100%' } }); cambia(m.der, h('div.nota', h('p.que', h('b', `Juegan ${f.c === 'w' ? 'blancas' : 'negras'}: ¿puedes jugar ${san(j.san)}?`)), h('p.tenue', segun({ inicio: 'Mira primero quién ataca la casilla de llegada y qué dejas de defender.', club: 'Busca la mejor respuesta del rival antes de decidir.', avanzado: 'Cuenta con las intermedias y con lo que deja de cubrir la pieza que mueve.' })), h('div.barra-av', { hidden: !conReloj }, barra)), h('div.fila.gran', boton('Es segura', () => di(true), 'fuerte azul'), boton('Me cuesta caro', () => di(false), 'fuerte')), h('label.casilla', h('input', { type: 'checkbox', id: 'conreloj', checked: conReloj, onchange: x => { conReloj = x.target.checked; barra.parentNode.hidden = !conReloj; if (conReloj) corre(); else clearInterval(t); } }), 'Con 8 segundos por jugada'));
    const corre = () => { const ini = performance.now(); clearInterval(t); t = setInterval(() => { const q = 1 - (performance.now() - ini) / 8000; barra.style.width = `${Math.max(0, 100 * q)}%`; if (q <= 0) di(null); }, 100); }; if (conReloj) corre();
  };
  let fin; pon(); return () => { clearInterval(t); visor?.soltar(); fin?.(); };
}
// Sustituir la jugada floja habitual por una buena.
function aperturas(host) {
  const l = flojas(deVerdad()).seguras.slice(0, 10), m = marco('Tus aperturas'); cambia(host, m.nodo); let k = 0, bien = 0, visor, vivo = true;
  const pon = async () => { if (k >= l.length) return acaba(host, bien, l.length, () => { visor?.soltar(); fin = aperturas(host); }); visor?.soltar(); const o = l[k]; m.pr.textContent = `${k + 1} de ${l.length}. ${linea(o.camino.map(s => ({ san: s })), 0, 40)}`; cambia(m.izq); let abierto = true;
    visor = new Visor(m.izq, { blancasAbajo: o.c === 'w' }); visor.caja.classList.add('examen'); visor.mueve = () => {}; visor.carga(o.fen, [], 0); const p = h('p.tenue'); const buenas = mira(o.fen, { lineas: 4, nodos: 900000 });
    const listo = async (ok, txt) => { abierto = false; if (ok) bien++; const v = await buenas, w = victoria(v[0]), b = v.filter(x => w - victoria(x) < 4), s = pliesDe(o.fen); visor.caja.classList.remove('examen'); visor.mueve = Visor.prototype.mueve; visor.pinta(); visor.t.flechas([{ u: o.uci, t: 'mal' }, ...b.map(x => ({ u: x.pv[0], t: 'bien' }))]); cambia(m.der, h('div.nota.' + (ok ? 'bien' : 'tu'), h('p.que', h('b', ok ? 'Esa es de las buenas' : 'Mejor estas')), h('p', txt), b.map(x => h('button.linea', { type: 'button', onclick: () => visor.variante(o.fen, x.pv) }, h('span', linea(pasos(o.fen, x.pv).map(q => ({ san: q.san })), s, 6)))), h('p.tenue', `Tu costumbre, ${san(o.san)}, pierde ${num(o.pierde)} puntos y te da ${num(o.puntos)} % de puntos en ${num(o.n)} partidas.`)), h('div.fila', boton(k + 1 < l.length ? 'Siguiente' : 'Terminar', () => { k++; pon(); }, 'fuerte', 'sig'))); };
    cambia(m.der, h('div.nota', h('p.que', h('b', `Juegan ${o.c === 'w' ? 'blancas' : 'negras'}`)), h('p', `Aquí sueles jugar ${san(o.san)}. ¿Qué es mejor?`), p), h('div.fila', boton('Ver la solución', () => listo(false, 'Fíjate en la idea y volveremos a ella.'))));
    visor.mueve = async u => { if (!abierto) return; const [j] = pasos(o.fen, [u]); if (!j) return; visor.t.pon(j.despues, { ultima: u }); visor.t.quieto(); if (u === o.uci) { p.textContent = 'Esa es la que juegas siempre. Prueba otra.'; visor.pinta(); return; } p.textContent = 'Comprobando con el motor…'; const v = await buenas, [r] = await mira(j.despues, { nodos: 400000 }); if (!vivo || !abierto) return; const x = victoria(v[0]) - (100 - victoria(r)); if (x < 4) listo(true, `${san(j.san)} va bien aquí.`); else { p.textContent = `${san(j.san)} también pierde ${num(x)} puntos. Prueba otra.`; visor.pinta(); } }; visor.pinta(false); };
  let fin; pon(); return () => { vivo = false; visor?.soltar(); fin?.(); };
}
