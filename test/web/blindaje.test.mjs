/**
 * Auditoría de seguridad y robustez (dic. 2026): un test por fallo encontrado.
 * Cada test falla con el código anterior a la corrección y pasa con el actual.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { escribir, fotoEvento, leer, limpiarNombre, msg } from '../../docs/js/red/protocolo.js';
import {
  ColaInputs,
  MARGEN_MAX_LANZ,
  MAX_PENDIENTES as MAX_ACC,
  margenLanzamiento,
  potenciaCreible,
  potenciaEn,
} from '../../docs/js/red/host.js';
import { BufferSnaps, MAX_EVENTOS_COLA } from '../../docs/js/red/invitado.js';
import { ESPERA_SALUDO_MS, ESTADO, MAX_PENDIENTES, SalaHost, SalaInvitado } from '../../docs/js/red/sala.js';
import { crearTransportePeerJS } from '../../docs/js/red/transporte-peerjs.js';
import { CAT, CATALOGO, crearBey } from '../../docs/js/modelo.js';
import { REC, RIVALES } from '../../docs/js/partida.js';
import { SND } from '../../docs/js/audio.js';
import { fijarIdioma, idiomaActual, t } from '../../docs/js/i18n.js';
import { crearRed } from './red-falsa.mjs';

const CODIGO = 'abcde-fghjk';
const bey = () => crearBey('T', CAT.map(c => CATALOGO[c][1]));
const ida = m => leer(escribir(m));
const snapCon = ev => {
  const base = msg.snap({ tick: 1, ack: -1, fase: 'COMBATE', tf: 0, pj: 0, pr: 0, ronda: 1, j: bey(), r: bey() });
  return { ...base, ev };
};
const choque = { t: 'CHOQUE', x: 1, y: 2, nx: 1, ny: 0, int: 3, origen: 'j' };

// ---- Protocolo ----------------------------------------------------------------------------------

test('eventos de una foto: solo tipos conocidos y con sus campos (antes "constructor" pasaba)', () => {
  assert.ok(ida(snapCon([choque])), 'un choque completo es válido');
  assert.equal(ida(snapCon([{ ...choque, t: 'constructor' }])), null);
  assert.equal(ida(snapCon([{ ...choque, t: 'toString' }])), null);
  assert.equal(ida(snapCon([{ t: 'CHOQUE', origen: 'j' }])), null, 'choque sin coordenadas');
  assert.equal(ida(snapCon([{ ...choque, origen: undefined }])), null, 'choque sin origen');
  assert.equal(ida(snapCon([{ ...choque, int: 5000 }])), null, 'intensidad absurda');
  assert.equal(ida(snapCon([{ ...choque, crit: 'si' }])), null);
  assert.equal(ida(snapCon([{ t: 'ESTALLIDO', x: 0, y: 0 }])), null, 'estallido sin origen');
  assert.ok(ida(snapCon([{ t: 'ESTALLIDO', x: 0, y: 0, origen: 'r' }])));
  assert.ok(ida(snapCon([{ t: 'PARED', x: 0, y: 0, nx: 1, ny: 0, int: 0.7 }])));
});

test('el host recorta la intensidad al mandarla: un choque real nunca hace descartar la foto', () => {
  const j = bey(), r = bey();
  const e = fotoEvento({ t: 'CHOQUE', x: 0, y: 0, nx: 1, ny: 0, int: 99999, origen: j }, j, r);
  assert.ok(ida(snapCon([e])));
});

test('HOLA: el token de reconexión debe tener formato de código (antes valía "")', () => {
  assert.ok(ida(msg.hola('Leo')), 'el token por defecto es válido');
  assert.equal(ida({ ...msg.hola('Leo'), token: '' }), null);
  assert.equal(ida({ ...msg.hola('Leo'), token: 'undefined' }), null);
});

test('limpiarNombre: quita bidi y ancho cero, y no parte emojis', () => {
  assert.equal(limpiarNombre('‮odnum aloH'), 'odnum aloH', 'U+202E daba la vuelta al nombre');
  assert.equal(limpiarNombre('A​na﻿'), 'Ana');
  assert.equal(limpiarNombre('​​'), 'Jugador');
  const n = limpiarNombre('x'.repeat(15) + '😀');
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(n), 'sin mitades de emoji');
  assert.ok(n.length <= 16);
  assert.equal(limpiarNombre('😀'.repeat(10)), '😀'.repeat(8));
});

// ---- Host e invitado ----------------------------------------------------------------------------

test('ColaInputs: un invitado que inunda de acciones no hace crecer la cola sin límite', () => {
  const c = new ColaInputs();
  for (let s = 0; s < 1000; s++) c.meter(ida(msg.input(s, [0, 0], Array(8).fill('ACCION'))));
  assert.ok(c.tomar().acciones.length <= MAX_ACC);
});

test('BufferSnaps: los eventos sin dibujar no se acumulan sin fin', () => {
  const b = new BufferSnaps();
  for (let i = 0; i < 100; i++) b.meter({ tick: i, ev: Array(32).fill(choque) }, i);
  assert.ok(b.eventosNuevos().length <= MAX_EVENTOS_COLA);
});

test('lanzamiento: el host no acepta una potencia que la barra no ha tenido', () => {
  // A los 0,05 s la barra está casi a cero: un invitado trucado mandaba 1.0 siempre
  assert.ok(potenciaCreible(1, 0.05, 0.35) < 0.05);
  // Una potencia real de hace 0,2 s pasa intacta
  const real = potenciaEn(1.0);
  assert.equal(potenciaCreible(real, 1.2, 0.35), real);
  // Si en la ventana hubo un pico, 1.0 es legítimo
  const pico = Math.PI / 4.4;
  assert.equal(potenciaCreible(1, pico + 0.1, 0.35), 1);
});

test('lanzamiento: el invitado no puede ampliar la ventana de potencia inflando su ping (auditoría #40)', () => {
  // Retrasando los ecos del latido, el ping medido sube; antes la ventana llegaba a 1 s
  assert.equal(margenLanzamiento(5000), MARGEN_MAX_LANZ);
  assert.ok(margenLanzamiento(null) <= MARGEN_MAX_LANZ);
  assert.ok(margenLanzamiento(NaN) <= MARGEN_MAX_LANZ);
  // A 1,4 s el último pico (0,71 s) queda fuera de 0,45 s: no se acepta un 1.0 (con 1 s de ventana, sí)
  assert.ok(potenciaCreible(1, 1.4, margenLanzamiento(5000)) < 0.8);
  // Un invitado honrado con 80 ms de ping que fijó en el pico 0,25 s antes sigue teniendo su 1.0
  assert.equal(potenciaCreible(1, Math.PI / 4.4 + 0.25, margenLanzamiento(80)), 1);
});

// ---- Sala -------------------------------------------------------------------------------------

/** Conexión hecha a mano contra el host (como un cliente trucado). */
async function crudo(red) {
  const tr = red.transporte();
  await tr.abrir(null);
  const con = await tr.conectar('vortex-arena-' + CODIGO);
  const c = { con, llega: [], cerrada: false };
  con.alMensaje(x => c.llega.push(JSON.parse(x)));
  con.alCerrar(() => (c.cerrada = true));
  red.entregar();
  return c;
}

test('sala: una conexión que solo manda latidos y nunca saluda no bloquea la sala', async () => {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO, { nombre: 'Ana' }).abrir();
  const malo = await crudo(red);
  let ms = 0;
  for (; ms <= ESPERA_SALUDO_MS + 1000; ms += 500) {
    malo.con.enviar(escribir(msg.latido(ms)));
    host.tick(ms);
    red.entregar();
  }
  assert.ok(malo.cerrada, 'el host la cierra al agotar la espera del saludo');
  assert.equal(host.estado, ESTADO.ESPERANDO);
  const inv = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Leo', ahora: ms });
  await inv.unirse();
  red.entregar();
  assert.equal(host.estado, ESTADO.CONECTADO, 'el invitado de verdad puede entrar');
  assert.equal(inv.rival, 'Ana');
});

test('sala: en plena partida, las conexiones que no saludan se cierran (sin fugas)', async () => {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO, { nombre: 'Ana' }).abrir();
  const inv = new SalaInvitado(red.transporte(), CODIGO, { nombre: 'Leo' });
  await inv.unirse();
  red.entregar();
  const malos = [await crudo(red), await crudo(red)];
  for (let ms = 0; ms <= ESPERA_SALUDO_MS + 1000; ms += 250) {
    host.tick(ms);
    inv.tick(ms);
    red.entregar();
  }
  assert.ok(malos.every(m => m.cerrada));
  assert.equal(host.pendientes.size, 0);
  assert.equal(host.estado, ESTADO.CONECTADO, 'la partida sigue');
});

test('sala: como mucho MAX_PENDIENTES saludos a la vez; el resto recibe "sala llena"', async () => {
  const red = crearRed();
  const host = await new SalaHost(red.transporte(), CODIGO).abrir();
  const inv = new SalaInvitado(red.transporte(), CODIGO);
  await inv.unirse();
  red.entregar();
  for (let i = 0; i < MAX_PENDIENTES; i++) await crudo(red);
  const sobra = await crudo(red);
  red.entregar();
  assert.deepEqual(sobra.llega, [{ t: 'ADIOS', motivo: 'LLENA' }]);
  assert.equal(host.estado, ESTADO.CONECTADO);
});

// ---- Transporte PeerJS -------------------------------------------------------------------------

/** PeerJS falso: lo justo para crearTransportePeerJS. */
function peerFalso() {
  const emisor = () => {
    const ls = {};
    return {
      on(ev, cb) {
        (ls[ev] ??= []).push(cb);
        return this;
      },
      once(ev, cb) {
        const f = (...a) => {
          this.off(ev, f);
          cb(...a);
        };
        return this.on(ev, f);
      },
      off(ev, cb) {
        ls[ev] = (ls[ev] ?? []).filter(x => x !== cb);
      },
      emit(ev, ...a) {
        for (const cb of [...(ls[ev] ?? [])]) cb(...a);
      },
    };
  };
  const creados = { peers: [], dcs: [] };
  class Peer {
    constructor(id) {
      Object.assign(this, emisor());
      this.id = typeof id === 'string' ? id : 'anon';
      creados.peers.push(this);
      Peer.ultimo = this;
      queueMicrotask(() => this.emit('open', this.id));
    }
    connect() {
      const dc = { ...emisor(), cerrado: false, open: false, close() {
        this.cerrado = true;
      } };
      creados.dcs.push(dc);
      return dc;
    }
    destroy() {}
  }
  return { Peer, creados, emisor };
}

test('transporte: un intento de conexión fallido cierra su canal (antes quedaba abierto)', async () => {
  const { Peer, creados } = peerFalso();
  globalThis.Peer = Peer;
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const tr = crearTransportePeerJS({});
    await tr.abrir(null);
    const p = tr.conectar('vortex-arena-' + CODIGO);
    mock.timers.tick(20000); // NAT cerrado: nunca se abre
    await assert.rejects(p, { tipo: 'webrtc' });
    assert.equal(creados.dcs[0].cerrado, true);
    // Y un error ICE también lo cierra
    const p2 = tr.conectar('vortex-arena-' + CODIGO);
    creados.dcs[1].emit('iceStateChanged', 'failed');
    await assert.rejects(p2, { tipo: 'webrtc' });
    assert.equal(creados.dcs[1].cerrado, true);
  } finally {
    mock.timers.reset();
    delete globalThis.Peer;
  }
});

test('transporte: una conexión entrante que nunca se abre se cierra; solo pasa texto', async () => {
  const { Peer, emisor } = peerFalso();
  globalThis.Peer = Peer;
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const tr = crearTransportePeerJS({});
    const entrantes = [];
    tr.alEntrante(c => entrantes.push(c));
    await tr.abrir('vortex-arena-' + CODIGO);
    const nuevoDc = (serialization = 'json') => ({ ...emisor(), serialization, cerrado: false, open: true, close() {
      this.cerrado = true;
    }, send() {} });
    const colgado = nuevoDc();
    const bueno = nuevoDc();
    const binario = nuevoDc('binary');
    const host = Peer.ultimo; // el Peer del transporte (no se expone)
    host.emit('connection', colgado);
    host.emit('connection', bueno);
    host.emit('connection', binario);
    assert.equal(binario.cerrado, true, 'otra serialización se cierra sin esperar');
    bueno.emit('open');
    mock.timers.tick(20000);
    assert.equal(colgado.cerrado, true, 'el que nunca abrió se cierra');
    assert.equal(bueno.cerrado, false, 'el que abrió sigue');
    const llega = [];
    entrantes[0].alMensaje(x => llega.push(x));
    bueno.emit('data', { t: 'INPUT' });
    bueno.emit('data', new ArrayBuffer(4));
    bueno.emit('data', '{"t":"LATIDO"}');
    assert.deepEqual(llega, ['{"t":"LATIDO"}']);
  } finally {
    mock.timers.reset();
    delete globalThis.Peer;
  }
});

// ---- Partida, audio e idioma ------------------------------------------------------------------

test('récords: un localStorage corrupto o editado a mano no da NaN', () => {
  const antes = globalThis.localStorage;
  const con = v => {
    globalThis.localStorage = { getItem: () => v, setItem() {} };
    return REC.get();
  };
  try {
    for (const v of ['5', '"hola"', '[1,2]', 'true', '{"mejor":"x","ganados":-3}', '{"mejor":1e308,"ganados":2.5}', '{', null]) {
      const r = con(v);
      assert.ok(Number.isInteger(r.mejor) && r.mejor >= 0 && r.mejor <= RIVALES.length, `${v} → ${JSON.stringify(r)}`);
      assert.ok(Number.isInteger(r.ganados) && r.ganados >= 0, `${v} → ${JSON.stringify(r)}`);
    }
    assert.deepEqual(con('{"mejor":2,"ganados":3}'), { mejor: 2, ganados: 3 });
  } finally {
    globalThis.localStorage = antes;
  }
});

test('audio: un nombre de sonido como "constructor" no rompe (antes lanzaba y congelaba el juego)', () => {
  class Buf {}
  const fuente = () => ({
    playbackRate: {},
    connect() {},
    start() {},
    set buffer(v) {
      if (!(v instanceof Buf)) throw new TypeError('no es un AudioBuffer');
    },
  });
  const antes = { ctx: SND.ctx, buf: SND.buf, master: SND.master, mudo: SND.mudo };
  Object.assign(SND, {
    ctx: { createBufferSource: fuente, createGain: () => ({ gain: {}, connect() {} }) },
    buf: { CHOQUE: new Buf() },
    master: {},
    mudo: false,
  });
  try {
    for (const n of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 42]) assert.doesNotThrow(() => SND.play(n), String(n));
    assert.doesNotThrow(() => SND.play('CHOQUE', 3));
  } finally {
    Object.assign(SND, antes);
  }
});

test('idioma: un nombre como "constructor" se pinta tal cual en inglés', () => {
  const antes = idiomaActual();
  fijarIdioma('en');
  try {
    for (const s of ['constructor', 'toString', '__proto__', 'valueOf']) assert.equal(t(s), s);
  } finally {
    fijarIdioma(antes);
  }
});

// ---- HTML ---------------------------------------------------------------------------------------

test('index.html: política CSP que solo permite JS propio', () => {
  const html = readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8');
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(csp, 'hay CSP');
  const reglas = Object.fromEntries(csp[1].split(';').map(r => r.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
  assert.deepEqual(reglas['script-src'], ["'self'",  'https://gc.zgo.at']);
  assert.deepEqual(reglas['object-src'], ["'none'"]);
  assert.ok(reglas['connect-src'].includes('wss://0.peerjs.com'), 'el online puede hablar con el servidor de salas');
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'sin <script> inline');
  // Auditoría v2 (M): estilos en docs/estilo.css, sin 'unsafe-inline'
  assert.deepEqual(reglas['style-src'], ["'self'"]);
  assert.ok(!/<style\b/.test(html), 'sin <style> inline');
  assert.ok(!/<[^>]+\sstyle\s*=/.test(html), 'sin atributos style=');
  assert.ok(existsSync(new URL('../../docs/estilo.css', import.meta.url)), 'hay hoja de estilos');
  // Auditoría P0 (#40): ni Google Fonts ni localhost en la política de producción
  assert.deepEqual(reglas['font-src'], ["'self'"]);
  for (const [k, v] of Object.entries(reglas))
    assert.ok(!v.some(o => /googleapis|gstatic|localhost/.test(o)), `${k} no permite orígenes externos de más`);
});

test('index.html: no carga nada de otros dominios (fuente propia en docs/fonts)', () => {
  const html = readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8');
  // Toda etiqueta que carga algo (link, script, img) apunta a una ruta relativa, salvo rel="license"
  for (const [etiqueta] of html.matchAll(/<(?:link|script|img)\b[^>]*>/g)) {
    if (/\brel="license"|gc\.zgo\.at/.test(etiqueta)) continue;
    const url = etiqueta.match(/\b(?:href|src)="([^"]+)"/)?.[1];
    if (url) assert.ok(!/^(?:https?:)?\/\//.test(url), `recurso externo: ${etiqueta}`);
  }
  for (const f of ['rajdhani-500-latin.woff2', 'rajdhani-700-latin.woff2', 'OFL.txt'])
    assert.ok(existsSync(new URL('../../docs/fonts/' + f, import.meta.url)), `falta docs/fonts/${f}`);
});
