// Mientras el programa de Windows está abierto, mira si has jugado partidas nuevas, las analiza y avisa de lo que se repite.
import { E, oye, avisar, cuenta, ficha, todas, deVerdad } from './estado.js';
import { importaSitio, trabajo } from './cola.js';
import { erroresDe, familia } from './nucleo/estadisticas.js';
import { cuantos } from './ui.js';
import { W } from './windows.js';
const CADA = { lichess: 5, chesscom: 15 }, visto = {}, espera = new Set(); let mirando = false; // minutos entre consultas
// Con `ya` no espera a que pasen los minutos.
export async function mira(ya) {
  if (mirando || E.perfil.vigila === false || !navigator.onLine || trabajo.baja) return; mirando = true;
  try { for (const [s, m] of Object.entries(CADA)) {
    const ult = todas().find(f => f.src === s); if (!cuenta(s) || !ult || (ya !== true && Date.now() - (visto[s] ?? 0) < m * 6e4)) continue; visto[s] = Date.now(); const antes = new Set(E.fichas.map(f => f.id));
    try { await importaSitio(s, { desde: ult.t + 1, sola: true }); } catch (e) { console.warn('vigilar', s, e.message); continue; } E.fichas.forEach(f => { if (f.src === s && !antes.has(f.id)) espera.add(f.id); }); revisa();
  } } finally { mirando = false; }
}
// Qué decir de unas partidas recién analizadas: el error más caro de un tipo que ya repetías o, si no lo hay, cómo ha ido.
export function parte(l) {
  const mal = erroresDe(l).sort((a, b) => b.coste - a.coste), ult = deVerdad().slice(0, 25), veces = {}; erroresDe(ult).forEach(x => { veces[x.fam] = (veces[x.fam] ?? 0) + 1; }); const x = mal.find(x => veces[x.fam] >= 4), quien = l.length > 1 ? cuantos(l.length, 'partida nueva', 'partidas nuevas') : `Partida contra ${l[0].riv}`;
  if (x) return { titulo: `Otra vez: ${familia(x.fam).titulo.toLowerCase()}`, texto: `Contra ${x.f.riv}, en la jugada ${(x.e.i >> 1) + 1}. Van ${veces[x.fam]} en tus últimas ${ult.length} partidas. Toca para verla.`, ruta: `#analizar-${x.f.id}-${x.e.i + 1}` };
  return { titulo: `${quien}: ${mal.length ? cuantos(mal.length, 'error', 'errores') : 'ni un error importante'}`, texto: mal.length ? 'Ninguno es de los que más repites. Toca para repasarla.' : 'Bien jugado. Toca para verla.', ruta: l.length > 1 ? '#partidas' : `#partida-${l[0].id}` };
}
function revisa() {
  if (!espera.size) return; const l = [...espera].map(ficha).filter(Boolean); if (l.some(f => f.sin === 1)) return; espera.clear(); const buenas = l.filter(f => !f.sin); if (!buenas.length) return;
  const p = parte(buenas); W.aLaVista().then(si => si ? avisar('aviso', `${p.titulo}. ${p.texto.replace(/ Toca para .*/, '')}`) : W.avisa(p.titulo, p.texto, p.ruta)).catch(e => console.warn('avisar', e));
}
export function vigila() { oye('fichas', revisa); setTimeout(mira, 8000); setInterval(mira, 60000); }
