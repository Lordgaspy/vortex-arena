/**
 * Efectos visuales: partículas (chispas, destellos, fragmentos), ondas expansivas y temblor de cámara.
 *
 * Solo pintan: no tocan la física ni Math.random (tienen su propio azar), así que la partida es
 * idéntica con los efectos activados o no (Issue #7). Su nivel se elige con el botón "Efectos" o
 * la tecla E y se guarda en localStorage.
 */
import { crearAzar } from './azar.js';

/** Niveles de efectos, de más a menos. "Suaves" quita lo que marea o pesa en un móvil lento. */
export const NIVELES_FX = {
  TODOS: { nombre: 'todos', particulas: 1, temblor: true, estela: true, zoom: true, animal: true },
  SUAVES: { nombre: 'suaves', particulas: 0.4, temblor: false, estela: true, zoom: false, animal: true },
  NINGUNO: { nombre: 'no', particulas: 0, temblor: false, estela: false, zoom: false, animal: false },
};
const CLAVE = 'vortex-arena-efectos';
/**
 * Topes de memoria. En el online los eventos llegan del host: uno trucado podría mandar cientos de
 * estallidos por segundo y, sin tope, las listas crecerían hasta congelar el render.
 */
export const MAX_PARTICULAS = 700;
export const MAX_ONDAS = 48;

function nivelInicial() {
  try {
    const v = localStorage.getItem(CLAVE);
    if (Object.hasOwn(NIVELES_FX, v)) return v;
  } catch {}
  // Quien pide menos movimiento en su sistema empieza con los efectos suaves
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'SUAVES' : 'TODOS';
}

/** Nivel de efectos actual: `OPC.nivel` es la clave y `OPC.v` sus valores. */
export const OPC = {
  nivel: nivelInicial(),
  get v() {
    return NIVELES_FX[this.nivel];
  },
  fijar(n) {
    if (!Object.hasOwn(NIVELES_FX, n)) return;
    this.nivel = n;
    try {
      localStorage.setItem(CLAVE, n);
    } catch {}
  },
  /** Pasa al siguiente nivel (Todos → Suaves → No → Todos) y lo devuelve. */
  siguiente() {
    const ks = Object.keys(NIVELES_FX);
    this.fijar(ks[(ks.indexOf(this.nivel) + 1) % ks.length]);
    return this.nivel;
  },
  /** Texto del botón, en español (se traduce al pintarlo). */
  get etiqueta() {
    return 'Efectos: ' + this.v.nombre;
  },
};

const azar = crearAzar((Date.now() ^ 0x5f3759df) | 0);
const gauss = () => {
  const u = 1 - azar(),
    v = azar();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

export function crearFX() {
  return {
    parts: [],
    ondas: [],
    /** Animales de la habilidad: { b (la peonza), vida, vm }. Uno por peonza a la vez. */
    animales: [],
    shake: 0,
    sx: 0,
    sy: 0,
    chispas(x, y, nx, ny, int, color) {
      const k = OPC.v.particulas;
      if (!k) return;
      const n = Math.min(60, (6 + int * 2.2) * k) | 0;
      for (let i = 0; i < n && this.parts.length < MAX_PARTICULAS; i++) {
        const base = Math.atan2(nx, -ny) + (azar() < 0.5 ? 0 : Math.PI),
          a = base + gauss() * 0.7,
          v = 180 + azar() * (220 + int * 25),
          vida = 0.25 + azar() * 0.35;
        this.parts.push({
          t: 'C',
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vida,
          vm: vida,
          tam: 1.5 + azar() * 2,
          c: azar() < 0.6 ? '#fff3b0' : color,
        });
      }
      for (let i = 0; i < 4 && this.parts.length < MAX_PARTICULAS; i++) {
        const vida = 0.12 + azar() * 0.1;
        this.parts.push({ t: 'B', x, y, vx: 0, vy: 0, vida, vm: vida, tam: 10 + int * 1.5, c: '#fff' });
      }
    },
    fragmentos(x, y, cols) {
      if (!OPC.v.particulas) return;
      for (const c of cols)
        for (let k = 0; k < 3 && this.parts.length < MAX_PARTICULAS; k++) {
          const a = azar() * 6.283,
            v = 220 + azar() * 360,
            vida = 1.4 + azar() * 0.8;
          this.parts.push({
            t: 'F',
            x,
            y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            vida,
            vm: vida,
            tam: 9 + azar() * 10,
            ang: azar() * 6.28,
            va: (azar() * 2 - 1) * 18,
            c,
          });
        }
    },
    /** El animal de la peonza sale sobre ella al usar la habilidad (render/animal.js lo pinta). */
    animal(b, dur = 0.75) {
      if (!OPC.v.animal) return;
      this.animales = this.animales.filter(a => a.b !== b);
      this.animales.push({ b, vida: dur, vm: dur });
    },
    onda(x, y, rm, dur, c) {
      if (this.ondas.length >= MAX_ONDAS) this.ondas.shift(); // la más vieja ya casi se ha apagado
      this.ondas.push({ x, y, rm, vida: dur, vm: dur, c });
    },
    temblor(f) {
      if (!OPC.v.temblor) return;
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
      this.animales = this.animales.filter(a => (a.vida -= dt) > 0);
      this.shake *= Math.exp(-9 * dt);
      if (this.shake < 0.2) this.shake = 0;
      this.sx = (azar() * 2 - 1) * this.shake;
      this.sy = (azar() * 2 - 1) * this.shake;
    },
    limpiar() {
      this.parts = [];
      this.ondas = [];
      this.animales = [];
      this.shake = this.sx = this.sy = 0;
    },
  };
}
