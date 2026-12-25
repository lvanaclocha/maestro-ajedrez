// Conversación con la API de Claude usando la clave de la persona, desde su propio navegador.
import Anthropic from '../../lib/anthropic.js';
const RONDAS = 6, vale = (esq, i) => i && typeof i === 'object' && !Array.isArray(i) && (esq.required ?? []).every(k => i[k] != null) && Object.entries(i).every(([k, v]) => { const p = esq.properties?.[k]; return !p || v == null || (p.type === 'integer' || p.type === 'number' ? Number.isFinite(+v) : p.type === 'array' ? Array.isArray(v) : p.type === 'boolean' ? typeof v === 'boolean' : typeof v === 'string'); });
export async function habla({ clave, modelo, reglas, turnos, tools, alTexto, senal, Fallo }) {
  const c = new Anthropic({ apiKey: clave, dangerouslyAllowBrowser: true }), messages = turnos.map(t => ({ ...t })), haiku = modelo.includes('haiku'); let dicho = '';
  const base = { model: modelo, max_tokens: 8000, system: reglas, output_config: { effort: 'medium' }, cache_control: { type: 'ephemeral' }, tools: tools.map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema, eager_input_streaming: true })), ...(!haiku && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }) };
  try {
    for (let r = 0; ; r++) {
      const s = c.beta.messages.stream({ ...base, messages, ...(r >= RONDAS && { tool_choice: { type: 'none' } }) }, { signal: senal }); s.on('text', d => { dicho += d; alTexto(dicho); });
      const m = await s.finalMessage(); if (m.stop_reason === 'refusal') throw new Fallo('refused');
      if (m.stop_reason !== 'tool_use') { if (!dicho.trim()) throw new Fallo('empty_completion'); return { texto: dicho, cortado: m.stop_reason === 'max_tokens' }; }
      messages.push({ role: 'assistant', content: m.content });
      const res = await Promise.all(m.content.filter(b => b.type === 'tool_use').map(async b => { const t = tools.find(x => x.name === b.name), o = { type: 'tool_result', tool_use_id: b.id };
        try { if (!t || !vale(t.inputSchema, b.input)) throw new Error('Datos de entrada incompletos o no válidos.'); const v = await t.execute(b.input, { signal: senal }); return { ...o, content: typeof v === 'string' ? v : JSON.stringify(v) }; } catch (e) { if (senal?.aborted) throw e; return { ...o, is_error: true, content: e.message }; } }));
      messages.push({ role: 'user', content: res }); if (dicho && !dicho.endsWith('\n\n')) dicho += '\n\n';
    }
  } catch (e) {
    if (senal?.aborted || e instanceof Anthropic.APIUserAbortError) throw new DOMException('Detenido', 'AbortError'); if (e instanceof Fallo) { e.texto ??= dicho; throw e; }
    const f = new Fallo(e?.status === 429 ? 'rate_limited' : '', dicho); if (e?.status === 401) f.message = 'La clave de la API no es válida. Revísala en Ajustes.'; else if (e?.status === 400 && /credit/i.test(e.message)) f.message = 'La cuenta de esa clave no tiene saldo.'; else if (e?.status === 429) f.message = 'La API pide esperar un poco antes de otra pregunta.'; console.warn('api', e?.status, e?.message); throw f;
  }
}
