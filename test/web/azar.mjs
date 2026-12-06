/** Utilidad de tests: sustituye Math.random por un generador con semilla (mulberry32) para que todo sea reproducible. */
import { crearAzar } from '../../docs/js/azar.js';

export function sembrarAzar(semilla = 1) {
  const original = Math.random;
  Math.random = crearAzar(semilla);
  return () => (Math.random = original); // llamar para restaurar
}
