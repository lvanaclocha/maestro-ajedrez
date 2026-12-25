// Nivel de juego, sacado del ELO. De él depende cómo se escriben los comentarios.
export const NIVELES = [{ id: 'inicio', nombre: 'Iniciación', hasta: 1250 }, { id: 'club', nombre: 'Club', hasta: 1650 }, { id: 'avanzado', nombre: 'Avanzado', hasta: 2000 }, { id: 'experto', nombre: 'Experto', hasta: Infinity }];
const mediana = a => [...a].sort((x, y) => x - y)[a.length >> 1];
// Chess.com puntúa más bajo que Lichess en estos niveles: se suma una diferencia aproximada para usar una sola escala.
const enLichess = (elo, src) => src === 'chesscom' ? elo + (elo < 1800 ? 200 : 100) : elo;
// La mediana de tus últimas 50 partidas en cada ritmo que juegas de verdad (20 o más en el último año), y de ahí la más alta: con prisa se juega por debajo de lo que se sabe.
export function mideNivel(fs) {
  const g = {}; let ult = 0; for (const f of fs) if (f.src !== 'maquina' && f.t > ult) ult = f.t;
  for (const f of fs) if (f.ey && f.v && f.src !== 'maquina') { const l = g[f.src + f.v] ??= { src: f.src, v: f.v, n: 0, rec: 0, e: [] }; l.n++; if (ult - f.t < 365 * 864e5) l.rec++; if (l.e.length < 50) l.e.push(f.ey); }
  const l = Object.values(g).map(x => ({ ...x, elo: mediana(x.e), escala: enLichess(mediana(x.e), x.src) })), con = l.filter(x => x.rec >= 20), x = con.length ? con.sort((a, b) => b.escala - a.escala)[0] : l.sort((a, b) => b.n - a.n)[0];
  return x ? { id: NIVELES.find(n => x.escala < n.hasta).id, elo: x.elo, ritmo: x.v, sitio: x.src, partidas: x.n } : null;
}
let actual = 'club'; export const nivel = () => actual; export const ponNivel = id => { if (NIVELES.some(n => n.id === id)) actual = id; };
// Texto según el nivel: { inicio, club, avanzado, experto }. Lo que falte se toma del nivel de al lado.
export const segun = o => o[actual] ?? (actual === 'experto' ? o.avanzado ?? o.club : actual === 'avanzado' ? o.club : actual === 'club' ? o.avanzado ?? o.inicio : null) ?? o.inicio;
