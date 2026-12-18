/**
 * Entrada: teclado, controles táctiles (joystick + botones) y ratón/dedo sobre el lienzo. Traduce
 * todo a acciones lógicas (ARRIBA, ACCION, CONFIRMAR...) que consume `pulsar()` de partida.js, y el
 * joystick además a un vector analógico en `G.stick`.
 */
import { SND } from './audio.js';
import { alternarColores, siguienteEfectos } from './inicio.js';
import { t as tr } from './i18n.js';
import { G, elegirTipo, pulsar, sePuedeRepetir } from './partida.js';
import { PREF_DIF } from './torneo.js';
import { TIPO_PEONZA_IDS } from './modelo.js';
import { DIF_IDS } from './ia.js';
import { CX, CY, ESC_A, H, W, cv } from './render/lienzo.js';
import { alternarDebug } from './render/debug.js';
import { botonesPara, direcciones, nuevas, pomoJoystick, sePuedePausar, teclaEscape, vectorJoystick } from './tactil.js';

const TECLAS = {
  ArrowUp: 'ARRIBA',
  KeyW: 'ARRIBA',
  ArrowDown: 'ABAJO',
  KeyS: 'ABAJO',
  ArrowLeft: 'IZQUIERDA',
  KeyA: 'IZQUIERDA',
  ArrowRight: 'DERECHA',
  KeyD: 'DERECHA',
  Space: 'ACCION',
  Enter: 'CONFIRMAR',
  NumpadEnter: 'CONFIRMAR',
  KeyR: 'REINICIAR',
  Escape: 'SALIR',
};
const aLogico = e => {
  const r = cv.getBoundingClientRect();
  return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
};
/** @param {number[]} p punto lógico [x, y] */
const aArena = ([lx, ly]) => [(lx - CX) / ESC_A, (ly - CY) / ESC_A];

/** Registra teclado, botones táctiles y puntero sobre el lienzo. Se llama una vez desde main.js. */
export function instalarEntrada() {
  addEventListener('keydown', e => {
    SND.init();
    if (e.code === 'F3') {
      e.preventDefault();
      alternarDebug();
      return;
    }
    if (e.code === 'KeyM') {
      SND.alternar();
      return;
    }
    if (e.code === 'KeyE') {
      siguienteEfectos();
      return;
    }
    if (e.code === 'KeyC') {
      alternarColores();
      return;
    }
    if (e.code === 'Escape' && teclaEscape(pausa, pausable()) !== 'SALIR') {
      e.preventDefault();
      fijarPausa(!pausa);
      return;
    }
    // Con la pausa abierta, el teclado es para sus botones (Tab, Enter, espacio), no para la partida
    if (pausa) return;
    const a = TECLAS[e.code];
    if (!a) return;
    e.preventDefault();
    G.held[a] = true;
    pulsar(a);
  });
  addEventListener('keyup', e => {
    const a = TECLAS[e.code];
    if (a) {
      G.held[a] = false;
      e.preventDefault();
    }
  });
  addEventListener('blur', () => {
    G.held = {};
    G.stick = null;
  });
  instalarTactil();
  cv.addEventListener('pointerdown', e => {
    SND.init();
    cv.focus();
    e.preventDefault();
    const [lx, ly] = aLogico(e);
    if (G.fase === 'MENU') {
      if (ly >= 300 && ly <= 375) {
        // Fila del estadio: tocar a los lados lo cambia, en el centro juega
        if (G.menuOp !== 0) G.menuOp = 0;
        else pulsar(lx < 520 ? 'IZQUIERDA' : lx > 800 ? 'DERECHA' : 'CONFIRMAR');
      } else if (ly >= 385 && ly <= 430 && lx >= 430 && lx < 784) {
        // Botones de dificultad: el tocado queda elegido
        G.menuOp = 1;
        const i = Math.min(2, Math.floor((lx - 430) / 118));
        if (G.dificultad !== DIF_IDS[i]) {
          G.dificultad = DIF_IDS[i];
          PREF_DIF.guardar(G.dificultad);
        }
      } else if (ly >= 190 && ly <= 470) {
        if (G.menuOp === 2) G.menuOp = 0;
        else pulsar('CONFIRMAR');
      } else if (ly >= 490 && ly <= 680) {
        if (G.menuOp !== 2) G.menuOp = 2;
        else pulsar('CONFIRMAR');
      }
      return;
    }
    if (G.fase === 'TORNEO' || G.fase === 'REPETICION') {
      pulsar('CONFIRMAR');
      return;
    }
    if (G.fase === 'GARAJE') {
      for (let i = 0; i < 4; i++) {
        const y = 160 + i * 140;
        if (lx >= 60 && lx <= 660 && ly >= y && ly <= y + 118) {
          if (G.cat === i) pulsar(lx < 360 ? 'IZQUIERDA' : 'DERECHA');
          else G.cat = i;
          return;
        }
      }
      if (lx >= 712 && lx < 1224 && ly >= 140 && ly <= 174) {
        G.cat = 4;
        elegirTipo(TIPO_PEONZA_IDS[Math.min(3, Math.floor((lx - 712) / 128))]);
        return;
      }
      if (lx > 700) pulsar('CONFIRMAR');
      return;
    }
    if (G.fase === 'LANZAMIENTO') {
      pulsar('ACCION');
      return;
    }
    if (G.fase === 'FIN_RONDA' || G.fase === 'FIN_PARTIDA') {
      pulsar('CONFIRMAR');
      return;
    }
    cv.setPointerCapture?.(e.pointerId);
    G.obj = aArena([lx, ly]);
  });
  for (const id of ['mute', 'btn-sonido'])
    document.getElementById(id)?.addEventListener('click', () => {
      SND.init();
      SND.alternar();
    });
  cv.addEventListener('pointermove', e => {
    if (G.obj) G.obj = aArena(aLogico(e));
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    cv.addEventListener(ev, () => {
      G.obj = null;
    });
}

// ---- Controles táctiles (#11) ----------------------------------------------------------------

let pausa = false;
let faseBotones = null;
/** @type {(id: string) => any} */
const $ = id => document.getElementById(id);

/** Online no se pausa: el otro jugador seguiría jugando (y el host simula para los dos). */
const pausable = () => sePuedePausar(G.fase) && !G.online;

/** La partida está en pausa (botón táctil o Esc, y solo en local). */
export const pausado = () => pausa && pausable();

function fijarPausa(v) {
  pausa = v;
  $('pausa').hidden = !v;
  if (v) {
    // R solo repite el lanzamiento al principio del combate rápido (ver sePuedeRepetir)
    $('repetir-lanz').hidden = !sePuedeRepetir();
    $('rendirse').textContent = tr(G.fase === 'LANZAMIENTO' ? 'Volver al garaje' : 'Rendirse');
    G.held = {};
    G.stick = null;
    $('seguir').focus();
  }
}

/** Ajusta los textos y botones visibles a la fase actual. main.js lo llama en cada frame. */
export function actualizarTactil() {
  if (pausa && !pausable()) fijarPausa(false);
  const clave = G.fase + (G.online ?? '');
  if (clave === faseBotones) return;
  faseBotones = clave;
  const { principal, atras } = botonesPara(G.fase);
  const p = $('principal');
  p.dataset.a = principal.a;
  p.textContent = tr(principal.texto);
  $('atras').hidden = !atras;
  if (atras) {
    $('atras').dataset.a = atras.a;
    $('atras').textContent = tr(atras.texto);
  }
  $('btn-pausa').hidden = !pausable();
}

/** Activa los controles táctiles: con pointer:coarse desde el principio o con el primer toque. */
function activarTactil() {
  document.documentElement.classList.add('coarse');
}

/** Botón que envía la acción de su data-a mientras está pulsado (se lee al pulsar: cambia con la fase). */
function botonAccion(btn) {
  let a = null;
  const off = () => {
    btn.classList.remove('on');
    if (a) G.held[a] = false;
    a = null;
  };
  btn.addEventListener('pointerdown', e => {
    SND.init();
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    btn.classList.add('on');
    a = btn.dataset.a;
    G.held[a] = true;
    pulsar(a);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, off);
}

function instalarJoystick() {
  const base = $('joy'),
    pomo = $('pomo');
  let id = null,
    cx = 0,
    cy = 0,
    radio = 1,
    dirs = [];
  const mover = e => {
    const dx = e.clientX - cx,
      dy = e.clientY - cy;
    // El pomo (42 % de la base) no se sale de ella: su recorrido es el radio menos el suyo.
    const [px, py] = pomoJoystick(dx, dy, radio * 0.58);
    pomo.style.transform = `translate(${px}px, ${py}px)`;
    const v = vectorJoystick(dx, dy, radio);
    G.stick = v;
    // Direcciones digitales para menús, garaje y apuntar el lanzamiento: mismo efecto que el teclado.
    const ahora = direcciones(v);
    for (const a of dirs) if (!ahora.includes(a)) G.held[a] = false;
    for (const a of ahora) G.held[a] = true;
    for (const a of nuevas(dirs, ahora)) pulsar(a);
    dirs = ahora;
  };
  const soltar = e => {
    if (e.pointerId !== id) return;
    id = null;
    base.classList.remove('on');
    pomo.style.transform = '';
    for (const a of dirs) G.held[a] = false;
    dirs = [];
    G.stick = null;
  };
  base.addEventListener('pointerdown', e => {
    SND.init();
    e.preventDefault();
    if (id !== null) return;
    id = e.pointerId;
    base.setPointerCapture?.(e.pointerId);
    const r = base.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    radio = r.width / 2;
    base.classList.add('on');
    mover(e);
  });
  base.addEventListener('pointermove', e => {
    if (e.pointerId === id) mover(e);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) base.addEventListener(ev, soltar);
}

function instalarTactil() {
  if (matchMedia('(pointer:coarse)').matches) activarTactil();
  // Portátiles con pantalla táctil y ratón: aparecen al primer toque, no antes.
  addEventListener(
    'pointerdown',
    e => {
      if (e.pointerType === 'touch') activarTactil();
    },
    { capture: true, passive: true },
  );
  instalarJoystick();
  for (const id of ['principal', 'atras']) botonAccion($(id));
  for (const btn of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#pausa button[data-a]')))
    btn.addEventListener('click', () => {
      const a = btn.dataset.a;
      fijarPausa(false);
      pulsar(a);
    });
  $('btn-pausa').addEventListener('click', () => fijarPausa(true));
  $('seguir').addEventListener('click', () => fijarPausa(false));
  // Al cambiar de app o bloquear el móvil, la partida se pausa sola.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && document.documentElement.classList.contains('coarse') && pausable())
      fijarPausa(true);
  });
  actualizarTactil();
}
