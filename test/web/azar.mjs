/** Utilidad de tests: sustituye Math.random por un generador con semilla (mulberry32) para que todo sea reproducible. */
export function sembrarAzar(semilla = 1) {
  const original = Math.random;
  let s = semilla;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => (Math.random = original); // llamar para restaurar
}
