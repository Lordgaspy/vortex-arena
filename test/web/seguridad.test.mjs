/**
 * Seguridad del juego frente a ataques típicos de apps web (11-dic), aplicados a lo que hay aquí:
 * una web estática con online P2P. Cada test cubre un ataque concreto y falla con el código anterior.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BYTES_POR_SEG, ESTADO, MENSAJES_POR_SEG, RAFAGA_BYTES, RAFAGA_MENSAJES, SalaHost, SalaInvitado } from '../../docs/js/red/sala.js';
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

// ---- Engañar a la IA y trampas desde la consola -----------------------------------------------

import { crearIA } from '../../docs/js/ia.js';
import { crearObservador } from '../../docs/js/patrones.js';
import { acotarMando, mover } from '../../docs/js/fisica.js';
import { CAT, CATALOGO, crearBey, usarEstadio } from '../../docs/js/modelo.js';

const peonza = () => crearBey('X', CAT.map(c => CATALOGO[c][0]));
const RAROS = [NaN, Infinity, -Infinity, 1e308, -1e308, 0, -0, 1e-300];

test('engañar a la IA: con un rival en un estado imposible su mando es siempre finito y de módulo ≤ 1', () => {
  usarEstadio('CLASICO');
  let semilla = 7;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  for (const dificultad of ['FACIL', 'NORMAL', 'DIFICIL']) {
    const ia = crearIA({ dificultad, azar });
    ia.lanzamiento();
    const yo = peonza(),
      rv = peonza();
    for (let i = 0; i < 400; i++) {
      const raro = () => RAROS[Math.floor(azar() * RAROS.length)];
      Object.assign(rv, { x: raro(), y: raro(), vx: raro(), vy: raro() });
      const [ix, iy] = ia.inclinacion(yo, rv, 1 / 60);
      assert.ok(Number.isFinite(ix) && Number.isFinite(iy), `${dificultad}: mando ${ix},${iy}`);
      assert.ok(Math.hypot(ix, iy) <= 1 + 1e-9);
      ia.quiereEspecial(yo, rv, 1 / 60); // no lanza
    }
  }
});

test('engañar a la IA: una muestra imposible no envenena para siempre lo que sabe de tu estilo', () => {
  const obs = crearObservador();
  const yo = { x: 0, y: 0 },
    rv = { x: 100, y: 0, vx: -400, vy: 0 }; // carga contra ella
  obs.observar(yo, { x: NaN, y: 0, vx: Infinity, vy: 0 }, 1 / 60);
  obs.observar(yo, rv, NaN);
  for (let i = 0; i < 60 * 6; i++) obs.observar(yo, rv, 1 / 60);
  for (const v of Object.values(obs.rasgos)) assert.ok(v >= 0 && v <= 1, `rasgo ${v}`);
  assert.equal(obs.estilo, 'AGRESIVO', 'sigue reconociendo la carga');
});

test('trampa desde la consola: un mando gigante o NaN no da más fuerza ni rompe la peonza', () => {
  usarEstadio('CLASICO');
  assert.deepEqual(acotarMando(NaN, 1), [0, 0]);
  assert.deepEqual(acotarMando(50, 0), [1, 0]);
  assert.deepEqual(acotarMando(0.3, -0.4), [0.3, -0.4]);
  const normal = peonza(),
    trucada = peonza();
  for (const b of [normal, trucada]) Object.assign(b, { x: 0, y: 0, vx: 0, vy: 0 });
  for (let i = 0; i < 30; i++) {
    mover(normal, [1, 0], 1 / 60);
    mover(trucada, [50, 0], 1 / 60);
  }
  assert.ok(Math.abs(trucada.vx - normal.vx) < 1e-9, 'misma aceleración que con el mando a tope');
  const b = peonza();
  for (let i = 0; i < 30; i++) mover(b, [NaN, Infinity], 1 / 60);
  for (const k of ['x', 'y', 'vx', 'vy', 'rpm']) assert.ok(Number.isFinite(b[k]), `${k} = ${b[k]}`);
});

// ---- 16-dic: lo nuevo desde el 11-dic (animales, efectos, sonido real) ante un host trucado ----
// El invitado convierte cada evento del host en efectos y sonido (online.js → procesarEvento). El
// protocolo ya limita a 32 eventos por foto y la sala a 120 fotos/s, pero eso son ~3.800 eventos
// por segundo: sin topes en efectos y audio, la memoria y las voces crecían sin freno.

test('host trucado: mil estallidos no hacen crecer sin fin partículas ni ondas', async () => {
  const { MAX_ONDAS, MAX_PARTICULAS, crearFX } = await import('../../docs/js/efectos.js');
  const fx = crearFX();
  for (let i = 0; i < 1000; i++) {
    fx.fragmentos(0, 0, ['#fff', '#f00', '#0f0', '#00f']);
    fx.chispas(0, 0, 1, 0, 50, '#fff');
    fx.onda(0, 0, 220, 0.7, '#fff');
    fx.onda(0, 0, 150, 0.5, '#f00');
  }
  assert.ok(fx.parts.length <= MAX_PARTICULAS, `partículas: ${fx.parts.length}`);
  assert.ok(fx.ondas.length <= MAX_ONDAS, `ondas: ${fx.ondas.length}`);
  fx.update(1 / 60);
  assert.ok(fx.ondas.length > 0, 'las ondas recientes siguen pintándose');
});

test('host trucado: una lluvia de sonidos no pasa de MAX_VOCES a la vez y luego vuelve a sonar', async () => {
  const { MAX_VOCES, SND } = await import('../../docs/js/audio.js');
  let sonando = 0;
  const ctx = {
    currentTime: 0,
    createBufferSource: () => ({ playbackRate: {}, connect() {}, start: () => sonando++ }),
    createGain: () => ({ gain: {}, connect() {} }),
  };
  const antes = { ctx: SND.ctx, buf: SND.buf, real: SND.real, master: SND.master, mudo: SND.mudo, voces: SND.voces };
  Object.assign(SND, { ctx, master: {}, mudo: false, buf: { CHOQUE: { duration: 0.3 } }, real: {}, voces: [] });
  try {
    for (let i = 0; i < 5000; i++) SND.play('CHOQUE', 3);
    assert.equal(sonando, MAX_VOCES);
    ctx.currentTime = 1; // los choques duran 0,3 s: ya han acabado
    SND.play('CHOQUE', 3);
    assert.equal(sonando, MAX_VOCES + 1, 'al acabar las voces, vuelve a sonar');
  } finally {
    Object.assign(SND, antes);
  }
});

test('siluetas: un nombre heredado ("constructor") no es un animal ni rompe el render', async () => {
  const { ANIMALES } = await import('../../docs/js/modelo.js');
  const { siluetaDe } = await import('../../docs/js/siluetas.js');
  for (const n of ['constructor', 'toString', '__proto__', 'hasOwnProperty', '', null, 7])
    assert.deepEqual(siluetaDe(n), [], String(n));
  for (const n of Object.values(ANIMALES).flatMap(Object.values)) assert.ok(siluetaDe(n).length > 0, n);
});

test('inundación por tamaño: pocos mensajes muy grandes también se cortan (límite de bytes)', async () => {
  const { red, host, inv } = await conectados();
  // 100 textos de 15 KB (cabrían en el límite de mensajes, pero son 1,5 MB)
  const grande = escribir({ t: 'LATIDO', ms: 1, eco: null, relleno: 'x'.repeat(15000) });
  for (let i = 0; i < 100; i++) inv.enlace.con.enviar(grande);
  red.entregar();
  assert.ok(host.enlace.descartados >= 100 - Math.ceil(RAFAGA_BYTES / grande.length), `descartados ${host.enlace.descartados}`);
  assert.equal(host.estado, ESTADO.CONECTADO);
});

test('el tráfico real del host (30 SNAP/s con eventos) cabe de sobra en el límite de bytes', () => {
  const ev = Array.from({ length: 8 }, () => ({ t: 'CHOQUE', x: 123.45, y: -67.89, nx: 0.71, ny: -0.71, int: 12.34, origen: 'j', crit: true }));
  const snap = escribir({ ...SNAP, ev });
  assert.ok(snap.length * 30 * 2 < BYTES_POR_SEG, `un SNAP pesa ${snap.length} bytes`);
});

test('el transporte solo acepta conexiones con serialización JSON', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../docs/js/red/transporte-peerjs.js', import.meta.url), 'utf8');
  assert.match(src, /dc\.serialization !== SERIALIZACION/);
  const { SERIALIZACION } = await import('../../docs/js/red/transporte-peerjs.js');
  assert.equal(SERIALIZACION, 'json');
});

test('privacidad: "ocultar mi IP" fuerza solo candidatos relay con los servidores de PeerJS', async () => {
  const { ICE_PEERJS, opcionesRelay } = await import('../../docs/js/red/transporte-peerjs.js');
  const o = opcionesRelay({ host: 'x' });
  assert.equal(o.host, 'x', 'respeta el resto de opciones');
  assert.equal(o.config.iceTransportPolicy, 'relay');
  assert.ok(o.config.iceServers.some(s => [].concat(s.urls).some(u => u.startsWith('turn:'))), 'hay un TURN');
  assert.deepEqual(o.config.iceServers, ICE_PEERJS);
  // Con servidores propios (pruebas o un TURN de pago), se usan esos
  const propio = opcionesRelay({ config: { iceServers: [{ urls: 'turn:mio' }] } });
  assert.deepEqual(propio.config.iceServers, [{ urls: 'turn:mio' }]);
  // Y la copia de los servidores de PeerJS coincide con los de la librería
  const { readFileSync } = await import('node:fs');
  const lib = readFileSync(new URL('../../docs/vendor/peerjs-1.5.4.min.js', import.meta.url), 'utf8');
  for (const s of ICE_PEERJS) for (const u of [].concat(s.urls)) assert.ok(lib.includes(u), `${u} está en PeerJS`);
});
