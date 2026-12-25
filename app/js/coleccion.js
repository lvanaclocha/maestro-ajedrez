// Las colecciones que acompañan a la app (rivales, problemas, maestros): se piden al usarlas y se quedan guardadas.
// Van comprimidas y en base64 porque una de las dos casas solo sirve ficheros de texto.
const ya = new Map();
export function binario(ruta) {
  if (!ya.has(ruta)) ya.set(ruta, (async () => { const r = await fetch(new URL(`../${ruta}.txt`, import.meta.url)); if (!r.ok) throw new Error(`${ruta} ${r.status}`); const b = Uint8Array.from(atob(await r.text()), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); })().catch(e => { ya.delete(ruta); throw e; }));
  return ya.get(ruta);
}
export const texto = async ruta => new TextDecoder().decode(await binario(ruta));
