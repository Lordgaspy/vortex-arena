/**
 * Lado del anfitrión: recoge los mandos del invitado en orden y prepara las fotos del estado.
 * Módulo puro (sin red ni DOM): `partida.js` le pasa lo que llega y le pide lo que hay que enviar.
 */
import { fotoEvento, msg } from './protocolo.js';

/** Fotos por segundo que el host manda al invitado. La física sigue a 60 UPS. */
export const SNAPS_POR_SEG = 30;

/**
 * Cola de mandos del invitado.
 * - La inclinación es un estado: vale la del último INPUT aplicado (un INPUT viejo no la pisa).
 * - Las acciones son pulsaciones: se acumulan y se entregan una sola vez, en el orden en que
 *   se pulsaron, aunque lleguen varias entre dos pasos de física.
 * - Un INPUT repetido o que llega tarde (secuencia ≤ la última) se descarta entero.
 */
export class ColaInputs {
  constructor() {
    this.reiniciar();
  }
  reiniciar() {
    this.ultimo = -1;
    this.incl = [0, 0];
    this.pendientes = [];
  }
  /** Mete un INPUT ya validado. Devuelve false si se descartó por viejo o repetido. */
  meter(m) {
    if (m.s <= this.ultimo) return false;
    this.ultimo = m.s;
    this.incl = [m.x, m.y];
    this.pendientes.push(...m.a);
    return true;
  }
  /** Lo que se aplica en este paso de física: inclinación actual y acciones nuevas. */
  tomar() {
    const acciones = this.pendientes;
    this.pendientes = [];
    return { incl: this.incl, acciones };
  }
  /** Número del último INPUT aplicado, para el `ack` de la foto. */
  get ack() {
    return this.ultimo;
  }
}

/**
 * Decide cuándo toca mandar foto y junta los eventos de los pasos intermedios, para no perder un
 * choque que pasó en un paso sin foto.
 */
export class EmisorSnaps {
  constructor(porSeg = SNAPS_POR_SEG, ups = 60) {
    this.cada = Math.max(1, Math.round(ups / porSeg));
    this.tick = 0;
    this.eventos = [];
  }
  /**
   * Llamar una vez por paso de física con los eventos de ese paso.
   * @returns el mensaje SNAP si toca enviarlo en este paso, o null
   */
  paso(estado, eventos = [], ack = -1) {
    this.tick++;
    for (const e of eventos) this.eventos.push(fotoEvento(e, estado.j, estado.r));
    if (this.tick % this.cada !== 0) return null;
    const m = msg.snap({ ...estado, tick: this.tick, ack, ev: this.eventos });
    this.eventos = [];
    return m;
  }
}
