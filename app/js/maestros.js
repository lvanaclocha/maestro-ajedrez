// Lo que sabe la app de las partidas de maestros. Se carga la primera vez que hace falta.
import { texto } from './coleccion.js';
import { leeArbol, leeNombres, leePartidas, clave } from './nucleo/repertorio.js';
const una = fn => { let p; return () => p ??= fn().catch(e => { p = null; throw e; }); };
export const arbol = una(async () => leeArbol(await texto('maestros/arbol'))), nombres = una(async () => leeNombres(await texto('maestros/nombres')));
const letras = {}; export const partidasDe = L => letras[L] ??= texto(`maestros/${L}`).then(leePartidas).catch(e => { delete letras[L]; throw e; });
export async function partidaDe(id) { for (const L of [id[0], ...'ABCDE'.replace(id[0], '')]) { const p = (await partidasDe(L)).find(x => x.id === id.slice(1)); if (p) return p; } return null; }
// Nombre de la última posición con nombre de un camino.
export function comoSeLlama(nom, js) { for (let i = js.length; i--;) { const x = nom.get(clave(js[i].despues)); if (x) return x; } return null; }
export const corto = n => n.includes(',') ? n.split(',')[0] : n;
export const enlace = p => `https://lichess.org/broadcast/-/-/${p.u}`;
export const ORIGEN = 'Partidas de las retransmisiones de Lichess, con licencia CC BY-SA 4.0.';
