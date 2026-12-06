/**
 * Azar con semilla (mulberry32): 32 bits de estado, rápido y suficiente para un juego. Sirve para
 * que una partida IA contra IA se pueda repetir exacta a partir de un número.
 */

/** Devuelve una función como Math.random (valores en [0, 1)) que siempre da la misma secuencia para la misma semilla. */
export function crearAzar(semilla = 1) {
  let s = semilla | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Ejecuta fn con Math.random sustituido por un azar sembrado y lo restaura al terminar (también si
 * fn lanza). Hace falta porque la física (tambaleo, críticos, lanzamiento) usa Math.random.
 */
export function conSemilla(semilla, fn) {
  const original = Math.random;
  Math.random = crearAzar(semilla);
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}
