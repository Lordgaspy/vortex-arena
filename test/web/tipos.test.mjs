import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, TIPOS_PEONZA, TIPO_PEONZA_IDS, crearBey, piezaWeb, tipoDe } from '../../docs/js/modelo.js';
import { BONUS_TIPO } from '../../docs/js/parametros.js';
import { duelo, enfrentar } from './tipos.mjs';
import { ciclo } from './jugabilidad.mjs';
import { colisionar, reiniciarFisica } from '../../docs/js/fisica.js';

const piezas = p => CAT.map((c, k) => CATALOGO[c][p[k]]);
/** La matriz de ciclo() se calcula una vez (unos 7 s) y la usan dos tests. */
let cacheCiclo = null;
const matrizCiclo = () => (cacheCiclo ??= ciclo(600, 3));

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
  // Con enfrentar() (piezas al azar para los dos) casi todos los combates son Equilibrio contra
  // Equilibrio y los cruces entre tipos puros eran un puñado: la matriz bailaba ±15-20 puntos con la
  // semilla. ciclo() juega 600 combates por pareja de tipos con piezas de cada tipo.
  const { gana } = matrizCiclo();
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

test('ciclo de tipos: Ataque > Resistencia > Defensa > Ataque, cada uno gana el 55-65 % a su presa (Issue #38)', () => {
  // 600 combates por pareja de tipos con piezas al azar de cada tipo y semilla fija (unos 7 s).
  // Con otras semillas los cruces bailan ±3 puntos; la medición grande está en el PR de la Issue #38.
  const { gana } = matrizCiclo();
  for (const [a, b] of [
    ['ATAQUE', 'RESISTENCIA'],
    ['RESISTENCIA', 'DEFENSA'],
    ['DEFENSA', 'ATAQUE'],
  ]) {
    const g = gana(a, b);
    assert.ok(g >= 0.55 && g <= 0.65, `${a} gana a ${b} el ${(100 * g).toFixed(0)} % (objetivo 55-65 %)`);
  }
});

test('el Equilibrio no tiene puntos débiles: gana el 42-58 % a cada tipo', () => {
  // Fuera del ciclo y con 54 de las 81 combinaciones: antes perdía el 63 % contra el Ataque.
  const { gana } = matrizCiclo();
  for (const t of ['ATAQUE', 'DEFENSA', 'RESISTENCIA']) {
    const g = gana('EQUILIBRIO', t);
    assert.ok(g >= 0.42 && g <= 0.58, `Equilibrio gana a ${t} el ${(100 * g).toFixed(0)} %`);
  }
});

/** Choque frontal entre dos peonzas que se acercan a `v` px/s cada una (sin cooldown ni críticos). */
function frontal(pa, pb, v) {
  reiniciarFisica();
  const a = crearBey('A', piezas(pa)),
    b = crearBey('B', piezas(pb));
  for (const [x, s] of [[a, -1], [b, 1]]) Object.assign(x, { x: s * (x.radio - 1), y: 0, vx: -s * v, vy: 0, rpm: 5000, rpmMax: 5000 });
  const azar = Math.random;
  Math.random = () => 0.99; // sin crítico
  try {
    colisionar(a, b, []);
  } finally {
    Math.random = azar;
  }
  return [a, b];
}

test('Anclaje: la Defensa recibe menos retroceso que la misma peonza sin anclaje', () => {
  const [, def] = frontal([0, 0, 0, 0], TIPOS_PEONZA.DEFENSA.preset, 300);
  const [, sinAncla] = (() => {
    const viejo = BONUS_TIPO.DEFENSA.ancla;
    BONUS_TIPO.DEFENSA.ancla = 0;
    try {
      return frontal([0, 0, 0, 0], TIPOS_PEONZA.DEFENSA.preset, 300);
    } finally {
      BONUS_TIPO.DEFENSA.ancla = viejo;
    }
  })();
  // Antes del choque iba a -300 px/s; el retroceso es lo que cambia su velocidad
  const ret = x => x.vx + 300;
  assert.ok(Math.abs(ret(def) - (1 - BONUS_TIPO.DEFENSA.ancla) * ret(sinAncla)) < 1e-9);
  assert.equal(def.integridad, sinAncla.integridad, 'el anclaje no cambia el daño');
});

test('Roce: la Resistencia recibe menos daño en un roce lento, pero no en un golpe rápido', () => {
  const res = TIPOS_PEONZA.RESISTENCIA.preset,
    def = TIPOS_PEONZA.DEFENSA.preset;
  const conYSin = v => {
    const [, r1] = frontal(def, res, v);
    const viejo = BONUS_TIPO.RESISTENCIA.roce;
    BONUS_TIPO.RESISTENCIA.roce = 0;
    try {
      const [, r0] = frontal(def, res, v);
      return [100 - r1.integridad, 100 - r0.integridad];
    } finally {
      BONUS_TIPO.RESISTENCIA.roce = viejo;
    }
  };
  const [lento, lentoSin] = conYSin(20);
  assert.ok(lentoSin > 0 && Math.abs(lento - (1 - BONUS_TIPO.RESISTENCIA.roce) * lentoSin) < 1e-9, `roce lento: ${lento} frente a ${lentoSin}`);
  const [rapido, rapidoSin] = conYSin(200);
  assert.equal(rapido, rapidoSin, 'un golpe rápido hace el daño completo');
});
