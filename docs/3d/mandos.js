/** Teclado, ratón, joystick y pausa de la versión 3D. Todo acaba en `pulsar()` y en `G`, como en el 2D. */
import { SND } from '../js/audio.js';
import { G, pulsar } from '../js/partida.js';
import { direcciones, nuevas, pomoJoystick, sePuedePausar, teclaEscape, vectorJoystick } from '../js/tactil.js';

const $ = id => document.getElementById(id);
const TECLAS = {
  ArrowUp: 'ARRIBA', KeyW: 'ARRIBA', ArrowDown: 'ABAJO', KeyS: 'ABAJO',
  ArrowLeft: 'IZQUIERDA', KeyA: 'IZQUIERDA', ArrowRight: 'DERECHA', KeyD: 'DERECHA',
  Space: 'ACCION', Enter: 'CONFIRMAR', NumpadEnter: 'CONFIRMAR', KeyR: 'REINICIAR', Escape: 'SALIR',
};
/** Botón único de la partida: hace lo que toca en cada fase. */
export const ACCION = {
  LANZAMIENTO: ['ACCION', 'Lanzar'],
  COMBATE: ['ACCION', 'Habilidad'],
  FIN_RONDA: ['CONFIRMAR', 'Seguir'],
  REPETICION: ['CONFIRMAR', 'Saltar'],
  FIN_PARTIDA: ['CONFIRMAR', 'Seguir'],
};

let pausa = false;
/** Online no se pausa: el rival seguiría jugando. */
export const pausable = () => sePuedePausar(G.fase) && !G.online;
export const pausado = () => pausa && pausable();
function soltarTodo() {
  G.held = {};
  G.stick = G.obj = null;
}
export function fijarPausa(v) {
  pausa = v && pausable();
  if (!pausa) return;
  soltarTodo();
  setTimeout(() => $('seguir').focus(), 0); // el panel se enseña en el siguiente fotograma
}
/** Pausa si se puede; si no (online, fin de partida), sale. */
export function salir() {
  const que = teclaEscape(pausado(), pausable());
  if (que === 'SALIR') pulsar('SALIR');
  else fijarPausa(que === 'PAUSAR');
}

export function instalarMandos(escena, lienzo, { cambiarCamara }) {
  addEventListener('keydown', e => {
    if (!$('online-panel').hidden) return; // el teclado es del panel de sala
    // Con el foco en un botón, Enter y espacio son del botón
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
    SND.init();
    if (e.code === 'KeyV' && !e.repeat) cambiarCamara();
    if (e.code === 'KeyM' && !e.repeat) SND.alternar();
    const a = TECLAS[e.code];
    if (!a || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (a === 'SALIR') {
      if (!e.repeat) salir();
      return;
    }
    if (pausado()) return;
    G.held[a] = true;
    if (!e.repeat) pulsar(a);
  });
  addEventListener('keyup', e => {
    if (TECLAS[e.code]) G.held[TECLAS[e.code]] = false;
  });
  addEventListener('blur', soltarTodo);

  // Ratón o dedo sobre la arena: la peonza va hacia ese punto, como en el juego 2D
  lienzo.addEventListener('pointerdown', e => {
    SND.init();
    lienzo.focus();
    if (G.fase === 'COMBATE') {
      lienzo.setPointerCapture(e.pointerId);
      G.obj = escena.aArena(e.clientX, e.clientY);
    } else if (ACCION[G.fase]) pulsar(ACCION[G.fase][0]);
  });
  lienzo.addEventListener('pointermove', e => {
    if (G.obj) G.obj = escena.aArena(e.clientX, e.clientY) ?? G.obj;
  });
  for (const ev of ['pointerup', 'pointercancel']) lienzo.addEventListener(ev, () => (G.obj = null));

  const tactil = () => document.documentElement.classList.add('tactil');
  if (matchMedia('(pointer:coarse)').matches) tactil();
  addEventListener('pointerdown', e => e.pointerType === 'touch' && tactil(), true);
  $('accion').addEventListener('pointerdown', e => {
    e.preventDefault();
    SND.init();
    if (ACCION[G.fase]) pulsar(ACCION[G.fase][0]);
  });
  joystick();

  $('salir').addEventListener('click', salir);
  $('seguir').addEventListener('click', () => {
    fijarPausa(false);
    lienzo.focus();
  });
  $('rendirse').addEventListener('click', () => {
    fijarPausa(false);
    // En la repetición y nada más acabar la ronda, la partida todavía no atiende a SALIR
    if (G.fase === 'REPETICION') pulsar('CONFIRMAR');
    if (G.fase === 'FIN_RONDA') G.tf = Math.max(G.tf, 0.6);
    pulsar('SALIR');
  });
  // Al cambiar de app o de pestaña la partida local se pausa sola
  document.addEventListener('visibilitychange', () => document.hidden && fijarPausa(true));
}

function joystick() {
  const joy = $('joy'),
    pomo = $('pomo');
  let id = null,
    dirs = [];
  const digitales = ahora => {
    for (const a of dirs) if (!ahora.includes(a)) G.held[a] = false;
    for (const a of ahora) G.held[a] = true;
    for (const a of nuevas(dirs, ahora)) pulsar(a);
    dirs = ahora;
  };
  const mover = e => {
    const r = joy.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2,
      [px, py] = pomoJoystick(dx, dy, r.width * 0.29);
    pomo.style.transform = `translate(${px}px, ${py}px)`;
    G.stick = vectorJoystick(dx, dy, r.width / 2);
    digitales(direcciones(G.stick)); // para apuntar el lanzamiento, como las flechas
  };
  const soltar = e => {
    if (e.pointerId !== id) return;
    id = G.stick = null;
    digitales([]);
    pomo.style.transform = '';
  };
  joy.addEventListener('pointerdown', e => {
    e.preventDefault();
    SND.init();
    if (id !== null) return;
    id = e.pointerId;
    joy.setPointerCapture(id);
    mover(e);
  });
  joy.addEventListener('pointermove', e => e.pointerId === id && mover(e));
  for (const ev of ['pointerup', 'pointercancel']) joy.addEventListener(ev, soltar);
}
