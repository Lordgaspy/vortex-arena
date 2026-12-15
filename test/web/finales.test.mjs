/**
 * Reparto de finales y determinismo (ajuste de finales). Medido con test/web/finales.mjs: IA contra
 * IA con semillas fijas, las 9 parejas de dificultad en los 3 estadios.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EST, TIPO_IDS, crearBey, CAT, CATALOGO, usarEstadio } from '../../docs/js/modelo.js';
import { desempatar } from '../../docs/js/fisica.js';
import { combateIA } from '../../docs/js/iaVsIa.js';
import { PAREJAS, medir, resumir } from './finales.mjs';

/**
 * 100 combates por pareja y estadio (2.700 en total, unos 10 s). Cada pareja y estadio usa su propio
 * bloque de semillas: con las mismas semillas en las 9 parejas, las piezas al azar se repetían y la
 * muestra equivalía a solo 100 peonzas por estadio (el Desgaste bailaba ±4 puntos según el bloque).
 */
const N = 100,
  SEMILLA = 1000;

function repartoPorEstadio() {
  const out = {};
  for (const [ie, e] of TIPO_IDS.entries()) {
    const t = { desgaste: 0, expulsion: 0, estallido: 0, empate: 0, dur: 0 };
    for (const [ip, par] of PAREJAS.entries()) {
      const r = medir(N, e, par, SEMILLA + 1000 * (ip + PAREJAS.length * ie));
      usarEstadio(e);
      const s = resumir(r, EST.velExp);
      for (const k of Object.keys(t)) t[k] += s[k] / PAREJAS.length;
    }
    out[e] = t;
  }
  return out;
}

test('el reparto de finales queda en el rango objetivo (semillas fijas)', () => {
  const por = repartoPorEstadio();
  const media = k => TIPO_IDS.reduce((s, e) => s + por[e][k], 0) / TIPO_IDS.length;
  const fmt = JSON.stringify(por, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v));
  // Objetivo de la media de los tres estadios: Desgaste 45-55 %, Expulsión 25-35 %, Estallido 15-25 %
  assert.ok(media('desgaste') >= 45 && media('desgaste') <= 55, `Desgaste ${media('desgaste').toFixed(1)} % · ${fmt}`);
  assert.ok(media('expulsion') >= 25 && media('expulsion') <= 35, `Expulsión ${media('expulsion').toFixed(1)} % · ${fmt}`);
  assert.ok(media('estallido') >= 15 && media('estallido') <= 25, `Estallido ${media('estallido').toFixed(1)} % · ${fmt}`);
  // Cada estadio, con margen (cada uno tiene su carácter y 60 combates por pareja son ruidosos)
  for (const e of TIPO_IDS) {
    const s = por[e];
    assert.ok(s.desgaste >= 40 && s.desgaste <= 60, `${e}: Desgaste ${s.desgaste.toFixed(1)} %`);
    assert.ok(s.expulsion >= 18 && s.expulsion <= 38, `${e}: Expulsión ${s.expulsion.toFixed(1)} %`);
    assert.ok(s.estallido >= 12 && s.estallido <= 30, `${e}: Estallido ${s.estallido.toFixed(1)} %`);
    assert.ok(s.empate < 3, `${e}: Empate ${s.empate.toFixed(1)} % (el desempate debería dejarlo casi en 0)`);
    // Antes del ajuste duraban 19-22 s de media: que no se vuelvan relámpagos
    assert.ok(s.dur > 15, `${e}: duración media ${s.dur.toFixed(1)} s`);
  }
});

test('la misma semilla da exactamente el mismo combate (determinismo)', () => {
  for (const estadio of TIPO_IDS)
    for (const [da, db] of PAREJAS)
      for (const semilla of [1, 77, 4242]) {
        const pasos = [];
        const uno = () => {
          const traza = [];
          const r = combateIA({
            semilla,
            estadio,
            a: { dificultad: da },
            b: { dificultad: db },
            alPaso: (t, a, b) => traza.push(a.x, a.y, a.rpm, a.integridad, b.x, b.y, b.rpm, b.integridad),
          });
          pasos.push(traza);
          return r;
        };
        const r1 = uno(),
          r2 = uno();
        assert.deepEqual(r2, r1, `${estadio} ${da}-${db} semilla ${semilla}`);
        // Paso a paso, no solo el final: cualquier azar sin semilla desincronizaría la traza
        assert.deepEqual(pasos[1], pasos[0], `${estadio} ${da}-${db} semilla ${semilla}: traza`);
      }
});

/** Dos peonzas de prueba que "caen" en el mismo paso con el estado indicado. */
function pareja(ea, eb, extra = {}) {
  const p = CAT.map(c => CATALOGO[c][0]);
  const a = crearBey('A', p),
    b = crearBey('B', p);
  Object.assign(a, { estado: ea, rpm: 0, integridad: 50, ...extra.a });
  Object.assign(b, { estado: eb, rpm: 0, integridad: 50, ...extra.b });
  return [a, b];
}

test('desempate: si caen las dos en el mismo paso, sigue la que está mejor', () => {
  // Parada contra estallada: sigue la parada, sin su evento de estallido
  let [a, b] = pareja('PARADA', 'ESTALLADA', { b: { integridad: 0, rpm: 900 } });
  let ev = [{ t: 'ESTALLIDO', origen: b }];
  desempatar(a, b, ev);
  assert.equal(a.estado, 'GIRANDO');
  assert.equal(b.estado, 'ESTALLADA');
  assert.ok(a.rpm >= 1 && a.integridad >= 1);
  assert.equal(ev.length, 1);
  // Las dos estalladas: sigue la que conserva más RPM y se borra su estallido
  [a, b] = pareja('ESTALLADA', 'ESTALLADA', { a: { integridad: 0, rpm: 300 }, b: { integridad: 0, rpm: 1200 } });
  ev = [
    { t: 'ESTALLIDO', origen: a },
    { t: 'ESTALLIDO', origen: b },
  ];
  desempatar(a, b, ev);
  assert.equal(b.estado, 'GIRANDO');
  assert.equal(b.integridad, 1);
  assert.equal(a.estado, 'ESTALLADA');
  assert.deepEqual(ev.map(e => e.origen), [a]);
  // Las dos paradas: sigue la que conserva más Integridad
  [a, b] = pareja('PARADA', 'PARADA', { a: { integridad: 70 }, b: { integridad: 20 } });
  desempatar(a, b, []);
  assert.deepEqual([a.estado, b.estado, a.rpm], ['GIRANDO', 'PARADA', 1]);
  // Empate exacto o las dos fuera: sigue siendo Empate
  [a, b] = pareja('PARADA', 'PARADA');
  desempatar(a, b, []);
  assert.deepEqual([a.estado, b.estado], ['PARADA', 'PARADA']);
  [a, b] = pareja('FUERA', 'FUERA');
  desempatar(a, b, []);
  assert.deepEqual([a.estado, b.estado], ['FUERA', 'FUERA']);
  // Si una sigue girando no hay nada que desempatar
  [a, b] = pareja('GIRANDO', 'ESTALLADA', { a: { rpm: 2000 } });
  desempatar(a, b, []);
  assert.deepEqual([a.estado, b.estado], ['GIRANDO', 'ESTALLADA']);
});
