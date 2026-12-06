/**
 * Banco de pruebas headless de la web: N combates IA contra IA con la física y la IA reales de
 * docs/js (docs/js/iaVsIa.js), con semilla para que el resultado sea reproducible.
 *
 * Uso: node test/web/simulacion.mjs [n=500] [CLASICO|PLANO|PROFUNDO|TODOS] [semilla=42] [FACIL|NORMAL|DIFICIL]
 * Lo usa también simulacion.test.mjs para vigilar que no haya finales imposibles ni combates eternos.
 */
import { pathToFileURL } from 'node:url';
import { EST, TIPO_IDS } from '../../docs/js/modelo.js';
import { T_MAX, combateIA } from '../../docs/js/iaVsIa.js';

/** Devuelve la descripción de un estado físicamente imposible de la peonza, o null si todo cuadra. */
export function anomalia(p) {
  if (![p.x, p.y, p.vx, p.vy, p.rpm, p.integridad].every(Number.isFinite)) return 'valor no finito';
  if (p.rpm < 0) return `RPM negativas (${p.rpm})`;
  if (p.integridad < 0 || p.integridad > 100) return `integridad fuera de [0, 100] (${p.integridad})`;
  if (p.estado === 'ESTALLADA' && p.integridad > 0) return 'estallada con integridad';
  if (p.estado === 'PARADA' && p.rpm > 0) return 'parada con RPM';
  if (p.estado === 'GIRANDO' && Math.hypot(p.x, p.y) > EST.radio - p.radio + 1e-6) return 'girando fuera del estadio';
  return null;
}

/**
 * Simula n combates en un estadio (rivales al azar, como el combate rápido) y devuelve el reparto
 * de finales, duraciones, combates eternos y estados imposibles. Cada combate i usa la semilla
 * semilla + i, así que cualquiera se puede repetir suelto con combateIA().
 */
export function simular(n = 500, estadio = 'CLASICO', semilla = 42, dificultad = 'NORMAL') {
  const r = { n, estadio, finales: { DESGASTE: 0, EXPULSION: 0, ESTALLIDO: 0, EMPATE: 0 }, eternos: 0, sinContacto: 0, anomalias: [], duraciones: [], porEstrategia: {} };
  const anota = (e, k) => ((r.porEstrategia[e] ??= { W: 0, L: 0 })[k]++);
  for (let i = 0; i < n; i++) {
    const c = combateIA({
      semilla: semilla + i,
      estadio,
      a: { dificultad },
      b: { dificultad },
      alPaso: (t, a, b) => {
        for (const p of [a, b]) {
          const mal = anomalia(p);
          if (mal) r.anomalias.push(`combate ${i}, t=${t.toFixed(2)} s: ${mal}`);
        }
      },
    });
    if (c.fin === 'ETERNO') {
      r.eternos++;
      continue;
    }
    r.duraciones.push(c.t);
    if (c.choques === 0) r.sinContacto++;
    r.finales[c.fin]++;
    if (!c.ganador) continue;
    const [ea, eb] = c.estr;
    anota(c.ganador === 'A' ? ea : eb, 'W');
    anota(c.ganador === 'A' ? eb : ea, 'L');
  }
  r.durMedia = r.duraciones.reduce((s, x) => s + x, 0) / Math.max(1, r.duraciones.length);
  r.durMin = Math.min(...r.duraciones);
  r.durMax = Math.max(...r.duraciones);
  return r;
}

export function informe(r) {
  const pct = k => ((100 * r.finales[k]) / r.n).toFixed(0).padStart(3) + '%';
  const lin = [
    `Estadio ${r.estadio}: ${r.n} combates · duración media ${r.durMedia.toFixed(1)} s (min ${r.durMin.toFixed(1)}, max ${r.durMax.toFixed(1)}) · eternos (>${T_MAX} s): ${r.eternos} · sin ningún choque: ${r.sinContacto} · anomalías: ${r.anomalias.length}`,
    `  Desgaste ${pct('DESGASTE')} · Expulsión ${pct('EXPULSION')} · Estallido ${pct('ESTALLIDO')} · Empate ${pct('EMPATE')}`,
  ];
  for (const [e, v] of Object.entries(r.porEstrategia).sort())
    lin.push(`  ${e.padEnd(12)} W ${String(v.W).padStart(4)}  L ${String(v.L).padStart(4)}  (${((100 * v.W) / (v.W + v.L)).toFixed(0)}%)`);
  return lin.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [n = '500', est = 'TODOS', semilla = '42', dif = 'NORMAL'] = process.argv.slice(2);
  for (const e of est === 'TODOS' ? TIPO_IDS : [est]) console.log(informe(simular(+n, e, +semilla, dif)));
}
