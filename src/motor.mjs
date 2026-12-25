// Motor para Node: Stockfish nativo si está instalado; si no, la versión WASM ligera. Guarda las evaluaciones en disco.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { Motor, Equipo as Base } from '../app/js/nucleo/uci.js';
export { victoria } from '../app/js/nucleo/uci.js';
const NATIVOS = [process.env.STOCKFISH, '/usr/games/stockfish', '/usr/bin/stockfish'].filter(Boolean);
export function lanzar(hash = 64) {
  const n = NATIVOS.find(r => fs.existsSync(r));
  const p = n ? spawn(n, [], { stdio: 'pipe' }) : spawn(process.execPath, [createRequire(import.meta.url)('stockfish').findEngine('lite-single')], { stdio: 'pipe' });
  return new Motor({ enviar: s => p.stdin.write(s + '\n'), cerrar: () => p.kill(), escuchar: fn => { let b = ''; p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { fn(b.slice(0, i).trim()); b = b.slice(i + 1); } }); } }, hash);
}
export class Equipo extends Base {
  constructor(cache, n = 4) {
    super(lanzar, n); this.cache = cache;
    if (fs.existsSync(cache)) for (const l of fs.readFileSync(cache, 'utf8').split('\n')) {
      if (!l) continue; try { const o = JSON.parse(l); this.mem.set(o.k, o.v); } catch { /* línea a medias por un corte */ } }
  }
  apuntar(k, v) { fs.appendFileSync(this.cache, JSON.stringify({ k, v }) + '\n'); }
}
