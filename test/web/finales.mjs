/**
 * Diagnóstico de finales: N combates IA contra IA por estadio y por pareja de dificultades, con la
 * física y la IA reales de docs/js y semillas fijas (el combate i usa semilla + i).
 *
 * Mide el reparto de finales (Desgaste / Expulsión / Estallido / Empate), la duración media, la
 * velocidad media de impacto entre peonzas y lo que pasa en el borde: cuántos golpes caen delante
 * de una tronera y con qué velocidad radial frente a la mínima para salir (velExp).
 *
 * Uso: node test/web/finales.mjs [n=500] [semilla=1000] [CLASICO|PLANO|PROFUNDO|TODOS]
 */
import { pathToFileURL } from 'node:url';
import { EST, TIPO_IDS, enSalida } from '../../docs/js/modelo.js';
import { combateIA } from '../../docs/js/iaVsIa.js';

export const DIFS = ['FACIL', 'NORMAL', 'DIFICIL'];
export const PAREJAS = DIFS.flatMap(a => DIFS.map(b => [a, b]));

const media = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** Juega n combates de una pareja de dificultades en un estadio y devuelve las métricas en bruto. */
export function medir(n, estadio, [da, db], semilla) {
  const r = {
    n,
    finales: { DESGASTE: 0, EXPULSION: 0, ESTALLIDO: 0, EMPATE: 0, ETERNO: 0 },
    empates: { PARADAS: 0, ESTALLIDOS: 0, MIXTO: 0 },
    dur: [],
    vImpacto: [],
    intImpacto: [],
    paredTronera: [], // velocidad radial de cada golpe delante de una tronera (incluye las expulsiones)
    integridadPerdedorDesgaste: [],
  };
  for (let i = 0; i < n; i++) {
    let prev = null,
      fin = null;
    const c = combateIA({
      semilla: semilla + i,
      estadio,
      a: { dificultad: da },
      b: { dificultad: db },
      alPaso: (t, a, b, ev) => {
        for (const e of ev) {
          if (e.t === 'CHOQUE' && prev) {
            // Velocidad de acercamiento con las velocidades del paso anterior (antes del impulso)
            const vrel = -((prev[2] - prev[0]) * e.nx + (prev[3] - prev[1]) * e.ny);
            r.vImpacto.push(Math.abs(vrel));
            r.intImpacto.push(e.int);
          } else if (e.t === 'EXPULSION') r.paredTronera.push(e.int * 50);
          else if (e.t === 'PARED' && enSalida(Math.atan2(e.y, e.x))) r.paredTronera.push(e.int * 100);
        }
        prev = [a.vx, a.vy, b.vx, b.vy];
        if (!fin && (a.estado !== 'GIRANDO' || b.estado !== 'GIRANDO')) fin = [a.estado, b.estado, a.integridad, b.integridad];
      },
    });
    if (c.fin === 'ETERNO') {
      r.finales.ETERNO++;
      continue;
    }
    r.finales[c.fin]++;
    r.dur.push(c.t);
    const [ea, eb, ia, ib] = fin;
    if (c.fin === 'EMPATE') {
      const k = ea === 'PARADA' && eb === 'PARADA' ? 'PARADAS' : ea === 'ESTALLADA' && eb === 'ESTALLADA' ? 'ESTALLIDOS' : 'MIXTO';
      r.empates[k]++;
    } else if (c.fin === 'DESGASTE') r.integridadPerdedorDesgaste.push(c.ganador === 'A' ? ib : ia);
  }
  return r;
}

/** Resume las métricas en bruto: porcentajes, medias y el reparto de golpes en las troneras. */
export function resumir(r, velExp) {
  const pct = k => (100 * r.finales[k]) / r.n;
  const tr = r.paredTronera;
  return {
    desgaste: pct('DESGASTE'),
    expulsion: pct('EXPULSION'),
    estallido: pct('ESTALLIDO'),
    empate: pct('EMPATE'),
    eterno: pct('ETERNO'),
    dur: media(r.dur),
    vImpacto: media(r.vImpacto),
    intImpacto: media(r.intImpacto),
    choquesPorCombate: r.vImpacto.length / r.n,
    tronera: {
      golpesPorCombate: tr.length / r.n,
      vMedia: media(tr),
      sobreVelExp: tr.filter(v => v > velExp).length / Math.max(1, tr.length),
      casi: tr.filter(v => v > velExp * 0.5 && v <= velExp).length / r.n,
    },
    integridadPerdedorDesgaste: media(r.integridadPerdedorDesgaste),
    empates: r.empates,
  };
}

const f1 = x => x.toFixed(1);
const fp = x => x.toFixed(1).padStart(5) + ' %';

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [n = '500', semilla = '1000', est = 'TODOS'] = process.argv.slice(2);
  const filas = [];
  for (const e of est === 'TODOS' ? TIPO_IDS : [est]) {
    const tot = { desgaste: 0, expulsion: 0, estallido: 0, empate: 0, dur: 0, v: 0 };
    for (const par of PAREJAS) {
      const r = medir(+n, e, par, +semilla);
      const s = resumir(r, EST.velExp);
      filas.push({ e, par, s });
      for (const [k, v] of [['desgaste', s.desgaste], ['expulsion', s.expulsion], ['estallido', s.estallido], ['empate', s.empate], ['dur', s.dur], ['v', s.vImpacto]])
        tot[k] += v / PAREJAS.length;
      console.log(
        `| ${e} | ${par.join(' vs ')} | ${fp(s.desgaste)} | ${fp(s.expulsion)} | ${fp(s.estallido)} | ${fp(s.empate)} | ${f1(s.dur)} s | ${f1(s.vImpacto)} px/s | ` +
          `tronera: ${f1(s.tronera.golpesPorCombate)} golpes/combate, v ${f1(s.tronera.vMedia)}, >velExp ${(100 * s.tronera.sobreVelExp).toFixed(0)} %, casi ${f1(s.tronera.casi)}/combate | ` +
          `int. perdedor Desgaste ${f1(s.integridadPerdedorDesgaste)} | empates ${JSON.stringify(s.empates)} | eternos ${s.eterno}`,
      );
    }
    console.log(`| **${e} (media)** | — | ${fp(tot.desgaste)} | ${fp(tot.expulsion)} | ${fp(tot.estallido)} | ${fp(tot.empate)} | ${f1(tot.dur)} s | ${f1(tot.v)} px/s |`);
  }
}
