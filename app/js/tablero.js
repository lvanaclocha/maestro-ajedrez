// Tablero (cm-chessboard) con lo que la app necesita: posición, flechas, marcas y mover piezas legales.
import { Chessboard, COLOR, INPUT_EVENT_TYPE, Markers, MARKER_TYPE, Arrows, PromotionDialog } from '../lib/tablero.js';
import { cargar } from './nucleo/tablero.js';
const DIBUJOS = new URL('../lib/tablero/', import.meta.url).href;
const F = { mal: { class: 'f-mal' }, bien: { class: 'f-bien' }, info: { class: 'f-info' } }, ULTIMA = { class: 'm-ultima', slice: 'markerSquare' }, MAL = { class: 'm-mal', slice: 'markerSquare' }, JAQUE = { class: 'm-jaque', slice: 'markerCircleFilled' };
const menos = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Tablero {
  constructor(host, { blancasAbajo = true, coordenadas = true } = {}) {
    this.b = new Chessboard(host, { orientation: blancasAbajo ? COLOR.white : COLOR.black, assetsUrl: DIBUJOS, style: { cssClass: 'maestro', showCoordinates: coordenadas, animationDuration: menos ? 0 : 180 },
      extensions: [{ class: Markers, props: { autoMarkers: null } }, { class: Arrows, props: { headSize: 4.5, offsetTo: .45 } }, { class: PromotionDialog }] });
    host.setAttribute('role', 'img'); this.host = host; this.fen = '';
  }
  pon(fen, { ultima, animado = true, flechas = [], casillas = [] } = {}) {
    if (!this.b.view) return; const g = cargar(fen); this.fen = this.host.dataset.fen = fen; this.b.setPosition(fen, animado && !document.hidden); this.b.removeMarkers(); this.b.removeArrows();
    if (ultima) { this.b.addMarker(ULTIMA, ultima.slice(0, 2)); this.b.addMarker(ULTIMA, ultima.slice(2, 4)); }
    if (g?.inCheck()) { const k = g.board().flat().find(p => p?.type === 'k' && p.color === g.turn()); this.b.addMarker(JAQUE, k.square); }
    casillas.forEach(c => this.b.addMarker(MAL, c)); this.flechas(flechas);
    this.host.setAttribute('aria-label', `Tablero. Mueven ${g?.turn() === 'b' ? 'negras' : 'blancas'}.`);
  }
  flechas(l) { this.b.removeArrows(); for (const { u, t = 'info' } of l) if (/^[a-h][1-8][a-h][1-8]/.test(u ?? '')) this.b.addArrow(F[t], u.slice(0, 2), u.slice(2, 4)); }
  girar(blancas) { return this.b.setOrientation(blancas ? COLOR.white : COLOR.black); }
  get blancasAbajo() { return this.b.getOrientation() === COLOR.white; }
  // color: 'w', 'b' o nada para los dos. alMover recibe la jugada en notación UCI.
  mover(alMover, color) {
    if (!this.b.view) return; this.quieto(); this.b.enableMoveInput(e => {
      const g = cargar(this.fen); if (!g) return false;
      if (e.type === INPUT_EVENT_TYPE.moveInputStarted) { const m = g.moves({ square: e.squareFrom, verbose: true }); this.puntos(m); return m.length > 0; }
      if (e.type === INPUT_EVENT_TYPE.validateMoveInput) { const m = g.moves({ square: e.squareFrom, verbose: true }).filter(x => x.to === e.squareTo); if (!m.length) return false;
        if (m[0].promotion) { const ponla = p => { if (p?.piece) alMover(e.squareFrom + e.squareTo + p.piece[1]); else this.b.setPosition(this.fen, false); }; this.b.showPromotionDialog(e.squareTo, m[0].color, ponla); return true; }
        setTimeout(() => alMover(m[0].from + m[0].to)); return true; }
      if (e.type === INPUT_EVENT_TYPE.moveInputFinished || e.type === INPUT_EVENT_TYPE.moveInputCanceled) this.puntos([]);
    }, color === 'w' ? COLOR.white : color === 'b' ? COLOR.black : undefined);
  }
  puntos(m) { this.b.removeMarkers(MARKER_TYPE.dot); this.b.removeMarkers(MARKER_TYPE.bevel); this.b.addLegalMovesMarkers(m); }
  quieto() { if (this.b.view && this.b.isMoveInputEnabled()) this.b.disableMoveInput(); }
  soltar() { if (this.b.view) this.b.destroy(); }
}
