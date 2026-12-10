/**
 * Overlay de depuración (F3): FPS de render, UPS de lógica y factor de interpolación. Contra la IA,
 * además, el modo "explicar IA": qué regla decidió su estado, la cadena de reglas disparadas, los
 * hechos que percibió y el patrón que ha reconocido en tu forma de jugar.
 */
import { UPS } from '../pasoFijo.js';
import { IA, explicarDecision } from '../ia.js';
import { G, ganchos } from '../partida.js';
import { alphaActual } from './interpolacion.js';
import { ctx, H, FONT } from './lienzo.js';

export const debug = { activo: false, fps: 0, ups: 0 };

export function alternarDebug() {
  debug.activo = !debug.activo;
}

export function dibujarDebug() {
  if (!debug.activo) return;
  const lineas = [`FPS ${debug.fps}  ·  UPS ${debug.ups} / ${UPS}  ·  α ${alphaActual().toFixed(2)}`];
  if (G.fase === 'COMBATE' && !ganchos.rival) lineas.unshift(...explicarDecision(IA));
  ctx.save();
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const alto = 22,
    ancho = Math.max(...lineas.map(l => ctx.measureText(l).width)) + 16,
    y0 = H - 12 - alto * lineas.length;
  ctx.fillStyle = 'rgba(0,0,0,0.67)';
  ctx.beginPath();
  ctx.roundRect(8, y0 - 6, ancho, alto * lineas.length + 8, 8);
  ctx.fill();
  lineas.forEach((l, i) => {
    ctx.fillStyle = i === lineas.length - 1 ? '#39ff9e' : i === 0 ? '#ffd23f' : '#e6ecff';
    ctx.fillText(l, 16, y0 + alto * (i + 1) - 6);
  });
  ctx.restore();
}
