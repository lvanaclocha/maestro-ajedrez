// Adivina la jugada: recorres una partida de maestros del lado del que gana y propones cada jugada antes de verla.
import { h, cambia, boton, grupo, num, cuantos, icono } from '../ui.js';
import { E, deVerdad, recuerda, guardaPerfil } from '../estado.js';
import { familias, recorre, INICIAL } from '../nucleo/repertorio.js';
import { juzgarJugada } from '../nucleo/partida.js';
import { cargar } from '../nucleo/tablero.js';
import { apertura, linea, san } from '../nucleo/texto.js';
import { victoria } from '../nucleo/uci.js';
import { Visor, pasos } from '../visor.js';
import { Charla } from '../charla.js';
import { mira } from '../motor.js';
import { partidasDe, partidaDe, corto, enlace, ORIGEN } from '../maestros.js';
import { filaMaestra } from './repertorio.js';
import { cab, marco } from './comun.js';

const DESDE = 10, TOPE = 18, NODOS = 300000;
export function adivina(host, [id] = []) { let limpia, vivo = true; const abre = () => (id ? partidaDe(id).then(p => { if (vivo) { if (p) limpia = juega(host, p); else location.hash = '#adivina'; } }) : elegir(host, () => vivo)).catch(e => { console.warn(e); if (vivo) cambia(host, h('div.in.pag', cab('Adivina la jugada'), h('p', 'No he podido traer las partidas. La primera vez hace falta conexión; después quedan guardadas.'), h('div.fila', boton('Probar otra vez', abre, 'fuerte'), h('a.boton', { href: '#entrenar' }, 'Volver')))); }); cambia(host, h('div.in.pag', cab('Adivina la jugada', 'Buscando partidas de tus aperturas…'))); abre(); return () => { vivo = false; limpia?.(); }; }

// Cuántas jugadas comparten dos caminos, para poner antes las partidas que más se parecen a lo que tú juegas.
const juntas = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
async function elegir(host, sigue) {
  const fs = deVerdad(), tus = recuerda('familiasTodas', () => { const l = fs.slice(0, 1500); return ['w', 'b'].flatMap(c => familias(l, c).slice(0, 6).map(x => ({ ...x, c, eco: x.l.map(f => f.eco?.[0]).find(Boolean) }))); }), hechas = E.perfil.adivina ?? {}, notas = Object.values(hechas);
  const grupos = []; for (const x of tus.sort((a, b) => b.n - a.n)) { const L = [...new Set(x.l.map(f => f.eco?.[0]).filter(q => /[A-E]/.test(q ?? '')))]; const l = (await Promise.all(L.map(partidasDe))).flat().filter(p => p.c === x.c).map(p => ({ p, q: juntas(x.camino, p.m.split(' ', 14)) })).filter(y => y.q >= Math.min(2, x.camino.length)).sort((a, b) => !!hechas[a.p.id] - !!hechas[b.p.id] || b.q - a.q || Math.max(b.p.eb, b.p.en) - Math.max(a.p.eb, a.p.en)).slice(0, 3).map(y => y.p); if (l.length) grupos.push({ ...x, l }); if (grupos.length >= 6) break; } if (!sigue()) return;
  if (!grupos.length) for (const [L, t] of [['C', 'Partidas abiertas'], ['B', 'Defensas semiabiertas'], ['D', 'Gambito de dama']]) grupos.push({ titulo: t, l: (await partidasDe(L)).slice(0, 4) }); if (!sigue()) return; let color = 'todo';
  const lista = h('div.apartados'), pinta = () => cambia(lista, grupos.filter(g => color === 'todo' || !g.c || g.c === color).map(g => h('section', h('h2', g.titulo ?? `${apertura(g.nombre)}, con ${g.c === 'w' ? 'blancas' : 'negras'}`), g.n && h('p.tenue', `La has jugado ${cuantos(g.n, 'vez', 'veces')} en tus últimas partidas.`), h('div.lista', g.l.map(filaMaestra))))); pinta();
  cambia(host, h('div.in.pag', cab('Adivina la jugada', 'Te sientas en el lado del que ganó. Antes de cada jugada propones la tuya, la comparas con la del maestro y ves la diferencia.'), notas.length > 0 && h('div.cifras', h('div', h('b', num(notas.length)), h('span', notas.length === 1 ? 'partida hecha' : 'partidas hechas')), h('div', h('b', `${num(notas.reduce((a, x) => a + x.p, 0) / notas.length)} %`), h('span', 'tu nota media'))), grupos.some(g => g.c) && h('div.fila', grupo([['todo', 'Todas'], ['w', 'Con blancas'], ['b', 'Con negras']], color, v => { color = v; pinta(); }, 'Color'), h('a.boton', { href: '#repertorio' }, 'Tu repertorio')), lista, h('p.tenue', ORIGEN)));
}

function juega(host, p) {
  const js = recorre(p.m.split(' ')), yo = p.c, el = corto(yo === 'w' ? p.b : p.n), otro = corto(yo === 'w' ? p.n : p.b), m = marco(`${el} gana a ${otro}`, '#adivina'), ctl = new AbortController(); cambia(host, m.nodo); m.pr.textContent = `${p.torneo}${p.torneo.includes(p.a) ? '' : `, ${p.a}`}`;
  const mio = i => js[i]?.color === yo, w = i => yo === 'w' ? p.w[i] : p.w[i] == null ? null : 100 - p.w[i]; let i = DESDE; while (!mio(i)) i++; let vivo = true, reloj, charla, abierto = false; const notas = [], visor = new Visor(m.izq, { blancasAbajo: yo === 'w', motor: false });
  const total = (() => { let n = 0; for (let k = i; k < js.length && n < TOPE; k += 2) { n++; if (w(k) > 97 && w(k + 2) > 97) break; } return n; })(), puntos = () => notas.reduce((a, x) => a + x.n, 0), marcador = () => h('span', notas.length ? `${num(puntos())} de ${num(3 * notas.length)} puntos` : `${total} jugadas por adivinar`);
  visor.caja.classList.add('examen'); visor.mueve = () => {}; visor.carga(INICIAL, js, 0); visor.t.quieto();
  const pon = (n, seguir) => { visor.n = n; const u = js[n - 1]; visor.t.pon(u?.despues ?? INICIAL, { ultima: u?.uci }); visor.t.quieto(); seguir?.(); };
  const pregunta = ultimo => {
    if (!vivo) return; if (notas.length >= total || i >= js.length) return final(); const j = js[i], pista = h('p.tenue', { role: 'status' }); charla?.soltar(); charla = null;
    // El motor empieza a mirar la posición mientras piensas.
    const mejor = mira(j.antes, { nodos: NODOS, senal: ctl.signal }).then(l => l[0]), suya = cargar(j.despues).isGameOver() ? Promise.resolve(null) : mira(j.despues, { nodos: NODOS, senal: ctl.signal }).then(l => l[0]); mejor.catch(() => {}); suya.catch(() => {});
    pon(i, () => { abierto = true; visor.t.mover(u => prueba(u)); });
    cambia(m.der, h('div.nota', h('p.que', h('b', `${linea([{ san: js[i - 1].san }], i - 1)}. ¿Qué juegas?`), marcador()), ultimo && h('p.tenue', ultimo), pista), h('div.fila', boton('Verla', () => { if (abierto) { abierto = false; cuenta(null, 0, null); } }), boton('Terminar', final, 'suave')));
    const prueba = async u => {
      if (!abierto) return; const [q] = pasos(j.antes, [u]); if (!q) return; abierto = false; if (q.uci === j.uci) { pon(i + 1); return cuenta(q, 3, null); }
      visor.t.pon(q.despues, { ultima: q.uci }); visor.t.quieto(); pista.textContent = 'Comparando con la del maestro…';
      try { const fin = cargar(q.despues), [a, b, c] = await Promise.all([mejor, suya, fin.isGameOver() ? [{ cp: 0, pv: [] }] : mira(q.despues, { nodos: NODOS, senal: ctl.signal })]); if (!vivo) return; const x = fin.isCheckmate() ? { perdida: 0 } : juzgarJugada({ ...q, ply: i, mejor: a, castigo: c[0] }), dm = b ? 100 - victoria(b) : 100, d = fin.isCheckmate() ? 0 : Math.max(0, dm - (100 - victoria(c[0]))); cuenta(q, d < 2 ? 3 : d < 5 ? 2 : d < 10 ? 1 : 0, { x, d, dm }); } catch (e) { if (e.name !== 'AbortError') { console.warn(e); cuenta(q, 1, null); } }
    };
    const cuenta = (q, n, r) => {
      notas.push({ i, n, q, r }); const igual = q?.uci === j.uci, suyaTxt = linea([{ san: j.san }], i), miaTxt = q && linea([{ san: q.san }], i), sigue = () => { i += 2; pon(i - 1); if (i - 1 < js.length) reloj = setTimeout(() => pregunta(), 700); else final(); };
      if (igual) { reloj = setTimeout(() => { if (!vivo) return; if (i + 1 >= js.length) { i += 2; return final(); } i += 2; pon(i - 1); reloj = setTimeout(() => pregunta(`${suyaTxt}: igual que ${el}. +3`), 650); }, 450); return; }
      const zona = h('div'); visor.t.pon(j.antes, { flechas: [...(q ? [{ u: q.uci, t: n >= 2 ? 'info' : 'mal' }] : []), { u: j.uci, t: 'bien' }] }); visor.t.quieto();
      cambia(m.der, h('div.nota.' + (n >= 2 ? 'bien' : 'tu'), h('p.que', h('b', `${el} jugó ${suyaTxt}`), h('span', `+${n}`)), q ? h('p', n === 3 ? `Tu ${miaTxt} vale lo mismo: buena jugada.` : n === 2 ? `Tu ${miaTxt} también es buena, solo un poco peor (${num(r.d)} puntos).` : r ? `Tu ${miaTxt} deja ${num(r.d)} puntos menos de probabilidad de ganar.` : `Tu ${miaTxt} es distinta.`) : h('p', 'Fíjate en qué consigue y sigue.'), n < 2 && r?.x?.mal && h('p', r.x.mal), n < 2 && r?.x?.bien && h('p', r.x.bien)),
        h('div.fila', boton('Seguir', sigue, 'fuerte', 'sig'), boton('¿Por qué?', () => { if (charla) return; charla = new Charla({ compacta: true, contexto: () => ({ fen: j.antes, yo }), alTocar: (b, u) => { visor.t.pon(pasos(b, u).at(-1)?.despues ?? b, {}); visor.t.quieto(); } }); zona.append(charla.nodo); charla.envia(`En esta partida de maestros ${el} jugó ${san(j.san)}.${q ? ` Yo pensaba en ${san(q.san)}.` : ''} ¿Qué idea tiene ${san(j.san)}${q ? ' y por qué es mejor o distinta que la mía' : ''}?`); }, '', 'preguntar')), zona, h('p.tenue', marcador())); m.der.querySelector('button').focus({ preventScroll: true });
    };
  };
  const final = () => {
    clearTimeout(reloj); abierto = false; if (!notas.length) { location.hash = '#adivina'; return; } const pc = 100 * puntos() / (3 * notas.length), igual = notas.filter(x => x.q?.uci === js[x.i].uci).length, peor = notas.filter(x => x.r?.d >= 5).sort((a, b) => b.r.d - a.r.d).slice(0, 3); if (notas.length >= Math.min(5, total)) guardaPerfil({ adivina: { ...E.perfil.adivina, [p.id]: { p: Math.round(pc), n: notas.length, t: Date.now() } } });
    charla?.soltar(); charla = null; visor.caja.classList.remove('examen'); visor.mueve = Visor.prototype.mueve; visor.carga(INICIAL, js, Math.min(i, js.length));
    cambia(m.der, h('div.nota.bien', h('p.que', h('b', `Tu nota: ${num(pc)} %`), h('span', `${num(puntos())} de ${num(3 * notas.length)} puntos`)), h('p', `Has jugado lo mismo que ${el} en ${num(igual)} de ${cuantos(notas.length, 'jugada')}. ${pc >= 75 ? 'Muy cerca del maestro.' : pc >= 50 ? 'Vas por el buen camino en la mayoría.' : 'Es normal al principio: lo que cuenta es entender las diferencias.'}`)),
      peor.length > 0 && h('div', h('h3', 'Donde más os separasteis'), h('div.lista', peor.map(x => h('button.linea', { type: 'button', onclick: () => { visor.carga(INICIAL, js, x.i); visor.t.flechas([{ u: x.q.uci, t: 'mal' }, { u: js[x.i].uci, t: 'bien' }]); } }, h('b', linea([{ san: x.q.san }], x.i)), h('span', `en vez de ${linea([{ san: js[x.i].san }], x.i)}: ${num(x.r.d)} puntos`))))),
      h('div.fila', h('a.boton.fuerte', { href: '#adivina' }, icono('libro', 20), 'Otra partida'), h('a.boton', { href: enlace(p), target: '_blank', rel: 'noopener' }, 'Verla en Lichess')), h('p.tenue', 'Puedes recorrer la partida entera con las flechas. ', ORIGEN)); m.der.querySelector('.boton').focus({ preventScroll: true });
  };
  // Las primeras jugadas pasan solas para situarte.
  let k = 0; const intro = () => { if (!vivo) return; k++; pon(k); if (k < i) reloj = setTimeout(intro, 260); else reloj = setTimeout(() => pregunta(`Así llegaron hasta aquí: ${linea(js.slice(0, i).map(x => ({ san: x.san })), 0, 40)}`), 300); }; cambia(m.der, h('div.nota', h('p.que', h('b', apertura(p.ap)), marcador()), h('p', `Eres ${el}, con ${yo === 'w' ? 'blancas' : 'negras'}. Mira cómo empiezan y prepárate para elegir.`))); reloj = setTimeout(intro, 500);
  return () => { vivo = false; clearTimeout(reloj); ctl.abort(); visor.soltar(); charla?.soltar(); };
}
