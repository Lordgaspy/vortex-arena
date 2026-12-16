import { test } from 'node:test';
import assert from 'node:assert/strict';
import { G, FIN, PTS_VICT, RIVALES, VIDAS, registrarTorneo, pulsar, update } from '../../docs/js/partida.js';
import { sembrarAzar } from './azar.mjs';

const DT = 1 / 60;
const correr = (seg, hasta) => {
  for (let i = 0; i < seg * 60; i++) {
    update(DT);
    if (hasta && hasta()) return true;
  }
  return false;
};

test('los desenlaces dan 1, 1 y 2 puntos', () => {
  assert.equal(FIN.DESGASTE[1], 1);
  assert.equal(FIN.EXPULSION[1], 1);
  assert.equal(FIN.ESTALLIDO[1], 2);
  assert.equal(FIN.EMPATE[1], 0);
});

test('torneo: ganar avanza de rival y perder resta vidas hasta eliminar', () => {
  const t = { i: 0, vidas: VIDAS, estado: 'EN_CURSO' };
  registrarTorneo(t, true);
  assert.equal(t.i, 1);
  for (let k = 0; k < VIDAS; k++) registrarTorneo(t, false);
  assert.equal(t.estado, 'ELIMINADO');
  const c = { i: 0, vidas: VIDAS, estado: 'EN_CURSO' };
  for (let k = 0; k < RIVALES.length; k++) registrarTorneo(c, true);
  assert.equal(c.estado, 'CAMPEON');
});

test('una partida rápida completa llega al final con el marcador correcto', () => {
  const restaurar = sembrarAzar(2026);
  assert.equal(G.fase, 'MENU');
  pulsar('CONFIRMAR'); // menú → garaje (combate rápido)
  assert.equal(G.fase, 'GARAJE');
  pulsar('CONFIRMAR'); // garaje → lanzamiento
  let puntosEsperados = { j: 0, r: 0 };
  for (let ronda = 0; ronda < 12 && G.fase !== 'FIN_PARTIDA'; ronda++) {
    assert.equal(G.fase, 'LANZAMIENTO');
    assert.ok(correr(4, () => G.fase === 'COMBATE'), 'tras la cuenta atrás empieza el combate');
    assert.ok(correr(120, () => G.fase === 'FIN_RONDA'), 'el combate termina');
    const p = FIN[G.fin][1];
    if (G.ganoJ === true) puntosEsperados.j += p;
    else if (G.ganoJ === false) puntosEsperados.r += p;
    assert.deepEqual([G.pj, G.pr], [puntosEsperados.j, puntosEsperados.r]);
    correr(3, () => G.fase === 'REPETICION'); // deja pasar el banner (y la repetición si toca)
    if (G.fase === 'REPETICION') pulsar('CONFIRMAR');
    G.tf = 1;
    if (G.fase === 'FIN_RONDA') pulsar('CONFIRMAR');
  }
  assert.equal(G.fase, 'FIN_PARTIDA');
  assert.ok(G.pj >= PTS_VICT || G.pr >= PTS_VICT);
  restaurar();
});

test('R solo repite el lanzamiento al principio del combate rápido, nunca en el torneo', async () => {
  const { sePuedeRepetir, VENTANA_REPETIR, empezarPartida, construir, irMenu } = await import('../../docs/js/partida.js');
  const restaurar = sembrarAzar(7);
  irMenu();
  G.modo = 'RAPIDO';
  empezarPartida(construir());
  assert.ok(correr(4, () => G.fase === 'COMBATE'));
  assert.ok(sePuedeRepetir(), 'nada más lanzar se puede repetir');
  pulsar('REINICIAR');
  assert.equal(G.fase, 'LANZAMIENTO', 'R al principio repite el lanzamiento');
  assert.ok(correr(4, () => G.fase === 'COMBATE'));
  correr(VENTANA_REPETIR + 0.2, () => G.fase !== 'COMBATE');
  if (G.fase === 'COMBATE') {
    assert.equal(sePuedeRepetir(), false);
    const ronda = G.ronda;
    pulsar('REINICIAR');
    assert.equal(G.fase, 'COMBATE', 'pasada la ventana, R no reinicia la ronda');
    assert.equal(G.ronda, ronda);
  }
  G.modo = 'TORNEO';
  G.tf = 0;
  G.fase = 'COMBATE';
  assert.equal(sePuedeRepetir(), false, 'en el torneo nunca');
  G.modo = 'RAPIDO';
  irMenu();
  restaurar();
});
