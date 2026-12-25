// Trae partidas de Lichess, de Chess.com o de un fichero (PGN o JSON) y las deja todas con el mismo formato.
export const SITIOS = { lichess: 'Lichess', chesscom: 'Chess.com' };
// Fallo de conexión: la app ofrece entonces descargar el fichero a mano.
const sinPaso = t => Object.assign(new Error(t), { conFichero: true });
export const VELOCIDADES = { ultraBullet: 'Ultrabala', bullet: 'Bala', blitz: 'Relámpago', rapid: 'Rápida', classical: 'Clásica' };
export function direccion(usuario, { max, desde, hasta, ritmos = 'bullet,blitz,rapid,classical' } = {}) {
  const q = new URLSearchParams({ ...(max && { max }), clocks: 'true', opening: 'true', division: 'true', perfType: ritmos }); if (desde) q.set('since', desde); if (hasta) q.set('until', hasta);
  return `https://lichess.org/api/games/user/${encodeURIComponent(usuario)}?${q}`;
}
// Con `alLote` las partidas se entregan por tandas según llegan, sin esperar al final ni guardarlas todas en memoria.
const TANDA = 100;
export async function deLichess(usuario, opciones = {}, { avance, senal, alLote } = {}) {
  let r; try { r = await fetch(direccion(usuario, opciones), { headers: { Accept: 'application/x-ndjson' }, signal: senal }); } catch (e) { if (e.name === 'AbortError') throw e; throw sinPaso('No he podido conectar con Lichess.'); }
  if (r.status === 404) throw new Error(`En Lichess no existe el usuario «${usuario}».`);
  if (r.status === 429) throw new Error('Lichess pide esperar un minuto antes de volver a descargar.');
  if (!r.ok) throw new Error(`Lichess ha respondido con el error ${r.status}.`);
  const out = [], dec = new TextDecoder(), lee = r.body.getReader(); let b = '';
  for (;;) { const { done, value } = await lee.read().catch(e => { if (e.name === 'AbortError') throw e; throw new Error(alLote ? 'Se ha cortado la conexión con Lichess. Lo que ya ha llegado está guardado: vuelve a tocar el botón y sigue donde iba.' : 'Se ha cortado la conexión con Lichess. Prueba otra vez.'); }); b += done ? '' : dec.decode(value, { stream: true }); let i;
    while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i).trim(); b = b.slice(i + 1); if (l) { out.push(JSON.parse(l)); if (!alLote) avance?.(out.length); else if (out.length >= TANDA) await alLote(out.splice(0)); } }
    if (done) break; }
  if (b.trim()) out.push(JSON.parse(b)); if (alLote && out.length) await alLote(out.splice(0));
  return out;
}
// Chess.com publica las partidas por meses: se empieza por el más reciente y se para al tener bastantes.
const CC = u => `https://api.chess.com/pub/player/${encodeURIComponent(u.trim().toLowerCase())}/games/`;
export const mesChesscom = (usuario, atras = 0) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - atras); return `${CC(usuario)}${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/pgn`; };
// Identificador sin guiones, porque los usa la dirección de cada pantalla. El número sale de la lista de partidas; en los PGN el enlace lleva un código largo.
export function idChesscom(t = '') { const m = t.match(/chess\.com\/(?:game\/)?(live|daily)\/(?:game\/)?(?:(\d+)|([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}))(?![\w-])/i); return m ? m[2] ? (m[1] === 'live' ? 'cc' : 'cd') + m[2] : 'cu' + m[3].replace(/-/g, '').toLowerCase() : null; }
export const enlaceChesscom = id => { const [, t, x] = id.match(/^(cc|cd|cu)(\w+)$/) ?? []; return t ? `https://www.chess.com/game/${t === 'cd' ? 'daily' : 'live'}/${t === 'cu' ? x.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') : x}` : ''; };
const FIN_CC = { checkmated: 'mate', timeout: 'outoftime', resigned: 'resign', abandoned: 'timeout', stalemate: 'stalemate' };
export function partidaChesscom(g) {
  if (g.rules !== 'chess' || !g.pgn || g.time_class === 'daily') return null; const [p] = dePgn(g.pgn); if (!p) return null; p.id = idChesscom(g.url) ?? p.id;
  const w = g.white?.result, b = g.black?.result, gana = w === 'win' ? 'white' : b === 'win' ? 'black' : null; if (gana) p.winner = gana; else delete p.winner;
  p.status = gana ? FIN_CC[gana === 'white' ? b : w] ?? 'resign' : w === 'stalemate' ? 'stalemate' : 'draw'; if (!Number.isFinite(p.createdAt) && g.end_time) p.createdAt = g.end_time * 1000; return p;
}
export async function deChesscom(usuario, { max = Infinity, desde, hasta, ritmos } = {}, { avance, senal, alLote } = {}) {
  const pide = async u => { let r; try { r = await fetch(u, { signal: senal, cache: 'no-cache' }); } catch (e) { if (e.name === 'AbortError') throw e; throw sinPaso('No he podido conectar con Chess.com.'); }
    if (r.status === 404) throw new Error(`En Chess.com no existe el usuario «${usuario}».`); if (r.status === 429) throw new Error('Chess.com pide esperar un poco antes de volver a descargar.'); if (!r.ok) throw sinPaso(`Chess.com ha respondido con el error ${r.status}.`); return r.json(); };
  const meses = ((await pide(CC(usuario) + 'archives')).archives ?? []).map(u => u.match(/(\d{4})\/(\d{2})$/)).filter(Boolean).reverse(), quiere = ritmos && new Set(ritmos.split(',')), out = [];
  for (const [, a, m] of meses) {
    if (desde && Date.UTC(+a, +m, 2) <= desde) break; if (hasta && Date.UTC(+a, +m - 1, 1) > hasta) continue;
    for (const g of ((await pide(`${CC(usuario)}${a}/${m}`)).games ?? []).reverse()) { const p = partidaChesscom(g); if (!p || (desde && p.createdAt < desde) || (quiere && p.speed && !quiere.has(p.speed))) continue; out.push(p); if (out.length >= max) return out; }
    if (!alLote) avance?.(out.length); else if (out.length) await alLote(out.splice(0));
  }
  return out;
}
// Cuántas partidas tiene la cuenta, para enseñar el avance de una descarga larga. Si no se sabe, null.
export async function cuantasHay(sitio, usuario, ritmos) { if (sitio !== 'lichess') return null; try { const r = await fetch(`https://lichess.org/api/user/${encodeURIComponent(usuario)}`); if (!r.ok) return null; const { perfs = {} } = await r.json(); return ritmos.split(',').reduce((a, k) => a + (perfs[k]?.games ?? 0), 0) || null; } catch { return null; } }
export const deSitio = (sitio, ...a) => (sitio === 'chesscom' ? deChesscom : deLichess)(...a);
// Chess.com nombra la apertura en la dirección, sin apóstrofos ni separar la variante: se deja como en Lichess.
export function aperturaChesscom(url = '') {
  const t = url.split('/').pop().split(/-(?=\d+\.)/)[0].replace(/\.\.\..*$/, '').replace(/-/g, ' ').replace(/\b(Queen|King|Bishop|Petrov)s\b/g, "$1's").replace(/\b(Alekhine|Bird|Owen|Philidor)s\b/g, '$1').replace('Caro Kann', 'Caro-Kann').replace('Nimzo Indian', 'Nimzo-Indian').replace('Bogo Indian', 'Bogo-Indian').replace('Semi Slav', 'Semi-Slav').replace(/ with 1 .*$/, '').replace(/^Ruy Lopez Opening/, 'Ruy Lopez').trim();
  const m = t.match(/^(Ruy Lopez|.*?(?:Gambit (?:Declined|Accepted)|Defense|Opening|Game|Gambit|Attack|System))(?: (.+))?$/); return m ? m[1] + (m[2] ? ': ' + m[2] : '') : t;
}
const huella = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
function velocidad(b, inc) { const t = b + 40 * inc; return t < 30 ? 'ultraBullet' : t < 180 ? 'bullet' : t < 480 ? 'blitz' : t < 1500 ? 'rapid' : 'classical'; }
// Lee un PGN con una o muchas partidas (Lichess, Chess.com y similares).
export function dePgn(texto) {
  const out = [];
  for (const bloque of texto.replace(/\r/g, '').split(/\n(?=\[Event )/)) {
    const h = {}; for (const [, k, v] of bloque.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]/gm)) h[k] = v.replace(/\\(.)/g, '$1');
    let cuerpo = bloque.replace(/^\[.*\]\s*$/gm, '').trim(); if (!cuerpo) continue;
    const clocks = []; cuerpo = cuerpo.replace(/\{([^}]*)\}/g, (_, c) => { const m = c.match(/\[%clk (?:(\d+):)?(\d+):([\d.]+)\]/); if (m) clocks.push(Math.round(((+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]) * 100)); return ' '; });
    while (/\([^()]*\)/.test(cuerpo)) cuerpo = cuerpo.replace(/\([^()]*\)/g, ' ');
    const moves = cuerpo.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/[?!]+/g, '').split(/\s+/).filter(s => s && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(s)).map(s => s.replace(/0-0-0/, 'O-O-O').replace(/0-0/, 'O-O'));
    if (!moves.length) continue;
    const [b, inc] = /^(\d+)(?:\+(\d+))?$/.exec(h.TimeControl ?? '')?.slice(1).map(x => +(x ?? 0)) ?? [null, 0], fin = h.Termination ?? '';
    const fecha = Date.parse(`${(h.UTCDate ?? h.Date ?? '').replace(/\./g, '-')}T${h.UTCTime ?? '12:00:00'}Z`);
    const cc = idChesscom(`${h.Link ?? ''} ${h.Site ?? ''}`), deCc = cc || /chess\.com/i.test(h.Site ?? '');
    out.push({ id: cc ?? h.GameId ?? h.Site?.match(/lichess\.org\/(?:game\/)?(\w{8})/)?.[1] ?? huella(moves.join(' ') + h.White + h.Black + h.UTCDate + h.UTCTime),
      variant: h.Variant && h.Variant !== 'Standard' ? h.Variant.toLowerCase() : 'standard', ...(h.FEN && { initialFen: h.FEN }), createdAt: Number.isFinite(fecha) ? fecha : Date.now(), speed: b != null ? velocidad(b, inc) : null,
      status: /time|tiempo/i.test(fin) ? 'outoftime' : moves.at(-1).endsWith('#') ? 'mate' : h.Result === '1/2-1/2' ? 'draw' : 'resign',
      players: { white: { user: { name: h.White ?? 'Blancas' }, rating: +h.WhiteElo || undefined }, black: { user: { name: h.Black ?? 'Negras' }, rating: +h.BlackElo || undefined } },
      ...(h.Result === '1-0' && { winner: 'white' }), ...(h.Result === '0-1' && { winner: 'black' }), opening: { eco: h.ECO ?? '', name: h.Opening ?? (h.ECOUrl ? aperturaChesscom(h.ECOUrl) : '') }, moves: moves.join(' '),
      ...(clocks.length >= moves.length - 1 && clocks.length && { clocks }), ...(b != null && { clock: { initial: b, increment: inc } }), origen: deCc ? 'chesscom' : h.GameId || /lichess/.test(h.Site ?? '') ? 'lichess' : 'pgn' });
  }
  return out;
}
export function deTexto(texto) {
  const t = texto.trim(); if (!t) return [];
  if (t[0] === '{') return t.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
  if (t[0] === '[' && /^\[\s*\{/.test(t)) return JSON.parse(t);
  return dePgn(t);
}
// Partida normal desde la posición inicial y con suficientes jugadas.
export const valida = p => p.variant === 'standard' && !p.initialFen && !!p.moves && p.moves.split(' ').length >= 10;
export const jugadores = p => ['white', 'black'].map(c => p.players?.[c]?.user?.name).filter(Boolean);
