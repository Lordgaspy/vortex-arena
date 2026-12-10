import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, crearBey, lanzarB, usarEstadio } from '../../docs/js/modelo.js';
import { PATRONES, T_MIN_OBSERVACION, crearObservador } from '../../docs/js/patrones.js';
import { crearIA } from '../../docs/js/ia.js';
import { crearAzar } from '../../docs/js/azar.js';
import { conVsSin } from './patrones.mjs';

const bey = () => crearBey('T', CAT.map(c => CATALOGO[c][1]));
const DT = 1 / 60;

/** Observa `segundos` con el rival colocado por `mover(rv, t)` y devuelve el observador. */
function observar(segundos, mover, obs = crearObservador()) {
  const yo = bey(),
    rv = bey();
  lanzarB(yo, 0, 0, 0, 0, 5000);
  for (let t = 0; t < segundos; t += DT) {
    mover(rv, t);
    obs.observar(yo, rv, DT);
  }
  return obs;
}
const quieto = rv => lanzarB(rv, 30, 20, 10, 0, 5000);
// Carga desde 200 px a 400 px/s durante medio segundo de cada segundo; el resto, lejos
const carga = (rv, t) => (t % 1 < 0.5 ? lanzarB(rv, 200, 0, -400, 0, 5000) : lanzarB(rv, 250, 150, 0, 0, 5000));
const vaga = rv => lanzarB(rv, 220, 120, 0, 200, 5000);

test('patrones: reconoce a quien espera quieto en el centro y a quien carga a menudo', () => {
  assert.equal(observar(8, quieto).estilo, 'CAMPERO');
  assert.equal(observar(8, carga).estilo, 'AGRESIVO');
  assert.equal(observar(8, vaga).estilo, null, 'moverse lejos sin cargar no es ningún patrón');
});

test('patrones: si soy yo quien carga contra un rival quieto, el rival no es agresivo', () => {
  const yo = bey(),
    rv = bey(),
    obs = crearObservador();
  for (let t = 0; t < 10; t += DT) {
    // Yo embisto desde 200 px a 400 px/s; el rival no se mueve
    lanzarB(yo, t % 1 < 0.5 ? 200 : 250, 0, -400, 0, 5000);
    lanzarB(rv, 0, 0, 0, 0, 5000);
    obs.observar(yo, rv, DT);
  }
  assert.ok(obs.rasgos.carga < 0.05, `carga ${obs.rasgos.carga}`);
  assert.notEqual(obs.estilo, 'AGRESIVO');
});

test('patrones: no etiqueta antes del tiempo mínimo de observación', () => {
  assert.equal(observar(T_MIN_OBSERVACION - 0.2, quieto).estilo, null);
});

test('patrones: histéresis, entre `sale` y `entra` se mantiene el que había', () => {
  const p = PATRONES.CAMPERO,
    entre = (p.entra + p.sale) / 2,
    ya = crearObservador(),
    nuevo = crearObservador();
  for (const o of [ya, nuevo]) {
    o.t = 10;
    o.rasgos.centro = entre;
  }
  ya.estilo = 'CAMPERO';
  ya.clasificar();
  nuevo.clasificar();
  assert.equal(ya.estilo, 'CAMPERO', 'no se olvida por bajar un poco');
  assert.equal(nuevo.estilo, null, 'pero tampoco se reconoce sin pasar de `entra`');
  // Y si deja de esperar en el centro un buen rato, se olvida
  observar(10, vaga, ya);
  assert.equal(ya.estilo, null);
});

test('patrones: los rasgos son medias entre 0 y 1 y reiniciar los borra', () => {
  const obs = observar(20, carga);
  for (const v of Object.values(obs.rasgos)) assert.ok(v >= 0 && v <= 1);
  obs.reiniciar();
  assert.deepEqual(obs.rasgos, { carga: 0, centro: 0 });
  assert.equal(obs.estilo, null);
});

test('contraataque: ante un campero, con más giro, Difícil espera aunque su presión diga atacar', () => {
  usarEstadio('CLASICO');
  const decide = patron => {
    const ia = crearIA({ dificultad: 'DIFICIL', estr: 'ATAQUE', azar: crearAzar(1) }),
      yo = bey(),
      rv = bey();
    lanzarB(yo, -150, 0, 0, 0, 5500);
    lanzarB(rv, 20, 0, 0, 0, 5000);
    rv.integridad = 40; // la carrera al estallido me favorece: la presión dice atacar
    ia.tEstado = 1;
    if (patron) ia.obs.estilo = patron;
    ia.decidir(yo, rv);
    return ia;
  };
  assert.equal(decide(null).estado, 'ATACAR');
  const ia = decide('CAMPERO');
  assert.equal(ia.estado, 'AGUANTAR');
  assert.ok(ia.razon.traza.some(t => t.regla.id === 'contra_campero'));
  // Sin patrones (o en Fácil, que no tiene la regla) el patrón no cuenta
  const sin = crearIA({ dificultad: 'DIFICIL', estr: 'ATAQUE', patrones: false });
  sin.obs.estilo = 'CAMPERO';
  assert.equal(sin.percibir(bey(), bey()).patron, undefined);
});

test('los patrones no empeoran a Difícil ni a Normal contra sí mismas sin patrones', () => {
  for (const d of ['NORMAL', 'DIFICIL']) assert.ok(conVsSin(d, { n: 15 }) >= 0.5, d);
});

import { explicarDecision } from '../../docs/js/ia.js';

test('explicar IA: dice qué regla decidió, por qué, la cadena, los hechos y el patrón', () => {
  usarEstadio('CLASICO');
  const ia = crearIA({ dificultad: 'DIFICIL', estr: 'RESISTENCIA', azar: crearAzar(1) }),
    yo = bey(),
    rv = bey();
  assert.deepEqual(explicarDecision(ia), [], 'sin decisión aún, nada que explicar');
  lanzarB(yo, 0, 0, 0, 0, 5500);
  lanzarB(rv, 120, 0, -400, 0, 5500);
  ia.tEstado = 1;
  ia.decidir(yo, rv);
  const [primera, ...resto] = explicarDecision(ia);
  assert.match(primera, /^IA Difícil: ESQUIVAR {2}← {2}regla «esquivar»: /);
  assert.ok(resto.some(l => l === 'Reglas disparadas: peligro_de_choque → esquivar → estado_asentado → cambiar'), resto.join('\n'));
  assert.ok(resto.some(l => l.startsWith('Hechos: ') && l.includes('amenaza')));
  assert.ok(resto.some(l => l.startsWith('Patrón del rival: ninguno')));
});

test('explicar IA: avisa cuando la histéresis retiene el estado', () => {
  usarEstadio('CLASICO');
  const ia = crearIA({ dificultad: 'DIFICIL', estr: 'EQUILIBRADA', azar: crearAzar(1) }),
    yo = bey(),
    rv = bey();
  lanzarB(yo, 0, 0, 0, 0, 2000);
  lanzarB(rv, 150, 0, 0, 0, 5500);
  ia.tEstado = 0; // acaba de entrar en AGUANTAR y querría ATACAR
  ia.decidir(yo, rv);
  assert.equal(ia.estado, 'AGUANTAR');
  assert.ok(explicarDecision(ia).some(l => l.startsWith('Quería ATACAR, pero la histéresis')));
});
