// Partidas históricas, de dominio público, con relojes inventados. Sirven para imitar lo que responden Lichess y Chess.com.
const J = [
  'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
  'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8 Bb3 Ne5 h4 Nc4 Bxc4 Rxc4 h5 Nxh5 g4 Nf6'];
const D = (u) => new Date(u).toISOString();
exports.J = J;
const reloj = (i, b) => { const s = Math.max(5, b - 3 * (i >> 1) - (i % 2 ? 0 : 4)), m = Math.floor(s / 60); return `0:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
// En la lista de Chess.com la dirección lleva un número, pero dentro del PGN el enlace lleva un código largo que acaba igual en muchas partidas.
const uuid = id => `${(id % 0xffffffff).toString(16).padStart(8, '0')}-ffe7-11f1-a6ce-354c9f01000f`;
// n partidas de Chess.com, de la más antigua a la más reciente, como las da su dirección pública.
exports.chesscom = (yo, n, t0, extra = {}) => Array.from({ length: n }, (_, k) => {
  const js = J[k % 3].split(' '), t = t0 + k * 36e5, d = D(t), blancas = k % 2 === 0, w = blancas ? yo : 'Rival' + k, b = blancas ? 'Rival' + k : yo, gana = k % 3 < 2, id = 90000000000 + t / 1000 + k;
  const cuerpo = js.map((s, i) => `${(i >> 1) + 1}${i % 2 ? '...' : '.'} ${s} {[%clk ${reloj(i, 600)}]}`).join(' ');
  return { url: `https://www.chess.com/game/live/${id}`, time_control: '600', end_time: t / 1000 + 900, rated: true, time_class: 'rapid', rules: 'chess', white: { rating: 1500, result: gana ? 'win' : 'timeout', username: w }, black: { rating: 1510, result: gana ? 'checkmated' : 'win', username: b },
    pgn: `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${d.slice(0, 10).replace(/-/g, '.')}"]\n[White "${w}"]\n[Black "${b}"]\n[Result "${gana ? '1-0' : '0-1'}"]\n[ECO "B78"]\n[ECOUrl "https://www.chess.com/openings/Sicilian-Defense-Open-Dragon-Yugoslav-Attack-7...O-O"]\n[UTCDate "${d.slice(0, 10).replace(/-/g, '.')}"]\n[UTCTime "${d.slice(11, 19)}"]\n[WhiteElo "1500"]\n[BlackElo "1510"]\n[TimeControl "600"]\n[Termination "${gana ? w + ' won by checkmate' : b + ' won on time'}"]\n[Link "https://www.chess.com/game/live/${uuid(id)}"]\n\n${cuerpo} ${gana ? '1-0' : '0-1'}\n`, ...extra };
});
exports.lichess = (yo, n, t0) => Array.from({ length: n }, (_, k) => ({ id: 'prueba' + String(k).padStart(2, '0'), rated: true, variant: 'standard', speed: 'bullet', createdAt: t0 + k * 36e5, status: 'mate', players: { white: { user: { name: yo }, rating: 1700 }, black: { user: { name: 'Otro' + k }, rating: 1700 } }, winner: 'white', opening: { eco: 'C41', name: 'Philidor Defense' }, moves: J[k % 3], clocks: J[k % 3].split(' ').map((_, i) => 12000 - 150 * i), clock: { initial: 120, increment: 1 } })).reverse();
exports.pgn = `[Event "París"]\n[Site "París"]\n[Date "1858.11.02"]\n[White "Morphy, Paul"]\n[Black "Duque de Brunswick"]\n[Result "1-0"]\n\n${J[0]} 1-0\n`;
