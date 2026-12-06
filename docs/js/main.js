/**
 * Punto de entrada: instala la entrada y arranca el bucle de juego.
 * La lógica avanza a paso fijo (PasoFijo: 60 UPS, el mismo paso que app/Main.java) y el render va al ritmo
 * de requestAnimationFrame, interpolando las peonzas entre pasos para que en 120/144 Hz se vea fluido.
 */
import { actualizarTactil, instalarEntrada, pausado } from './input.js';
import { instalarOnline } from './online.js';
import { instalarInicio } from './inicio.js';
import { PasoFijo, DT } from './pasoFijo.js';
import { peonzasVisibles, update } from './partida.js';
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

function frame(now) {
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

  frames++;
  updates += pasos;
  if (now - inicioSegundo >= 1000) {
    debug.fps = frames;
    debug.ups = updates;
    frames = updates = 0;
    inicioSegundo = now;
  }
  requestAnimationFrame(frame);
}

(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  cv.focus();
  requestAnimationFrame(t => {
    prev = inicioSegundo = t;
    frame(t);
  });
});
