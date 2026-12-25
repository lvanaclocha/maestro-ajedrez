import { h, cambia, boton, avisa, pregunta, elige, num, cuantos } from '../ui.js';
import { E, oye, cuenta, nombres, ponCuenta, alDia, guardaPerfil, ponFichas, guardaRepaso, guardaLibro, guardaCharla, borraTodo, infla, comprime } from '../estado.js';
import { NIVELES } from '../nucleo/nivel.js';
import { IA } from '../ia/ia.js';
import { panelIA } from './conexion.js';
import { cab } from './comun.js';
import { pausa, arranca } from '../cola.js';
import { SITIOS, VELOCIDADES } from '../nucleo/importar.js';
import { W } from '../windows.js';
import { panelWindows } from './windows.js';
import { DESCARGA } from './ayuda.js';
const CODIGO = 'https://github.com/lvanaclocha/maestro-ajedrez';
async function baja(nombre, datos) { if (W) { await W.guarda(nombre, datos); return avisa('Copia guardada.'); } if (E.casa === 'claude') { const d = await window.claude.use('downloads'); if (!d) throw new Error('Aquí no se pueden guardar ficheros.'); return d.save({ filename: nombre, data: datos }); } const a = h('a', { href: URL.createObjectURL(datos), download: nombre }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
// Las copias van comprimidas (.json.gz); también se leen las antiguas, sin comprimir.
export const leeCopia = async f => { const b = new Uint8Array(await f.arrayBuffer()), o = JSON.parse(b[0] === 0x1f && b[1] === 0x8b ? await infla(b) : new TextDecoder().decode(b)); if (o.app !== 'maestro-ajedrez') throw new Error('no es una copia'); return o; };
export function ajustes(host) {
  const recupera = async f => {
    let o; try { o = await leeCopia(f); } catch { return avisa('Ese fichero no es una copia de esta app.'); }
    const q = alDia(o.perfil ?? {}), vacio = !nombres().length; guardaPerfil({ ...(vacio && q), cuentas: { ...q.cuentas, ...E.perfil.cuentas }, alias: [...new Set([...E.perfil.alias, ...q.alias])], metas: E.perfil.metas?.length ? E.perfil.metas : q.metas ?? [] });
    // Entran las que faltan, y las que aquí estaban sin analizar y en la copia ya lo están.
    const hay = new Map(E.fichas.map(x => [x.id, x])), n = o.fichas.filter(x => !hay.has(x.id) || (hay.get(x.id).sin && !x.sin)), nuevas = n.filter(x => !hay.has(x.id)).length; avisa(`Recuperando ${num(n.length)} partidas…`); await ponFichas(n);
    for (const [k, v] of Object.entries(o.repaso ?? {})) if (!E.repaso[k] || E.repaso[k].u < v.u) E.repaso[k] = v; guardaRepaso(); Object.assign(E.libro, { ...o.libro, ...E.libro }); guardaLibro();
    for (const c of o.charlas ?? []) if (!E.charlas.some(x => x.id === c.id)) guardaCharla(c); avisa(`Copia recuperada: ${num(nuevas)} partidas nuevas.`); arranca(); pinta();
  };
  // Dentro de Claude no se pueden guardar ficheros .gz: allí la copia va sin comprimir.
  const guarda = async () => { const gz = E.casa !== 'claude', t = JSON.stringify({ app: 'maestro-ajedrez', v: 2, perfil: E.perfil, repaso: E.repaso, libro: E.libro, charlas: E.charlas, fichas: E.fichas }); try { await baja(`maestro-ajedrez-${new Date().toLocaleDateString('sv')}.json${gz ? '.gz' : ''}`, new Blob([gz ? await comprime(t) : t], { type: gz ? 'application/gzip' : 'application/json' })); } catch (e) { console.warn('copia', e); if (e?.code !== 'cancelled' && e?.code !== 'declined') avisa('No se ha guardado la copia.'); } };
  const pinta = () => {
    const us = s => h('input', { type: 'text', id: 'a-' + s, value: cuenta(s), autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', onchange: e => { ponCuenta(s, e.target.value); avisa('Guardado.'); } }), fi = h('input', { type: 'file', id: 'copia', accept: '.gz,.json,application/json,application/gzip', onchange: () => recupera(fi.files[0]) });
    cambia(host, h('div.in.pag.ajustes', cab('Ajustes'),
      h('section', h('h2', 'Tus cuentas'), h('div.campos', Object.entries(SITIOS).map(([s, n]) => h('label', `Usuario de ${n}`, us(s)))), h('p.tenue', 'Solo se leen tus partidas públicas. No hace falta contraseña.')),
      W && h('section', h('h2', 'En este ordenador'), panelWindows()),
      h('section', h('h2', 'Nivel de los comentarios'), h('p', E.nivel ? `Tu ELO es de ${num(E.nivel.elo)} en ${(VELOCIDADES[E.nivel.ritmo] ?? E.nivel.ritmo).toLowerCase()}${SITIOS[E.nivel.sitio] ? ` de ${SITIOS[E.nivel.sitio]}` : ''}. Con eso, los comentarios se escriben para nivel ${NIVELES.find(x => x.id === E.nivel.id).nombre.toLowerCase()}.` : 'Cuando importes partidas se ajustará a tu ELO.'), h('label', 'Escribirlos para', elige([['', `Mi ELO${E.nivel ? ` (${NIVELES.find(x => x.id === E.nivel.id).nombre.toLowerCase()})` : ''}`], ...NIVELES.map((x, i) => [x.id, `${x.nombre} (${i ? `desde ${num(NIVELES[i - 1].hasta)}` : `hasta ${num(x.hasta)}`})`])], E.perfil.nivel ?? '', v => { guardaPerfil({ nivel: v }); avisa('Los comentarios ya van a ese nivel.'); }, 'Nivel de los comentarios', 'nivel-com'))),
      h('section', h('h2', 'La IA con la que hablas'), E.casa === 'claude' ? h('p', IA.modo ? 'Conectada con tu cuenta de Claude. Las preguntas gastan del uso de tu plan, sin coste aparte.' : 'Claude no está disponible en esta página ahora mismo. La app sigue contestando con Stockfish y tus datos.') : panelIA()),
      h('section', h('h2', 'Tus datos'), h('p', E.almacen.tipo === 'claude' ? 'Se guardan en tu cuenta de Claude, en privado, y se ven en todos tus aparatos.' : E.almacen.tipo === 'navegador' ? 'Se guardan solo en este aparato. Haz una copia de vez en cuando, y úsala para llevarlos a otro.' : 'Ahora mismo no puedo guardar datos: lo que hagas se perderá al cerrar.'), h('p.tenue', `${cuantos(E.fichas.length, "partida")}, ${num(E.charlas.length)} conversaciones.`),
        h('div.fila', boton('Guardar una copia', guarda), h('label.boton.fich', 'Recuperar una copia', fi), boton('Borrar todo', async () => { if (await pregunta('Borrar todos los datos', 'Se borrarán las partidas añadidas, las conversaciones, las metas y el progreso. No se puede deshacer.', 'Borrar todo', 'rojo')) { pausa(); await borraTodo(); location.hash = '#hoy'; location.reload(); } }, 'suave rojo', 'papelera'))),
      !W && matchMedia('(pointer: fine)').matches && h('section', h('h2', 'Programa para Windows'), h('p', 'La misma app, con el Stockfish completo para tu procesador, tus partidas nuevas entrando solas y tu plan de ChatGPT con un botón. Guarda aquí una copia y recupérala allí para llevarte lo que tienes.'), h('div.fila', h('a.boton', { href: DESCARGA, target: '_blank', rel: 'noopener' }, 'Ver el programa'))),
      h('section', h('h2', 'Con qué está hecha'), h('p', 'Software libre: ', W && [h('a', { href: 'https://stockfishchess.org', target: '_blank', rel: 'noopener' }, 'Stockfish'), ', '], h('a', { href: 'https://github.com/nmrugg/stockfish.js', target: '_blank', rel: 'noopener' }, 'Stockfish.js'), ' y chess-tactics (GPL 3), chess.js (BSD), ', h('a', { href: 'https://github.com/shaack/cm-chessboard', target: '_blank', rel: 'noopener' }, 'cm-chessboard'), ' (MIT), piezas de Colin M. L. Burnett (CC BY-SA 3.0) y tipografía Archivo (OFL). El rival que juega como una persona es ', h('a', { href: 'https://maiachess.com', target: '_blank', rel: 'noopener' }, 'Maia'), ' (GPL 3). Los problemas y los nombres de las aperturas son de ', h('a', { href: 'https://database.lichess.org', target: '_blank', rel: 'noopener' }, 'Lichess'), ' (CC0), igual que las partidas de maestros de sus retransmisiones (CC BY-SA 4.0). Toda la app se distribuye con licencia GPL 3: ', h('a', { href: CODIGO, target: '_blank', rel: 'noopener' }, 'código fuente'), '. No está afiliada a Lichess ni a Chess.com.'))));
  };
  pinta(); return oye('ia', () => { if (E.casa === 'claude') pinta(); });
}
