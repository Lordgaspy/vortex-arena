/**
 * Catálogo único de parámetros físicos de la web. Todo lo que ajusta el equilibrio del combate
 * está aquí: el resto del código (física, modelo, IA) lo lee de este módulo y no guarda números
 * mágicos propios.
 *
 * Unidades: distancias en px, tiempo en s, velocidades en px/s, aceleraciones en px/s², giro en RPM.
 *
 * Los valores marcados "= Java" siguen siendo los de physics/MotorFisico.java y el test de paridad
 * (test/web/paridad-java.test.mjs) los vigila. Los marcados "solo web" son del paso 2 (Issue #3):
 * Java está congelado, así que no existen allí y no se comparan.
 */

/** Giro de referencia: con estas RPM una peonza va al 100 % de su "fuerza de giro". */
export const RPM_REF = 6000;
/** Por debajo de esta fracción de sus RPM iniciales la peonza empieza a tambalearse. */
export const UMBRAL_TAMB = 0.25;

/**
 * Inercia de referencia (masa · radio²) de una peonza media (~62 de masa, ~27,5 px de radio).
 * Las peonzas más pesadas o anchas tienen más inercia: pierden RPM más despacio. Solo web.
 */
export const MASA_REF = 62,
  RADIO_REF = 27.5;

export const F = {
  // ---- Control del jugador (= Java)
  MB: 300, // maniobra base (px/s²)
  MA: 220, // maniobra extra por agilidad
  CESION: 0.6, // cuánto cede la tracción orbital cuando el jugador inclina
  CCTRL: 50, // RPM/s que cuesta inclinar a fondo

  // ---- Órbita y rozamiento con el suelo (= Java salvo AMB y AMP)
  // AMB y AMP bajan en la web (ajuste de finales, test/web/finales.mjs): con los de Java la velocidad
  // de un choque se reducía a la mitad cada ~0,6 s y la peonza casi nunca llegaba a una tronera
  // (Expulsión 6-16 %). velExp, RAMPA y REBOTE no influían: casi toda llegada a tronera ya salía.
  EMPUJE: 0.55, // empuje centrífugo que compensa la pendiente al orbitar
  VBASE: 100, // velocidad orbital objetivo base
  VAGI: 220, // velocidad orbital extra por agilidad
  TRAC: 1.6, // tracción de la punta hacia la velocidad orbital
  AMB: 0.04, // solo web (Java 0.25): amortiguación base de la velocidad (1/s)
  AMP: 0.65, // solo web (Java 1.4): amortiguación extra de las puntas poco agresivas
  TAMBF: 220, // fuerza aleatoria del tambaleo
  VVIS: Math.PI * 14, // giro visual (rad/s) a RPM_REF

  // ---- Decaimiento del giro (DEC, DECF y MULT_T = Java; el resto solo web)
  DEC: 0.05, // pérdida viscosa: RPM/s por RPM y por unidad de fricción
  DECF: 25, // pérdida fija por rozamiento seco de la punta (RPM/s)
  MULT_T: 2.4, // multiplicador de pérdida mientras se tambalea
  EXP_INERCIA: 0.15, // solo web: cuánto pesa la inercia (0 = nada, 1 = proporcional a masa · radio²)
  ARRASTRE: 0.03, // solo web: RPM/s perdidas por px/s de desplazamiento y unidad de fricción de la punta

  // ---- Choques entre peonzas (REST, CLASH, TANG, ESC = Java; el resto solo web)
  REST: 0.75, // restitución en choques lentos
  REST_MIN: 0.45, // solo web: restitución en choques muy rápidos (se deforma y se disipa más)
  V_REST: 500, // solo web: velocidad relativa (px/s) a la que la restitución está a medio camino
  CLASH: 11500, // impulso extra por el roce de los bordes girando
  CLASH_MIN: 0.6, // solo web: fracción del clash en un roce sin velocidad de acercamiento
  V_CLASH: 250, // solo web: velocidad de acercamiento (px/s) a la que el clash es completo
  MU_REF: MASA_REF / 2, // solo web: masa reducida de referencia (dos peonzas medias)
  V_ROCE: 120, // solo web (Issue #38): por debajo de esta velocidad de acercamiento (px/s) un choque es un roce
  TANG: 0.35, // parte tangencial del clash (desvía en vez de empujar)
  ESC: 1000, // escala del impulso a "intensidad" de choque

  // ---- Daño (= Java salvo DANO, que compensa los choques más vivos del ajuste de finales)
  // 0,71 → 0,67 al girar las salidas (lanzamiento.js): los choques de salida son más de frente y el
  // desgaste subía; así los finales vuelven a ~50 % desgaste, ~29 % expulsión y ~21 % estallido.
  DANO: 0.67, // solo web (Java 0.74): integridad perdida por unidad de daño
  PRPM: 22, // RPM perdidas por unidad de daño (se divide por la inercia relativa: solo web)
  CD: 0.09, // enfriamiento entre choques (s)
  UCRIT: 14, // intensidad mínima para un crítico
  PCRIT: 0.18, // probabilidad de crítico
  MCRIT: 1.8, // multiplicador del crítico
  CARGA: 1.9, // espíritu ganado por unidad de intensidad

  // ---- Borde del estadio (REBOTE y PRPM_PARED = Java; el resto solo web)
  REBOTE: 0.55, // restitución contra la pared en golpes lentos
  REBOTE_MIN: 0.3, // solo web: restitución contra la pared en golpes muy rápidos
  V_REBOTE: 400, // solo web: velocidad radial a la que el rebote está a medio camino
  PRPM_PARED: 0.5, // RPM perdidas por px/s de golpe contra la pared
  LABIO: 0.78, // solo web: fracción del radio donde empieza el borde cóncavo (labio)
  LABIO_K: 1.6, // solo web: pendiente extra del labio en la pared, en múltiplos de la del cuenco
  EMPUJE_SALIDA: 80,
  RAMPA: 0.3, // solo web (paso 3): fracción de la pendiente del cuenco que queda delante de una tronera, fuera del labio // solo web (en Java es un literal): empujón hacia fuera al ser expulsada

  // ---- Peonzas paradas o fuera (solo web: en Java eran literales del motor)
  K_PARADA: 0.35, // fracción de la pendiente que aún nota una peonza parada (rueda, no orbita)
  AMORT_PARADA: 3.5, // amortiguación de una peonza parada (1/s)
  AMORT_FUERA: 0.6, // amortiguación de una peonza que ha salido del estadio (1/s)

  // ---- Habilidades (= Java)
  IMP_ESP: 620, // impulso de la Embestida (px/s)
  COSTE_ESP: 0.06, // RPM (fracción de las iniciales) que cuesta la Embestida
  COSTE_ESCUDO: 0.03, // RPM que cuesta el Escudo
  RENACER: 0.25, // RPM que recupera Renacer
  RETRO_ESCUDO: 0.5, // retroceso que recibe quien tiene el Escudo activo
  RPM_ESCUDO: 0.4, // fracción de la pérdida de RPM que sí entra con el Escudo
};

/**
 * Física de cada estadio (velExp = Java; k y semi solo web desde el ajuste de finales). k es la pendiente del cuenco (aceleración
 * hacia el centro por px de distancia), semi el semiancho de cada tronera en grados y velExp la
 * velocidad radial mínima para salir por una tronera. El nombre, la descripción y el color están
 * en modelo.js, que los junta con estos.
 *
 * Ajuste de finales (test/web/finales.mjs): con el freno de AMB/AMP más bajo, el Plano se volvía un
 * tobogán (35 % Expulsión, 7 % Estallido) y en el Profundo casi no se podía expulsar (6 %).
 */
export const ESTADIOS = {
  CLASICO: { k: 2.6, semi: 19, velExp: 90 }, // Java: semi 15
  PLANO: { k: 2.3, semi: 16, velExp: 75 }, // Java: k 1.7, semi 19
  PROFUNDO: { k: 2.7, semi: 18, velExp: 125 }, // Java: k 3.6, semi 11
};
/** Radio del estadio (px) y ángulos de las troneras (grados). */
export const RADIO_ESTADIO = 330,
  TRONERAS = [90, 210, 330];

/**
 * Tipos de peonza (paso 3, solo web). El tipo sale de las piezas: con 3 o 4 piezas del mismo estilo
 * la peonza es de ese tipo; si no, es Equilibrio. Cada tipo multiplica stats que usa la física:
 * impacto y defensa (daño de los choques), fricción (pérdida de giro), agilidad (maniobra y órbita)
 * y empuje (cuánto retrocede el rival al recibir su choque, sin cambiar el daño).
 */
export const BONUS_TIPO = {
  // Reajustado junto con AJUSTE_PIEZA con test/web/jugabilidad.mjs (garaje): con las piezas que de
  // verdad monta la gente, ningún tipo gana más del ~57 % a otro. Antes (Defensa 1,2; Resistencia
  // 1,3 y 0,85; Equilibrio 1,12 y 0,94) había piedra-papel-tijera solo entre las peonzas de
  // referencia, y con piezas mezcladas el Ataque perdía contra todos.
  //
  // Contrapesos (Issue #38): con solo multiplicadores salía una escalera (el Ataque ganaba a todos)
  // en vez de un ciclo. Cada tipo del ciclo Ataque > Resistencia > Defensa > Ataque tiene ahora una
  // mecánica propia, medida con test/web/jugabilidad.mjs (garaje):
  //  - ancla (Defensa, "Anclaje"): fracción del retroceso de los choques que NO recibe. El Ataque
  //    ganaba sobre todo por Expulsión y la Defensa no tenía nada contra el empujón.
  //  - roce (Resistencia, "Roce"): fracción del daño que no le hacen los roces lentos (acercamiento
  //    < F.V_ROCE). La Defensa casi parada la rompía a base de roces; el Ataque golpea rápido y le
  //    sigue ganando.
  //  Con las salidas giradas (auditoría v2, M3) la Defensa perdía terreno ante el Ataque: defensa
  //  1,05 → 1,08 y ancla 0,6 → 0,7 dejan el ciclo en ~63 % por enlace (jugabilidad.mjs, ciclo).
  ATAQUE: { impacto: 1, defensa: 1, fric: 1, agi: 0, empuje: 1.3, ancla: 0, roce: 0 },
  DEFENSA: { impacto: 1, defensa: 1.08, fric: 1, agi: 0, empuje: 1, ancla: 0.7, roce: 0 },
  RESISTENCIA: { impacto: 1, defensa: 1.15, fric: 0.8, agi: 0, empuje: 1, ancla: 0, roce: 0.1 },
  // Equilibrio queda fuera del ciclo: con 54 de las 81 combinaciones es lo que monta casi todo el
  // mundo, y perdía el 63 % contra el Ataque. Un anclaje parcial y algo de defensa lo dejan en
  // 45-55 % contra todos (jugabilidad.mjs, ciclo). Ojo: defensa es un filo (1,15 ya da +15 puntos).
  EQUILIBRIO: { impacto: 1, defensa: 1.05, fric: 0.97, agi: 0, empuje: 1, ancla: 0.3, roce: 0 },
};

/**
 * Ajustes de equilibrio de piezas (solo web). El catálogo de modelo.js sigue idéntico al de Java
 * (lo vigila el test de paridad); aquí se sustituyen campos de una pieza por su valor en la web.
 * Ajustado con test/web/jugabilidad.mjs (garaje) para que ninguna pieza ni combinación domine.
 */
export const AJUSTE_PIEZA = {
  // Núcleos: el Cangrejo (Escudo) perdía el 66 % de sus combates y el Fénix (Renacer) ganaba el 63 %
  'Cangrejo Titán': { imp: 1.2, fric: 0.03 }, // Java: imp 0.9, fric 0.05
  // Con el Equilibrio reforzado, las mezclas Dragón + Garra (Dragón/Garra/Bastión/Bola) ganaban el 80-82 %
  'Dragón Carmesí': { imp: 1.3 }, // Java: 1.35
  'Garra Triple': { imp: 1.32 }, // Java: 1.4
  'Fénix Eterno': { fric: 0.04 }, // Java: 0.02
  // Anillos y discos: el peso manda (más inercia y defensa); los ligeros reciben peso o golpe
  'Halo Liso': { imp: 1.0, peso: 15 }, // Java: imp 0.85, peso 13
  'Martillo 42': { imp: 1.2 }, // Java: 1.15
  'Bastión 48': { fric: 0.05 }, // Java: 0.02 (el disco más pesado era además el que menos frenaba)
  'Perímetro 38': { peso: 45 }, // Java: 38
  // Puntas: la Bola (defensa) rozaba menos que la Aguja (resistencia) y ganaba el 62 %
  'Plana Rush': { fric: 0.5 }, // Java: 0.55
  'Bola Muro': { fric: 0.5 }, // Java: 0.36
  'Aguja Eterna': { fric: 0.38 }, // Java: 0.5
};

/**
 * Lanzamiento (solo web): la potencia (0..1) del medidor se convierte en RPM y velocidad iniciales.
 * Un mal lanzamiento debe costar, pero no decidir el combate (ver jugabilidad.mjs, habilidad).
 * Con 3000 RPM al 0 %, un lanzamiento al 100 % ganaba el 78 % a uno al 50 % sin mando; con 4500, el 67 %.
 */
export const LANZ = { RPM_MIN: 4500, RPM_MAX: 6000, V_MIN: 180, V_MAX: 420 };
