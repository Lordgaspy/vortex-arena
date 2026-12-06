/**
 * Banco de pruebas headless de la web: N combates IA contra IA con la física y la IA reales de
 * docs/js, con Math.random sembrado para que el resultado sea reproducible.
 *
 * Uso: node test/web/simulacion.mjs [n=500] [CLASICO|PLANO|PROFUNDO|TODOS] [semilla=42]
 * Lo usa también simulacion.test.mjs para vigilar que no haya finales imposibles ni combates eternos.
 */
import { pathToFileURL } from 'node:url';
import { EST, enJuego, usarEstadio, TIPO_IDS } from '../../docs/js/modelo.js';
import { activarEspecial, pasoFisica } from '../../docs/js/fisica.js';
import { IA } from '../../docs/js/ia.js';
import { lanzarBey } from '../../docs/js/partida.js';
import { sembrarAzar } from './azar.mjs';

export const DT = 1 / 60,
  T_MAX = 180;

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

/** Simula n combates en un estadio y devuelve el reparto de finales, duraciones y combates eternos. */
export function simular(n = 500, estadio = 'CLASICO', semilla = 42) {
  const restaurar = sembrarAzar(semilla);
  try {
    usarEstadio(estadio);
    // La IA es un objeto con estado: cada lado necesita su propia copia.
    const ia1 = Object.create(IA),
      ia2 = Object.create(IA);
    const r = { n, estadio, finales: { DESGASTE: 0, EXPULSION: 0, ESTALLIDO: 0, EMPATE: 0 }, eternos: 0, sinContacto: 0, anomalias: [], duraciones: [], porEstrategia: {} };
    const fin = b => (b.estado === 'ESTALLADA' ? 'ESTALLIDO' : b.estado === 'FUERA' ? 'EXPULSION' : 'DESGASTE');
    const anota = (e, k) => ((r.porEstrategia[e] ??= { W: 0, L: 0 })[k]++);
    for (let i = 0; i < n; i++) {
      const a = ia1.generar(),
        ea = ia1.estr,
        b = ia2.generar(),
        eb = ia2.estr;
      const [pa, aa] = ia1.lanzamiento(),
        [pb, ab] = ia2.lanzamiento();
      lanzarBey(a, -1, aa, pa);
      lanzarBey(b, 1, ab, pb);
      let t = 0,
        choques = 0;
      while (enJuego(a) && enJuego(b) && t < T_MAX) {
        const ia = ia1.inclinacion(a, b, DT),
          ib = ia2.inclinacion(b, a, DT);
        if (ia1.quiereEspecial(a, b, DT)) activarEspecial(a, b);
        if (ia2.quiereEspecial(b, a, DT)) activarEspecial(b, a);
        const ev = pasoFisica(DT, a, ia, b, ib);
        for (const e of ev) if (e.t === 'CHOQUE') choques++;
        for (const p of [a, b]) {
          const mal = anomalia(p);
          if (mal) r.anomalias.push(`combate ${i}, t=${t.toFixed(2)} s: ${mal}`);
        }
        t += DT;
      }
      if (t >= T_MAX) {
        r.eternos++;
        continue;
      }
      r.duraciones.push(t);
      if (choques === 0) r.sinContacto++;
      if (!enJuego(a) && !enJuego(b)) {
        r.finales.EMPATE++;
        continue;
      }
      const perd = enJuego(a) ? b : a;
      r.finales[fin(perd)]++;
      anota(perd === a ? eb : ea, 'W');
      anota(perd === a ? ea : eb, 'L');
    }
    r.durMedia = r.duraciones.reduce((s, x) => s + x, 0) / Math.max(1, r.duraciones.length);
    r.durMin = Math.min(...r.duraciones);
    r.durMax = Math.max(...r.duraciones);
    return r;
  } finally {
    restaurar();
  }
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
  const [n = '500', est = 'TODOS', semilla = '42'] = process.argv.slice(2);
  for (const e of est === 'TODOS' ? TIPO_IDS : [est]) console.log(informe(simular(+n, e, +semilla)));
}
