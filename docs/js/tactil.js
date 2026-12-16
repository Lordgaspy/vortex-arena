/**
 * Lógica pura de los controles táctiles (#11): sin DOM, para poder testearla con node --test.
 * input.js la usa para traducir el joystick virtual y los botones de pantalla a acciones del juego.
 */

/** Fracción del radio en la que el joystick no hace nada (evita derivas al apoyar el dedo). */
export const ZONA_MUERTA = 0.18;
/** Inclinación mínima en un eje para que cuente como dirección digital (menús, garaje, lanzamiento). */
export const UMBRAL_DIR = 0.5;

/**
 * Convierte el desplazamiento del dedo respecto al centro del joystick (px) en un vector analógico
 * con módulo 0..1. Dentro de la zona muerta devuelve [0, 0]; fuera, reescala para que la fuerza
 * empiece en 0 justo en el borde de la zona muerta y llegue a 1 en el radio.
 */
export function vectorJoystick(dx, dy, radio, zonaMuerta = ZONA_MUERTA) {
  const d = Math.hypot(dx, dy);
  if (!(radio > 0) || d <= radio * zonaMuerta) return [0, 0];
  const fuerza = Math.min(1, (d / radio - zonaMuerta) / (1 - zonaMuerta));
  return [(dx / d) * fuerza, (dy / d) * fuerza];
}

/** Posición del pomo (px, relativa al centro) limitada al radio de la base. */
export function pomoJoystick(dx, dy, radio) {
  const d = Math.hypot(dx, dy);
  return d <= radio ? [dx, dy] : [(dx / d) * radio, (dy / d) * radio];
}

/**
 * Direcciones digitales (las mismas acciones que el teclado) que marca un vector analógico.
 * Hasta dos a la vez (diagonales), en orden horizontal y luego vertical.
 * @param {number[]} v vector [x, y]
 * @param {number} [umbral]
 */
export function direcciones([x, y], umbral = UMBRAL_DIR) {
  const r = [];
  if (x >= umbral) r.push('DERECHA');
  else if (x <= -umbral) r.push('IZQUIERDA');
  if (y >= umbral) r.push('ABAJO');
  else if (y <= -umbral) r.push('ARRIBA');
  return r;
}

/** Direcciones que se acaban de activar (para lanzar `pulsar` una sola vez por inclinación). */
export const nuevas = (antes, ahora) => ahora.filter(a => !antes.includes(a));

/** Fases en las que hay partida en marcha y tiene sentido pausar. */
const EN_PARTIDA = ['LANZAMIENTO', 'COMBATE', 'FIN_RONDA'];

/**
 * Qué muestran los botones de pantalla en cada fase. El botón principal envía la acción que sí
 * hace algo en esa fase (en FIN_RONDA, ACCION no hace nada y CONFIRMAR sí), con un nombre de juego
 * en lugar del nombre de la tecla. `atras` es el botón secundario (null = oculto).
 */
export function botonesPara(fase) {
  switch (fase) {
    case 'LANZAMIENTO':
      return { principal: { a: 'ACCION', texto: 'Lanzar' }, atras: null };
    case 'COMBATE':
      return { principal: { a: 'ACCION', texto: 'Habilidad' }, atras: null };
    case 'FIN_RONDA':
      return { principal: { a: 'CONFIRMAR', texto: 'Seguir' }, atras: null };
    case 'REPETICION':
      return { principal: { a: 'CONFIRMAR', texto: 'Saltar' }, atras: null };
    case 'GARAJE':
      return { principal: { a: 'CONFIRMAR', texto: '¡Combate!' }, atras: { a: 'SALIR', texto: 'Volver' } };
    case 'TORNEO':
      return { principal: { a: 'CONFIRMAR', texto: 'Seguir' }, atras: { a: 'SALIR', texto: 'Abandonar' } };
    case 'FIN_PARTIDA':
      return { principal: { a: 'CONFIRMAR', texto: 'Seguir' }, atras: null };
    default:
      return { principal: { a: 'CONFIRMAR', texto: 'Jugar' }, atras: null };
  }
}

/** ¿Se puede pausar en esta fase? */
export const sePuedePausar = fase => EN_PARTIDA.includes(fase);

/**
 * Qué hace Esc en el teclado: con la pausa abierta, seguir; en partida local, abrir la pausa (desde
 * ahí se puede rendir); en el resto, salir como siempre. Antes Esc en pleno combate del torneo
 * rendía al momento y costaba una vida sin preguntar.
 * @returns 'SEGUIR' | 'PAUSAR' | 'SALIR'
 */
export const teclaEscape = (pausaAbierta, puedePausar) => (pausaAbierta ? 'SEGUIR' : puedePausar ? 'PAUSAR' : 'SALIR');
