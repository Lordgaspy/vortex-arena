/**
 * Combates IA contra IA sin pantalla, con la física y la IA reales y una semilla: la misma semilla
 * da exactamente el mismo combate. Sirve para medir la dificultad, para los tests y para depurar
 * (un combate raro se repite con su número).
 */
import { CAT, CATALOGO, crearBey, enJuego, usarEstadio } from './modelo.js';
import { activarEspecial, pasoFisica, reiniciarFisica } from './fisica.js';
import { crearIA } from './ia.js';
import { lanzarBey } from './lanzamiento.js';
import { conSemilla } from './azar.js';

export const DT = 1 / 60,
  T_MAX = 180;

const finDe = b => (b.estado === 'ESTALLADA' ? 'ESTALLIDO' : b.estado === 'FUERA' ? 'EXPULSION' : 'DESGASTE');

/**
 * Un lado del combate: { dificultad, estr?, p?, patrones? }. Sin `p` la IA genera una peonza al azar según su
 * personalidad (o al azar si tampoco hay `estr`), como en el combate rápido.
 */
function preparar(lado) {
  const ia = crearIA({ dificultad: lado.dificultad ?? 'NORMAL', estr: lado.estr ?? 'EQUILIBRADA', patrones: lado.patrones ?? true });
  let bey;
  if (lado.p) bey = crearBey(lado.nombre ?? 'IA', CAT.map((c, k) => CATALOGO[c][lado.p[k]]));
  else {
    bey = ia.generar();
    if (lado.estr) ia.estr = lado.estr;
  }
  return { ia, bey };
}

/**
 * Juega un combate IA contra IA. `alPaso(t, a, b, ev)` (opcional) se llama tras cada paso de física.
 * Devuelve { ganador: 'A' | 'B' | null, fin, t, choques, estr: [a, b], huella } donde `huella`
 * resume el estado final para comprobar que dos combates con la misma semilla son idénticos.
 */
export function combateIA({ semilla = 1, estadio = 'CLASICO', a = {}, b = {}, alPaso = null } = {}) {
  return conSemilla(semilla, () => {
    usarEstadio(estadio);
    reiniciarFisica();
    const A = preparar(a),
      B = preparar(b);
    const [pa, aa] = A.ia.lanzamiento(),
      [pb, ab] = B.ia.lanzamiento();
    lanzarBey(A.bey, -1, aa, pa);
    lanzarBey(B.bey, 1, ab, pb);
    let t = 0,
      choques = 0;
    while (enJuego(A.bey) && enJuego(B.bey) && t < T_MAX) {
      const ia = A.ia.inclinacion(A.bey, B.bey, DT),
        ib = B.ia.inclinacion(B.bey, A.bey, DT);
      if (A.ia.quiereEspecial(A.bey, B.bey, DT)) activarEspecial(A.bey, B.bey);
      if (B.ia.quiereEspecial(B.bey, A.bey, DT)) activarEspecial(B.bey, A.bey);
      const ev = pasoFisica(DT, A.bey, ia, B.bey, ib);
      for (const e of ev) if (e.t === 'CHOQUE') choques++;
      t += DT;
      if (alPaso) alPaso(t, A.bey, B.bey, ev);
    }
    const vivoA = enJuego(A.bey),
      vivoB = enJuego(B.bey);
    let ganador = null,
      fin = 'EMPATE';
    if (t >= T_MAX) fin = 'ETERNO';
    else if (vivoA && !vivoB) [ganador, fin] = ['A', finDe(B.bey)];
    else if (vivoB && !vivoA) [ganador, fin] = ['B', finDe(A.bey)];
    const huella = [A.bey, B.bey]
      .map(p => [p.x, p.y, p.rpm, p.integridad].map(v => v.toFixed(6)).join(','))
      .join('|');
    return { ganador, fin, t, choques, estr: [A.ia.estr, B.ia.estr], huella };
  });
}
