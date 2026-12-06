import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lanzarB, usarEstadio } from '../../docs/js/modelo.js';
import { IA, ESTRAT } from '../../docs/js/ia.js';
import { sembrarAzar } from './azar.mjs';

test('la inclinación de la IA nunca supera módulo 1 en ninguna estrategia', () => {
  const restaurar = sembrarAzar(3);
  usarEstadio('CLASICO');
  for (const estr of Object.keys(ESTRAT)) {
    const yo = IA.generarRival({ nombre: 'IA', estr, dif: 1, p: [0, 1, 2, 0] });
    const rv = IA.generarRival({ nombre: 'Rival', estr: 'ATAQUE', dif: 1, p: [1, 1, 1, 1] });
    for (let k = 0; k < 200; k++) {
      lanzarB(yo, Math.random() * 600 - 300, Math.random() * 600 - 300, 0, 0, 1000 + Math.random() * 5000);
      lanzarB(rv, Math.random() * 600 - 300, Math.random() * 600 - 300, 0, 0, 1000 + Math.random() * 5000);
      IA.t = 0;
      const [ix, iy] = IA.inclinacion(yo, rv, 1 / 60);
      assert.ok(Math.hypot(ix, iy) <= 1 + 1e-9, `${estr}: |(${ix}, ${iy})| > 1`);
    }
  }
  restaurar();
});

test('sin espíritu la IA no pide la habilidad', () => {
  const yo = IA.generarRival({ nombre: 'IA', estr: 'ATAQUE', dif: 1, p: [0, 0, 0, 0] });
  const rv = IA.generarRival({ nombre: 'R', estr: 'ATAQUE', dif: 1, p: [0, 0, 0, 0] });
  lanzarB(yo, 0, 0, 0, 0, 5000);
  lanzarB(rv, 50, 0, 0, 0, 5000);
  assert.equal(IA.quiereEspecial(yo, rv, 1), false);
});

test('el lanzamiento de la IA da potencia en (0, 1] y ángulo en [-1, 1]', () => {
  const restaurar = sembrarAzar(9);
  for (const estr of Object.keys(ESTRAT)) {
    IA.estr = estr;
    for (let i = 0; i < 50; i++) {
      const [pot, ang] = IA.lanzamiento();
      assert.ok(pot > 0 && pot <= 1);
      assert.ok(ang >= -1 && ang <= 1);
    }
  }
  restaurar();
});
