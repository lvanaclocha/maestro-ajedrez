// Temas de los problemas de Lichess que usa la app: nombre, qué hay que buscar y a qué grupo pertenecen.
export const TEMAS = [
  ['hangingPiece', 'Piezas sin defensa', 'Hay una pieza suelta que se puede capturar gratis.', 'Ganar material'],
  ['fork', 'Ataque doble', 'Una pieza ataca dos cosas a la vez.', 'Ganar material'],
  ['pin', 'Clavada', 'Una pieza no puede moverse sin perder lo que tiene detrás.', 'Ganar material'],
  ['skewer', 'Enfilada', 'Atacas una pieza valiosa: al apartarse, cae la de detrás.', 'Ganar material'],
  ['discoveredAttack', 'Ataque a la descubierta', 'Al apartar una pieza, otra que estaba detrás ataca.', 'Ganar material'],
  ['trappedPiece', 'Pieza encerrada', 'Una pieza se ha quedado sin casillas a las que huir.', 'Ganar material'],
  ['capturingDefender', 'Eliminar al defensor', 'Quita la pieza que defiende y cae lo que defendía.', 'Ganar material'],
  ['deflection', 'Desviación', 'Obliga a una pieza a dejar lo que estaba defendiendo.', 'Combinaciones'],
  ['attraction', 'Atracción', 'Lleva una pieza o al rey a una casilla mala.', 'Combinaciones'],
  ['intermezzo', 'Jugada intermedia', 'Antes de recapturar hay algo mejor.', 'Combinaciones'],
  ['interference', 'Interferencia', 'Corta la línea entre dos piezas del rival.', 'Combinaciones'],
  ['clearance', 'Despeje', 'Deja libre una casilla o una línea para otra pieza.', 'Combinaciones'],
  ['xRayAttack', 'Rayos X', 'Una pieza defiende o ataca a través de otra.', 'Combinaciones'],
  ['sacrifice', 'Sacrificio', 'Entregas material para sacar algo mayor.', 'Combinaciones'],
  ['quietMove', 'Jugada tranquila', 'La clave no es un jaque ni una captura.', 'Calcular y defender'],
  ['defensiveMove', 'Defensa precisa', 'Una sola jugada evita perder.', 'Calcular y defender'],
  ['zugzwang', 'Zugzwang', 'El rival está obligado a mover y todo le empeora.', 'Calcular y defender'],
  ['mateIn1', 'Mate en una', 'Hay mate ahora mismo.', 'Atacar al rey'],
  ['mateIn2', 'Mate en dos', 'Mate en dos jugadas.', 'Atacar al rey'],
  ['mateIn3', 'Mate en tres', 'Mate en tres jugadas.', 'Atacar al rey'],
  ['backRankMate', 'Mate en la última fila', 'El rey está encerrado por sus propios peones.', 'Atacar al rey'],
  ['smotheredMate', 'Mate ahogado', 'El caballo da mate a un rey rodeado por los suyos.', 'Atacar al rey'],
  ['kingsideAttack', 'Ataque al enroque', 'Ataca al rey enrocado en corto.', 'Atacar al rey'],
  ['exposedKing', 'Rey expuesto', 'El rey tiene pocos defensores alrededor.', 'Atacar al rey'],
  ['attackingF2F7', 'Ataque a f2 o f7', 'El peón que solo defiende el rey.', 'Atacar al rey'],
  ['advancedPawn', 'Peón avanzado', 'Un peón cerca de coronar decide.', 'Finales y peones'],
  ['pawnEndgame', 'Final de peones', 'Solo quedan reyes y peones.', 'Finales y peones'],
  ['rookEndgame', 'Final de torres', 'Torres y peones.', 'Finales y peones'],
  ['queenEndgame', 'Final de damas', 'Damas y peones.', 'Finales y peones'],
  ['bishopEndgame', 'Final de alfiles', 'Alfiles y peones.', 'Finales y peones'],
  ['knightEndgame', 'Final de caballos', 'Caballos y peones.', 'Finales y peones'],
].map(([id, nombre, que, grupo]) => ({ id, nombre, que, grupo }));
export const tema = id => TEMAS.find(t => t.id === id);
// Qué temas entrenan cada causa de error de las que encuentra la app en tus partidas.
const DE = {
  'pieza a casilla atacada': ['hangingPiece', 'capturingDefender'], 'pieza desprotegida': ['hangingPiece', 'defensiveMove'], 'amenaza no vista': ['defensiveMove', 'hangingPiece'], 'peón perdido': ['hangingPiece', 'advancedPawn'],
  'combinación del rival': ['defensiveMove', 'discoveredAttack', 'deflection'], 'táctica del rival: tenedor': ['fork', 'defensiveMove'], 'táctica del rival: clavada': ['pin', 'defensiveMove'], 'táctica del rival: enfilada': ['skewer', 'defensiveMove'], 'táctica del rival: encerrada': ['trappedPiece'], 'mate permitido': ['mateIn2', 'backRankMate', 'defensiveMove'],
  'combinación no vista': ['discoveredAttack', 'deflection', 'attraction', 'intermezzo'], 'pieza gratis no vista': ['hangingPiece'], 'mate no visto': ['mateIn1', 'mateIn2', 'mateIn3'], 'táctica no vista: tenedor': ['fork'], 'táctica no vista: clavada': ['pin'], 'táctica no vista: enfilada': ['skewer'], 'táctica no vista: encerrada': ['trappedPiece'],
  'debilita su rey': ['kingsideAttack', 'exposedKing'], 'plan equivocado': ['quietMove'], 'cambio desfavorable': ['intermezzo', 'capturingDefender'], 'final mal jugado': ['rookEndgame', 'pawnEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame'],
};
// Reparte lo que cuesta cada error entre los temas que lo entrenan. errores: [{ causa, coste }]. Devuelve [{ id, parte }] de más a menos.
export function medida(errores) { const o = {}; let t = 0; for (const { causa, coste } of errores) { const l = DE[causa]; if (!l) continue; l.forEach((id, i) => { const q = coste / 2 ** i; o[id] = (o[id] ?? 0) + q; t += q; }); } return Object.entries(o).map(([id, q]) => ({ id, parte: q / t })).sort((a, b) => b.parte - a.parte); }
