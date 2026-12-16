/**
 * Lado del anfitrión: recoge los mandos del invitado en orden y prepara las fotos del estado.
 * Módulo puro (sin red ni DOM): `partida.js` le pasa lo que llega y le pide lo que hay que enviar.
 */
import { fotoEvento, msg } from './protocolo.js';
import { RETRASO_MS } from './invitado.js';
import { VEL_BARRA, potenciaEn } from '../lanzamiento.js';

/** Fotos por segundo que el host manda al invitado. La física sigue a 60 UPS. */
export const SNAPS_POR_SEG = 30;
/**
 * Acciones del invitado guardadas a la espera del siguiente paso de física. Un humano no pulsa más
 * de unas pocas por paso; un cliente trucado que inunde de INPUT no puede hacer crecer la cola.
 */
export const MAX_PENDIENTES = 16;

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
    for (const a of m.a) if (this.pendientes.length < MAX_PENDIENTES) this.pendientes.push(a);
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

// La barra de potencia vive en el núcleo (lanzamiento.js); se re-exporta para online.js y los tests.
export { VEL_BARRA, potenciaEn };

/**
 * El host no se fía de la potencia que manda el invitado (con la consola se podía mandar siempre
 * 1.0): solo acepta potencias que la barra haya tenido de verdad en los últimos `margen` segundos
 * de la fase (lo que tarda en llegar el mensaje + el retraso de dibujo del invitado). Si no
 * cuadra, se queda con el valor alcanzable más cercano.
 * @param pot potencia recibida (0..1, ya validada)
 * @param tf tiempo de la fase en el host (s)
 * @param margen ventana hacia atrás (s)
 */
export function potenciaCreible(pot, tf, margen) {
  const desde = Math.max(0, tf - margen);
  let lo = Math.min(potenciaEn(desde), potenciaEn(tf)),
    hi = Math.max(potenciaEn(desde), potenciaEn(tf));
  // Picos (potencia 1) en tf = (π + 2πk) / VEL_BARRA y valles (0) en tf = 2πk / VEL_BARRA
  const hay = fase =>
    Math.floor((tf * VEL_BARRA - fase) / (2 * Math.PI)) >= Math.ceil((desde * VEL_BARRA - fase) / (2 * Math.PI));
  if (hay(Math.PI)) hi = 1;
  if (hay(0)) lo = 0;
  return Math.min(hi, Math.max(lo, pot));
}

/** Ventana mínima y máxima (s) que el host concede al lanzamiento del invitado en potenciaCreible(). */
export const MARGEN_MIN_LANZ = 0.25,
  MARGEN_MAX_LANZ = 0.45;

/**
 * Ventana (s) para potenciaCreible() a partir del ping medido (ms): ida y vuelta de la red, el
 * retraso de dibujo del invitado y holgura para el jitter. El ping lo mide el host con los ecos del
 * latido, y el invitado puede inflarlo retrasando sus ecos; sin tope, la ventana llegaba a 1 s (el
 * 70 % de una vuelta de la barra) y casi siempre incluía el pico. Con 0,45 s cubre el 31 % y sigue
 * bastando para un ping real de hasta unos 200 ms. Sin ping medido se supone uno alto.
 * @param pingMs ping en ms, o null si aún no hay medida
 */
export function margenLanzamiento(pingMs) {
  const p = Number.isFinite(pingMs) ? Math.max(0, pingMs) : 300;
  return Math.min(MARGEN_MAX_LANZ, Math.max(MARGEN_MIN_LANZ, (p + RETRASO_MS) / 1000 + 0.1));
}

/**
 * Lo que el host vuelve a mandar al invitado tras una reconexión. Lo que estaba en vuelo cuando se
 * cortó el canal se perdió: si era el PARTIDA, el invitado se quedaba en el garaje sin aplicar
 * ninguna foto mientras su peonza estaba en la arena. Se reenvía el último PARTIDA si hay una
 * partida en marcha (es idempotente: el invitado rehace las peonzas y la foto siguiente pone el
 * marcador).
 * @param fase fase del host
 * @param ultimaPartida último mensaje PARTIDA enviado, o null
 */
export function reenvioHost(fase, ultimaPartida) {
  return ultimaPartida && fase !== 'MENU' && fase !== 'GARAJE' ? [ultimaPartida] : [];
}

/** Segundos que se espera al otro jugador en el fin de ronda o de partida cuando uno ya ha confirmado. */
export const ESPERA_FIN_S = 10;

/**
 * Fin de ronda (y de partida) compartido: se pasa a lo siguiente cuando confirman **los dos**, o
 * pasados ESPERA_FIN_S. Antes bastaba con que uno pulsara: si el host seguía enseguida, el invitado
 * no llegaba a ver el resultado de la ronda.
 */
export class FinCompartido {
  constructor() {
    this.reiniciar();
  }
  reiniciar() {
    this.host = false;
    this.invitado = false;
    this.desde = null;
  }
  /**
   * @param quien 'host' | 'invitado'
   * @param tf segundos que lleva la fase
   */
  marcar(quien, tf) {
    this[quien] = true;
    this.desde ??= tf;
  }
  /**
   * ¿Toca seguir? Cuando han confirmado los dos, o cuando uno lleva ESPERA_FIN_S esperando al otro
   * (que puede haberse ido a por agua). Si no confirma nadie, no se sigue solo.
   */
  listo(tf) {
    return (this.host && this.invitado) || (this.desde !== null && tf - this.desde >= ESPERA_FIN_S);
  }
}
