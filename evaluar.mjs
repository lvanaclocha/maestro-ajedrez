// Evalúa por tandas para poder parar y seguir: node evaluar.mjs usuario ritmo cuántas
import { leer, valida } from './src/lichess.mjs'; import { Equipo } from './src/motor.mjs'; import { analizar } from './app/js/nucleo/analizar.js';
const [,, u, ritmo, n] = process.argv, eq = new Equipo(`datos/${u}.evals.jsonl`, 4), t = Date.now();
const ps = leer(`datos/${u}.ndjson`).filter(valida).filter(p => p.speed === ritmo).slice(0, +n);
for (let k = 0; k < ps.length; k += 25) { const { dec } = await analizar(ps.slice(k, k + 25), u, eq);
  const m = dec.filter(x => x.mio), e = m.filter(x => x.confirmado && x.perdida >= 10);
  console.log(`${Math.min(k + 25, ps.length)}/${ps.length} partidas · ${m.length} jugadas tuyas · ${e.length} errores · ${((Date.now() - t) / 1000).toFixed(0)}s`); }
eq.cerrar();
