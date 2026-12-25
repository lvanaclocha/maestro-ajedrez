// Habla con un motor UCI (Stockfish) sin saber si corre en un proceso o en un Worker del navegador.
export const victoria = l => l == null ? 50 : l.mate != null ? (l.mate > 0 ? 100 : 0)
  : 100 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, l.cp)))); // % de ganar de quien mueve (fórmula de Lichess)
export const clave = (fen, nodos, lineas) => fen.split(' ').slice(0, 4).join(' ') + `|${nodos}|${lineas}`;

export class Motor {
  // canal: { enviar(texto), escuchar(fn), cerrar() }
  constructor(canal, hash = 16) {
    this.c = canal; this.cola = Promise.resolve(); this.fin = null; this.op = {};
    canal.escuchar(l => this.linea(l)); this.di('uci'); this.di('setoption name Hash value ' + hash);
  }
  di(s) { this.c.enviar(s); }
  opcion(n, v) { if (this.op[n] !== v) { this.op[n] = v; this.di(`setoption name ${n} value ${v}`); } }
  linea(l) {
    const t = this.tarea; if (!t) return;
    if (l.startsWith('bestmove')) { this.tarea = null; t.res({ lineas: Object.values(t.l), jugada: l.split(' ')[1] }); return; }
    const m = l.match(/ depth (\d+) .*?score (cp|mate) (-?\d+)( lowerbound| upperbound)?.*? pv (.+)$/);
    if (!m || m[4]) return;
    t.l[+(l.match(/multipv (\d+)/)?.[1] ?? 1)] = { prof: +m[1], [m[2] === 'cp' ? 'cp' : 'mate']: +m[3], pv: m[5].split(' ').slice(0, 14) };
  }
  // Las peticiones se atienden por orden. senal (AbortSignal) corta la que esté en marcha o salta la que espera.
  analizar(fen, { nodos, ms, prof, lineas = 1, opciones = {}, senal } = {}) {
    const r = this.cola.then(() => new Promise(res => {
      if (senal?.aborted) return res({ lineas: [], jugada: null });
      const parar = () => this.di('stop'); senal?.addEventListener('abort', parar, { once: true });
      this.tarea = { l: {}, res: v => { senal?.removeEventListener('abort', parar); res(v); } };
      for (const [k, v] of Object.entries(opciones)) this.opcion(k, v);
      this.opcion('MultiPV', lineas); this.di('position fen ' + fen);
      this.di('go' + (nodos ? ' nodes ' + nodos : '') + (ms ? ' movetime ' + ms : '') + (prof ? ' depth ' + prof : ''));
    }));
    this.cola = r; return r;
  }
  cerrar() { this.c.cerrar(); }
}

// Varios motores a la vez con memoria de lo ya evaluado.
export class Equipo {
  constructor(crear, n = 2) { this.crear = crear; this.n = n; this.mem = new Map(); this.motores = []; }
  ver(fen, nodos, lineas = 1) { return this.mem.get(clave(fen, nodos, lineas)); }
  apuntar() {}
  async todas(fens, nodos, lineas = 1, avance, senal) {
    const cola = [...new Map(fens.map(f => [clave(f, nodos, lineas), f])).entries()].filter(([k]) => !this.mem.has(k));
    if (!cola.length) return;
    while (this.motores.length < this.n) this.motores.push(this.crear());
    const total = cola.length; let hechas = 0;
    await Promise.all(this.motores.map(async m => { while (cola.length && !senal?.aborted) {
      const [k, fen] = cola.shift(), { lineas: v } = await m.analizar(fen, { nodos, lineas, senal });
      if (senal?.aborted) return;
      this.mem.set(k, v); this.apuntar(k, v); if (++hechas % 10 === 0 || hechas === total) avance?.(hechas, total); } }));
    if (senal?.aborted) throw new DOMException('Análisis detenido', 'AbortError');
  }
  olvidar() { this.mem.clear(); }
  cerrar() { this.motores.forEach(m => m.cerrar()); this.motores = []; }
}
