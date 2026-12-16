import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALES } from '../../docs/js/modelo.js';
import { SILUETAS } from '../../docs/js/siluetas.js';
import { OPC, crearFX } from '../../docs/js/efectos.js';

const nombres = Object.values(ANIMALES).flatMap(Object.values);

test('cada animal de las peonzas tiene su silueta, y no sobra ninguna', () => {
  assert.deepEqual(Object.keys(SILUETAS).sort(), [...nombres].sort());
});

test('las siluetas son trazos SVG válidos dentro de su caja de 100 × 100', () => {
  for (const [n, trazos] of Object.entries(SILUETAS)) {
    assert.ok(trazos.length >= 2, n);
    for (const d of trazos) {
      assert.match(d, /^M[\d\s.\-MLQCZlaz]+$/, `${n}: ${d}`);
      // coordenadas absolutas (tras M, L, Q, C): dentro de la caja con un pequeño margen
      for (const tramo of d.matchAll(/[MLQC]([^A-Za-z]+)/g))
        for (const v of tramo[1].trim().split(/\s+/).map(Number)) assert.ok(v >= -2 && v <= 102, `${n}: ${v} fuera de la caja`);
    }
  }
});

test('el animal sale al usar la habilidad (uno por peonza) y se quita con los efectos en "no"', () => {
  const antes = OPC.nivel;
  try {
    OPC.fijar('TODOS');
    const fx = crearFX(),
      b = { nombre: 'León' };
    fx.animal(b);
    fx.animal(b); // repetir no apila dos leones
    assert.equal(fx.animales.length, 1);
    fx.update(0.5);
    assert.equal(fx.animales.length, 1);
    fx.update(0.5);
    assert.equal(fx.animales.length, 0, 'desaparece en menos de un segundo');
    OPC.fijar('NINGUNO');
    fx.animal(b);
    assert.equal(fx.animales.length, 0);
  } finally {
    OPC.fijar(antes);
  }
});
