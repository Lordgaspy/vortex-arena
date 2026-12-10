import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, CATALOGO, EST, crearBey, lanzarB, usarEstadio } from '../../docs/js/modelo.js';
import { DIFICULTADES, DIF_IDS, ESTRAT, IA, carrera, crearIA, presion, vidaGiro } from '../../docs/js/ia.js';
import { combateIA } from '../../docs/js/iaVsIa.js';
import { crearAzar, conSemilla } from '../../docs/js/azar.js';
import { sembrarAzar } from './azar.mjs';

const bey = (p = [1, 1, 1, 1]) => crearBey('T', CAT.map((c, k) => CATALOGO[c][p[k]]));
const DT = 1 / 60;

test('la inclinación de la IA nunca supera módulo 1 en ninguna estrategia ni dificultad', () => {
  const restaurar = sembrarAzar(3);
  usarEstadio('CLASICO');
  for (const dificultad of DIF_IDS)
    for (const estr of Object.keys(ESTRAT)) {
      const ia = crearIA({ dificultad, estr });
      const yo = bey([0, 1, 2, 0]),
        rv = bey();
      for (let k = 0; k < 200; k++) {
        lanzarB(yo, Math.random() * 600 - 300, Math.random() * 600 - 300, Math.random() * 400 - 200, 0, 1000 + Math.random() * 5000);
        lanzarB(rv, Math.random() * 600 - 300, Math.random() * 600 - 300, 0, Math.random() * 400 - 200, 1000 + Math.random() * 5000);
        ia.t = 0;
        const [ix, iy] = ia.inclinacion(yo, rv, DT);
        assert.ok(Math.hypot(ix, iy) <= 1 + 1e-9, `${dificultad}/${estr}: |(${ix}, ${iy})| > 1`);
        assert.ok(['ATACAR', 'ESQUIVAR', 'AGUANTAR'].includes(ia.estado));
      }
    }
  restaurar();
});

test('sin espíritu la IA no pide la habilidad', () => {
  const yo = IA.generarRival({ nombre: 'IA', estr: 'ATAQUE', dificultad: 'DIFICIL', p: [0, 0, 0, 0] });
  const rv = bey([0, 0, 0, 0]);
  lanzarB(yo, 0, 0, 0, 0, 5000);
  lanzarB(rv, 50, 0, 0, 0, 5000);
  assert.equal(IA.quiereEspecial(yo, rv, 1), false);
});

test('el lanzamiento da potencia en (0, 1] y ángulo en [-1, 1], con más potencia cuanto más difícil', () => {
  const restaurar = sembrarAzar(9);
  const media = {};
  for (const dificultad of DIF_IDS) {
    let s = 0;
    for (const estr of Object.keys(ESTRAT)) {
      const ia = crearIA({ dificultad, estr });
      for (let i = 0; i < 50; i++) {
        const [pot, ang] = ia.lanzamiento();
        assert.ok(pot > 0 && pot <= 1);
        assert.ok(ang >= -1 && ang <= 1);
        s += pot;
      }
    }
    media[dificultad] = s / 200;
  }
  assert.ok(media.FACIL < media.NORMAL && media.NORMAL < media.DIFICIL, JSON.stringify(media));
  restaurar();
});

test('cada IA tiene su propio estado: dos instancias no se pisan', () => {
  const a = crearIA({ dificultad: 'FACIL', estr: 'ATAQUE' }),
    b = crearIA({ dificultad: 'DIFICIL', estr: 'RESISTENCIA' });
  a.estado = 'ATACAR';
  assert.equal(b.estado, 'AGUANTAR');
  assert.equal(a.dif, DIFICULTADES.FACIL);
  assert.equal(b.dif, DIFICULTADES.DIFICIL);
});

// ---- Lectura del combate

test('vidaGiro: más RPM y menos fricción dan más vida; parada, 0', () => {
  const a = bey([2, 2, 2, 2]),
    b = bey([0, 0, 0, 0]);
  lanzarB(a, 0, 0, 0, 0, 5000);
  lanzarB(b, 0, 0, 0, 0, 5000);
  assert.ok(vidaGiro(a) > vidaGiro(b), 'la resistencia gira más tiempo que el ataque');
  const v = vidaGiro(a);
  a.rpm = 2500;
  assert.ok(vidaGiro(a) < v);
  a.estado = 'PARADA';
  assert.equal(vidaGiro(a), 0);
});

test('carrera: es simétrica y favorece a quien tiene más Integridad', () => {
  const a = bey([0, 0, 0, 0]),
    b = bey([1, 1, 1, 1]);
  assert.ok(Math.abs(carrera(a, b) + carrera(b, a)) < 1e-12);
  const antes = carrera(a, b);
  b.integridad = 30;
  assert.ok(carrera(a, b) > antes);
});

test('presión: quien gana esperando no ataca; quien va perdiendo en giro sí', () => {
  const dif = DIFICULTADES.DIFICIL,
    yo = bey(),
    rv = bey();
  lanzarB(yo, 0, 0, 0, 0, 5500);
  lanzarB(rv, 100, 0, 0, 0, 2000);
  assert.ok(presion(yo, rv, 'EQUILIBRADA', dif) < 0, 'con más giro, esperar');
  assert.ok(presion(rv, yo, 'EQUILIBRADA', dif) > 0, 'con menos giro, atacar');
  // La personalidad sigue notándose en igualdad
  lanzarB(rv, 100, 0, 0, 0, 5500);
  assert.ok(presion(yo, rv, 'ATAQUE', dif) > presion(yo, rv, 'RESISTENCIA', dif));
});

// ---- Máquina de estados

/** Coloca las dos peonzas, fuerza una decisión y devuelve el estado elegido. */
function decide(dificultad, estr, yoRpm, rvRpm, { rvPos = [150, 0], rvVel = [0, 0], tEstado = 1, rvMax = rvRpm } = {}) {
  usarEstadio('CLASICO');
  const ia = crearIA({ dificultad, estr, azar: crearAzar(1) }),
    yo = bey(),
    rv = bey();
  lanzarB(yo, 0, 0, 0, 0, yoRpm);
  lanzarB(rv, rvPos[0], rvPos[1], rvVel[0], rvVel[1], rvRpm);
  rv.rpmMax = rvMax;
  ia.tEstado = tEstado;
  ia.decidir(yo, rv);
  return ia.estado;
}

test('máquina de estados: ataca si va perdiendo en giro y aguanta si va ganando', () => {
  assert.equal(decide('DIFICIL', 'EQUILIBRADA', 2000, 5500), 'ATACAR');
  assert.equal(decide('DIFICIL', 'EQUILIBRADA', 5500, 2000), 'AGUANTAR');
});

test('máquina de estados: esquiva un rival que llega rápido cuando chocar no le conviene', () => {
  // El rival viene a 400 px/s desde 120 px y le queda más giro: Difícil esquiva
  assert.equal(decide('DIFICIL', 'RESISTENCIA', 5500, 5500, { rvPos: [120, 0], rvVel: [-400, 0] }), 'ESQUIVAR');
  // Fácil no sabe esquivar
  assert.notEqual(decide('FACIL', 'RESISTENCIA', 5500, 5500, { rvPos: [120, 0], rvVel: [-400, 0] }), 'ESQUIVAR');
});

test('un rival que se tambalea sube las ganas de atacar', () => {
  const dif = DIFICULTADES.NORMAL,
    yo = bey(),
    rv = bey();
  lanzarB(yo, 0, 0, 0, 0, 3000);
  lanzarB(rv, 100, 0, 0, 0, 1000);
  const sin = presion(yo, rv, 'EQUILIBRADA', dif);
  rv.rpmMax = 5500; // mismas RPM, pero por debajo del 25 % de las iniciales: se tambalea
  assert.ok(presion(yo, rv, 'EQUILIBRADA', dif) > sin);
});

test('Fácil va a por ti aunque no le convenga; Difícil espera', () => {
  assert.equal(decide('FACIL', 'ATAQUE', 5500, 5000), 'ATACAR');
  assert.equal(decide('DIFICIL', 'ATAQUE', 5500, 5000), 'AGUANTAR');
});

test('máquina de estados: histéresis, no cambia antes de T_MIN salvo para esquivar', () => {
  assert.equal(decide('DIFICIL', 'EQUILIBRADA', 2000, 5500, { tEstado: 0 }), 'AGUANTAR');
});

test('ESQUIVAR se aparta de la línea del rival y hacia el centro', () => {
  const ia = crearIA({ dificultad: 'DIFICIL' }),
    yo = bey(),
    rv = bey();
  lanzarB(yo, 100, 0, 0, 0, 5000);
  lanzarB(rv, 100, 150, 0, -300, 5000);
  const [ix, iy] = ia.esquivar(yo, rv);
  assert.ok(ix < 0, 'hacia el centro');
  assert.ok(iy <= 0, 'no hacia el rival');
});

test('ATACAR en Difícil empuja al rival hacia su tronera más cercana', () => {
  usarEstadio('CLASICO');
  const ia = crearIA({ dificultad: 'DIFICIL' }),
    yo = bey(),
    rv = bey(),
    s = EST.salidas[0]; // 90°: abajo en pantalla (+y)
  lanzarB(rv, Math.cos(s) * 200, Math.sin(s) * 200, 0, 0, 5000);
  lanzarB(yo, 0, 40, 0, 0, 5000); // detrás del rival respecto a la tronera
  const [ix, iy] = ia.atacar(yo, rv);
  assert.ok(iy > 0.9, `debería empujar hacia la tronera, va a (${ix}, ${iy})`);
});

test('cuida sus troneras: cerca de una y yendo hacia fuera, frena hacia dentro', () => {
  usarEstadio('CLASICO');
  const s = EST.salidas[0],
    yo = bey(),
    rv = bey();
  lanzarB(yo, Math.cos(s) * 280, Math.sin(s) * 280, Math.cos(s) * 150, Math.sin(s) * 150, 5000);
  lanzarB(rv, -200, 0, 0, 0, 5000);
  const dif = crearIA({ dificultad: 'DIFICIL', azar: crearAzar(2) }),
    fac = crearIA({ dificultad: 'FACIL', azar: crearAzar(2) });
  const radial = ([ix, iy]) => ix * Math.cos(s) + iy * Math.sin(s);
  const rd = radial(dif.inclinacion(yo, rv, DT)),
    rf = radial(fac.inclinacion(yo, rv, DT));
  assert.ok(rd < 0, 'Difícil vuelve hacia dentro');
  assert.ok(rd < rf, 'Difícil se protege más que Fácil');
});

// ---- IA contra IA con semilla

test('IA contra IA: la misma semilla da exactamente el mismo combate', () => {
  for (const estadio of ['CLASICO', 'PLANO', 'PROFUNDO']) {
    const cfg = { semilla: 1234, estadio, a: { dificultad: 'DIFICIL' }, b: { dificultad: 'FACIL' } };
    const r1 = combateIA(cfg);
    combateIA({ ...cfg, semilla: 99 }); // otro combate en medio no debe influir
    const r2 = combateIA(cfg);
    assert.deepEqual(r2, r1, estadio);
  }
});

test('IA contra IA: semillas distintas dan combates distintos', () => {
  const huellas = new Set();
  for (let s = 1; s <= 5; s++) huellas.add(combateIA({ semilla: s }).huella);
  assert.equal(huellas.size, 5);
});

test('IA contra IA: no deja Math.random cambiado', () => {
  const original = Math.random;
  combateIA({ semilla: 7 });
  assert.equal(Math.random, original);
  assert.equal(conSemilla(5, () => Math.random()), conSemilla(5, () => Math.random()));
});

test('dificultad: Difícil > Normal > Fácil con la misma peonza en los dos lados', () => {
  // Pares de combates con las mismas piezas y semilla, cambiando de lado: solo cuenta la IA.
  const tasa = (x, y) => {
    const az = crearAzar(77);
    let w = 0,
      l = 0;
    for (let i = 0; i < 20; i++) {
      const p = [0, 1, 2, 3].map(() => Math.floor(az() * 3)),
        estr = Object.keys(ESTRAT)[Math.floor(az() * 4)];
      for (const lado of ['A', 'B']) {
        const yo = { dificultad: x, estr, p },
          otro = { dificultad: y, estr, p };
        const r = combateIA({ semilla: 500 + i, a: lado === 'A' ? yo : otro, b: lado === 'A' ? otro : yo });
        if (r.ganador === lado) w++;
        else if (r.ganador) l++;
      }
    }
    return w / (w + l);
  };
  assert.ok(tasa('DIFICIL', 'FACIL') > 0.65, 'Difícil gana a Fácil');
  assert.ok(tasa('DIFICIL', 'NORMAL') > 0.55, 'Difícil gana a Normal');
  assert.ok(tasa('NORMAL', 'FACIL') > 0.55, 'Normal gana a Fácil');
});

// ---- Base de conocimiento (curso de IA): la máquina de estados pasada a reglas

import { validarBase } from '../../docs/js/motorReglas.js';
import { REGLAS } from '../../docs/js/reglasIA.js';
import { PERSONALIDAD, acercamiento } from '../../docs/js/ia.js';
import { enJuego, habActiva } from '../../docs/js/modelo.js';

test('las bases de reglas de las tres dificultades están bien formadas y estratificadas', () => {
  for (const d of DIF_IDS) assert.deepEqual(validarBase(REGLAS[d]), [], d);
});

test('cada dificultad es un conjunto de reglas: Fácil no sabe esquivar', () => {
  const ids = d => REGLAS[d].map(r => r.id);
  assert.ok(!ids('FACIL').includes('esquivar'));
  assert.ok(ids('NORMAL').includes('esquivar') && ids('DIFICIL').includes('esquivar'));
});

/**
 * Oráculo: la decisión de la máquina de estados tal como era antes de pasarla a reglas (PR #23).
 * Si la base de reglas sin patrones no decide exactamente lo mismo, el refactor ha cambiado la IA.
 */
function decidirAntes(ia, yo, rv) {
  const esquiva = ia.dificultad !== 'FACIL',
    p = presion(yo, rv, ia.estr, ia.dif),
    d = Math.hypot(rv.x - yo.x, rv.y - yo.y),
    amenaza = enJuego(rv) && ((d < 170 && acercamiento(yo, rv) > 140) || (d < 260 && habActiva(rv, 'EMBESTIDA')));
  const margen = ia.estado === 'ATACAR' ? -0.08 : 0.08;
  let nuevo;
  if (!enJuego(rv)) nuevo = 'AGUANTAR';
  else if (esquiva && amenaza && p < PERSONALIDAD[ia.estr].esquiva) nuevo = 'ESQUIVAR';
  else if (p > margen) nuevo = 'ATACAR';
  else nuevo = 'AGUANTAR';
  return nuevo !== ia.estado && (nuevo === 'ESQUIVAR' || ia.tEstado >= 0.35) ? nuevo : ia.estado;
}

test('las reglas deciden exactamente lo mismo que la máquina de estados anterior (20 000 casos)', () => {
  usarEstadio('CLASICO');
  const az = crearAzar(31),
    estados = ['ATACAR', 'ESQUIVAR', 'AGUANTAR'];
  let n = 0;
  for (const dificultad of DIF_IDS)
    for (const estr of Object.keys(ESTRAT)) {
      const ia = crearIA({ dificultad, estr, patrones: false });
      for (let k = 0; k < 1667; k++) {
        const yo = bey([0, 1, 2, 0].map(() => Math.floor(az() * 3))),
          rv = bey([0, 1, 2, 0].map(() => Math.floor(az() * 3)));
        lanzarB(yo, az() * 500 - 250, az() * 500 - 250, az() * 800 - 400, az() * 800 - 400, 500 + az() * 5500);
        lanzarB(rv, az() * 500 - 250, az() * 500 - 250, az() * 800 - 400, az() * 800 - 400, 500 + az() * 5500);
        if (az() < 0.1) rv.estado = 'FUERA';
        if (az() < 0.2) rv.integridad = az() * 40;
        ia.estado = estados[Math.floor(az() * 3)];
        ia.tEstado = az() * 0.7;
        const esperado = decidirAntes(ia, yo, rv);
        ia.decidir(yo, rv);
        assert.equal(ia.estado, esperado, `${dificultad}/${estr} caso ${k}`);
        n++;
      }
    }
  assert.ok(n > 20000);
});

test('la IA guarda por qué decidió: hechos percibidos y reglas disparadas', () => {
  usarEstadio('CLASICO');
  const ia = crearIA({ dificultad: 'DIFICIL', estr: 'RESISTENCIA', azar: crearAzar(1) }),
    yo = bey(),
    rv = bey();
  lanzarB(yo, 0, 0, 0, 0, 5500);
  lanzarB(rv, 120, 0, -400, 0, 5500);
  ia.tEstado = 1;
  ia.decidir(yo, rv);
  assert.equal(ia.estado, 'ESQUIVAR');
  assert.equal(ia.razon.hechos.amenaza, true);
  const ids = ia.razon.traza.map(t => t.regla.id);
  assert.deepEqual(ids.slice(0, 2), ['peligro_de_choque', 'esquivar'], 'encadena el hecho intermedio y luego el deseo');
  assert.equal(ia.razon.memoria.get('accion'), 'ESQUIVAR');
});
