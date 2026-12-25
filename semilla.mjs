// Prepara el fichero privado con las partidas ya analizadas: node semilla.mjs usuario ritmo cuántas
import fs from 'node:fs';
import { leer, valida } from './src/lichess.mjs'; import { Equipo } from './src/motor.mjs'; import { fichar } from './app/js/nucleo/partida.js'; import { resumen, habilidades, habitos, comparar, reloj } from './app/js/nucleo/estadisticas.js';
const [,, u, ritmo, n] = process.argv, eq = new Equipo(`datos/${u}.evals.jsonl`, 4), ps = leer(`datos/${u}.ndjson`).filter(valida).filter(p => p.speed === ritmo).slice(0, +n), out = [];
for (const p of ps) out.push(await fichar(p, u, eq)); eq.cerrar();
fs.writeFileSync(`datos/${u}.semilla.json`, '[\n' + out.map(f => JSON.stringify(f)).join(',\n') + '\n]\n');
const r = resumen(out), q = x => x?.toFixed(1); console.log('fichas', out.length, (fs.statSync(`datos/${u}.semilla.json`).size / 1024).toFixed(0) + ' KB', 'errores', r.errores, 'por100', q(r.por100), 'rival', q(r.por100Rival));
for (const f of r.familias) console.log(f.id, f.n, f.partidas, q(f.coste), q(f.por100), q(f.por100Rival), f.conTiempo);
for (const h of habilidades(out)) console.log(h.nombre, h.nota, q(h.yo), q(h.rival), h.n);
for (const h of habitos(out)) console.log(h.c, h.camino.join(' '), h.san, h.n + '/' + h.total, q(h.puntos), q(h.pierde));
const c = comparar(out.slice(0, 25), out.slice(25)); console.log('últimas 25:', c.total, c.familias.map(f => `${f.id} ${f.n} (${q(f.por100)} vs ${q(f.antes)}) ${f.cambio}`).join(' | ')); console.log(reloj(out).ganando.length);
