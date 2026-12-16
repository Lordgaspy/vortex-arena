/**
 * Sonido: las grabaciones existen, pesan poco, tienen licencia apuntada y no tocan Math.random.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { ARCHIVOS, SND, sintetizar } from '../../docs/js/audio.js';

const DIR = new URL('../../docs/sonidos/', import.meta.url);
const mp3s = readdirSync(DIR).filter(f => f.endsWith('.mp3'));
const usados = Object.values(ARCHIVOS).flat().map(n => n + '.mp3');

test('sonido: cada archivo que usa el juego existe y es un MP3', () => {
  for (const f of usados) {
    const b = readFileSync(new URL(f, DIR));
    const id3 = b.subarray(0, 3).toString() === 'ID3',
      marco = b[0] === 0xff && (b[1] & 0xe0) === 0xe0;
    assert.ok(id3 || marco, `${f} no parece un MP3`);
  }
});

test('sonido: no sobra ningún archivo y todos están en CREDITOS.md con su licencia', () => {
  assert.deepEqual([...mp3s].sort(), [...new Set(usados)].sort());
  const creditos = readFileSync(new URL('CREDITOS.md', DIR), 'utf8');
  assert.match(creditos, /CC0/);
  for (const [k, ns] of Object.entries(ARCHIVOS)) {
    const primero = ns[0] + '.mp3';
    assert.ok(creditos.includes('`' + primero + '`'), `${primero} (${k}) no está en CREDITOS.md`);
  }
});

test('sonido: todo junto pesa menos de 250 KB (la web carga rápido en el móvil)', () => {
  const total = mp3s.reduce((s, f) => s + statSync(new URL(f, DIR)).size, 0);
  assert.ok(total < 250 * 1024, `${Math.round(total / 1024)} KB`);
});

test('sonido: cada grabación tiene versión sintetizada de reserva (si no carga, algo suena)', () => {
  const sint = sintetizar(8000);
  for (const k of Object.keys(ARCHIVOS)) if (k !== 'CHOQUE_FUERTE') assert.ok(Object.hasOwn(sint, k), k);
});

/** Contexto de audio falso que apunta qué buffer suena. */
function conAudioFalso(fn) {
  const sonados = [];
  const ctx = {
    createBufferSource: () => ({
      playbackRate: {},
      connect() {},
      start() {
        sonados.push(this.buffer);
      },
    }),
    createGain: () => ({ gain: {}, connect() {} }),
  };
  const antes = { ctx: SND.ctx, buf: SND.buf, real: SND.real, master: SND.master, mudo: SND.mudo };
  Object.assign(SND, { ctx, master: {}, mudo: false, buf: { CHOQUE: 'sint-choque', PARED: 'sint-pared', UI: 'sint-ui' }, real: {} });
  try {
    fn(sonados);
  } finally {
    Object.assign(SND, antes);
  }
}

test('sonido: usa la grabación cuando ya cargó y la sintetizada mientras tanto', () => {
  conAudioFalso(sonados => {
    SND.play('CHOQUE', 2);
    SND.real = { CHOQUE: ['real-a', 'real-b'], CHOQUE_FUERTE: ['fuerte'] };
    SND.play('CHOQUE', 2);
    SND.play('CHOQUE', 15);
    assert.equal(sonados[0], 'sint-choque');
    assert.ok(['real-a', 'real-b'].includes(sonados[1]));
    assert.equal(sonados[2], 'fuerte', 'un choque fuerte suena distinto');
  });
});

test('sonido: no gasta Math.random (una partida sembrada es igual con sonido o sin él)', () => {
  const original = Math.random;
  Math.random = () => {
    throw new Error('el sonido no debe usar Math.random');
  };
  try {
    conAudioFalso(() => {
      SND.real = { CHOQUE: ['a', 'b'], PARED: ['c', 'd'] };
      for (const n of ['CHOQUE', 'PARED', 'UI']) SND.play(n, 9);
    });
  } finally {
    Math.random = original;
  }
});

test('sonido: el silencio se guarda en localStorage y se recuerda al recargar', async () => {
  const antes = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const datos = {};
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: k => datos[k] ?? null, setItem: (k, v) => (datos[k] = String(v)) },
  });
  const mudoAntes = SND.mudo;
  try {
    SND.mudo = false;
    SND.alternar();
    assert.equal(datos['vortex-arena-sonido'], 'no');
    // "Recargar": una copia nueva del módulo lee la preferencia guardada
    const { SND: nuevo } = await import('../../docs/js/audio.js?recarga=1');
    assert.equal(nuevo.mudo, true);
    SND.alternar();
    assert.equal(datos['vortex-arena-sonido'], 'si');
  } finally {
    SND.mudo = mudoAntes;
    if (antes) Object.defineProperty(globalThis, 'localStorage', antes);
    else delete globalThis.localStorage;
  }
});
