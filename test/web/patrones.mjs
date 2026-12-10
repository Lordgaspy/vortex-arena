/**
 * Mide si el reconocimiento de patrones y las reglas de contraataque (reglasIA.js) mejoran a la IA.
 * Cada dificultad juega contra sí misma sin patrones, con la misma semilla y cambiando de lado, y
 * después contra un "embestidor": un rival con guion que inclina siempre hacia ella, como un
 * jugador que solo sabe cargar. Con --regla=id solo deja esa regla de contraataque (ablación).
 *
 * Uso: node test/web/patrones.mjs [n=100] [--regla=contra_campero]
 */
import { CAT, CATALOGO, TIPO_IDS, crearBey, enJuego, usarEstadio } from '../../docs/js/modelo.js';
import { activarEspecial, pasoFisica, reiniciarFisica } from '../../docs/js/fisica.js';
import { ESTRAT, crearIA } from '../../docs/js/ia.js';
import { combateIA, DT, T_MAX } from '../../docs/js/iaVsIa.js';
import { lanzarBey } from '../../docs/js/lanzamiento.js';
import { conSemilla, crearAzar } from '../../docs/js/azar.js';
import { REGLAS } from '../../docs/js/reglasIA.js';

/** Tasa de victoria de la dificultad `d` con patrones contra ella misma sin patrones. */
export function conVsSin(d, { n = 100, semilla = 4242, espejo = true } = {}) {
  const az = crearAzar(semilla);
  let w = 0,
    l = 0;
  for (const estadio of TIPO_IDS)
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2, 3].map(() => Math.floor(az() * 3)),
        estr = Object.keys(ESTRAT)[Math.floor(az() * 4)];
      for (const lado of ['A', 'B']) {
        const ig = espejo ? { p, estr } : {},
          yo = { dificultad: d, ...ig },
          otro = { dificultad: d, patrones: false, ...ig };
        const r = combateIA({ semilla: semilla + i, estadio, a: lado === 'A' ? yo : otro, b: lado === 'A' ? otro : yo });
        if (r.ganador === lado) w++;
        else if (r.ganador) l++;
      }
    }
  return w / (w + l);
}

/** Combate de la IA contra el embestidor. Devuelve 1 si gana la IA, -1 si pierde, 0 si nadie. */
export function contraEmbestidor({ semilla, estadio, dificultad, patrones, p, lado }) {
  return conSemilla(semilla, () => {
    usarEstadio(estadio);
    reiniciarFisica();
    const ia = crearIA({ dificultad, patrones }),
      pz = () => crearBey('P', CAT.map((c, k) => CATALOGO[c][p[k]])),
      A = pz(),
      B = pz();
    const [pa, aa] = ia.lanzamiento();
    lanzarBey(A, lado, aa, pa);
    lanzarBey(B, -lado, 0, 1);
    for (let t = 0; enJuego(A) && enJuego(B) && t < T_MAX; t += DT) {
      const ia1 = ia.inclinacion(A, B, DT);
      if (ia.quiereEspecial(A, B, DT)) activarEspecial(A, B);
      const dx = A.x - B.x,
        dy = A.y - B.y,
        d = Math.hypot(dx, dy) || 1;
      pasoFisica(DT, A, ia1, B, [dx / d, dy / d]);
    }
    return enJuego(A) === enJuego(B) ? 0 : enJuego(A) ? 1 : -1;
  });
}

export function tasaEmbestidor(dificultad, patrones, { n = 60, semilla = 5 } = {}) {
  const az = crearAzar(semilla);
  let w = 0,
    l = 0;
  for (const estadio of TIPO_IDS)
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2, 3].map(() => Math.floor(az() * 3));
      for (const lado of [-1, 1]) {
        const g = contraEmbestidor({ semilla: 900 + i, estadio, dificultad, patrones, p, lado });
        if (g > 0) w++;
        else if (g < 0) l++;
      }
    }
  return w / (w + l);
}

const pct = v => (100 * v).toFixed(1).padStart(5) + ' %';
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv.find(a => /^\d+$/.test(a)) ?? 100),
    regla = process.argv.find(a => a.startsWith('--regla='))?.slice(8);
  if (regla) for (const d in REGLAS) REGLAS[d] = REGLAS[d].filter(r => !r.id.startsWith('contra_') || r.id === regla);
  console.log(`Reglas de contraataque: ${regla ?? 'todas'} · n = ${n} por estadio y lado`);
  for (const d of ['NORMAL', 'DIFICIL']) {
    console.log(`  ${d.padEnd(7)} con patrones vs sin · peonzas iguales ${pct(conVsSin(d, { n }))} · al azar ${pct(conVsSin(d, { n, espejo: false }))}`);
    console.log(`  ${d.padEnd(7)} contra el embestidor · con patrones ${pct(tasaEmbestidor(d, true, { n }))} · sin ${pct(tasaEmbestidor(d, false, { n }))}`);
  }
}
