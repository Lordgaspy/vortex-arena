/**
 * Entrada: teclado, botonera táctil y ratón/dedo sobre el lienzo. Traduce todo a acciones lógicas
 * (ARRIBA, ACCION, CONFIRMAR...) que consume `pulsar()` de partida.js.
 */
import { SND } from './audio.js';
import { G, PREF_DIF, pulsar } from './partida.js';
import { DIF_IDS } from './ia.js';
import { CX, CY, ESC_A, H, W, cv } from './render/lienzo.js';
import { alternarDebug } from './render/debug.js';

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
  });
  if (matchMedia('(pointer:coarse)').matches) document.documentElement.classList.add('coarse');
  for (const btn of document.querySelectorAll('#pad button')) {
    const a = btn.dataset.a;
    const on = e => {
      SND.init();
      e.preventDefault();
      btn.setPointerCapture?.(e.pointerId);
      btn.classList.add('on');
      G.held[a] = true;
      pulsar(a);
    };
    const off = () => {
      btn.classList.remove('on');
      G.held[a] = false;
    };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('lostpointercapture', off);
  }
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
  document.getElementById('mute').addEventListener('click', () => {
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
