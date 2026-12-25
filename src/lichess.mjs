// Descarga partidas de un usuario de Lichess (API pública, no hace falta cuenta).
import fs from 'node:fs';
export async function descargar(usuario, { max = 200, ritmos = 'blitz,rapid,classical', desde } = {}) {
  const q = new URLSearchParams({ max, perfType: ritmos, clocks: 'true', opening: 'true', division: 'true' });
  if (desde) q.set('since', desde);
  const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(usuario)}?${q}`, {
    headers: { Accept: 'application/x-ndjson', 'User-Agent': 'chess-coach-prototype/0.1' } });
  if (r.status === 404) throw new Error(`No existe el usuario «${usuario}» en Lichess`);
  if (!r.ok) throw new Error(`Lichess respondió ${r.status}`);
  return (await r.text()).split('\n').filter(Boolean).map(l => JSON.parse(l));
}
// Une las partidas nuevas con las guardadas, sin duplicar.
export function guardar(fichero, partidas) {
  const m = new Map(leer(fichero).map(p => [p.id, p]));
  for (const p of partidas) m.set(p.id, p);
  const t = [...m.values()].sort((a, b) => b.createdAt - a.createdAt);
  fs.writeFileSync(fichero, t.map(p => JSON.stringify(p)).join('\n') + '\n');
  return t;
}
export const leer = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
// Partida estándar desde la posición inicial y con suficientes jugadas.
export const valida = p => p.variant === 'standard' && !p.initialFen && p.moves && p.moves.split(' ').length >= 10;
