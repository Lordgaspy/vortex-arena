/**
 * Enfrentamientos entre tipos de peonza (paso 3) con IA contra IA y semilla.
 * Uso: node test/web/tipos.mjs [n=300] [semilla=3]
 * Imprime los finales y la matriz "fila gana a columna", con piezas al azar (ruidosa: pocos
 * combates de tipo puro) y con las peonzas de referencia de cada tipo.
 */
import { CAT, CATALOGO, TIPO_IDS, TIPOS_PEONZA, TIPO_PEONZA_IDS, tipoDe } from '../../docs/js/modelo.js';
import { combateIA } from '../../docs/js/iaVsIa.js';
import { crearAzar } from '../../docs/js/azar.js';

/** Personalidad de IA que encaja con cada tipo. */
export const ESTR_DE = { ATAQUE: 'ATAQUE', DEFENSA: 'DEFENSA', RESISTENCIA: 'RESISTENCIA', EQUILIBRIO: 'EQUILIBRADA' };
const tipoP = p => tipoDe(p.map((i, k) => CATALOGO[CAT[k]][i]));

/** Combates con piezas al azar (IA Normal y Difícil alternas, misma en los dos lados). */
export function enfrentar(n = 300, semilla = 3) {
  const az = crearAzar(semilla),
    M = {},
    finales = {};
  let total = 0;
  for (const estadio of TIPO_IDS)
    for (let i = 0; i < n; i++) {
      const pa = [0, 1, 2, 3].map(() => Math.floor(az() * 3)),
        pb = [0, 1, 2, 3].map(() => Math.floor(az() * 3)),
        ta = tipoP(pa),
        tb = tipoP(pb),
        dificultad = i % 2 ? 'DIFICIL' : 'NORMAL';
      const r = combateIA({
        semilla: semilla * 1000 + i,
        estadio,
        a: { dificultad, p: pa, estr: ESTR_DE[ta] },
        b: { dificultad, p: pb, estr: ESTR_DE[tb] },
      });
      finales[r.fin] = (finales[r.fin] ?? 0) + 1;
      total++;
      if (!r.ganador || ta === tb) continue;
      const [g, p] = r.ganador === 'A' ? [ta, tb] : [tb, ta];
      M[g + '>' + p] = (M[g + '>' + p] ?? 0) + 1;
    }
  const gana = (a, b) => (M[a + '>' + b] ?? 0) / Math.max(1, (M[a + '>' + b] ?? 0) + (M[b + '>' + a] ?? 0));
  return { finales, total, gana };
}

/**
 * Duelo entre las peonzas de referencia (preset) de dos tipos: n semillas × 3 estadios × IA Normal
 * y Difícil × los dos lados. Devuelve la tasa de victoria de `a` y la fracción de expulsiones.
 */
export function duelo(a, b, n = 30) {
  let w = 0,
    l = 0,
    exp = 0,
    total = 0;
  for (const estadio of TIPO_IDS)
    for (let i = 0; i < n; i++)
      for (const dificultad of ['NORMAL', 'DIFICIL'])
        for (const lado of ['A', 'B']) {
          const yo = { dificultad, p: TIPOS_PEONZA[a].preset, estr: ESTR_DE[a] },
            otro = { dificultad, p: TIPOS_PEONZA[b].preset, estr: ESTR_DE[b] };
          const r = combateIA({ semilla: i, estadio, a: lado === 'A' ? yo : otro, b: lado === 'A' ? otro : yo });
          total++;
          if (r.fin === 'EXPULSION') exp++;
          if (r.ganador === lado) w++;
          else if (r.ganador) l++;
        }
  return { victorias: w / Math.max(1, w + l), expulsiones: exp / total };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [n = '300', semilla = '3'] = process.argv.slice(2);
  const { finales, total, gana } = enfrentar(+n, +semilla);
  const pct = v => (100 * v).toFixed(0) + ' %';
  console.log(Object.entries(finales).map(([k, v]) => `${k} ${pct(v / total)}`).join(' · '));
  console.log('fila gana a columna  ' + TIPO_PEONZA_IDS.map(t => t.slice(0, 5).padStart(7)).join(''));
  for (const a of TIPO_PEONZA_IDS)
    console.log(a.padEnd(21) + TIPO_PEONZA_IDS.map(b => (a === b ? '-' : pct(gana(a, b))).padStart(7)).join(''));
  console.log('\nPeonzas de referencia de cada tipo (fila gana a columna):');
  for (const a of TIPO_PEONZA_IDS)
    console.log(a.padEnd(21) + TIPO_PEONZA_IDS.map(b => (a === b ? '-' : pct(duelo(a, b).victorias)).padStart(7)).join(''));
}
