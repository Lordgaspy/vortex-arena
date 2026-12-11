/**
 * Seguridad del juego frente a ataques típicos de apps web (11-dic), aplicados a lo que hay aquí:
 * una web estática con online P2P. Cada test cubre un ataque concreto y falla con el código anterior.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADO, MENSAJES_POR_SEG, RAFAGA_MENSAJES, SalaHost, SalaInvitado } from '../../docs/js/red/sala.js';
import { escribir, msg } from '../../docs/js/red/protocolo.js';
import { crearRed } from './red-falsa.mjs';

const CODIGO = 'abcde-fghjk';

async function conectados() {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO, { nombre: 'Ana' }).abrir();
  const inv = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Leo' });
  await inv.unirse();
  red.entregar();
  return { red, host, inv };
}

test('inundación: 10.000 mensajes de golpe no llegan al juego; solo una ráfaga acotada', async () => {
  const { red, host, inv } = await conectados();
  let recibidos = 0;
  host.on('mensaje', () => recibidos++);
  for (let s = 0; s < 10000; s++) inv.enlace.con.enviar(escribir(msg.input(s, [0, 0])));
  red.entregar();
  assert.ok(recibidos <= RAFAGA_MENSAJES, `pasaron ${recibidos}`);
  assert.ok(host.enlace.descartados >= 10000 - RAFAGA_MENSAJES);
  assert.equal(host.estado, ESTADO.CONECTADO, 'la sala sigue en pie');
  // Pasado un segundo vuelve a haber sitio: el límite no corta la partida para siempre
  host.tick(1000);
  inv.enviar(msg.input(20000, [0, 0]));
  red.entregar();
  assert.equal(host.estado, ESTADO.CONECTADO);
  assert.ok(recibidos > 0);
});

test('inundación: el ritmo de un jugador real (60 INPUT/s + latidos) nunca se recorta', async () => {
  const { red, host, inv } = await conectados();
  let recibidos = 0;
  host.on('mensaje', () => recibidos++);
  let s = 0;
  for (let t = 0; t <= 10000; t += 1000 / 60) {
    host.tick(t);
    inv.tick(t);
    inv.enviar(msg.input(s++, [0, 0]));
    red.entregar();
  }
  assert.equal(host.enlace.descartados, 0);
  assert.equal(recibidos, s);
  assert.ok(MENSAJES_POR_SEG >= 2 * 30 + 10, 'cabe el doble de las fotos del host');
});
