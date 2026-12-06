/**
 * Acumulador de paso fijo ("fix your timestep"): la lógica siempre avanza en pasos de DT, vaya el
 * render a 30, 60 o 144 FPS. Lo que sobra entre pasos se expone como `alpha` para que el render
 * interpole entre el estado anterior y el actual.
 * Mismo paso que el game loop de app/Main.java (1/60 s): el test de paridad lo comprueba.
 */

/** Actualizaciones de lógica por segundo. */
export const UPS = 60;
/** Duración de un paso de lógica, en segundos. */
export const DT = 1 / UPS;
/** Tiempo real máximo que se acepta de golpe: evita la "espiral de la muerte" tras un parón. */
export const MAX_FRAME = 0.25;

export class PasoFijo {
  #acumulador = 0;

  /** Suma el tiempo real transcurrido (s) y devuelve cuántos pasos de DT toca simular ahora. */
  avanzar(segundosReales) {
    this.#acumulador += Math.min(MAX_FRAME, Math.max(0, segundosReales));
    let pasos = 0;
    while (this.#acumulador >= DT) {
      this.#acumulador -= DT;
      pasos++;
    }
    return pasos;
  }

  /** Fracción [0, 1) del siguiente paso ya transcurrida: el factor de interpolación del render. */
  get alpha() {
    return this.#acumulador / DT;
  }
}
