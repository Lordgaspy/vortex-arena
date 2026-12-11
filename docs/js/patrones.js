/**
 * Reconocimiento de patrones: la IA observa al rival (normalmente tú) durante el combate y
 * clasifica su estilo para que la base de reglas pueda contraatacar (reglasIA.js).
 *
 * Extracción de rasgos: cada paso de física mira al rival y actualiza medias móviles
 * exponenciales (EMA) de unos pocos rasgos con significado de juego, entre 0 y 1:
 *  - carga:  fracción del tiempo que viene rápido hacia mí desde cerca (embestidas). Cuenta solo su
 *            velocidad hacia mí, no la relativa: si soy yo quien carga, el rival no es agresivo.
 *  - centro: fracción del tiempo que está quieto cerca del centro (esperando a ganar por Desgaste).
 *
 * Clasificación: reglas de umbral con histéresis (un patrón se reconoce por encima de `entra` y se
 * olvida por debajo de `sale`) y solo tras un tiempo mínimo de observación, para no etiquetar al
 * rival por un único choque. Es un clasificador sencillo a propósito: cada decisión se puede
 * explicar en una frase, y eso es lo que muestra el modo "explicar IA" (F3).
 */

/** Segundos de memoria de la EMA (constante de tiempo) y de observación mínima antes de clasificar. */
export const TAU = 4,
  T_MIN_OBSERVACION = 3;

/** Umbrales de cada patrón, ajustados con el simulador IA contra IA (ver PR). */
export const PATRONES = {
  AGRESIVO: { rasgo: 'carga', entra: 0.2, sale: 0.12, desc: 'carga contra mí a menudo' },
  CAMPERO: { rasgo: 'centro', entra: 0.55, sale: 0.4, desc: 'espera quieto en el centro' },
};

/** Distancia y velocidad de acercamiento que cuentan como carga; radio y velocidad de "quieto en el centro". */
const D_CARGA = 260,
  V_CARGA = 160,
  R_CENTRO = 90,
  V_QUIETO = 120;

/** Crea un observador del estilo del rival. */
export function crearObservador() {
  return {
    t: 0,
    rasgos: { carga: 0, centro: 0 },
    /** Patrón reconocido ahora ('AGRESIVO' | 'CAMPERO') o null. */
    estilo: null,
    reiniciar() {
      this.t = 0;
      this.rasgos = { carga: 0, centro: 0 };
      this.estilo = null;
    },
    /** Observa un paso de `dt` segundos: `rv` es el observado y `yo` quien observa. */
    observar(yo, rv, dt) {
      // Una muestra imposible (NaN, Infinity) envenenaba las medias para el resto del combate
      const nums = [yo.x, yo.y, rv.x, rv.y, rv.vx, rv.vy];
      if (!(dt > 0) || !Number.isFinite(dt) || !nums.every(Number.isFinite)) return;
      this.t += dt;
      const dx = yo.x - rv.x,
        dy = yo.y - rv.y,
        d = Math.max(1e-6, Math.hypot(dx, dy)),
        hacia = (rv.vx * dx + rv.vy * dy) / d,
        v = Math.hypot(rv.vx, rv.vy),
        k = 1 - Math.exp(-dt / TAU);
      const muestra = {
        carga: d < D_CARGA && hacia > V_CARGA ? 1 : 0,
        centro: Math.hypot(rv.x, rv.y) < R_CENTRO && v < V_QUIETO ? 1 : 0,
      };
      for (const r in muestra) this.rasgos[r] += (muestra[r] - this.rasgos[r]) * k;
      this.clasificar();
    },
    clasificar() {
      if (this.t < T_MIN_OBSERVACION) return;
      // Seguir reconociendo el patrón actual mientras no baje de `sale`
      if (this.estilo && this.rasgos[PATRONES[this.estilo].rasgo] >= PATRONES[this.estilo].sale) return;
      this.estilo = null;
      let mejor = 0;
      for (const [id, p] of Object.entries(PATRONES)) {
        const exceso = this.rasgos[p.rasgo] / p.entra;
        if (exceso >= 1 && exceso > mejor) {
          mejor = exceso;
          this.estilo = id;
        }
      }
    },
  };
}
