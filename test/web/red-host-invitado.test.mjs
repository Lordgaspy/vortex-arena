import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ColaInputs, EmisorSnaps } from '../../docs/js/red/host.js';
import { BufferSnaps, EmisorInputs, lerpAng } from '../../docs/js/red/invitado.js';
import { DEL_INVITADO, escribir, leer, msg } from '../../docs/js/red/protocolo.js';
import { CAT, CATALOGO, crearBey, lanzarB } from '../../docs/js/modelo.js';

const bey = () => crearBey('T', CAT.map(c => CATALOGO[c][1]));
const input = (s, x, y, a = []) => leer(escribir(msg.input(s, [x, y], a)));

test('ColaInputs: un INPUT viejo o repetido no pisa la inclinación', () => {
  const c = new ColaInputs();
  assert.ok(c.meter(input(0, 0.5, 0)));
  assert.ok(c.meter(input(2, 0, 1)));
  assert.equal(c.meter(input(1, -1, 0)), false); // llegó tarde
  assert.equal(c.meter(input(2, -1, 0)), false); // repetido
  assert.deepEqual(c.tomar().incl, [0, 1]);
  assert.equal(c.ack, 2);
});

test('ColaInputs: las pulsaciones se entregan una vez y en orden', () => {
  const c = new ColaInputs();
  c.meter(input(0, 0, 0, ['ACCION']));
  c.meter(input(1, 0, 0, ['CONFIRMAR', 'ACCION']));
  assert.deepEqual(c.tomar().acciones, ['ACCION', 'CONFIRMAR', 'ACCION']);
  assert.deepEqual(c.tomar().acciones, []); // ya entregadas
  c.reiniciar();
  assert.equal(c.ack, -1);
});

test('EmisorSnaps: una foto cada 2 pasos a 60 UPS y sin perder eventos intermedios', () => {
  const j = bey(), r = bey();
  const e = new EmisorSnaps(30, 60);
  const est = { fase: 'COMBATE', tf: 0, pj: 0, pr: 0, ronda: 1, j, r };
  assert.equal(e.paso(est, [{ t: 'CHOQUE', x: 0, y: 0, nx: 1, ny: 0, int: 3, origen: j }]), null);
  const s = e.paso(est, [{ t: 'PARED', x: 1, y: 1, nx: 1, ny: 0, int: 1 }], 5);
  assert.equal(s.tick, 2);
  assert.equal(s.ack, 5);
  assert.deepEqual(s.ev.map(x => x.t), ['CHOQUE', 'PARED']);
  assert.equal(s.ev[0].origen, 'j');
  assert.ok(leer(escribir(s)), 'la foto es válida');
  e.paso(est);
  assert.deepEqual(e.paso(est).ev, [], 'la siguiente foto no repite eventos');
});

function foto(tick, x, ang = 0, extra = {}) {
  const j = bey(), r = bey();
  lanzarB(j, x, 0, 0, 0, 5000);
  lanzarB(r, -x, 0, 0, 0, 5000);
  j.ang = ang;
  return leer(escribir(msg.snap({ tick, ack: -1, fase: 'COMBATE', tf: 0, pj: 0, pr: 0, ronda: 1, j, r, ...extra })));
}

test('BufferSnaps: interpola con 100 ms de retraso', () => {
  const b = new BufferSnaps(100);
  assert.equal(b.muestra(0), null);
  b.meter(foto(2, 0), 1000);
  b.meter(foto(4, 100), 1033);
  b.meter(foto(6, 200), 1066);
  // ahora = 1150 → se dibuja 1050, entre las fotos de 1033 y 1066 (a mitad aprox.)
  const m = b.muestra(1150);
  assert.ok(m.j.x > 140 && m.j.x < 160, String(m.j.x));
  assert.ok(Math.abs(m.r.x + m.j.x) < 1e-9);
  // Antes de la primera foto se queda en la primera; con la red atascada, en la última (sin extrapolar)
  assert.equal(b.muestra(1000).j.x, 0);
  assert.equal(b.muestra(5000).j.x, 200);
});

test('BufferSnaps: descarta fotos fuera de orden y entrega los eventos una vez', () => {
  const b = new BufferSnaps(100);
  assert.ok(b.meter(foto(4, 0, 0, { ev: [{ t: 'CHOQUE', x: 0, y: 0, nx: 1, ny: 0, int: 3, origen: 'j' }] }), 0));
  assert.equal(b.meter(foto(2, 999), 10), false);
  assert.equal(b.meter(foto(4, 999), 10), false);
  assert.equal(b.ultima.tick, 4);
  assert.deepEqual(b.eventosNuevos().map(e => e.t), ['CHOQUE']);
  assert.deepEqual(b.eventosNuevos(), []);
});

test('lerpAng va por el camino corto', () => {
  const a = lerpAng(6.2, 0.1, 0.5);
  assert.ok(a > 6.2 || a < 0.1, String(a));
  assert.ok(Math.abs(lerpAng(1, 2, 0.5) - 1.5) < 1e-9);
});

test('EmisorInputs: numera, no inunda la red y no pierde pulsaciones', () => {
  const e = new EmisorInputs(1000 / 30);
  e.inclinar([1, 0]);
  const a = e.sacar(0);
  assert.equal(a.s, 0);
  assert.equal(a.x, 1);
  e.inclinar([0, 1]);
  assert.equal(e.sacar(5), null, 'cambio demasiado pronto: espera');
  const b = e.sacar(20);
  assert.equal(b.s, 1);
  assert.equal(b.y, 1);
  e.pulsar('ACCION');
  assert.deepEqual(e.sacar(21).a, ['ACCION'], 'las pulsaciones salen al momento');
  assert.equal(e.sacar(30), null);
  assert.ok(e.sacar(60), 'sin cambios manda igualmente cada ~33 ms');
  for (let i = 0; i < 10; i++) e.pulsar('ACCION');
  assert.equal(e.sacar(61).a.length, 8);
  assert.equal(e.sacar(62).a.length, 2, 'lo que no cupo sale en el siguiente');
});

test('las fotos de un combate real (física de verdad) son siempre válidas', async () => {
  const { pasoFisica } = await import('../../docs/js/fisica.js');
  const j = crearBey('J', CAT.map(c => CATALOGO[c][0])),
    r = bey();
  lanzarB(j, -150, 0, 500, 10, 6000);
  lanzarB(r, 150, 0, -500, -10, 6000);
  const e = new EmisorSnaps();
  let fotos = 0,
    eventos = 0;
  for (let i = 0; i < 600; i++) {
    const ev = pasoFisica(1 / 60, j, [0.3, 0], r, [-0.3, 0]);
    const s = e.paso({ fase: 'COMBATE', tf: i / 60, pj: 0, pr: 0, ronda: 1, j, r }, ev, i);
    if (!s) continue;
    fotos++;
    eventos += s.ev.length;
    assert.ok(leer(escribir(s)), 'foto ' + s.tick + ' inválida: ' + escribir(s).slice(0, 200));
  }
  assert.equal(fotos, 300);
  assert.ok(eventos > 0, 'hubo choques');
});

test('fuera del modo online la partida no tiene ganchos (el juego local no cambia)', async () => {
  const { ganchos, G } = await import('../../docs/js/partida.js');
  assert.deepEqual(ganchos, { pulsar: null, update: null, rival: null });
  assert.equal(G.online, null);
});

test('tras una reconexión, el host reenvía el PARTIDA si hay partida (si no, nada)', async () => {
  const { reenvioHost } = await import('../../docs/js/red/host.js');
  const p = msg.partida('PLANO', [0, 1, 2, 0], [1, 1, 1, 1]);
  for (const fase of ['LANZAMIENTO', 'COMBATE', 'FIN_RONDA', 'FIN_PARTIDA']) assert.deepEqual(reenvioHost(fase, p), [p], fase);
  assert.deepEqual(reenvioHost('GARAJE', p), [], 'entre partidas no hay nada que reenviar');
  assert.deepEqual(reenvioHost('COMBATE', null), []);
});

test('tras una reconexión, el invitado reenvía su SELECCION si esperaba y su LANZ si lo había fijado', async () => {
  const { reenvioInvitado } = await import('../../docs/js/red/invitado.js');
  const base = { sel: [2, 1, 0, 1], ang: 0.25, pot: 0.8 };
  assert.deepEqual(reenvioInvitado({ ...base, fase: 'GARAJE', esperando: true }), [msg.seleccion([2, 1, 0, 1])]);
  assert.deepEqual(reenvioInvitado({ ...base, fase: 'GARAJE', esperando: false }), [], 'aún no había elegido');
  assert.deepEqual(reenvioInvitado({ ...base, fase: 'LANZAMIENTO', fijada: true }), [msg.lanzamiento(0.25, 0.8)]);
  assert.deepEqual(reenvioInvitado({ ...base, fase: 'LANZAMIENTO', fijada: false }), [], 'sin fijar, ya manda su apuntado cada 150 ms');
  assert.deepEqual(reenvioInvitado({ ...base, fase: 'COMBATE', esperando: true, fijada: true }), []);
  for (const m of [...reenvioInvitado({ ...base, fase: 'GARAJE', esperando: true }), ...reenvioInvitado({ ...base, fase: 'LANZAMIENTO', fijada: true })])
    assert.ok(leer(escribir(m), DEL_INVITADO), `${m.t} pasa la validación del host`);
});

test('BufferSnaps.vaciar(): olvida fotos y eventos pero sigue descartando las viejas', () => {
  const b = new BufferSnaps(100);
  b.meter(foto(5, 0, 0, { ev: [{ t: 'PARED', x: 0, y: 0, nx: 1, ny: 0, int: 1 }] }), 0);
  b.vaciar();
  assert.equal(b.muestra(1000), null, 'sin fotos guardadas');
  assert.deepEqual(b.eventosNuevos(), []);
  assert.equal(b.meter(foto(4, 0, 0), 10), false, 'una foto anterior sigue siendo vieja');
  assert.equal(b.meter(foto(6, 0, 0), 10), true);
});

test('BufferSnaps.sinFotos(): avisa cuando el host deja de mandar fotos (juego en segundo plano)', async () => {
  const { SIN_FOTOS_MS } = await import('../../docs/js/red/invitado.js');
  const b = new BufferSnaps(100);
  assert.equal(b.sinFotos(99999), false, 'sin ninguna foto aún no hay nada que avisar');
  b.meter(foto(1, 0, 0), 1000);
  assert.equal(b.sinFotos(1000 + SIN_FOTOS_MS - 1), false);
  assert.equal(b.sinFotos(1000 + SIN_FOTOS_MS + 1), true);
  b.meter(foto(2, 0, 0), 5000);
  assert.equal(b.sinFotos(5100), false);
});

test('EmisorInputs.soltar(): manda inclinación 0 al momento y el emisor sigue funcionando', () => {
  const e = new EmisorInputs(1000 / 30);
  e.inclinar([1, 0]);
  assert.deepEqual([e.sacar(0).x, e.sacar(0)], [1, null]);
  const m = e.soltar(5);
  assert.deepEqual([m.x, m.y], [0, 0]);
  assert.ok(leer(escribir(m), DEL_INVITADO), 'es un INPUT válido');
  e.inclinar([0, 1]);
  assert.equal(e.sacar(100).y, 1, 'después del soltar se siguen mandando los cambios');
});

test('online: la sala se atiende con un temporizador propio, no solo desde requestAnimationFrame', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../docs/js/online.js', import.meta.url), 'utf8');
  assert.match(src, /O\.reloj = setInterval\(.*sala\.tick\(ahora\(\)\)/);
  assert.match(src, /clearInterval\(O\.reloj\)/);
});
