/**
 * Regresión silenciosa (auditoría P1): los 60 combates con semilla de huellas.json tienen que salir
 * idénticos. Si este test falla tras un cambio a propósito, regenera con
 * `node test/web/huellas.mjs --escribir` en un commit propio y explica el porqué en el PR.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARCHIVO, calcular } from './huellas.mjs';

test('los combates con semilla dan exactamente las huellas guardadas', () => {
  const { node, combates: guardadas } = JSON.parse(readFileSync(ARCHIVO, 'utf8'));
  const actuales = calcular();
  assert.equal(Object.keys(actuales).length, 60);
  const distintos = Object.keys(guardadas).filter(k => JSON.stringify(guardadas[k]) !== JSON.stringify(actuales[k]));
  // Las huellas dependen del último decimal de Math.* en cada versión de V8: con otro Node pueden
  // cambiar sin que cambie el código. Que el fallo lo diga, para no perseguir un bug que no existe.
  const otroNode =
    process.version !== node
      ? `\nOjo: las huellas se guardaron con Node ${node} y esto corre con ${process.version}. ` +
        'Prueba con esa versión (la de la CI) antes de buscar un cambio de comportamiento.'
      : '';
  assert.deepEqual(distintos, [], `combates que han cambiado: ${distintos.join(', ')}${otroNode}`);
});

test('las huellas guardadas no son triviales (hay variedad de ganadores y finales)', () => {
  const c = Object.values(JSON.parse(readFileSync(ARCHIVO, 'utf8')).combates);
  assert.ok(new Set(c.map(x => x.huella)).size === c.length, 'cada combate tiene su huella');
  assert.ok(new Set(c.map(x => x.ganador)).size >= 2);
  assert.ok(new Set(c.map(x => x.fin)).size >= 2);
});
