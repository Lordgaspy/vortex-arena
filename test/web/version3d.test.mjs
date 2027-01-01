/**
 * Versión 3D (docs/3d.html): la CSP deja pasar su importmap, three.js es el de npm sin tocar y la
 * página solo cambia el dibujo y los mandos (la física, la IA y las reglas son las del juego 2D).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { faltan, fijarIdioma, idiomaActual, t } from '../../docs/js/i18n.js';

const DOCS = new URL('../../docs/', import.meta.url);
const VENDOR = new URL('vendor/three-0.188.0/', DOCS);
const html = readFileSync(new URL('3d.html', DOCS), 'utf8');
const importmap = html.match(/<script type="importmap">([^]*?)<\/script>/)[1];
const sha256 = (datos, formato) => createHash('sha256').update(datos).digest(formato);

/** sha256 de cada fichero en registry.npmjs.org/three/-/three-0.188.0.tgz (28-dic-2026). */
const HUELLAS = {
  'addons/postprocessing/EffectComposer.js': '43db079b14ad04853895b5cde151b53b0b5ffa3e259c337aa66b8857b4eba53a',
  'addons/postprocessing/MaskPass.js': '7cd08eee9d5d6f5578beaddbdcbe9c384f6873810af27f22ab7db3ceeb127aa3',
  'addons/postprocessing/OutputPass.js': '02e4a261af34de71338185e9e87f0cbe5cba9115608d984363e1269dec1d2272',
  'addons/postprocessing/Pass.js': '444b409c235ead986893c472e720da1b779a56985c7d10b279c7944b52bd61c5',
  'addons/postprocessing/RenderPass.js': '817f6c3cdcd0fd41515d112359ea0532568eefb5aabd3b33903957ebca1b8a6a',
  'addons/postprocessing/ShaderPass.js': 'e2500a5913b26bbf5148ceaae644c6edcff06a18b01494ee37bf856353d2ab9d',
  'addons/postprocessing/UnrealBloomPass.js': '4fabc6540bcda90c47d2b0b8d97f50c080fb945ffa15c31b0d0c594c283cf4f8',
  'addons/shaders/CopyShader.js': 'a33057d5ac91c43304c186ac0e8816e62bb2ed471d3a00ff3018dfd5c0389718',
  'addons/shaders/LuminosityHighPassShader.js': 'cd25408a38ff5bd3b46a99ec7c24b8089e448d66b6aa0e161413cf668259f65d',
  'addons/shaders/OutputShader.js': '353479f77a8d7e2629d49ccac9fc2f5dbfdda5442e0adf867b00377a2fcb0cb2',
  'three.core.js': 'd1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7',
  'three.module.js': '39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d',
};

test('3D: el hash de la CSP es el del importmap y no hay más código en línea', () => {
  assert.ok(html.includes(`'sha256-${sha256(importmap, 'base64')}'`), 'recalcula el hash del importmap en la CSP de 3d.html');
  assert.ok(!/unsafe-inline|unsafe-eval/.test(html));
  const enLinea = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)].map(m => m[0]);
  assert.deepEqual(enLinea, ['<script type="importmap">']);
});

test('3D: three.js es el de npm 0.188.0, con licencia, y el juego 2D no lo carga', () => {
  for (const [f, h] of Object.entries(HUELLAS)) assert.equal(sha256(readFileSync(new URL(f, VENDOR)), 'hex'), h, f);
  assert.ok(existsSync(new URL('LICENSE', VENDOR)));
  for (const ruta of Object.values(JSON.parse(importmap).imports)) assert.ok(existsSync(new URL(ruta, DOCS)), ruta);
  assert.ok(!/three-/.test(readFileSync(new URL('index.html', DOCS), 'utf8')));
});

test('3D: sus módulos no usan el dibujo ni los mandos del juego 2D', () => {
  const dir = new URL('3d/', DOCS);
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) {
    const url = new URL(f, dir);
    for (const [, ruta] of readFileSync(url, 'utf8').matchAll(/from '(\.[^']+)'/g)) {
      const destino = new URL(ruta, url);
      assert.ok(existsSync(destino), `${f}: no existe ${ruta}`);
      const m = destino.href.slice(DOCS.href.length);
      assert.ok(m === 'js/render/interpolacion.js' || !/^js\/(render\/|input|inicio|main)/.test(m), `${f} importa ${m}`);
    }
  }
});

/** Elementos que un módulo busca con $('id') o getElementById('id'). */
const idsDe = f => [...readFileSync(new URL(f, DOCS), 'utf8').matchAll(/(?:\$|getElementById)\('([\w-]+)'\)/g)].map(m => m[1]);

test('3D: la página tiene todos los elementos que buscan sus módulos y los del online', () => {
  const enHtml = new Set([...html.matchAll(/\sid="([\w-]+)"/g)].map(m => m[1]));
  const modulos = readdirSync(new URL('3d/', DOCS)).filter(f => f.endsWith('.js')).map(f => '3d/' + f);
  for (const f of [...modulos, 'js/online.js', 'js/online-ui.js'])
    for (const id of idsDe(f)) assert.ok(enHtml.has(id), `${f} busca #${id} y no está en 3d.html`);
});

test('3D: el online puede conectar con el mismo servidor de salas que el juego 2D', () => {
  const connect = h => h.match(/connect-src [^;"]*/)[0];
  assert.equal(connect(html), connect(readFileSync(new URL('index.html', DOCS), 'utf8')));
});

test('3D: todos los textos de la página están en inglés', () => {
  const antes = idiomaActual();
  fijarIdioma('en');
  try {
    faltan.clear();
    t(html.match(/<title>([^<]*)/)[1]);
    for (const [, s] of html.matchAll(/data-t(?:\s[^>]*)?>([^<]+)</g)) t(s);
    for (const [, s] of html.matchAll(/aria-label="([^"]*)"[^>]*data-t-aria/g)) t(s);
    // Textos fijos de la interfaz: los que van directos a t() o a texto()
    for (const f of ['interfaz', 'mandos', 'main'])
      for (const [, s] of readFileSync(new URL(`3d/${f}.js`, DOCS), 'utf8').matchAll(/'((?:[^'\\\n]|\\.)*)'/g))
        if (/^[A-ZÁÉÍÓÚ¡][a-zñáéíóú]+( |$|!|:)/.test(s) && !/^(Arrow|Key|Num|Space|Enter|Escape)|: $|^(English|Español)$/.test(s)) t(s);
    assert.deepEqual([...faltan], []);
  } finally {
    fijarIdioma(antes);
  }
});
