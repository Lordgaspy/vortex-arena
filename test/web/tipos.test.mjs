import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, TIPOS_PEONZA, TIPO_PEONZA_IDS, crearBey, piezaWeb, tipoDe } from '../../docs/js/modelo.js';
import { BONUS_TIPO } from '../../docs/js/parametros.js';
import { duelo, enfrentar } from './tipos.mjs';

const piezas = p => CAT.map((c, k) => CATALOGO[c][p[k]]);

test('el tipo sale de las piezas: 3 o 4 del mismo estilo, si no Equilibrio', () => {
  assert.equal(tipoDe(piezas([0, 0, 0, 0])), 'ATAQUE');
  assert.equal(tipoDe(piezas([1, 1, 2, 1])), 'DEFENSA');
  assert.equal(tipoDe(piezas([2, 0, 2, 2])), 'RESISTENCIA');
  assert.equal(tipoDe(piezas([0, 0, 1, 1])), 'EQUILIBRIO');
});

test('el preset de cada tipo da ese tipo', () => {
  for (const t of TIPO_PEONZA_IDS) assert.equal(crearBey('T', piezas(TIPOS_PEONZA[t].preset)).tipo, t);
});

test('el bonus del tipo entra en las stats que usa la física', () => {
  const r = crearBey('R', piezas([2, 2, 2, 2]));
  const sinBonus = piezas([2, 2, 2, 2]).map(piezaWeb).reduce((s, p) => s + p.fric, 0);
  assert.ok(Math.abs(r.fric - sinBonus * BONUS_TIPO.RESISTENCIA.fric) < 1e-12);
  assert.equal(crearBey('A', piezas([0, 0, 0, 0])).empuje, BONUS_TIPO.ATAQUE.empuje);
});

test('con las piezas que monta la gente ningún tipo domina a otro (simulación con semilla)', () => {
  // Antes se pedía piedra-papel-tijera entre las peonzas de referencia, pero con piezas mezcladas
  // no se cumplía y un tipo arrasaba (ver test/web/jugabilidad.mjs). Ahora se pide equilibrio real.
  // 300 por estadio: con 60 la matriz dependía de un puñado de combates entre tipos puros y bailaba
  // ±20 puntos con la semilla (lo destapó el ajuste de finales, test/web/finales.mjs).
  const { gana } = enfrentar(300, 3);
  for (const a of TIPO_PEONZA_IDS)
    for (const b of TIPO_PEONZA_IDS)
      if (a !== b) assert.ok(gana(a, b) < 0.7, `${a} gana demasiado a ${b}: ${(100 * gana(a, b)).toFixed(0)} %`);
  const ataque = TIPO_PEONZA_IDS.filter(b => b !== 'ATAQUE').map(b => duelo('ATAQUE', b, 10).expulsiones);
  assert.ok(Math.max(...ataque) > 0.05, 'el Ataque consigue expulsiones');
});

test('con piezas al azar ningún final desaparece', () => {
  const { finales } = enfrentar(30, 3);
  for (const k of ['DESGASTE', 'EXPULSION', 'ESTALLIDO']) assert.ok(finales[k] > 0, `nunca hay ${k}`);
});
