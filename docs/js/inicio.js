/**
 * Pantalla de inicio (HTML encima del lienzo): qué es el juego, cómo se juega, botones para jugar
 * contra la IA o crear una sala online, y selector de idioma. Sale la primera vez; después se
 * vuelve a ver con el botón "Cómo se juega" del menú.
 */
import { G } from './partida.js';
import { FX } from './reacciones.js';
import { OPC } from './efectos.js';
import { ACC } from './accesibilidad.js';
import { SND, etiquetarSonido } from './audio.js';
import { alCambiarIdioma, fijarIdioma, idiomaActual, t, traducirDOM } from './i18n.js';

const CLAVE_VISTO = 'vortex-arena-inicio-visto';
/** @type {(id: string) => any} */
const $ = id => document.getElementById(id);

export const inicioAbierto = () => !$('inicio').hidden;

export function abrirInicio() {
  $('inicio').hidden = false;
  marcarIdioma();
  setTimeout(() => $('in-ia').focus({ preventScroll: true }), 0);
}

function cerrarInicio() {
  $('inicio').hidden = true;
  try {
    localStorage.setItem(CLAVE_VISTO, '1');
  } catch {}
  $('c').focus();
}

function marcarIdioma() {
  for (const b of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-idioma]'))) b.setAttribute('aria-pressed', String(b.dataset.idioma === idiomaActual()));
  $('btn-idioma').textContent = idiomaActual() === 'es' ? 'English' : 'Español';
}

function yaVisto() {
  try {
    return localStorage.getItem(CLAVE_VISTO) === '1';
  } catch {
    return false;
  }
}

/** Etiquetas que cambian con el estado y no pueden ir con data-t. */
function etiquetasVivas() {
  etiquetarSonido();
  etiquetaEfectos();
  etiquetaColores();
}
/** Pone en los botones de efectos el nivel actual (menú y pausa). */
export function etiquetaEfectos() {
  for (const b of document.querySelectorAll('.efectos')) b.textContent = t(OPC.etiqueta);
}
/** Pone en los botones de colores la paleta actual (menú y pausa). */
export function etiquetaColores() {
  for (const b of document.querySelectorAll('.colores')) {
    b.textContent = t(ACC.etiqueta);
    b.setAttribute('aria-pressed', String(ACC.daltonismo));
  }
}
/** Cambia entre la paleta normal y la de daltonismo (botón o tecla C). */
export function alternarColores() {
  ACC.alternar();
  etiquetaColores();
}
/** Cambia al siguiente nivel de efectos (botón o tecla E). */
export function siguienteEfectos() {
  OPC.siguiente();
  if (OPC.v.particulas === 0) FX.limpiar();
  etiquetaEfectos();
}

export function instalarInicio() {
  traducirDOM();
  marcarIdioma();
  etiquetasVivas();
  alCambiarIdioma(etiquetasVivas);
  $('in-ia').addEventListener('click', () => {
    SND.init();
    cerrarInicio();
  });
  $('in-online').addEventListener('click', () => {
    SND.init();
    cerrarInicio();
    $('btn-online').click(); // pide el nombre y crea la sala (online.js)
  });
  // La versión 3D es otra página: así quien no la abre no descarga three.js
  for (const id of ['in-3d', 'btn-3d']) $(id).addEventListener('click', () => location.assign('3d.html'));
  for (const b of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-idioma]')))
    b.addEventListener('click', () => {
      fijarIdioma(b.dataset.idioma);
      marcarIdioma();
    });
  $('btn-idioma').addEventListener('click', () => {
    fijarIdioma(idiomaActual() === 'es' ? 'en' : 'es');
    marcarIdioma();
  });
  $('btn-ayuda').addEventListener('click', abrirInicio);
  for (const b of document.querySelectorAll('.efectos')) b.addEventListener('click', siguienteEfectos);
  for (const b of document.querySelectorAll('.colores')) b.addEventListener('click', alternarColores);
  // Con el inicio abierto, el teclado no llega al juego: Enter o Espacio = jugar contra la IA
  addEventListener(
    'keydown',
    e => {
      if (!inicioAbierto()) return;
      e.stopImmediatePropagation();
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        $('in-ia').click();
      } else if (e.key === 'Escape') cerrarInicio();
    },
    true,
  );
  setInterval(() => {
    const menu = G.fase === 'MENU' && $('btn-online') && !$('btn-online').hidden;
    $('btn-ayuda').hidden = $('btn-3d').hidden = $('btn-idioma').hidden = $('btn-efectos').hidden = $('btn-colores').hidden = !menu;
  }, 250);
  // Primera visita (y no viene de un enlace de sala, que ya abre su propio panel)
  if (!yaVisto() && !new URL(location.href).searchParams.has('sala')) abrirInicio();
}
