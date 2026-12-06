/**
 * Dibujo de la arena: estadio (cacheado en un canvas aparte), estelas, indicador de control y partículas.
 */
import { EST, enJuego } from '../modelo.js';
import { FX, G } from '../partida.js';
import { C, CX, CY, ESC_A, circ, ctx, hex2, txt } from './lienzo.js';
import { dibujarBey } from './peonza.js';
import { ix, iy } from './interpolacion.js';

export let cacheEst = null,
  cacheDe = null; // EST con el que se pintó la caché
export function estadio() {
  if (cacheEst && cacheDe === EST) return cacheEst;
  cacheDe = EST;
  const NE = EST.col;
  const R = EST.radio,
    pad = 60,
    t = R * 2 + pad * 2,
    c = t / 2;
  const oc = document.createElement('canvas');
  oc.width = oc.height = t;
  const g = oc.getContext('2d');
  let gr = g.createRadialGradient(c, c, R * 0.8, c, c, R + pad);
  gr.addColorStop(0, hex2(NE, 0.16));
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, t, t);
  gr = g.createRadialGradient(c, c, 0, c, c, R);
  [
    [0, '#232c5e'],
    [0.35, '#171d42'],
    [0.75, '#0d1029'],
    [1, '#05060f'],
  ].forEach(([o, k]) => gr.addColorStop(o, k));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(c, c, R, 0, 7);
  g.fill();
  gr = g.createRadialGradient(c - R * 0.35, c - R * 0.4, 0, c - R * 0.35, c - R * 0.4, R * 0.9);
  gr.addColorStop(0, 'rgba(120,160,255,0.14)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(c, c, R, 0, 7);
  g.fill();
  for (let i = 1; i <= 7; i++) {
    g.strokeStyle = hex2(NE, (10 + i * 4) / 255);
    g.lineWidth = i === 7 ? 1.6 : 1;
    g.beginPath();
    g.arc(c, c, (R * i) / 8, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    g.strokeStyle = `rgba(138,92,255,${i % 2 ? 0.04 : 0.09})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * R * 0.16, c + Math.sin(a) * R * 0.16);
    g.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R);
    g.stroke();
  }
  g.strokeStyle = hex2(NE, 0.28);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(c, c, 18, 0, 7);
  g.stroke();
  const rb = R + 7;
  [
    [26, 0.055],
    [16, 0.12],
    [9, 0.24],
  ].forEach(([w, a]) => {
    g.strokeStyle = hex2(NE, a);
    g.lineWidth = w;
    g.beginPath();
    g.arc(c, c, rb, 0, 7);
    g.stroke();
  });
  g.strokeStyle = '#0d1230';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(c, c, rb, 0, 7);
  g.stroke();
  g.strokeStyle = NE;
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(c, c, R + 2, 0, 7);
  g.stroke();
  g.strokeStyle = hex2(NE, 0.47);
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(c, c, R + 12, 0, 7);
  g.stroke();
  for (const a of EST.salidas) {
    g.strokeStyle = '#07070d';
    g.lineWidth = 34;
    g.beginPath();
    g.arc(c, c, rb, a - EST.semi, a + EST.semi);
    g.stroke();
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = `rgba(255,59,92,${(40 + k * 60) / 255})`;
      g.lineWidth = 10 - k * 3.5;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(c, c, R - 3, a - EST.semi, a + EST.semi);
      g.stroke();
    }
    g.lineCap = 'butt';
    g.fillStyle = 'rgba(255,59,92,0.67)';
    const ux = Math.cos(a),
      uy = Math.sin(a),
      tx = -uy,
      ty = ux;
    for (let k = 0; k < 2; k++) {
      const r0 = R + 18 + k * 14;
      g.beginPath();
      g.moveTo(c + ux * (r0 + 9), c + uy * (r0 + 9));
      g.lineTo(c + ux * r0 + tx * 8, c + uy * r0 + ty * 8);
      g.lineTo(c + ux * r0 - tx * 8, c + uy * r0 - ty * 8);
      g.fill();
    }
  }
  return (cacheEst = oc);
}
export function estela(b) {
  const e = b.estela,
    n = e.length / 2;
  if (n < 2 || b.estado === 'ESTALLADA') return;
  const base = b.estado === 'FUERA' ? Math.max(0, 1 - b.tFuera) : 1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = b.piezas.ANILLO.color;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    ctx.globalAlpha = t * 0.32 * base;
    if (ctx.globalAlpha <= 0.01) continue;
    ctx.lineWidth = b.radio * 1.7 * t;
    ctx.beginPath();
    ctx.moveTo(CX + e[i * 2 - 2], CY + e[i * 2 - 1]);
    ctx.lineTo(CX + e[i * 2], CY + e[i * 2 + 1]);
    ctx.stroke();
  }
  ctx.restore();
}
export function indicador(j) {
  if (!enJuego(j)) return;
  ctx.save();
  if (G.obj && G.fase === 'COMBATE') {
    const ox = CX + G.obj[0],
      oy = CY + G.obj[1];
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = hex2(C.cian, 0.28);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(CX + ix(j), CY + iy(j));
    ctx.lineTo(ox, oy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = hex2(C.cian, 0.8);
    ctx.lineWidth = 2;
    circ(ox, oy, 12);
    ctx.stroke();
    ctx.beginPath();
    for (const [a, b, c, d] of [
      [-18, 0, -7, 0],
      [7, 0, 18, 0],
      [0, -18, 0, -7],
      [0, 7, 0, 18],
    ]) {
      ctx.moveTo(ox + a, oy + b);
      ctx.lineTo(ox + c, oy + d);
    }
    ctx.stroke();
  }
  const m = Math.hypot(G.ctl[0], G.ctl[1]);
  if (m > 0.05 && G.fase === 'COMBATE') {
    const a = Math.atan2(G.ctl[1], G.ctl[0]),
      r0 = j.radio + 8,
      r1 = r0 + 14 + 22 * m,
      x = CX + ix(j),
      y = CY + iy(j);
    ctx.strokeStyle = ctx.fillStyle = hex2(C.cian, (90 + 140 * m) / 255);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r0, a - 0.61, a + 0.61);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r1 + 8), y + Math.sin(a) * (r1 + 8));
    ctx.lineTo(x + Math.cos(a + 0.22) * r1, y + Math.sin(a + 0.22) * r1);
    ctx.lineTo(x + Math.cos(a - 0.22) * r1, y + Math.sin(a - 0.22) * r1);
    ctx.fill();
  }
  ctx.restore();
}
export function arenaTransform() {
  ctx.translate(CX, CY);
  ctx.scale(ESC_A, ESC_A);
  ctx.translate(-CX, -CY);
}
export function arena() {
  ctx.save();
  ctx.translate(FX.sx, FX.sy);
  arenaTransform();
  const e = estadio();
  ctx.drawImage(e, CX - e.width / 2, CY - e.height / 2);
  const { j, r } = G;
  if (j && r) {
    estela(j);
    estela(r);
    for (const b of [r, j]) {
      if (b.estado === 'ESTALLADA') continue;
      if (b.estado === 'FUERA') {
        const a = Math.max(0, 1 - b.tFuera / 1.1);
        if (a > 0) dibujarBey(b, CX + ix(b), CY + iy(b), 1 + b.tFuera * 0.5, a, G.tg);
      } else dibujarBey(b, CX + ix(b), CY + iy(b), 1, 1, G.tg);
    }
    indicador(j);
    if (j.estado !== 'ESTALLADA' && !(j.estado === 'FUERA' && j.tFuera > 1)) {
      const x = CX + ix(j),
        y = CY + iy(j) - j.radio - 16;
      ctx.fillStyle = C.cian;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 8);
      ctx.lineTo(x + 7, y - 8);
      ctx.lineTo(x, y);
      ctx.fill();
      txt('TÚ', x, y - 12, 13, C.cian);
    }
  }
  for (const o of FX.ondas) {
    const t = 1 - o.vida / o.vm;
    ctx.strokeStyle = hex2(o.c, 0.86 * (1 - t));
    ctx.lineWidth = 6 * (1 - t) + 1;
    circ(CX + o.x, CY + o.y, o.rm * (0.2 + 0.8 * Math.sqrt(t)));
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  for (const p of FX.parts) {
    const v = p.vida / p.vm,
      x = CX + p.x,
      y = CY + p.y;
    if (p.t === 'C') {
      const lx = x - p.vx * 0.03,
        ly = y - p.vy * 0.03;
      ctx.strokeStyle = p.c;
      ctx.globalAlpha = 0.27 * v;
      ctx.lineWidth = p.tam * 2.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = v;
      ctx.lineWidth = p.tam;
      ctx.stroke();
    } else if (p.t === 'B') {
      const rr = Math.max(1, p.tam * (1.6 - v)),
        g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, `rgba(255,255,255,${0.9 * v})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      circ(x, y, rr);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.ang);
      ctx.globalAlpha = Math.min(1, v * 1.5);
      ctx.beginPath();
      ctx.moveTo(-p.tam, -p.tam * 0.5);
      ctx.lineTo(p.tam, -p.tam * 0.2);
      ctx.lineTo(-p.tam * 0.3, p.tam * 0.7);
      ctx.closePath();
      ctx.fillStyle = p.c;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
