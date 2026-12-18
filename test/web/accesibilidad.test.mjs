/**
 * Accesibilidad del lienzo (auditoría v2, M6): paleta para daltonismo, letra del tipo y anuncios
 * para lectores de pantalla.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ACC, PALETA_DALTONISMO, anunciar, coloresIntegridad, colorTipo, frasesAnuncio, letraTipo } from '../../docs/js/accesibilidad.js';
import { TIPOS_PEONZA, TIPO_PEONZA_IDS } from '../../docs/js/modelo.js';
import { FIN, PTS_VICT } from '../../docs/js/partida.js';
import { faltan, fijarIdioma, t } from '../../docs/js/i18n.js';

test('colorTipo cambia de paleta y no lee Object.prototype', () => {
  ACC.fijar(false);
  for (const k of TIPO_PEONZA_IDS) assert.equal(colorTipo(k), TIPOS_PEONZA[k].col);
  assert.deepEqual(coloresIntegridad(), ['#ff3b5c', '#39ff9e']);
  ACC.fijar(true);
  for (const k of TIPO_PEONZA_IDS) assert.equal(colorTipo(k), PALETA_DALTONISMO[k]);
  assert.equal(new Set(TIPO_PEONZA_IDS.map(colorTipo)).size, TIPO_PEONZA_IDS.length, 'cuatro colores distintos');
  assert.notDeepEqual(coloresIntegridad(), ['#ff3b5c', '#39ff9e']);
  assert.equal(ACC.etiqueta, 'Colores: daltonismo');
  assert.equal(ACC.alternar(), false);
  assert.equal(colorTipo('constructor'), null);
  assert.equal(letraTipo('__proto__'), '');
});

test('letra del tipo única en los dos idiomas (A/D/R/E y A/D/S/B)', () => {
  fijarIdioma('es');
  assert.deepEqual(TIPO_PEONZA_IDS.map(letraTipo), ['A', 'D', 'R', 'E']);
  fijarIdioma('en');
  assert.deepEqual(TIPO_PEONZA_IDS.map(letraTipo), ['A', 'D', 'S', 'B']);
  fijarIdioma('es');
});

const base = { pj: 1, pr: 2, fin: null, ganoJ: null, online: false, puntosFin: 0, victoria: false };
const estados = [
  ...['MENU', 'GARAJE', 'TORNEO', 'LANZAMIENTO', 'COMBATE', 'REPETICION'].map(fase => ({ ...base, fase })),
  ...Object.keys(FIN).flatMap(fin =>
    [true, false, null].flatMap(ganoJ =>
      [false, true].map(online => ({ ...base, fase: 'FIN_RONDA', fin, ganoJ: fin === 'EMPATE' ? null : ganoJ, online, puntosFin: FIN[fin][1] })),
    ),
  ),
  { ...base, fase: 'FIN_PARTIDA', pj: 3, pr: 1, victoria: true },
  { ...base, fase: 'FIN_PARTIDA', pj: 0, pr: 3 },
];

test('cada fase tiene anuncio y todas las frases están en inglés', () => {
  for (const e of estados) assert.ok(frasesAnuncio(e).length > 0, e.fase);
  assert.deepEqual(frasesAnuncio({ ...base, fase: 'OTRA' }), []);
  assert.deepEqual(frasesAnuncio({ ...base, fase: 'FIN_RONDA', fin: 'ESTALLIDO', ganoJ: false, puntosFin: 2 }), [
    'La IA gana la ronda por ESTALLIDO (2 puntos).',
    'Marcador: tú 1, la IA 2.',
  ]);
  fijarIdioma('en');
  faltan.clear();
  const frases = estados.flatMap(frasesAnuncio);
  for (const f of frases) assert.notEqual(t(f), f, `sin traducir: ${f}`);
  assert.deepEqual([...faltan], []);
  assert.equal(t('Tu rival gana la ronda por EXPULSIÓN (1 punto).'), 'Your rival wins the round by ring-out (1 point).');
  fijarIdioma('es');
});

test('anunciar solo escribe cuando cambia la fase o el marcador', () => {
  const el = { textContent: '', escrito: 0 };
  const espia = {
    get textContent() {
      return el.textContent;
    },
    set textContent(v) {
      el.textContent = v;
      el.escrito++;
    },
  };
  const G = { fase: 'LANZAMIENTO', pj: 0, pr: 0, fin: null, ganoJ: null, online: false };
  const pts = f => FIN[f][1];
  anunciar(G, PTS_VICT, pts, espia);
  anunciar(G, PTS_VICT, pts, espia);
  assert.equal(el.escrito, 1);
  assert.equal(el.textContent, 'Lanzamiento: elige ángulo y potencia. Marcador: tú 0, la IA 0.');
  Object.assign(G, { fase: 'FIN_RONDA', fin: 'DESGASTE', ganoJ: true, pj: 1 });
  anunciar(G, PTS_VICT, pts, espia);
  assert.equal(el.escrito, 2);
  assert.equal(el.textContent, 'Ganas la ronda por DESGASTE (1 punto). Marcador: tú 1, la IA 0.');
  anunciar(G, PTS_VICT, pts, null); // sin elemento no falla
});

test('index.html: región aria-live oculta a la vista y botones de colores', () => {
  const html = readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8');
  assert.match(html, /<div id="anuncio" class="solo-lector" role="status" aria-live="polite"><\/div>/);
  assert.equal((html.match(/class="colores"/g) ?? []).length, 2, 'en el menú y en la pausa');
  const css = readFileSync(new URL('../../docs/estilo.css', import.meta.url), 'utf8');
  assert.match(css, /\.solo-lector\{[^}]*clip:rect\(0 0 0 0\)/);
});
