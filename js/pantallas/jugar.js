import { h, cambia, boton, grupo, elige, reloj, num, avisa, icono, ventana, recado } from '../ui.js';
import { E, nombres, guardaPerfil, deVerdad } from '../estado.js';
import { Tablero } from '../tablero.js';
import { cargar } from '../nucleo/tablero.js';
import { linea } from '../nucleo/texto.js';
import { juzgarJugada } from '../nucleo/partida.js';
import { NIVELES, jugadaDelNivel, mira } from '../motor.js';
import { ELOS, cercano, jugadaHumana, red } from '../maia.js';
import { analizaYa } from '../cola.js';
import { pasos } from '../visor.js';
const INI = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', RELOJ = [['0', 'Sin reloj'], ['120+1', '2 min + 1 s'], ['180+2', '3 min + 2 s'], ['300+3', '5 min + 3 s'], ['600+0', '10 min'], ['900+10', '15 min + 10 s']];
let viva; // la partida en marcha sobrevive si cambias de pantalla o se recarga la página
const SITIO = 'maestro-juego', foto = () => { try { viva && !viva.fin && viva.js.length ? localStorage.setItem(SITIO, JSON.stringify({ a: viva.a, u: viva.js.map(m => m.lan), t: viva.t, ck: viva.ck, t0: viva.t0 })) : localStorage.removeItem(SITIO); } catch { /* sin almacenamiento */ } };
const recupera = () => { try { const s = JSON.parse(localStorage.getItem(SITIO)); if (!s) return null; const j = new Juego(s.a); s.u.forEach(u => j.js.push(j.g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }))); return Object.assign(j, { t: s.t, ck: s.ck, t0: s.t0 }); } catch { return null; } };
export function jugar(host) {
  let enc; try { enc = JSON.parse(recado.getItem('jugar')); recado.removeItem('jugar'); } catch { /* nada encargado */ }
  if (enc) { viva = null; foto(); } else viva ??= recupera(); if (viva) { viva.monta(host); return () => viva?.desmonta(); }
  const elo = deVerdad().find(f => f.ey)?.ey, a = { nivel: 5, rival: 'persona', persona: cercano(elo ?? 1500), reloj: '0', color: 'azar', avisos: true, ...E.perfil.jugar }; const pon = c => { Object.assign(a, c); guardaPerfil({ jugar: enc ? { ...a, color: E.perfil.jugar?.color ?? 'azar' } : a }); }; if (enc) a.color = enc.color;
  const mini = h('div.tablero'); let t; const desc = h('p.tenue'), fuerza = h('div'), dn = () => { const v = NIVELES.find(x => x.n === a.nivel); desc.textContent = a.rival === 'persona' ? `Juega como alguien de ${num(a.persona)} puntos en Lichess: ve lo que esa persona vería y falla donde fallaría.` : `${v.t}${v.elo ? `, alrededor de ${num(v.elo)} de Elo de motor` : ''}.`; };
  const pinta = () => { cambia(fuerza, a.rival === 'persona' ? h('label', 'ELO del rival', h('input', { type: 'range', id: 'persona', min: ELOS[0], max: ELOS.at(-1), step: 100, value: a.persona, oninput: e => { pon({ persona: +e.target.value }); dn(); } })) : h('label', 'Nivel de la máquina', h('input', { type: 'range', id: 'nivel', min: 1, max: 10, value: a.nivel, oninput: e => { pon({ nivel: +e.target.value }); dn(); } }))); dn(); }; pinta();
  cambia(host, h('div.in.revision', h('header.cab', h('div', h('h1', 'Jugar'), h('p', enc?.titulo ?? 'Al acabar, la partida se analiza como las demás y puedes hablar sobre ella.'))), h('div.rev2', h('div.col1' + (enc ? '' : '.previa'), h('div.marco', mini)), h('div.col2.ajus', h('div', h('span.eti', 'Tu rival'), grupo([['persona', 'Una persona'], ['maquina', 'La máquina']], a.rival, v => { pon({ rival: v }); pinta(); }, 'Tu rival')), fuerza, desc,
    !enc && h('div', h('span.eti', 'Tu color'), grupo([['w', 'Blancas'], ['azar', 'Al azar'], ['b', 'Negras']], a.color, v => { pon({ color: v }); t.girar(v !== 'b'); }, 'Tu color')), h('label', 'Reloj', elige(RELOJ, a.reloj, v => pon({ reloj: v }), 'Reloj', 'reloj')), h('label.casilla', h('input', { type: 'checkbox', id: 'avisos', checked: a.avisos, onchange: e => pon({ avisos: e.target.checked }) }), h('span', h('b', 'Avísame si me equivoco'), h('small', 'Si una jugada te cuesta 10 puntos o más, te lo explico y puedes rectificar.'))), boton('Empezar', () => { t.soltar(); viva = new Juego({ ...a, persona: a.rival === 'persona' && a.persona, fen: enc?.fen ?? INI, color: a.color === 'azar' ? (Math.random() < .5 ? 'w' : 'b') : a.color }); cambia(host); viva.monta(host); }, 'fuerte grande', 'jugar')))));
  t = new Tablero(mini, { blancasAbajo: (enc?.color ?? a.color) !== 'b' }); t.pon(enc?.fen ?? INI, { animado: false }); return () => { viva ? viva.desmonta() : t.soltar(); };
}
// Una partida en marcha. Opciones de más para los entrenamientos: `tiempos` (segundos de cada bando), `corre` (el reloj anda desde
// el principio), `previas` (posiciones anteriores), `examen` (sin pistas ni deshacer) y `alAcabar` (quien la lanza cuenta el resultado).
export class Juego {
  constructor(a) { if (a.persona) red(a.persona).catch(() => {}); this.a = a; this.g = cargar(a.fen); this.ini = a.fen; this.js = []; this.ck = []; const [b, i] = a.reloj.split('+').map(Number); this.b = b; this.inc = i ?? 0; this.t = a.tiempos ? { ...a.tiempos } : b ? { w: b, b } : null; this.t0 = Date.now(); this.avisos = 0; this.turno0(); }
  turno0() { this.marca = performance.now(); }
  get rival() { return this.a.persona ? { n: `Rival de ${num(this.a.persona)}`, t: 'Juega como una persona de ese nivel, con sus aciertos y sus fallos.', nombre: this.a.nombre ?? 'Rival', guarda: `Maia ${this.a.persona}` } : { n: `Máquina, nivel ${this.a.nivel}`, t: NIVELES.find(x => x.n === this.a.nivel).t, nombre: 'Máquina', guarda: `Máquina nivel ${this.a.nivel}` }; }
  monta(host) {
    this.host = host; const op = this.a.color === 'w' ? 'b' : 'w', v = this.rival; this.tr = { w: h('time'), b: h('time') }; this.bx = h('div.tablero'); this.nota = h('div.fallo', { 'aria-live': 'polite' }); this.mv = h('p.corridas'); this.acc = h('div.fila');
    const quien = (c, n) => h('div.jugador', h('i.color.' + (c === 'w' ? 'bl' : 'ne')), h('b', n), this.t && this.tr[c]);
    cambia(host, h('div.in.revision', h('header.cab', h('div', h('h1', this.a.titulo ?? v.n), h('p', this.a.sub ?? v.t))), h('div.rev2', h('div.col1', quien(op, v.nombre), h('div.marco', this.bx), quien(this.a.color, nombres()[0] || 'Tú')), h('div.col2', this.nota, this.mv, this.acc))));
    this.tab = new Tablero(this.bx, { blancasAbajo: this.a.color === 'w' }); this.montado = true; this.pinta(false); this.sig(); this.tic = setInterval(() => this.late(), 200);
  }
  desmonta() { this.montado = false; clearInterval(this.tic); if (this.t && !this.fin && !this.pausa) this.pausaR(); this.tab?.soltar(); if (this.fin) viva = null; }
  pausaR() { this.gasta(); this.pausa = true; }
  gasta() { if (!this.t || this.pausa || (this.js.length < 1 && !this.a.corre)) { this.turno0(); return; } const c = this.g.turn(); this.t[c] = Math.max(0, this.t[c] - (performance.now() - this.marca) / 1000); this.turno0(); }
  late() { if (!this.t || this.fin) return; if (!this.congela) this.gasta(); else this.turno0(); for (const c of 'wb') { this.tr[c].textContent = reloj(this.t[c]); this.tr[c].classList.toggle('poco', this.t[c] < 20); } const c = this.g.turn(); if (this.t[c] <= 0) this.acaba('outoftime', c === 'w' ? 'black' : 'white', c === this.a.color ? 'Se te ha acabado el tiempo.' : 'A tu rival se le ha acabado el tiempo.'); }
  pinta(anim = true) {
    const u = this.js.at(-1); this.tab.pon(this.g.fen(), { ultima: u?.lan, animado: anim }); cambia(this.mv, linea(this.js, this.ply0(), 400)); this.mv.scrollTop = 1e6;
    if (this.fin) return; cambia(this.acc, !this.a.examen && [boton('Pista', () => this.pista(), '', 'idea'), boton('Deshacer', () => this.deshace(), '', 'deshacer', { disabled: this.js.length < (this.a.color === 'w' ? 1 : 2) })], boton(this.a.examen ? 'Rendirme' : 'Abandonar', () => this.acaba('resign', this.a.color === 'w' ? 'black' : 'white', 'Has abandonado.'), 'suave', 'bandera'));
  }
  ply0() { const [, t, , , , n] = this.ini.split(' '); return (n - 1) * 2 + (t === 'b' ? 1 : 0); }
  // La persona tarda lo que tardaría alguien: más si le sobra tiempo, casi nada si va apurada.
  async piensa(f) {
    const ini = Date.now(), t = this.t?.[this.g.turn()], largo = 350 + 1900 * Math.random() ** 2; let u;
    if (this.a.persona) try { u = await jugadaHumana([...(this.a.previas ?? []), this.ini, ...this.js.map(m => m.after)], this.a.persona); } catch (e) { console.warn('maia', e); if (!this.dicho) avisa('No he podido cargar a ese rival. Sigue la máquina, a un nivel parecido.'); this.dicho = true; }
    u ??= await jugadaDelNivel(f, this.a.persona ? Math.max(3, Math.min(6, Math.round((this.a.persona - 600) / 200))) : this.a.nivel, this.g.moves({ verbose: true }).map(m => m.lan), t != null ? Math.min(600, t * 25) : 500);
    await new Promise(r => setTimeout(r, Math.max(0, (this.a.persona ? Math.min(largo, (t ?? 60) * 60) : 450) - (Date.now() - ini)))); return u;
  }
  async sig() { this.pausa = false; this.turno0(); if (this.fin || !this.montado) return; if (this.g.turn() === this.a.color) { this.tab.mover(u => this.mia(u), this.a.color); return; } this.tab.quieto(); if (this.pensando) return; this.pensando = true; const f = this.g.fen(), u = await this.piensa(f); this.pensando = false; if (this.fin || this.g.fen() !== f) return this.sig(); this.haz(u); if (this.montado) { this.pinta(); this.sig(); } }
  haz(u) { this.gasta(); const c = this.g.turn(), m = this.g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); if (this.t) { this.t[c] += this.js.length > 1 || this.a.corre ? this.inc : 0; this.ck.push(Math.round(this.t[c] * 100)); } this.js.push(m); foto(); if (this.g.isGameOver()) { const mate = this.g.isCheckmate(); this.acaba(mate ? 'mate' : this.g.isStalemate() ? 'stalemate' : 'draw', mate ? (m.color === 'w' ? 'white' : 'black') : null, mate ? (m.color === this.a.color ? '¡Jaque mate! Has ganado.' : 'Jaque mate. Gana tu rival.') : 'Tablas.'); } return m; }
  async mia(u) {
    cambia(this.nota); const antes = this.g.fen(), m = this.haz(u); if (this.fin) return; this.pinta();
    if (this.a.avisos) { this.congela = true; const [a] = await mira(antes, { nodos: 200000 }), [d] = await mira(m.after, { nodos: 200000 }); this.congela = false; this.turno0(); if (this.fin || this.g.fen() !== m.after) return; const x = juzgarJugada({ antes, despues: m.after, uci: m.lan, san: m.san, captura: m.captured, color: m.color, ply: this.ply0() + this.js.length - 1, mejor: a, castigo: d });
      if (x.perdida >= 10 && x.antes > 15) { this.avisos++; this.congela = true; this.tab.flechas([{ u: d.pv[0], t: 'mal' }]); this.tab.quieto(); const sigue = () => { this.congela = false; cambia(this.nota); }; cambia(this.nota, h('div.nota.tu', h('p.que', h('b', x.perdida >= 20 ? 'Ojo, error grave' : 'Ojo'), h('span', `${num(x.antes)} % → ${num(x.despues)} %`)), h('p', x.mal), h('div.fila', boton('Rectificar', () => { sigue(); this.quita(1); this.pinta(); this.sig(); }, 'fuerte peq', 'deshacer'), boton('Seguir así', () => { sigue(); this.sig(); }, 'peq'), boton('Ver lo mejor', e => { e.currentTarget.replaceWith(h('b', x.bien)); }, 'peq')))); return; } }
    this.sig();
  }
  quita(n) { for (; n > 0 && this.js.length; n--) { this.g.undo(); this.js.pop(); this.ck.pop(); } foto(); }
  deshace() { if (this.pensando || this.fin) return; cambia(this.nota); this.congela = false; this.quita(this.g.turn() === this.a.color ? 2 : 1); this.pinta(); this.sig(); }
  async pista() { if (this.g.turn() !== this.a.color) return; const f = this.g.fen(), [a] = await mira(f, { nodos: 400000 }); if (this.g.fen() !== f) return; this.tab.flechas([{ u: a.pv[0], t: 'bien' }]); cambia(this.nota, h('div.nota', h('p', 'Prueba ', h('b', linea(pasos(f, a.pv).map(j => ({ san: j.san })), this.ply0() + this.js.length, 4)), '.'))); }
  acaba(status, gana, texto) {
    if (this.fin) return; this.fin = { status, gana }; foto(); clearInterval(this.tic); this.tab.quieto(); this.pinta(); if (this.a.alAcabar) { cambia(this.nota); cambia(this.acc); this.a.alAcabar(this, texto); return; } const larga = this.js.length >= 10 && this.ini === INI; const est = h('p.tenue', { role: 'status' }); let b;
    cambia(this.nota, h('div.nota.' + (!gana ? '' : (gana[0] === this.a.color ? 'bien' : 'tu')), h('p.que', h('b', texto)), larga ? h('p', 'Analízala para ver tus errores y poder preguntar sobre ella.') : this.ini === INI ? h('p', 'Ha sido demasiado corta para analizarla.') : null, est, h('div.fila', larga && (b = boton('Analizar la partida', async () => { b.disabled = true; const yo = nombres()[0] || 'Tú', mq = this.rival.guarda, w = this.a.color === 'w'; try { const f = await analizaYa({ id: 'm' + this.t0.toString(36), variant: 'standard', createdAt: this.t0, speed: null, status, players: { white: { user: { name: w ? yo : mq } }, black: { user: { name: w ? mq : yo } } }, ...(gana && { winner: gana }), opening: { name: '' }, moves: this.js.map(m => m.san).join(' '), ...(this.t && { clocks: this.ck, clock: { initial: this.b, increment: this.inc } }), origen: 'maquina' }, yo, (p, n, t) => { est.textContent = `Analizando… ${num((p === 'rápida' ? 0 : 50) + 50 * n / t)} %`; }); viva = null; location.hash = `#partida-${f.id}`; } catch (e) { console.warn(e); est.textContent = 'No he podido analizarla.'; b.disabled = false; } }, 'fuerte')), boton('Jugar otra', () => { this.tab.soltar(); viva = null; const x = this.host; jugar(x); }, larga ? '' : 'fuerte')))); cambia(this.acc);
  }
}
export { icono, avisa, ventana };
