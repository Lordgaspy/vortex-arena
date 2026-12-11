/**
 * IA del rival (solo web): tres estados ATACAR / ESQUIVAR / AGUANTAR y tres dificultades.
 *
 * Desde el curso de IA, la decisión de estado es un sistema basado en conocimiento: percibir()
 * convierte el combate en hechos simbólicos, la base de reglas de la dificultad (reglasIA.js) dice
 * qué hacer y el motor de inferencia (motorReglas.js) la ejecuta. Aquí quedan la percepción y la
 * parte numérica: cómo se ataca, se esquiva o se aguanta una vez decidido.
 *
 * Cada `reaccion` segundos la IA mira el combate y decide su estado:
 *  - ATACAR: va a por el rival. En Normal y Difícil se coloca primero detrás de él para empujarlo
 *    hacia la tronera más cercana, que es como se gana por expulsión.
 *  - ESQUIVAR: el rival viene rápido y chocar no le conviene; se aparta en perpendicular hacia el centro.
 *  - AGUANTAR: se queda cerca del centro inclinando poco, que inclinar cuesta giro.
 *
 * La decisión sale de comparar Integridad y giro propios con los del rival: quien tiene más vida
 * de giro gana esperando (Desgaste), así que ataca quien va por detrás en giro o por delante en
 * Integridad. La personalidad (estrategia) desplaza esos umbrales y la dificultad decide cuánto
 * "lee" la IA el combate, lo rápido que reacciona, lo fina que apunta y si cuida sus troneras.
 *
 * Cada instancia tiene su propio estado; `IA` es la del rival en el juego. Todo el azar sale de
 * `azar` (por defecto Math.random), así que con Math.random sembrado el combate es reproducible.
 */
import { CAT, CATALOGO, EST, crearBey, enJuego, enSalida, habActiva, habDisponible, habilidad, tamb } from './modelo.js';
import { F } from './parametros.js';
import { inercia } from './fisica.js';
import { inferir } from './motorReglas.js';
import { REGLAS } from './reglasIA.js';
import { crearObservador } from './patrones.js';

export const ESTRAT = {
  ATAQUE: 'Agresiva',
  DEFENSA: 'Defensiva',
  RESISTENCIA: 'Resistencia',
  EQUILIBRADA: 'Equilibrada',
};

/**
 * Las tres dificultades. Todos los números de comportamiento de la IA están aquí.
 *  - reaccion: segundos entre decisiones [mín, máx].
 *  - ruido: error de puntería en radianes (± uniforme).
 *  - anticipa: segundos que adelanta la posición del rival al apuntar.
 *  - lectura: cuánto pesa la comparación de giro e Integridad (0 = solo personalidad).
 *  - nervio: ganas extra de atacar aunque no convenga (la IA fácil va a por ti).
 *  - calma: fracción del radio hasta la que AGUANTAR no inclina nada (inclinar cuesta giro).
 *  - troneras: si apunta a empujar al rival hacia una tronera.
 *  - guiado: cuánto corrige su propia velocidad al perseguir (0 = apunta sin más y pasa de largo).
 *  - cuida: cuánto se protege de sus propias troneras (0..1).
 *  (Si sabe esquivar ya no es un número: depende de si su conjunto de reglas tiene la de esquivar.)
 *  - potencia: rango de potencia del lanzamiento.
 *  - habilidad: segundos de retraso al tener la habilidad lista [mín, máx]; `torpe` la gasta sin mirar.
 */
export const DIFICULTADES = {
  FACIL: {
    nombre: 'Fácil',
    desc: 'Va a por ti sin pensar y se acerca demasiado a las troneras',
    col: '#39ff9e',
    reaccion: [0.32, 0.5],
    ruido: 0.5,
    anticipa: 0,
    lectura: 0.2,
    nervio: 0.3,
    calma: 0.15,
    troneras: false,
    guiado: 0.3,
    cuida: 0.15,
    potencia: [0.5, 0.8],
    habilidad: [0.8, 2.0],
    torpe: true,
  },
  NORMAL: {
    nombre: 'Normal',
    desc: 'Lee el combate a ratos e intenta echarte por una tronera',
    col: '#ffd23f',
    reaccion: [0.2, 0.32],
    ruido: 0.3,
    anticipa: 0.15,
    lectura: 0.5,
    nervio: 0.15,
    calma: 0.35,
    troneras: true,
    guiado: 0.7,
    cuida: 0.6,
    potencia: [0.65, 0.92],
    habilidad: [0.3, 0.8],
    torpe: false,
  },
  DIFICIL: {
    nombre: 'Difícil',
    desc: 'Reacciona rápido, apunta a las troneras y solo choca si le conviene',
    col: '#ff3b5c',
    reaccion: [0.07, 0.11],
    ruido: 0.06,
    anticipa: 0.28,
    lectura: 1,
    nervio: 0,
    calma: 0.5,
    troneras: true,
    guiado: 1,
    cuida: 1,
    potencia: [0.88, 1],
    habilidad: [0.1, 0.3],
    torpe: false,
  },
};
export const DIF_IDS = Object.keys(DIFICULTADES);

/** Personalidad: `sesgo` empuja hacia atacar (+) o esperar (-); `esquiva` es la presión por debajo de la que esquiva. */
export const PERSONALIDAD = {
  ATAQUE: { sesgo: 0.3, esquiva: -0.25 },
  DEFENSA: { sesgo: -0.1, esquiva: 0.05 },
  RESISTENCIA: { sesgo: -0.25, esquiva: 0.2 },
  EQUILIBRADA: { sesgo: 0, esquiva: 0 },
};

/** Distancia y velocidad de acercamiento a partir de las que el rival es una amenaza. */
const D_AMENAZA = 170,
  /** Velocidad deseada al atacar (px/s) para el guiado. */
  V_ATAQUE = 380,
  V_AMENAZA = 140,
  /** Tiempo mínimo en un estado antes de cambiar (histéresis), salvo para esquivar. */
  T_MIN_ESTADO = 0.35,
  /** Fracción del radio a partir de la que la IA se preocupa por salir por una tronera. */
  R_PELIGRO = 0.62;

/**
 * Segundos de giro que le quedan a una peonza si nada la frena más: integra a ojo la pérdida
 * viscosa + seca de la punta (la misma fórmula que fisica.js, sin choques ni arrastre).
 */
export function vidaGiro(b) {
  if (!enJuego(b) || b.rpm <= 0) return 0;
  const a = (b.fric * F.DEC) / inercia(b),
    c = F.DECF / inercia(b);
  // d(rpm)/dt = -(a·rpm + c)  →  t = ln(1 + a·rpm / c) / a
  return a > 1e-9 ? Math.log(1 + (a * b.rpm) / c) / a : b.rpm / c;
}

/**
 * Carrera al estallido: logaritmo de cuántos choques aguantaría yo frente a cuántos aguanta el
 * rival. Cada choque reparte el mismo impulso a los dos, pero el daño escala con el impacto de
 * quien golpea y la defensa de quien recibe (ver dano() en fisica.js). Positivo = choques a favor.
 */
export function carrera(yo, rv) {
  const aguantoYo = (Math.max(1, yo.integridad) * yo.defensa) / rv.impacto,
    aguantaRv = (Math.max(1, rv.integridad) * rv.defensa) / yo.impacto;
  return Math.log(aguantoYo / aguantaRv);
}

/**
 * Presión para atacar, en [-1, 1] aprox.: positivo = atacar compensa. Junta la personalidad con la
 * lectura del combate: quien gana esperando (más vida de giro) no debería buscar choques, y quien
 * gana la carrera al estallido sí.
 */
/**
 * Pesos de la lectura del combate, ajustados con simulaciones (ver PR del paso 4): atacar de más
 * pierde (un choque daña a los dos y perseguir cuesta giro), así que la base es negativa.
 */
export const LECTURA = { carrera: 1, giro: 1.5, base: -0.2 };
export function presion(yo, rv, estr, dif) {
  const vy = vidaGiro(yo),
    vr = vidaGiro(rv),
    giro = vy + vr > 0 ? (vy - vr) / (vy + vr) : 0;
  let p = PERSONALIDAD[estr].sesgo * (1 - 0.5 * dif.lectura) + dif.lectura * (LECTURA.carrera * carrera(yo, rv) - LECTURA.giro * giro + LECTURA.base) + dif.nervio;
  if (tamb(rv)) p += 0.3 * dif.lectura; // rematar al que se tambalea
  if (tamb(yo)) p -= 0.2;
  return p;
}

/** Velocidad con la que el rival se acerca a `yo` (px/s, positiva si se acerca). */
export function acercamiento(yo, rv) {
  const dx = rv.x - yo.x,
    dy = rv.y - yo.y,
    d = Math.max(1e-6, Math.hypot(dx, dy));
  return -((rv.vx - yo.vx) * dx + (rv.vy - yo.vy) * dy) / d;
}

/** Ángulo de la tronera más cercana a la dirección (x, y) desde el centro. */
export function troneraCercana(x, y) {
  const a = Math.atan2(y, x);
  let mejor = EST.salidas[0],
    dm = Infinity;
  for (const s of EST.salidas) {
    const d = Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s)));
    if (d < dm) {
      dm = d;
      mejor = s;
    }
  }
  return mejor;
}

const norm = (x, y, m = 1) => {
  const n = Math.hypot(x, y);
  return n > 1e-6 ? [(x / n) * m, (y / n) * m] : [0, 0];
};

/** Crea un controlador de IA con su propio estado. */
export function crearIA({ dificultad = 'NORMAL', estr = 'EQUILIBRADA', azar = Math.random, patrones = true } = {}) {
  return {
    dificultad,
    estr,
    azar,
    /** Si observa el estilo del rival (patrones.js). Sin él, las reglas de contraataque no disparan nunca. */
    patrones,
    obs: crearObservador(),
    /** Estado de la máquina: 'ATACAR' | 'ESQUIVAR' | 'AGUANTAR'. */
    estado: 'AGUANTAR',
    tEstado: 0,
    /** Por qué decidió lo último: { hechos, traza, memoria } (ver decidir()). */
    razon: null,
    t: 0,
    ox: 0,
    oy: 0,
    ret: -1,
    get dif() {
      return DIFICULTADES[this.dificultad];
    },
    rango([a, b]) {
      return a + (b - a) * this.azar();
    },
    /** Peonza de un rival del torneo; fija su personalidad y dificultad. */
    generarRival(r) {
      this.estr = r.estr;
      if (r.dificultad) this.dificultad = r.dificultad;
      return crearBey(
        r.nombre,
        CAT.map((c, k) => CATALOGO[c][r.p[k]]),
      );
    },
    /** Rival al azar para el combate rápido (la dificultad es la elegida, no se toca). */
    generar() {
      const ks = Object.keys(ESTRAT);
      this.estr = ks[Math.floor(this.azar() * 4)];
      const busc = this.estr === 'DEFENSA' ? 'DEFENSA' : this.estr === 'ATAQUE' ? 'ATAQUE' : 'RESISTENCIA';
      const sel = CAT.map(c => {
        const op = CATALOGO[c];
        return this.estr !== 'EQUILIBRADA' && this.azar() < 0.75
          ? op.find(p => p.estilo === busc)
          : op[Math.floor(this.azar() * op.length)];
      });
      return crearBey(sel[0].nombre.split(' ')[0] + ' ' + sel[1].nombre.split(' ')[0], sel);
    },
    /** [potencia (0, 1], ángulo [-1, 1]] del lanzamiento. También reinicia la máquina de estados. */
    lanzamiento() {
      const pot = Math.min(1, this.rango(this.dif.potencia));
      const a =
        this.estr === 'ATAQUE'
          ? -(0.5 + this.azar() * 0.4)
          : this.estr === 'EQUILIBRADA'
            ? (this.azar() * 2 - 1) * 0.7
            : (this.azar() - 0.5) * 0.3;
      this.ret = -1;
      this.t = 0;
      this.ox = this.oy = 0;
      this.estado = 'AGUANTAR';
      this.tEstado = 0;
      this.razon = null;
      this.obs.reiniciar();
      return [pot, a];
    },
    /**
     * Percepción: traduce los números del combate a hechos simbólicos para la base de reglas.
     * Los umbrales (D_AMENAZA, margen de histéresis, umbral de esquiva de la personalidad) son la
     * frontera entre el mundo numérico y el simbólico.
     */
    percibir(yo, rv) {
      const p = presion(yo, rv, this.estr, this.dif),
        d = Math.hypot(rv.x - yo.x, rv.y - yo.y),
        margen = this.estado === 'ATACAR' ? -0.08 : 0.08;
      return {
        rival_en_juego: enJuego(rv),
        amenaza: enJuego(rv) && ((d < D_AMENAZA && acercamiento(yo, rv) > V_AMENAZA) || (d < 260 && habActiva(rv, 'EMBESTIDA'))),
        chocar_no_conviene: p < PERSONALIDAD[this.estr].esquiva,
        presion_a_favor: p > margen,
        estado: this.estado,
        estado_asentado: this.tEstado >= T_MIN_ESTADO,
        pierdo_en_giro: vidaGiro(yo) < vidaGiro(rv),
        ...(this.patrones && this.obs.estilo ? { patron: this.obs.estilo } : {}),
      };
    },
    /**
     * Elige el estado ejecutando la base de reglas de su dificultad (reglasIA.js) con el motor de
     * inferencia (motorReglas.js). Guarda en `razon` los hechos y la traza para explicarla (F3).
     */
    decidir(yo, rv) {
      const hechos = this.percibir(yo, rv),
        { memoria, traza } = inferir(REGLAS[this.dificultad], hechos),
        nuevo = memoria.get('accion');
      this.razon = { hechos, traza, memoria };
      if (nuevo !== this.estado) {
        this.estado = nuevo;
        this.tEstado = 0;
      }
    },
    /** Inclinación (ix, iy) con módulo ≤ 1. Se recalcula cada `reaccion` segundos. */
    inclinacion(yo, rv, dt) {
      if (this.patrones) this.obs.observar(yo, rv, dt);
      this.t -= dt;
      this.tEstado += dt;
      if (this.t > 0) return [this.ox, this.oy];
      const dif = this.dif;
      this.t = this.rango(dif.reaccion);
      this.decidir(yo, rv);
      let [ix, iy] =
        this.estado === 'ATACAR' ? this.atacar(yo, rv) : this.estado === 'ESQUIVAR' ? this.esquivar(yo, rv) : this.aguantar(yo);
      // Error de puntería
      if (dif.ruido > 0 && (ix || iy)) {
        const e = (this.azar() * 2 - 1) * dif.ruido,
          c = Math.cos(e),
          s = Math.sin(e);
        [ix, iy] = [ix * c - iy * s, ix * s + iy * c];
      }
      // Cuidar las troneras propias: solo cerca de una y si se va hacia fuera. El resto del borde
      // ya lo devuelve el labio del estadio, así que no hace falta huir de toda la pared.
      const r = Math.hypot(yo.x, yo.y);
      if (r > EST.radio * R_PELIGRO && dif.cuida > 0) {
        const ux = yo.x / r,
          uy = yo.y / r,
          vr = yo.vx * ux + yo.vy * uy,
          a = Math.atan2(yo.y, yo.x),
          cerca = enSalida(a) || enSalida(a + 0.25) || enSalida(a - 0.25);
        if (cerca && vr > 0) {
          const f = dif.cuida * Math.min(1, (r / EST.radio - R_PELIGRO) / (1 - R_PELIGRO) + vr / (2 * EST.velExp));
          ix -= ux * f * 1.5;
          iy -= uy * f * 1.5;
        }
      }
      const n = Math.hypot(ix, iy);
      if (n > 1) {
        ix /= n;
        iy /= n;
      }
      // Un estado imposible del rival (NaN, Infinity) no puede dejar a la IA con un mando NaN
      // guardado hasta la siguiente decisión: se queda quieta y vuelve a decidir en el paso siguiente
      if (!Number.isFinite(ix) || !Number.isFinite(iy)) {
        ix = iy = 0;
        this.t = 0;
      }
      this.ox = ix;
      this.oy = iy;
      return [ix, iy];
    },
    atacar(yo, rv) {
      const dif = this.dif,
        px = rv.x + rv.vx * dif.anticipa,
        py = rv.y + rv.vy * dif.anticipa,
        rr = Math.hypot(px, py),
        contacto = yo.radio + rv.radio;
      if (dif.troneras && rr > EST.radio * 0.3) {
        // Colocarse detrás del rival respecto a su tronera más cercana y empujar en esa dirección
        const s = troneraCercana(px, py),
          [ux, uy] = norm(Math.cos(s) * EST.radio - px, Math.sin(s) * EST.radio - py),
          [dx, dy] = norm(px - yo.x, py - yo.y),
          alineado = dx * ux + dy * uy,
          d = Math.hypot(px - yo.x, py - yo.y);
        if (alineado > 0.55 || d < contacto + 12) return this.ir(yo, px + ux * 60, py + uy * 60, dif.guiado);
        // Punto de ataque detrás del rival; se rodea por fuera de él para no chocar de lado
        return this.ir(yo, px - ux * (contacto + 30), py - uy * (contacto + 30), dif.guiado);
      }
      return this.ir(yo, px, py, dif.guiado);
    },
    /**
     * Inclinación para llegar a (x, y). Con `guiado` corrige la velocidad que ya lleva (pide la
     * velocidad deseada menos la actual) en vez de apuntar sin más: a 400 px/s apuntar al rival
     * hace pasar de largo, porque la órbita la arrastra de lado.
     */
    ir(yo, x, y, guiado) {
      const [dx, dy] = norm(x - yo.x, y - yo.y);
      if (!guiado) return [dx, dy];
      return norm(dx * V_ATAQUE - yo.vx * guiado, dy * V_ATAQUE - yo.vy * guiado);
    },
    esquivar(yo, rv) {
      const [dx, dy] = norm(yo.x - rv.x, yo.y - rv.y);
      // De las dos perpendiculares, la que va más hacia el centro
      let [qx, qy] = [-dy, dx];
      if (qx * -yo.x + qy * -yo.y < 0) [qx, qy] = [dy, -dx];
      return norm(qx + dx * 0.35, qy + dy * 0.35);
    },
    aguantar(yo) {
      const dif = this.dif;
      // Dejarse llevar por la órbita: cada grado de inclinación cuesta RPM, así que solo corrige
      // si se ha alejado mucho del centro (las troneras ya las vigila inclinacion()).
      const r = Math.hypot(yo.x, yo.y);
      if (r < EST.radio * dif.calma) return [0, 0];
      return norm(-yo.x, -yo.y, 0.4);
    },
    /** true cuando quiere usar su habilidad ahora. */
    quiereEspecial(yo, rv, dt) {
      if (!habDisponible(yo) || !enJuego(rv)) {
        this.ret = -1;
        return false;
      }
      const dif = this.dif;
      if (this.ret < 0) this.ret = this.rango(dif.habilidad);
      this.ret -= dt;
      if (this.ret > 0) return false;
      const dx = rv.x - yo.x,
        dy = rv.y - yo.y,
        d = Math.hypot(dx, dy),
        h = habilidad(yo);
      let ok;
      if (dif.torpe) ok = true; // la gasta en cuanto puede, aunque no sirva
      else if (h === 'EMBESTIDA') {
        // Solo atacando y cerca. Con lectura, la reserva para cuando el rival está en la zona
        // exterior delante de una tronera y ella detrás: el golpe doble es lo que lo saca.
        const rr = Math.hypot(rv.x, rv.y),
          s = troneraCercana(rv.x, rv.y),
          haciaFuera = (dx * Math.cos(s) + dy * Math.sin(s)) / Math.max(1e-6, d),
          da = Math.abs(Math.atan2(Math.sin(Math.atan2(rv.y, rv.x) - s), Math.cos(Math.atan2(rv.y, rv.x) - s))),
          tiro = dif.troneras && rr > EST.radio * 0.4 && da < EST.semi * 2.5 && haciaFuera > 0.3;
        ok = this.estado === 'ATACAR' && d < 230 && (tiro || tamb(rv) || rv.integridad < 30 || (!dif.troneras && d < 150));
      } else if (h === 'ESCUDO') ok = d < 150 && (acercamiento(yo, rv) > 160 || habActiva(rv, 'EMBESTIDA'));
      else ok = tamb(yo) || yo.rpm < yo.rpmMax * 0.3;
      if (ok) this.ret = -1;
      return ok;
    },
  };
}

/**
 * Explicación de la última decisión en frases cortas, para el modo "explicar IA" del overlay F3:
 *  1. el estado elegido y la regla que lo quiso (con su "porque");
 *  2. si la histéresis lo retuvo, que lo diga;
 *  3. la cadena de reglas disparadas en orden (encadenamiento hacia delante);
 *  4. las percepciones ciertas y el patrón del rival con sus rasgos.
 * Devuelve [] si aún no ha decidido nada.
 */
export function explicarDecision(ia) {
  if (!ia.razon) return [];
  const { traza, memoria, hechos } = ia.razon,
    deseo = traza.find(t => 'deseo' in t.nuevos)?.regla,
    mantiene = traza.some(t => t.regla.id === 'mantener'),
    lineas = [`IA ${DIFICULTADES[ia.dificultad].nombre}: ${memoria.get('accion')}  ←  regla «${deseo?.id}»: ${deseo?.porque}`];
  if (mantiene && memoria.get('deseo') !== memoria.get('accion'))
    lineas.push(`Quería ${memoria.get('deseo')}, pero la histéresis la retiene en ${memoria.get('accion')} (lleva poco en el estado)`);
  lineas.push('Reglas disparadas: ' + traza.map(t => t.regla.id).join(' → '));
  const ciertos = Object.entries(hechos)
    .filter(([h, v]) => v === true)
    .map(([h]) => h);
  lineas.push('Hechos: ' + (ciertos.join(' · ') || '—'));
  const r = ia.obs.rasgos;
  if (ia.patrones)
    lineas.push(`Patrón del rival: ${ia.obs.estilo ?? 'ninguno'}  (carga ${r.carga.toFixed(2)} · centro ${r.centro.toFixed(2)})`);
  return lineas;
}

/** IA del rival en el juego. */
export const IA = crearIA();
