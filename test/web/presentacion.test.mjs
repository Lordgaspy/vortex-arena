/**
 * Metadatos de la página: Open Graph, favicon, título y licencia (#12, #13, #14).
 * Comprueba que las etiquetas existen y que los ficheros a los que apuntan están en docs/.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';

const DOCS = new URL('../../docs/', import.meta.url);
const html = readFileSync(new URL('index.html', DOCS), 'utf8');
const PAGES = 'https://lordgaspy.github.io/vortex-arena/';

/** Valor del atributo content de un <meta property|name="clave">. */
const meta = clave => html.match(new RegExp(`<meta (?:property|name)="${clave}" content="([^"]*)"`))?.[1];
const enDocs = url => new URL(url.replace(PAGES, ''), DOCS);

/** Ancho y alto de un JPEG leyendo su marcador SOF, sin dependencias. */
function medidasJpeg(buf) {
  for (let i = 2; i < buf.length; ) {
    const marca = buf[i + 1];
    if (marca >= 0xc0 && marca <= 0xc3) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw new Error('JPEG sin marcador SOF');
}

test('título de pestaña descriptivo', () => {
  assert.match(html, /<title>Vortex Arena · [^<]+<\/title>/);
});

test('Open Graph completo con URLs absolutas de GitHub Pages', () => {
  for (const k of ['og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt'])
    assert.ok(meta(k), `falta ${k}`);
  assert.equal(meta('og:url'), PAGES);
  assert.ok(meta('og:image').startsWith(PAGES), 'og:image tiene que ser absoluta');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:image'), meta('og:image'));
});

test('la imagen de vista previa existe, mide 1200×630 y pesa menos de 300 KB', () => {
  const ruta = enDocs(meta('og:image'));
  assert.ok(existsSync(ruta), `no existe ${ruta.pathname}`);
  const buf = readFileSync(ruta);
  assert.deepEqual(medidasJpeg(buf), [1200, 630]);
  assert.equal(meta('og:image:width'), '1200');
  assert.equal(meta('og:image:height'), '630');
  assert.ok(buf.length < 300 * 1024);
});

test('favicons con rutas relativas que existen', () => {
  const iconos = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)].map(m => m[1]);
  assert.ok(iconos.length >= 3, 'faltan SVG, PNG 32 y apple-touch-icon');
  for (const href of iconos) {
    assert.ok(!/^(https?:)?\/\//.test(href) && !href.startsWith('/'), `${href} debe ser relativa`);
    assert.ok(existsSync(new URL(href, DOCS)), `no existe ${href}`);
  }
});

test('la web declara la licencia MIT del repo', () => {
  assert.match(html, /<link rel="license" href="[^"]+LICENSE">/);
  const licencia = readFileSync(new URL('../LICENSE', DOCS), 'utf8');
  assert.match(licencia, /^MIT License/);
  assert.match(licencia, /Copyright \(c\) 2026 Lordgaspy/);
});

test('los README declaran el número real de tests web (auditoría #40: decía 134 con 152)', () => {
  const dir = new URL('./', import.meta.url);
  const n = readdirSync(dir)
    .filter(f => f.endsWith('.test.mjs'))
    .reduce((s, f) => s + (readFileSync(new URL(f, dir), 'utf8').match(/^test\(/gm) ?? []).length, 0);
  for (const r of ['README.md', 'README.en.md']) {
    const txt = readFileSync(new URL('../../' + r, import.meta.url), 'utf8');
    assert.match(txt, new RegExp(`web%20${n}-brightgreen`), `${r}: la insignia tiene que decir web ${n}`);
  }
});

test('las imágenes de los README existen y viven fuera de docs/ (auditoría v2: GIF de 3 MB en Pages)', () => {
  const RAIZ = new URL('../../', import.meta.url);
  for (const r of ['README.md', 'README.en.md']) {
    const txt = readFileSync(new URL(r, RAIZ), 'utf8');
    const rutas = [...txt.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(m => m[1]).filter(u => !/^https?:/.test(u));
    assert.ok(rutas.length > 0, `${r}: sin imágenes locales`);
    for (const ruta of rutas) {
      assert.ok(existsSync(new URL(ruta, RAIZ)), `${r}: no existe ${ruta}`);
      assert.ok(!ruta.startsWith('docs/'), `${r}: ${ruta} se publicaría en GitHub Pages sin que la web la use`);
    }
  }
});

test('docs/ no publica GIF ni imágenes de más de 300 KB', () => {
  const pesadas = [];
  const recorrer = dir => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const url = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
      if (e.isDirectory()) recorrer(url);
      else if (/\.(gif|png|jpe?g|webp)$/i.test(e.name) && (/\.gif$/i.test(e.name) || statSync(url).size > 300 * 1024))
        pesadas.push(url.pathname);
    }
  };
  recorrer(DOCS);
  assert.deepEqual(pesadas, []);
});
