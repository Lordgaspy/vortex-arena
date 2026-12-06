import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, crearBey, lanzarB, habilidad, habDisponible, enSalida, EST, usarEstadio, TIPOS } from '../../docs/js/modelo.js';

const combo = idx => CAT.map((c, i) => CATALOGO[c][idx[i]]);

test('el catálogo tiene 3 piezas por categoría (81 combinaciones)', () => {
  for (const c of CAT) assert.equal(CATALOGO[c].length, 3);
});

test('la masa de una peonza es la suma de sus piezas', () => {
  const p = combo([0, 0, 0, 0]);
  const b = crearBey('Prueba', p);
  assert.equal(b.masa, p.reduce((s, x) => s + x.peso, 0));
  assert.ok(b.agi >= 0 && b.agi <= 1, 'la agilidad está acotada a [0, 1]');
});

test('la habilidad depende del estilo del núcleo', () => {
  assert.equal(habilidad(crearBey('A', combo([0, 1, 1, 1]))), 'EMBESTIDA');
  assert.equal(habilidad(crearBey('D', combo([1, 0, 0, 0]))), 'ESCUDO');
  assert.equal(habilidad(crearBey('R', combo([2, 0, 0, 0]))), 'RENACER');
});

test('la habilidad solo está disponible con el espíritu al 100 % y girando', () => {
  const b = crearBey('X', combo([0, 0, 0, 0]));
  lanzarB(b, 0, 0, 0, 0, 5000);
  assert.equal(habDisponible(b), false);
  b.espiritu = 100;
  assert.equal(habDisponible(b), true);
  b.estado = 'PARADA';
  assert.equal(habDisponible(b), false);
});

test('las troneras están a 90º, 210º y 330º', () => {
  usarEstadio('CLASICO');
  assert.ok(enSalida(Math.PI / 2));
  assert.ok(!enSalida(0));
});

test('usarEstadio cambia el estadio activo (binding vivo de EST)', () => {
  usarEstadio('PLANO');
  assert.equal(EST.tipo, 'PLANO');
  assert.equal(EST.k, TIPOS.PLANO.k);
  const mismo = EST;
  usarEstadio('PLANO');
  assert.equal(EST, mismo, 'si no cambia el tipo no se recrea');
  usarEstadio('CLASICO');
});
