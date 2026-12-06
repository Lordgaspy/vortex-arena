/**
 * Efectos visuales: partículas (chispas, destellos, fragmentos), ondas expansivas y temblor de cámara.
 */
import { gauss } from './fisica.js';

export function crearFX() {
  return {
    parts: [],
    ondas: [],
    shake: 0,
    sx: 0,
    sy: 0,
    chispas(x, y, nx, ny, int, color) {
      const n = Math.min(60, (6 + int * 2.2) | 0);
      for (let i = 0; i < n && this.parts.length < 700; i++) {
        const base = Math.atan2(nx, -ny) + (Math.random() < 0.5 ? 0 : Math.PI),
          a = base + gauss() * 0.7,
          v = 180 + Math.random() * (220 + int * 25),
          vida = 0.25 + Math.random() * 0.35;
        this.parts.push({
          t: 'C',
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vida,
          vm: vida,
          tam: 1.5 + Math.random() * 2,
          c: Math.random() < 0.6 ? '#fff3b0' : color,
        });
      }
      for (let i = 0; i < 4; i++) {
        const vida = 0.12 + Math.random() * 0.1;
        this.parts.push({ t: 'B', x, y, vx: 0, vy: 0, vida, vm: vida, tam: 10 + int * 1.5, c: '#fff' });
      }
    },
    fragmentos(x, y, cols) {
      for (const c of cols)
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * 6.283,
            v = 220 + Math.random() * 360,
            vida = 1.4 + Math.random() * 0.8;
          this.parts.push({
            t: 'F',
            x,
            y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            vida,
            vm: vida,
            tam: 9 + Math.random() * 10,
            ang: Math.random() * 6.28,
            va: (Math.random() * 2 - 1) * 18,
            c,
          });
        }
    },
    onda(x, y, rm, dur, c) {
      this.ondas.push({ x, y, rm, vida: dur, vm: dur, c });
    },
    temblor(f) {
      this.shake = Math.max(this.shake, f);
    },
    update(dt) {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.vida -= dt;
        if (p.vida <= 0) {
          this.parts[i] = this.parts[this.parts.length - 1];
          this.parts.pop();
          continue;
        }
        const f = Math.exp(-(p.t === 'F' ? 1.6 : 4) * dt);
        p.vx *= f;
        p.vy *= f;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.va) p.ang += p.va * dt;
      }
      this.ondas = this.ondas.filter(o => (o.vida -= dt) > 0);
      this.shake *= Math.exp(-9 * dt);
      if (this.shake < 0.2) this.shake = 0;
      this.sx = (Math.random() * 2 - 1) * this.shake;
      this.sy = (Math.random() * 2 - 1) * this.shake;
    },
    limpiar() {
      this.parts = [];
      this.ondas = [];
      this.shake = this.sx = this.sy = 0;
    },
  };
}
