import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALES, CAT, CATALOGO, TIPOS_PEONZA, TIPO_PEONZA_IDS, crearBey, nombreAnimal, tipoDe } from '../../docs/js/modelo.js';
import { fijarIdioma, idiomaActual, t } from '../../docs/js/i18n.js';
import { ANIMALES_EN } from '../../docs/js/i18n-en.js';
import { IA } from '../../docs/js/ia.js';

const piezas = sel => CAT.map((c, i) => CATALOGO[c][sel[i]]);
const todas = [];
for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) todas.push([a, b, c, d]);

test('las peonzas de referencia llevan el animal que representa a su tipo', () => {
  const esperado = { ATAQUE: 'León', DEFENSA: 'Erizo', RESISTENCIA: 'Tortuga', EQUILIBRIO: 'Rinoceronte' };
  for (const tp of TIPO_PEONZA_IDS) assert.equal(nombreAnimal(piezas(TIPOS_PEONZA[tp].preset)), esperado[tp]);
});

test('las 81 combinaciones tienen un animal de su tipo y salen los 12', () => {
  const vistos = new Set();
  for (const sel of todas) {
    const p = piezas(sel),
      n = nombreAnimal(p);
    assert.ok(Object.values(ANIMALES[tipoDe(p)]).includes(n), `${sel} → ${n}`);
    vistos.add(n);
  }
  assert.equal(vistos.size, 12);
});

test('el rival de combate rápido y el del torneo se llaman como su animal', () => {
  const azar = IA.azar;
  IA.azar = () => 0.1;
  const r = IA.generar();
  IA.azar = azar;
  assert.equal(r.nombre, nombreAnimal(CAT.map(c => r.piezas[c])));
  const t = IA.generarRival({ nombre: 'Brisa', estr: 'DEFENSA', dificultad: 'NORMAL', p: [1, 1, 1, 1] });
  assert.equal(t.nombre, 'Erizo');
  assert.equal(crearBey('X', piezas([0, 0, 0, 0])).nombre, 'X', 'crearBey respeta el nombre que le dan');
});

test('cada animal tiene nombre en inglés, también en mayúsculas y en la frase de victoria', () => {
  const antes = idiomaActual();
  fijarIdioma('en');
  try {
    for (const n of Object.values(ANIMALES).flatMap(Object.values)) {
      assert.ok(Object.hasOwn(ANIMALES_EN, n), `falta ${n} en i18n-en.js`);
      assert.equal(t(n.toUpperCase()), t(n).toUpperCase());
    }
    assert.equal(t('Tu Erizo domina la arena.'), 'Your Hedgehog rules the arena.');
    assert.equal(t('◀  Cangrejo Titán  ▶'), '◀  Cangrejo Titán  ▶', 'los nombres de pieza no se traducen');
  } finally {
    fijarIdioma(antes);
  }
});
