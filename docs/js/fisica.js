/**
 * Física: integración del movimiento, colisiones, contención en el estadio y transiciones de estado.
 * Parte del motor de physics/MotorFisico.java (paso fijo de 1/60 s); desde el paso 2 (Issue #3) la
 * web añade inercia, arrastre de la punta, restitución según la velocidad del golpe, transferencia
 * según masa y velocidad relativa y borde cóncavo. Todos los parámetros están en parametros.js.
 */
import { F, MASA_REF, RADIO_REF } from './parametros.js';
import {
  EST,
  HAB,
  LEN_ESTELA,
  ampT,
  enSalida,
  habActiva,
  habDisponible,
  habilidad,
  ratio,
} from './modelo.js';

export { F };
export const gauss = () => {
  let u = 0,
    v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
export let cooldown = 0;
/** Pone a 0 el enfriamiento global entre choques (al empezar un combate, para que no dependa del anterior). */
export function reiniciarFisica() {
  cooldown = 0;
}
/** Inercia relativa (masa · radio²) frente a una peonza media: con más inercia cuesta más frenar el giro. */
export const inercia = b => ((b.masa * b.radio * b.radio) / (MASA_REF * RADIO_REF * RADIO_REF)) ** F.EXP_INERCIA;
/**
 * Pendiente extra del borde cóncavo: a partir de F.LABIO · radio el suelo sube cada vez más rápido
 * (cuadrático) hasta la pared, salvo delante de las troneras, que son rampas de salida.
 * Devuelve la aceleración extra hacia el centro (px/s²) para una peonza a distancia r del centro.
 */
export function labio(r, ang) {
  const r0 = EST.radio * F.LABIO;
  if (r <= r0 || enSalida(ang)) return 0;
  const u = Math.min(1, (r - r0) / (EST.radio - r0));
  return F.LABIO_K * EST.k * EST.radio * u * u;
}
/** Restitución que baja con la velocidad del golpe: de e0 (golpe suave) a eMin (golpe muy rápido). */
export const restitucion = (v, e0, eMin, vMedia) => eMin + (e0 - eMin) / (1 + Math.abs(v) / vMedia);
export function pasoFisica(dt, a, ia, b, ib) {
  const ev = [],
    vivas = a.estado === 'GIRANDO' && b.estado === 'GIRANDO';
  cooldown = Math.max(0, cooldown - dt);
  mover(a, ia, dt);
  mover(b, ib, dt);
  colisionar(a, b, ev);
  contener(a, ev);
  contener(b, ev);
  estadoB(a, ev);
  estadoB(b, ev);
  if (vivas) desempatar(a, b, ev);
  return ev;
}
/**
 * Desempate (solo web): un mismo choque daña a las dos peonzas, así que a menudo caían las dos en
 * el mismo paso y el combate acababa en Empate (5-9 % de los combates IA contra IA). Si las dos
 * estaban girando al empezar el paso y ninguna lo está al acabarlo, cae solo la que está peor y la
 * otra sigue con lo mínimo (1 de Integridad y 1 RPM):
 *  - parada contra estallada o expulsada: sigue la parada (sigue en el estadio y entera);
 *  - las dos estalladas: sigue la que conserva más RPM;
 *  - las dos paradas: sigue la que conserva más Integridad.
 * Si siguen empatadas, o la mejor ha salido del estadio, queda Empate. No usa azar: es determinista.
 */
export function desempatar(a, b, ev) {
  if (a.estado === 'GIRANDO' || b.estado === 'GIRANDO') return;
  const grav = x => (x.estado === 'PARADA' ? 0 : 1);
  let sigue = null;
  if (grav(a) !== grav(b)) sigue = grav(a) < grav(b) ? a : b;
  else if (a.estado === 'ESTALLADA' && b.estado === 'ESTALLADA' && a.rpm !== b.rpm) sigue = a.rpm > b.rpm ? a : b;
  else if (a.estado === 'PARADA' && a.integridad !== b.integridad) sigue = a.integridad > b.integridad ? a : b;
  if (!sigue) return;
  const i = ev.findIndex(e => e.t === 'ESTALLIDO' && e.origen === sigue);
  if (i >= 0) ev.splice(i, 1);
  sigue.estado = 'GIRANDO';
  sigue.integridad = Math.max(1, sigue.integridad);
  sigue.rpm = Math.max(1, sigue.rpm);
  sigue.tFuera = 0;
}
/**
 * Mando listo para la física: módulo ≤ 1 y nunca NaN. Los mandos reales (teclado, joystick, ratón,
 * IA, red ya validada) ya cumplen esto; la física no se fía de ellos igualmente: con la consola
 * (G.stick = [50, 0]) se multiplicaba la fuerza de maniobra, y un NaN dejaba la peonza en NaN para
 * siempre (desaparece del lienzo y la ronda no termina).
 */
export function acotarMando(ix, iy) {
  if (!Number.isFinite(ix) || !Number.isFinite(iy)) return [0, 0];
  const n = Math.hypot(ix, iy);
  return n > 1 ? [ix / n, iy / n] : [ix, iy];
}
export function mover(b, mando, dt) {
  const [ix, iy] = acotarMando(mando[0], mando[1]);
  if (b.estado === 'GIRANDO') {
    const r = Math.hypot(b.x, b.y),
      rt = ratio(b),
      k = EST.k,
      ctl = Math.min(1, Math.hypot(ix, iy));
    // Delante de una tronera, fuera del labio, el suelo es una rampa de salida: pendiente reducida
    const kr = r > EST.radio * F.LABIO && enSalida(Math.atan2(b.y, b.x)) ? k * F.RAMPA : k;
    let ax = -kr * b.x,
      ay = -kr * b.y;
    if (r > 1e-3) {
      const ux = b.x / r,
        uy = b.y / r,
        lb = labio(r, Math.atan2(b.y, b.x)),
        tx = -uy,
        ty = ux,
        emp = k * r * F.EMPUJE * b.agi * rt;
      ax += ux * (emp - lb);
      ay += uy * (emp - lb);
      const vt = b.vx * tx + b.vy * ty,
        obj = (F.VBASE + F.VAGI * b.agi) * Math.sqrt(rt),
        tr = (obj - vt) * F.TRAC * b.agi * (1 - F.CESION * ctl);
      ax += tx * tr;
      ay += ty * tr;
    }
    const man = (F.MB + F.MA * b.agi) * (0.35 + 0.65 * rt);
    ax += ix * man;
    ay += iy * man;
    const amp = ampT(b);
    if (amp > 0) {
      ax += gauss() * F.TAMBF * amp;
      ay += gauss() * F.TAMBF * amp;
    }
    b.vx += ax * dt;
    b.vy += ay * dt;
    const f = Math.exp(-(F.AMB + (1 - b.agi) * F.AMP) * dt);
    b.vx *= f;
    b.vy *= f;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    // Rozamiento de la punta (viscoso + seco) frenado por la inercia, y arrastre al desplazarse:
    // una punta agresiva que corre mucho quema giro.
    let perd = (b.rpm * b.fric * F.DEC + F.DECF) / inercia(b);
    perd += F.ARRASTRE * Math.hypot(b.vx, b.vy) * b.piezas.PUNTA.fric;
    if (amp > 0) perd *= F.MULT_T;
    perd += F.CCTRL * ctl;
    b.rpm = Math.max(0, b.rpm - perd * dt);
    b.ang += rt * F.VVIS * dt;
    b.prec += dt * (5 + 9 * amp);
  } else if (b.estado === 'PARADA') {
    const r = Math.hypot(b.x, b.y),
      lb = r > 1e-3 ? labio(r, Math.atan2(b.y, b.x)) / r : 0;
    b.vx += -(EST.k * F.K_PARADA + lb) * b.x * dt;
    b.vy += -(EST.k * F.K_PARADA + lb) * b.y * dt;
    const f = Math.exp(-F.AMORT_PARADA * dt);
    b.vx *= f;
    b.vy *= f;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  } else if (b.estado === 'FUERA') {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const f = Math.exp(-F.AMORT_FUERA * dt);
    b.vx *= f;
    b.vy *= f;
    b.tFuera += dt;
    b.ang += ratio(b) * F.VVIS * dt;
  } else b.tFuera += dt;
  b.esp = Math.max(0, b.esp - dt);
  if (b.estado === 'GIRANDO' || b.estado === 'FUERA') {
    b.estela.push(b.x, b.y);
    if (b.estela.length > LEN_ESTELA * 2) b.estela.splice(0, 2);
  }
}
export const colisionable = b => b.estado === 'GIRANDO' || b.estado === 'PARADA';
export const fuerzaGiro = b => (b.estado === 'GIRANDO' ? ratio(b) * (0.3 + b.piezas.ANILLO.agr) : 0);
export function dano(v, at, int, m) {
  if (v.estado !== 'GIRANDO') return;
  const f = ((int * at.impacto) / v.defensa) * m;
  // La pérdida de giro de un golpe se reparte en la inercia: a una peonza pesada le cuesta más frenarla.
  const rpm = (f * F.PRPM) / inercia(v);
  if (habActiva(v, 'ESCUDO')) {
    v.rpm = Math.max(0, v.rpm - rpm * F.RPM_ESCUDO);
    return;
  }
  v.integridad = Math.max(0, v.integridad - f * F.DANO);
  v.rpm = Math.max(0, v.rpm - rpm);
}
export function colisionar(a, b, ev) {
  if (!colisionable(a) || !colisionable(b) || (a.estado === 'PARADA' && b.estado === 'PARADA')) return;
  let dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy);
  const minD = a.radio + b.radio;
  if (d >= minD) return;
  let nx = 1,
    ny = 0;
  if (d < 1e-6) d = 1e-6;
  else {
    nx = dx / d;
    ny = dy / d;
  }
  const ima = 1 / a.masa,
    imb = 1 / b.masa,
    corr = (minD - d) / (ima + imb);
  a.x -= nx * corr * ima;
  a.y -= ny * corr * ima;
  b.x += nx * corr * imb;
  b.y += ny * corr * imb;
  const vrel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  // Quién embiste: la que llega más rápido hacia la otra (antes del impulso). Solo decide el color de
  // las chispas; antes el choque siempre salía con el color de la peonza A, golpeara quien golpeara.
  const atacaA = a.vx * nx + a.vy * ny >= -(b.vx * nx + b.vy * ny);
  if (cooldown > 0) {
    if (vrel < 0) {
      const j = -vrel / (ima + imb);
      a.vx -= nx * j * ima;
      a.vy -= ny * j * ima;
      b.vx += nx * j * imb;
      b.vy += ny * j * imb;
    }
    return;
  }
  // Impulso normal clásico con masa reducida mu = 1/(1/ma + 1/mb) y restitución según la velocidad.
  // El clash (roce de los bordes girando) también escala con mu y con la velocidad de acercamiento:
  // un roce lento entre peonzas ligeras apenas las separa; un choque frontal entre pesadas, mucho.
  const mu = 1 / (ima + imb),
    acerc = Math.max(0, -vrel),
    jn = acerc * (1 + restitucion(acerc, F.REST, F.REST_MIN, F.V_REST)) * mu,
    fv = F.CLASH_MIN + (1 - F.CLASH_MIN) * Math.min(1, acerc / F.V_CLASH),
    clash = F.CLASH * (fuerzaGiro(a) + fuerzaGiro(b)) * (mu / F.MU_REF) * fv,
    jb = jn + clash;
  const jB = jb * (habActiva(a, 'EMBESTIDA') ? 2 : 1) * (habActiva(b, 'ESCUDO') ? F.RETRO_ESCUDO : 1),
    jA = jb * (habActiva(b, 'EMBESTIDA') ? 2 : 1) * (habActiva(a, 'ESCUDO') ? F.RETRO_ESCUDO : 1);
  // El empuje del tipo (paso 3): un choque con una peonza de Ataque separa más a las dos (borde
  // más afilado). Se aplica igual a ambas para conservar el momento y no cambia el daño.
  // Anclaje de la Defensa (Issue #38): recibe solo parte del retroceso, normal y tangencial. Rompe
  // la conservación del momento a propósito, como el Escudo y la Embestida.
  const ke = a.empuje * b.empuje,
    qa = 1 - (a.ancla ?? 0),
    qb = 1 - (b.ancla ?? 0);
  a.vx -= nx * jA * ima * ke * qa;
  a.vy -= ny * jA * ima * ke * qa;
  b.vx += nx * jB * imb * ke * qb;
  b.vy += ny * jB * imb * ke * qb;
  const tx = -ny,
    ty = nx,
    jt = clash * F.TANG;
  a.vx += tx * jt * ima * qa;
  a.vy += ty * jt * ima * qa;
  b.vx -= tx * jt * imb * qb;
  b.vy -= ty * jt * imb * qb;
  cooldown = F.CD;
  const int = Math.max(jA, jB) / F.ESC,
    crit = int > F.UCRIT && Math.random() < F.PCRIT,
    mc = crit ? F.MCRIT : 1;
  // Roce de la Resistencia (Issue #38): un roce lento le hace menos daño
  const roce = x => (acerc < F.V_ROCE ? 1 - (x.roce ?? 0) : 1);
  dano(b, a, jB / F.ESC, mc * roce(b));
  dano(a, b, jA / F.ESC, mc * roce(a));
  for (const x of [a, b])
    if (x.esp <= 0 && x.estado === 'GIRANDO') x.espiritu = Math.min(100, x.espiritu + int * F.CARGA);
  ev.push({ t: 'CHOQUE', x: a.x + nx * a.radio, y: a.y + ny * a.radio, nx, ny, int, origen: atacaA ? a : b, crit });
}
export function contener(b, ev) {
  if (!colisionable(b)) return;
  const r = Math.hypot(b.x, b.y),
    lim = EST.radio - b.radio;
  if (r <= lim || r < 1e-6) return;
  const ux = b.x / r,
    uy = b.y / r,
    vr = b.vx * ux + b.vy * uy;
  if (b.estado === 'GIRANDO' && enSalida(Math.atan2(b.y, b.x)) && vr > EST.velExp) {
    b.estado = 'FUERA';
    b.tFuera = 0;
    b.vx += ux * F.EMPUJE_SALIDA;
    b.vy += uy * F.EMPUJE_SALIDA;
    ev.push({ t: 'EXPULSION', x: b.x + ux * b.radio, y: b.y + uy * b.radio, nx: ux, ny: uy, int: vr / 50 });
    return;
  }
  b.x = ux * lim;
  b.y = uy * lim;
  if (vr > 0) {
    const e = restitucion(vr, F.REBOTE, F.REBOTE_MIN, F.V_REBOTE);
    b.vx -= (1 + e) * vr * ux;
    b.vy -= (1 + e) * vr * uy;
    if (b.estado === 'GIRANDO') b.rpm = Math.max(0, b.rpm - (vr * F.PRPM_PARED) / inercia(b));
    if (vr > 60)
      ev.push({ t: 'PARED', x: b.x + ux * b.radio, y: b.y + uy * b.radio, nx: ux, ny: uy, int: vr / 100 });
  }
}
export function estadoB(b, ev) {
  if (b.estado !== 'GIRANDO') return;
  if (b.integridad <= 0) {
    b.integridad = 0;
    b.estado = 'ESTALLADA';
    b.tFuera = 0;
    ev.push({ t: 'ESTALLIDO', x: b.x, y: b.y, origen: b });
  } else if (b.rpm <= 0) {
    b.rpm = 0;
    b.estado = 'PARADA';
  }
}
export function activarEspecial(b, r) {
  if (!habDisponible(b)) return false;
  const h = habilidad(b);
  if (h === 'EMBESTIDA') {
    let dx = r.x - b.x,
      dy = r.y - b.y,
      d = Math.hypot(dx, dy);
    if (d < 1e-6) {
      dx = -b.x;
      dy = -b.y;
      d = Math.max(1e-6, Math.hypot(dx, dy));
    }
    b.vx += (dx / d) * F.IMP_ESP;
    b.vy += (dy / d) * F.IMP_ESP;
    b.rpm = Math.max(1, b.rpm - b.rpmMax * F.COSTE_ESP);
  } else if (h === 'ESCUDO') b.rpm = Math.max(1, b.rpm - b.rpmMax * F.COSTE_ESCUDO);
  else {
    b.rpm = Math.min(b.rpmMax, b.rpm + b.rpmMax * F.RENACER);
    b.renacerUsado = true;
  }
  b.esp = HAB[h].dur;
  b.espiritu = 0;
  return true;
}
