// Ajustes: con qué IA se habla en la versión web. Tres caminos: tu suscripción (llevando la pregunta), OpenRouter con un botón, o una clave.
import { h, cambia, boton, avisa, grupo, num, icono } from '../ui.js';
import { E } from '../estado.js';
import { PROVEEDORES, conexion, modeloDe } from '../ia/ia.js';
import * as OR from '../ia/openrouter.js';
const precio = m => m.gratis ? 'gratis' : m.precio < 1 ? 'menos de 1 céntimo por pregunta' : `unos ${num(m.precio)} céntimos por pregunta`;
const enlace = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
export const OFICIAL = { claude: 'https://code.claude.com/docs/en/legal-and-compliance', openai: 'https://developers.openai.com/siwc/token-sharing-open-source' };
// Lista de modelos de quien la ofrece al momento: así no se quedan anticuadas las opciones.
async function opciones(c) {
  if (c.prov === 'openrouter') { const l = await OR.modelos(), o = m => [m.id, `${m.nombre} (${precio(m)})`]; return [['Gratis', l.gratis.map(o)], ['Recomendados, con saldo', l.buenos.map(o)], ['Todos los demás, con saldo', l.todos.map(o)]]; }
  if (c.prov === 'gemini') { const r = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/models', { headers: { authorization: `Bearer ${c.clave}` } }), o = await r.json(), l = o.data.map(m => m.id.replace(/^models\//, '')).filter(m => /^gemini-/.test(m) && !/image|tts|audio|live|embed|robot|computer|banana|customtools/.test(m)); return [['', [...PROVEEDORES.gemini.modelos, ...l.filter(m => m !== PROVEEDORES.gemini.modelos[0][0]).sort().reverse().map(m => [m, m])]]]; }
  return [['', PROVEEDORES[c.prov].modelos]];
}
function selector(c) {
  const s = h('select', { id: 'modelo', 'aria-label': 'Modelo', onchange: e => { conexion.pon({ ...c, modelo: c.modelo = e.target.value }); avisa('Modelo cambiado.'); } }), act = modeloDe(c), pon = g => { const hay = g.some(([, l]) => l.some(([v]) => v === act)); cambia(s, !hay && h('option', { value: act }, act), g.filter(([, l]) => l.length).map(([t, l]) => { const o = l.map(([v, n]) => h('option', { value: v }, n)); return t ? h('optgroup', { label: t }, o) : o; })); s.value = act; };
  pon([['', PROVEEDORES[c.prov].modelos ?? []]]); opciones(c).then(pon).catch(e => console.warn('modelos', e)); return h('label', 'Modelo', s);
}
let elegido = 'claude';
export function panelIA() {
  const caja = h('div.conexion'), pinta = () => {
    const c = conexion.lee(), P = c && PROVEEDORES[c.prov];
    if (c) return cambia(caja, h('p', `Conectada con ${P.nombre === P.casa ? P.nombre : `${P.nombre}, de ${P.casa}`}. La clave se guarda solo en este aparato y se envía únicamente a ${P.casa}.`), selector(c), h('p.tenue', P.nota), h('div.fila', boton('Desconectar', () => { conexion.pon(null); pinta(); }, 'peq')));
    const kl = h('input', { type: 'password', id: 'clave-api', autocomplete: 'off' }), p = PROVEEDORES[elegido];
    cambia(caja, h('p', 'Sin conectar nada, la app contesta con frases preparadas a partir de Stockfish y tus datos. Para conversar de verdad hay tres caminos.'),
      h('div.via', icono('fuera', 26), h('div', h('h3', 'Con tu suscripción de ChatGPT, Claude o Gemini'), h('p', 'Esas suscripciones no se pueden enchufar a una web como esta (lo explican ', enlace(OFICIAL.claude, 'Anthropic'), ' y ', enlace(OFICIAL.openai, 'OpenAI'), '), pero sí puedes usarlas: en Analizar, toca «Usar mi suscripción». La app prepara la pregunta con la posición, lo que dice Stockfish y tus patrones, la llevas a tu chat y pegas aquí la respuesta para verla en el tablero.'), h('div.fila', h('a.boton.peq', { href: '#analizar' }, 'Ir a Analizar')))),
      h('div.via', icono('enlace', 26), h('div', h('h3', 'Con un botón: OpenRouter'), h('p', 'Una cuenta gratuita que da acceso a muchas IA. Hay modelos gratis, con un tope de unas 50 preguntas al día; con saldo tienes también Claude, GPT y Gemini.'), h('div.fila', boton('Conectar con OpenRouter', () => OR.vete().catch(() => avisa('Este navegador no permite conectar así. Usa una clave.')), 'fuerte peq')))),
      h('div.via', icono('llave', 26), h('div', h('h3', 'Con una clave'), h('p', 'Se paga por uso a cada empresa, aparte de la suscripción. La de Gemini tiene una parte gratis.'), grupo(Object.entries(PROVEEDORES).map(([k, x]) => [k, x.nombre]), elegido, v => { elegido = v; pinta(); caja.querySelector(`.grupo [data-v="${v}"]`)?.focus(); }, 'De quién es la clave'),
        h('form', { onsubmit: e => { e.preventDefault(); const v = kl.value.trim(); if (v.length < 12 || (p.pre && !v.startsWith(p.pre)) || (elegido === 'openai' && /^sk-(ant|or)-/.test(v))) return avisa(p.pre ? `Esa clave no parece de ${p.casa}: empiezan por ${p.pre}` : 'Esa clave no parece completa.'); conecta(elegido, v); } }, h('label', `Clave de ${p.casa}`, kl), h('p.tenue', p.nota), h('div.fila', h('button.boton.fuerte.peq', { type: 'submit' }, 'Conectar'), h('a.boton.peq', { href: p.claves, target: '_blank', rel: 'noopener' }, icono('fuera', 18), 'Crear una clave'))))));
  };
  const conecta = async (prov, clave) => { conexion.pon({ prov, clave, ...(prov === 'openrouter' && { modelo: await OR.porDefecto(clave) }) }); pinta(); avisa('IA conectada en este aparato.'); }; pinta(); return caja;
}
// Al volver de OpenRouter con el permiso dado.
export async function vueltaDeOpenRouter() { if (E.casa !== 'web') return; try { const clave = await OR.vuelve(); if (!clave) return; conexion.pon({ prov: 'openrouter', clave, modelo: await OR.porDefecto(clave) }); avisa('OpenRouter conectado. Ya puedes preguntar lo que quieras.'); } catch (e) { console.warn('openrouter', e); avisa('No se ha podido conectar con OpenRouter. Prueba otra vez.'); } }
