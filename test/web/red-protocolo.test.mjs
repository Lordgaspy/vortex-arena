import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VERSION,
  codigoValido,
  crearCodigoSala,
  enlaceSala,
  envolver,
  escribir,
  fotoEvento,
  idPeer,
  leer,
  msg,
  salaDeUrl,
} from '../../docs/js/red/protocolo.js';
import { CAT, CATALOGO, crearBey, lanzarB } from '../../docs/js/modelo.js';

const bey = () => crearBey('T', CAT.map(c => CATALOGO[c][1]));
const ida = m => leer(escribir(m));

test('todos los mensajes sobreviven a escribir → leer', () => {
  const j = bey(), r = bey();
  lanzarB(j, -120.123, 4, 30, -2, 5000);
  lanzarB(r, 120, -4, -30, 2, 4000);
  j.ang = 50; // la física acumula el ángulo sin límite
  const mensajes = [
    msg.hola('Lord'),
    msg.bienvenida('Host'),
    msg.adios('LLENA'),
    msg.latido(1234),
    msg.latido(1300, 1234),
    msg.input(7, [0.6, -0.8], ['ACCION']),
    msg.seleccion([0, 1, 2, 0]),
    msg.lanzamiento(-0.25, 0.9),
    msg.partida('PLANO', [0, 1, 2, 0], [2, 2, 2, 2]),
    msg.snap({ tick: 2, ack: 7, fase: 'COMBATE', tf: 1.5, pj: 1, pr: 0, ronda: 2, j, r }),
    msg.snap({ tick: 3, ack: 7, fase: 'FIN_RONDA', tf: 0, pj: 2, pr: 0, ronda: 2, j, r, fin: 'ESTALLIDO', gana: 'j' }),
  ];
  for (const m of mensajes) assert.deepEqual(ida(m), m, m.t);
  assert.equal(msg.hola('x').v, VERSION);
});

test('la foto redondea y lleva el ángulo a [0, 2π)', () => {
  const j = bey(), r = bey();
  lanzarB(j, -120.1234, 0, 0, 0, 5000.7);
  j.ang = -0.5;
  const s = msg.snap({ tick: 1, ack: -1, fase: 'COMBATE', tf: 0, pj: 0, pr: 0, ronda: 1, j, r });
  assert.equal(s.j.x, -120.1);
  assert.equal(s.j.rpm, 5001);
  assert.ok(s.j.ang > 0 && s.j.ang < 2 * Math.PI);
  assert.ok(Math.abs(envolver(13 * Math.PI) - Math.PI) < 1e-9);
});

test('leer() descarta basura sin lanzar', () => {
  for (const t of [
    null,
    42,
    'no es json',
    '[]',
    '{}',
    '{"t":"NADA"}',
    '{"t":"__proto__"}',
    '{"t":"toString"}',
    'x'.repeat(20000),
  ])
    assert.equal(leer(t), null, String(t).slice(0, 20));
});

test('un INPUT trucado no pasa la validación', () => {
  const malos = [
    { t: 'INPUT', s: 1, x: 5, y: 0, a: [] }, // inclinación fuera de rango
    { t: 'INPUT', s: 1, x: 0.9, y: 0.9, a: [] }, // módulo > 1
    { t: 'INPUT', s: 1, x: 0, y: 0, a: ['TELETRANSPORTE'] }, // acción que no existe
    { t: 'INPUT', s: 1, x: 0, y: 0, a: Array(9).fill('ACCION') }, // demasiadas acciones
    { t: 'INPUT', s: -1, x: 0, y: 0, a: [] },
    { t: 'INPUT', s: 1.5, x: 0, y: 0, a: [] },
    { t: 'INPUT', s: 1, x: 'NaN', y: 0, a: [] },
    { t: 'SELECCION', sel: [0, 1, 2, 3] },
    { t: 'SELECCION', sel: [0, 1, 2] },
    { t: 'LANZ', ang: 2, pot: 0.5 },
    { t: 'PARTIDA', est: 'LUNA', sj: [0, 0, 0, 0], sr: [0, 0, 0, 0] },
    { t: 'PARTIDA', est: 'PLANO', sj: [0, 0, 0, 9], sr: [0, 0, 0, 0] },
    { t: 'ADIOS', motivo: 'porque sí' },
  ];
  for (const m of malos) assert.equal(ida(m), null, JSON.stringify(m));
  assert.equal(leer('{"t":"INPUT","s":1,"x":1e999,"y":0,"a":[]}'), null);
});

test('una foto con peonzas imposibles se descarta', () => {
  const j = bey(), r = bey();
  const base = msg.snap({ tick: 1, ack: -1, fase: 'COMBATE', tf: 0, pj: 0, pr: 0, ronda: 1, j, r });
  assert.ok(ida(base));
  assert.equal(ida({ ...base, j: { ...base.j, int: 500 } }), null);
  assert.equal(ida({ ...base, r: { ...base.r, estado: 'VOLANDO' } }), null);
  assert.equal(ida({ ...base, fase: 'MENU' }), null);
  assert.equal(ida({ ...base, fin: 'GANO_YO' }), null);
  assert.equal(ida({ ...base, gana: 'yo' }), null);
  assert.equal(ida({ ...base, ev: [{ t: 'CHOQUE', origen: 'yo' }] }), null);
});

test('los eventos de la física viajan sin referencias a objetos', () => {
  const j = bey(), r = bey();
  const e = fotoEvento({ t: 'CHOQUE', x: 1.234, y: 2, nx: 1, ny: 0, int: 3.3333, origen: r, crit: true }, j, r);
  assert.deepEqual(e, { t: 'CHOQUE', x: 1.23, y: 2, nx: 1, ny: 0, int: 3.33, crit: true, origen: 'r' });
  assert.doesNotThrow(() => JSON.stringify(e));
});

test('códigos de sala: formato, sin caracteres ambiguos y distintos', () => {
  const vistos = new Set();
  for (let i = 0; i < 500; i++) {
    const c = crearCodigoSala();
    assert.ok(codigoValido(c), c);
    assert.doesNotMatch(c, /[01ilo]/);
    vistos.add(c);
  }
  assert.equal(vistos.size, 500);
  assert.equal(idPeer('abcde-fghjk'), 'vortex-arena-abcde-fghjk');
  // Con un azar fijo, el código es reproducible
  let n = 0;
  const fijo = a => a.map(() => n++ % 31);
  assert.equal(crearCodigoSala(fijo), 'abcde-fghjk');
});

test('enlace de sala: se crea y se lee desde la URL de GitHub Pages', () => {
  const url = enlaceSala('https://lordgaspy.github.io/vortex-arena/?debug=1#x', 'abcde-fghjk');
  assert.equal(url, 'https://lordgaspy.github.io/vortex-arena/?sala=abcde-fghjk');
  assert.equal(salaDeUrl(url), 'abcde-fghjk');
  assert.equal(salaDeUrl('https://x.io/?sala=%20ABCDE-FGHJK%20'), 'abcde-fghjk');
  assert.equal(salaDeUrl('https://x.io/?sala=hola'), null);
  assert.equal(salaDeUrl('https://x.io/'), null);
});
