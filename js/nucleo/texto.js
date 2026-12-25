// Convierte los hechos en español llano. Aquí no se calcula nada de ajedrez: solo se redacta.
import { corte } from './tablero.js';
import { nivel } from './nivel.js';
import { motivo, saldo, diferencias } from './motivos.js';
const COMIDA = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const L = { N: 'C', B: 'A', R: 'T', Q: 'D', K: 'R' };
export const san = s => s.replace(/[NBRQK]/g, c => L[c]);
const ART = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' };
export const pieza = p => ART[p] ?? 'la pieza', deLa = p => pieza(p).replace(/^el /, 'del ').replace(/^la /, 'de la ');
// «18…Txg5 19.Rxg5» a partir de la jugada número ply (0 = primera de blancas).
export function linea(jugadas, ply, max = 5) {
  return jugadas.slice(0, max).map((m, i) => { const n = ply + i, num = (n >> 1) + 1; return (n % 2 === 0 ? num + '.' : i === 0 ? num + '…' : '') + san(m.san); }).join(' ');
}
const lo = p => 'rq'.includes(p) ? 'la' : 'lo';
const puntos = n => n == null ? 'material' : n === 1 ? '1 punto de material' : `${n} puntos de material`;
const mayus = s => s[0].toUpperCase() + s.slice(1), lista = d => { const l = d.map((t, i) => i && t.startsWith('el rival ') && d[0].startsWith('el rival ') ? t.slice(9) : t); return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]; };
// Explica un error y la jugada buena. Las cifras y los motivos salen de las líneas del motor; el nivel solo cambia cómo se cuentan.
export function explicar(x) {
  const c = x.causa, s = san(x.j.san), cas = c.casilla, r = x.lineaMala, b = x.lineaBuena, yo = x.j.color ?? r[0]?.color, sencillo = nivel() === 'inicio';
  const m = x.pierde > 0 ? corte(r, x.pierde, COMIDA[x.j.captura] ?? 0) : null, w = x.gana > 0 ? corte(b, x.gana) : null, pierde = m ? m.puntos : x.pierde, gana = w ? w.puntos : x.gana;
  const resp = r[0] ? linea(r, x.i + 1, m?.n ?? 4) : '', bien = b.length ? linea(b, x.i, Math.max(3, w?.n ?? 5)) : '';
  // Lo que cambia de manos: «la calidad», «una pieza por un peón».
  const corona = (l, n, col) => l.slice(0, n).some(q => q.promotion && q.color === col), otro = yo === 'w' ? 'b' : 'w';
  const da = m && pierde != null ? corona(r, m.n, otro) ? null : saldo(r, m.n, yo, x.j.captura) : null, recibe = w && gana != null && (gana - (COMIDA[x.j.captura] ?? 0) >= 1 || / no vista/.test(c.id)) ? corona(b, w.n, yo) ? null : saldo(b, w.n, otro) : null;
  const cuesta = sencillo ? ` Te cuesta ${puntos(pierde)}.` : m && corona(r, m.n, otro) ? ' El rival corona.' : da ? ` Pierdes ${da}.` : '';
  const mr = sencillo ? null : motivo(r, { captura: x.j.captura, uci: x.j.uci }), mb = sencillo ? null : motivo(b, x.previa), fb = b.at(-1)?.after, dif = sencillo || !r.length || !b.length ? [] : diferencias(r.at(-1).after, fb, yo);
  // La línea se enseña hasta donde aparece la diferencia que se cuenta, para que se pueda ver en el tablero.
  const hasta = () => { for (let n = 3; n < Math.min(9, r.length); n++) if (diferencias(r[n - 1].after, fb, yo).includes(dif[0])) return n; return Math.min(9, r.length); };
  const nom = (id, tuyo) => ({ tenedor: 'un doble', clavada: 'una clavada', enfilada: 'una enfilada', encerrada: tuyo ? 'la opción de encerrar una pieza' : 'que te encierren una pieza' })[id];
  const t = {
    'pieza a casilla atacada': () => `${s} deja ${pieza(c.pieza)} en ${cas}, ${sencillo ? `donde te ${lo(c.pieza)} pueden comer` : `al alcance ${deLa(r[0].piece)}${r[0].piece === 'k' ? '' : ` de ${r[0].from}`}`}: ${resp}.${cuesta}`,
    'pieza desprotegida': () => sencillo ? `Con ${s} dejas sin defensa ${pieza(c.pieza)} de ${cas}: ${resp}.${cuesta}` : `${s} retira la defensa ${deLa(c.pieza)} de ${cas}: ${resp}.${cuesta}`,
    'amenaza no vista': () => sencillo ? `El rival ya atacaba ${pieza(c.pieza)} de ${cas} y ${s} no lo resuelve: ${resp}.${cuesta}` : `La amenaza sobre ${pieza(c.pieza)} de ${cas} ya estaba en el tablero y ${s} no la atiende: ${resp}.${cuesta}`,
    'peón perdido': () => `${s} ${sencillo ? 'suelta un peón' : 'cede un peón'}: ${resp}.${dif.length ? ` Además, ${dif[0]}.` : ''}`,
    'combinación del rival': () => sencillo ? `${s} permite una secuencia que gana ${puntos(pierde)}: ${resp}.` : `${s} permite ${mr ?? 'una secuencia forzada'}: ${resp}.${cuesta}`,
    'mate permitido': () => `${s} permite ${mr === 'el mate del pasillo' ? mr : c.dato > 5 ? 'un ataque de mate' : `mate en ${c.dato}`}: ${linea(r, x.i + 1, 6)}.`,
    'mate no visto': () => c.dato > 5 ? `Tenías ${sencillo ? 'la partida ganada por ataque directo' : 'un ataque de mate forzado'} y jugaste ${s}.` : `Había mate en ${c.dato} y jugaste ${s}.`,
    'pieza gratis no vista': () => sencillo ? `Podías comerte ${pieza(c.pieza)} de ${cas} y jugaste ${s}.` : `${mayus(pieza(c.pieza))} de ${cas} estaba sin defensa suficiente y jugaste ${s}.`,
    'combinación no vista': () => sencillo ? `Tenías una secuencia que ganaba ${puntos(gana)} y jugaste ${s}.` : `Tenías ${mb ?? 'una secuencia forzada'}${recibe ? ` que ganaba ${recibe}` : ''} y jugaste ${s}.`,
  }[c.id] ?? (c.id.startsWith('táctica del rival') ? () => `${s} permite ${mr && c.id.endsWith('enfilada') ? mr : nom(c.id.split(': ')[1])}: ${resp}.${cuesta}`
    : c.id.startsWith('táctica no vista') ? () => `Tenías ${nom(c.id.split(': ')[1], true)}${!sencillo && recibe ? ` que ganaba ${recibe}` : ''} y jugaste ${s}.`
    : sencillo ? () => `${s} no pierde material de inmediato, pero empeora mucho la posición. El motor sigue con ${resp}.`
    : () => { const que = { 'debilita su rey': 'debilita tu enroque', 'cambio desfavorable': 'es un cambio que favorece al rival', 'final mal jugado': 'empeora el final' }[c.id] ?? 'empeora la posición sin perder material'; return dif.length ? `${s} ${que}: frente a la línea buena, ${lista(dif)}. Sigue ${linea(r, x.i + 1, hasta())}.` : `${s} ${que}. Sigue ${resp}.`; });
  const porque = mb && !/no vista/.test(c.id) ? mb : null, cola = sencillo || c.id === 'mate no visto' ? '' : c.id.includes('no vista') && !recibe ? '' : porque && recibe ? `, con ${porque}: gana ${recibe}` : porque ? `, con ${porque}` : recibe && !/^(combinación|táctica) no vista/.test(c.id) ? `, y gana ${recibe}` : '';
  return { mal: t(), bien: bien && `Mejor ${bien}${cola}.`, motivoRival: mr, motivoTuyo: mb, diferencias: dif, pierdes: da, ganas: recibe };
}

// Lichess da las aperturas en inglés: se traduce la familia y las palabras corrientes de la variante.
const FAM = { Sicilian: 'siciliana', Scandinavian: 'escandinava', French: 'francesa', 'Caro-Kann': 'Caro-Kann', "King's Indian": 'india de rey', "Queen's Indian": 'india de dama', 'Nimzo-Indian': 'nimzoindia', 'East Indian': 'india del este', Indian: 'india', 'Old Indian': 'india antigua', Philidor: 'Philidor', Reti: 'Réti', 'Réti': 'Réti', 'Bogo-Indian': 'bogoindia', "Petrov's": 'Petrov', Pirc: 'Pirc', Modern: 'moderna', Owen: 'Owen', Nimzowitsch: 'Nimzowitsch', Alekhine: 'Alekhine', Dutch: 'holandesa', Slav: 'eslava', 'Semi-Slav': 'semieslava', English: 'inglesa', Hungarian: 'húngara', Polish: 'polaca', "King's": 'de rey', "Queen's": 'de dama', "King's Pawn": 'de peón de rey', "Queen's Pawn": 'de peón de dama', Italian: 'italiana', Scotch: 'escocesa', Vienna: 'vienesa', 'Four Knights': 'de los cuatro caballos', 'Three Knights': 'de los tres caballos', "Bishop's": 'de alfil', Elephant: 'del elefante', Rat: 'de la rata', Pterodactyl: 'del pterodáctilo', Saragossa: 'Zaragoza', Englund: 'Englund', Benoni: 'Benoni', Horwitz: 'Horwitz', 'St. George': 'San Jorge', London: 'Londres', Catalan: 'catalana', Danish: 'danés', Center: 'del centro', Ponziani: 'Ponziani', Gruenfeld: 'Grünfeld', 'Grünfeld': 'Grünfeld' };
const TIPO = { Defense: 'Defensa', Opening: 'Apertura', Game: 'Apertura', Attack: 'Ataque', Gambit: 'Gambito', System: 'Sistema' };
const SOLAS = { 'Ruy Lopez': 'Apertura española', 'Bird Opening': 'Apertura Bird', "Queen's Gambit Declined": 'Gambito de dama rehusado', "Queen's Gambit Accepted": 'Gambito de dama aceptado', "King's Gambit Declined": 'Gambito de rey rehusado', "King's Gambit Accepted": 'Gambito de rey aceptado', 'Slav Defense': 'Defensa eslava', 'Italian Game': 'Apertura italiana', "Queen's Gambit": 'Gambito de dama', "King's Gambit": 'Gambito de rey', 'Danish Gambit': 'Gambito danés' };
export function apertura(n = '') {
  if (!n) return ''; const [f, ...v] = n.split(': '), m = f.match(/^(.*) (Defense|Opening|Game|Attack|Gambit|System)$/), fam = SOLAS[f] ?? (m ? `${TIPO[m[2]]} ${FAM[m[1]] ?? m[1]}` : f);
  const vs = v.join(': ').split(', ').filter(Boolean).map(x => { const q = x.match(/^(.*) (Variation|Attack|Defense|Gambit|System|Line)$/); return q ? `${{ Variation: 'variante', Attack: 'ataque', Defense: 'defensa', Gambit: 'gambito', System: 'sistema', Line: 'línea' }[q[2]]} ${{ Open: 'abierta', Closed: 'cerrada', Classical: 'clásica', Exchange: 'del cambio', Advance: 'del avance', Normal: 'normal', Modern: 'moderna', Main: 'principal', Old: 'antigua', "Bishop's": 'del alfil', Accelerated: 'acelerada', Dragon: 'del dragón', Two: 'de los dos', "Two Knights": 'de los dos caballos', "Four Knights": 'de los cuatro caballos' }[q[1]] ?? q[1]}` : ({ Open: 'abierta', Closed: 'cerrada', Accepted: 'aceptado', Declined: 'rehusado' }[x] ?? x); });
  return fam + (vs.length ? `, ${vs.join(', ')}` : '');
}
