/** Overlay de depuración (F3): FPS de render, UPS de lógica y factor de interpolación. */
import { UPS } from '../pasoFijo.js';
import { alphaActual } from './interpolacion.js';
import { ctx, H, FONT } from './lienzo.js';

export const debug = { activo: false, fps: 0, ups: 0 };

export function alternarDebug() {
  debug.activo = !debug.activo;
}

export function dibujarDebug() {
  if (!debug.activo) return;
  const s = `FPS ${debug.fps}  ·  UPS ${debug.ups} / ${UPS}  ·  α ${alphaActual().toFixed(2)}`;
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
