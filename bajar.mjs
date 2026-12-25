import { descargar, guardar, valida } from './src/lichess.mjs';
const [,, u, n = 200, ritmos] = process.argv; const t = guardar(`datos/${u}.ndjson`, await descargar(u, { max: +n, ...(ritmos && { ritmos }) }));
const v = t.filter(valida), c = {}; v.forEach(p => { const k = p.speed + ' ' + (p.clock ? p.clock.initial / 60 + '+' + p.clock.increment : ''); c[k] = (c[k] ?? 0) + 1; });
console.log('guardadas', t.length, 'válidas', v.length, c, 'desde', new Date(t.at(-1)?.createdAt).toISOString().slice(0, 10), 'hasta', new Date(t[0]?.createdAt).toISOString().slice(0, 10), 'contra', [...new Set(v.map(p => p.source))]);
