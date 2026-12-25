// Nombre, explicación y consejo de cada patrón. Es el catálogo que usará también la app.
export const FAMILIAS = [
  { id: 'piezas', causas: ['pieza a casilla atacada', 'pieza desprotegida', 'amenaza no vista'], titulo: 'Dejas piezas donde te las comen',
    que: 'Mueves una pieza a una casilla que el rival controla, o quitas a otra su defensor. No son combinaciones profundas: se ven en una sola jugada.',
    haz: 'Antes de soltar la pieza, mira solo la casilla de destino y pregúntate quién la ataca. Cuesta un segundo y es la comprobación que más puntos te devuelve.' },
  { id: 'peones', causas: ['peón perdido'], titulo: 'Sueltas peones', que: 'Pierdes un peón sin compensación.', haz: 'Cuando el rival toque un peón, decide enseguida: defenderlo, avanzarlo o cambiarlo.' },
  { id: 'rival', causas: ['combinación del rival', 'táctica del rival: tenedor', 'táctica del rival: clavada', 'táctica del rival: enfilada', 'táctica del rival: encerrada', 'mate permitido'], titulo: 'Te cazan con táctica',
    que: 'Tu jugada permite un doble ataque, una clavada o una secuencia de capturas que acaba ganando material.', haz: 'Mira primero los jaques y las capturas del rival, sobre todo cuando tengas dos piezas sin defender.' },
  { id: 'propias', causas: ['combinación no vista', 'pieza gratis no vista', 'mate no visto', 'táctica no vista: tenedor', 'táctica no vista: clavada', 'táctica no vista: enfilada', 'táctica no vista: encerrada'], titulo: 'Se te escapan regalos',
    que: 'El rival falla y tú sigues con tu plan en vez de castigarlo.', haz: 'Si la jugada del rival te sorprende, mira tus capturas y tus jaques antes de seguir con tu idea.' },
  { id: 'rey', causas: ['debilita su rey'], titulo: 'Abres tu propio rey', que: 'Avanzas peones delante de tu enroque sin necesidad.', haz: 'No toques los peones de tu enroque si no echas a una pieza o abres una columna a tu favor.' },
  { id: 'plan', causas: ['plan equivocado', 'cambio desfavorable'], titulo: 'Jugadas que no ayudan', que: 'No pierdes material, pero la posición empeora de golpe: una pieza a un sitio pasivo o un cambio que favorece al rival.', haz: 'Mejora tu peor pieza en lugar de repetir movimientos con las que ya están bien.' },
  { id: 'final', causas: ['final mal jugado'], titulo: 'Finales', que: 'Con pocas piezas, eliges mal entre avanzar peones y activar el rey.', haz: 'En el final, acerca primero el rey.' },
];
