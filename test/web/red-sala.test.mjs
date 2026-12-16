import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADO, LATIDO_MS, RECONEXION_MS, SalaHost, SalaInvitado, TIMEOUT_MS, textoError } from '../../docs/js/red/sala.js';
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

/** Avanza el reloj de las dos salas de `desde` a `hasta` ms, dejando pasar la red y las promesas. */
async function correr(red, salas, desde, hasta, paso = 100) {
  let t = desde;
  for (; t <= hasta; t += paso) {
    for (const s of salas) s.tick(t);
    await new Promise(r => setImmediate(r));
    red.entregar();
  }
  return t;
}

test('un corte en plena partida no cierra: los dos esperan y el invitado vuelve solo', async () => {
  const { red, host, inv } = await conectados();
  host.enlace.con.cerrar(); // la conexión se cae (no es un ADIOS); el host aún no lo sabe
  red.entregar();
  assert.equal(inv.estado, ESTADO.RECONECTANDO);
  await correr(red, [host, inv], 0, 3000);
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(inv.estado, ESTADO.CONECTADO);
  assert.equal(host.reconexiones, 1);
  assert.equal(inv.reconexiones, 1);
  assert.equal(host.rival, 'Leo');
  // Y la partida sigue: los mensajes vuelven a pasar
  const recibidos = [];
  host.on('mensaje', m => recibidos.push(m.t));
  inv.enviar(msg.seleccion([0, 1, 2, 0]));
  red.entregar();
  assert.deepEqual(recibidos, ['SELECCION']);
});

test('latidos: mantienen viva la sala, miden el ping y un corte silencioso pasa a reconectar', async () => {
  const { red, host, inv } = await conectados();
  // 10 s con latidos ida y vuelta: nadie se desconecta
  let t = await correr(red, [host, inv], 0, 10000);
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(inv.estado, ESTADO.CONECTADO);
  assert.ok(host.ping !== null && host.ping <= LATIDO_MS, 'ping medido: ' + host.ping);
  // Cable cortado: no llega nada más y nadie cierra la conexión
  host.enlace.con.cortar();
  const corte = t;
  t = await correr(red, [host, inv], t, corte + TIMEOUT_MS + 3000);
  // Los dos lo detectan por los latidos y el invitado se vuelve a conectar por otra conexión
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(inv.estado, ESTADO.CONECTADO);
  assert.equal(host.reconexiones, 1);
});

test('si el invitado no vuelve en RECONEXION_MS, la sala se cierra', async () => {
  const { red, host, inv } = await conectados();
  inv.t.cerrar(); // el invitado desaparece del todo (sin ADIOS)
  red.entregar();
  assert.equal(host.estado, ESTADO.RECONECTANDO);
  await correr(red, [host], 0, RECONEXION_MS + 500, 500);
  assert.equal(host.estado, ESTADO.CERRADO);
  assert.equal(host.error, 'desconexion');
});

test('durante un corte, otro jugador con el enlace no puede ocupar el sitio', async () => {
  const { red, host, inv } = await conectados();
  inv.enlace.con.cerrar(); // el host ve caerse la conexión
  red.entregar();
  assert.equal(host.estado, ESTADO.RECONECTANDO);
  const intruso = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Intruso' });
  await intruso.unirse();
  red.entregar();
  assert.equal(intruso.estado, ESTADO.CERRADO);
  assert.equal(intruso.error, 'LLENA');
  assert.equal(host.estado, ESTADO.RECONECTANDO);
});

test('salir a propósito sí cierra la sala del otro al momento', async () => {
  const { red, host, inv } = await conectados();
  inv.salir();
  red.entregar();
  assert.equal(host.estado, ESTADO.CERRADO);
});

test('los nombres llegan limpios al otro lado', async () => {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO, { nombre: '  Ana   la  Grande\u0007 ' }).abrir();
  const inv = new SalaInvitado(red.transporte(), CODIGO, { nombre: '' });
  await inv.unirse();
  red.entregar();
  assert.equal(inv.rival, 'Ana la Grande');
  assert.equal(host.rival, 'Jugador');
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

test('un error de la señalización con la partida en marcha no cierra la sala (el canal directo sigue)', async () => {
  for (const tipo of ['network', 'server-error', 'socket-error', 'socket-closed']) {
    const red = crearRed();
    const th = red.transporte(),
      ti = red.transporte();
    const host = await new SalaHost(th, CODIGO, { nombre: 'Ana' }).abrir();
    const inv = new SalaInvitado(ti, CODIGO, { nombre: 'Leo' });
    await inv.unirse();
    red.entregar();
    th.romper(tipo);
    ti.romper(tipo);
    assert.equal(host.estado, ESTADO.CONECTADO, `host con ${tipo}`);
    assert.equal(inv.estado, ESTADO.CONECTADO, `invitado con ${tipo}`);
    assert.equal(host.avisoSenal, tipo);
    const recibidos = [];
    host.on('mensaje', m => recibidos.push(m.t));
    inv.enviar(msg.seleccion([0, 1, 2, 0]));
    red.entregar();
    assert.deepEqual(recibidos, ['SELECCION'], 'los mensajes siguen pasando');
  }
});

test('un error que no es de señalización sí cierra la sala aunque haya partida', async () => {
  const red = crearRed();
  const th = red.transporte();
  const host = await new SalaHost(th, CODIGO).abrir();
  const inv = new SalaInvitado(red.transporte(), CODIGO);
  await inv.unirse();
  red.entregar();
  th.romper('browser-incompatible');
  assert.equal(host.estado, ESTADO.CERRADO);
});

test('una conexión que no saluda no le quita el sitio al invitado de verdad', async () => {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO, { nombre: 'Ana' }).abrir();
  const mudo = red.transporte();
  await mudo.abrir(null);
  await mudo.conectar('vortex-arena-' + CODIGO); // abre la conexión y no dice nada
  red.entregar();
  const inv = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Leo' });
  await inv.unirse();
  red.entregar();
  assert.equal(inv.estado, ESTADO.CONECTADO);
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(host.rival, 'Leo');
});

test('LLENA durante una reconexión es un intento fallido: el invitado sigue probando y vuelve', async () => {
  const { red, host, inv } = await conectados();
  host.enlace.con.cerrar();
  red.entregar();
  assert.equal(inv.estado, ESTADO.RECONECTANDO);
  // El host responde LLENA al primer intento (por ejemplo, con los huecos de saludo ocupados)
  const recibir = inv.recibir.bind(inv);
  let llenas = 0;
  inv.recibir = m => {
    if (m.t === 'BIENVENIDA' && llenas === 0) {
      llenas++;
      return recibir(msg.adios('LLENA'));
    }
    return recibir(m);
  };
  await correr(red, [host, inv], 0, 6000);
  assert.equal(llenas, 1);
  assert.equal(inv.estado, ESTADO.CONECTADO, 'tras el LLENA reintenta y entra');
});

test('firma: HMAC-SHA-256 propio igual que node:crypto', async () => {
  const { createHmac } = await import('node:crypto');
  const { hmac, iguales } = await import('../../docs/js/red/firma.js');
  for (const [k, m] of [['abcde-fghjk', 'mnpqr-stuvw'], ['', ''], ['k'.repeat(100), 'm'.repeat(300)], ['ñ', '€😀']])
    assert.equal(hmac(k, m), createHmac('sha256', k).update(m).digest('hex'));
  assert.ok(iguales('abc', 'abc'));
  assert.ok(!iguales('abc', 'abd') && !iguales('abc', 'ab') && !iguales(undefined, undefined));
});

test('reconexión: el host de verdad firma el reto y el invitado vuelve', async () => {
  const { red, host, inv } = await conectados();
  assert.ok(inv.secretoHost, 'la primera bienvenida trae el secreto de la sala');
  host.enlace.con.cerrar();
  red.entregar();
  await correr(red, [host, inv], 0, 3000);
  assert.equal(inv.estado, ESTADO.CONECTADO);
  assert.equal(inv.reconexiones, 1);
});

test('suplantación: quien se queda con el id de la sala tras un corte no engaña al invitado', async () => {
  const { red, host, inv } = await conectados();
  // El host desaparece del servidor de señalización y un impostor (que sabe el código) ocupa su id
  host.t.cerrar();
  red.entregar();
  assert.equal(inv.estado, ESTADO.RECONECTANDO);
  const falso = await new SalaHost(red.transporte(), CODIGO, { nombre: 'Ana' }).abrir();
  // El impostor imita a un host que "vuelve": conoce el token del invitado (le llega en el HOLA)
  falso.estado = ESTADO.RECONECTANDO;
  falso.token = inv.token;
  falso.secreto = 'zzzzz-zzzzz'; // no conoce el de verdad
  await correr(red, [falso, inv], 0, 4000);
  assert.equal(inv.estado, ESTADO.CERRADO);
  assert.equal(inv.error, 'SUPLANTACION');
  assert.match(textoError(inv.error), /no es el host/);
});

test('recargar la pestaña: el invitado vuelve con su sesión guardada y el host lo reconoce', async () => {
  const { red, host, inv } = await conectados();
  const sesion = inv.sesion;
  assert.ok(sesion && sesion.token && sesion.secretoHost);
  inv.t.cerrar(); // la pestaña se recarga: la conexión vieja desaparece
  red.entregar();
  assert.equal(host.estado, ESTADO.RECONECTANDO);
  const otra = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Leo', sesion: JSON.parse(JSON.stringify(sesion)) });
  await otra.unirse();
  await correr(red, [host, otra], 0, 500);
  assert.equal(otra.estado, ESTADO.CONECTADO);
  assert.equal(otra.reconexiones, 1, 'cuenta como vuelta, no como partida nueva');
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.equal(host.reconexiones, 1);
});

test('una sesión guardada inventada o rota no sirve para colarse', async () => {
  const { red, host } = await conectados();
  for (const sesion of [{ token: 'aaaaa-aaaaa', secretoHost: 'bbbbb-bbbbb' }, { token: 1, secretoHost: [] }, 'x']) {
    const intruso = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Eva', sesion });
    await intruso.unirse();
    await correr(red, [host, intruso], 0, 300);
    assert.equal(intruso.estado, ESTADO.CERRADO);
    assert.equal(intruso.error, 'LLENA');
  }
  assert.equal(host.estado, ESTADO.CONECTADO);
});

test('fin de ronda online: se sigue cuando confirman los dos, o 10 s después del primero', async () => {
  const { FinCompartido, ESPERA_FIN_S } = await import('../../docs/js/red/host.js');
  const f = new FinCompartido();
  assert.equal(f.listo(60), false, 'si no confirma nadie, no sigue solo');
  f.marcar('host', 1);
  assert.equal(f.listo(2), false, 'uno solo no basta');
  f.marcar('invitado', 3);
  assert.equal(f.listo(3), true);
  f.reiniciar();
  f.marcar('invitado', 2);
  assert.equal(f.listo(2 + ESPERA_FIN_S - 0.1), false);
  assert.equal(f.listo(2 + ESPERA_FIN_S), true, 'el que espera no se queda colgado');
});

test('ping: el menor de las últimas medidas (un eco retrasado suelto no lo infla)', async () => {
  const { MEDIDAS_PING } = await import('../../docs/js/red/sala.js');
  const { red, host, inv } = await conectados();
  let t = await correr(red, [host, inv], 0, 3000);
  const normal = host.ping;
  // El invitado responde un latido con un eco viejo (simula 900 ms de retraso)
  host.enlace.ahora = t + 900;
  inv.enlace.con.enviar(escribir(msg.latido(t + 1, t)));
  red.entregar();
  assert.equal(host.ping, normal, 'una medida mala no cambia el ping usado');
  assert.ok(MEDIDAS_PING >= 3);
});
