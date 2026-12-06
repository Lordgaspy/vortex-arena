/**
 * Punto de entrada: instala la entrada y arranca el bucle de paso fijo (update) + dibujo (render).
 */
import { instalarEntrada } from './input.js';
import { update } from './partida.js';
import { cv } from './render/lienzo.js';
import { render } from './render/index.js';

instalarEntrada();

// Paso fijo 1/60 s, igual que el game loop de Java
const DT = 1 / 60;
let prev = performance.now(),
  acc = 0;
function frame(now) {
  acc += Math.min(0.25, (now - prev) / 1000);
  prev = now;
  while (acc >= DT) {
    update(DT);
    acc -= DT;
  }
  render();
  requestAnimationFrame(frame);
}
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  cv.focus();
  requestAnimationFrame(t => {
    prev = t;
    frame(t);
  });
});
