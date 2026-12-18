/**
 * Accesibilidad del lienzo (auditoría v2, M6).
 *
 * - Paleta para daltonismo: el rojo de Ataque y el verde de Defensa son la pareja que peor se
 *   distingue con deuteranopia o protanopia. La alternativa es la de Okabe-Ito (naranja, azul,
 *   amarillo y rosa), pensada para eso. Se elige con la tecla C o el botón "Colores" y se guarda.
 * - Letra del tipo junto a cada peonza (A/D/R/E), para no depender solo del color.
 * - Anuncios para lectores de pantalla: el lienzo es opaco, así que fase, marcador y resultado se
 *   escriben también en una región `aria-live`.
 *
 * Solo pinta y escribe en el DOM: no toca la física ni Math.random.
 */
import { TIPOS_PEONZA } from './modelo.js';
import { t } from './i18n.js';

const CLAVE = 'vortex-arena-daltonismo';

/** Colores de tipo seguros para daltonismo (Okabe-Ito, aclarados lo justo para el fondo oscuro). */
export const PALETA_DALTONISMO = Object.freeze({
  ATAQUE: '#e69f00',
  DEFENSA: '#56b4e9',
  RESISTENCIA: '#f0e442',
  EQUILIBRIO: '#cc79a7',
});
/** Extremos de la barra de integridad (rota → entera) en cada paleta. */
const INTEGRIDAD = { normal: ['#ff3b5c', '#39ff9e'], daltonismo: ['#e69f00', '#56b4e9'] };

function leer() {
  try {
    return localStorage.getItem(CLAVE) === '1';
  } catch {
    return false;
  }
}

export const ACC = {
  daltonismo: leer(),
  fijar(v) {
    this.daltonismo = !!v;
    try {
      localStorage.setItem(CLAVE, this.daltonismo ? '1' : '0');
    } catch {}
  },
  alternar() {
    this.fijar(!this.daltonismo);
    return this.daltonismo;
  },
  /** Texto del botón, en español (se traduce al pintarlo). */
  get etiqueta() {
    return this.daltonismo ? 'Colores: daltonismo' : 'Colores: normales';
  },
};

/** Color de un tipo de peonza con la paleta activa. */
export function colorTipo(tipo) {
  if (!Object.hasOwn(TIPOS_PEONZA, tipo)) return null;
  return ACC.daltonismo ? PALETA_DALTONISMO[tipo] : TIPOS_PEONZA[tipo].col;
}
/** Extremos [rota, entera] de la barra de integridad con la paleta activa. */
export const coloresIntegridad = () => INTEGRIDAD[ACC.daltonismo ? 'daltonismo' : 'normal'];

/** Letra del tipo en el idioma actual: la inicial de su nombre (A/D/R/E, en inglés A/D/S/B). */
export function letraTipo(tipo) {
  return Object.hasOwn(TIPOS_PEONZA, tipo) ? t(TIPOS_PEONZA[tipo].nombre).charAt(0).toUpperCase() : '';
}

// ---- Anuncios para lectores de pantalla ------------------------------------------------------

/** Nombre del final de ronda, como en el cartel (`FIN` de partida.js). */
const NOMBRE_FIN = { DESGASTE: 'DESGASTE', EXPULSION: 'EXPULSIÓN', ESTALLIDO: 'ESTALLIDO' };

/**
 * Frases (en español, sin traducir) que describen el estado de la partida para un lector de
 * pantalla, o `[]` si no hay nada que anunciar. Es pura: recibe lo que necesita.
 *
 * @param {{fase: string, pj: number, pr: number, fin: string|null, ganoJ: boolean|null,
 *   online: boolean, puntosFin: number, victoria: boolean}} e
 */
export function frasesAnuncio(e) {
  const marcador = `Marcador: tú ${e.pj}, ${e.online ? 'tu rival' : 'la IA'} ${e.pr}.`;
  switch (e.fase) {
    case 'MENU':
      return ['Menú principal.'];
    case 'GARAJE':
      return ['Garaje: elige las piezas de tu peonza.'];
    case 'TORNEO':
      return ['Torneo: elige rival.'];
    case 'LANZAMIENTO':
      return ['Lanzamiento: elige ángulo y potencia.', marcador];
    case 'COMBATE':
      return ['¡Combate!'];
    case 'FIN_RONDA': {
      if (e.ganoJ === null || !Object.hasOwn(NOMBRE_FIN, e.fin)) return ['Empate: ambas peonzas caen a la vez.', marcador];
      const quien = e.ganoJ ? 'Ganas' : e.online ? 'Tu rival gana' : 'La IA gana';
      const pts = e.puntosFin === 1 ? '1 punto' : `${e.puntosFin} puntos`;
      return [`${quien} la ronda por ${NOMBRE_FIN[e.fin]} (${pts}).`, marcador];
    }
    case 'FIN_PARTIDA':
      return [`${e.victoria ? 'Victoria' : 'Derrota'}: ${e.pj} a ${e.pr}.`];
    case 'REPETICION':
      return ['Repetición del final.'];
    default:
      return [];
  }
}

let ultimaClave = '';
/**
 * Llamada en cada frame: si cambió la fase o el marcador, escribe el anuncio traducido en el
 * elemento `aria-live`. Sin cambios no construye ningún texto.
 */
export function anunciar(G, ptsVict, puntosDe, el = globalThis.document?.getElementById('anuncio')) {
  if (!el) return;
  const clave = `${G.fase}|${G.pj}|${G.pr}|${G.fin}`;
  if (clave === ultimaClave) return;
  ultimaClave = clave;
  const frases = frasesAnuncio({
    fase: G.fase,
    pj: G.pj,
    pr: G.pr,
    fin: G.fin,
    ganoJ: G.ganoJ ?? null,
    online: !!G.online,
    puntosFin: G.fin ? puntosDe(G.fin) : 0,
    victoria: G.pj >= ptsVict && G.pj > G.pr,
  });
  if (frases.length) el.textContent = frases.map(f => t(f)).join(' ');
}
