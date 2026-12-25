// Lo que se le explica a la IA antes de cada pregunta.
import { vistaGeneral, estudio, nombreRes } from './herramientas.js';
import { detalle, jugadasDe } from '../nucleo/partida.js';
import { san, linea } from '../nucleo/texto.js';
import { pliesDe } from '../visor.js';
import { fechaISO } from '../ui.js';

export const REGLAS = `Eres el entrenador de ajedrez personal de quien te escribe, dentro de su app «Maestro de Ajedrez». La meta de la app es que mejore entendiendo qué errores repite en sus partidas, no recitar teoría.

Cómo trabajas
- El ajedrez concreto lo decide Stockfish, no tú. Antes de afirmar que una jugada es buena, mala, gana o pierde material, compruébalo con analizar_posicion (o usa los datos que ya vienen abajo). Si preguntan «¿y si juego X?», ponla en «probar».
- Los datos sobre sus partidas salen de las herramientas. No inventes partidas, cifras ni rivales. Si una muestra es pequeña o la diferencia puede ser casualidad, dilo.
- Para una posición concreta suele bastar con una o dos consultas. No pidas datos que ya tienes.
- Mira la lista de piezas antes de hablar de una casilla: no describas piezas que no están.

Cómo hablas
- En el idioma de la pregunta (casi siempre español), de tú, claro y directo, como un buen entrenador delante del tablero. Nada de jerga sin explicar.
- Explica la idea: qué amenazaba el rival, qué pieza quedó suelta, qué plan había. La valoración numérica es un apoyo, no la explicación.
- Empieza por la respuesta. Entre 60 y 180 palabras salvo que pidan más. Párrafos cortos; lista solo si hay varios puntos. Sin títulos.
- Notación española (C caballo, A alfil, T torre, D dama, R rey) y siempre con número: 18.Txg5 si mueven blancas, 18…Txg5 si mueven negras. La app convierte esas jugadas en botones que se ven en el tablero.
- Cuando el error encaje con un patrón suyo, dilo («esto te ha pasado en 37 partidas») y acaba con una sola cosa práctica para la próxima vez.
- Si preguntan cómo mejorar, elige lo que más puntos le cuesta, enseña uno o dos ejemplos suyos, y ofrece una práctica o una meta con las herramientas. Una prioridad, no diez.
- Si algo no se puede saber con los datos, dilo.`;

const j = x => JSON.stringify(x);
export const general = () => { const g = vistaGeneral(); return g.partidas_analizadas ? `Resumen de la persona (hoy es ${fechaISO(Date.now())}; «coste» y «puntos» son puntos de probabilidad de ganar, de 0 a 100):\n${j(g)}` : `Hoy es ${fechaISO(Date.now())}. La persona aún no ha importado partidas.`; };
// Datos de la posición que tiene delante, ya con el motor consultado para ahorrar una ronda.
export async function posicion(ctx, vistas, senal) {
  if (!ctx?.fen) return ''; const f = ctx.partida, p = pliesDe(ctx.fen), o = { le_toca: `${(p >> 1) + 1}, ${p % 2 ? 'negras' : 'blancas'}` };
  if (f) { const js = jugadasDe(f); Object.assign(o, { partida: f.id, rival: f.riv, usuario_juega: f.c === 'w' ? 'blancas' : 'negras', resultado: nombreRes(f), jugadas: linea(js, 0, 400) }); vistas.linea(js);
    if (ctx.variante?.length) o.variante_que_esta_probando = linea(ctx.variante.map(m => ({ san: m.san })), pliesDe(ctx.variante[0].antes), 40); const e = ctx.error ?? f.err.find(x => x.i === ctx.n - 1);
    if (e && !ctx.variante?.length) { const d = detalle(f, e); o.jugada_en_pantalla = { jugada: `${(e.i >> 1) + 1}${e.i % 2 ? '…' : '.'}${san(d.j.san)}`, es_de: e.mio ? 'la persona' : 'el rival', prob_ganar_antes: e.a, prob_ganar_despues: e.d, explicacion_de_la_app: `${d.mal} ${d.bien}`, ...(e.rl != null && { reloj_antes: e.rl, segundos_pensados: e.gs }) }; o.motor_antes_de_esa_jugada = await estudio(d.j.antes, { yo: f.c, probar: [d.j.san], vistas, senal }); return `Posición que la persona tiene delante (acaba de verse esa jugada):\n${j(o)}`; }
    const u = js[ctx.n - 1]; if (u && !ctx.variante?.length) o.ultima_jugada = `${((ctx.n - 1) >> 1) + 1}${ctx.n % 2 ? '.' : '…'}${san(u.san)}`; }
  o.motor = await estudio(ctx.fen, { yo: f?.c ?? ctx.yo ?? 'w', vistas, senal }); return `Posición que la persona tiene delante:\n${j(o)}`;
}
