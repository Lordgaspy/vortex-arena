/**
 * Lanzamiento: barra de potencia y salida de las peonzas al estadio. Es parte del núcleo de la
 * simulación (sin DOM, red, audio ni efectos): lo usan partida.js, el host y el invitado del
 * online (red/host.js, online.js) y las simulaciones IA contra IA (iaVsIa.js, test/web/*.mjs).
 * Antes vivía repartido entre partida.js y red/host.js, y el núcleo dependía de la capa de red.
 */
import { EST, lanzarB } from './modelo.js';
import { LANZ } from './parametros.js';

/** Velocidad angular (rad/s) de la barra de potencia del lanzamiento. */
export const VEL_BARRA = 4.4;
/**
 * Potencia del lanzamiento en el instante `tf` de la fase. Única fuente: la usan partida.js (local
 * y host), online.js (invitado) y potenciaCreible() en red/host.js.
 */
export const potenciaEn = tf => 0.5 + 0.5 * Math.sin(tf * VEL_BARRA - Math.PI / 2);

/**
 * Giro (rad) de cada salida respecto a la horizontal: -30° la izquierda y +30° la derecha, así que
 * salen a 150° y a 30°, por debajo del centro y a mitad de camino entre dos troneras (auditoría v2,
 * M3). Se giran la posición y la velocidad: el lanzamiento es el de siempre, girado.
 *
 * Las troneras están a 90°, 210° y 330°: el estadio se repite cada 120°, no cada 180°. Con las
 * salidas a 180° y 0°, la tronera más cercana (a 30°) quedaba a favor del giro para una peonza y en
 * contra para la otra, porque las dos orbitan en el mismo sentido. En 20.400 combates espejo ganaba
 * el lado derecho el 53 % (z ≈ 8,5), y daba igual el orden en que se procesaran las peonzas.
 */
export const GIRO_SALIDA = Math.PI / 6;
/** Distancia de cada salida al centro, en fracción del radio del estadio. */
export const DIST_SALIDA = 0.62;
/** Gira el vector (x, y) el ángulo de la salida de `lado`. */
export function aSalida(lado, x, y) {
  const g = lado < 0 ? -GIRO_SALIDA : GIRO_SALIDA,
    c = Math.cos(g),
    s = Math.sin(g);
  return [x * c - y * s, x * s + y * c];
}
/** Punto de salida de un lado (sin el pequeño desvío del lanzamiento). */
export const puntoSalida = lado => aSalida(lado, lado * EST.radio * DIST_SALIDA, 0);

/**
 * Pone la peonza `b` en su lado del estadio (lado -1 izquierda, 1 derecha) con el ángulo (-1..1) y la
 * potencia (0..1) del lanzamiento. El pequeño desvío lateral sale de Math.random (con semilla en las
 * simulaciones).
 */
export function lanzarBey(b, lado, ang, pot) {
  const d = EST.radio * DIST_SALIDA,
    th = (ang * 70 * Math.PI) / 180,
    v = LANZ.V_MIN + pot * (LANZ.V_MAX - LANZ.V_MIN);
  const [x, y] = aSalida(lado, lado * d, (Math.random() - 0.5) * 20),
    [vx, vy] = aSalida(lado, -lado * Math.cos(th) * v, -lado * Math.sin(th) * v);
  lanzarB(b, x, y, vx, vy, LANZ.RPM_MIN + pot * (LANZ.RPM_MAX - LANZ.RPM_MIN));
}
