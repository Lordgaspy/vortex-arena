/**
 * Punto de entrada: instala la entrada y arranca el bucle de juego.
 * La lógica avanza a paso fijo (PasoFijo: 60 UPS, el mismo paso que app/Main.java) y el render va al ritmo
 * de requestAnimationFrame, interpolando las peonzas entre pasos para que en 120/144 Hz se vea fluido.
 */
import { actualizarTactil, instalarEntrada, pausado } from './input.js';
import { instalarOnline } from './online.js';
import { instalarInicio } from './inicio.js';
import { PasoFijo, DT } from './pasoFijo.js';
import { FIN, G, PTS_VICT, peonzasVisibles, update } from './partida.js';
import { anunciar } from './accesibilidad.js';
import { capturar, fijarAlpha } from './render/interpolacion.js';
import { debug } from './render/debug.js';
import { cv } from './render/lienzo.js';
import { render } from './render/index.js';

instalarEntrada();
instalarOnline();
instalarInicio();

const paso = new PasoFijo();
let prev = performance.now();
let inicioSegundo = prev,
  frames = 0,
  updates = 0;

let erroresSeguidos = 0;

function frame(now) {
  // El siguiente frame se pide primero: si algo lanza una excepción (un dato raro de la red, un
  // fallo de audio...), el juego registra el error y sigue en vez de quedarse congelado para siempre.
  requestAnimationFrame(frame);
  try {
    fotograma(now);
    erroresSeguidos = 0;
  } catch (e) {
    // Sin inundar la consola si el fallo se repite en cada frame
    if (erroresSeguidos++ < 5) console.error('[vortex] error en el bucle del juego:', e);
  }
}

function fotograma(now) {
  // En pausa (botón táctil) no avanza la lógica, pero se sigue dibujando el último estado.
  const pasos = pausado() ? 0 : paso.avanzar((now - prev) / 1000);
  prev = now;
  actualizarTactil();
  for (let i = 0; i < pasos; i++) {
    capturar(peonzasVisibles());
    update(DT);
  }
  fijarAlpha(paso.alpha);
  render();
  anunciar(G, PTS_VICT, f => FIN[f]?.[1] ?? 0);

  frames++;
  updates += pasos;
  if (now - inicioSegundo >= 1000) {
    debug.fps = frames;
    debug.ups = updates;
    frames = updates = 0;
    inicioSegundo = now;
  }
}

(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  cv.focus();
  requestAnimationFrame(t => {
    prev = inicioSegundo = t;
    frame(t);
  });
});
