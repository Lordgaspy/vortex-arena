/**
 * Animal de la habilidad: al activarla, el animal de la peonza (modelo.js, ANIMALES) aparece sobre
 * ella con un destello, se queda un instante y se desvanece (~0,75 s). Neón con el color del tipo.
 * Solo pinta: los datos están en FX.animales (efectos.js) y las siluetas en siluetas.js.
 */
import { TIPOS_PEONZA } from '../modelo.js';
import { siluetaDe } from '../siluetas.js';
import { FX } from '../reacciones.js';
import { CX, CY, ctx, hex2, txt } from './lienzo.js';
import { ix, iy } from './interpolacion.js';

/** Path2D de cada silueta, creados la primera vez que se pintan (Path2D solo existe en el navegador). */
const cache = new Map();
function trazos(nombre) {
  const ds = siluetaDe(nombre);
  if (!ds.length) return ds; // nombre sin silueta: no se guarda, así la caché no crece
  if (!cache.has(nombre)) cache.set(nombre, ds.map(d => ({ p: new Path2D(d), relleno: d.trim().endsWith('Z') })));
  return cache.get(nombre);
}
const salida = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // ease-out con un poco de rebote

/** Pinta los animales activos. Se llama dentro de la transformación de la arena. */
export function animales() {
  for (const a of FX.animales) {
    const { b } = a,
      p = 1 - a.vida / a.vm, // 0 → 1
      col = TIPOS_PEONZA[b.tipo]?.col ?? '#ffffff',
      entra = Math.min(1, p / 0.22),
      esc = p < 0.22 ? 0.45 + 0.55 * salida(entra) : 1 + Math.max(0, p - 0.75) * 0.5,
      alfa = p < 0.08 ? p / 0.08 : p > 0.75 ? Math.max(0, 1 - (p - 0.75) / 0.25) : 1,
      x = CX + ix(b),
      tam = 1.25 * esc,
      y = Math.max(110, CY + iy(b) - b.radio - 30 - 50 * tam - p * 14); // encima de la peonza y subiendo un poco
    ctx.save();
    // Destello: un círculo de luz que crece y se apaga en el primer cuarto
    if (p < 0.3) {
      const f = p / 0.3,
        r = 40 + 70 * f,
        g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${0.75 * (1 - f)})`);
      g.addColorStop(0.5, hex2(col, 0.35 * (1 - f)));
      g.addColorStop(1, hex2(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = alfa;
    ctx.translate(x - 50 * tam, y - 50 * tam);
    ctx.scale(tam, tam);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const { p: tr, relleno } of trazos(b.nombre)) {
      if (relleno) {
        ctx.fillStyle = hex2(col, 0.16);
        ctx.fill(tr);
      }
      ctx.strokeStyle = hex2(col, 0.4);
      ctx.lineWidth = 8;
      ctx.stroke(tr);
      ctx.strokeStyle = p < 0.15 ? '#ffffff' : col;
      ctx.lineWidth = 2.6;
      ctx.stroke(tr);
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alfa;
    txt(b.nombre.toUpperCase(), x, y - 50 * tam - 8, 20, col);
    ctx.restore();
  }
}
