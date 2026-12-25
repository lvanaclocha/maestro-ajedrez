// Convierte los hechos en español llano. Aquí no se calcula nada de ajedrez: solo se redacta.
import { corte } from './tablero.js';
const COMIDA = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const L = { N: 'C', B: 'A', R: 'T', Q: 'D', K: 'R' };
export const san = s => s.replace(/[NBRQK]/g, c => L[c]);
const ART = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' };
export const pieza = p => ART[p] ?? 'la pieza';
// «18…Txg5 19.Rxg5» a partir de la jugada número ply (0 = primera de blancas).
export function linea(jugadas, ply, max = 5) {
  return jugadas.slice(0, max).map((m, i) => { const n = ply + i, num = (n >> 1) + 1; return (n % 2 === 0 ? num + '.' : i === 0 ? num + '…' : '') + san(m.san); }).join(' ');
}
const lo = p => 'rq'.includes(p) ? 'la' : 'lo';
const puntos = n => n == null ? 'material' : n === 1 ? '1 punto de material' : `${n} puntos de material`;
export function explicar(x) {
  const c = x.causa, s = san(x.j.san), cas = c.casilla, r = x.lineaMala, b = x.lineaBuena;
  const m = x.pierde > 0 ? corte(r, x.pierde, COMIDA[x.j.captura] ?? 0) : null, w = x.gana > 0 ? corte(b, x.gana) : null, pierde = m ? m.puntos : x.pierde, gana = w ? w.puntos : x.gana;
  const resp = r[0] ? linea(r, x.i + 1, m?.n ?? 4) : '', bien = b.length ? linea(b, x.i, Math.max(3, w?.n ?? 5)) : '';
  const t = {
    'pieza a casilla atacada': () => `${s} deja ${pieza(c.pieza)} en ${cas}, donde te ${lo(c.pieza)} pueden comer: ${resp}. Te cuesta ${puntos(pierde)}.`,
    'pieza desprotegida': () => `Con ${s} dejas sin defensa ${pieza(c.pieza)} de ${cas}: ${resp}. Te cuesta ${puntos(pierde)}.`,
    'amenaza no vista': () => `El rival ya atacaba ${pieza(c.pieza)} de ${cas} y ${s} no lo resuelve: ${resp}. Te cuesta ${puntos(pierde)}.`,
    'peón perdido': () => `${s} suelta un peón: ${resp}.`,
    'combinación del rival': () => `${s} permite una secuencia que gana ${puntos(pierde)}: ${resp}.`,
    'mate permitido': () => `${s} ${c.dato > 5 ? 'permite un ataque de mate' : `permite mate en ${c.dato}`}: ${linea(r, x.i + 1, 6)}.`,
    'mate no visto': () => c.dato > 5 ? `Tenías la partida ganada por ataque directo y jugaste ${s}.` : `Había mate en ${c.dato} y jugaste ${s}.`,
    'pieza gratis no vista': () => `Podías comerte ${pieza(c.pieza)} de ${cas} y jugaste ${s}.`,
    'combinación no vista': () => `Tenías una secuencia que ganaba ${puntos(gana)} y jugaste ${s}.`,
  }[c.id] ?? (c.id.startsWith('táctica del rival') ? () => `${s} permite una ${c.id.split(': ')[1]}: ${resp}. Te cuesta ${puntos(pierde)}.`.replace('una tenedor', 'un tenedor').replace('una encerrada', 'que te encierren una pieza')
    : c.id.startsWith('táctica no vista') ? () => `Tenías una ${c.id.split(': ')[1]} y jugaste ${s}.`.replace('una tenedor', 'un tenedor').replace('una encerrada', 'la opción de encerrar una pieza')
    : () => `${s} no pierde material de inmediato, pero empeora mucho la posición. El motor sigue con ${resp}.`);
  return { mal: t(), bien: bien && `Mejor ${bien}.` };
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
