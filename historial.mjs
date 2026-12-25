// Analiza el historial entero en el ordenador, de la partida más reciente a la más antigua. Se puede parar y seguir: node historial.mjs usuario [rival en una de cada N]
import fs from 'node:fs';
import { leer, valida } from './src/lichess.mjs'; import { Equipo } from './app/js/nucleo/uci.js'; import { lanzar } from './src/motor.mjs'; import { analizar, RAPIDO } from './app/js/nucleo/analizar.js'; import { fichar } from './app/js/nucleo/partida.js';
const [,, u, cada = 4] = process.argv, sale = `datos/${u}.fichas.jsonl`, hechas = new Set(fs.existsSync(sale) ? fs.readFileSync(sale, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).id) : []);
const ps = leer(`datos/${u}.ndjson`).filter(valida).filter(p => !hechas.has(p.id)), eq = new Equipo(() => lanzar(16), 4), t = Date.now(), LOTE = 16, rapida = `|${RAPIDO}|`;
eq.apuntar = (k, v) => { if (k.includes(rapida)) v.forEach(l => { l.pv = l.pv.slice(0, 1); }); }; console.log('hechas', hechas.size, 'faltan', ps.length);
for (let k = 0; k < ps.length; k += LOTE) { const l = ps.slice(k, k + LOTE); await analizar(l, u, eq, null, null, +cada);
  for (const p of l) fs.appendFileSync(sale, JSON.stringify(await fichar(p, u, eq, null, null, +cada)) + '\n');
  for (const c of eq.mem.keys()) if (!c.includes(rapida)) eq.mem.delete(c);
  if (k % 320 === 0) { const s = (Date.now() - t) / 1000, n = k + l.length; console.log(`${n}/${ps.length} · ${(s / n).toFixed(2)} s/partida · quedan ${((ps.length - n) * s / n / 60).toFixed(0)} min · ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB`); } }
eq.cerrar(); console.log('terminado', ((Date.now() - t) / 60000).toFixed(1), 'min');
