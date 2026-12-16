/**
 * Torneo y preferencias guardadas: los cuatro rivales, las vidas, cómo avanza el torneo, los
 * consejos de cada rival, los récords y la dificultad del combate rápido.
 *
 * Sin DOM, red ni audio. localStorage solo se toca dentro de try (en Node o con el almacenamiento
 * bloqueado no existe) y todo lo que se lee de él se sanea: cualquiera puede editarlo.
 */
import { DIF_IDS } from './ia.js';

export const RIVALES = [
  // nivel: solo para la barra de la pantalla del torneo; dificultad: la de la IA (ver ia.js)
  { nombre: 'Nilo', titulo: 'El aprendiz', estr: 'EQUILIBRADA', p: [2, 2, 2, 1], est: 'CLASICO', nivel: 0.25, dificultad: 'FACIL' },
  { nombre: 'Brisa', titulo: 'La muralla', estr: 'DEFENSA', p: [1, 1, 1, 1], est: 'PROFUNDO', nivel: 0.5, dificultad: 'NORMAL' },
  { nombre: 'Garfio', titulo: 'El cazador', estr: 'ATAQUE', p: [0, 0, 0, 0], est: 'PLANO', nivel: 0.75, dificultad: 'NORMAL' },
  {
    nombre: 'Oráculo',
    titulo: 'Campeón invicto',
    estr: 'RESISTENCIA',
    p: [2, 1, 2, 2],
    est: 'CLASICO',
    nivel: 1.0,
    dificultad: 'DIFICIL',
  },
];
export const VIDAS = 3;
export const rivalActual = t => RIVALES[Math.min(t.i, RIVALES.length - 1)];
export function registrarTorneo(t, gano) {
  if (gano) {
    t.i++;
    if (t.i === RIVALES.length) t.estado = 'CAMPEON';
  } else {
    t.vidas--;
    if (t.vidas === 0) t.estado = 'ELIMINADO';
  }
}
export const REC = {
  mem: { mejor: 0, ganados: 0 },
  /**
   * Récords guardados. localStorage lo puede editar cualquiera (o venir de una versión vieja): un
   * valor que no sea un objeto con dos enteros sensatos ("5", [], {"mejor":"x"}) acababa en NaN en
   * la pantalla del torneo. Se sanea campo a campo.
   */
  get() {
    let v = null;
    try {
      v = JSON.parse(localStorage.getItem('vortex-arena-records'));
    } catch (e) {}
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...this.mem };
    const entero = (x, max) => (Number.isInteger(x) && x >= 0 ? Math.min(x, max) : 0);
    return { mejor: entero(v.mejor, RIVALES.length), ganados: entero(v.ganados, 1e6) };
  },
  guardar(vencidos, campeon) {
    const r = { ...this.get() };
    r.mejor = Math.max(r.mejor, vencidos);
    if (campeon) r.ganados++;
    this.mem = r;
    try {
      localStorage.setItem('vortex-arena-records', JSON.stringify(r));
    } catch (e) {}
  },
};
/** Dificultad del combate rápido, guardada entre visitas. */
export const PREF_DIF = {
  clave: 'vortex-arena-dificultad',
  get() {
    try {
      const v = localStorage.getItem(this.clave);
      if (DIF_IDS.includes(v)) return v;
    } catch (e) {}
    return 'NORMAL';
  },
  guardar(v) {
    try {
      localStorage.setItem(this.clave, v);
    } catch (e) {}
  },
};
export const CONSEJO = {
  ATAQUE: 'Consejo: aguanta en el centro con resistencia y deja que gaste sus RPM.',
  DEFENSA: 'Consejo: una defensa no sale fácil; gánale por resistencia o búscale el estallido.',
  RESISTENCIA: 'Consejo: el ataque rompe a la resistencia; no le dejes girar tranquilo.',
  EQUILIBRADA: 'Consejo: rival flexible; cualquier combo sólido sirve.',
};
