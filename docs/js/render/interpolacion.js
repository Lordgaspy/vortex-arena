/**
 * Interpolación de render: la lógica va a 60 UPS, pero la pantalla puede refrescar más rápido.
 * Antes de cada paso se guarda la posición de cada peonza, y al dibujar se mezcla la anterior con la
 * actual según `alpha`. Solo afecta a lo que se ve: la lógica no sabe que existe.
 */

/** Si una peonza se desplaza más que esto en un paso, es un teletransporte (nueva ronda): no se mezcla. */
const SALTO_MAXIMO = 80;

let anterior = new Map();
let alpha = 1;

/** Guarda el estado actual de las peonzas visibles; se llama justo antes de cada paso de lógica. */
export function capturar(peonzas) {
  anterior = new Map(peonzas.map(b => [b, [b.x, b.y, b.ang]]));
}

export function fijarAlpha(a) {
  alpha = Math.max(0, Math.min(1, a));
}

export const alphaActual = () => alpha;

function previo(b) {
  const p = anterior.get(b);
  return !p || Math.hypot(b.x - p[0], b.y - p[1]) > SALTO_MAXIMO ? null : p;
}

export function ix(b) {
  const p = previo(b);
  return p ? p[0] + (b.x - p[0]) * alpha : b.x;
}

export function iy(b) {
  const p = previo(b);
  return p ? p[1] + (b.y - p[1]) * alpha : b.y;
}

export function iang(b) {
  const p = previo(b);
  if (!p) return b.ang;
  const d = b.ang - p[2];
  return p[2] + Math.atan2(Math.sin(d), Math.cos(d)) * alpha; // camino corto
}
