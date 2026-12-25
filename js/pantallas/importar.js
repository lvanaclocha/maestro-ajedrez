import { h, cambia, boton, avisa, num, cuantos, ventana, fecha, grupo } from '../ui.js';
import { E, guardaPerfil, deVerdad, cuenta, ponCuenta } from '../estado.js';
import { importaSitio, encolar, candidatas, quienSoy } from '../cola.js';
import { SITIOS, direccion, mesChesscom, deTexto, valida, jugadores } from '../nucleo/importar.js';
const RIT = [['bullet', 'Bala'], ['blitz', 'Relámpago'], ['rapid', 'Rápida'], ['classical', 'Clásica']], MUCHAS = 60;
const dicho = r => avisa(r.nuevas ? `${cuantos(r.nuevas, 'partida nueva', 'partidas nuevas')}. Empiezo a analizarlas.` : r.vistas ? 'No hay partidas nuevas: ya las tenías todas.' : 'No hay partidas en ese tramo.');
// Panel para traer partidas. En la web instalable se piden al sitio; dentro de Claude hay que pasar por un fichero.
export function panelImportar(alAcabar) {
  const web = E.casa === 'web', est = h('div', { role: 'status' }), dentro = h('div'); let ctl, sitio = E.perfil.sitio;
  const di = (...x) => cambia(est, x.some(Boolean) && h('p.tenue', x)), hecho = r => { di(); dicho(r); if (r.nuevas) alAcabar?.(); };

  // Fichero o texto: reconoce quién eres y, si hay muchísimas, pregunta cuántas analizar.
  const mete = l => {
    if (!l.length) return di('No he encontrado partidas ahí. Tiene que ser un PGN o el fichero que da Lichess.');
    const buenas = l.filter(valida); if (!buenas.length) return di('Esas partidas son demasiado cortas o no empiezan en la posición inicial.');
    if (!buenas.some(quienSoy)) { const n = {}; buenas.forEach(p => jugadores(p).forEach(x => { n[x] = (n[x] ?? 0) + 1; })); const top = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
      return cambia(est, h('p', h('b', '¿Quién eres tú en estas partidas?')), h('div.fila', top.map(x => boton(x, () => { guardaPerfil({ alias: [...E.perfil.alias, x] }); mete(l); }, 'peq')))); }
    const c = candidatas(l); if (c.length <= MUCHAS) return hecho(encolar(l));
    cambia(est, h('p', h('b', `Hay ${num(c.length)} partidas nuevas.`), ' Analizarlas todas puede llevar un buen rato. ¿Cuántas quieres?'), h('div.fila', [25, 100].filter(n => n < c.length).map(n => boton(`Las últimas ${n}`, () => hecho(encolar(l, n)), n === 25 ? 'peq fuerte' : 'peq')), boton('Todas', () => hecho(encolar(l)), 'peq')));
  };
  const lee = t => { let l; try { l = deTexto(t); } catch { return di('No he podido leer ese fichero.'); } mete(l); };
  const eligeFichero = () => { const f = h('input', { type: 'file', id: 'fichero', accept: '.pgn,.ndjson,.json,.txt,text/plain', multiple: true, onchange: async () => { const t = await Promise.all([...f.files].map(x => x.text())); f.value = ''; let l = []; try { l = t.flatMap(deTexto); } catch { return di('No he podido leer ese fichero.'); } mete(l); } }); return h('label.boton.fich', 'Elegir fichero', f); };

  const pinta = () => {
    ctl?.abort(); di(); if (sitio === 'pgn') { const pega = h('textarea', { id: 'pegar', rows: 4, placeholder: '[Event "…"]' }); return cambia(dentro, h('p', 'Vale el PGN de cualquier sitio o programa, con una partida o con muchas.'), h('div.fila', eligeFichero()), h('details', h('summary', 'O pegar el texto de las partidas'), h('label', 'Partidas en PGN', pega), boton('Analizar lo pegado', () => { lee(pega.value); pega.value = ''; }, 'peq'))); }
    const nom = SITIOS[sitio], cc = sitio === 'chesscom', us = h('input', { id: 'usuario', type: 'text', value: cuenta(sitio), autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Tu usuario', onchange: () => { ponCuenta(sitio, us.value); enlaza(); } });
    const rit = h('fieldset.rit', h('legend', 'Ritmos'), RIT.map(([v, t]) => h('label', h('input', { type: 'checkbox', id: 'r-' + v, checked: E.perfil.ritmos.split(',').includes(v), onchange: e => { const s = new Set(E.perfil.ritmos.split(',').filter(Boolean)); e.target.checked ? s.add(v) : s.delete(v); if (!s.size) { e.target.checked = true; return avisa('Deja al menos un ritmo.'); } guardaPerfil({ ritmos: [...s].join(',') }); enlaza(); } }), t)));
    const ult = deVerdad().find(f => f.src === sitio), cuantas = h('select', { id: 'cuantas', onchange: () => enlaza() }, [1, 10, 25, 50, 100, 300].map(n => h('option', { value: n, ...(n === 25 && { selected: true }) }, n === 1 ? 'La última' : `Las últimas ${n}`)));
    const pide = async q => { const v = us.value.trim(); if (!v) { us.focus(); return avisa(`Escribe tu usuario de ${nom}.`); } ponCuenta(sitio, v); ctl?.abort(); const c = ctl = new AbortController(); di(`Descargando de ${nom}…`); try { hecho(await importaSitio(sitio, q, { senal: c.signal, avance: n => { if (n) di(`Descargadas ${num(n)}…`); } })); } catch (e) { if (e.name === 'AbortError') return; di(e.message); if (e.conFichero) { enlaza(); est.append(h('p', 'Comprueba la conexión y prueba otra vez. Si sigue igual, descarga el fichero y elígelo aquí:'), enlaces, h('div.fila', eligeFichero())); } } };
    const enlaces = h('div.fila'), a = (href, t, cl = '') => h('a.boton' + cl, { href, target: '_blank', rel: 'noopener' }, t);
    const enlaza = () => { const u = us.value.trim(); cambia(enlaces, !u ? h('p.tenue', 'Escribe antes tu usuario.') : cc ? [a(mesChesscom(u), 'Descargar este mes', '.fuerte'), a(mesChesscom(u, 1), 'El mes anterior')] : [ult && a(direccion(u, { max: 300, desde: ult.t + 1, ritmos: E.perfil.ritmos }), 'Descargar las nuevas', '.fuerte'), a(direccion(u, { max: cuantas.value, ritmos: E.perfil.ritmos }), cuantas.value === '1' ? 'Descargar la última' : `Descargar ${cuantas.value}`)]); }; enlaza();
    cambia(dentro, h('div.campos', h('label', `Tu usuario de ${nom}`, us), (web || !cc) && [h('label', 'Cuántas', cuantas), rit]),
      web ? h('div.fila', ult && boton('Traer las nuevas', () => pide({ desde: ult.t + 1, max: 1000 }), 'fuerte', 'mas'), boton(ult ? 'Traer esas' : 'Traer mis partidas', () => pide({ max: +cuantas.value }), ult ? '' : 'fuerte'))
        : h('ol.pasos', h('li', h('b', `Descarga el fichero de ${nom}.`), ' Se abre en otra pestaña y se guarda solo.', enlaces), h('li', h('b', 'Elígelo aquí.'), h('div.fila', eligeFichero()))),
      h('p.tenue', 'Sin contraseña: solo se leen tus partidas públicas.', cc && ' Chess.com puede tardar unas horas en publicar las más recientes, y las partidas diarias no se traen.', ult && ` La última que tengo de ${nom} es ${fecha(ult.t)}, contra ${ult.riv}. Las que ya están no se repiten.`));
  };
  pinta(); return h('div.importar', grupo([...Object.entries(SITIOS), ['pgn', 'Fichero PGN']], sitio, v => { sitio = v; if (v !== 'pgn') guardaPerfil({ sitio: v }); pinta(); }, 'De dónde vienen'), dentro, est);
}
export const abreImportar = () => { const v = ventana('Añadir partidas', panelImportar(() => { v.cerrar(); location.hash = '#partidas'; }), { ancho: '620px' }); };
