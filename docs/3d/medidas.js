/**
 * Paso de las coordenadas de la física (píxeles, vista desde arriba) al mundo 3D: x → x, y → z y la
 * altura la pone la forma del cuenco. La física no sabe nada de alturas: aquí solo se dibujan.
 */
import { EST } from '../js/modelo.js';
import { F } from '../js/parametros.js';

/** Unidades 3D por píxel de la física: el estadio (330 px) mide 3,3. */
export const E = 0.01;
/** Altura del suelo del pabellón, por debajo del estadio. */
export const SUELO = -1.35;
/** Ancho del muro que rodea el cuenco (unidades 3D). */
export const MURO = 0.6;
/** Altura del labio cóncavo del borde. */
const LABIO = 0.2;
/** Hondura visual de cada cuenco. Exagera la pendiente real para que se distingan a simple vista. */
const HONDO = { CLASICO: 0.62, PLANO: 0.34, PROFUNDO: 0.98 };

const suave = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 1 en el centro de una tronera, 0 donde empieza el muro. */
function tronera(ang) {
  let m = 0;
  for (const s of EST.salidas) {
    const d = Math.abs(Math.atan2(Math.sin(ang - s), Math.cos(ang - s)));
    m = Math.max(m, 1 - suave(EST.semi * 0.8, EST.semi, d));
  }
  return m;
}
/** Altura del cuenco en un punto de la física (px). El borde queda a 0, más el labio. */
export function altura(x, y) {
  const u = Math.min(1, Math.hypot(x, y) / EST.radio),
    h = HONDO[EST.tipo],
    l = Math.max(0, (u - F.LABIO) / (1 - F.LABIO));
  return h * (u * u - 1) + (l > 0 ? LABIO * l * l * (1 - tronera(Math.atan2(y, x))) : 0);
}
/** Altura de lo que haya debajo de un punto cualquiera, también fuera del cuenco. */
export function sueloEn(x, y) {
  const r = Math.hypot(x, y);
  if (r <= EST.radio) return altura(x, y);
  return r < EST.radio + MURO / E ? altura(x, y) : SUELO;
}
