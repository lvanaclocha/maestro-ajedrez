// Elige los problemas que lleva la app a partir de la base abierta de Lichess (CC0) y los guarda por tema.
//   curl -O https://database.lichess.org/lichess_db_puzzle.csv.zst
//   zstd -dc lichess_db_puzzle.csv.zst | node herramientas/problemas.mjs
import fs from 'node:fs'; import zlib from 'node:zlib'; import readline from 'node:readline';
import { TEMAS } from '../app/js/nucleo/temas.js';
const POR = 120, BANDA = 200, MIN = 600, MAX = 2600, n = new Map(TEMAS.map((t, i) => [t.id, i])), cubos = TEMAS.map(() => new Map()); let leidos = 0, buenos = 0;
const banda = r => Math.max(0, Math.min((MAX - MIN) / BANDA, Math.floor((r - MIN) / BANDA)));
for await (const l of readline.createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  leidos++; const [id, fen, mv, r, rd, pop, plays, temas] = l.split(','); if (!temas || +rd > 85 || +pop < 88 || +plays < 400) continue; const largo = mv.split(' ').length; if (largo > 10) continue;
  const t = temas.split(' ').map(x => n.get(x)).filter(x => x != null); if (!t.length) continue; buenos++;
  // Un problema va a su tema más escaso: así cada fichero tiene los suyos y ninguno se repite.
  const p = { id, fen, mv, r: +r, t, q: +pop + Math.min(20, Math.log2(+plays)) - Math.max(0, +rd - 75) }; for (const i of t) { const b = banda(p.r), c = cubos[i].get(b) ?? cubos[i].set(b, []).get(b); c.push(p); if (c.length > 6000) { c.sort((a, z) => z.q - a.q); c.length = 3000; } }
}
const usado = new Set(), orden = TEMAS.map((_, i) => i).sort((a, b) => [...cubos[a].values()].reduce((x, c) => x + c.length, 0) - [...cubos[b].values()].reduce((x, c) => x + c.length, 0)), dir = new URL('../app/problemas/', import.meta.url); fs.mkdirSync(dir, { recursive: true }); let tot = 0, peso = 0; const cuenta = {};
for (const i of orden) {
  const l = []; for (const [, c] of [...cubos[i]].sort((a, b) => a[0] - b[0])) { c.sort((a, z) => z.q - a.q); let k = 0; for (const p of c) { if (k >= POR) break; if (usado.has(p.id)) continue; usado.add(p.id); l.push(p); k++; } }
  l.sort((a, b) => a.r - b.r);
  const txt = l.map(p => [p.id, p.r, p.fen.replace(/ (\d+) (\d+)$/, ' $2'), p.mv, p.t.filter(x => x !== i).join('.')].join(',')).join('\n'), b = zlib.gzipSync(txt, { level: 9 }).toString('base64'); fs.writeFileSync(new URL(TEMAS[i].id + '.txt', dir), b); tot += l.length; peso += b.length; cuenta[TEMAS[i].id] = l.length;
}
console.log({ leidos, buenos, elegidos: tot, KB: Math.round(peso / 1024) }, cuenta);
