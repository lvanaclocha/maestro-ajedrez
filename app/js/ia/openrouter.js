// Conectar con OpenRouter sin copiar claves: se abre su página, la persona acepta y vuelve aquí (OAuth con PKCE).
import { W } from '../windows.js';
const VER = 'maestro-verifica', b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function vete() { const v = b64(crypto.getRandomValues(new Uint8Array(48))), reto = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))); sessionStorage.setItem(VER, v); location.href = 'https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: reto, code_challenge_method: 'S256' }); }
// Al volver, la dirección trae un código que se cambia por la clave. Devuelve la clave, o nada si no venimos de allí.
export async function vuelve() {
  const q = new URLSearchParams(location.search), code = q.get('code'); let v; try { v = sessionStorage.getItem(VER); sessionStorage.removeItem(VER); } catch { /* sin almacenamiento */ } if (!code || !v) return null; history.replaceState(null, '', location.pathname + '#ajustes'); return canjea(code, v);
}
// En el programa de Windows se abre el navegador de siempre y el permiso vuelve al programa.
export async function entra() { const { code, verifica } = await W.openrouter(); return canjea(code, verifica); }
async function canjea(code, v) {
  const r = await fetch('https://openrouter.ai/api/v1/auth/keys', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, code_verifier: v, code_challenge_method: 'S256' }) }), o = await r.json().catch(() => null); if (!r.ok || !o?.key) throw new Error('OpenRouter no ha dado la clave.'); return o.key;
}
const GRATIS = ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free'], BUENOS = ['anthropic/claude-opus-5.6', 'anthropic/claude-sonnet-5.6', 'anthropic/claude-haiku-5.5', 'openai/gpt-6.2-sol', 'openai/gpt-6.1-terra', 'google/gemini-4-neon', 'google/gemini-3.8-flash'];
let lista; // los modelos que saben consultar datos, que es lo que necesita la app
export async function modelos() { return lista ??= fetch('https://openrouter.ai/api/v1/models?supported_parameters=tools').then(r => r.json()).then(o => { const l = o.data.filter(m => !/:batch$/.test(m.id) && m.architecture?.output_modalities?.every(x => x === 'text') !== false).map(m => ({ id: m.id, nombre: m.name.replace(' (free)', ''), gratis: m.id.endsWith(':free'), precio: (+m.pricing?.prompt || 0) * 25000 + (+m.pricing?.completion || 0) * 1500 })), en = q => q.map(id => l.find(m => m.id === id)).filter(Boolean); return { buenos: en(BUENOS), gratis: [...en(GRATIS), ...l.filter(m => m.gratis && !GRATIS.includes(m.id))], todos: l.filter(m => !m.gratis && !BUENOS.includes(m.id)).sort((a, b) => a.nombre.localeCompare(b.nombre)) }; }).catch(e => { lista = null; throw e; }); }
// Con una cuenta que nunca ha puesto saldo se empieza por un modelo gratis.
export async function porDefecto(clave) { const [g, l] = await Promise.all([fetch('https://openrouter.ai/api/v1/key', { headers: { authorization: `Bearer ${clave}` } }).then(r => r.json()).then(o => o.data?.is_free_tier !== false).catch(() => true), modelos().catch(() => null)]); return (g ? l?.gratis[0]?.id : l?.buenos[1]?.id) ?? 'openrouter/free'; }
