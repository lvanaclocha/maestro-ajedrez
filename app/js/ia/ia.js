// Elige con quién se habla: la IA de Claude (dentro de Claude), la API con tu clave (versión instalable) o las respuestas sin IA.
import { E, avisar } from '../estado.js';
export const MODELOS = [['claude-opus-5-6', 'Opus: el que mejor explica (unos 5–8 céntimos de dólar por pregunta)'], ['claude-sonnet-5-6', 'Sonnet: equilibrado (la mitad)'], ['claude-haiku-5-5', 'Haiku: el más barato (menos de medio céntimo)']];
export const IA = { modo: null }; let sample;
const CLAVE = 'maestro-clave';
export const clave = { lee: () => { try { return localStorage.getItem(CLAVE) ?? ''; } catch { return ''; } }, pon: v => { try { v ? localStorage.setItem(CLAVE, v) : localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } prepara(); } };
export async function prepara() {
  if (E.casa === 'claude') { sample = await window.claude.use('sample').catch(() => null); const l = sample && await sample.limits().catch(() => null); IA.modo = sample ? 'claude' : null; IA.sinHerramientas = sample && l && !l.tools; }
  else IA.modo = clave.lee() ? 'clave' : null; avisar('ia');
}
const DICHO = { not_granted: 'No has dado permiso para usar Claude en esta página. Recárgala si quieres que te lo vuelva a preguntar.', sampling_disabled: 'Claude no está disponible para tu cuenta en esta página.', rate_limited: 'Has llegado al límite de uso de Claude por ahora. Prueba dentro de un rato.', session_expired: 'Tu sesión de Claude ha caducado: vuelve a entrar y prueba otra vez.', refused: 'Claude no ha querido responder a esto. Prueba a preguntarlo de otra forma.', empty_completion: 'Claude no ha escrito nada. Prueba con una pregunta más corta.', prompt_too_large: 'La conversación se ha hecho demasiado larga. Empieza una nueva.' };
export class Fallo extends Error { constructor(codigo, texto) { super(DICHO[codigo] ?? 'La respuesta se ha cortado por un problema de conexión. Prueba otra vez.'); this.codigo = codigo; this.texto = texto; } }

// turnos: [{role, content}] acabando en user. Devuelve { texto, cortado }.
export async function habla({ reglas, turnos, tools, alTexto, senal }) {
  if (IA.modo === 'claude') {
    try { const r = await sample([{ role: 'user', content: reglas }, ...turnos], { cache: false, signal: senal, onText: ({ text }) => alTexto(text), ...(!IA.sinHerramientas && { tools: tools.map(t => ({ ...t, execute: (i, c) => t.execute(i ?? {}, c) })) }) }); return { texto: r.text, cortado: r.truncated }; }
    catch (e) { if (e?.code === 'cancelled') throw new DOMException('Detenido', 'AbortError'); if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled'].includes(e?.code)) { IA.modo = null; avisar('ia'); } console.warn('claude', e?.code, e?.message); throw new Fallo(e?.code, e?.text); }
  }
  return (await import('./api.js')).habla({ clave: clave.lee(), modelo: E.perfil.modelo ?? MODELOS[0][0], reglas, turnos, tools, alTexto, senal, Fallo });
}
