// Decide qué jugadas son un error y les pone causa.
import { contexto, causa } from './etiquetas.js';
export const ERROR = 10;
export function etiquetar(dec) {
  for (const x of dec) { x.ctx = contexto(x); x.error = !!x.confirmado && x.perdida >= ERROR; if (x.error) x.causa = causa(x); }
  return dec;
}
