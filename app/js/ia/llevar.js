// Preguntar con tu propia suscripción: la app prepara el texto con la posición, el motor y tus patrones; tú lo pegas en tu chat y traes la respuesta.
import { h, cambia, boton, ventana } from '../ui.js';
import { tono, general, posicion } from './instrucciones.js';
import { herramientas } from './herramientas.js';
const CHATS = [['ChatGPT', 'https://chatgpt.com/'], ['Claude', 'https://claude.ai/new'], ['Gemini', 'https://gemini.google.com/app']];
export async function textoPara(preg, ctx, vistas, senal) {
  const pos = await posicion(ctx, vistas, senal), ej = await herramientas(ctx, vistas).find(t => t.name === 'buscar_errores').execute({ ultimas: 25, limite: ctx?.fen ? 3 : 8 }, {});
  return [`Eres mi entrenador de ajedrez. Contesta en español, de tú, a esta pregunta: «${preg}»`, tono(),
    'No tienes motor: para decir que una jugada es buena, mala o gana algo, usa solo los datos de Stockfish de abajo; si algo no está, dilo. No inventes partidas ni cifras. Entre 80 y 200 palabras, empezando por la respuesta y acabando con una sola cosa práctica. Escribe las jugadas en notación española y con su número: 18.Txg5 si mueven blancas, 18…Txg5 si mueven negras.',
    ctx?.fen && `Posición en FEN: ${ctx.fen}`, pos, `Algunos de mis errores recientes:\n${JSON.stringify(ej)}`, general()].filter(Boolean).join('\n\n');
}
// alPegar(texto) recibe la respuesta que la persona ha copiado de su chat.
export function lleva(preg, preparar, alPegar) {
  const est = h('p.tenue', { role: 'status' }, 'Preparando la pregunta con Stockfish…'), bot = h('div.fila'), t = h('textarea', { rows: 5, id: 'respuesta-pegada', placeholder: 'Pega aquí la respuesta', 'aria-label': 'Respuesta de tu chat' }), ctl = new AbortController(); let texto = '';
  const copia = async () => { try { await navigator.clipboard.writeText(texto); return true; } catch { return false; } };
  const v = ventana('Usar mi suscripción', [h('p', h('b', preg)), h('ol.pasos', h('li', 'Copia la pregunta y abre tu chat. Lleva la posición, lo que dice Stockfish y tus patrones.', bot, est), h('li', 'Pégala allí y envíala.'), h('li', 'Copia la respuesta y pégala aquí. Se verá con el tablero, y Stockfish comprobará las jugadas.', t, h('div.fila', boton('Verla en el tablero', () => { const r = t.value.trim(); if (!r) return t.focus(); v.cerrar(); alPegar(r); }, 'fuerte', 'analizar'))))], { ancho: '600px', alCerrar: () => ctl.abort() });
  preparar(ctl.signal).then(x => { texto = x; est.textContent = ''; const ver = h('details', h('summary', 'Ver lo que se copia'), h('pre.lleva', texto));
    cambia(bot, CHATS.map(([n, u]) => boton(`Copiar y abrir ${n}`, async () => { const w = window.open(u, '_blank'); if (w) w.opener = null; est.textContent = await copia() ? `Copiada. Pégala en ${n}.` : 'No he podido copiarla sola: ábrela abajo y cópiala a mano.'; if (!est.textContent.startsWith('Copiada')) ver.open = true; }, 'peq', 'fuera'))); est.after(ver); })
    .catch(e => { if (e.name !== 'AbortError') { console.warn(e); est.textContent = 'No he podido preparar la pregunta. Prueba otra vez.'; } });
}
