// Stockfish: un motor «vivo» para lo que se ve y un equipo aparte para analizar partidas enteras. En el navegador corre en WebAssembly; en el programa de Windows, el nativo.
import { Motor, Equipo } from './nucleo/uci.js';
import { W } from './windows.js';
const RUTA = new URL('../lib/stockfish.js', import.meta.url);
const nucleos = navigator.hardwareConcurrency || 2;
function delNavegador() {
  const w = new Worker(RUTA); let fallo;
  w.addEventListener('error', e => { fallo = e; console.error('motor', e.message); });
  return { enviar: s => w.postMessage(s), escuchar: fn => w.addEventListener('message', e => fn(String(e.data))), cerrar: () => w.terminate() };
}
export function crear(hash = 16, { fondo = true, hilos = 1 } = {}) { const m = new Motor(W ? W.motorNativo(delNavegador, { fondo }) : delNavegador(), hash); if (W && hilos > 1) m.di('setoption name Threads value ' + hilos); return m; }
let vivo; export const motor = () => vivo ??= crear(W ? 128 : 32, { fondo: false, hilos: Math.max(1, Math.min(4, nucleos >> 1)) });
const movil = matchMedia('(pointer: coarse)').matches;
let eq; export const equipo = () => eq ??= new Equipo(() => crear(), Math.max(1, Math.min(W ? 12 : movil ? 2 : 4, nucleos - 1)));
export const soltarEquipo = () => { eq?.cerrar(); eq = null; };

// Pregunta al motor vivo por una posición, con memoria para no repetir. Devuelve hasta `lineas` variantes. El nativo, en el mismo tiempo, mira cuatro veces más.
let mas; const fuerza = async () => mas ??= await W?.motor ? 4 : 1;
const memo = new Map();
export async function mira(fen, { lineas = 1, nodos = 400000, senal } = {}) {
  const k = `${fen}|${lineas}|${nodos}`; if (memo.has(k)) return memo.get(k);
  const r = await motor().analizar(fen, { nodos: nodos * await fuerza(), lineas, senal, opciones: { UCI_LimitStrength: 'false', 'Skill Level': 20 } });
  if (senal?.aborted) throw new DOMException('Detenido', 'AbortError');
  if (memo.size > 400) memo.delete(memo.keys().next().value); memo.set(k, r.lineas); return r.lineas;
}

// Niveles para jugar. «azar» es la proporción de jugadas flojas a propósito en los niveles más bajos.
export const NIVELES = [
  { n: 1, t: 'Empezando', skill: 0, prof: 1, azar: .35 }, { n: 2, t: 'Muy fácil', skill: 0, prof: 2, azar: .15 }, { n: 3, t: 'Fácil', skill: 2, prof: 4, azar: .05 }, { n: 4, t: 'Aficionado', elo: 1400 }, { n: 5, t: 'Club', elo: 1600 },
  { n: 6, t: 'Club fuerte', elo: 1800 }, { n: 7, t: 'Experto', elo: 2000 }, { n: 8, t: 'Maestro', elo: 2300 }, { n: 9, t: 'Gran maestro', elo: 2700 }, { n: 10, t: 'Máquina', skill: 20 }];
export async function jugadaDelNivel(fen, nivel, legales, ms = 500) {
  const v = NIVELES.find(x => x.n === nivel) ?? NIVELES[4];
  if (v.azar && Math.random() < v.azar) return legales[Math.floor(Math.random() * legales.length)];
  const opciones = v.elo ? { UCI_LimitStrength: 'true', UCI_Elo: v.elo, 'Skill Level': 20 } : { UCI_LimitStrength: 'false', 'Skill Level': v.skill };
  return (await motor().analizar(fen, { ...(v.prof ? { prof: v.prof } : { ms }), opciones })).jugada;
}
