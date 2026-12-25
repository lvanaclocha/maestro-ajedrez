// La conversación: mensajes, jugadas que se tocan y se ven, tarjetas y comprobación con el motor.
import { E, guardaCharla, guardaPerfil, ficha, nombreMeta, conControl } from './estado.js';
import { h, cambia, boton, icono, soloIcono, ventana, avisa, cuantos, recado } from './ui.js';
import { IA, USO, habla } from './ia/ia.js';
import { reglas, general, posicion } from './ia/instrucciones.js';
import { herramientas, Vistas, IR } from './ia/herramientas.js';
import { tema } from './nucleo/temas.js';
import { sinIA } from './ia/plantillas.js';
import { citas, comprueba } from './ia/citas.js';
import { lleva, textoPara } from './ia/llevar.js';
import { Visor } from './visor.js';
import { Tablero } from './tablero.js';
import { cargar } from './nucleo/tablero.js';
import { epd } from './nucleo/partida.js';
import { linea } from './nucleo/texto.js';
import { jugadasDe } from './nucleo/partida.js';

const HACE = { analizar_posicion: 'Preguntando a Stockfish…', buscar_partidas: 'Buscando en tus partidas…', ver_partida: 'Repasando la partida…', buscar_errores: 'Buscando ejemplos tuyos…', comparar_periodos: 'Comparando tus partidas…', mostrar_tablero: 'Preparando el tablero…', crear_practica: 'Preparando ejercicios…', proponer_meta: 'Pensando una meta…', consultar_maestros: 'Mirando qué juegan los maestros…', ver_repertorio: 'Repasando tu repertorio…', ofrecer_entrenamiento: 'Preparando el entrenamiento…' };

// Texto con **negrita**, listas y jugadas tocables. Nunca se interpreta como HTML.
export function redacta(texto, cs, alTocar) {
  const caja = h('div.texto'), marcas = cs.flatMap(c => c.partes.filter(p => p.legal).map(p => ({ ...p, c }))).sort((a, b) => a.ini - b.ini); let pos = 0, lista = null;
  const trozo = (s, ini) => { const o = []; let i = 0; const mete = (t, d) => { let j = 0; for (const m of marcas) { if (m.ini < d || m.fin > d + t.length) continue; o.push(t.slice(j, m.ini - d), h('button.jug' + (m.ok ? '.ok' : ''), { type: 'button', title: 'Ver en el tablero', onclick: () => alTocar(m.c.fen, m.c.u.map(x => x.uci), m.k + 1) }, t.slice(m.ini - d, m.fin - d).trim()), ' '.repeat(t.slice(m.ini - d, m.fin - d).length - t.slice(m.ini - d, m.fin - d).trimEnd().length)); j = m.fin - d; } o.push(t.slice(j)); };
    for (const m of s.matchAll(/\*\*(.+?)\*\*/g)) { mete(s.slice(i, m.index), ini + i); const n = o.length; mete(m[1], ini + m.index + 2); o.splice(n, o.length - n, h('strong', o.slice(n))); i = m.index + m[0].length; } mete(s.slice(i), ini + i); return o; };
  for (const l of texto.split('\n')) { const li = l.match(/^\s*(?:[-*•]|(\d+)[.)](?=\s[^\d]))\s+/), t = l.match(/^#+\s+/); if (li) { const tag = li[1] ? 'ol' : 'ul'; if (lista?.tagName.toLowerCase() !== tag) caja.append(lista = h(tag)); lista.append(h('li', trozo(l.slice(li[0].length), pos + li[0].length))); } else if (l.trim()) { lista = null; caja.append(h('p', t ? h('strong', trozo(l.slice(t[0].length), pos + t[0].length)) : trozo(l, pos))); } pos += l.length + 1; }
  return caja;
}
export function verVariante(fen, u, k = 1, abajo = 'w', titulo = 'En el tablero') { const host = h('div'); let v; ventana(titulo, host, { ancho: '480px', alCerrar: () => v.soltar() }); v = new Visor(host, { blancasAbajo: abajo === 'w' }); v.variante(fen, u, k); return v; }

const SUGIERE = { posicion: ['¿Por qué es mala esta jugada?', '¿Qué plan tenía que seguir?', '¿Repito este error?'], quieta: ['¿Qué harías aquí y por qué?', '¿Qué amenaza hay?', '¿Qué errores sigo repitiendo?'], general: ['Céntrate en mis últimas partidas: ¿qué errores sigo repitiendo?', '¿Cómo mejoro? Dime por dónde empezar', '¿Qué me pasa con el reloj?', '¿Qué hago mal en las aperturas?'] };

const gestiona = () => h('a', { href: USO, target: '_blank', rel: 'noopener' }, 'Gestionar uso');
export class Charla {
  // contexto(): posición que hay delante, o nada. alTocar(fen, ucis, k, origen): dónde enseñar una jugada. Con `fija` el tablero está siempre a la vista: las tarjetas
  // no repiten la posición, y alResponder(paradas) recibe las posiciones de cada respuesta para recorrerlas.
  constructor({ contexto = () => null, alTocar, charla, compacta, alEnviar, fija, alMostrar, alResponder, alIr } = {}) {
    Object.assign(this, { alEnviar, fija, alMostrar, alResponder, alIr });
    this.ctx = contexto; this.c = charla ?? { id: Date.now().toString(36), t: Date.now(), titulo: '', m: [] }; this.alTocar = alTocar ?? ((f, u, k) => verVariante(f, u, k, this.abajo));
    this.lista = h('div.mensajes', { role: 'log', 'aria-label': 'Conversación' }); this.sug = h('div.sugiere');
    this.caja = h('textarea', { rows: 1, id: 'pregunta', maxlength: 4000, placeholder: 'Pregunta lo que quieras', 'aria-label': 'Tu pregunta', oninput: () => this.alto(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); this.envia(); } } });
    this.bt = h('button.enviar', { type: 'submit', 'aria-label': 'Enviar' }, icono('enviar')); this.nota = h('p.tenue.modo');
    this.pie = h('div.pie', this.sug, h('form', { onsubmit: e => { e.preventDefault(); this.ctl ? this.ctl.abort() : this.envia(); } }, this.caja, this.bt), this.nota);
    this.nodo = !fija && h('section.charla' + (compacta ? '.compacta' : ''), this.lista, this.pie); this.tabs = [];
    this.c.m.forEach(m => this.lista.append(this.pinta(m))); this.refresca();
  }
  get abajo() { return this.ctx()?.partida?.c ?? this.ctx()?.yo ?? 'w'; }
  alto() { this.caja.style.height = 'auto'; this.caja.style.height = Math.min(160, this.caja.scrollHeight + 2) + 'px'; }
  refresca() { const x = this.ctx(), l = x?.fen ? (x.partida?.err.some(e => e.i === x.n - 1 && e.mio) && !x.variante?.length ? SUGIERE.posicion : SUGIERE.quieta) : SUGIERE.general; cambia(this.sug, (this.c.m.length && !x?.fen ? [] : l).map(t => h('button.chip', { type: 'button', onclick: () => this.envia(t) }, t)));
    cambia(this.nota, IA.modo ? '' : E.casa === 'claude' ? 'La IA no está disponible ahora. Contesto con Stockfish y tus datos, con frases preparadas.' : ['Sin IA: frases preparadas. ', h('a', { href: '#ajustes' }, 'Conectar'), ' · ', h('button.enl', { type: 'button', onclick: () => this.suscripcion() }, 'Usar mi suscripción')]); this.nota.hidden = !!IA.modo && !IA.plan; if (IA.plan) cambia(this.nota, 'Usando tu plan de ChatGPT · ', gestiona()); }
  // Deja la última pregunta arriba, con su respuesta debajo: se lee desde el principio aunque sea larga.
  alUltimo() { const s = this.lista.closest('.desliza'), u = [...this.lista.querySelectorAll('.mio')].at(-1); if (s && u) s.scrollTop += u.getBoundingClientRect().top - s.getBoundingClientRect().top - 8; else this.abajoDelTodo(); }
  abajoDelTodo() { const s = this.lista.closest('.desliza') ?? this.lista; s.scrollTop = s.scrollHeight; if (this.lista.lastChild && !this.lista.closest('.desliza')) this.lista.lastChild.scrollIntoView({ block: 'nearest' }); }
  // «Sobre 18…Txg5, contra X»: a qué posición se refería la pregunta. Se toca para volver a ella.
  sobre(x) { const f = x?.partida && ficha(x.partida); if (!f || !this.alIr) return null; const j = jugadasDe(f)[x.n - 1]; return h('button.sobre', { type: 'button', onclick: () => this.alIr(x) }, `${j ? linea([{ san: j.san }], x.n - 1) : 'Al empezar'}, contra ${f.riv}`); }
  // Posiciones por las que pasa una respuesta: primero los tableros que ha pedido la IA y después las jugadas que cita.
  paradas(m, cs) { const o = (m.tar ?? []).filter(t => t.tipo === 'tablero').map(t => ({ fen: t.fen, u: t.u, k: t.u.length ? 1 : 0, de: t.de, t: t.titulo })), hay = new Set(o.map(p => p.fen + p.u.join())); for (const c of cs) { if (!c.fen || !c.u.length) continue; const u = c.u.map(x => x.uci), q = c.fen + u.join(); if (hay.has(q)) continue; hay.add(q); o.push({ fen: c.fen, u, k: 1, de: m.o?.[epd(c.fen)] }); } return o; }
  pinta(m) {
    if (m.r === 'u') return h('div.msj.mio', this.sobre(m.x), h('p', m.t)); const v = new Vistas(m.b ?? []); (m.ok ?? []).forEach(x => v.ok.add(x)); const cs = citas(m.t, v, m.p);
    const n = h('article.msj', redacta(m.t, cs, (f, u, k) => this.alTocar(f, u, k, m.o?.[epd(f)])), (m.tar ?? []).map(t => this.tarjeta(t)), m.rev && h('p.rev', { class: 'rev' + (m.rev.malas.length || m.rev.fuera.length ? ' ojo' : '') }, this.revision(m.rev)), m.nota && h('p.rev.ojo', m.nota, m.uso && [' ', gestiona()])); return n;
  }
  revision(r) { const t = []; if (r.bien) t.push(`Comprobado con Stockfish: ${cuantos(r.bien, 'jugada')}.`); r.malas.forEach(x => t.push(`Ojo con ${x.texto}: según el motor pierde ${x.pierde} puntos de probabilidad de ganar.`)); if (r.fuera.length) t.push(`No he podido situar en el tablero: ${r.fuera.join(', ')}.`); return t.join(' '); }
  tarjeta(t) {
    if (t.tipo === 'tablero' && this.fija) return h('button.tarjeta.ver', { type: 'button', onclick: () => this.alTocar(t.fen, t.u, t.u.length ? 1 : 0, t.de) }, icono('analizar', 22), h('span', h('b', t.titulo), h('small', 'Verla en el tablero')));
    if (t.tipo === 'tablero') { const host = h('div.mini'), n = h('button.tarjeta.tab', { type: 'button', onclick: () => this.alTocar(t.fen, t.u, 1) }, host, h('span', h('b', t.titulo), h('small', t.u.length ? 'Toca para recorrer la variante' : 'Toca para verlo en grande'))); requestAnimationFrame(() => { if (!host.isConnected) return; const b = new Tablero(host, { blancasAbajo: t.abajo !== 'b', coordenadas: false }); b.pon(t.fen, { animado: false, flechas: t.u[0] ? [{ u: t.u[0], t: 'info' }] : [] }); this.tabs.push(b); }); return n; }
    if (t.tipo === 'ir' && IR[t.cual]) { const [href, ic, n, d] = IR[t.cual], q = t.tema && tema(t.tema); return h('a.tarjeta', { href: q ? `#problemas-${q.id}` : href }, icono(ic, 28), h('span', h('b', q ? `Problemas: ${q.nombre.toLowerCase()}` : n), h('small', q ? q.que : d))); }
    if (t.tipo === 'practica' && t.ids.length) return h('button.tarjeta', { type: 'button', onclick: () => { recado.setItem('serie', JSON.stringify(t)); location.hash = '#entrenar-serie'; } }, icono('entrenar', 28), h('span', h('b', `Practicar: ${t.titulo}`), h('small', `${cuantos(t.ids.length, 'posición', 'posiciones')} de tus partidas`)));
    if (t.tipo === 'meta') { const ya = () => (E.perfil.metas ?? []).some(m => m.tipo === t.meta.tipo && m.valor === t.meta.valor), b = boton(ya() ? 'Meta fijada' : 'Fijar esta meta', () => { guardaPerfil({ metas: [...(E.perfil.metas ?? []).filter(m => m.tipo !== t.meta.tipo), { ...conControl(t.meta), desde: Date.now() }] }); b.disabled = true; b.lastChild.textContent = 'Meta fijada'; avisa('Meta fijada. La seguirás viendo en Hoy.'); }, 'peq', 'ok', { disabled: ya() }); return h('div.tarjeta', icono('bandera', 28), h('span', h('b', nombreMeta(t.meta)), h('small', 'Cuenta desde que la aceptes')), b); }
    return null;
  }
  // Llevar la pregunta al chat de la persona (ChatGPT, Claude, Gemini) y traer la respuesta a esta conversación.
  suscripcion() {
    const x = this.ctx(), v = new Vistas(x?.fen ? [x.fen] : []), preg = this.caja.value.trim() || (x?.partida?.err.some(e => e.i === x.n - 1 && e.mio) && !x.variante?.length ? '¿Por qué es mala esta jugada y cómo lo evito?' : x?.fen ? '¿Qué harías aquí y por qué?' : SUGIERE.general[0]);
    lleva(preg, s => textoPara(preg, x, v, s), t => { this.caja.value = ''; this.alto(); this.c.titulo ||= preg.slice(0, 70); if (x?.partida) this.c.partida ??= x.partida.id; const mu = { r: 'u', t: preg, ...(x?.fen && { x: { fen: x.fen, partida: x.partida?.id, n: x.n } }) }; this.c.m.push(mu); this.lista.append(this.pinta(mu)); this.alEnviar?.(); const hueco = h('article'); this.lista.append(hueco); this.responde({ texto: t.replace(/\r/g, '') }, x, v, hueco, true); this.cierra(true); });
  }
  // Con `general` la pregunta es sobre tus partidas, no sobre la posición que haya en el tablero.
  async envia(texto = this.caja.value, { general: suelta } = {}) {
    texto = texto.trim(); if (!texto || this.ctl) return; this.caja.value = ''; this.alto(); const x = suelta ? null : this.ctx(), ctl = this.ctl = new AbortController(), v = new Vistas(x?.fen ? [x.fen] : []); v.alMostrar = this.alMostrar;
    this.c.titulo ||= texto.slice(0, 70); if (x?.partida) this.c.partida ??= x.partida.id; const mu = { r: 'u', t: texto, ...(x?.fen && { x: { fen: x.fen, partida: x.partida?.id, n: x.n } }) }; this.c.m.push(mu); this.lista.append(this.pinta(mu)); this.alEnviar?.();
    const est = h('p.pensando', { role: 'status' }, IA.modo ? 'Pensando…' : 'Mirándolo…'), viva = h('article.msj.viva', est); this.lista.append(viva); this.sug.hidden = true; cambia(this.bt, icono('parar')).setAttribute('aria-label', 'Parar'); this.fija ? this.alUltimo() : this.abajoDelTodo(); let r, parcial = '';
    try {
      if (!IA.modo) r = await sinIA(texto, x, v, ctl.signal);
      else {
        if (x?.fen) est.textContent = 'Preguntando a Stockfish…'; const pos = await posicion(x, v, ctl.signal); est.textContent = 'Pensando…'; const tools = herramientas(x, v).map(t => ({ ...t, execute: async (i, c) => { est.textContent = HACE[t.name]; viva.append(est); try { return await t.execute(i, c); } catch (e) { if (e.name === 'AbortError') throw e; return { error: e.message }; } finally { est.textContent = 'Pensando…'; } } }));
        // Lo hablado antes, como texto; la ficha general y la posición actual van con la pregunta nueva.
        const antes = this.c.m.slice(0, -1).slice(-14).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t || '…' })); while (antes[0]?.role === 'assistant') antes.shift(); let caja;
        r = await habla({ reglas: reglas(), turnos: [...antes, { role: 'user', content: [general(), pos, `Pregunta: ${texto}`].filter(Boolean).join('\n\n') }], tools, senal: ctl.signal, alTexto: t => { parcial = t; const n = redacta(t, [], () => {}); caja ? caja.replaceWith(n) : viva.prepend(n); caja = n; est.textContent = ''; } });
      }
    } catch (e) { if (e.name === 'AbortError') r = parcial ? { texto: parcial, nota: 'Lo has parado aquí.' } : null; else { console.warn(e); r = { texto: e.texto || (IA.modo ? '' : ''), nota: e.codigo !== undefined ? e.message : 'Algo ha fallado al preparar la respuesta. Prueba otra vez.', uso: e.codigo === 'plan_limite' }; } }
    if (r) this.responde(r, x, v, viva, !!IA.modo); else viva.remove(); this.ctl = null; this.cierra(!!r);
  }
  // Pone una respuesta en la conversación, con sus jugadas tocables, y comprueba con el motor las que nadie ha mirado.
  responde(r, x, v, hueco, revisar) {
    const m = { r: 'a', t: (r.texto ?? '').trim(), ...((r.tarjetas ?? v.tarjetas).length && { tar: r.tarjetas ?? v.tarjetas }), ...(r.nota && { nota: r.nota, ...(r.uso && { uso: 1 }) }), ...(r.cortado && { nota: 'La respuesta se ha cortado por larga. Pídeme que siga.' }), ...(x?.fen && { p: x.fen }) }, cs = citas(m.t, v, x?.fen); const de = {}; for (const f of [...cs.map(c => c.fen), ...(m.tar ?? []).map(t => t.fen)]) { const q = f && v.origen.get(epd(f)); if (q) de[epd(f)] = q; } if (Object.keys(de).length) m.o = de;
    const util = [...new Set(cs.filter(c => c.fen).map(c => c.fen))].slice(0, 24); m.b = util; const anota = () => { m.ok = cs.flatMap(c => c.partes.filter(p => p.ok).map(p => c.u[p.k].antes.split(' ').slice(0, 4).join(' ') + '|' + c.u[p.k].uci)); }; anota(); let n = this.pinta(m); hueco.replaceWith(n); this.c.m.push(m); this.alResponder?.(this.paradas(m, cs), x);
    if (revisar && cs.length) comprueba(cs, v).then(rev => { m.rev = rev; anota(); const q = this.pinta(m); n.replaceWith(q); n = q; guardaCharla(this.c); }).catch(e => console.warn('comprobar', e));
  }
  cierra(hay) {
    this.sug.hidden = false; cambia(this.bt, icono('enviar')).setAttribute('aria-label', 'Enviar'); this.c.t = Date.now(); if (this.c.m.some(m => m.r === 'a')) guardaCharla(this.c); this.refresca(); if (!this.fija) this.abajoDelTodo(); else if (hay) this.alUltimo();
  }
  soltar() { this.ctl?.abort(); this.tabs.forEach(t => t.soltar()); }
}
export { cargar, ficha, soloIcono };
