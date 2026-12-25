// Ajustes: con qué IA se habla fuera de Claude. Caminos: tu suscripción (en Windows, el plan de ChatGPT con un botón; si no, llevando la pregunta), OpenRouter con un botón, o una clave.
import { h, cambia, boton, avisa, grupo, num, icono, ventana } from '../ui.js';
import { E, guardaPerfil } from '../estado.js';
import { PROVEEDORES, USO, conexion, modeloDe } from '../ia/ia.js';
import { W } from '../windows.js';
import * as OR from '../ia/openrouter.js';
const precio = m => m.gratis ? 'gratis' : m.precio < 1 ? 'menos de 1 céntimo por pregunta' : `unos ${num(m.precio)} céntimos por pregunta`;
const enlace = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
export const OFICIAL = { claude: 'https://code.claude.com/docs/en/legal-and-compliance', openai: 'https://developers.openai.com/siwc/token-sharing-open-source' };
// Lista de modelos de quien la ofrece al momento: así no se quedan anticuadas las opciones.
async function opciones(c) {
  if (c.prov === 'plan') return [['', await W.modelos()]];
  if (c.prov === 'openrouter') { const l = await OR.modelos(), o = m => [m.id, `${m.nombre} (${precio(m)})`]; return [['Gratis', l.gratis.map(o)], ['Recomendados, con saldo', l.buenos.map(o)], ['Todos los demás, con saldo', l.todos.map(o)]]; }
  if (c.prov === 'gemini') { const r = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/models', { headers: { authorization: `Bearer ${c.clave}` } }), o = await r.json(), l = o.data.map(m => m.id.replace(/^models\//, '')).filter(m => /^gemini-/.test(m) && !/image|tts|audio|live|embed|robot|computer|banana|customtools/.test(m)); return [['', [...PROVEEDORES.gemini.modelos, ...l.filter(m => m !== PROVEEDORES.gemini.modelos[0][0]).sort().reverse().map(m => [m, m])]]]; }
  return [['', PROVEEDORES[c.prov].modelos]];
}
function selector(c) {
  const s = h('select', { id: 'modelo', 'aria-label': 'Modelo', onchange: e => { conexion.pon({ ...c, modelo: c.modelo = e.target.value }); avisa('Modelo cambiado.'); } }), act = modeloDe(c), pon = g => { const hay = g.some(([, l]) => l.some(([v]) => v === act)); cambia(s, !hay && h('option', { value: act }, act), g.filter(([, l]) => l.length).map(([t, l]) => { const o = l.map(([v, n]) => h('option', { value: v }, n)); return t ? h('optgroup', { label: t }, o) : o; })); s.value = act; };
  pon([['', PROVEEDORES[c.prov].modelos ?? []]]); opciones(c).then(pon).catch(e => console.warn('modelos', e)); return h('label', 'Modelo', s);
}
let elegido = 'claude';
// En Windows el permiso se da en el navegador y vuelve solo. Solo lo cancela el botón: si la ventanita se cierra de otra forma, se sigue esperando. Si algo falla se explica en una ventana que se queda, porque la persona puede seguir en el navegador.
const SIN_PLAN = 'OpenAI no deja usar el plan de la cuenta con la que has entrado. Solo lo permite con ChatGPT Plus o Pro, en una cuenta personal; con la gratuita, no. Mira qué correo sale en la página de OpenAI: si tu plan está en otro, entra con ese. Si no tienes ese plan, puedes conectar otra IA aquí, en Ajustes.';
const PORQUE = { rechazado: 'No has dado permiso, así que no se ha conectado.', tiempo: 'Ha pasado demasiado tiempo sin respuesta del navegador.', 'otra cuenta': 'Has entrado con una cuenta distinta de la que tenías. Para usar esta, empieza de cero.', cuenta: SIN_PLAN, invalid_grant: SIN_PLAN, sesion: 'ChatGPT ha dado el permiso, pero después no lo ha aceptado. Empieza de cero para pedirlo otra vez.',
  'sin permiso': 'ChatGPT ya sabe quién eres, pero falta el permiso para que la app use tu plan. Toca «Dar permiso» y acéptalo en el navegador. Si allí no te lo ofrece, mira si tu cuenta es Plus o Pro: con las demás, conecta otra IA aquí, en Ajustes.' };
let alVolver; W?.oye('vuelta', que => alVolver?.(que));
async function permiso(quien, pide, hecho, nueva = false) {
  const plan = quien === 'ChatGPT', otra = n => permiso(quien, pide, hecho, n), va = h('p', { role: 'status' }, `He abierto ${quien} en tu navegador. ${plan ? 'Entra con la cuenta donde tienes Plus o Pro, acepta' : 'Acepta allí'} y vuelve: esta ventana se cierra sola.`);
  const v = ventana(`Conectar con ${quien}`, [va, h('div.fila', boton('Cancelar', () => { W.cancela().catch(() => {}); v.cerrar(); }), plan && !nueva && boton('¿El navegador da un error? Empezar de cero', () => { v.cerrar(); otra(true); }))], { fija: true });
  alVolver = que => cambia(va, que === 'otra' ? 'ChatGPT pide confirmarlo una vez más en el navegador. Si allí dice que no puedes continuar con ese plan, mira qué correo sale y pulsa «Cancelar» en esa página.' : 'Permiso recibido. Terminando de conectar…');
  try { await hecho(await pide(nueva)); } catch (e) {
    if (e === 'cancelado' || (e === 'tiempo' && !v.nodo.open)) return; console.warn(quien, e); const cual = String(e).split(':')[0], sabida = PORQUE[cual], sinPlan = sabida === SIN_PLAN;
    const f = ventana('No se ha conectado', [h('p', { role: 'alert' }, sabida ?? (e === 'red' ? `No he podido hablar con ${quien}. Comprueba la conexión y prueba otra vez.` : `${quien} ha contestado algo que no esperaba. Prueba otra vez.`)), (!sabida || cual !== e) && e !== 'red' && h('p.tenue', `Detalle, por si lo quieres contar: ${String(e?.message ?? e).slice(0, 200)}`),
      h('div.fila', !sinPlan && !['otra cuenta', 'sesion'].includes(e) && boton(e === 'sin permiso' ? 'Dar permiso' : 'Probar otra vez', () => { f.cerrar(); otra(false); }, 'fuerte'), plan && !['red', 'rechazado'].includes(e) && boton(sinPlan ? 'Entrar con otra cuenta' : 'Empezar de cero', () => { f.cerrar(); otra(true); }, sinPlan ? 'fuerte' : ''), boton('Cerrar', () => f.cerrar()))], { fija: true, ancho: '520px' });
  } finally { v.cerrar(); }
}
// La persona puede haber salido de Ajustes y vuelto mientras tanto: se repinta el panel que esté ahora en pantalla.
let pintaPanel;
const conPlan = () => permiso('ChatGPT', W?.entra, async c => {
  const l = await W.modelos().catch(async e => { if (e === 'cuenta') await W.sale().catch(() => {}); if (e === 'cuenta' || e === 'sesion') throw e; return []; }); conexion.pon({ prov: 'plan', correo: c.correo, modelo: l[0]?.[0] ?? PROVEEDORES.plan.modelos[0][0] }); pintaPanel(); if (E.perfil.planVisto) return avisa('ChatGPT conectado.');
  guardaPerfil({ planVisto: true }); const v = ventana('Estás usando tu plan de ChatGPT', [h('p', 'Lo que preguntes al entrenador gasta del uso de tu plan. En los ajustes de ChatGPT ves cuánto llevas y puedes ponerle un tope a esta app.'), h('div.fila', boton('Entendido', () => v.cerrar(), 'fuerte'), h('a.boton', { href: USO, target: '_blank', rel: 'noopener' }, 'Gestionar uso'))], { ancho: '460px' });
});
// Si el programa ya tiene el permiso de ChatGPT y la app no se había enterado, lo usa. Devuelve si ha cambiado algo.
export async function recupera() { if (!W || conexion.lee()) return false; const s = await W.sesion().catch(() => null); if (!s) return false; const l = await W.modelos().catch(() => []); if (conexion.lee()) return true; conexion.pon({ prov: 'plan', correo: s.correo, modelo: l[0]?.[0] ?? PROVEEDORES.plan.modelos[0][0] }); return true; }
export function panelIA() {
  const caja = h('div.conexion'), pinta = () => {
    const c = conexion.lee(), P = c && PROVEEDORES[c.prov];
    if (c?.prov === 'plan') return cambia(caja, h('p', `Conectada con tu plan de ChatGPT${c.correo ? ` (${c.correo})` : ''}. El permiso se guarda en este ordenador, cifrado por Windows.`), selector(c), h('p.tenue', P.nota), h('div.fila', h('a.boton.peq', { href: USO, target: '_blank', rel: 'noopener' }, icono('fuera', 18), 'Gestionar uso'), boton('Desconectar', async () => { conexion.pon(null); pinta(); if (!await W.sale().catch(() => false)) avisa('Desconectado aquí, pero no he podido avisar a OpenAI. Puedes quitarle el permiso en los ajustes de ChatGPT.', 9000); }, 'peq')));
    if (c) return cambia(caja, h('p', `Conectada con ${P.nombre === P.casa ? P.nombre : `${P.nombre}, de ${P.casa}`}. La clave se guarda solo en este aparato y se envía únicamente a ${P.casa}.`), selector(c), h('p.tenue', P.nota), h('div.fila', boton('Desconectar', () => { conexion.pon(null); pinta(); }, 'peq')));
    const kl = h('input', { type: 'password', id: 'clave-api', autocomplete: 'off' }), p = PROVEEDORES[elegido];
    cambia(caja, h('p', `Sin conectar nada, la app contesta con frases preparadas a partir de Stockfish y tus datos. Para conversar de verdad hay ${W ? 'cuatro' : 'tres'} caminos.`),
      W && h('div.via', icono('analizar', 26), h('div', h('h3', 'Con tu plan de ChatGPT'), h('p', 'Las preguntas gastan de tu plan, sin pagar nada aparte. Hace falta ChatGPT Plus o Pro: con la cuenta gratuita OpenAI no lo permite. Se abre tu navegador, aceptas y vuelves. OpenAI lo permite a ', enlace(OFICIAL.openai, 'programas abiertos como este'), '.'), h('div.fila', boton('Continuar con ChatGPT', conPlan, 'fuerte peq')))),
      h('div.via', icono('fuera', 26), h('div', h('h3', W ? 'Con tu suscripción de Claude o Gemini' : 'Con tu suscripción de ChatGPT, Claude o Gemini'), h('p', ...(W ? ['Esas no se pueden enchufar a otro programa (', enlace(OFICIAL.claude, 'Anthropic lo explica aquí'), ')'] : ['Esas suscripciones no se pueden enchufar a una web como esta (lo explican ', enlace(OFICIAL.claude, 'Anthropic'), ' y ', enlace(OFICIAL.openai, 'OpenAI'), ')']), ', pero sí puedes usarlas: en Analizar, toca «Usar mi suscripción». La app prepara la pregunta con la posición, lo que dice Stockfish y tus patrones, la llevas a tu chat y pegas aquí la respuesta para verla en el tablero.'), h('div.fila', h('a.boton.peq', { href: '#analizar' }, 'Ir a Analizar')))),
      h('div.via', icono('enlace', 26), h('div', h('h3', 'Con un botón: OpenRouter'), h('p', 'Una cuenta gratuita que da acceso a muchas IA. Hay modelos gratis, con un tope de unas 50 preguntas al día; con saldo tienes también Claude, GPT y Gemini.'), h('div.fila', boton('Conectar con OpenRouter', () => W ? permiso('OpenRouter', OR.entra, clave => conecta('openrouter', clave)) : OR.vete().catch(() => avisa('Este navegador no permite conectar así. Usa una clave.')), W ? 'peq' : 'fuerte peq')))),
      h('div.via', icono('llave', 26), h('div', h('h3', 'Con una clave'), h('p', 'Se paga por uso a cada empresa, aparte de la suscripción. La de Gemini tiene una parte gratis.'), grupo(Object.entries(PROVEEDORES).filter(([, x]) => x.claves).map(([k, x]) => [k, x.nombre]), elegido, v => { elegido = v; pinta(); caja.querySelector(`.grupo [data-v="${v}"]`)?.focus(); }, 'De quién es la clave'),
        h('form', { onsubmit: e => { e.preventDefault(); const v = kl.value.trim(); if (v.length < 12 || (p.pre && !v.startsWith(p.pre)) || (elegido === 'openai' && /^sk-(ant|or)-/.test(v))) return avisa(p.pre ? `Esa clave no parece de ${p.casa}: empiezan por ${p.pre}` : 'Esa clave no parece completa.'); conecta(elegido, v); } }, h('label', `Clave de ${p.casa}`, kl), h('p.tenue', p.nota), h('div.fila', h('button.boton.fuerte.peq', { type: 'submit' }, 'Conectar'), h('a.boton.peq', { href: p.claves, target: '_blank', rel: 'noopener' }, icono('fuera', 18), 'Crear una clave'))))));
  };
  const conecta = async (prov, clave) => { conexion.pon({ prov, clave, ...(prov === 'openrouter' && { modelo: await OR.porDefecto(clave) }) }); pintaPanel(); avisa('IA conectada en este aparato.'); }; pintaPanel = pinta; pinta();
  recupera().then(si => si && pinta()); return caja;
}
// Al volver de OpenRouter con el permiso dado.
export async function vueltaDeOpenRouter() { if (E.casa !== 'web') return; try { const clave = await OR.vuelve(); if (!clave) return; conexion.pon({ prov: 'openrouter', clave, modelo: await OR.porDefecto(clave) }); avisa('OpenRouter conectado. Ya puedes preguntar lo que quieras.'); } catch (e) { console.warn('openrouter', e); avisa('No se ha podido conectar con OpenRouter. Prueba otra vez.'); } }
