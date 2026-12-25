import { h, cambia, boton, fecha, soloIcono, pregunta, icono, recado } from '../ui.js';
import { E, oye, borraCharla } from '../estado.js';
import { Charla } from '../charla.js';
let abierta; // recuerda la última conversación mientras la app siga abierta
export function preguntar(host, [id]) {
  let ch, enc = recado.getItem('pregunta'); recado.removeItem('pregunta'); const zona = h('div.desliza'), lista = h('nav.charlas', { 'aria-label': 'Conversaciones anteriores' });
  const abre = c => { ch?.soltar(); ch = new Charla({ charla: c, alEnviar: () => zona.querySelector('.hola')?.remove() }); abierta = ch.c; cambia(zona, !ch.c.m.length && !enc && h('div.hola', h('h1', '¿Qué quieres saber?'), h('p', `Pregunta por tus partidas, por un error concreto o por cómo mejorar. Antes de contestar miro tus ${E.fichas.length ? `${E.fichas.length} partidas` : 'partidas'} y consulto a Stockfish.`)), ch.nodo); pl(); requestAnimationFrame(() => ch.c.m.length && ch.abajoDelTodo()); };
  const pl = () => cambia(lista, boton('Nueva conversación', () => { abierta = null; abre(); }, 'peq', 'mas'), E.charlas.slice(0, 40).map(c => h('div.ch' + (c.id === ch?.c.id ? '.act' : ''), h('button', { type: 'button', onclick: () => c.dentro && c.partida ? location.hash = `#partida-${c.partida}` : abre(c) }, h('span', c.titulo), h('small', fecha(c.t, true))), soloIcono('papelera', `Borrar «${c.titulo}»`, async () => { if (await pregunta('Borrar la conversación', `Se borrará «${c.titulo}».`, 'Borrar', 'rojo')) { borraCharla(c.id); if (ch.c.id === c.id) { abierta = null; abre(); } else pl(); } }))));
  const det = h('details.hist', h('summary', icono('partidas', 20), 'Conversaciones'), lista); if (matchMedia('(min-width: 1000px)').matches) det.open = true;
  cambia(host, h('div.pregunta', det, zona)); abre(enc ? undefined : E.charlas.find(c => c.id === id) ?? abierta); if (enc) ch.envia(enc);
  const o = [oye('ia', () => ch.refresca()), oye('charlas', pl)]; return () => { o.forEach(x => x()); if (!ch.ctl) ch.soltar(); };
}
