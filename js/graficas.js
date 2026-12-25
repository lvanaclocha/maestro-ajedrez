// Gráficas pequeñas en SVG o en filas. Los colores significan siempre lo mismo: rojo eres tú, azul tus rivales.
import { h, cambia, num } from './ui.js';
// Dibuja al ancho real del hueco y vuelve a dibujar si cambia.
export function lienzo(dibuja, alto, etiqueta) { const s = h('svg.graf', { role: 'img', 'aria-label': etiqueta, style: { height: alto + 'px' } }); let w = 0; const ro = new ResizeObserver(() => { const n = Math.round(s.clientWidth); if (n && n !== w) { w = n; s.setAttribute('viewBox', `0 0 ${n} ${alto}`); cambia(s, dibuja(n, alto)); } }); ro.observe(s); s.otra = () => w && cambia(s, dibuja(w, alto)); return s; }
export const chispa = f => { const W = 96, H = 26, n = f.wp.length - 1 || 1, y = i => { const v = f.c === 'w' ? f.wp[i] : 100 - f.wp[i]; return H - 1 - (H - 2) * v / 100; }; return h('svg.chispa', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, h('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2 }), h('polyline', { points: f.wp.map((_, i) => `${(W * i / n).toFixed(1)},${y(i).toFixed(1)}`).join(' ') }), f.err.filter(e => e.mio && e.a - e.d >= 20).map(e => h('circle', { cx: W * (e.i + 1) / n, cy: y(e.i + 1), r: 2.2 }))); };
// Curva de la partida: probabilidad de ganar de la persona. ir(n) salta a esa jugada.
export function curva(f, ir) {
  let n = 0; const T = f.wp.length - 1 || 1, v = i => f.c === 'w' ? f.wp[i] : 100 - f.wp[i], m = 6;
  const s = lienzo((W, H) => { const x = i => 1 + (W - 2) * i / T, y = i => m + (H - 2 * m) * (1 - v(i) / 100), p = f.wp.map((_, i) => `${x(i).toFixed(1)},${y(i).toFixed(1)}`).join(' ');
    return [h('path.area', { d: `M${x(0)},${H - m} L${p.replaceAll(' ', ' L')} L${x(T)},${H - m}Z` }), h('line.medio', { x1: 0, x2: W, y1: H / 2, y2: H / 2 }), h('polyline', { points: p }), f.err.map(e => h('circle' + (e.mio ? '.tu' : '.el'), { cx: x(e.i + 1), cy: y(e.i + 1), r: e.mio ? 5 : 3.5 })), h('line.aqui', { x1: x(n), x2: x(n), y1: 0, y2: H })]; }, 96, 'Tu probabilidad de ganar a lo largo de la partida');
  const a = e => { const r = s.getBoundingClientRect(); ir(Math.round(T * (e.clientX - r.left) / r.width)); }; s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); a(e); }); s.addEventListener('pointermove', e => { if (e.buttons) a(e); });
  s.en = k => { n = k; s.otra(); }; return s;
}
// Dos barras por fila: tú y la comparación.
export function pares(filas, { a = 'Tú', b = 'Tus rivales', dec = 1 } = {}) { const M = Math.max(...filas.flatMap(f => [f.a ?? 0, f.b ?? 0]), .001); return h('div.pares', h('p.cla', h('i.yo'), a, h('i.ri'), b), filas.map(f => h(f.ir ? 'button.par' : 'div.par', f.ir ? { type: 'button', onclick: f.ir } : null, h('span', f.t, f.sub && h('small', f.sub)), h('span.barras', h('i.yo', { style: { width: `${100 * (f.a ?? 0) / M}%` } }), h('em', num(f.a, dec)), h('i.ri', { style: { width: `${100 * (f.b ?? 0) / M}%` } }), h('em', f.b == null ? '–' : num(f.b, dec)))))); }
// Segundos que quedan en cada jugada, tú y tus rivales.
export function relojes(c, ini) {
  const M = Math.max(ini ?? 0, ...c.map(x => Math.max(x.yo, x.rival))), H = 240, uno = c[0]?.jugada ?? 1, fin = c.at(-1)?.jugada ?? 40;
  return lienzo((W) => { const l = 34, x = j => l + (W - l - 8) * (j - uno) / Math.max(1, fin - uno), y = s => 14 + (H - 44) * (1 - s / M), li = k => c.map(p => `${x(p.jugada).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' '), paso = M > 400 ? 120 : M > 150 ? 60 : 30, g = []; for (let s = 0; s <= M; s += paso) g.push(h('line.rej', { x1: l, x2: W, y1: y(s), y2: y(s) }), h('text', { x: l - 6, y: y(s) + 4, 'text-anchor': 'end' }, s)); for (let j = 10; j <= fin; j += 10) g.push(h('text', { x: x(j), y: H - 8, 'text-anchor': 'middle' }, j));
    return [g, h('polyline.ri', { points: li('rival') }), h('polyline.yo', { points: li('yo') })]; }, H, 'Segundos que quedan en el reloj en cada jugada, tú y tus rivales');
}
