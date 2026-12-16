import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, crearBey, lanzarB, usarEstadio, EST } from '../../docs/js/modelo.js';
import { pasoFisica, activarEspecial } from '../../docs/js/fisica.js';
import { sembrarAzar } from './azar.mjs';

const DT = 1 / 60;
const QUIETO = [0, 0];
const bey = (idx = [1, 1, 1, 1]) => crearBey('T', CAT.map((c, i) => CATALOGO[c][idx[i]]));
let restaurar;
beforeEach(() => {
  restaurar = sembrarAzar(7);
  usarEstadio('CLASICO');
  // La física guarda un enfriamiento entre choques: un paso largo sin contacto lo deja a 0.
  const a = bey(), b = bey();
  lanzarB(a, -200, 0, 0, 0, 0);
  lanzarB(b, 200, 0, 0, 0, 0);
  pasoFisica(1, a, QUIETO, b, QUIETO);
});
afterEach(() => restaurar());

test('dos peonzas solapadas se separan y generan un CHOQUE', () => {
  const a = bey(), b = bey();
  lanzarB(a, -5, 0, 0, 0, 5000);
  lanzarB(b, 5, 0, 0, 0, 5000);
  const ev = pasoFisica(DT, a, QUIETO, b, QUIETO);
  assert.ok(ev.some(e => e.t === 'CHOQUE'));
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) >= a.radio + b.radio - 1e-6);
});

test('un choque resta integridad y carga espíritu', () => {
  const a = bey([0, 0, 0, 0]), b = bey();
  lanzarB(a, -40, 0, 600, 0, 6000);
  lanzarB(b, 0, 0, 0, 0, 3000);
  for (let i = 0; i < 30; i++) pasoFisica(DT, a, QUIETO, b, QUIETO);
  assert.ok(b.integridad < 100);
  assert.ok(a.espiritu > 0 && b.espiritu > 0);
});

test('llegar rápido a una tronera es EXPULSIÓN', () => {
  const a = bey(), b = bey();
  const ang = Math.PI / 2; // tronera de 90º
  const r = EST.radio - a.radio - 2;
  lanzarB(a, Math.cos(ang) * r, Math.sin(ang) * r, 0, 400, 5000);
  lanzarB(b, -200, 0, 0, 0, 5000);
  let ev = [];
  for (let i = 0; i < 5 && a.estado === 'GIRANDO'; i++) ev = ev.concat(pasoFisica(DT, a, QUIETO, b, QUIETO));
  assert.equal(a.estado, 'FUERA');
  assert.ok(ev.some(e => e.t === 'EXPULSION'));
});

test('contra la pared (sin tronera) rebota y no sale', () => {
  const a = bey(), b = bey();
  const r = EST.radio - a.radio - 2;
  lanzarB(a, r, 0, 400, 0, 5000); // 0º: no hay tronera
  lanzarB(b, -200, 0, 0, 0, 5000);
  for (let i = 0; i < 10; i++) pasoFisica(DT, a, QUIETO, b, QUIETO);
  assert.equal(a.estado, 'GIRANDO');
  assert.ok(Math.hypot(a.x, a.y) <= EST.radio - a.radio + 1e-6);
});

test('integridad a 0: ESTALLADA con evento ESTALLIDO', () => {
  const a = bey(), b = bey();
  lanzarB(a, -200, 0, 0, 0, 5000);
  lanzarB(b, 200, 0, 0, 0, 5000);
  a.integridad = 0;
  const ev = pasoFisica(DT, a, QUIETO, b, QUIETO);
  assert.equal(a.estado, 'ESTALLADA');
  assert.ok(ev.some(e => e.t === 'ESTALLIDO' && e.origen === a));
});

test('sin RPM la peonza se para (DESGASTE)', () => {
  const a = bey(), b = bey();
  lanzarB(a, -200, 0, 0, 0, 5000);
  lanzarB(b, 200, 0, 0, 0, 5000);
  a.rpm = 0.1; // le quedan menos RPM de las que pierde en un paso
  pasoFisica(DT, a, QUIETO, b, QUIETO);
  assert.equal(a.estado, 'PARADA');
});

test('el escudo anula el daño a la integridad', () => {
  const a = bey([0, 0, 0, 0]), d = bey([1, 1, 1, 1]); // d tiene núcleo de defensa → ESCUDO
  lanzarB(a, -40, 0, 600, 0, 6000);
  lanzarB(d, 0, 0, 0, 0, 3000);
  d.espiritu = 100;
  assert.ok(activarEspecial(d, a));
  for (let i = 0; i < 20; i++) pasoFisica(DT, a, QUIETO, d, QUIETO);
  assert.equal(d.integridad, 100);
});

test('Renacer recupera RPM y solo se usa una vez por ronda', () => {
  const r = bey([2, 2, 2, 2]), x = bey();
  lanzarB(r, 0, 0, 0, 0, 6000);
  lanzarB(x, 200, 0, 0, 0, 5000);
  r.rpm = 1000;
  r.espiritu = 100;
  assert.ok(activarEspecial(r, x));
  assert.equal(r.rpm, 1000 + 6000 * 0.25);
  r.espiritu = 100;
  assert.equal(activarEspecial(r, x), false);
});

test('el choque sale de la peonza que embiste (color de las chispas), no siempre de la A', async () => {
  const { colisionar, reiniciarFisica } = await import('../../docs/js/fisica.js');
  const { CAT, CATALOGO, crearBey } = await import('../../docs/js/modelo.js');
  const bey = () => crearBey('t', CAT.map(c => CATALOGO[c][0]));
  for (const [va, vb, quien] of [
    [300, 0, 'a'],
    [0, -300, 'b'],
  ]) {
    reiniciarFisica();
    const a = bey(),
      b = bey();
    Object.assign(a, { x: -20, y: 0, vx: va, vy: 0, rpm: 5000 });
    Object.assign(b, { x: 20, y: 0, vx: vb, vy: 0, rpm: 5000 });
    const ev = [];
    colisionar(a, b, ev);
    assert.equal(ev[0].origen, quien === 'a' ? a : b);
  }
});
