/**
 * Mide la tasa de victoria entre dificultades de la IA (paso 4) con combates IA contra IA con semilla.
 * Cada par se juega dos veces cambiando de lado con la misma semilla, así que el lado no cuenta.
 *
 *  - "espejo": las dos peonzas iguales (y la misma personalidad): solo cuenta la IA.
 *  - "azar": peonzas al azar como en el combate rápido: lo que notará el jugador.
 *
 * Uso: node test/web/dificultad.mjs [n=100] [semilla=9000]
 */
import { TIPO_IDS } from '../../docs/js/modelo.js';
import { ESTRAT } from '../../docs/js/ia.js';
import { combateIA } from '../../docs/js/iaVsIa.js';
import { crearAzar } from '../../docs/js/azar.js';

export function tasa(x, y, { n = 100, semilla = 9000, espejo = false, estadios = TIPO_IDS } = {}) {
  const az = crearAzar(semilla);
  let w = 0,
    l = 0,
    exp = 0,
    total = 0;
  for (const estadio of estadios)
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2, 3].map(() => Math.floor(az() * 3)),
        estr = Object.keys(ESTRAT)[Math.floor(az() * 4)];
      for (const lado of ['A', 'B']) {
        const igual = espejo ? { p, estr } : {},
          yo = { dificultad: x, ...igual },
          otro = { dificultad: y, ...igual };
        const r = combateIA({ semilla: semilla + i, estadio, a: lado === 'A' ? yo : otro, b: lado === 'A' ? otro : yo });
        total++;
        if (r.fin === 'EXPULSION') exp++;
        if (r.ganador === lado) w++;
        else if (r.ganador) l++;
      }
    }
  return { victorias: w / (w + l), expulsiones: exp / total };
}

const pct = v => (100 * v).toFixed(0).padStart(3) + ' %';
if (import.meta.url === `file://${process.argv[1]}`) {
  const [n = '100', semilla = '9000'] = process.argv.slice(2);
  for (const espejo of [true, false]) {
    console.log(espejo ? 'Peonzas iguales (solo cuenta la IA):' : 'Peonzas al azar (combate rápido):');
    for (const [x, y] of [['DIFICIL', 'FACIL'], ['DIFICIL', 'NORMAL'], ['NORMAL', 'FACIL']]) {
      const r = tasa(x, y, { n: +n, semilla: +semilla, espejo });
      console.log(`  ${x.padEnd(7)} gana a ${y.padEnd(7)} ${pct(r.victorias)}   · expulsiones ${pct(r.expulsiones)}`);
    }
  }
}
