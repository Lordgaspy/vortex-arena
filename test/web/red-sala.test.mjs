import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADO, LATIDO_MS, SalaHost, SalaInvitado, TIMEOUT_MS, textoError } from '../../docs/js/red/sala.js';
import { escribir, msg } from '../../docs/js/red/protocolo.js';
import { crearRed } from './red-falsa.mjs';

const CODIGO = 'abcde-fghjk';

async function conectados(red = crearRed()) {
  const host = await new SalaHost(red.transporte(), CODIGO, { nombre: 'Ana' }).abrir();
  const inv = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Leo' });
  await inv.unirse();
  red.entregar();
  return { red, host, inv };
}

test('crear sala y unirse con el código', async () => {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO, { nombre: 'Ana' }).abrir();
  assert.equal(host.estado, ESTADO.ESPERANDO);
  assert.deepEqual(red.ids(), ['vortex-arena-' + CODIGO]);
  const inv = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Leo' });
  await inv.unirse();
  assert.equal(inv.estado, ESTADO.CONECTANDO);
  red.entregar();
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(inv.estado, ESTADO.CONECTADO);
  assert.equal(host.rival, 'Leo');
  assert.equal(inv.rival, 'Ana');
});

test('los mensajes de juego llegan en orden y los inválidos se ignoran', async () => {
  const { red, host, inv } = await conectados();
  const recibidos = [];
  host.on('mensaje', m => recibidos.push(m));
  inv.enviar(msg.input(0, [1, 0], []));
  inv.enlace.con.enviar('{"t":"INPUT","s":1,"x":99,"y":0,"a":[]}'); // trucado a mano
  inv.enlace.con.enviar('basura');
  inv.enviar(msg.input(1, [0, 1], ['ACCION']));
  red.entregar();
  assert.deepEqual(recibidos.map(m => m.s), [0, 1]);
  assert.equal(host.estado, ESTADO.CONECTADO, 'la basura no tumba la sala');
});

test('sala llena: el tercero recibe un aviso claro y la partida sigue', async () => {
  const { red, host, inv } = await conectados();
  const otro = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Eva' });
  await otro.unirse();
  red.entregar();
  assert.equal(otro.estado, ESTADO.CERRADO);
  assert.equal(otro.error, 'LLENA');
  assert.match(textoError(otro.error), /llena/);
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(inv.estado, ESTADO.CONECTADO);
});

test('enlace caducado: la sala no existe', async () => {
  const red = crearRed();
  const inv = new SalaInvitado(red.transporte(), CODIGO);
  await inv.unirse();
  assert.equal(inv.estado, ESTADO.CERRADO);
  assert.equal(inv.error, 'peer-unavailable');
  assert.match(textoError(inv.error), /no existe o ya se cerró/);
});

test('conexión directa imposible (NAT/firewall): mensaje que explica la red', async () => {
  const red = crearRed();
  await new SalaHost(red.transporte(), CODIGO).abrir();
  const inv = new SalaInvitado(red.transporte({ fallarConectar: 'webrtc' }), CODIGO);
  await inv.unirse();
  assert.equal(inv.error, 'webrtc');
  assert.match(textoError(inv.error), /instituto/);
});

test('código ya en uso y servidor caído al crear', async () => {
  const red = crearRed();
  await new SalaHost(red.transporte(), CODIGO).abrir();
  const dup = await new SalaHost(red.transporte(), CODIGO).abrir();
  assert.equal(dup.error, 'unavailable-id');
  const caido = await new SalaHost(red.transporte({ fallarAbrir: 'server-error' }), 'zzzzz-zzzzz').abrir();
  assert.equal(caido.estado, ESTADO.CERRADO);
  assert.equal(caido.error, 'server-error');
});

test('versión distinta: se rechaza con aviso', async () => {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO).abrir();
  const t = red.transporte();
  await t.abrir(null);
  const con = await t.conectar('vortex-arena-' + CODIGO);
  const llega = [];
  con.alMensaje(x => llega.push(JSON.parse(x)));
  con.enviar(escribir({ ...msg.hola('Viejo'), v: 0 }));
  red.entregar();
  assert.deepEqual(llega, [{ t: 'ADIOS', motivo: 'VERSION' }]);
  assert.equal(host.estado, ESTADO.ESPERANDO, 'el host sigue esperando a otro');
});

test('salir avisa al otro con el motivo', async () => {
  const { red, host, inv } = await conectados();
  inv.salir();
  red.entregar();
  assert.equal(inv.estado, ESTADO.CERRADO);
  assert.equal(host.estado, ESTADO.CERRADO);
  assert.equal(host.error, 'SALIR');
  assert.match(textoError(host.error), /ha salido/);
});

test('cerrar la pestaña (la conexión se cierra) desconecta al otro', async () => {
  const { red, host, inv } = await conectados();
  host.enlace.con.cerrar();
  red.entregar();
  assert.equal(inv.estado, ESTADO.CERRADO);
  assert.equal(inv.error, 'desconexion');
});

test('latidos: mantienen viva la sala, miden el ping y detectan un corte silencioso', async () => {
  const { red, host, inv } = await conectados();
  let t = 0;
  // 10 s con latidos ida y vuelta: nadie se desconecta
  for (; t <= 10000; t += 100) {
    host.tick(t);
    inv.tick(t);
    red.entregar();
  }
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(inv.estado, ESTADO.CONECTADO);
  assert.ok(host.ping !== null && host.ping <= LATIDO_MS, 'ping medido: ' + host.ping);
  // Cable cortado: no llega nada más y nadie cierra la conexión
  host.enlace.con.cortar();
  const corte = t;
  for (; t <= corte + TIMEOUT_MS + 200; t += 100) {
    host.tick(t);
    inv.tick(t);
    red.entregar();
  }
  assert.equal(host.estado, ESTADO.CERRADO);
  assert.equal(host.error, 'desconexion');
  assert.equal(inv.estado, ESTADO.CERRADO);
});

test('el host que nunca contesta al saludo: sin respuesta', async () => {
  const red = crearRed();
  const t = red.transporte();
  await t.abrir('vortex-arena-' + CODIGO); // "host" mudo: acepta la conexión y no dice nada
  const inv = new SalaInvitado(red.transporte(), CODIGO);
  await inv.unirse();
  red.entregar();
  for (let ms = 0; ms <= 11000; ms += 500) {
    inv.tick(ms);
    red.entregar();
  }
  assert.equal(inv.error, 'sin-respuesta');
});

test('error del servidor de señalización a mitad: se informa', async () => {
  const red = crearRed();
  const tr = red.transporte();
  const host = await new SalaHost(tr, CODIGO).abrir();
  let avisos = 0;
  host.on('estado', () => avisos++);
  tr.romper('network');
  assert.equal(host.estado, ESTADO.CERRADO);
  assert.equal(host.error, 'network');
  assert.equal(avisos, 1);
});
