/**
 * Base de conocimiento de la IA del rival: reglas declarativas que ejecuta motorReglas.js.
 *
 * La IA percibe el combate con números (posiciones, giro, Integridad) y los traduce a hechos
 * simbólicos (ver percibir() en ia.js). Estas reglas razonan solo con esos símbolos, en capas que
 * el validador obliga a respetar por prioridad (estratificación):
 *
 *   percepción ─▶ hechos intermedios (60) ─▶ deseo (40-45) ─▶ restricciones (10) ─▶ acción (1-5)
 *
 *  - Hechos intermedios: conceptos que combinan percepciones (p. ej. peligro_de_choque).
 *  - Deseo: qué estado querría la IA ahora mismo (ATACAR / ESQUIVAR / AGUANTAR).
 *  - Restricciones: cuándo se le permite cambiar de estado (histéresis: no parpadear).
 *  - Acción: el estado final, que es el deseo si el cambio está permitido o el estado de antes.
 *
 * Dentro de una capa decide la prioridad: esquivar (42) se impone a atacar (41), y aguantar (40)
 * es la regla por defecto. Como la memoria es monótona, la primera que fija `deseo` gana.
 *
 * Cada dificultad es un CONJUNTO de reglas: Fácil no tiene la de esquivar, y las de contraataque
 * por patrones solo las tienen Normal y Difícil. La dificultad también cambia los números de
 * percepción y puntería (DIFICULTADES en ia.js), pero lo que la IA SABE hacer está aquí.
 */

/** Hechos que pone la percepción (ia.js); ninguna regla los deriva. */
export const PERCEPCIONES = {
  rival_en_juego: 'el rival sigue girando dentro del estadio',
  amenaza: 'el rival está cerca y viene rápido hacia mí (o con la Embestida activa)',
  chocar_no_conviene: 'la presión para atacar está por debajo del umbral de esquivar de mi personalidad',
  presion_a_favor: 'la lectura del combate dice que atacar compensa (giro, Integridad, personalidad)',
  estado: 'el estado en el que estaba (ATACAR / ESQUIVAR / AGUANTAR)',
  estado_asentado: 'llevo en este estado el tiempo mínimo para poder cambiar',
  patron: 'estilo del rival detectado en lo que va de combate (ver patrones.js)',
  pierdo_en_giro: 'me queda menos vida de giro que al rival',
};

const R = (id, prioridad, si, entonces, porque) => ({ id, prioridad, si, entonces, porque });

/** Reglas que tienen todas las dificultades. */
export const COMUNES = [
  // Hechos intermedios
  R('peligro_de_choque', 60, ['amenaza', 'chocar_no_conviene'], { peligro_de_choque: true }, 'viene a por mí y el choque no me conviene'),

  // Deseo
  R('sin_rival', 45, ['!rival_en_juego'], { deseo: 'AGUANTAR' }, 'el rival ya no está en juego: no hay nada que hacer'),
  R('atacar', 41, ['rival_en_juego', 'presion_a_favor'], { deseo: 'ATACAR' }, 'la lectura del combate dice que atacar compensa'),
  R('aguantar', 40, [], { deseo: 'AGUANTAR' }, 'por defecto: esperar cerca del centro gastando poco giro'),

  // Restricciones (histéresis)
  R('estado_asentado', 10, ['estado_asentado'], { cambio_permitido: true }, 'ya llevo el tiempo mínimo en el estado'),
  R('esquivar_no_espera', 10, ['deseo=ESQUIVAR'], { cambio_permitido: true }, 'esquivar no puede esperar a la histéresis'),

  // Acción
  R('cambiar', 5, ['deseo', 'cambio_permitido'], { accion: '@deseo' }, 'cambio de estado permitido'),
  R('mantener', 1, ['estado'], { accion: '@estado' }, 'aún no puedo cambiar: sigo como estaba (histéresis)'),
];

/** Saber esquivar: apartarse en perpendicular cuando viene un choque que no conviene. */
export const ESQUIVA = [
  R('esquivar', 42, ['rival_en_juego', 'peligro_de_choque'], { deseo: 'ESQUIVAR' }, 'viene a por mí y el choque no me conviene: me aparto'),
];

/**
 * Contraataque según el estilo del rival detectado por patrones.js. Va por encima de las reglas de
 * deseo normales (43 > 42) porque es conocimiento más específico sobre ESTE rival.
 *
 * Medido con `node test/web/patrones.mjs`: contra un rival que espera en el centro, ir a por él
 * cuando se va perdiendo en giro EMPEORABA a Difícil (47 % contra sí misma sin patrones), y quedarse
 * esperando cuando se va ganando la mejora (54-56 % con peonzas iguales). También se probó esquivar
 * más a un rival AGRESIVO y no cambió nada medible, así que esa regla no está: el patrón se detecta
 * y se ve en F3, pero no se usa hasta tener una regla que demuestre servir.
 */
export const CONTRAATAQUE = [
  R('contra_campero', 43, ['rival_en_juego', 'patron=CAMPERO', '!pierdo_en_giro'], { deseo: 'AGUANTAR' },
    'espera en el centro y me queda más giro: si no viene, gano por Desgaste sin arriesgar'),
];

/** Conjunto de reglas de cada dificultad. */
export const REGLAS = {
  FACIL: [...COMUNES],
  NORMAL: [...COMUNES, ...ESQUIVA, ...CONTRAATAQUE],
  DIFICIL: [...COMUNES, ...ESQUIVA, ...CONTRAATAQUE],
};
