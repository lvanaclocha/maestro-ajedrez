// Arranque y navegación por #pantalla.
import { h, cambia, icono, avisa } from './ui.js';
import { E, cargar, oye } from './estado.js';
import { prepara } from './ia/ia.js';
import { arranca, retoma } from './cola.js';
import { hoy } from './pantallas/hoy.js';
import { partidas } from './pantallas/partidas.js';
import { partida } from './pantallas/partida.js';
import { patrones, patron } from './pantallas/patrones.js';
import { entrenar } from './pantallas/entrenar.js';
import { repertorio } from './pantallas/repertorio.js';
import { adivina } from './pantallas/adivina.js';
import { problemas } from './pantallas/problemas.js';
import { jugar } from './pantallas/jugar.js';
import { analizar } from './pantallas/analizar.js';
import { ajustes } from './pantallas/ajustes.js';
import { ayuda, abreAyuda } from './pantallas/ayuda.js';
import { recupera, vueltaDeOpenRouter } from './pantallas/conexion.js';
import { abreImportar } from './pantallas/importar.js';
import { buscaVersion } from './pantallas/windows.js';
import { vigila } from './vigila.js';
import { W } from './windows.js';

const RUTAS = { hoy, partidas, partida, patrones, patron, entrenar, problemas, repertorio, adivina, jugar, analizar, preguntar: analizar, ajustes, ayuda }, PADRE = { partida: 'partidas', patron: 'patrones', problemas: 'entrenar', adivina: 'entrenar', repertorio: 'patrones', preguntar: 'analizar' };
const NAV = [['hoy', 'Hoy'], ['partidas', 'Partidas'], ['patrones', 'Patrones'], ['entrenar', 'Entrenar'], ['jugar', 'Jugar'], ['analizar', 'Analizar']];
document.body.classList.add(E.casa); if (W) document.body.classList.add('windows'); const app = document.getElementById('app'), nav = document.querySelector('.barra-nav'); document.querySelector('a.ajus').append(icono('ajustes')); const interr = document.querySelector('.interr'); interr.append(icono('ayuda')); interr.onclick = () => abreAyuda(app.dataset.p);
nav.append(...NAV.map(([k, t]) => h('a', { href: '#' + k, 'data-k': k }, icono(k, 24), h('span', t))));
let suelta;
function ve() {
  const [q, ...a] = (location.hash.slice(1) || 'hoy').split('-'), k = RUTAS[q] ? q : 'hoy'; try { suelta?.(); } catch (e) { console.warn(e); } suelta = null; document.querySelectorAll('dialog[open]').forEach(d => d.close()); app.replaceChildren(); app.dataset.p = k; scrollTo(0, 0);
  nav.querySelectorAll('a').forEach(n => { const s = n.dataset.k === (PADRE[k] ?? k); n.toggleAttribute('aria-current', s); if (s) n.setAttribute('aria-current', 'page'); });
  try { suelta = RUTAS[k](app, a); } catch (e) { console.error(e); cambia(app, h('div.in.pag', h('h1', 'Algo ha fallado'), h('p', 'No he podido abrir esta pantalla.'), h('a.boton', { href: '#hoy' }, 'Volver a Hoy'))); }
}
addEventListener('hashchange', ve); oye('aviso', avisa); oye('cola', x => { if (x?.fin && x.hechas) avisa(`Listo: ${x.hechas - x.fallos} partida${x.hechas - x.fallos === 1 ? '' : 's'} analizada${x.hechas - x.fallos === 1 ? '' : 's'}.${x.fallos ? ` ${x.fallos} no se han podido leer.` : ''}`); });
// Cuando llega una versión nueva con la página abierta, se conserva lo que estabas escribiendo.
window.claude?.hot?.snapshot?.(() => ({ borrador: document.getElementById('pregunta')?.value ?? '' }));
async function empieza(antes) {
  await cargar(); await vueltaDeOpenRouter(); ve(); prepara(); arranca(); retoma(); const c = document.getElementById('pregunta'); if (c && antes?.borrador) c.value = antes.borrador;
}
window.claude?.hot?.ready ? window.claude.hot.ready(empieza) : await empieza(window.claude?.hot?.data);
// En el programa de Windows: partidas abiertas con doble clic, avisos que llevan a una pantalla, partidas nuevas y versiones nuevas.
if (W) { const pgn = async () => { const l = await W.pgn(); if (l.length) { document.querySelectorAll('dialog[open]').forEach(d => d.close()); abreImportar(null, l); } }; W.oye('pgn', pgn); W.oye('ir', r => { location.hash = r; }); pgn(); recupera(); vigila(); setTimeout(buscaVersion, 4000); }
if (E.casa === 'web' && 'serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(e => console.warn('sin conexión no disponible', e));
