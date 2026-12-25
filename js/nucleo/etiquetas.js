// Explica cada decisión con dos cosas: en qué circunstancias se tomó (contexto) y, si fue un error, por qué (causa).
import tacticas from 'chess-tactics';
import { casillas, cambio, cambiaTurno, jugar, cargar, VALOR } from './tablero.js';
const detector = new tacticas.ChessTactics(['fork', 'pin', 'skewer']);
const NOMBRE = { fork: 'tenedor', pin: 'clavada', skewer: 'enfilada' };
const tactica = ctx => { try { return detector.classify(ctx)[0] ?? null; } catch { return null; } };

export function contexto(x) {
  const { d, i, j } = x, p = d.p, t = [], cas = casillas(j.antes), yo = j.color, rival = yo === 'w' ? 'b' : 'w';
  const lista = Object.entries(cas).map(([c, q]) => ({ c, ...q }));
  const div = p.division ?? {}, piezas = lista.filter(q => 'nbrq'.includes(q.tipo)).length;
  const fase = (div.end != null && i >= div.end) || piezas <= 4 ? 'final' : (div.middle != null ? i >= div.middle : i >= 24) ? 'medio' : 'apertura';
  t.push('fase:' + fase, 'color:' + (yo === 'w' ? 'blancas' : 'negras'), 'pieza:' + cas[j.uci.slice(0, 2)].tipo);
  const ini = p.clock?.initial;
  if (ini && p.clocks && i >= 2) {
    const antes = p.clocks[i - 2] / 100, gasto = Math.max(0, antes - p.clocks[i] / 100 + (p.clock.increment ?? 0));
    x.reloj = antes; x.gasto = gasto;
    if (antes < ini * 0.12) t.push('reloj:apuro');
    else if (fase !== 'apertura' && gasto <= Math.max(1, ini * 0.005)) t.push('reloj:impulsivo');
    else if (gasto >= ini * 0.06) t.push('reloj:muy pensada');
  }
  t.push('marcha:' + (x.antes >= 80 ? 'ganando' : x.antes >= 60 ? 'mejor' : x.antes > 40 ? 'igualado' : x.antes > 20 ? 'peor' : 'perdiendo'));
  const rey = c => lista.find(q => q.tipo === 'k' && q.color === c).c, damas = lista.filter(q => q.tipo === 'q').length;
  const lado = c => { const k = rey(c), f = k[0]; if (k[1] !== (c === 'w' ? '1' : '8')) return null; return 'gh'.includes(f) ? 'corto' : 'abc'.includes(f) ? 'largo' : 'centro'; };
  const mio = lado(yo), suyo = lado(rival);
  if (damas && fase !== 'final' && mio && suyo && mio !== suyo && mio !== 'centro' && suyo !== 'centro') t.push('rey:enroques opuestos');
  if (damas && i >= 20 && fase !== 'final' && mio === 'centro') t.push('rey:sin enrocar');
  if (fase === 'final') {
    const r = lista.filter(q => 'nbrq'.includes(q.tipo)).map(q => q.tipo);
    t.push('final:' + (!r.length ? 'peones' : r.every(q => q === 'r') ? 'torres' : r.every(q => 'nb'.includes(q)) ? 'piezas menores' : r.includes('q') ? 'con damas' : 'torre y menores'));
  }
  const peones = f => lista.some(q => q.tipo === 'p' && q.color === yo && q.c[0] === f);
  if (fase !== 'final' && peones('d') && !peones('c') && !peones('e')) t.push('peones:peón d aislado');
  if (x.previaRival >= 10) t.push('momento:el rival acaba de fallar');
  if (x.previaMia >= 10) t.push('momento:tras un error propio');
  if (p.opening?.name) t.push('apertura:' + p.opening.name.split(':')[0]);
  return t;
}

export function causa(x) {
  const { j } = x, yo = j.color, casos = { mejor: x.mejor, castigo: x.castigo };
  const mal = jugar(j.despues, casos.castigo?.pv), bien = jugar(j.antes, casos.mejor?.pv);
  const comida = j.captura ? VALOR[j.captura] : 0;
  const pierde = mal.delta - comida, gana = bien.delta; // en puntos de material
  x.lineaMala = mal.jugadas; x.lineaBuena = bien.jugadas; x.pierde = pierde; x.gana = gana;
  if (casos.castigo?.mate > 0 && !(casos.mejor?.mate < 0)) return { id: 'mate permitido', dato: casos.castigo.mate };
  if (casos.mejor?.mate > 0 && !(casos.castigo?.mate < 0)) return { id: 'mate no visto', dato: casos.mejor.mate };
  const r = mal.jugadas[0];
  if (r && pierde >= 2) {
    const destino = j.uci.slice(2, 4);
    if (r.captured && r.captured !== 'p') {
      const neto = cambio(j.despues, r.to);
      if (neto >= 2 && r.to === destino) return { id: 'pieza a casilla atacada', casilla: r.to, pieza: r.captured };
      if (neto >= 2) {
        const antes = cargar(j.antes).inCheck() ? 0 : cambio(cambiaTurno(j.antes), r.to);
        return antes >= 2 ? { id: 'amenaza no vista', casilla: r.to, pieza: r.captured } : { id: 'pieza desprotegida', casilla: r.to, pieza: r.captured };
      }
    }
    const tacR = tactica({ position: j.despues, evaluation: { sequence: casos.castigo.pv.join(' ') } });
    if (tacR) { const m = tacR.sequence?.[tacR.triggerIndex]; return { id: 'táctica del rival: ' + NOMBRE[tacR.type], pieza: m?.piece, casilla: m?.to }; }
    return { id: 'combinación del rival' };
  }
  const b = bien.jugadas[0];
  if (b && gana - Math.max(0, -pierde) >= 2) {
    if (b.captured && b.captured !== 'p' && cambio(j.antes, b.to) >= 2) return { id: 'pieza gratis no vista', casilla: b.to, pieza: b.captured };
    const tac = tactica({ position: j.antes, evaluation: { sequence: casos.mejor.pv.join(' ') } });
    if (tac) { const m = tac.sequence?.[tac.triggerIndex]; return { id: 'táctica no vista: ' + NOMBRE[tac.type], pieza: m?.piece, casilla: m?.to }; }
    return { id: 'combinación no vista' };
  }
  if (pierde >= 1) return { id: 'peón perdido' };
  const cas = casillas(j.antes), k = Object.entries(cas).find(([, q]) => q.tipo === 'k' && q.color === yo)[0], o = j.uci.slice(0, 2);
  const cerca = Math.abs(o.charCodeAt(0) - k.charCodeAt(0)) <= 1 && Math.abs(o[1] - k[1]) <= 2;
  if (x.ctx.includes('fase:final')) return { id: 'final mal jugado' };
  if (cas[o].tipo === 'p' && cerca && 'abcgh'.includes(k[0])) return { id: 'debilita su rey' };
  if (j.captura) return { id: 'cambio desfavorable' };
  return { id: 'plan equivocado' };
}
