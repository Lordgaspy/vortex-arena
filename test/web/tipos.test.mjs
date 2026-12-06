import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, TIPOS_PEONZA, TIPO_PEONZA_IDS, crearBey, tipoDe } from '../../docs/js/modelo.js';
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
  const sinBonus = piezas([2, 2, 2, 2]).reduce((s, p) => s + p.fric, 0);
  assert.ok(Math.abs(r.fric - sinBonus * BONUS_TIPO.RESISTENCIA.fric) < 1e-12);
  assert.equal(crearBey('A', piezas([0, 0, 0, 0])).empuje, BONUS_TIPO.ATAQUE.empuje);
});

test('piedra, papel, tijera: cada tipo gana en su caso favorable (simulación con semilla)', () => {
  const caso = (a, b) => {
    const r = duelo(a, b, 10);
    assert.ok(r.victorias > 0.55, `${a} debería ganar a ${b}: ${(100 * r.victorias).toFixed(0)} %`);
    return r.expulsiones;
  };
  const exp = [caso('ATAQUE', 'RESISTENCIA'), caso('RESISTENCIA', 'DEFENSA'), caso('DEFENSA', 'ATAQUE')];
  assert.ok(Math.max(...exp) > 0.05, 'el Ataque consigue expulsiones');
});

test('con piezas al azar ningún final desaparece', () => {
  const { finales } = enfrentar(30, 3);
  for (const k of ['DESGASTE', 'EXPULSION', 'ESTALLIDO']) assert.ok(finales[k] > 0, `nunca hay ${k}`);
});
