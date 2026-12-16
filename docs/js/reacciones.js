/**
 * Reacciones de la presentación a lo que pasa en la arena: partículas, ondas, temblor, animal de la
 * habilidad y sonido. Lo usan la partida local, la repetición y el invitado online.
 *
 * No importa partida.js (ni el render ni la red): recibe el evento y devuelve lo que la partida
 * tiene que saber (el hit-stop). Así no hay ciclos y se puede probar sin navegador.
 */
import { CAT, habilidad } from './modelo.js';
import { crearFX } from './efectos.js';
import { SND } from './audio.js';

export { crearFX };

/** Efectos activos. La repetición los cambia por unos propios y luego los restaura (usarFX). */
export let FX = crearFX();
export function usarFX(fx) {
  FX = fx;
}

/**
 * Efectos y sonido de un evento de la física. Devuelve cuánto debe congelarse la partida (hit-stop,
 * en segundos) o null si el evento no la congela.
 */
export function reaccionar(e) {
  let hit = null;
  SND.play(e.t === 'CHOQUE' && e.crit ? 'CRITICO' : e.t, e.int);
  if (e.t === 'CHOQUE') {
    FX.chispas(e.x, e.y, e.nx, e.ny, e.int, e.crit ? '#ff2e88' : e.origen.piezas.ANILLO.color);
    FX.temblor(Math.min(18, e.int * 0.75));
    if (e.int > 5) hit = 0.035;
    if (e.crit) {
      FX.onda(e.x, e.y, 110, 0.45, '#ff2e88');
      hit = 0.07;
    }
  } else if (e.t === 'PARED') {
    FX.chispas(e.x, e.y, e.nx, e.ny, e.int * 2, '#00f0ff');
    FX.temblor(Math.min(6, e.int * 1.5));
  } else if (e.t === 'EXPULSION') {
    FX.onda(e.x, e.y, 160, 0.6, '#ff7a3d');
    FX.chispas(e.x, e.y, e.nx, e.ny, 20, '#ff7a3d');
    FX.temblor(14);
  } else if (e.t === 'ESTALLIDO') {
    FX.fragmentos(
      e.x,
      e.y,
      CAT.map(c => e.origen.piezas[c].color),
    );
    FX.onda(e.x, e.y, 220, 0.7, '#ffffff');
    FX.onda(e.x, e.y, 150, 0.5, '#ff2e88');
    FX.temblor(22);
    hit = 0.09;
  }
  return hit;
}
export function efEsp(b) {
  const h = habilidad(b);
  FX.animal(b);
  if (h === 'EMBESTIDA') {
    FX.onda(b.x, b.y, 120, 0.4, b.piezas.NUCLEO.color);
    FX.temblor(6);
  } else if (h === 'ESCUDO') {
    FX.onda(b.x, b.y, 90, 0.5, '#2ee6a8');
    FX.onda(b.x, b.y, 60, 0.35, '#ffffff');
  } else {
    FX.onda(b.x, b.y, 160, 0.8, '#ffb627');
    FX.onda(b.x, b.y, 100, 0.6, '#fff3b0');
  }
  SND.play(h);
}
