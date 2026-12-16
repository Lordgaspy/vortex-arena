import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fijarIdioma, idiomaActual, t, faltan } from '../../docs/js/i18n.js';
import { HAB, TIPOS, TIPOS_PEONZA } from '../../docs/js/modelo.js';
import { DIFICULTADES, ESTRAT } from '../../docs/js/ia.js';
import { CONSEJO, RIVALES } from '../../docs/js/partida.js';
import { MENSAJES_ERROR } from '../../docs/js/red/sala.js';

const conIdioma = (i, fn) => {
  const antes = idiomaActual();
  fijarIdioma(i);
  try {
    return fn();
  } finally {
    fijarIdioma(antes);
  }
};

test('en español los textos salen tal cual', () => {
  conIdioma('es', () => {
    assert.equal(t('Jugar contra IA'), 'Jugar contra IA');
    assert.equal(t(42), 42);
  });
});

test('en inglés: frases, patrones con datos y textos compuestos', () => {
  conIdioma('en', () => {
    assert.equal(t('Jugar contra IA'), 'Play vs AI');
    assert.equal(t('RONDA 2  ·  a 3 pts'), 'ROUND 2  ·  first to 3');
    assert.equal(t('Ángulo: -21º'), 'Angle: -21º');
    assert.equal(t('GARAJE  ·  Contra Nilo (Equilibrada)  ·  Estadio Clásico'), 'GARAGE  ·  Against Nilo (Balanced)  ·  Classic Stadium');
    assert.equal(t('ONLINE · Ana contra Leo · 40 ms'), 'ONLINE · Ana vs Leo · 40 ms');
    assert.equal(t('3 rpm'), '3 rpm'); // sin letras que traducir: igual
  });
});

/** Textos literales que se pintan en el lienzo con txt()/neon() en los ficheros de render. */
function literalesDeRender() {
  const out = new Set();
  for (const f of ['pantallas.js', 'hud.js', 'arena.js']) {
    const s = readFileSync(new URL(`../../docs/js/render/${f}`, import.meta.url), 'utf8');
    for (const m of s.matchAll(/\b(?:txt|neon)\(\s*'((?:[^'\\]|\\.)+)'/g)) out.add(m[1]);
  }
  return [...out].filter(x => /[a-záéíóúñ]/i.test(x));
}

test('todo texto visible tiene versión inglesa', () => {
  conIdioma('en', () => {
    const textos = [
      ...literalesDeRender(),
      ...Object.values(MENSAJES_ERROR),
      ...Object.values(CONSEJO),
      ...Object.values(ESTRAT),
      ...Object.values(DIFICULTADES).flatMap(d => [d.desc]),
      ...Object.values(TIPOS_PEONZA).flatMap(d => [d.nombre, d.desc]),
      ...Object.values(TIPOS).flatMap(d => [d.nombre, d.desc]),
      ...Object.values(HAB).flatMap(d => [d.nombre, d.desc]),
      ...RIVALES.map(r => r.titulo),
    ];
    faltan.clear();
    const sin = textos.filter(x => t(x) === x && !['Normal', 'RPM', 'VORTEX ARENA', 'x0,35'].includes(x));
    assert.deepEqual(sin, [], 'sin traducir');
  });
});

test('todos los elementos data-t del HTML tienen versión inglesa', () => {
  const html = readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8');
  const textos = [...html.matchAll(/<\w+[^>]*\sdata-t(?=[\s>])[^>]*>([^<]*)(?=<)/g)].map(m => m[1].trim());
  const arias = [...html.matchAll(/<[^>]*\sdata-t-aria[^>]*>/g)].map(m => m[0].match(/aria-label="([^"]+)"/)[1]);
  assert.ok(textos.length > 10, 'encuentra los textos: ' + textos.length);
  conIdioma('en', () => {
    const sin = [...textos, ...arias].filter(x => t(x) === x);
    assert.deepEqual(sin, []);
  });
});

test('los textos sin traducir que se apuntan tienen tope (nombres de jugador) y la caché no cambia nada', async () => {
  const { t, faltan, fijarIdioma, idiomaActual, MAX_FALTAN } = await import('../../docs/js/i18n.js');
  const antes = idiomaActual();
  fijarIdioma('en');
  for (let i = 0; i < 1000; i++) t(`NombreRaro${i}`);
  assert.ok(faltan.size <= MAX_FALTAN, `faltan: ${faltan.size}`);
  const a = t('ONLINE · Ana contra Leo · 40 ms'),
    b = t('ONLINE · Ana contra Leo · 40 ms');
  assert.equal(a, 'ONLINE · Ana vs Leo · 40 ms');
  assert.equal(a, b, 'la segunda vez (de la caché) da lo mismo');
  fijarIdioma('es');
  assert.equal(t('ONLINE · Ana contra Leo · 40 ms'), 'ONLINE · Ana contra Leo · 40 ms', 'cambiar de idioma vacía la caché');
  fijarIdioma(antes);
});
