/**
 * Dibujo de una peonza: cuerpo, cuchillas según estilo, emblema y aura de la habilidad activa.
 */
import { HAB, ampT, habilidad, ratio } from '../modelo.js';
import { circ, ctx, hex2, mezcla, oscuro } from './lienzo.js';
import { iang } from './interpolacion.js';

export function aura(b, r, t, cB) {
  const h = habilidad(b),
    resto = b.esp / HAB[h].dur;
  ctx.save();
  if (h === 'EMBESTIDA') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = hex2(cB, (90 - i * 25) / 255);
      ctx.lineWidth = 4 - i;
      circ(0, 0, r * (1.35 + i * 0.22 + 0.12 * Math.sin(t * 30 + i)));
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.6);
    g.addColorStop(0, hex2(cB, 0.43));
    g.addColorStop(1, hex2(cB, 0));
    ctx.fillStyle = g;
    circ(0, 0, r * 1.6);
    ctx.fill();
  } else if (h === 'ESCUDO') {
    if (resto > 0.25 || Math.sin(t * 40) > 0) {
      const rr = r * 1.45;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = t * 1.5 + (i * Math.PI) / 3;
        i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(46,230,168,0.18)';
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(46,230,168,0.24)';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.86)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
    g.addColorStop(0, `rgba(255,182,39,${0.59 * resto})`);
    g.addColorStop(1, 'rgba(255,182,39,0)');
    ctx.fillStyle = g;
    circ(0, 0, r * 2.2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,243,176,${0.78 * resto})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -t * 3 + (i * Math.PI) / 5,
        r0 = r * 1.1,
        r1 = r * (1.6 + 0.4 * Math.sin(t * 20 + i));
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    }
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,182,39,${0.9 * resto})`;
    ctx.lineWidth = 2.5;
    circ(0, 0, r * (1.2 + (1 - resto) * 1.6));
    ctx.stroke();
  }
  ctx.restore();
}
export function cuchilla(est, r) {
  const p = new Path2D(),
    /** @type {(rr: number, a: number) => [number, number]} */
    px = (rr, a) => [Math.cos(a) * rr, Math.sin(a) * rr];
  if (est === 'ATAQUE') {
    const ri = r * 0.48;
    p.moveTo(...px(ri, -0.55));
    p.lineTo(...px(r * 1.08, -0.18));
    p.quadraticCurveTo(r * 1.18, r * 0.22, ...px(r * 0.86, 0.6));
    p.quadraticCurveTo(ri * 1.15, ri * 0.75, ...px(ri, 0.75));
    p.closePath();
  } else if (est === 'DEFENSA') {
    const ri = r * 0.5;
    p.moveTo(...px(ri, -0.46));
    for (let i = 0; i <= 6; i++) p.lineTo(...px(r, -0.44 + (0.88 * i) / 6));
    p.lineTo(...px(ri, 0.46));
    p.closePath();
  } else p.ellipse(r * 0.64, 0, r * 0.36, r * 0.33, 0, 0, Math.PI * 2);
  return p;
}
export function emblema(est, s) {
  const p = new Path2D(),
    n = est === 'ATAQUE' ? 3 : est === 'DEFENSA' ? 6 : 4,
    inn = est === 'DEFENSA' ? 0.87 : 0.4;
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n,
      rr = i % 2 ? s * inn : s;
    i ? p.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : p.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  p.closePath();
  return p;
}
export function dibujarBey(b, px, py, esc, alpha, t) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const r = b.radio * esc,
    rt = ratio(b),
    caida = b.estado === 'PARADA',
    amp = caida ? 1 : ampT(b);
  const cA = b.piezas.ANILLO.color,
    cB = b.piezas.NUCLEO.color,
    cD = b.piezas.DISCO.color;
  ctx.translate(px, py);
  ctx.fillStyle = 'rgba(0,0,0,0.47)';
  circ(5, 9, r);
  ctx.fill();
  if (amp > 0) {
    const f = b.prec;
    if (!caida) ctx.translate(Math.cos(f) * amp * 7, Math.sin(f) * amp * 7);
    ctx.rotate(f);
    ctx.scale(1, 1 - (caida ? 0.38 : 0.2 * amp));
    ctx.rotate(-f);
  }
  if (b.esp > 0) aura(b, r, t, cB);
  let g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 0, -r * 0.3, -r * 0.35, r);
  g.addColorStop(0, '#f2f5ff');
  g.addColorStop(0.45, mezcla(cD, '#9aa3c0', 0.4));
  g.addColorStop(1, '#1d2133');
  ctx.fillStyle = g;
  circ(0, 0, r * 0.82);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (rt > 0.05) {
    ctx.strokeStyle = hex2(cA, 0.43 * rt);
    ctx.lineWidth = r * 0.32;
    circ(0, 0, r * 0.84);
    ctx.stroke();
  }
  const est = b.piezas.ANILLO.estilo,
    cu = cuchilla(est, r),
    n = est === 'ATAQUE' ? 3 : est === 'DEFENSA' ? 6 : 4;
  ctx.rotate(iang(b));
  for (let k = 2; k >= 1; k--) {
    const a = (0.22 / k) * rt;
    if (a < 0.02) continue;
    ctx.save();
    ctx.globalAlpha = alpha * a;
    ctx.rotate(-0.16 * k * rt);
    ctx.fillStyle = cA;
    for (let i = 0; i < n; i++) {
      ctx.fill(cu);
      ctx.rotate((Math.PI * 2) / n);
    }
    ctx.restore();
  }
  g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, mezcla(cA, '#ffffff', 0.3));
  g.addColorStop(1, oscuro(cA, 0.45));
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = g;
    ctx.fill(cu);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.3;
    ctx.stroke(cu);
    ctx.rotate((Math.PI * 2) / n);
  }
  const pul = 0.85 + 0.15 * Math.sin(t * 6 + r);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.75 * pul);
  g.addColorStop(0, hex2(cB, 0.67));
  g.addColorStop(1, hex2(cB, 0));
  ctx.fillStyle = g;
  circ(0, 0, r * 0.75 * pul);
  ctx.fill();
  g = ctx.createRadialGradient(-r * 0.08, -r * 0.1, 0, -r * 0.08, -r * 0.1, r * 0.4);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.35, cB);
  g.addColorStop(1, oscuro(cB, 0.6));
  ctx.fillStyle = g;
  circ(0, 0, r * 0.36);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(10,10,25,0.8)';
  ctx.fill(emblema(b.piezas.NUCLEO.estilo, r * 0.22));
  ctx.restore();
}
