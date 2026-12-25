// Tablero que recorre una partida o una variante y deja probar jugadas propias sobre ella.
import { Tablero } from './tablero.js';
import { cargar } from './nucleo/tablero.js';
import { san } from './nucleo/texto.js';
import { victoria } from './nucleo/uci.js';
import { linea } from './nucleo/texto.js';
import { jugar } from './nucleo/tablero.js';
import { mira } from './motor.js';
import { h, cambia, soloIcono, boton, num } from './ui.js';

export const notaEval = (l, turno) => { if (!l) return ''; const s = turno === 'w' ? 1 : -1; return l.mate != null ? `${s * l.mate > 0 ? '' : '−'}mate en ${Math.abs(l.mate)}` : `${s * l.cp >= 0 ? '+' : '−'}${num(Math.abs(l.cp) / 100, 1)}`; };
export const pliesDe = fen => { const [, t, , , , n] = fen.split(' '); return (Math.max(1, +n || 1) - 1) * 2 + (t === 'b' ? 1 : 0); };
export function pasos(fen, ucis) { const g = cargar(fen), o = []; for (const u of ucis ?? []) try { const m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); o.push({ uci: m.lan, san: m.san, antes: m.before, despues: m.after, color: m.color, captura: m.captured }); } catch { break; } return o; }

export class Visor {
  // alCambiar(visor) se llama en cada movimiento; adorno(visor) devuelve flechas y marcas para la posición.
  constructor(host, { blancasAbajo = true, alCambiar, adorno, motor = true, teclas = true } = {}) {
    this.alCambiar = alCambiar; this.adorno = adorno; this.tab = h('div.tablero');
    this.barra = h('div.barra', { 'aria-hidden': 'true' }, h('i')); this.txt = h('output.donde', { 'aria-live': 'off' }); this.vuelve = boton('Volver a la partida', () => this.volver(), 'suave peq', 'deshacer', { hidden: true });
    this.lineas = h('div.lineas', { hidden: true }); this.bm = motor && soloIcono('motor', 'Ver qué opina el motor', () => this.verMotor(!this.conMotor), { 'aria-pressed': 'false' });
    this.caja = h('div.visor', h('div.marco', this.barra, this.tab), h('div.mandos', soloIcono('ini', 'Al principio', () => this.ir(0)), soloIcono('atras', 'Jugada anterior', () => this.paso(-1)), soloIcono('sig', 'Jugada siguiente', () => this.paso(1)), soloIcono('fin', 'Al final', () => this.ir(1e9)), h('span.hueco', this.txt), this.bm, soloIcono('girar', 'Girar el tablero', () => this.girar())), this.vuelve, this.lineas);
    host.append(this.caja); this.t = new Tablero(this.tab, { blancasAbajo }); this.js = []; this.fen0 = ''; this.n = 0; this.v = null;
    if (teclas) { this.tecla = e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.role === 'radio' || (document.querySelector('dialog[open]') && !this.caja.closest('dialog'))) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); this.paso(d); } }; document.addEventListener('keydown', this.tecla); }
  }
  carga(fen0, js, n = 0) { this.fen0 = fen0; this.js = js; this.v = null; this.n = Math.min(n, js.length); this.pinta(false); }
  get fen() { return this.v ? (this.v.k ? this.v.js[this.v.k - 1].despues : this.v.base) : this.n ? this.js[this.n - 1].despues : this.fen0; }
  get ultima() { return this.v ? (this.v.k ? this.v.js[this.v.k - 1] : this.v.previa) : this.js[this.n - 1]; }
  ir(n) { if (this.v) { this.v.k = Math.max(0, Math.min(n, this.v.js.length)); } else this.n = Math.max(0, Math.min(n, this.js.length)); this.pinta(); }
  paso(d) { if (this.v) { const k = this.v.k + d; if (k < 0) return this.volver(); this.ir(k); } else this.ir(this.n + d); }
  volver() { this.v = null; this.pinta(); }
  // Enseña una variante desde una posición cualquiera sin perder el punto de la partida.
  variante(base, ucis, k = 1) { const js = pasos(base, ucis); const i = this.js.findIndex(j => j.despues === base); this.v = { base, js, k: Math.min(k, js.length), previa: i >= 0 ? this.js[i] : null }; if (i >= 0) this.n = i + 1; else if (base === this.fen0) this.n = 0; this.pinta(); }
  mueve(u) {
    if (!this.v) { if (this.js[this.n]?.uci === u) return this.paso(1); this.v = { base: this.fen, js: [], k: 0, previa: this.ultima }; }
    const v = this.v; v.js = v.js.slice(0, v.k).concat(pasos(this.fen, [u])); v.k = v.js.length; this.pinta(); this.verMotor(true);
  }
  girar() { this.t.girar(!this.t.blancasAbajo).then(() => this.pinta(false)); }
  pinta(animado = true) {
    const a = this.adorno?.(this) ?? {}, u = this.ultima; this.t.pon(this.fen, { ultima: u?.uci, animado, ...a }); this.t.mover(m => this.mueve(m));
    this.vuelve.hidden = !this.v || !this.js.length; const base = this.v ? pliesDe(this.v.base) : 0;
    cambia(this.txt, this.v ? [h('b', 'Variante '), this.v.js.length ? this.v.js.map((j, i) => { const p = base + i; return h('button' + (i + 1 === this.v.k ? '.act' : ''), { type: 'button', onclick: () => this.ir(i + 1) }, `${p % 2 === 0 ? (p >> 1) + 1 + '.' : i === 0 ? (p >> 1) + 1 + '…' : ''}${san(j.san)}`); }) : 'desde aquí'] : u ? (p => `${(p >> 1) + 1}${p % 2 ? '…' : '.'} ${san(u.san)}`)(pliesDe(this.fen0) + this.n - 1) : this.js.length || this.fen0.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR') ? 'Posición inicial' : this.fen0.split(' ')[1] === 'w' ? 'Mueven blancas' : 'Mueven negras');
    if (this.conMotor) this.motor(); this.alCambiar?.(this);
  }
  barraA(blancas) { this.barra.firstChild.style.height = `${blancas ?? 50}%`; this.barra.classList.toggle('neg', !this.t.blancasAbajo); }
  verMotor(si) { this.conMotor = si; this.bm?.setAttribute('aria-pressed', si); this.lineas.hidden = !si; if (si) this.motor(); else this.ctl?.abort(); }
  async motor() {
    this.ctl?.abort(); const ctl = this.ctl = new AbortController(), fen = this.fen, g = cargar(fen);
    if (g.isGameOver()) { cambia(this.lineas, h('p', g.isCheckmate() ? 'Jaque mate.' : 'Tablas.')); return; } if (!this.lineas.childElementCount) cambia(this.lineas, h('p.tenue', 'Pensando…')); this.lineas.classList.add('espera');
    try {
      for (const nodos of [150000, 1200000]) { const l = await mira(fen, { lineas: 3, nodos, senal: ctl.signal }); if (ctl.signal.aborted) return; const t = g.turn(), w = victoria(l[0]); this.barraA(t === 'w' ? w : 100 - w); this.lineas.classList.remove('espera');
        cambia(this.lineas, l.map(x => h('button.linea', { type: 'button', onclick: () => this.variante(fen, x.pv) }, h('b', notaEval(x, t)), h('span', linea(jugar(fen, x.pv, 7).jugadas, pliesDe(fen), 7))))); }
    } catch (e) { if (e.name !== 'AbortError') cambia(this.lineas, h('p', 'El motor no ha podido arrancar en este navegador.')); }
  }
  soltar() { this.ctl?.abort(); if (this.tecla) document.removeEventListener('keydown', this.tecla); this.t.soltar(); }
}
