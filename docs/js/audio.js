/**
 * Sonido del juego con Web Audio.
 *
 * - Golpes, habilidades y lanzamiento: grabaciones reales CC0 de Kenney en docs/sonidos/ (ver
 *   CREDITOS.md). Se cargan al primer gesto del usuario y, mientras llegan o si fallan, suena la
 *   versión sintetizada de siempre (misma receta que audio/Sintetizador.java).
 * - Jingles (cuenta atrás, punto, victoria...) y Renacer: sintetizados, son música y no "uuuu".
 * - Giro de las peonzas: ruido filtrado que sube de tono y vibra con las RPM (un siseo, no un tono).
 *
 * El azar del sonido es propio (crearAzar): no gasta Math.random, que la física usa, así que una
 * partida sembrada es idéntica con sonido o sin él.
 */
import { t } from './i18n.js';
import { crearAzar } from './azar.js';
export const TAU_TREM = Math.PI * 2;
export function sintetizar(FS) {
  const azar = crearAzar(3); // no Math.random: lo usa la física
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
      x += (azar() * 2 - 1) * Math.exp(-220 * t) * 0.8;
      a[i] = x * vol;
    }
    return a;
  };
  const ruido = (sg, caida, vol) => {
    const a = buf(sg);
    let y = 0;
    for (let i = 0; i < a.length; i++) {
      y += (azar() * 2 - 1 - y) * 0.35;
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
/**
 * Archivos reales por sonido (docs/sonidos/). Varias variantes = se elige una al azar para que
 * cien choques seguidos no suenen idénticos. CHOQUE_FUERTE es el choque con intensidad alta.
 */
export const ARCHIVOS = {
  CHOQUE: ['choque-1', 'choque-2', 'choque-3', 'choque-4', 'choque-5'],
  CHOQUE_FUERTE: ['choque-fuerte-1', 'choque-fuerte-2', 'choque-fuerte-3', 'choque-fuerte-4', 'choque-fuerte-5'],
  CRITICO: ['critico'],
  PARED: ['pared-1', 'pared-2', 'pared-3'],
  EXPULSION: ['expulsion'],
  ESTALLIDO: ['estallido'],
  EMBESTIDA: ['embestida'],
  ESCUDO: ['escudo'],
  LANZAR: ['lanzar'],
  UI: ['ui'],
};
/** A partir de esta intensidad de choque suena el golpe metálico medio en vez del ligero. */
export const UMBRAL_FUERTE = 7;
/**
 * Voces sonando a la vez como mucho. En el online los eventos llegan del host (hasta 32 por foto):
 * uno trucado podría pedir miles de sonidos por segundo y colgar el audio del navegador. Pasado el
 * tope, el sonido nuevo se descarta (los golpes duran décimas: el tope casi nunca se nota).
 */
export const MAX_VOCES = 24;
const CLAVE = 'vortex-arena-sonido';
const VOL = 0.8;
const DIR = new URL('../sonidos/', import.meta.url);

function mudoInicial() {
  try {
    return localStorage.getItem(CLAVE) === 'no';
  } catch {
    return false;
  }
}

export const SND = {
  ctx: null,
  master: null,
  buf: {},
  /** Grabaciones ya decodificadas: nombre → [AudioBuffer]. Vacío hasta que cargan. */
  real: {},
  mudo: mudoInicial(),
  hum: [],
  /** Hora (ctx.currentTime) a la que acaba cada voz que suena ahora; ver MAX_VOCES. */
  voces: [],
  azar: crearAzar(0x50da),
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
      return;
    }
    const c = this.ctx,
      comp = c.createDynamicsCompressor();
    this.master = c.createGain();
    this.master.gain.value = this.mudo ? 0 : VOL;
    this.master.connect(comp);
    comp.connect(c.destination);
    for (const [k, a] of Object.entries(sintetizar(c.sampleRate))) {
      const ab = c.createBuffer(1, a.length, c.sampleRate);
      ab.copyToChannel(a, 0);
      this.buf[k] = ab;
    }
    this.cargar();
    this.crearGiro();
    // Pestaña oculta o app en segundo plano: el contexto se suspende y el giro deja de sonar
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) c.suspend().catch(() => {});
      else c.resume().catch(() => {});
    });
  },
  /** Descarga y decodifica las grabaciones. Si alguna falla, ese sonido sigue sintetizado. */
  cargar() {
    const c = this.ctx;
    for (const [k, nombres] of Object.entries(ARCHIVOS))
      Promise.all(
        nombres.map(n =>
          fetch(new URL(n + '.mp3', DIR))
            .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then(b => new Promise((ok, mal) => c.decodeAudioData(b, ok, mal))),
        ),
      )
        .then(bs => (this.real[k] = bs))
        .catch(e => console.warn('[audio] sin grabación para', k, e?.message || e));
  },
  /**
   * Giro de cada peonza: ruido blanco en bucle → filtro paso banda (su frecuencia sube con las RPM)
   * → modulación rápida de volumen (el "rrrr" de la punta) → volumen. Sustituye al zumbido de
   * osciladores, que sonaba a "uuuu".
   */
  crearGiro() {
    const c = this.ctx,
      az = crearAzar(7),
      ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = az() * 2 - 1;
    this.hum = [0.11, 0.08].map((base, j) => {
      const src = c.createBufferSource(),
        filtro = c.createBiquadFilter(),
        am = c.createGain(),
        lfo = c.createOscillator(),
        prof = c.createGain(),
        g = c.createGain();
      src.buffer = ruido;
      src.loop = true;
      filtro.type = 'bandpass';
      filtro.Q.value = 1.4;
      filtro.frequency.value = 600;
      am.gain.value = 0.7;
      prof.gain.value = 0.3;
      lfo.frequency.value = 20;
      lfo.connect(prof);
      prof.connect(am.gain);
      g.gain.value = 0;
      src.connect(filtro);
      filtro.connect(am);
      am.connect(g);
      g.connect(this.master);
      src.start(0, j * 0.7); // cada peonza empieza en otro punto del ruido: no suenan "en fase"
      lfo.start();
      return { g, filtro, lfo, base, f0: j ? 520 : 600, rango: j ? 2200 : 2400 };
    });
  },
  /** Elige el buffer de un sonido: una grabación al azar si ya cargó, si no la versión sintetizada. */
  elegir(n) {
    const vs = Object.hasOwn(this.real, n) ? this.real[n] : null;
    if (vs && vs.length) return vs[Math.floor(this.azar() * vs.length)];
    return Object.hasOwn(this.buf, n) ? this.buf[n] : null;
  },
  play(n, int = 1) {
    // hasOwn: el nombre llega de eventos de red; "constructor" o "toString" no son sonidos
    if (!this.ctx || this.mudo || typeof n !== 'string' || !Object.hasOwn(this.buf, n)) return;
    const c = this.ctx,
      fuerte = n === 'CHOQUE' && int >= UMBRAL_FUERTE,
      b = this.elegir(fuerte && this.real.CHOQUE_FUERTE ? 'CHOQUE_FUERTE' : n);
    if (!b) return;
    const ahora = c.currentTime ?? 0;
    this.voces = this.voces.filter(fin => fin > ahora);
    if (this.voces.length >= MAX_VOCES) return;
    const src = c.createBufferSource(),
      g = c.createGain();
    src.buffer = b;
    let vol = 0.8,
      rate = 1;
    if (n === 'CHOQUE') {
      vol = Math.min(1, 0.3 + int / 20);
      rate = 0.9 + this.azar() * 0.2;
    } else if (n === 'CRITICO') vol = 1;
    else if (n === 'PARED') {
      vol = Math.min(0.55, 0.12 + int / 10);
      rate = 0.9 + this.azar() * 0.2;
    } else if (n === 'UI') vol = 0.5;
    else if (n === 'CUENTA') vol = 0.45;
    src.playbackRate.value = rate;
    this.voces.push(ahora + (b.duration ?? 0) / rate);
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
      const h = this.hum[j];
      h.filtro.frequency.setTargetAtTime(h.f0 + h.rango * r, t, 0.05);
      h.lfo.frequency.setTargetAtTime(14 + 38 * r, t, 0.05);
      const trem = 1 - tbl * 0.7 * (0.5 + 0.5 * Math.sin(tg * TAU_TREM * (7 + 6 * tbl)));
      h.g.gain.setTargetAtTime(r > 0 ? h.base * Math.sqrt(r) * trem : 0, t, 0.03);
    });
  },
  alternar() {
    this.mudo = !this.mudo;
    try {
      localStorage.setItem(CLAVE, this.mudo ? 'no' : 'si');
    } catch {}
    if (this.master) this.master.gain.setTargetAtTime(this.mudo ? 0 : VOL, this.ctx.currentTime, 0.02);
    etiquetarSonido();
  },
};

/** Pone el estado del sonido en sus botones: el de la botonera táctil y el icono 🔊/🔇. */
export function etiquetarSonido() {
  if (typeof document === 'undefined') return;
  const m = document.getElementById('mute');
  if (m) m.textContent = t(SND.mudo ? 'Sonido: no' : 'Sonido: sí');
  const b = document.getElementById('btn-sonido');
  if (b) {
    b.textContent = SND.mudo ? '🔇' : '🔊';
    b.setAttribute('aria-pressed', String(SND.mudo));
    // Botón conmutador: la etiqueta no cambia, aria-pressed="true" = silenciado
    b.setAttribute('aria-label', t('Silenciar (M)'));
    b.title = t('Silenciar (M)');
  }
}
