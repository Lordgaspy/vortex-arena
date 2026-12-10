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
 * Pone la peonza `b` en su lado del estadio (lado -1 izquierda, 1 derecha) con el ángulo (-1..1) y la
 * potencia (0..1) del lanzamiento. El pequeño desvío vertical sale de Math.random (con semilla en las
 * simulaciones).
 */
export function lanzarBey(b, lado, ang, pot) {
  const d = EST.radio * 0.62,
    th = (ang * 70 * Math.PI) / 180,
    v = LANZ.V_MIN + pot * (LANZ.V_MAX - LANZ.V_MIN);
  lanzarB(
    b,
    lado * d,
    (Math.random() - 0.5) * 20,
    -lado * Math.cos(th) * v,
    -lado * Math.sin(th) * v,
    LANZ.RPM_MIN + pot * (LANZ.RPM_MAX - LANZ.RPM_MIN),
  );
}
