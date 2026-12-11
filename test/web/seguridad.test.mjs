/**
 * Seguridad del juego frente a ataques típicos de apps web (11-dic), aplicados a lo que hay aquí:
 * una web estática con online P2P. Cada test cubre un ataque concreto y falla con el código anterior.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADO, MENSAJES_POR_SEG, RAFAGA_MENSAJES, SalaHost, SalaInvitado } from '../../docs/js/red/sala.js';
import { DEL_HOST, DEL_INVITADO, escribir, leer, msg } from '../../docs/js/red/protocolo.js';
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

const PEONZA = { x: 0, y: 0, vx: 0, vy: 0, ang: 0, rpm: 1000, rpmMax: 1000, integridad: 100, espiritu: 0, esp: 0, estado: 'GIRANDO' };
const SNAP = msg.snap({ tick: 1, ack: -1, fase: 'COMBATE', tf: 1, pj: 0, pr: 0, ronda: 1, j: PEONZA, r: PEONZA });

test('hacerse host: el host no entrega mensajes que solo puede mandar el host', async () => {
  const { red, host, inv } = await conectados();
  const llega = [];
  host.on('mensaje', m => llega.push(m.t));
  // Invitado trucado: intenta imponer una partida, una foto y una bienvenida
  inv.enlace.con.enviar(escribir(msg.partida('PLANO', [2, 2, 2, 2], [0, 0, 0, 0])));
  inv.enlace.con.enviar(escribir(SNAP));
  inv.enlace.con.enviar(escribir(msg.bienvenida('Admin')));
  inv.enviar(msg.seleccion([1, 1, 1, 1]));
  red.entregar();
  assert.deepEqual(llega, ['SELECCION']);
  assert.equal(host.estado, ESTADO.CONECTADO);
});

test('hacerse host: el invitado no entrega mensajes que solo puede mandar el invitado', async () => {
  const { red, host, inv } = await conectados();
  const llega = [];
  inv.on('mensaje', m => llega.push(m.t));
  host.enlace.con.enviar(escribir(msg.input(0, [1, 0], ['ACCION'])));
  host.enlace.con.enviar(escribir(msg.lanzamiento(0, 1)));
  host.enlace.con.enviar(escribir(msg.seleccion([0, 0, 0, 0])));
  host.enviar(SNAP);
  red.entregar();
  assert.deepEqual(llega, ['SNAP']);
});

test('roles: cada tipo del protocolo lo puede mandar al menos un lado, y solo ADIOS y LATIDO los dos', () => {
  const comunes = DEL_HOST.filter(t => DEL_INVITADO.includes(t)).sort();
  assert.deepEqual(comunes, ['ADIOS', 'LATIDO']);
  assert.equal(leer(escribir(SNAP), DEL_INVITADO), null);
  assert.equal(leer(escribir(SNAP), DEL_HOST).t, 'SNAP');
  assert.equal(leer(escribir(SNAP)).t, 'SNAP', 'sin lista, como antes');
});

// ---- Vigilancia estática de docs/ (lo que publica GitHub Pages) -------------------------------

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const DOCS = new URL('../../docs/', import.meta.url).pathname;
function ficheros(dir, ext) {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return ficheros(p, ext);
    return ext.some(e => n.endsWith(e)) ? [p] : [];
  });
}

test('script en el nombre: el código del juego no usa sumideros de HTML ni de código', () => {
  // Todo texto de fuera (nombres, mensajes) se pinta con textContent o en el canvas; esto impide
  // que alguien meta mañana un innerHTML con el nombre del rival. La CSP es la segunda barrera.
  const PELIGROSOS = [
    /\.innerHTML\s*=/,
    /\.outerHTML\s*=/,
    /insertAdjacentHTML/,
    /document\.write/,
    /\beval\s*\(/,
    /new\s+Function\s*\(/,
    /set(?:Timeout|Interval)\s*\(\s*['"`]/,
    /\.srcdoc\s*=/,
    /createContextualFragment/,
  ];
  for (const f of ficheros(join(DOCS, 'js'), ['.js'])) {
    const codigo = readFileSync(f, 'utf8');
    for (const re of PELIGROSOS) assert.ok(!re.test(codigo), `${relative(DOCS, f)} usa ${re}`);
  }
});

test('index.html: sin manejadores en línea ni enlaces javascript: (la CSP los bloquearía y romperían)', () => {
  const html = readFileSync(join(DOCS, 'index.html'), 'utf8');
  assert.ok(!/<[^>]+\son[a-z]+\s*=/i.test(html), 'atributo on...= en una etiqueta');
  assert.ok(!/javascript:/i.test(html), 'enlace javascript:');
  for (const a of html.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? [])
    assert.match(a, /rel="[^"]*noopener/, `${a} sin rel="noopener"`);
});

test('API key en el navegador: docs/ no contiene claves ni tokens (todo lo que hay ahí es público)', () => {
  const CLAVES = [
    [/AKIA[0-9A-Z]{16}/, 'AWS'],
    [/\bsk-[A-Za-z0-9_-]{20,}/, 'OpenAI/Anthropic'],
    [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub'],
    [/AIza[0-9A-Za-z_-]{35}/, 'Google'],
    [/-----BEGIN [A-Z ]*PRIVATE KEY/, 'clave privada'],
    [/\bxox[baprs]-[A-Za-z0-9-]{10,}/, 'Slack'],
    [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./, 'JWT (p. ej. service_role de Supabase)'],
    [/\b(?:sk|rk)_live_[A-Za-z0-9]{10,}/, 'Stripe'],
  ];
  for (const f of ficheros(DOCS, ['.js', '.html', '.md', '.json', '.txt', '.svg'])) {
    const texto = readFileSync(f, 'utf8');
    for (const [re, que] of CLAVES) assert.ok(!re.test(texto), `${relative(DOCS, f)}: parece una clave de ${que}`);
  }
});

test('PeerJS: el fichero copiado es el de npm 1.5.4 y se carga con su huella SRI', async () => {
  const bytes = readFileSync(join(DOCS, 'vendor', 'peerjs-1.5.4.min.js'));
  // sha256 de package/dist/peerjs.min.js en registry.npmjs.org/peerjs/-/peerjs-1.5.4.tgz (11-dic-2026)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'ad5d8870d1e389914f9cba8d35be313c4327c69ee0a221e482e9bf7621136fe5');
  const { SRI_PEERJS, URL_PEERJS } = await import('../../docs/js/red/transporte-peerjs.js');
  assert.equal(SRI_PEERJS, 'sha384-' + createHash('sha384').update(bytes).digest('base64'));
  assert.match(URL_PEERJS, /vendor\/peerjs-1\.5\.4\.min\.js$/);
  // Ningún módulo del juego carga código de otro dominio
  for (const f of ficheros(join(DOCS, 'js'), ['.js']))
    assert.ok(!/(?:import\s*\(|from\s+)['"]https?:/.test(readFileSync(f, 'utf8')), `${relative(DOCS, f)} importa de fuera`);
});
