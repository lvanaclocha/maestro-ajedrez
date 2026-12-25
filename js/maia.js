// El rival que juega como una persona: descarga la red del ELO pedido la primera vez y la recuerda.
import { lee, predice, escoge } from './nucleo/maia.js';
import { binario } from './coleccion.js';
export const ELOS = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
export const cercano = elo => ELOS.reduce((a, b) => Math.abs(b - elo) < Math.abs(a - elo) ? b : a);
const redes = new Map();
export function red(elo) { if (!redes.has(elo)) redes.set(elo, binario(`maia/${elo}`).then(lee).catch(e => { redes.delete(elo); throw e; })); return redes.get(elo); }
// fens: las posiciones de la partida, de la más antigua a la actual (bastan las ocho últimas).
export const probables = async (fens, elo) => predice(await red(elo), fens.slice(-8));
export const jugadaHumana = async (fens, elo) => escoge(await probables(fens, elo)).uci;
