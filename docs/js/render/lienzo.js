/**
 * Lienzo y primitivas de dibujo: canvas, medidas lógicas, paleta y utilidades (texto, neón, tarjetas, barras).
 */
import { clamp } from '../modelo.js';
import { t } from '../i18n.js';

export const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('c')),
  ctx = cv.getContext('2d');
export const W = 1280,
  H = 800,
  CX = 640,
  CY = 448,
  ESC_A = 0.92;
export const C = {
  cian: '#00f0ff',
  mag: '#ff2e88',
  vio: '#8a5cff',
  ama: '#ffd23f',
  ver: '#39ff9e',
  rojo: '#ff3b5c',
  nar: '#ff7a3d',
  txt: '#e6e9f5',
  suave: '#8a90b0',
};
export const FONT = 'Rajdhani, system-ui, sans-serif';
export const hex2 = (h, a) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
export const mezcla = (a, b, t) => {
  t = clamp(t, 0, 1);
  const x = parseInt(a.slice(1), 16),
    y = parseInt(b.slice(1), 16);
  const ch = s => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};
export const oscuro = (h, f) => {
  const n = parseInt(h.slice(1), 16);
  return `rgb(${(((n >> 16) & 255) * f) | 0},${(((n >> 8) & 255) * f) | 0},${((n & 255) * f) | 0})`;
};
export function circ(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}
export function txt(s, x, y, size, col, al = 0, w = 700) {
  ctx.font = `${w} ${size}px ${FONT}`;
  ctx.fillStyle = col;
  ctx.textAlign = al === 0 ? 'center' : al > 0 ? 'right' : 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t(s), x, y);
}
export function neon(s, x, y, size, col) {
  ctx.save();
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = col;
  ctx.shadowBlur = 24;
  ctx.fillStyle = col;
  s = t(s);
  ctx.fillText(s, x, y);
  ctx.shadowBlur = 8;
  ctx.fillStyle = mezcla(col, '#ffffff', 0.6);
  ctx.fillText(s, x, y);
  ctx.restore();
}
export function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
export function tarjeta(x, y, w, h, borde, int) {
  rrect(x, y, w, h, 18);
  ctx.fillStyle = 'rgba(14,16,34,0.88)';
  ctx.fill();
  if (int > 0.6) {
    ctx.strokeStyle = hex2(borde, 0.2);
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  ctx.strokeStyle = hex2(borde, Math.min(1, int));
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
export function barra(x, y, w, h, f, col, et, val) {
  f = clamp(f, 0, 1);
  txt(et, x, y - 3, 12, C.suave, -1);
  txt(val, x + w, y - 3, 12, C.txt, 1);
  rrect(x, y + 1, w, h - 4, (h - 4) / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  if (f > 0) {
    rrect(x, y + 1, Math.max(h - 4, w * f), h - 4, (h - 4) / 2);
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }
}
