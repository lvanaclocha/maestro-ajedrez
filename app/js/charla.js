// La conversación: mensajes, jugadas que se tocan y se ven, tarjetas y comprobación con el motor.
import { E, guardaCharla, guardaPerfil, ficha, nombreMeta, conControl } from './estado.js';
import { h, cambia, boton, icono, soloIcono, ventana, avisa, cuantos, recado } from './ui.js';
import { IA, habla } from './ia/ia.js';
import { REGLAS, general, posicion } from './ia/instrucciones.js';
import { herramientas, Vistas } from './ia/herramientas.js';
import { sinIA } from './ia/plantillas.js';
import { citas, comprueba } from './ia/citas.js';
import { Visor } from './visor.js';
import { Tablero } from './tablero.js';
import { cargar } from './nucleo/tablero.js';

const HACE = { analizar_posicion: 'Preguntando a Stockfish…', buscar_partidas: 'Buscando en tus partidas…', ver_partida: 'Repasando la partida…', buscar_errores: 'Buscando ejemplos tuyos…', comparar_periodos: 'Comparando tus partidas…', mostrar_tablero: 'Preparando el tablero…', crear_practica: 'Preparando ejercicios…', proponer_meta: 'Pensando una meta…' };

// Texto con **negrita**, listas y jugadas tocables. Nunca se interpreta como HTML.
export function redacta(texto, cs, alTocar) {
  const caja = h('div.texto'), marcas = cs.flatMap(c => c.partes.filter(p => p.legal).map(p => ({ ...p, c }))).sort((a, b) => a.ini - b.ini); let pos = 0, lista = null;
  const trozo = (s, ini) => { const o = []; let i = 0; const mete = (t, d) => { let j = 0; for (const m of marcas) { if (m.ini < d || m.fin > d + t.length) continue; o.push(t.slice(j, m.ini - d), h('button.jug' + (m.ok ? '.ok' : ''), { type: 'button', title: 'Ver en el tablero', onclick: () => alTocar(m.c.fen, m.c.u.map(x => x.uci), m.k + 1) }, t.slice(m.ini - d, m.fin - d).trim()), ' '.repeat(t.slice(m.ini - d, m.fin - d).length - t.slice(m.ini - d, m.fin - d).trimEnd().length)); j = m.fin - d; } o.push(t.slice(j)); };
    for (const m of s.matchAll(/\*\*(.+?)\*\*/g)) { mete(s.slice(i, m.index), ini + i); const n = o.length; mete(m[1], ini + m.index + 2); o.splice(n, o.length - n, h('strong', o.slice(n))); i = m.index + m[0].length; } mete(s.slice(i), ini + i); return o; };
  for (const l of texto.split('\n')) { const li = l.match(/^\s*(?:[-*•]|(\d+)[.)](?=\s[^\d]))\s+/), t = l.match(/^#+\s+/); if (li) { const tag = li[1] ? 'ol' : 'ul'; if (lista?.tagName.toLowerCase() !== tag) caja.append(lista = h(tag)); lista.append(h('li', trozo(l.slice(li[0].length), pos + li[0].length))); } else if (l.trim()) { lista = null; caja.append(h('p', t ? h('strong', trozo(l.slice(t[0].length), pos + t[0].length)) : trozo(l, pos))); } pos += l.length + 1; }
  return caja;
}
export function verVariante(fen, u, k = 1, abajo = 'w', titulo = 'En el tablero') { const host = h('div'); let v; ventana(titulo, host, { ancho: '480px', alCerrar: () => v.soltar() }); v = new Visor(host, { blancasAbajo: abajo === 'w' }); v.variante(fen, u, k); return v; }

const SUGIERE = { posicion: ['¿Por qué es mala esta jugada?', '¿Qué amenazaba el rival?', '¿Qué plan tenía que seguir?'], quieta: ['¿Qué harías aquí y por qué?', '¿Qué amenaza hay?'], general: ['Céntrate en mis últimas partidas: ¿qué errores sigo repitiendo?', '¿Cómo mejoro? Dime por dónde empezar', '¿Qué me pasa con el reloj?', '¿Qué hago mal en las aperturas?'] };

export class Charla {
  // contexto(): posición que hay delante, o nada. alTocar(fen, ucis, k): dónde enseñar una jugada.
  constructor({ contexto = () => null, alTocar, charla, compacta, alEnviar } = {}) {
    this.alEnviar = alEnviar;
    this.ctx = contexto; this.c = charla ?? { id: Date.now().toString(36), t: Date.now(), titulo: '', m: [] }; this.alTocar = alTocar ?? ((f, u, k) => verVariante(f, u, k, this.abajo));
    this.lista = h('div.mensajes', { role: 'log', 'aria-label': 'Conversación' }); this.sug = h('div.sugiere');
    this.caja = h('textarea', { rows: 1, id: 'pregunta', maxlength: 4000, placeholder: 'Pregunta lo que quieras', 'aria-label': 'Tu pregunta', oninput: () => this.alto(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); this.envia(); } } });
    this.bt = h('button.enviar', { type: 'submit', 'aria-label': 'Enviar' }, icono('enviar')); this.nota = h('p.tenue.modo');
    this.nodo = h('section.charla' + (compacta ? '.compacta' : ''), this.lista, h('div.pie', this.sug, h('form', { onsubmit: e => { e.preventDefault(); this.ctl ? this.ctl.abort() : this.envia(); } }, this.caja, this.bt), this.nota)); this.tabs = [];
    this.c.m.forEach(m => this.lista.append(this.pinta(m))); this.refresca();
  }
  get abajo() { return this.ctx()?.partida?.c ?? this.ctx()?.yo ?? 'w'; }
  alto() { this.caja.style.height = 'auto'; this.caja.style.height = Math.min(160, this.caja.scrollHeight + 2) + 'px'; }
  refresca() { const x = this.ctx(), l = x?.fen ? (x.partida?.err.some(e => e.i === x.n - 1 && e.mio) && !x.variante?.length ? SUGIERE.posicion : SUGIERE.quieta) : SUGIERE.general; cambia(this.sug, (this.c.m.length && !x?.fen ? [] : l).map(t => h('button.chip', { type: 'button', onclick: () => this.envia(t) }, t)));
    cambia(this.nota, IA.modo ? '' : E.casa === 'claude' ? 'La IA no está disponible ahora. Contesto con Stockfish y tus datos, con frases preparadas.' : ['Sin IA conectada contesto con frases preparadas. ', h('a', { href: '#ajustes' }, 'Conectar la IA')]); this.nota.hidden = !!IA.modo; }
  abajoDelTodo() { const s = this.lista.closest('.desliza') ?? this.lista; s.scrollTop = s.scrollHeight; if (this.lista.lastChild && !this.lista.closest('.desliza')) this.lista.lastChild.scrollIntoView({ block: 'nearest' }); }
  pinta(m) {
    if (m.r === 'u') return h('div.msj.mio', h('p', m.t)); const v = new Vistas(m.b ?? []); (m.ok ?? []).forEach(x => v.ok.add(x)); const cs = citas(m.t, v, m.p);
    const n = h('article.msj', redacta(m.t, cs, (f, u, k) => this.alTocar(f, u, k)), (m.tar ?? []).map(t => this.tarjeta(t)), m.rev && h('p.rev', { class: 'rev' + (m.rev.malas.length || m.rev.fuera.length ? ' ojo' : '') }, this.revision(m.rev)), m.nota && h('p.rev.ojo', m.nota)); return n;
  }
  revision(r) { const t = []; if (r.bien) t.push(`Comprobado con Stockfish: ${cuantos(r.bien, 'jugada')}.`); r.malas.forEach(x => t.push(`Ojo con ${x.texto}: según el motor pierde ${x.pierde} puntos de probabilidad de ganar.`)); if (r.fuera.length) t.push(`No he podido situar en el tablero: ${r.fuera.join(', ')}.`); return t.join(' '); }
  tarjeta(t) {
    if (t.tipo === 'tablero') { const host = h('div.mini'), n = h('button.tarjeta.tab', { type: 'button', onclick: () => this.alTocar(t.fen, t.u, 1) }, host, h('span', h('b', t.titulo), h('small', t.u.length ? 'Toca para recorrer la variante' : 'Toca para verlo en grande'))); requestAnimationFrame(() => { if (!host.isConnected) return; const b = new Tablero(host, { blancasAbajo: t.abajo !== 'b', coordenadas: false }); b.pon(t.fen, { animado: false, flechas: t.u[0] ? [{ u: t.u[0], t: 'info' }] : [] }); this.tabs.push(b); }); return n; }
    if (t.tipo === 'practica' && t.ids.length) return h('button.tarjeta', { type: 'button', onclick: () => { recado.setItem('serie', JSON.stringify(t)); location.hash = '#entrenar-serie'; } }, icono('entrenar', 28), h('span', h('b', `Practicar: ${t.titulo}`), h('small', `${cuantos(t.ids.length, 'posición', 'posiciones')} de tus partidas`)));
    if (t.tipo === 'meta') { const ya = () => (E.perfil.metas ?? []).some(m => m.tipo === t.meta.tipo && m.valor === t.meta.valor), b = boton(ya() ? 'Meta fijada' : 'Fijar esta meta', () => { guardaPerfil({ metas: [...(E.perfil.metas ?? []).filter(m => m.tipo !== t.meta.tipo), { ...conControl(t.meta), desde: Date.now() }] }); b.disabled = true; b.lastChild.textContent = 'Meta fijada'; avisa('Meta fijada. La seguirás viendo en Hoy.'); }, 'peq', 'ok', { disabled: ya() }); return h('div.tarjeta', icono('bandera', 28), h('span', h('b', nombreMeta(t.meta)), h('small', 'Cuenta desde que la aceptes')), b); }
    return null;
  }
  async envia(texto = this.caja.value) {
    texto = texto.trim(); if (!texto || this.ctl) return; this.caja.value = ''; this.alto(); const x = this.ctx(), ctl = this.ctl = new AbortController(), v = new Vistas(x?.fen ? [x.fen] : []);
    this.c.titulo ||= texto.slice(0, 70); if (x?.partida) this.c.partida ??= x.partida.id; const mu = { r: 'u', t: texto, ...(x?.fen && { x: { fen: x.fen, partida: x.partida?.id, n: x.n } }) }; this.c.m.push(mu); this.lista.append(this.pinta(mu)); this.alEnviar?.();
    const est = h('p.pensando', { role: 'status' }, IA.modo ? 'Pensando…' : 'Mirándolo…'), viva = h('article.msj.viva', est); this.lista.append(viva); this.sug.hidden = true; cambia(this.bt, icono('parar')).setAttribute('aria-label', 'Parar'); this.abajoDelTodo(); let r, parcial = '';
    try {
      if (!IA.modo) r = await sinIA(texto, x, v, ctl.signal);
      else {
        if (x?.fen) est.textContent = 'Preguntando a Stockfish…'; const pos = await posicion(x, v, ctl.signal); est.textContent = 'Pensando…'; const tools = herramientas(x, v).map(t => ({ ...t, execute: async (i, c) => { est.textContent = HACE[t.name]; viva.append(est); try { return await t.execute(i, c); } catch (e) { if (e.name === 'AbortError') throw e; return { error: e.message }; } finally { est.textContent = 'Pensando…'; } } }));
        // Lo hablado antes, como texto; la ficha general y la posición actual van con la pregunta nueva.
        const antes = this.c.m.slice(0, -1).slice(-14).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t || '…' })); while (antes[0]?.role === 'assistant') antes.shift(); let caja;
        r = await habla({ reglas: REGLAS, turnos: [...antes, { role: 'user', content: [general(), pos, `Pregunta: ${texto}`].filter(Boolean).join('\n\n') }], tools, senal: ctl.signal, alTexto: t => { parcial = t; const n = redacta(t, [], () => {}); caja ? caja.replaceWith(n) : viva.prepend(n); caja = n; est.textContent = ''; } });
      }
    } catch (e) { if (e.name === 'AbortError') r = parcial ? { texto: parcial, nota: 'Lo has parado aquí.' } : null; else { console.warn(e); r = { texto: e.texto || (IA.modo ? '' : ''), nota: e.codigo !== undefined ? e.message : 'Algo ha fallado al preparar la respuesta. Prueba otra vez.' }; } }
    if (!r) { viva.remove(); } else {
      const m = { r: 'a', t: (r.texto ?? '').trim(), ...((r.tarjetas ?? v.tarjetas).length && { tar: r.tarjetas ?? v.tarjetas }), ...(r.nota && { nota: r.nota }), ...(r.cortado && { nota: 'La respuesta se ha cortado por larga. Pídeme que siga.' }), ...(x?.fen && { p: x.fen }) }, cs = citas(m.t, v, x?.fen);
      const util = [...new Set(cs.filter(c => c.fen).map(c => c.fen))].slice(0, 24); m.b = util; const anota = () => { m.ok = cs.flatMap(c => c.partes.filter(p => p.ok).map(p => c.u[p.k].antes.split(' ').slice(0, 4).join(' ') + '|' + c.u[p.k].uci)); }; anota(); let n = this.pinta(m); viva.replaceWith(n); this.c.m.push(m);
      if (IA.modo && cs.length) comprueba(cs, v).then(rev => { m.rev = rev; anota(); const q = this.pinta(m); n.replaceWith(q); n = q; guardaCharla(this.c); }).catch(e => console.warn('comprobar', e));
    }
    this.ctl = null; this.sug.hidden = false; cambia(this.bt, icono('enviar')).setAttribute('aria-label', 'Enviar'); this.c.t = Date.now(); if (this.c.m.some(m => m.r === 'a')) guardaCharla(this.c); this.refresca(); this.abajoDelTodo();
  }
  soltar() { this.ctl?.abort(); this.tabs.forEach(t => t.soltar()); }
}
export { cargar, ficha, soloIcono };
