import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PasoFijo, DT, MAX_FRAME } from '../../docs/js/pasoFijo.js';
import { capturar, fijarAlpha, ix, iy, iang } from '../../docs/js/render/interpolacion.js';

test('60 UPS: un segundo real son 60 pasos aunque llegue en frames de 144 Hz', () => {
  const p = new PasoFijo();
  let total = 0;
  for (let i = 0; i < 144; i++) total += p.avanzar(1 / 144);
  assert.ok(total === 59 || total === 60, `pasos: ${total}`);
});

test('un frame de menos de un paso no simula nada y deja alpha a medias', () => {
  const p = new PasoFijo();
  assert.equal(p.avanzar(DT / 2), 0);
  assert.ok(Math.abs(p.alpha - 0.5) < 1e-9);
});

test('tras un parón largo se simulan como máximo MAX_FRAME segundos', () => {
  const p = new PasoFijo();
  const pasos = p.avanzar(5);
  assert.ok(Math.abs(pasos - Math.floor(MAX_FRAME / DT + 1e-9)) <= 1);
  assert.ok(p.alpha >= 0 && p.alpha < 1);
});

test('un tiempo negativo no hace nada', () => {
  const p = new PasoFijo();
  assert.equal(p.avanzar(-1), 0);
  assert.equal(p.alpha, 0);
});

test('interpolación: con alpha 0.5 dibuja a mitad de camino', () => {
  const b = { x: 0, y: 0, ang: 0 };
  capturar([b]);
  Object.assign(b, { x: 10, y: -20, ang: 0.4 });
  fijarAlpha(0.5);
  assert.ok(Math.abs(ix(b) - 5) < 1e-9);
  assert.ok(Math.abs(iy(b) + 10) < 1e-9);
  assert.ok(Math.abs(iang(b) - 0.2) < 1e-9);
});

test('interpolación: un salto grande (nueva ronda) no se mezcla', () => {
  const b = { x: 0, y: 0, ang: 0 };
  capturar([b]);
  b.x = 300;
  fijarAlpha(0.5);
  assert.equal(ix(b), 300);
});
