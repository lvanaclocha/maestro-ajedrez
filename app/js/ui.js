// Piezas de interfaz compartidas. h() crea elementos sin pasar nunca por HTML: todo texto entra como texto.
const SVG = new Set(['svg', 'path', 'line', 'circle', 'rect', 'g', 'text', 'polyline', 'title', 'clipPath', 'defs']);
export function h(que, props, ...hijos) {
  const [tag, ...cl] = que.split('.'), n = SVG.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag || 'div');
  if (cl.length) n.setAttribute('class', cl.join(' '));
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { hijos.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) n.style.setProperty(a, b);
    else if (k === 'value' || k === 'checked' || k === 'disabled') n[k] = v; else n.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : v);
  }
  mete(n, hijos); return n;
}
export function mete(n, hijos) { for (const x of [hijos].flat(9)) if (x != null && x !== false) n.append(x.nodeType ? x : String(x).replace(/(\d) %/g, '$1\u00a0%')); return n; }
export const cambia = (n, ...hijos) => { n.replaceChildren(); return mete(n, hijos); };

// Iconos de trazo, dibujados aquí para no cargar ninguna biblioteca.
const TRAZOS = {
  hoy: 'M4 11 12 4l8 7M6 10v9h12v-9M10 19v-5h4v5', partidas: 'M4 6h16M4 12h16M4 18h10', patrones: 'M5 19V11M12 19V5M19 19v-5', entrenar: 'M12 3a9 9 0 1 0 9 9M12 7.5a4.5 4.5 0 1 0 4.5 4.5M12 12l8-8M16 4h4v4', jugar: 'M8 20h8M9 20c0-4 1-5 1-8h4c0 3 1 4 1 8M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6M8.5 12h7',
  analizar: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13M15.3 15.3 20.5 20.5M8 10.5h5M10.5 8v5',
  preguntar: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12.5h5', ayuda: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M9.3 9.4a2.8 2.8 0 1 1 4 2.5c-.9.5-1.3 1-1.3 2M12 16.9v.1', ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', atras: 'M15 5l-7 7 7 7', sig: 'M9 5l7 7-7 7', ini: 'M18 5l-7 7 7 7M7 5v14', fin: 'M6 5l7 7-7 7M17 5v14', girar: 'M7 4v13M4 14l3 3 3-3M17 20V7M14 10l3-3 3 3',
  reloj: 'M12 5a8 8 0 1 1 0 16 8 8 0 0 1 0-16M12 9v4l2.5 2M9.5 2.5h5', libro: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13', pieza: 'M5 9h4a2 2 0 1 1 4 0h6v4a2 2 0 1 0 0 4v3H5v-4a2 2 0 1 0 0-4z',
  mas: 'M12 5v14M5 12h14', abajo: 'M6 9.5l6 6 6-6', enlace: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1', llave: 'M8 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8M11 12.5 20 4M16.5 7.2l2.5 2.5', cerrar: 'M6 6l12 12M18 6L6 18', enviar: 'M5 12h13M12 5l7 7-7 7', parar: 'M7 7h10v10H7z', idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.8c.6.5 1 1.3 1 2.2h5c0-.9.4-1.7 1-2.2A6 6 0 0 0 12 3z', deshacer: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4', bandera: 'M6 21V4h11l-2 4 2 4H6', ok: 'M5 12.5l4.5 4.5L19 7', fuera: 'M14 5h5v5M19 5l-8 8M17 13v6H5V7h6', papelera: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', motor: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
};
export const icono = (n, t = 22) => h('svg', { viewBox: '0 0 24 24', width: t, height: t, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, h('path', { d: TRAZOS[n] }));
export const boton = (texto, onclick, clase = '', ic, extra) => h('button' + (clase && '.' + clase.replaceAll(' ', '.')), { type: 'button', onclick, ...extra }, ic && icono(ic, 20), texto && h('span', texto));
export const soloIcono = (ic, etiqueta, onclick, extra) => h('button.ico', { type: 'button', 'aria-label': etiqueta, title: etiqueta, onclick, ...extra }, icono(ic));

let aviso; export function avisa(texto, ms = 4500) {
  aviso ??= document.body.appendChild(h('div.aviso', { role: 'status', 'aria-live': 'polite' })); aviso.textContent = texto; aviso.classList.add('ve'); clearTimeout(aviso.t); aviso.t = setTimeout(() => aviso.classList.remove('ve'), ms); }

// Ventana modal con <dialog>. Devuelve { cerrar }.
// fija: un clic fuera no la cierra.
export function ventana(titulo, contenido, { ancho, alCerrar, fija } = {}) {
  const d = h('dialog.ventana', { 'aria-label': titulo, style: ancho ? { '--ancho': ancho } : null }), cerrar = () => d.close();
  d.append(h('header', h('h2', titulo), soloIcono('cerrar', 'Cerrar', cerrar)), h('div.cuerpo', contenido));
  d.addEventListener('close', () => { d.remove(); alCerrar?.(); }); if (!fija) d.addEventListener('click', e => { if (e.target === d) cerrar(); });
  document.body.append(d); d.showModal(); return { cerrar, nodo: d };
}
export const pregunta = (titulo, texto, si, clase = '') => new Promise(res => { let r = false; const v = ventana(titulo, [h('p', texto), h('div.fila', boton(si, () => { r = true; v.cerrar(); }, 'fuerte ' + clase), boton('Cancelar', () => v.cerrar()))], { ancho: '440px', alCerrar: () => res(r) }); });

export function grupo(opciones, valor, onchange, etiqueta) { // interruptor de varias opciones
  const n = h('div.grupo', { role: 'radiogroup', 'aria-label': etiqueta });
  const pinta = v => { [...n.children].forEach(b => { const s = b.dataset.v === String(v); b.setAttribute('aria-checked', s); b.tabIndex = s ? 0 : -1; }); };
  opciones.forEach(([v, t]) => n.append(h('button', { type: 'button', role: 'radio', 'data-v': v, onclick: () => { pinta(v); onchange(v); } }, t)));
  n.addEventListener('keydown', e => { const i = [...n.children].indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && i >= 0) { e.preventDefault(); e.stopPropagation(); const s = n.children[(i + d + n.children.length) % n.children.length]; s.focus(); s.click(); } });
  pinta(valor); n.pinta = pinta; return n;
}
export const elige = (opciones, valor, onchange, etiqueta, id) => h('select', { id, 'aria-label': etiqueta, onchange: e => onchange(e.target.value) }, opciones.map(([v, t]) => h('option', { value: v, ...(String(v) === String(valor) && { selected: true }) }, t)));

const N = (d) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: true });
export const num = (n, d = 0) => n == null || Number.isNaN(n) ? '–' : N(d).format(n);
export const cuantos = (n, uno, varios = uno + 's') => `${num(n)} ${n === 1 ? uno : varios}`;
export const reloj = s => s == null ? '' : `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const dia = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export function fecha(t, corta) { const n = Math.round((dia(Date.now()) - dia(t)) / 864e5); if (n === 0) return 'hoy'; if (n === 1) return 'ayer'; if (n > 1 && n < 7) return `hace ${n} días`; return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: corta ? 'short' : 'long', ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }).format(t); }
export const fechaISO = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Recados entre pantallas: viven en memoria mientras la app está abierta.
const recados = {}; export const recado = { setItem: (k, v) => { recados[k] = v; }, getItem: k => recados[k] ?? null, removeItem: k => { delete recados[k]; } };
