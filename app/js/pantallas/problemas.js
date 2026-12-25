// Problemas de la base abierta de Lichess, elegidos por lo que más te cuesta en tus partidas y ajustados a tu nivel.
import { h, cambia, boton, num, icono } from '../ui.js';
import { E, recuerda, deVerdad, apuntaRepaso, guardaPerfil } from '../estado.js';
import { TEMAS, tema, medida } from '../nucleo/temas.js';
import { cargar } from '../nucleo/tablero.js';
import { linea, san } from '../nucleo/texto.js';
import { Visor, pasos, pliesDe } from '../visor.js';
import { Charla } from '../charla.js';
import { texto } from '../coleccion.js';
import { cab, marco, acaba, mezcla } from './comun.js';

const SERIE = 10, MIN = 500, MAX = 2900;
const lee = async t => (await texto(`problemas/${t}`)).split('\n').map(l => { const [id, r, f, mv, mas] = l.split(','), p = f.split(' '); return { id, r: +r, fen: [...p.slice(0, 4), '0', p[4]].join(' '), mv: mv.split(' '), t, mas: mas ? mas.split('.').map(i => TEMAS[i].id) : [] }; });
const carta = p => `p:${p.t}:${p.id}`;
// Tu nivel en problemas: empieza en tu ELO y se mueve con cada resultado, deprisa al principio.
export const nivel = () => { const p = E.perfil.problemas; if (p?.r) return p; return { r: Math.max(MIN, Math.min(MAX, deVerdad().find(f => f.ey)?.ey ?? 1200)), n: 0, ok: 0, t: {}, h: [] }; };
function apunta(p, ok) {
  const a = nivel(), k = a.n < 20 ? 70 : a.n < 60 ? 40 : 24, r = Math.max(MIN, Math.min(MAX, a.r + k * ((ok ? 1 : 0) - 1 / (1 + 10 ** ((p.r - a.r) / 400))))), [n, b] = a.t[p.t] ?? [0, 0]; apuntaRepaso(carta(p), ok);
  guardaPerfil({ problemas: { r, n: a.n + 1, ok: a.ok + ok, t: { ...a.t, [p.t]: [n + 1, b + ok] }, h: [...a.h, Math.round(r)].slice(-300) } }); return r - a.r;
}
// Lo que más te ha costado en tus últimas partidas, repartido por temas.
export const tuyos = () => recuerda('temas', () => medida(deVerdad().slice(0, 400).flatMap(f => f.err.filter(e => e.mio).map(e => ({ causa: e.id, coste: e.a - e.d })))));

// Elige una serie: los que fallaste y ya tocan, y luego nuevos cerca de tu nivel, repartidos entre los temas según lo que te cuestan.
async function elige(cual, n = SERIE) {
  const { r } = nivel(), l = cual ? [{ id: cual, parte: 1 }] : tuyos().slice(0, 6), base = l.length ? l : TEMAS.slice(0, 5).map(t => ({ id: t.id, parte: 1 })), tot = base.reduce((a, x) => a + x.parte, 0), cupo = base.map(x => ({ id: x.id, q: n * x.parte / tot })); cupo.forEach(x => { x.k = Math.floor(x.q); }); for (const x of [...cupo].sort((a, b) => (b.q - b.k) - (a.q - a.k))) { if (cupo.reduce((a, y) => a + y.k, 0) >= n) break; x.k++; }
  const o = await Promise.all(cupo.filter(x => x.k).map(async x => { const t = await lee(x.id), toca = t.filter(p => { const c = E.repaso[carta(p)]; return c && !c.n && c.t <= Date.now(); }).slice(0, Math.ceil(x.k / 3)), nuevos = t.filter(p => !E.repaso[carta(p)]).map(p => ({ p, d: Math.abs(p.r - r + 40) + 60 * Math.random() })).sort((a, b) => a.d - b.d).map(y => y.p); return [...toca, ...nuevos].slice(0, x.k); }));
  return mezcla(o.flat());
}

export function problemas(host, [cual] = []) {
  if (cual === 'mezcla' || tema(cual)) { let fin; const t = tema(cual)?.id; cambia(host, h('div.in.pag', cab(tema(cual)?.nombre ?? 'Problemas a tu medida', 'Preparando los problemas…'))); let vivo = true; empieza(host, t).then(f => { if (vivo) fin = f; else f?.(); }); return () => { vivo = false; fin?.(); }; }
  const a = nivel(), l = tuyos(), top = l.slice(0, 5), parte = top.reduce((x, y) => x + y.parte, 0), grupos = [...new Set(TEMAS.map(t => t.grupo))], ult = a.h.length >= 20 ? Math.round(a.r - a.h.at(-20)) : null;
  cambia(host, h('div.in.pag', cab('Problemas a tu medida', 'Posiciones de partidas de otras personas, elegidas por lo que más te cuesta en las tuyas. Cuantas más resuelvas, antes las reconocerás jugando.'),
    a.n > 0 && h('div.cifras', h('div', h('b', num(a.r)), h('span', `tu nivel en problemas${ult ? `; ${ult > 0 ? 'has subido' : 'has bajado'} ${num(Math.abs(ult))} en los últimos 20` : ''}`)), h('div', h('b', `${num(100 * a.ok / a.n)} %`), h('span', `resueltos a la primera de ${num(a.n)}`))),
    h('div.fila', h('a.boton.fuerte.grande', { href: '#problemas-mezcla' }, icono('pieza', 20), `Empezar una serie de ${SERIE}`), h('a.boton', { href: '#entrenar' }, 'Volver')),
    h('section', h('h2', top.length ? 'Tu mezcla' : 'Para empezar'), h('p.tenue', top.length ? 'Sale de los errores de tus últimas 400 partidas. Cambia sola cuando cambias tú.' : 'Cuando tengas partidas analizadas, la mezcla saldrá de tus errores.'),
      top.length > 0 && h('div.orden.mezcla', top.map(x => { const t = tema(x.id), [n, b] = a.t[x.id] ?? [0, 0]; return h('a.pat', { href: `#problemas-${x.id}` }, h('span', h('b', t.nombre), h('small', `${t.que}${n ? ` Llevas ${num(b)} de ${num(n)}.` : ''}`)), h('span.peso', h('i', { style: { width: `${100 * x.parte / top[0].parte}%` } }), h('em', `${num(100 * x.parte / parte)} %`))); }))),
    h('section', h('h2', 'Elegir un tema'), grupos.map(g => [h('h3', g), h('div.chips', TEMAS.filter(t => t.grupo === g).map(t => h('a.chip', { href: `#problemas-${t.id}`, title: t.que }, t.nombre)))])),
    h('p.tenue', 'Problemas de la base abierta de Lichess, de dominio público.')));
}

async function empieza(host, cual) {
  let l; try { l = await elige(cual); } catch (e) { console.warn(e); cambia(host, h('div.in.pag', cab('Problemas a tu medida'), h('p', 'No he podido traer los problemas. La primera vez hace falta conexión; después quedan guardados.'), h('div.fila', boton('Probar otra vez', () => empieza(host, cual), 'fuerte'), h('a.boton', { href: '#entrenar' }, 'Volver')))); return null; }
  if (!l.length) { cambia(host, h('div.in.pag', cab(cual ? tema(cual).nombre : 'Problemas a tu medida'), h('p', 'Ya has hecho todos los de este tema. Los que fallaste volverán cuando les toque.'), h('a.boton', { href: '#problemas' }, 'Elegir otro'))); return null; }
  return serie(host, l, cual);
}
function serie(host, l, cual) {
  const m = marco(cual ? tema(cual).nombre : 'Problemas a tu medida', '#problemas'); cambia(host, m.nodo); let k = 0, bien = 0, visor, charla, vivo = true, otra, reloj; const de0 = nivel().r;
  const soltar = () => { vivo = false; clearTimeout(reloj); visor?.soltar(); charla?.soltar(); };
  const pon = () => {
    clearTimeout(reloj); visor?.soltar(); visor = null; charla?.soltar(); charla = null; if (k >= l.length) { const d = Math.round(nivel().r - de0); acaba(host, bien, l.length, () => { empieza(host, cual).then(f => { otra = f; }); }, `Tu nivel en problemas ${d > 0 ? `sube ${num(d)}: ahora es` : d < 0 ? `baja ${num(-d)}: ahora es` : 'se queda en'} ${num(nivel().r)}.${bien < l.length ? ' Los que has fallado volverán.' : ''}`); return; }
    const p = l[k], js = pasos(p.fen, p.mv), yo = js[1].color, pr = p; m.pr.textContent = `${k + 1} de ${l.length}`; cambia(m.izq); let n = 1, abierto = false, fallo = false; const pista = h('p.tenue', { role: 'status' });
    visor = new Visor(m.izq, { blancasAbajo: yo === 'w', motor: false }); visor.caja.classList.add('examen'); visor.mueve = () => {}; visor.carga(p.fen, [], 0); visor.t.quieto();
    const pinta = q => { const j = js[q - 1]; visor.t.pon(j.despues, { ultima: j.uci }); if (q % 2 && q < js.length) { abierto = true; visor.t.mover(u => prueba(u)); } else visor.t.quieto(); }, quien = yo === 'w' ? 'blancas' : 'negras';
    reloj = setTimeout(() => vivo && pinta(1), 650);
    const cierra = () => { abierto = false; const d = apunta(pr, !fallo); if (!fallo) bien++; visor.caja.classList.remove('examen'); visor.mueve = Visor.prototype.mueve; visor.carga(p.fen, js, js.length); const nom = [p.t, ...p.mas].map(t => tema(t)), zona = h('div');
      cambia(m.der, h('div.nota.' + (fallo ? 'tu' : 'bien'), h('p.que', h('b', fallo ? 'La solución era otra' : 'Resuelto'), h('span', `${d >= 0 ? '+' : '−'}${num(Math.abs(d))}, ahora ${num(nivel().r)}`)), h('p', h('b', linea(js.slice(1).map(j => ({ san: j.san })), pliesDe(js[1].antes), 10))), h('p', `${nom[0].nombre}. ${nom[0].que}${nom.length > 1 ? ` También: ${nom.slice(1).map(t => t.nombre.toLowerCase()).join(', ')}.` : ''}`)),
        h('div.fila', boton(k + 1 < l.length ? 'Siguiente' : 'Terminar', () => { k++; pon(); }, 'fuerte', 'sig'), boton('¿Por qué?', () => { if (charla) return; charla = new Charla({ compacta: true, contexto: () => ({ fen: visor.fen, yo }), alTocar: (b, u, q) => visor.variante(b, u, q) }); visor.carga(p.fen, js, 1); zona.append(charla.nodo); charla.envia(`Explícame la idea de este problema: ¿por qué funciona ${san(js[1].san)}?`); }, '', 'preguntar'), h('a.boton', { href: `https://lichess.org/training/${p.id}`, target: '_blank', rel: 'noopener' }, 'Verlo en Lichess')), zona); m.der.querySelector('button').focus({ preventScroll: true }); };
    const N = { p: 'un peón', n: 'un caballo', b: 'un alfil', r: 'una torre', q: 'la dama', k: 'el rey' };
    cambia(m.der, h('div.nota', h('p.que', h('b', `Juegan ${quien}: eres tú`), h('span', `Dificultad ${num(p.r)}`)), h('p', E.repaso[carta(p)] ? 'Este se te resistió otro día.' : 'Encuentra la mejor jugada.'), pista), h('div.fila', boton('Una pista', () => { fallo = true; const j = js[n], c = cargar(j.antes).get(j.uci.slice(0, 2)); pista.textContent = pista.dataset.n ? `Mueve ${N[c.type]} de ${j.uci.slice(0, 2)}.` : tema(p.t).que; pista.dataset.n = 1; }, '', 'idea'), boton('Ver la solución', () => { fallo = true; clearTimeout(reloj); cierra(); })));
    const prueba = u => { if (!abierto) return; const j = js[n], [q] = pasos(j.antes, [u]); if (!q) return; const vale = q.uci === j.uci || cargar(q.despues).isCheckmate();
      if (!vale) { fallo = true; abierto = false; visor.t.pon(q.despues, { ultima: q.uci }); visor.t.quieto(); pista.textContent = `${san(q.san)} no es. Mira otra vez: jaques, capturas y amenazas, en ese orden.`; reloj = setTimeout(() => vivo && pinta(n), 900); return; }
      if (q.uci !== j.uci) { js.splice(n, js.length, q); } abierto = false; visor.t.pon(q.despues, { ultima: q.uci }); visor.t.quieto(); if (n >= js.length - 1) return cierra(); n += 2; pista.textContent = 'Bien. Sigue.'; reloj = setTimeout(() => vivo && pinta(n), 550); };
  };
  pon(); return () => { soltar(); otra?.(); };
}
