/**
 * Física: integración del movimiento, colisiones, contención en el estadio y transiciones de estado.
 * Mismas constantes y fórmulas que physics/MotorFisico.java (paso fijo de 1/60 s).
 */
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

export const F = {
  MB: 300,
  MA: 220,
  CESION: 0.6,
  CCTRL: 50,
  EMPUJE: 0.55,
  VBASE: 100,
  VAGI: 220,
  TRAC: 1.6,
  AMB: 0.25,
  AMP: 1.4,
  TAMBF: 220,
  VVIS: Math.PI * 14,
  DEC: 0.05,
  DECF: 25,
  MULT_T: 2.4,
  REST: 0.75,
  CLASH: 11500,
  TANG: 0.35,
  ESC: 1000,
  DANO: 0.74,
  PRPM: 22,
  CD: 0.09,
  UCRIT: 14,
  PCRIT: 0.18,
  MCRIT: 1.8,
  CARGA: 1.9,
  REBOTE: 0.55,
  PRPM_PARED: 0.5,
  IMP_ESP: 620,
  COSTE_ESP: 0.06,
  COSTE_ESCUDO: 0.03,
  RENACER: 0.25,
  RETRO_ESCUDO: 0.5,
  RPM_ESCUDO: 0.4,
};
export const gauss = () => {
  let u = 0,
    v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
export let cooldown = 0;
export function pasoFisica(dt, a, ia, b, ib) {
  const ev = [];
  cooldown = Math.max(0, cooldown - dt);
  mover(a, ia, dt);
  mover(b, ib, dt);
  colisionar(a, b, ev);
  contener(a, ev);
  contener(b, ev);
  estadoB(a, ev);
  estadoB(b, ev);
  return ev;
}
export function mover(b, [ix, iy], dt) {
  if (b.estado === 'GIRANDO') {
    const r = Math.hypot(b.x, b.y),
      rt = ratio(b),
      k = EST.k,
      ctl = Math.min(1, Math.hypot(ix, iy));
    let ax = -k * b.x,
      ay = -k * b.y;
    if (r > 1e-3) {
      const ux = b.x / r,
        uy = b.y / r,
        tx = -uy,
        ty = ux,
        emp = k * r * F.EMPUJE * b.agi * rt;
      ax += ux * emp;
      ay += uy * emp;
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
    let perd = b.rpm * b.fric * F.DEC + F.DECF;
    if (amp > 0) perd *= F.MULT_T;
    perd += F.CCTRL * ctl;
    b.rpm -= perd * dt;
    b.ang += rt * F.VVIS * dt;
    b.prec += dt * (5 + 9 * amp);
  } else if (b.estado === 'PARADA') {
    b.vx += -EST.k * 0.35 * b.x * dt;
    b.vy += -EST.k * 0.35 * b.y * dt;
    const f = Math.exp(-3.5 * dt);
    b.vx *= f;
    b.vy *= f;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  } else if (b.estado === 'FUERA') {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const f = Math.exp(-0.6 * dt);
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
  if (habActiva(v, 'ESCUDO')) {
    v.rpm -= f * F.PRPM * F.RPM_ESCUDO;
    return;
  }
  v.integridad -= f * F.DANO;
  v.rpm -= f * F.PRPM;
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
  const jn = vrel < 0 ? (-(1 + F.REST) * vrel) / (ima + imb) : 0,
    clash = F.CLASH * (fuerzaGiro(a) + fuerzaGiro(b)),
    jb = jn + clash;
  const jB = jb * (habActiva(a, 'EMBESTIDA') ? 2 : 1) * (habActiva(b, 'ESCUDO') ? F.RETRO_ESCUDO : 1),
    jA = jb * (habActiva(b, 'EMBESTIDA') ? 2 : 1) * (habActiva(a, 'ESCUDO') ? F.RETRO_ESCUDO : 1);
  a.vx -= nx * jA * ima;
  a.vy -= ny * jA * ima;
  b.vx += nx * jB * imb;
  b.vy += ny * jB * imb;
  const tx = -ny,
    ty = nx,
    jt = clash * F.TANG;
  a.vx += tx * jt * ima;
  a.vy += ty * jt * ima;
  b.vx -= tx * jt * imb;
  b.vy -= ty * jt * imb;
  cooldown = F.CD;
  const int = Math.max(jA, jB) / F.ESC,
    crit = int > F.UCRIT && Math.random() < F.PCRIT,
    mc = crit ? F.MCRIT : 1;
  dano(b, a, jB / F.ESC, mc);
  dano(a, b, jA / F.ESC, mc);
  for (const x of [a, b])
    if (x.esp <= 0 && x.estado === 'GIRANDO') x.espiritu = Math.min(100, x.espiritu + int * F.CARGA);
  ev.push({ t: 'CHOQUE', x: a.x + nx * a.radio, y: a.y + ny * a.radio, nx, ny, int, origen: a, crit });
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
    b.vx += ux * 80;
    b.vy += uy * 80;
    ev.push({ t: 'EXPULSION', x: b.x + ux * b.radio, y: b.y + uy * b.radio, nx: ux, ny: uy, int: vr / 50 });
    return;
  }
  b.x = ux * lim;
  b.y = uy * lim;
  if (vr > 0) {
    b.vx -= (1 + F.REBOTE) * vr * ux;
    b.vy -= (1 + F.REBOTE) * vr * uy;
    if (b.estado === 'GIRANDO') b.rpm -= vr * F.PRPM_PARED;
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
