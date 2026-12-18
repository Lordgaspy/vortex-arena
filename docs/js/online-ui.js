/**
 * Interfaz HTML del online y preferencias del jugador: el panel de sala, la barra de estado, el
 * nombre, la sesión del invitado (para volver tras recargar) y "Ocultar mi IP". Salió de online.js,
 * que se queda con la lógica de la sala (host e invitado).
 */
import { t as tr } from './i18n.js';
import { limpiarNombre } from './red/protocolo.js';
import { crearTransportePeerJS, opcionesRelay } from './red/transporte-peerjs.js';

/** Nombre del jugador, guardado entre visitas. */
const CLAVE_NOMBRE = 'vortex-arena-nombre';
export function miNombre() {
  try {
    return limpiarNombre(localStorage.getItem(CLAVE_NOMBRE));
  } catch {
    return 'Jugador';
  }
}
export function guardarNombre(n) {
  try {
    localStorage.setItem(CLAVE_NOMBRE, limpiarNombre(n));
  } catch {}
}

/**
 * Sesión del invitado en una sala (token y secreto del host), guardada en sessionStorage, que es de
 * esta pestaña y sobrevive a recargarla: si el invitado recarga en plena partida, vuelve como el
 * mismo jugador en vez de quedarse fuera ("sala llena") y perder la partida a los 30 s.
 */
const claveSesion = codigo => 'vortex-arena-sesion-' + codigo;
export function leerSesion(codigo) {
  try {
    const v = JSON.parse(sessionStorage.getItem(claveSesion(codigo)));
    return v && typeof v === 'object' ? v : null; // SalaInvitado valida cada campo
  } catch {
    return null;
  }
}
export function guardarSesion(codigo, sesion) {
  try {
    if (sesion) sessionStorage.setItem(claveSesion(codigo), JSON.stringify(sesion));
    else sessionStorage.removeItem(claveSesion(codigo));
  } catch {}
}

/** "Ocultar mi IP" (conexión solo por TURN), guardado entre visitas. */
const CLAVE_RELAY = 'vortex-arena-relay';
export function quiereRelay() {
  try {
    return localStorage.getItem(CLAVE_RELAY) === '1';
  } catch {
    return false;
  }
}
export function guardarRelay(v) {
  try {
    localStorage.setItem(CLAVE_RELAY, v ? '1' : '0');
  } catch {}
}
/** Transporte con la preferencia de privacidad del jugador. */
export const transporte = () => {
  const base = globalThis.VORTEX_PEERJS ?? {};
  return crearTransportePeerJS(quiereRelay() ? opcionesRelay(base) : base);
};

/** Elemento del panel por id (`any`: según el id es un input, un botón o un div). */
/** @type {(id: string) => any} */
export const $ = id => document.getElementById(id);
export const ui = {
  panel(titulo, texto, { enlace = null, boton = 'Cancelar', pedirNombre = null } = {}) {
    $('op-titulo').textContent = tr(titulo);
    $('op-texto').textContent = tr(texto);
    $('op-enlace').hidden = !enlace;
    // Con pedirNombre = { boton, alAceptar }, el panel pide el nombre antes de seguir
    $('op-nombre-fila').hidden = $('op-ok').hidden = $('op-privacidad').hidden = !pedirNombre;
    ui.alAceptar = pedirNombre?.alAceptar ?? null;
    if (pedirNombre) {
      $('op-ok').textContent = tr(pedirNombre.boton);
      $('op-nombre').value = miNombre() === 'Jugador' ? '' : miNombre();
      $('op-relay').checked = quiereRelay();
      setTimeout(() => $('op-nombre').focus(), 0);
    }
    if (enlace) $('op-url').value = enlace;
    $('op-copiar').textContent = tr('Copiar enlace');
    $('op-cerrar').textContent = tr(boton);
    $('online-panel').hidden = false;
  },
  ocultar() {
    $('online-panel').hidden = true;
  },
  /** Barra pequeña durante la partida: ping y avisos de espera. */
  estado(texto) {
    const e = $('online-estado');
    e.hidden = !texto;
    if (texto) e.textContent = tr(texto);
  },
};
