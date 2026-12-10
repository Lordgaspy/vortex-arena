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
/** Textos en español que se han pintado en inglés sin traducción (para encontrar los que faltan). */
export const faltan = new Set();

export const idiomaActual = () => idioma;

/** Traduce un texto en español al idioma actual. Lo que no es texto se devuelve tal cual. */
export function t(s) {
  if (idioma === 'es' || typeof s !== 'string' || !/[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(s)) return s;
  // hasOwn: un nombre de jugador como "constructor" o "__proto__" no debe leer Object.prototype
  if (Object.hasOwn(EN, s)) return EN[s];
  for (const [re, r] of PATRONES) if (re.test(s)) return s.replace(re, r);
  let o = s;
  for (const [es, en] of FRASES) if (o.includes(es)) o = o.split(es).join(en);
  if (o === s) faltan.add(s);
  return o;
}

/** Cambia el idioma, lo guarda y traduce el HTML. */
export function fijarIdioma(i) {
  if (!IDIOMAS.includes(i)) return;
  idioma = i;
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
  for (const el of raiz.querySelectorAll('[data-t]')) {
    el.dataset.es ??= el.textContent;
    el.textContent = t(el.dataset.es);
  }
  for (const el of raiz.querySelectorAll('[data-t-aria]')) {
    el.dataset.esAria ??= el.getAttribute('aria-label');
    el.setAttribute('aria-label', t(el.dataset.esAria));
  }
  if (raiz.title !== undefined) {
    raiz.body && (raiz.body.dataset.esTitulo ??= raiz.title);
    raiz.title = t(raiz.body?.dataset.esTitulo ?? raiz.title);
  }
}
