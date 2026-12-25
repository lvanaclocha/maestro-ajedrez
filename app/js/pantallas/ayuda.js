// La guía de la app, y la ventana con la ayuda de la pantalla en la que estás.
import { h, cambia, boton, num, cuantos, icono, ventana } from '../ui.js';
import { E, oye, todas, deVerdad, comparado } from '../estado.js';
import { QUE_ES, SECCIONES, PASOS, PAPELES } from '../ayuda.js';
import { Tablero } from '../tablero.js';
import { ejemplo, leyenda, cab } from './comun.js';
import { abreImportar } from './importar.js';
import { W } from '../windows.js';
import { pide } from './hoy.js';
import { OFICIAL } from './conexion.js';
export const DESCARGA = 'https://github.com/lvanaclocha/maestro-ajedrez/releases/latest', WEB = 'https://lvanaclocha.github.io/maestro-ajedrez/';
const PADRE = { partida: 'partidas', patron: 'patrones', preguntar: 'analizar', problemas: 'entrenar', adivina: 'entrenar', repertorio: 'patrones' };
const lista = s => h('dl.haz2', s.haz.map(([a, b]) => h('div', h('dt', a), h('dd', b))));
const fuera = (href, t) => h('a', { href, target: '_blank', rel: 'noopener' }, t);

// El «?» de arriba: en cada pantalla, su ayuda, sin salir de ella para no perder lo que estés haciendo. En Hoy y en Ajustes, la guía entera.
export function abreAyuda(k) {
  const s = SECCIONES.find(x => x.k === (PADRE[k] ?? k)); if (!s || k === 'hoy') { location.hash = '#ayuda'; return; }
  const v = ventana(`Ayuda: ${s.t}`, [h('p', s.que), lista(s), h('div.fila', h('a.boton', { href: '#ayuda', onclick: () => v.cerrar() }, 'Ver la guía completa'))], { ancho: '600px' });
}

// Celada de Légal, para quien aún no tiene partidas: comerse la dama pierde por mate. Los porcentajes son los que da Stockfish.
const LEGAL = { fen: 'rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5', mal: 'g4d1', bien: 'd6e5' };
function comoSeLee(peor, tabs) {
  let caja; const pts = peor ? [peor.e.a, peor.e.d] : [35, 0];
  if (peor) caja = ejemplo(peor, tabs); else { const host = h('div.mini'); caja = h('div.ejemplo', host, h('span', h('b', 'La celada de Légal'), h('span', 'Las negras se comen la dama con 5…Axd1 y reciben mate: 6.Axf7+ Re7 7.Cd5.'), h('span', 'Había que jugar 5…dxe5, que solo pierde un peón.'))); requestAnimationFrame(() => { if (!host.isConnected) return; const b = new Tablero(host, { blancasAbajo: false, coordenadas: false }); b.pon(LEGAL.fen, { animado: false, flechas: [{ u: LEGAL.mal, t: 'mal' }, { u: LEGAL.bien, t: 'bien' }] }); tabs.push(b); }); }
  return h('div.muestra', h('div', leyenda(), caja), h('div', h('p', 'La flecha roja es la jugada que se hizo. La azul, la que había que hacer.'),
    h('p', 'El coste se mide en ', h('b', 'puntos de probabilidad de ganar'), `. ${peor ? 'En este error tuyo' : 'En este ejemplo'} baja del ${num(pts[0])} % al ${num(pts[1])} %: cuesta ${num(pts[0] - pts[1])} puntos.`),
    h('p', 'Con 10 puntos o más cuenta como error, y con 20 o más es grave. Por eso todo sale ordenado: primero lo que más partidas te está costando.')));
}

const dudas = () => { const web = E.casa === 'web'; return [
  ['¿Es gratis? ¿Tengo que registrarme?', web ? 'Es gratis, no tiene anuncios y no pide registro. Es software libre: el código está en GitHub, a la vista de cualquiera.' : 'La app no cobra nada. Dentro de Claude, las preguntas al entrenador gastan del uso de tu plan.'],
  ['Los comentarios me parecen muy básicos, o demasiado técnicos', ['Se escriben para tu nivel, que sale de tu ELO. En ', h('a', { href: '#ajustes' }, 'Ajustes'), ' puedes subirlo o bajarlo.']],
  ['¿Necesito una IA?', web ? ['No. Los errores, los patrones y los ejercicios salen del motor y de reglas. Conectar una sirve para conversar: preguntar con tus palabras, repreguntar y que te explique las ideas. Se conecta en ', h('a', { href: '#ajustes' }, 'Ajustes'), '.'] : 'No tienes que hacer nada: aquí el entrenador usa tu cuenta de Claude. Los errores, los patrones y los ejercicios salen del motor y de reglas.'],
  ['¿Qué se le envía a la IA?', `Tu pregunta, la posición y los datos de tus partidas que hacen falta para contestar, no todo tu historial. ${web ? 'Va directamente al servicio que hayas conectado: la app no tiene servidores propios por los que pasar.' : 'Todo pasa por tu cuenta de Claude.'}`],
  W && ['¿Puedo usar mi plan de ChatGPT?', ['Sí, si es Plus o Pro. En ', h('a', { href: '#ajustes' }, 'Ajustes'), ', «Continuar con ChatGPT» abre tu navegador, aceptas y vuelves. Las preguntas gastan de tu plan. Con la cuenta gratuita OpenAI no lo permite; si dice que no puedes continuar, mira qué correo sale en esa página. La cuenta gratuita de ChatGPT y las de Claude y Gemini no se pueden enchufar a otros programas, pero en Analizar, «Usar mi suscripción» prepara la pregunta para que la lleves a tu chat.']],
  web && !W && ['¿Puedo usar mi suscripción de ChatGPT, Claude o Gemini?', ['No se puede enchufar a una web como esta (lo explican ', fuera(OFICIAL.claude, 'Anthropic'), ' y ', fuera(OFICIAL.openai, 'OpenAI'), '), pero sí aprovecharla: en Analizar, «Usar mi suscripción» prepara la pregunta con la posición y tus datos, la pegas en tu chat y traes la respuesta para verla en el tablero.']],
  ['¿De dónde salen los problemas y las partidas de maestros?', 'De las bases abiertas de Lichess: problemas de partidas reales y retransmisiones de torneos desde 2020. Las estadísticas de aperturas cuentan 183.000 partidas entre jugadores de 2.300 puntos o más. Se descargan la primera vez que las usas y quedan guardadas.'],
  ['¿Me puedo fiar de lo que dice?', 'Las valoraciones y las mejores jugadas son de Stockfish. La IA pone las palabras y puede equivocarse al explicar; por eso las jugadas que cita se comprueban con el motor y la app te avisa si alguna no cuadra. Para poder mirar miles de partidas, el primer análisis es rápido y puede dejarse algún error; cuando tienes una posición delante, el motor la mira mucho más a fondo.'],
  ['He jugado partidas nuevas y no salen', W ? 'El programa mira cada pocos minutos si has jugado, siempre que esté en marcha y ya tengas alguna partida de ese sitio. Si tienes prisa, en Partidas, «Añadir partidas» y «Traer las nuevas». Chess.com puede tardar unas horas en publicar las más recientes.' : web ? 'En Partidas, «Añadir partidas» y luego «Traer las nuevas». Chess.com puede tardar unas horas en publicar las más recientes.' : 'En Partidas, «Añadir partidas»: descarga el fichero y elígelo ahí mismo. Las que ya estén no se repiten.'],
  ['¿Dónde se guardan mis datos?', E.almacen.tipo === 'claude' ? 'En tu cuenta de Claude, en privado, y los ves en todos tus aparatos.' : [W ? 'Solo en este ordenador. Al actualizar el programa se quedan como están; al desinstalarlo te pregunta si quieres borrarlos.' : 'Solo en este aparato, en el navegador. Si borras sus datos, se pierden.', ' Para llevarlos a otro, guarda una copia en ', h('a', { href: '#ajustes' }, 'Ajustes'), ' y recupérala allí.']],
  W && ['¿La puedo usar también en el móvil o la tableta?', ['Sí, abriendo ', fuera(WEB, 'la versión web'), ' allí. Lo que haces en cada aparato no se junta solo: guarda una copia en ', h('a', { href: '#ajustes' }, 'Ajustes'), ' y recupérala en el otro.']],
  web && !W && ['¿Cómo la instalo en el móvil, la tableta o el ordenador?', [h('b', 'iPhone y iPad: '), 'ábrela en Safari, toca Compartir y luego «Añadir a pantalla de inicio». ', h('b', 'Android: '), 'en el menú de Chrome, «Instalar aplicación». ', h('b', 'Windows: '), 'hay un ', fuera(DESCARGA, 'programa propio'), ', más rápido y con más cosas. ', h('b', 'Mac: '), 'en Chrome o Edge, el icono de instalar que sale en la barra de direcciones. Una vez abierta, funciona también sin conexión, salvo para traer partidas y hablar con la IA.']],
].filter(Boolean); };

export function ayuda(host) {
  const tabs = [], n = todas().length, listas = deVerdad().length, l = listas ? comparado().c.familias.flatMap(x => x.lista).filter(x => x.e.mv).sort((a, b) => b.coste - a.coste) : [], peor = l[0];
  const hecho = [n ? `Ya tienes ${cuantos(n, 'partida')}.` : '', n ? listas < n ? `Van ${num(listas)} de ${num(n)}.` : 'Ya están todas analizadas.' : '', ''], accion = [boton(n ? 'Añadir más' : 'Traer mis partidas', abreImportar, n ? 'peq' : 'fuerte peq', 'mas'), null, listas ? h('a.boton.peq', { href: '#hoy' }, 'Ir a Hoy') : null];
  // En el móvil las secciones salen plegadas, para que la guía no se haga eterna.
  const ancho = matchMedia('(min-width: 760px)').matches, sobre = ['¿Por qué es mala esta jugada?', '¿Qué plan tenía que seguir?', '¿Repito este error?'], general = ['Céntrate en mis últimas partidas: ¿qué errores sigo repitiendo?', '¿Cómo mejoro? Dime por dónde empezar', '¿Qué me pasa con el reloj?', '¿Qué hago mal en las aperturas?'];
  const chips = (q, x) => listas ? h('div.chips', q.map(t => h('button.chip', { type: 'button', onclick: () => pide(t, x) }, t))) : h('ul', q.map(t => h('li', t)));
  cambia(host, h('div.in.pag.guia', cab('Cómo funciona', QUE_ES),
    h('section', h('h2', 'Empieza por aquí'), h('ol.empieza', ['Trae tus partidas', 'Deja que el motor las mire', 'Mira qué repites y practícalo'].map((t, i) => h('li', h('h3', t), h('p', PASOS[i]), hecho[i] && h('p.tenue', hecho[i]), accion[i])))),
    h('section', h('h2', 'Cómo leer un error'), comoSeLee(peor, tabs)),
    h('section', h('h2', 'Quién encuentra tus errores y qué hace la IA'), h('div.dos.papeles', PAPELES.map(([t, l]) => h('div', h('h3', t), l.map(x => h('p', x)))))),
    h('section', h('h2', 'Qué puedes hacer en cada sección'), h('div.dos.secciones', SECCIONES.map(s => h('details.secc', { open: ancho }, h('summary', icono(s.k, 24), h('span', h('h3', s.t), h('span', s.que))), lista(s), h('a.boton.peq', { href: '#' + s.k }, `Ir a ${s.t}`))))),
    h('section', h('h2', 'Qué puedes preguntarle'), h('p', 'Sobre tu juego en general:'), chips(general), h('p', peor ? 'Delante de una posición. Toca una y la verás con el error más caro de tus últimas partidas:' : 'Delante de una posición:'), chips(sobre, peor)),
    h('section', h('h2', 'Dudas frecuentes'), h('div.dudas', dudas().map(([p, r]) => h('details', h('summary', p), h('p', r)))))));
  const o = oye('fichas', () => { if (!n && todas().length) { o(); fin = ayuda(host); } }); let fin; return () => { o(); fin?.(); tabs.forEach(t => t.soltar()); };
}
