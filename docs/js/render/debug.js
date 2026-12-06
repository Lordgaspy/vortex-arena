/** Overlay de depuración (F3): FPS de render, UPS de lógica, factor de interpolación y estado de la IA. */
import { UPS } from '../pasoFijo.js';
import { DIFICULTADES, IA } from '../ia.js';
import { G } from '../partida.js';
import { alphaActual } from './interpolacion.js';
import { ctx, H, FONT } from './lienzo.js';

export const debug = { activo: false, fps: 0, ups: 0 };

export function alternarDebug() {
  debug.activo = !debug.activo;
}

export function dibujarDebug() {
  if (!debug.activo) return;
  let s = `FPS ${debug.fps}  ·  UPS ${debug.ups} / ${UPS}  ·  α ${alphaActual().toFixed(2)}`;
  if (G.fase === 'COMBATE') s += `  ·  IA ${DIFICULTADES[IA.dificultad].nombre}: ${IA.estado}`;
  ctx.save();
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.67)';
  ctx.beginPath();
  ctx.roundRect(8, H - 34, ctx.measureText(s).width + 16, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#39ff9e';
  ctx.fillText(s, 16, H - 16);
  ctx.restore();
}
