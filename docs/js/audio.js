/**
 * Audio sintetizado con Web Audio, sin archivos: misma receta que audio/Sintetizador.java.
 */
import { t } from './i18n.js';
export const TAU_TREM = Math.PI * 2;
export function sintetizar(FS) {
  const TAU = Math.PI * 2,
    buf = sg => new Float32Array(Math.floor(sg * FS));
  const tono = (sg, f0, f1, caida, vol) => {
    const a = buf(sg);
    let fa = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / FS,
        f = f0 + ((f1 - f0) * i) / a.length;
      fa += (TAU * f) / FS;
      a[i] = Math.sin(fa) * Math.exp(-caida * t) * Math.min(1, t / 0.004) * vol;
    }
    return a;
  };
  const sierra = (sg, f0, f1, caida, vol) => {
    const a = buf(sg);
    let fa = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / FS,
        f = f0 + ((f1 - f0) * i) / a.length;
      fa += f / FS;
      let x = 0;
      for (let k = 1; k <= 6; k++) x += Math.sin(TAU * fa * k) / k;
      a[i] = x * 0.5 * Math.exp(-caida * t) * Math.min(1, t / 0.004) * vol;
    }
    return a;
  };
  const metal = (sg, ps, caida, vol) => {
    const a = buf(sg);
    for (let i = 0; i < a.length; i++) {
      const t = i / FS;
      let x = 0;
      ps.forEach((f, k) => (x += (Math.sin(TAU * f * t) * Math.exp(-caida * (1 + k * 0.6) * t)) / (k + 1)));
      x += (Math.random() * 2 - 1) * Math.exp(-220 * t) * 0.8;
      a[i] = x * vol;
    }
    return a;
  };
  const ruido = (sg, caida, vol) => {
    const a = buf(sg);
    let y = 0;
    for (let i = 0; i < a.length; i++) {
      y += (Math.random() * 2 - 1 - y) * 0.35;
      a[i] = y * Math.exp((-caida * i) / FS) * vol;
    }
    return a;
  };
  const sumar = (x, y) => {
    const r = new Float32Array(Math.max(x.length, y.length));
    for (let i = 0; i < r.length; i++) r[i] = (x[i] || 0) + (y[i] || 0);
    return r;
  };
  const arpegio = (ns, dn, vol) => {
    const pn = Math.floor(dn * FS),
      a = new Float32Array(pn * ns.length + Math.floor(0.25 * FS));
    ns.forEach((f, n) => {
      const t = tono(dn + 0.25, f, f, 6, vol);
      for (let i = 0; i < t.length && n * pn + i < a.length; i++) a[n * pn + i] += t[i];
    });
    return a;
  };
  const b = {
    CHOQUE: metal(0.35, [1250, 1870, 2710, 3330], 18, 0.5),
    CRITICO: sumar(metal(0.6, [900, 1420, 2130, 3010, 4200], 9, 0.8), tono(0.35, 110, 55, 8, 0.9)),
    PARED: sumar(ruido(0.06, 70, 0.5), tono(0.08, 900, 700, 45, 0.3)),
    EXPULSION: sumar(ruido(0.55, 5, 0.35), tono(0.55, 600, 120, 4, 0.5)),
    ESTALLIDO: sumar(
      sumar(tono(0.9, 85, 40, 4, 1), ruido(0.7, 6, 0.6)),
      metal(0.8, [1600, 2400, 3500], 6, 0.3),
    ),
    EMBESTIDA: sumar(sierra(0.32, 180, 950, 6, 0.35), ruido(0.25, 12, 0.2)),
    ESCUDO: sumar(tono(0.6, 520, 520, 4, 0.35), tono(0.6, 780, 780, 4, 0.25)),
    RENACER: arpegio([440, 554, 659, 880, 1109], 0.09, 0.5),
    CUENTA: tono(0.1, 880, 880, 30, 0.6),
    LANZAR: sumar(tono(0.25, 1320, 1320, 14, 0.5), ruido(0.4, 7, 0.3)),
    PUNTO: arpegio([660, 990], 0.09, 0.5),
    FALLO: arpegio([440, 330], 0.12, 0.45),
    VICTORIA: arpegio([523, 659, 784, 1047, 1319], 0.12, 0.5),
    DERROTA: arpegio([392, 349, 311, 262], 0.18, 0.45),
    UI: tono(0.035, 1500, 1500, 90, 0.35),
  };
  for (const a of Object.values(b)) {
    for (let i = 0; i < a.length; i++) a[i] = a[i] / (1 + Math.abs(a[i]));
    const n = Math.min(a.length, Math.floor(0.012 * FS));
    for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n;
  } // saturación suave (como el mezclador Java) + fundido: sin clics
  return b;
}
export const SND = {
  ctx: null,
  master: null,
  buf: {},
  mudo: false,
  hum: [],
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
      return;
    }
    const c = this.ctx,
      comp = c.createDynamicsCompressor();
    this.master = c.createGain();
    this.master.gain.value = this.mudo ? 0 : 0.8;
    this.master.connect(comp);
    comp.connect(c.destination);
    for (const [k, a] of Object.entries(sintetizar(c.sampleRate))) {
      const ab = c.createBuffer(1, a.length, c.sampleRate);
      ab.copyToChannel(a, 0);
      this.buf[k] = ab;
    }
    // Zumbido de giro: fundamental + 2 armónicos por peonza
    this.hum = [0.07, 0.045].map((base, j) => {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(this.master);
      const osc = [
        [1, 1],
        [2, 0.35],
        [3.01, 0.18],
      ].map(([m, v]) => {
        const o = c.createOscillator(),
          og = c.createGain();
        og.gain.value = v;
        o.frequency.value = 70 * m;
        o.connect(og);
        og.connect(g);
        o.start();
        return { o, m };
      });
      return { g, osc, base, f0: j ? 64 : 70, rango: j ? 210 : 230 };
    });
  },
  play(n, int = 1) {
    // hasOwn: el nombre llega de eventos de red; "constructor" o "toString" no son sonidos
    if (!this.ctx || this.mudo || typeof n !== 'string' || !Object.hasOwn(this.buf, n)) return;
    const c = this.ctx,
      src = c.createBufferSource(),
      g = c.createGain();
    src.buffer = this.buf[n];
    let vol = 0.8,
      rate = 1;
    if (n === 'CHOQUE') {
      vol = Math.min(1, 0.25 + int / 22);
      rate = 0.85 + Math.random() * 0.3;
    } else if (n === 'CRITICO') vol = 1;
    else if (n === 'PARED') {
      vol = Math.min(0.6, 0.15 + int / 10);
      rate = 0.9 + Math.random() * 0.25;
    } else if (n === 'UI' || n === 'CUENTA') vol = 0.45;
    src.playbackRate.value = rate;
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.master);
    src.start();
  },
  giro(rj, rr, tb, tg) {
    if (!this.ctx || !this.hum.length) return;
    const t = this.ctx.currentTime;
    [
      [rj, tb],
      [rr, 0],
    ].forEach(([r, tbl], j) => {
      const h = this.hum[j],
        f = h.f0 + h.rango * r;
      h.osc.forEach(({ o, m }) => o.frequency.setTargetAtTime(f * m, t, 0.05));
      const trem = 1 - tbl * 0.7 * (0.5 + 0.5 * Math.sin(tg * TAU_TREM * (7 + 6 * tbl)));
      h.g.gain.setTargetAtTime(r > 0 ? h.base * Math.sqrt(r) * trem : 0, t, 0.03);
    });
  },
  alternar() {
    this.mudo = !this.mudo;
    if (this.master) this.master.gain.setTargetAtTime(this.mudo ? 0 : 0.8, this.ctx.currentTime, 0.02);
    const b = document.getElementById('mute');
    if (b) b.textContent = t(this.mudo ? 'Sonido: no' : 'Sonido: sí');
  },
};
