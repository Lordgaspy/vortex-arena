import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMBOS, combate, tipoCombo } from './jugabilidad.mjs';

test('el garaje tiene 81 combinaciones distintas', () => {
  assert.equal(new Set(COMBOS.map(p => p.join())).size, 81);
  assert.ok(COMBOS.every(p => p.every(i => i >= 0 && i < 3)));
  assert.equal(tipoCombo([0, 0, 0, 0]), 'ATAQUE');
});

test('la misma semilla da el mismo combate de medición', () => {
  const lado = { mando: 'IA', dificultad: 'NORMAL', p: [1, 0, 2, 1] };
  const a = combate({ semilla: 5, estadio: 'PLANO', a: lado, b: { mando: 'PASIVA', p: [2, 2, 2, 2] } }),
    b = combate({ semilla: 5, estadio: 'PLANO', a: lado, b: { mando: 'PASIVA', p: [2, 2, 2, 2] } });
  assert.deepEqual(a, b);
  assert.ok(a.t > 0 && a.choques >= a.fuertes && a.hueco <= a.t + 1e-9);
});
