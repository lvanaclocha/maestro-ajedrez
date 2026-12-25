// Lo que solo sale en el programa de Windows: su apartado en Ajustes, el aviso de versión nueva y la copia de otra parte.
import { h, cambia, boton, avisa } from '../ui.js';
import { E, guardaPerfil, avisar } from '../estado.js';
import { pausa } from '../cola.js';
import { mira } from '../vigila.js';
import { W } from '../windows.js';
let nueva = null; const DIA = 864e5;
export async function buscaVersion() { try { nueva = await W.nueva(); if (nueva) avisar('fichas'); } catch (e) { console.warn('versión', e.message); } setTimeout(buscaVersion, DIA / 2); return nueva; }
// Barra con la versión nueva, si la hay. Al instalarla el programa se cierra y se vuelve a abrir.
export function avisoVersion() {
  if (!nueva) return null; const n = h('div.novedad', h('span', h('b', `Hay una versión nueva (${nueva.v}).`), ' Tus datos se quedan como están.'), boton('Actualizar', async e => { const b = e.currentTarget; b.disabled = true; b.lastChild.textContent = 'Descargando…'; pausa(); try { await W.actualiza(nueva); } catch (x) { console.warn('actualizar', x); b.disabled = false; b.lastChild.textContent = 'Actualizar'; cambia(n, h('span', 'No he podido actualizar. ', h('a', { href: nueva.pagina, target: '_blank', rel: 'noopener' }, 'Descárgala aquí'), ' e instálala encima.')); } }, 'fuerte peq')); return n;
}
const marca = (id, texto, nota, si, alCambiar, no) => { const c = h('input', { type: 'checkbox', id, checked: si, disabled: no, onchange: () => alCambiar(c.checked) }); return h('label.marca', c, h('span', texto, h('small', nota))); };
export function panelWindows() {
  const caja = h('div'), v = h('p.tenue'); let a = { fondo: false, inicio: false };
  const pon = async x => { try { a = await W.ponAjustes({ ...a, ...x }); } catch (e) { console.warn('ajustes', e); avisa('Windows no me ha dejado cambiarlo.'); } pinta(); };
  const pinta = () => cambia(caja, avisoVersion(),
    marca('w-vigila', 'Traer solas mis partidas nuevas', 'Mira cada pocos minutos si has jugado, las analiza y te avisa si repites un error.', E.perfil.vigila !== false, si => { guardaPerfil({ vigila: si }); if (si) mira(true); }),
    marca('w-fondo', 'Seguir en marcha al cerrar la ventana', 'Se queda junto al reloj de Windows. Para cerrarlo del todo, botón derecho sobre su icono y «Salir».', a.fondo, si => pon({ fondo: si })),
    marca('w-inicio', 'Abrirse al encender el ordenador', a.fondo ? 'Arranca junto al reloj, sin abrir la ventana.' : 'Antes activa la opción de arriba.', a.inicio, si => pon({ inicio: si }), !a.fondo), v);
  W.ajustes().then(x => { a = x; pinta(); }).catch(e => console.warn('ajustes', e)); Promise.all([W.version(), W.motor]).then(([n, m]) => { v.textContent = `Versión ${n}. ${m ? `Motor: ${m.nombre}, hecho para tu procesador.` : 'El motor nativo no arranca en este ordenador, así que uso el del navegador, que es más lento. Puede que lo haya bloqueado el antivirus.'}`; }); pinta(); return caja;
}
