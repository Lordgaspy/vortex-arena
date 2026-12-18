/**
 * Idiomas de la web: español (el original, en el código) e inglés.
 *
 * Los textos se escriben en español donde se usan y se traducen al pintarlos: `t(texto)` devuelve
 * la versión inglesa si el idioma es inglés. Así no hay que inventar claves y el código sigue
 * leyéndose igual. Los textos con datos (marcador, récords, nombres...) se traducen con patrones.
 *
 * - Lienzo: `txt()` y `neon()` de render/lienzo.js pasan todo por `t()`.
 * - HTML: los elementos con `data-t` se traducen desde su texto en español, y `data-t-aria` hace lo
 *   mismo con `aria-label`. Los textos que pone el JS (online, táctil) llaman a `t()`.
 */
import { EN, FRASES, PATRONES } from './i18n-en.js';

export const IDIOMAS = ['es', 'en'];
const CLAVE = 'vortex-arena-idioma';

function inicial() {
  try {
    const v = localStorage.getItem(CLAVE);
    if (IDIOMAS.includes(v)) return v;
  } catch {}
  const nav = globalThis.navigator?.language ?? 'es';
  return nav.toLowerCase().startsWith('es') ? 'es' : 'en';
}

let idioma = inicial();
const oyentes = [];
/**
 * Textos en español que se han pintado en inglés sin traducción (para encontrar los que faltan).
 * Con tope: los nombres de los jugadores tampoco se traducen y, sin él, cada nombre nuevo se quedaba
 * aquí para siempre.
 */
export const faltan = new Set();
export const MAX_FALTAN = 200;
const MAX_CACHE = 500;
const cache = new Map();

export const idiomaActual = () => idioma;

/** Traduce un texto en español al idioma actual. Lo que no es texto se devuelve tal cual. */
export function t(s) {
  if (idioma === 'es' || typeof s !== 'string' || !/[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(s)) return s;
  // hasOwn: un nombre de jugador como "constructor" o "__proto__" no debe leer Object.prototype
  if (Object.hasOwn(EN, s)) return EN[s];
  // Los mismos textos se pintan en cada frame: se recuerda la traducción en vez de recorrer otra vez
  // todos los patrones y frases (una caché acotada: con textos que cambian, como el ping, no crece)
  const hecho = cache.get(s);
  if (hecho !== undefined) return hecho;
  let o = s;
  const pat = PATRONES.find(([re]) => re.test(s));
  if (pat) o = s.replace(pat[0], /** @type {any} */ (pat[1]));
  else {
    for (const [es, en] of FRASES) if (o.includes(es)) o = o.split(es).join(en);
    if (o === s && faltan.size < MAX_FALTAN) faltan.add(s);
  }
  if (cache.size >= MAX_CACHE) cache.clear();
  cache.set(s, o);
  return o;
}

/** Cambia el idioma, lo guarda y traduce el HTML. */
export function fijarIdioma(i) {
  if (!IDIOMAS.includes(i)) return;
  idioma = i;
  cache.clear();
  try {
    localStorage.setItem(CLAVE, i);
  } catch {}
  traducirDOM();
  for (const cb of oyentes) cb(i);
}
export const alCambiarIdioma = cb => oyentes.push(cb);

/** Traduce los elementos marcados con data-t / data-t-aria (guarda el español la primera vez). */
export function traducirDOM(raiz = globalThis.document) {
  if (!raiz) return;
  raiz.documentElement && (raiz.documentElement.lang = idioma);
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (raiz.querySelectorAll('[data-t]'))) {
    el.dataset.es ??= el.textContent;
    el.textContent = t(el.dataset.es);
  }
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (raiz.querySelectorAll('[data-t-aria]'))) {
    el.dataset.esAria ??= el.getAttribute('aria-label');
    el.setAttribute('aria-label', t(el.dataset.esAria));
  }
  if (raiz.title !== undefined) {
    raiz.body && (raiz.body.dataset.esTitulo ??= raiz.title);
    raiz.title = t(raiz.body?.dataset.esTitulo ?? raiz.title);
  }
}
