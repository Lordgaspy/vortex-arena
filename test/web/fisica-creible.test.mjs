/**
 * Paso 2 (Issue #3): física más creíble. Conservación del momento, restitución configurable,
 * transferencia según masa y velocidad, borde cóncavo, inercia, un final natural de cada tipo y
 * la simulación IA contra IA sin finales imposibles ni combates eternos.
 */
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, crearBey, lanzarB, usarEstadio, EST, enJuego } from '../../docs/js/modelo.js';
import { F } from '../../docs/js/parametros.js';
import { colisionar, inercia, labio, pasoFisica, restitucion } from '../../docs/js/fisica.js';
import { sembrarAzar } from './azar.mjs';
import { simular } from './simulacion.mjs';
import { crearIA } from '../../docs/js/ia.js';

const DT = 1 / 60;
const QUIETO = [0, 0];
/**
 * Peonza de prueba sin contrapesos de tipo (Issue #38): el Anclaje de la Defensa rompe la
 * conservación del momento a propósito, como el Escudo. Aquí se comprueban las leyes de la física
 * base; los contrapesos tienen sus propios tests en tipos.test.mjs.
 */
const bey = (idx = [1, 1, 1, 1]) => Object.assign(crearBey('T', CAT.map((c, i) => CATALOGO[c][idx[i]])), { ancla: 0, roce: 0 });
const momento = (...bs) => bs.reduce(([px, py], b) => [px + b.masa * b.vx, py + b.masa * b.vy], [0, 0]);
/** Deja a 0 el enfriamiento global entre choques con un paso largo sin contacto. */
function enfriar() {
  const a = bey(),
    b = bey();
  lanzarB(a, -200, 0, 0, 0, 0);
  lanzarB(b, 200, 0, 0, 0, 0);
  pasoFisica(1, a, QUIETO, b, QUIETO);
}
/** Velocidad relativa normal tras un choque frontal sin giro (sin clash) a velocidad v. */
function rebote(v) {
  enfriar();
  const a = bey(),
    b = bey();
  lanzarB(a, -a.radio + 0.5, 0, v / 2, 0, 0);
  lanzarB(b, b.radio - 0.5, 0, -v / 2, 0, 0);
  colisionar(a, b, []);
  return b.vx - a.vx;
}

let restaurar;
beforeEach(() => {
  restaurar = sembrarAzar(11);
  usarEstadio('CLASICO');
  enfriar();
});
afterEach(() => restaurar());

test('un choque entre peonzas conserva el momento lineal (masas distintas, con giro y ángulo)', () => {
  const combos = [
    [[0, 0, 0, 0], [1, 1, 1, 1]],
    [[2, 2, 2, 2], [0, 1, 0, 1]],
    [[1, 0, 2, 0], [2, 1, 0, 2]],
  ];
  for (const [ia, ib] of combos)
    for (let k = 0; k < 20; k++) {
      enfriar();
      const a = bey(ia),
        b = bey(ib);
      const ang = Math.random() * 2 * Math.PI,
        d = (a.radio + b.radio) * (0.6 + 0.35 * Math.random());
      lanzarB(a, 0, 0, Math.random() * 600 - 300, Math.random() * 600 - 300, Math.random() * 6000);
      lanzarB(b, Math.cos(ang) * d, Math.sin(ang) * d, Math.random() * 600 - 300, Math.random() * 600 - 300, Math.random() * 6000);
      const [px0, py0] = momento(a, b);
      const ev = [];
      colisionar(a, b, ev);
      assert.ok(ev.some(e => e.t === 'CHOQUE'));
      const [px1, py1] = momento(a, b);
      assert.ok(Math.abs(px1 - px0) < 1e-6 && Math.abs(py1 - py0) < 1e-6, `momento (${px0}, ${py0}) → (${px1}, ${py1})`);
    }
});

test('la restitución es configurable y baja con la velocidad del golpe', () => {
  // Sin giro no hay clash: lo que queda es el rebote puro, -v' / v = e(v).
  for (const v of [60, 300, 900]) {
    const e = rebote(v) / v;
    assert.ok(Math.abs(e - restitucion(v, F.REST, F.REST_MIN, F.V_REST)) < 1e-9, `v=${v}: e=${e}`);
  }
  assert.ok(rebote(60) / 60 > rebote(900) / 900, 'un golpe rápido rebota proporcionalmente menos');
  const guardado = F.REST;
  try {
    F.REST = 1;
    F.REST_MIN = 1;
    assert.ok(Math.abs(rebote(300) - 300) < 1e-9, 'con restitución 1 el choque es elástico');
  } finally {
    F.REST = guardado;
    F.REST_MIN = 0.45;
  }
});

test('transferencia según masa: la peonza ligera sale despedida más que la pesada', () => {
  const ligera = bey([0, 0, 0, 2]), // la combinación más ligera del garaje
    pesada = bey([1, 1, 1, 1]);
  assert.ok(pesada.masa > ligera.masa + 10);
  lanzarB(ligera, -ligera.radio + 0.5, 0, 150, 0, 5000);
  lanzarB(pesada, pesada.radio - 0.5, 0, -150, 0, 5000);
  colisionar(ligera, pesada, []);
  // Conservación del momento: el cambio de velocidad va en proporción inversa a la masa
  const ratio = Math.abs(ligera.vx - 150) / Math.abs(pesada.vx + 150);
  assert.ok(ratio > 1.15, `la ligera debería salir bastante más despedida (${ratio.toFixed(2)})`);
  assert.ok(Math.abs(ratio - pesada.masa / ligera.masa) < 0.02);
});

test('transferencia según velocidad relativa: un choque rápido empuja más que un roce', () => {
  const dv = v => {
    enfriar();
    const a = bey(),
      b = bey();
    lanzarB(a, -a.radio + 0.5, 0, v, 0, 5000);
    lanzarB(b, b.radio - 0.5, 0, 0, 0, 5000);
    colisionar(a, b, []);
    return b.vx;
  };
  const roce = dv(0),
    lento = dv(100),
    rapido = dv(400);
  assert.ok(roce > 0, 'incluso sin acercarse, el roce de los bordes girando separa');
  assert.ok(roce < lento && lento < rapido);
});

test('borde cóncavo: el labio empuja hacia dentro más que el cuenco, salvo en las troneras', () => {
  const r0 = EST.radio * F.LABIO;
  assert.equal(labio(r0 - 1, 0), 0, 'dentro del cuenco no hay labio');
  assert.ok(labio(EST.radio - 10, 0) > labio(r0 + 20, 0), 'cuanto más arriba, más pendiente');
  assert.ok(labio(EST.radio - 10, 0) > EST.k * EST.radio, 'cerca de la pared el labio pesa más que el cuenco');
  assert.equal(labio(EST.radio - 10, Math.PI / 2), 0, 'la tronera de 90º es una rampa de salida');
  // Una peonza que sube despacio hacia la pared (sin tronera) se frena en el labio y no la toca.
  const a = bey(),
    b = bey();
  lanzarB(a, r0, 0, 260, 0, 5000);
  lanzarB(b, -200, 0, 0, 0, 5000);
  let maxR = 0;
  for (let i = 0; i < 60; i++) {
    const ev = pasoFisica(DT, a, QUIETO, b, QUIETO);
    assert.ok(!ev.some(e => e.t === 'PARED'), 'no debería golpear la pared');
    maxR = Math.max(maxR, Math.hypot(a.x, a.y));
  }
  assert.ok(maxR < EST.radio - a.radio, `llegó a r=${maxR}`);
});

test('inercia: la misma peonza con más masa pierde el giro más despacio', () => {
  const a = bey(),
    b = bey();
  b.masa *= 1.5;
  assert.ok(inercia(b) > inercia(a));
  lanzarB(a, -150, 0, 0, 0, 5000);
  lanzarB(b, 150, 0, 0, 0, 5000);
  for (let i = 0; i < 300; i++) pasoFisica(DT, a, QUIETO, b, QUIETO);
  assert.ok(b.rpm > a.rpm);
});

test('arrastre: moverse rápido con punta de fricción alta gasta más giro que estar quieta', () => {
  const a = bey([0, 0, 0, 0]),
    b = bey([0, 0, 0, 0]);
  lanzarB(a, 0, -60, 0, 0, 5000);
  lanzarB(b, 0, 60, 0, 0, 5000);
  b.vx = 400;
  const ra = a.rpm,
    rb = b.rpm;
  pasoFisica(DT, a, QUIETO, b, QUIETO);
  assert.ok(rb - b.rpm > ra - a.rpm);
});

// ---- Un final natural de cada tipo, sin forzar la integridad ni las RPM

test('final DESGASTE: una peonza sola acaba parándose en un tiempo razonable', () => {
  const a = bey([2, 2, 2, 2]),
    b = bey();
  lanzarB(a, 0, 0, 0, 0, 6000);
  lanzarB(b, 300, 300, 0, 0, 0); // fuera del estadio y quieta: no molesta
  b.estado = 'FUERA';
  let t = 0;
  while (enJuego(a) && t < 300) {
    pasoFisica(DT, a, QUIETO, b, QUIETO);
    t += DT;
  }
  assert.equal(a.estado, 'PARADA');
  assert.equal(a.rpm, 0);
  assert.ok(t > 20 && t < 120, `se paró en ${t.toFixed(1)} s`);
});

test('final EXPULSIÓN: un golpe fuerte junto a una tronera saca a la peonza', () => {
  const ang = Math.PI / 2,
    v = bey(),
    at = bey([0, 0, 0, 0]);
  const r = EST.radio * 0.8;
  lanzarB(v, Math.cos(ang) * r, Math.sin(ang) * r, 0, 0, 5000);
  lanzarB(at, 0, r - v.radio - at.radio - 4, 0, 700, 6000);
  const evs = [];
  for (let i = 0; i < 90 && v.estado === 'GIRANDO'; i++) evs.push(...pasoFisica(DT, at, QUIETO, v, QUIETO));
  assert.ok(evs.some(e => e.t === 'CHOQUE'));
  assert.equal(v.estado, 'FUERA');
  assert.ok(evs.some(e => e.t === 'EXPULSION'));
});

test('final ESTALLIDO: un atacante que embiste una y otra vez rompe la integridad', () => {
  usarEstadio('PROFUNDO'); // mucha pendiente: los golpes no acaban en expulsión
  const at = bey([0, 0, 0, 0]),
    v = bey([2, 2, 2, 2]),
    ia = crearIA({ dificultad: 'DIFICIL' }); // persecución guiada: apuntar sin más pasa de largo
  lanzarB(at, -150, 0, 0, 0, 6000);
  lanzarB(v, 0, 0, 0, 0, 6000);
  let t = 0,
    choques = 0,
    estallido = false;
  while (enJuego(at) && enJuego(v) && t < 60) {
    for (const e of pasoFisica(DT, at, ia.ir(at, v.x, v.y, 1), v, QUIETO)) {
      if (e.t === 'CHOQUE') choques++;
      if (e.t === 'ESTALLIDO' && e.origen === v) estallido = true;
    }
    t += DT;
  }
  assert.equal(v.estado, 'ESTALLADA', `estado ${v.estado} tras ${t.toFixed(1)} s y ${choques} choques`);
  assert.ok(estallido);
  assert.ok(choques >= 3, `estalló con solo ${choques} choques`);
});

test('IA contra IA: sin finales imposibles ni combates eternos, y aparecen los tres finales', () => {
  const total = { DESGASTE: 0, EXPULSION: 0, ESTALLIDO: 0 };
  for (const e of ['CLASICO', 'PLANO', 'PROFUNDO']) {
    const r = simular(150, e, 5);
    assert.deepEqual(r.anomalias, [], `${e}: estados imposibles`);
    assert.equal(r.eternos, 0, `${e}: combates de más de 180 s`);
    assert.ok(r.durMedia > 10 && r.durMedia < 60, `${e}: duración media ${r.durMedia}`);
    for (const k of Object.keys(total)) total[k] += r.finales[k];
  }
  for (const [k, n] of Object.entries(total)) assert.ok(n > 0, `nunca hay ${k}`);
});
