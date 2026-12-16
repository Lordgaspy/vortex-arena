/**
 * Lado del invitado: guarda las fotos del host y dibuja el estado con un pequeño retraso,
 * interpolando entre dos fotos. Así el movimiento es suave aunque lleguen a 30 por segundo y con
 * algo de jitter. También numera los INPUT que se envían.
 * Módulo puro: el tiempo se pasa siempre como argumento (ms).
 */
import { envolver, msg } from './protocolo.js';

/** Retraso de dibujo. Dos fotos a 30 Hz son 66 ms; el resto absorbe el jitter de la red. */
export const RETRASO_MS = 100;
const MAX_FOTOS = 32;
/** Sin fotos del host durante este tiempo, se avisa de que el rival tiene el juego parado. */
export const SIN_FOTOS_MS = 1500;
/** Eventos sin entregar como mucho: si no se dibujan (garaje, pestaña en segundo plano) no se acumulan sin fin. */
export const MAX_EVENTOS_COLA = 256;

const lerp = (a, b, t) => a + (b - a) * t;
/** Interpola ángulos en radianes por el camino corto (de 6,2 a 0,1 no da la vuelta entera). */
export function lerpAng(a, b, t) {
  let d = envolver(b - a);
  if (d > Math.PI) d -= 2 * Math.PI;
  return envolver(a + d * t);
}

const NUM = ['x', 'y', 'vx', 'vy', 'rpm', 'rpmMax', 'int', 'esp', 'hab'];
function mezclarPeonza(a, b, t) {
  const o = { estado: t < 1 ? a.estado : b.estado, ang: lerpAng(a.ang, b.ang, t) };
  for (const k of NUM) o[k] = lerp(a[k], b[k], t);
  return o;
}

/**
 * Búfer de fotos ordenado por `tick`. Descarta las repetidas y las que llegan tarde.
 * Los eventos se entregan aparte, una sola vez cada foto, con `eventosNuevos()`.
 */
export class BufferSnaps {
  constructor(retraso = RETRASO_MS) {
    this.retraso = retraso;
    this.fotos = []; // { m, llegada }
    this.ultimoTick = -1;
    this.colaEventos = [];
  }
  /** Mete una foto ya validada recibida en el instante `llegada` (ms). */
  meter(m, llegada) {
    if (m.tick <= this.ultimoTick) return false;
    this.ultimaLlegada = llegada;
    this.ultimoTick = m.tick;
    this.fotos.push({ m, llegada });
    if (this.fotos.length > MAX_FOTOS) this.fotos.shift();
    this.colaEventos.push(...m.ev);
    if (this.colaEventos.length > MAX_EVENTOS_COLA) this.colaEventos.splice(0, this.colaEventos.length - MAX_EVENTOS_COLA);
    return true;
  }
  /**
   * Olvida las fotos y los eventos guardados, pero no el último tick (una foto vieja que llegue
   * tarde se sigue descartando). Al empezar una partida: si no, durante el retraso de dibujo se
   * aplicaba una foto del garaje de la partida anterior a las peonzas nuevas.
   */
  vaciar() {
    this.fotos = [];
    this.colaEventos = [];
  }
  /**
   * ¿Lleva el host más de `ms` sin mandar fotos? Pasa cuando tiene el juego en segundo plano: su
   * bucle se para, pero los latidos (que van aparte) mantienen viva la sala.
   */
  sinFotos(ahora, ms = SIN_FOTOS_MS) {
    return this.ultimaLlegada !== undefined && ahora - this.ultimaLlegada > ms;
  }
  /** Eventos (choques, habilidades...) aún no entregados, para sonido y efectos. */
  eventosNuevos() {
    const e = this.colaEventos;
    this.colaEventos = [];
    return e;
  }
  /** Última foto recibida (marcador, fase), o null. */
  get ultima() {
    return this.fotos.length ? this.fotos[this.fotos.length - 1].m : null;
  }
  /**
   * Estado a dibujar en el instante `ahora` (ms): el que había `retraso` ms antes, interpolado.
   * Si aún no hay dos fotos, o la red se atasca, se queda en la última (no extrapola).
   */
  muestra(ahora) {
    const f = this.fotos;
    if (!f.length) return null;
    const t = ahora - this.retraso;
    if (f.length === 1 || t >= f[f.length - 1].llegada) return f[f.length - 1].m;
    if (t <= f[0].llegada) return f[0].m;
    let i = f.length - 2;
    while (i > 0 && f[i].llegada > t) i--;
    const a = f[i],
      b = f[i + 1];
    const k = b.llegada > a.llegada ? (t - a.llegada) / (b.llegada - a.llegada) : 1;
    // Fase y marcador no se interpolan: cambian de golpe con la foto nueva
    return { ...b.m, j: mezclarPeonza(a.m.j, b.m.j, k), r: mezclarPeonza(a.m.r, b.m.r, k) };
  }
}

/**
 * Prepara los INPUT del invitado. Manda uno cuando cambia la inclinación o se pulsa algo, y si no,
 * uno cada `cadaMs` para que el host sepa que sigue ahí. Las acciones no se pierden: se envían en
 * el siguiente INPUT.
 */
export class EmisorInputs {
  constructor(cadaMs = 1000 / 30) {
    this.cadaMs = cadaMs;
    this.s = 0;
    this.incl = [0, 0];
    this.acciones = [];
    this.ultimoEnvio = -Infinity;
    this.cambio = false;
  }
  pulsar(accion) {
    this.acciones.push(accion);
  }
  inclinar(incl) {
    if (Math.abs(incl[0] - this.incl[0]) > 0.01 || Math.abs(incl[1] - this.incl[1]) > 0.01) {
      this.incl = [incl[0], incl[1]];
      this.cambio = true;
    }
  }
  /** Suelta el mando (inclinación 0) y devuelve el INPUT para mandarlo ya, sin esperar al intervalo. */
  soltar(ahora) {
    this.incl = [0, 0];
    const m = msg.input(this.s++, this.incl, this.acciones);
    this.acciones = this.acciones.slice(m.a.length);
    this.cambio = false;
    this.ultimoEnvio = ahora;
    return m;
  }
  /** @returns el INPUT a enviar ahora, o null si no hace falta */
  sacar(ahora) {
    const hay = this.cambio || this.acciones.length > 0;
    if (!hay && ahora - this.ultimoEnvio < this.cadaMs) return null;
    // Limita a un envío por intervalo salvo que haya acciones (que deben salir cuanto antes)
    if (!this.acciones.length && ahora - this.ultimoEnvio < this.cadaMs / 2) return null;
    const m = msg.input(this.s++, this.incl, this.acciones);
    this.acciones = this.acciones.slice(m.a.length);
    this.cambio = false;
    this.ultimoEnvio = ahora;
    return m;
  }
}

/**
 * Lo que el invitado vuelve a mandar al host tras una reconexión (lo que iba en vuelo se perdió):
 *  - en el garaje, si ya había elegido y estaba esperando, su SELECCION (si no, los dos se quedaban
 *    esperando al otro para siempre);
 *  - en el lanzamiento, si ya lo había fijado, su LANZ.
 * El host ignora lo que no toque en su fase, así que reenviar de más no hace daño.
 */
export function reenvioInvitado({ fase, esperando, sel, fijada, ang, pot }) {
  if (fase === 'GARAJE' && esperando && sel) return [msg.seleccion(sel)];
  if (fase === 'LANZAMIENTO' && fijada) return [msg.lanzamiento(ang, pot)];
  return [];
}
