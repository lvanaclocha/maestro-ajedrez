// Elige con quién se habla: la IA de Claude (dentro de Claude), la IA que conecte cada persona (versión web) o las respuestas sin IA.
import { E, avisar } from '../estado.js';
import { W } from '../windows.js';
// Con qué IA se puede hablar en la versión web. El precio por pregunta es aproximado: unos 25.000 tokens de entrada y 1.500 de salida.
export const PROVEEDORES = {
  claude: { nombre: 'Claude', casa: 'Anthropic', pre: 'sk-ant-', claves: 'https://platform.claude.com/settings/keys', modelos: [['claude-opus-5-6', 'Opus: el que mejor explica (5–8 céntimos de dólar por pregunta)'], ['claude-sonnet-5-6', 'Sonnet: equilibrado (la mitad)'], ['claude-haiku-5-5', 'Haiku: el más barato (menos de medio céntimo)']], nota: 'Si Opus o Sonnet rechazan una pregunta por error, la responde otro modelo de Claude. Con Opus, Anthropic guarda las preguntas 30 días.' },
  openai: { nombre: 'ChatGPT', casa: 'OpenAI', pre: 'sk-', claves: 'https://platform.openai.com/api-keys', modelos: [['gpt-6.2-sol', 'GPT-6.2 Sol: equilibrado (3–6 céntimos de dólar por pregunta)'], ['gpt-6.3-astra', 'GPT-6.3 Astra: el más potente (cuatro veces más)'], ['gpt-6.1-terra', 'GPT-6.1 Terra: barato (1–2 céntimos)'], ['gpt-6-luna', 'GPT-6 Luna: el más barato (menos de medio céntimo)']], nota: 'La clave de OpenAI se paga aparte de ChatGPT Plus o Pro.' },
  gemini: { nombre: 'Gemini', casa: 'Google', pre: '', claves: 'https://aistudio.google.com/apikey', modelos: [['gemini-flash-latest', 'Gemini Flash: rápido, y con uso gratis limitado']], nota: 'La clave es gratis con límite de uso. En ese plan gratuito, Google puede usar lo que envíes para mejorar sus productos.' },
  // Solo en el programa de Windows: la conexión la lleva él (chatgpt.rs) y aquí no hay clave.
  plan: { nombre: 'ChatGPT', casa: 'OpenAI', modelos: [['gpt-6.2-sol', 'GPT-6.2 Sol']], nota: 'Las preguntas gastan del uso de tu plan. En los ajustes de ChatGPT ves cuánto llevas y puedes ponerle un tope a esta app.' },
  openrouter: { nombre: 'OpenRouter', casa: 'OpenRouter', pre: 'sk-or-', claves: 'https://openrouter.ai/keys', modelos: null, nota: 'Con modelos gratis hay un tope de unas 50 preguntas al día. Si añades saldo puedes usar también Claude, GPT y Gemini.' },
};
export const IA = { modo: null }; let sample;
// La conexión se guarda solo en este aparato y nunca va en las copias.
const SITIO = 'maestro-ia', ANTIGUA = 'maestro-clave';
export const conexion = {
  lee() { try { const o = JSON.parse(localStorage.getItem(SITIO)); if ((o?.clave || (W && o?.prov === 'plan')) && PROVEEDORES[o.prov]) return o; const v = localStorage.getItem(ANTIGUA); return v ? { prov: 'claude', clave: v, modelo: E.perfil.modelo } : null; } catch { return null; } },
  pon(o) { try { localStorage.removeItem(ANTIGUA); o ? localStorage.setItem(SITIO, JSON.stringify(o)) : localStorage.removeItem(SITIO); } catch { /* sin almacenamiento */ } prepara(); },
};
export const modeloDe = c => c.modelo ?? PROVEEDORES[c.prov].modelos?.[0][0] ?? 'openrouter/free';
export async function prepara() {
  if (E.casa === 'claude') { sample = await window.claude.use('sample').catch(() => null); const l = sample && await sample.limits().catch(() => null); IA.modo = sample ? 'claude' : null; IA.sinHerramientas = sample && l && !l.tools; }
  else { const c = conexion.lee(); IA.modo = c ? 'clave' : null; IA.plan = c?.prov === 'plan'; } avisar('ia');
}
export const USO = 'https://chatgpt.com/settings/usage';
const DICHO = { plan_limite: 'Has llegado al límite de uso: el de tu plan de ChatGPT o el que tenga puesto esta app.', plan_sesion: 'Tu conexión con ChatGPT ha caducado. Vuelve a conectarla en Ajustes.', plan_cuenta: 'OpenAI no deja usar el plan de esta cuenta en otras apps. Lo ofrece con ChatGPT Plus y Pro, en una cuenta personal. Puedes conectar otra IA en Ajustes.', not_granted: 'No has dado permiso para usar Claude en esta página. Recárgala si quieres que te lo vuelva a preguntar.', sampling_disabled: 'Claude no está disponible para tu cuenta en esta página.', rate_limited: 'Has llegado al límite de uso por ahora. Prueba dentro de un rato.', session_expired: 'Tu sesión de Claude ha caducado: vuelve a entrar y prueba otra vez.', refused: 'La IA no ha querido responder a esto. Prueba a preguntarlo de otra forma.', empty_completion: 'La IA no ha escrito nada. Prueba con una pregunta más corta.', prompt_too_large: 'La conversación se ha hecho demasiado larga. Empieza una nueva.' };
export class Fallo extends Error { constructor(codigo, texto) { super(DICHO[codigo] ?? 'La respuesta se ha cortado por un problema de conexión. Prueba otra vez.'); this.codigo = codigo; this.texto = texto; } }

// turnos: [{role, content}] acabando en user. Devuelve { texto, cortado }.
export async function habla({ reglas, turnos, tools, alTexto, senal }) {
  if (IA.modo === 'claude') {
    try { const r = await sample([{ role: 'user', content: reglas }, ...turnos], { cache: false, signal: senal, onText: ({ text }) => alTexto(text), ...(!IA.sinHerramientas && { tools: tools.map(t => ({ ...t, execute: (i, c) => t.execute(i ?? {}, c) })) }) }); return { texto: r.text, cortado: r.truncated }; }
    catch (e) { if (e?.code === 'cancelled') throw new DOMException('Detenido', 'AbortError'); if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled'].includes(e?.code)) { IA.modo = null; avisar('ia'); } console.warn('claude', e?.code, e?.message); throw new Fallo(e?.code, e?.text); }
  }
  const c = conexion.lee(), q = { ...c, modelo: modeloDe(c), reglas, turnos, tools, alTexto, senal, Fallo }; return (await import(c.prov === 'claude' ? './api.js' : './otras.js')).habla(q);
}
