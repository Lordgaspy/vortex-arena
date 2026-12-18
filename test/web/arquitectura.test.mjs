/**
 * Fronteras entre capas (auditoría P1, #45). Lee los `import` de cada módulo y comprueba que nadie
 * depende de quien no debe:
 *  - El núcleo de la simulación solo importa del núcleo: así se puede simular sin DOM, red ni audio.
 *  - partida.js no importa de la red ni del render. Excepción conocida: el audio (la lista solo
 *    puede encogerse). El torneo y las reacciones (efectos + sonido de cada evento) van aparte.
 *  - Los módulos de red/ son puros: no importan la partida, el online ni el render.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const JS = new URL('../../docs/js/', import.meta.url);

/** Rutas (relativas a docs/js, sin './') que importa un módulo, estáticas y dinámicas. */
function importsDe(modulo) {
  const url = new URL(modulo, JS);
  const src = readFileSync(url, 'utf8');
  const rutas = [...src.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map(m => m[1]);
  return rutas.map(r => new URL(r, url).href.slice(JS.href.length));
}

const NUCLEO = [
  'parametros.js',
  'modelo.js',
  'fisica.js',
  'ia.js',
  'motorReglas.js',
  'reglasIA.js',
  'patrones.js',
  'pasoFijo.js',
  'azar.js',
  'lanzamiento.js',
  'iaVsIa.js',
];

test('el núcleo de la simulación solo importa módulos del núcleo', () => {
  for (const m of NUCLEO)
    for (const i of importsDe(m)) assert.ok(NUCLEO.includes(i), `${m} importa ${i}, que no es del núcleo`);
});

/** Módulos de juego que partida.js puede usar: el torneo (datos y récords) y las reacciones. */
const JUEGO = ['torneo.js', 'reacciones.js', 'repeticion.js'];

test('partida.js no depende de la red, el render ni la entrada', () => {
  const EXCEPCIONES = ['audio.js']; // solo puede encogerse (efectos.js salió el 16-dic a reacciones.js)
  for (const i of importsDe('partida.js'))
    assert.ok(NUCLEO.includes(i) || JUEGO.includes(i) || EXCEPCIONES.includes(i), `partida.js importa ${i}`);
});

test('torneo.js solo usa el núcleo; repeticion.js, el núcleo y las reacciones; reacciones.js, el núcleo, los efectos y el audio (sin ciclos con partida)', () => {
  for (const i of importsDe('torneo.js')) assert.ok(NUCLEO.includes(i), `torneo.js importa ${i}`);
  for (const i of importsDe('repeticion.js'))
    assert.ok(NUCLEO.includes(i) || i === 'reacciones.js', `repeticion.js importa ${i}`);
  for (const i of importsDe('reacciones.js'))
    assert.ok(NUCLEO.includes(i) || ['efectos.js', 'audio.js'].includes(i), `reacciones.js importa ${i}`);
});

test('online-ui.js (panel y preferencias) no importa la partida ni el online', () => {
  for (const i of importsDe('online-ui.js'))
    assert.ok(['i18n.js', 'red/protocolo.js', 'red/transporte-peerjs.js'].includes(i), `online-ui.js importa ${i}`);
});

test('los módulos de red/ no importan la partida, el online ni el render', () => {
  for (const m of ['red/protocolo.js', 'red/host.js', 'red/invitado.js', 'red/sala.js', 'red/transporte-peerjs.js'])
    for (const i of importsDe(m))
      assert.ok(i.startsWith('red/') || NUCLEO.includes(i), `${m} importa ${i}`);
});
