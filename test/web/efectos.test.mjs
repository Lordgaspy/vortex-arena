/**
 * Efectos (Issue #7): los niveles quitan lo que dicen y, sobre todo, no cambian la partida.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NIVELES_FX, OPC, crearFX } from '../../docs/js/efectos.js';
import { G, irMenu, pulsar, update } from '../../docs/js/partida.js';
import { fijarIdioma, idiomaActual, t } from '../../docs/js/i18n.js';
import { IA } from '../../docs/js/ia.js';
import { crearAzar } from '../../docs/js/azar.js';
import { sembrarAzar } from './azar.mjs';

const conNivel = (n, fn) => {
  const antes = OPC.nivel;
  OPC.fijar(n);
  try {
    return fn();
  } finally {
    OPC.fijar(antes);
  }
};

test('los efectos no gastan Math.random (tienen su propio azar)', () => {
  const original = Math.random;
  Math.random = () => {
    throw new Error('los efectos no deben usar Math.random');
  };
  try {
    const fx = crearFX();
    fx.chispas(0, 0, 1, 0, 12, '#ff0000');
    fx.fragmentos(0, 0, ['#fff', '#000']);
    fx.temblor(10);
    fx.update(1 / 60);
    assert.ok(fx.parts.length > 0 && fx.shake > 0);
  } finally {
    Math.random = original;
  }
});

test('Suaves: menos partículas y sin temblor; No: ni partículas ni temblor', () => {
  const contar = n =>
    conNivel(n, () => {
      const fx = crearFX();
      fx.chispas(0, 0, 1, 0, 20, '#ff0000');
      fx.fragmentos(0, 0, ['#fff']);
      fx.temblor(15);
      return [fx.parts.length, fx.shake];
    });
  const [todas, sTodas] = contar('TODOS'),
    [suaves, sSuaves] = contar('SUAVES'),
    [ninguna, sNinguna] = contar('NINGUNO');
  assert.ok(suaves < todas && suaves > 0, `${suaves} < ${todas}`);
  assert.equal(ninguna, 0);
  assert.ok(sTodas > 0);
  assert.equal(sSuaves, 0);
  assert.equal(sNinguna, 0);
});

test('el botón pasa por Todos → Suaves → No → Todos, y cada etiqueta tiene inglés', () => {
  conNivel('TODOS', () => {
    assert.deepEqual([OPC.siguiente(), OPC.siguiente(), OPC.siguiente()], ['SUAVES', 'NINGUNO', 'TODOS']);
    OPC.fijar('NADA'); // un valor raro (localStorage manipulado) no cambia nada
    assert.equal(OPC.nivel, 'TODOS');
  });
  const antes = idiomaActual();
  fijarIdioma('en');
  try {
    for (const n of Object.keys(NIVELES_FX)) conNivel(n, () => assert.notEqual(t(OPC.etiqueta), OPC.etiqueta, n));
  } finally {
    fijarIdioma(antes);
  }
});

/** Juega un combate rápido con azar sembrado y devuelve cómo acabó cada ronda. */
function partida(nivel) {
  return conNivel(nivel, () => {
    const restaurar = sembrarAzar(77),
      azarIA = IA.azar;
    IA.azar = crearAzar(5); // la IA guarda el Math.random de cuando se creó: hay que sembrarla aparte
    try {
      irMenu();
      pulsar('CONFIRMAR');
      pulsar('CONFIRMAR');
      const rondas = [];
      for (let i = 0; i < 60 * 400 && G.fase !== 'FIN_PARTIDA'; i++) {
        const antes = G.fase;
        update(1 / 60);
        if (antes === 'COMBATE' && G.fase === 'FIN_RONDA')
          rondas.push([G.fin, G.pj, G.pr, Math.round(G.j.rpm), Math.round(G.r.rpm), G.j.x.toFixed(6), G.r.y.toFixed(6)]);
        if (G.fase === 'REPETICION') pulsar('CONFIRMAR');
        if (G.fase === 'FIN_RONDA' && G.tf > 3) pulsar('CONFIRMAR');
      }
      return rondas;
    } finally {
      IA.azar = azarIA;
      restaurar();
    }
  });
}

test('la partida es idéntica con todos los efectos y sin ninguno', () => {
  const con = partida('TODOS'),
    sin = partida('NINGUNO');
  assert.deepEqual(partida('TODOS'), con, 'la misma partida dos veces sale igual (si no, el test no prueba nada)');
  assert.ok(con.length >= 2, 'juega varias rondas: ' + con.length);
  assert.deepEqual(sin, con);
});
