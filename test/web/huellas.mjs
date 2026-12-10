/**
 * Huellas guardadas: 20 combates IA contra IA con semilla en cada estadio, resumidos en
 * test/web/huellas.json. huellas.test.mjs las compara con lo que da el código actual, así que
 * cualquier cambio de física, IA, piezas o azar (aunque respete las leyes) hace fallar un test.
 *
 * Si el cambio es a propósito (un ajuste de equilibrio), se regeneran en un commit propio que diga
 * por qué:  node test/web/huellas.mjs --escribir
 * En un refactor NO deben cambiar: si cambian, el refactor ha cambiado el comportamiento.
 *
 * Las huellas dependen del último decimal de Math.exp/sin/hypot, que puede variar entre versiones
 * de V8: por eso la CI fija la versión exacta de Node.
 */
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { combateIA } from '../../docs/js/iaVsIa.js';

export const ARCHIVO = new URL('./huellas.json', import.meta.url);
export const ESTADIOS = ['CLASICO', 'PLANO', 'PROFUNDO'];
export const SEMILLAS = Array.from({ length: 20 }, (_, i) => i + 1);

/** Resumen de los 60 combates: lo justo para ver qué cambió si una huella no coincide. */
export function calcular() {
  const out = {};
  for (const estadio of ESTADIOS)
    for (const semilla of SEMILLAS) {
      const r = combateIA({ semilla, estadio });
      out[`${estadio}/${semilla}`] = { ganador: r.ganador, fin: r.fin, t: +r.t.toFixed(4), choques: r.choques, huella: r.huella };
    }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const h = calcular();
  if (process.argv.includes('--escribir')) {
    writeFileSync(ARCHIVO, JSON.stringify({ node: process.version, combates: h }, null, 1) + '\n');
    console.log(`huellas.json regenerado con ${Object.keys(h).length} combates (Node ${process.version})`);
  } else console.log(JSON.stringify(h, null, 1));
}
