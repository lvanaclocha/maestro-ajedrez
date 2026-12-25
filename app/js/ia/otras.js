// Conversación con ChatGPT (con clave o, en Windows, con el plan de la persona), Gemini y OpenRouter, sin pasar por ningún servidor nuestro.
import { RONDAS, usa } from './ronda.js';
import { W } from '../windows.js';
// Lee una respuesta que llega a trozos (SSE) y entrega cada suceso ya leído.
async function* sucesos(texto) {
  const l = texto.getReader(); let b = '';
  for (;;) { const { value, done } = await l.read(); b += done ? '\n\n' : value; let i; while ((i = b.search(/\r?\n/)) >= 0) { const s = b.slice(0, i); b = b.slice(i + (b[i] === '\r' ? 2 : 1)); if (!s.startsWith('data:')) continue; const d = s.slice(5).trim(); if (!d || d === '[DONE]') continue; try { yield JSON.parse(d); } catch { /* trozo que no es JSON */ } } if (done) return; }
}
class ErrorApi extends Error { constructor(estado, codigo, texto) { super(texto); this.estado = estado; this.codigo = codigo; } }
const lee = e => { const x = Array.isArray(e) ? e[0]?.error : e?.error ?? e; return [x?.code ?? x?.status, x?.message ?? '']; };
async function pide(url, clave, cuerpo, senal, extra) {
  const r = await fetch(url, { method: 'POST', signal: senal, headers: { 'content-type': 'application/json', authorization: `Bearer ${clave}`, ...extra }, body: JSON.stringify(cuerpo) });
  if (!r.ok) { const [c, t] = lee(await r.json().catch(() => null)); throw new ErrorApi(r.status, c, t); } return r.body.pipeThrough(new TextDecoderStream());
}
// Junta los trozos de una respuesta en el formato de chat. Algunos servicios no numeran las consultas: entonces manda su identificador.
async function chat(url, clave, cuerpo, senal, alTrozo, extra) {
  const m = { role: 'assistant', content: '' }, tc = []; let fin;
  for await (const e of sucesos(await pide(url, clave, { ...cuerpo, stream: true }, senal, extra))) {
    if (e.error) { const [c, t] = lee(e); throw new ErrorApi(+c || 500, c, t); } const o = e.choices?.[0], d = o?.delta ?? {}; if (o?.finish_reason) fin = o.finish_reason; if (d.content) { m.content += d.content; alTrozo(d.content); } if (d.reasoning_details) (m.reasoning_details ??= []).push(...d.reasoning_details);
    for (const t of d.tool_calls ?? []) { const k = t.index ?? (t.id ? (i => i < 0 ? tc.length : i)(tc.findIndex(x => x?.id === t.id)) : Math.max(0, tc.length - 1)), { index, function: f, ...resto } = t, x = tc[k] ??= { type: 'function', function: { name: '', arguments: '' } }; for (const [q, v] of Object.entries(resto)) if (v) x[q] = v; if (f?.name) x.function.name = f.name; if (f?.arguments) x.function.arguments += f.arguments; void index; }
  }
  const l = tc.filter(Boolean); if (l.length) { l.forEach((x, i) => { x.id ||= `c${Date.now()}${i}`; x.function.arguments ||= '{}'; }); m.tool_calls = l; } return { m, fin };
}
const SITIOS = { gemini: ['https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'], openrouter: ['https://openrouter.ai/api/v1/chat/completions', { 'X-Title': 'Maestro de Ajedrez' }] };

export async function habla({ prov, clave, modelo, reglas, turnos, tools, alTexto, senal, Fallo }) {
  let dicho = ''; const suma = t => { dicho += t; alTexto(dicho); }, parrafo = () => { if (dicho && !dicho.endsWith('\n\n')) dicho += '\n\n'; }, acaba = cortado => { if (!dicho.trim()) throw new Fallo('empty_completion'); return { texto: dicho, cortado }; };
  try {
    if (prov === 'openai' || prov === 'plan') {
      const input = turnos.map(t => ({ ...t })), sueltas = tools.map(t => ({ type: 'function', name: t.name, description: t.description, parameters: t.inputSchema, strict: false }));
      // Con el plan, OpenAI pide las herramientas agrupadas.
      const plan = prov === 'plan', defs = plan ? [{ type: 'namespace', name: 'maestro', description: 'Las partidas de la persona, sus errores y Stockfish.', tools: sueltas }] : sueltas, pregunta = c => plan ? W.plan(c, senal) : pide('https://api.openai.com/v1/responses', clave, c, senal);
      for (let r = 0; ; r++) {
        const out = []; let fin; for await (const e of sucesos(await pregunta({ model: modelo, instructions: reglas, input, tools: defs, store: false, stream: true, ...(r >= RONDAS && { tool_choice: 'none' }) }))) {
          if (e.type === 'response.output_text.delta') suma(e.delta); else if (e.type === 'response.output_item.done') out.push(e.item); else if (/^response\.(completed|incomplete|failed)$/.test(e.type)) fin = e; else if (e.type === 'error') throw new ErrorApi(500, e.code, e.message ?? ''); }
        if (!fin) throw new ErrorApi(0, '', 'La respuesta no ha terminado.'); if (fin.type === 'response.failed') { const x = fin.response?.error; throw new ErrorApi(500, x?.code, x?.message ?? ''); }
        const pedidas = out.filter(x => x.type === 'function_call'); if (!pedidas.length || fin.type === 'response.incomplete') return acaba(fin.type === 'response.incomplete');
        input.push(...out); const res = await Promise.all(pedidas.map(x => usa(tools, x.name, x.arguments, senal))); pedidas.forEach((x, i) => input.push({ type: 'function_call_output', call_id: x.call_id, output: res[i].texto })); parrafo();
      }
    }
    const [url, extra] = SITIOS[prov], messages = [{ role: 'system', content: reglas }, ...turnos], defs = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
    for (let r = 0; ; r++) {
      const { m, fin } = await chat(url, clave, { model: modelo, messages, tools: defs, ...(r >= RONDAS && { tool_choice: 'none' }) }, senal, suma, extra); if (fin === 'content_filter' && !dicho) throw new Fallo('refused');
      if (!m.tool_calls || r >= RONDAS) return acaba(fin === 'length'); messages.push(m); const res = await Promise.all(m.tool_calls.map(x => usa(tools, x.function.name, x.function.arguments, senal))); m.tool_calls.forEach((x, i) => messages.push({ role: 'tool', tool_call_id: x.id, content: res[i].texto })); parrafo();
    }
  } catch (e) {
    if (senal?.aborted || e?.name === 'AbortError') throw new DOMException('Detenido', 'AbortError'); if (e instanceof Fallo) { e.texto ??= dicho; throw e; }
    const t = `${e.codigo ?? ''} ${e.message ?? ''}`, f = new Fallo('', dicho); console.warn(prov, e.estado, t);
    if (prov === 'plan') { const cod = /usage_limit_exceeded/.test(t) ? 'plan_limite' : /^sesion|invalid_user/.test(t) ? 'plan_sesion' : /not_eligible|not_authorized|authorization_context/.test(t) || e.estado === 403 ? 'plan_cuenta' : ''; if (cod) throw new Fallo(cod, dicho); if (e.estado === 503) f.message = 'ChatGPT no está disponible ahora mismo. Prueba dentro de un rato.'; else if (e.estado === 429) f.message = 'ChatGPT pide esperar un poco antes de otra pregunta.'; else if (e.estado === 400 || e.estado === 404) f.message = `Ese modelo no ha aceptado la pregunta. Elige otro en Ajustes.${t.trim() ? ` (${t.trim().slice(0, 160)})` : ''}`; else if (e.estado === 401) f.message = new Fallo('plan_sesion').message; else if (e.estado) f.message = `ChatGPT no ha podido contestar (${e.estado}${t.trim() ? `: ${t.trim().slice(0, 160)}` : ''}).`; }
    else if (e.estado === 402 || /insufficient_quota|billing|credits/i.test(t)) f.message = prov === 'openrouter' ? 'Tu cuenta de OpenRouter no tiene saldo para ese modelo. Elige uno gratis en Ajustes o añade saldo.' : 'La cuenta de esa clave no tiene saldo.';
    else if (e.estado === 401 || e.estado === 403 || /api key not valid|invalid.*api.?key/i.test(t)) f.message = 'La clave no es válida o ya no tiene permiso. Revísala en Ajustes.';
    else if (e.estado === 429) f.message = prov === 'openrouter' && /free/i.test(modelo + t) ? 'Has llegado al límite de los modelos gratis por ahora. Prueba más tarde o elige otro modelo en Ajustes.' : 'Has llegado al límite de uso por ahora. Prueba dentro de un rato.';
    else if (e.estado === 404 || /model.*(not found|does not exist)/i.test(t)) f.message = 'Ese modelo no está disponible con tu clave. Elige otro en Ajustes.';
    throw f;
  }
}
