// Lo que comparten todas las conexiones con clave: cuántas veces puede consultar la app la IA y cómo se ejecuta cada consulta.
export const RONDAS = 6;
const vale = (esq, i) => i && typeof i === 'object' && !Array.isArray(i) && (esq.required ?? []).every(k => i[k] != null) && Object.entries(i).every(([k, v]) => { const p = esq.properties?.[k]; return !p || v == null || (p.type === 'integer' || p.type === 'number' ? Number.isFinite(+v) : p.type === 'array' ? Array.isArray(v) : p.type === 'boolean' ? typeof v === 'boolean' : typeof v === 'string'); });
// Devuelve { texto, mal }: el resultado como texto y si ha fallado. `datos` puede venir ya leído o como JSON.
export async function usa(tools, nombre, datos, senal) {
  try { let i = datos; if (typeof i === 'string') try { i = JSON.parse(i || '{}'); } catch { throw new Error('Datos de entrada incompletos o no válidos.'); }
    const t = tools.find(x => x.name === nombre); if (!t || !vale(t.inputSchema, i)) throw new Error('Datos de entrada incompletos o no válidos.'); const v = await t.execute(i, { signal: senal }); return { texto: typeof v === 'string' ? v : JSON.stringify(v), mal: false }; }
  catch (e) { if (senal?.aborted) throw e; return { texto: e.message, mal: true }; }
}
