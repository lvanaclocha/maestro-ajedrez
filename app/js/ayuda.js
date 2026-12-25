// Los textos de la ayuda. Los usan la guía, el «?» de cada pantalla y la IA cuando le preguntan cómo funciona la app: así dicen todos lo mismo.
import { E } from './estado.js';
import { W } from './windows.js';
const web = E.casa === 'web';
export const QUE_ES = 'Maestro de Ajedrez busca en tus partidas los errores que repites, te enseña la jugada que había que hacer y te ayuda a no volver a caer. No es un curso: aprendes sobre todo con tus propias posiciones.';
// k: pantalla e icono; que: para qué sirve; haz: [lo que quieres, cómo se hace].
export const SECCIONES = [
  { k: 'hoy', t: 'Hoy', que: 'De un vistazo, qué falla en tus partidas más recientes.', haz: [
    ['Ver tu error principal', 'Arriba tienes el tipo de error que más puntos te cuesta, con el ejemplo más caro en el tablero. Elige si miras las últimas 25 partidas, 7 días o 30 días.'],
    ['Saber si mejoras', '«Qué sigues repitiendo» compara esas partidas con las anteriores y dice qué va a más y qué va a menos.'],
    ['Ponerte una meta', 'Por ejemplo, llegar a la jugada 20 con más tiempo. Se comprueba sola con cada partida nueva.']] },
  { k: 'partidas', t: 'Partidas', que: 'Todas tus partidas, y dentro de cada una, dónde se torció.', haz: [
    ['Añadir partidas', web ? '«Añadir partidas» las trae de Lichess, de Chess.com o de un fichero PGN. «Traer las nuevas» coge solo las que faltan.' + (W ? ' Con el programa abierto, las nuevas entran solas.' : '') : '«Añadir partidas» te da el enlace para descargar el fichero de Lichess o de Chess.com, y luego lo eliges ahí mismo. También vale cualquier PGN.'],
    ['Encontrar una', 'Busca por rival o apertura y filtra por resultado o color. «Perdidas por tiempo» es un buen sitio para empezar.'],
    ['Repasarla', 'Al abrirla ves la curva, los relojes y tus errores del más caro al más barato. En cada uno, «Ver el castigo» enseña por qué falla y «Ver lo mejor», qué había que jugar.']] },
  { k: 'patrones', t: 'Patrones', que: 'Tus errores agrupados por tipo, del que más te cuesta al que menos.', haz: [
    ['Entender un tipo de error', 'Tócalo para ver qué tienen en común esas veces, tus ejemplos más caros y cómo evitarlo.'],
    ['Mirar otra época', 'Arriba eliges todo el historial, las últimas partidas, un año o un solo ritmo.'],
    ['Compararte', '«Seis capacidades» te mide con tus rivales de esas mismas partidas: 50 es igual que ellos, y más es mejor.'],
    ['Revisar tus aperturas', 'Al final salen las jugadas flojas que repites en la apertura, comprobadas con calma por el motor, y la que va mejor.'],
    ['Compararte con los maestros', '«Tu repertorio» enseña cómo puntúas en cada apertura y en qué jugada te apartas de lo que hacen los maestros. En el explorador tocas una jugada y ves qué se juega después, cómo acaban esas partidas y cuáles son las tuyas.']] },
  { k: 'entrenar', t: 'Entrenar', que: 'Ejercicios elegidos por lo que falla en tus partidas. Los que fallas vuelven pronto; los que aciertas, cada vez más tarde.', haz: [
    ['Repite tus errores', 'Encuentra la jugada que se te escapó. Puedes pedir una pista, y vale cualquier jugada casi tan buena como la mejor.'],
    ['Remata contra el reloj', 'Vuelves a posiciones que tenías ganadas y se te escaparon, con los segundos que te quedaban, y las juegas hasta el final contra un rival del mismo nivel. La app apunta cuántas rematas. Puedes empezar con el doble de tiempo.'],
    ['Problemas a tu medida', 'Casi 38.000 posiciones de partidas de otras personas. La mezcla sale de tus errores y la dificultad se ajusta a cómo te va. También puedes elegir un tema.'],
    ['¿Segura o no?', 'Decides en 8 segundos si una jugada se puede hacer. El reloj se puede quitar.'],
    ['Tus aperturas', 'Cambia por la buena esa jugada floja que haces por costumbre.'],
    ['Adivina la jugada', 'Recorres una partida de maestros de tus aperturas en el lado del que ganó. Propones cada jugada, la comparas con la suya y ves la diferencia.']] },
  { k: 'jugar', t: 'Jugar', que: 'Una partida completa contra un rival de tu nivel, con el reloj que elijas.', haz: [
    ['Elegir rival', '«Una persona» juega como alguien de entre 1.100 y 1.900 puntos de Lichess: ve lo que esa persona vería y falla donde fallaría. «La máquina» es Stockfish, con diez niveles.'],
    ['Que te avise', 'Con «Avísame si me equivoco», si una jugada te cuesta 10 puntos o más te lo explica y puedes rectificar.'],
    ['Pedir ayuda', '«Pista» te orienta y «Deshacer» vuelve atrás.'],
    ['Repasarla después', 'Al acabar se analiza y se queda en Partidas, pero no cuenta en tus patrones.']] },
  { k: 'analizar', t: 'Analizar', que: 'Delante del tablero, tu entrenador para preguntarle lo que quieras.', haz: [
    ['Elegir la posición', 'Toca el título de encima del tablero: puedes poner uno de tus errores, una partida o una posición en formato FEN.'],
    ['Preguntar', 'Por ejemplo, «¿por qué es mala esta jugada?», «¿y si juego Cf5?» o «¿repito este error?».'],
    ['Seguir la respuesta', 'Las jugadas subrayadas se tocan y se ven en el tablero.'],
    ['Probar una idea', 'Mueve tú las piezas, y con el botón del motor mira qué opina Stockfish.']] },
];
export const PASOS = [
  web ? 'Escribe tu usuario de Lichess o de Chess.com, sin contraseña, o elige un fichero PGN. Por defecto entra todo tu historial.' : 'Descarga tus partidas de Lichess o de Chess.com, sin contraseña, y elige aquí el fichero. También vale cualquier PGN.',
  'Stockfish, uno de los motores más fuertes del mundo, las mira en tu aparato, de la más reciente a la más antigua. Tarda unos segundos por partida y solo avanza con la app abierta, pero con las primeras ya puedes empezar.',
  'En Hoy verás qué error se repite más. Pregunta por qué te pasa, practica esas posiciones y vuelve después de jugar para ver si baja.',
];
// Quién hace qué: el motor y las reglas encuentran los errores; la IA solo conversa.
export const PAPELES = [
  ['El motor y unas reglas los encuentran', [
    'Stockfish mira cada jugada tuya y mide cuánto baja tu probabilidad de ganar. Si es un error, unas reglas buscan la causa en el tablero: una pieza sin defensa, una amenaza que no viste, un mate, un tenedor… También apuntan la fase de la partida, la apertura, tu reloj y si ibas ganando.',
    'Después la app los cuenta, los agrupa y los ordena por lo que te cuestan. Aquí no interviene ninguna IA: las cifras salen de contar, no de una opinión, y no gastan nada.']],
  ['La IA conversa contigo', [
    'Le preguntas con tus palabras, repreguntas y te explica las ideas. Se nota sobre todo cuando una jugada empeora la posición sin perder material: el motor sabe que es mala, pero una regla no puede contarte bien por qué.',
    'No decide ella qué jugada es buena: consulta a Stockfish y tus estadísticas. ' + (web ? 'Conectar una es opcional. Sin ella, el entrenador contesta con frases preparadas y todo lo demás funciona igual.' : 'Aquí usa tu cuenta de Claude, sin conectar nada.')]],
];
// Lo que se le cuenta a la IA para que sepa explicar la app.
export const resumenApp = () => `${QUE_ES} Secciones: ${SECCIONES.map(s => `${s.t}: ${s.que} ${s.haz.map(([a, b]) => `${a}: ${b}`).join(' ')}`).join(' | ')} | Cómo se encuentran los errores: ${PAPELES.map(([t, l]) => `${t}. ${l.join(' ')}`).join(' ')} | Ajustes (icono de arriba a la derecha): cuentas, nivel de los comentarios, la IA y las copias de los datos. | La ayuda completa se abre con el «?» de arriba.`;
