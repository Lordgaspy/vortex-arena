/**
 * Controles táctiles (#11): traducción del joystick virtual a vector analógico y a direcciones
 * digitales, botones por fase, y que el vector llegue al control del jugador.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  UMBRAL_DIR,
  ZONA_MUERTA,
  botonesPara,
  direcciones,
  nuevas,
  pomoJoystick,
  sePuedePausar,
  vectorJoystick,
} from '../../docs/js/tactil.js';
import { G, controlJugador, pulsar } from '../../docs/js/partida.js';

const casi = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ''} ${a} ≠ ${b}`);
const modulo = ([x, y]) => Math.hypot(x, y);

test('joystick: dentro de la zona muerta no hay movimiento', () => {
  assert.deepEqual(vectorJoystick(0, 0, 60), [0, 0]);
  assert.deepEqual(vectorJoystick(60 * ZONA_MUERTA * 0.9, 0, 60), [0, 0]);
  assert.deepEqual(vectorJoystick(5, 5, 0), [0, 0], 'radio 0 no divide por cero');
});

test('joystick: la fuerza crece de 0 a 1 entre la zona muerta y el radio, y se satura fuera', () => {
  const r = 60;
  const justoFuera = modulo(vectorJoystick(r * ZONA_MUERTA + 0.01, 0, r));
  assert.ok(justoFuera < 0.01, 'empieza en ~0, sin salto');
  const mitad = (ZONA_MUERTA + 1) / 2;
  casi(modulo(vectorJoystick(0, r * mitad, r)), 0.5, 'a medio camino, fuerza 0.5');
  casi(modulo(vectorJoystick(r, 0, r)), 1);
  casi(modulo(vectorJoystick(-5 * r, 3 * r, r)), 1, 'fuera de la base sigue siendo 1');
});

test('joystick: conserva la dirección (es analógico, no 8 direcciones)', () => {
  const [x, y] = vectorJoystick(30, 10, 40);
  casi(Math.atan2(y, x), Math.atan2(10, 30));
  const [dx, dy] = vectorJoystick(-20, -20, 40);
  casi(dx, dy, 'diagonal exacta');
  assert.ok(dx < 0);
});

test('pomo: sigue al dedo dentro de la base y se queda en el borde fuera de ella', () => {
  assert.deepEqual(pomoJoystick(10, -5, 50), [10, -5]);
  const [x, y] = pomoJoystick(300, 400, 50);
  casi(x, 30);
  casi(y, 40);
});

test('direcciones digitales: umbral por eje y diagonales', () => {
  assert.deepEqual(direcciones([0, 0]), []);
  assert.deepEqual(direcciones([UMBRAL_DIR - 0.01, 0]), []);
  assert.deepEqual(direcciones([1, 0]), ['DERECHA']);
  assert.deepEqual(direcciones([-1, 0]), ['IZQUIERDA']);
  assert.deepEqual(direcciones([0, -1]), ['ARRIBA']);
  assert.deepEqual(direcciones([0, 1]), ['ABAJO']);
  assert.deepEqual(direcciones([0.7, -0.7]), ['DERECHA', 'ARRIBA']);
});

test('nuevas: solo las direcciones que se acaban de activar (un pulsar por inclinación)', () => {
  assert.deepEqual(nuevas([], ['DERECHA']), ['DERECHA']);
  assert.deepEqual(nuevas(['DERECHA'], ['DERECHA']), []);
  assert.deepEqual(nuevas(['DERECHA'], ['DERECHA', 'ABAJO']), ['ABAJO']);
});

test('botones por fase: nombres de juego, no de teclas, y acción que sí hace algo', () => {
  const fases = ['MENU', 'TORNEO', 'GARAJE', 'LANZAMIENTO', 'COMBATE', 'FIN_RONDA', 'REPETICION', 'FIN_PARTIDA'];
  for (const f of fases) {
    const { principal, atras } = botonesPara(f);
    for (const b of [principal, atras].filter(Boolean)) {
      assert.doesNotMatch(b.texto, /ENTER|ESPACIO|ESC|^R$/, `${f}: ${b.texto}`);
      assert.ok(['ACCION', 'CONFIRMAR', 'SALIR'].includes(b.a));
    }
  }
  assert.equal(botonesPara('LANZAMIENTO').principal.texto, 'Lanzar');
  assert.equal(botonesPara('COMBATE').principal.a, 'ACCION');
  // En FIN_RONDA, ACCION no hace nada en pulsar(): el botón tiene que mandar CONFIRMAR.
  assert.equal(botonesPara('FIN_RONDA').principal.a, 'CONFIRMAR');
  assert.equal(botonesPara('GARAJE').atras.a, 'SALIR');
});

test('pausa: solo con partida en marcha', () => {
  for (const f of ['LANZAMIENTO', 'COMBATE', 'FIN_RONDA']) assert.ok(sePuedePausar(f));
  for (const f of ['MENU', 'GARAJE', 'TORNEO', 'REPETICION', 'FIN_PARTIDA']) assert.ok(!sePuedePausar(f));
});

test('el vector del joystick llega tal cual al control del jugador y manda sobre el teclado', () => {
  G.fase = 'MENU';
  G.menuOp = 0;
  pulsar('CONFIRMAR'); // partida rápida → garaje
  pulsar('CONFIRMAR'); // garaje → lanzamiento (crea G.j)
  assert.ok(G.j, 'hay peonza del jugador');
  G.j.estado = 'GIRANDO';
  G.held = { DERECHA: true };
  G.stick = [-0.3, 0.4];
  assert.deepEqual(controlJugador(), [-0.3, 0.4]);
  G.stick = null;
  assert.deepEqual(controlJugador(), [1, 0], 'sin joystick vuelve al teclado');
  G.held = {};
});

test('Esc: con la pausa abierta sigue, en partida local pausa y fuera de ella sale', async () => {
  const { teclaEscape } = await import('../../docs/js/tactil.js');
  assert.equal(teclaEscape(true, true), 'SEGUIR');
  assert.equal(teclaEscape(true, false), 'SEGUIR');
  assert.equal(teclaEscape(false, true), 'PAUSAR', 'en combate ya no rinde sin preguntar');
  assert.equal(teclaEscape(false, false), 'SALIR', 'en menús y online, Esc sigue saliendo');
});
