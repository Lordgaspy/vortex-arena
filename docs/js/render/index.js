/**
 * Render: decide qué dibujar según la fase actual.
 */
import { G } from '../partida.js';
import { C, CX, CY, ctx, neon } from './lienzo.js';
import { arena } from './arena.js';
import { ayuda, hud } from './hud.js';
import {
  fondo,
  pantallaFinPartida,
  pantallaFinRonda,
  pantallaGaraje,
  pantallaLanz,
  pantallaMenu,
  pantallaRep,
  pantallaTorneo,
} from './pantallas.js';
import { dibujarDebug } from './debug.js';

export function render() {
  dibujar();
  dibujarDebug();
}

function dibujar() {
  fondo();
  if (G.fase === 'MENU') {
    pantallaMenu();
    return;
  }
  if (G.fase === 'TORNEO') {
    pantallaTorneo();
    return;
  }
  if (G.fase === 'GARAJE') {
    pantallaGaraje();
    return;
  }
  if (G.fase === 'REPETICION') {
    arena();
    pantallaRep();
    return;
  }
  arena();
  hud();
  if (G.fase === 'LANZAMIENTO') pantallaLanz();
  else if (G.fase === 'COMBATE') {
    ayuda();
    if (G.banner > 0) {
      const t = 1.3 - G.banner;
      ctx.save();
      ctx.globalAlpha = Math.min(1, G.banner / 0.4);
      ctx.translate(CX, CY);
      const s = 1 + Math.max(0, 0.25 - t) * 2;
      ctx.scale(s, s);
      neon('¡A GIRAR!', 0, 24, 84, C.mag);
      ctx.restore();
    }
  } else if (G.fase === 'FIN_RONDA') pantallaFinRonda();
  else pantallaFinPartida();
}
