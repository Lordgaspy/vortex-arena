/**
 * Medición de jugabilidad con la física y la IA reales de docs/js, con semilla (reproducible).
 *
 * Responde a preguntas de diseño, no de corrección:
 *  1. ritmo: cuánto dura un combate, cuántos choques hay y cuánto tiempo pasan sin tocarse;
 *  2. garaje: cuánto pesan las piezas, qué combinaciones dominan y si los tipos hacen piedra-papel-tijera;
 *  3. habilidad frente a suerte: qué parte del resultado explican las piezas, qué parte el control
 *     (IA Difícil contra peonza sin mando) y qué parte el azar (misma pareja, otra semilla).
 *
 * Uso: node test/web/jugabilidad.mjs [ritmo|garaje|habilidad|todo] [n=300] [semilla=7]
 * Con todo y n=300 tarda ~3-4 min. Cada combate usa una semilla propia, así que cualquiera se repite suelto.
 */
import { pathToFileURL } from 'node:url';
import { CAT, CATALOGO, TIPO_IDS, crearBey, enJuego, tipoDe, usarEstadio } from '../../docs/js/modelo.js';
import { F } from '../../docs/js/parametros.js';
import { activarEspecial, pasoFisica, reiniciarFisica } from '../../docs/js/fisica.js';
import { crearIA } from '../../docs/js/ia.js';
import { lanzarBey } from '../../docs/js/lanzamiento.js';
import { conSemilla, crearAzar } from '../../docs/js/azar.js';

const DT = 1 / 60,
  T_MAX = 180;
/** Las 81 combinaciones del garaje como índices [núcleo, anillo, disco, punta]. */
export const COMBOS = Array.from({ length: 81 }, (_, i) => [(i / 27) | 0, ((i / 9) | 0) % 3, ((i / 3) | 0) % 3, i % 3]);
const ESTR_DE = { ATAQUE: 'ATAQUE', DEFENSA: 'DEFENSA', RESISTENCIA: 'RESISTENCIA', EQUILIBRIO: 'EQUILIBRADA' };
export const piezasDe = p => CAT.map((c, k) => CATALOGO[c][p[k]]);
export const tipoCombo = p => tipoDe(piezasDe(p));
const nombreCombo = p => piezasDe(p).map(x => x.nombre.split(' ')[0]).join('/');

/**
 * Un lado: { p?, mando: 'IA' | 'PASIVA', dificultad?, estr?, especial? = true, lanz?: [pot, ang] }.
 * 'PASIVA' no inclina nunca ni usa la habilidad: es la peonza que solo "mira". Sin `p`, piezas al
 * azar según la personalidad, como el combate rápido.
 */
function preparar(l) {
  const ia = crearIA({ dificultad: l.dificultad ?? 'NORMAL', estr: l.estr ?? 'EQUILIBRADA' });
  let bey;
  if (l.p) {
    bey = crearBey('X', piezasDe(l.p));
    if (!l.estr) ia.estr = ESTR_DE[bey.tipo];
  } else bey = ia.generar();
  return { l, ia, bey };
}

/** Combate con métricas de ritmo. Devuelve { ganador, fin, t, choques, fuertes, primerChoque, hueco, cola, tipos }. */
export function combate({ semilla = 1, estadio = 'CLASICO', a = { mando: 'IA' }, b = { mando: 'IA' } } = {}) {
  return conSemilla(semilla, () => {
    usarEstadio(estadio);
    reiniciarFisica();
    const L = [preparar(a), preparar(b)];
    L.forEach((x, k) => {
      const [pot, ang] = x.ia.lanzamiento();
      const [p2, a2] = x.l.lanz ?? [pot, ang];
      lanzarBey(x.bey, k ? 1 : -1, a2, p2);
    });
    const [A, B] = L;
    let t = 0,
      choques = 0,
      fuertes = 0,
      ultimo = 0,
      hueco = 0,
      primerChoque = null;
    const mando = (x, rv) => {
      if (x.l.mando === 'PASIVA') return [0, 0];
      const i = x.ia.inclinacion(x.bey, rv.bey, DT);
      if (x.l.especial !== false && x.ia.quiereEspecial(x.bey, rv.bey, DT)) activarEspecial(x.bey, rv.bey);
      return i;
    };
    while (enJuego(A.bey) && enJuego(B.bey) && t < T_MAX) {
      const ia = mando(A, B),
        ib = mando(B, A);
      const ev = pasoFisica(DT, A.bey, ia, B.bey, ib);
      t += DT;
      for (const e of ev)
        if (e.t === 'CHOQUE') {
          choques++;
          if (e.int >= F.UCRIT) fuertes++;
          primerChoque ??= t;
          hueco = Math.max(hueco, t - ultimo);
          ultimo = t;
        }
    }
    const cola = t - ultimo;
    hueco = Math.max(hueco, cola);
    const fin = x => (x.estado === 'ESTALLADA' ? 'ESTALLIDO' : x.estado === 'FUERA' ? 'EXPULSION' : 'DESGASTE');
    let ganador = null,
      f = 'EMPATE';
    if (t >= T_MAX) f = 'ETERNO';
    else if (enJuego(A.bey)) [ganador, f] = ['A', fin(B.bey)];
    else if (enJuego(B.bey)) [ganador, f] = ['B', fin(A.bey)];
    return { ganador, fin: f, t, choques, fuertes, primerChoque, hueco, cola, tipos: [A.bey.tipo, B.bey.tipo] };
  });
}

// ---------- utilidades de estadística ----------
const media = xs => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const pctil = (xs, q) => {
  const s = [...xs].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const pct = v => (100 * v).toFixed(0) + ' %';
/** Tasa de victoria del lado A sin contar empates; también cuenta las victorias de B. */
function tasa(rs) {
  const w = rs.filter(r => r.ganador === 'A').length,
    l = rs.filter(r => r.ganador === 'B').length;
  return w / Math.max(1, w + l);
}
/** Juega a contra b n veces por estadio, alternando lados para no medir la ventaja de lado. Tasa de `a`. */
function duelo(a, b, n, semilla) {
  const rs = [];
  let k = 0;
  for (const estadio of TIPO_IDS)
    for (let i = 0; i < n; i++, k++) {
      const swap = k % 2 === 1,
        r = combate({ semilla: semilla + k, estadio, a: swap ? b : a, b: swap ? a : b });
      rs.push(swap && r.ganador ? { ...r, ganador: r.ganador === 'A' ? 'B' : 'A' } : r);
    }
  return { tasa: tasa(rs), rs };
}

// ---------- 1. ritmo ----------
export function ritmo(n = 300, semilla = 7) {
  const out = [];
  for (const dif of ['NORMAL', 'DIFICIL'])
    for (const estadio of TIPO_IDS) {
      const rs = [];
      for (let i = 0; i < n; i++) rs.push(combate({ semilla: semilla * 10000 + i, estadio, a: { mando: 'IA', dificultad: dif }, b: { mando: 'IA', dificultad: dif } }));
      const d = rs.map(r => r.t),
        fin = k => rs.filter(r => r.fin === k).length / rs.length;
      out.push(
        `${dif.padEnd(8)}${estadio.padEnd(9)} dur media ${media(d).toFixed(1)} s · p10 ${pctil(d, 0.1).toFixed(0)} · p50 ${pctil(d, 0.5).toFixed(0)} · p90 ${pctil(d, 0.9).toFixed(0)} · >40 s ${pct(d.filter(x => x > 40).length / n)}` +
          `\n${' '.repeat(17)}Desgaste ${pct(fin('DESGASTE'))} · Expulsión ${pct(fin('EXPULSION'))} · Estallido ${pct(fin('ESTALLIDO'))} · Empate ${pct(fin('EMPATE'))}` +
          `\n${' '.repeat(17)}choques/combate ${media(rs.map(r => r.choques)).toFixed(1)} (fuertes ${media(rs.map(r => r.fuertes)).toFixed(1)}) · 1.º choque a los ${media(rs.map(r => r.primerChoque ?? r.t)).toFixed(1)} s · mayor tramo sin tocarse ${media(rs.map(r => r.hueco)).toFixed(1)} s (${pct(media(rs.map(r => r.hueco / r.t)))} del combate) · cola final sin choques ${media(rs.map(r => r.cola)).toFixed(1)} s`,
      );
    }
  return out.join('\n');
}

// ---------- 2. garaje ----------
/** Cada combinación contra rivales al azar del garaje (misma IA Normal en los dos lados). */
export function garaje(n = 300, semilla = 7) {
  const az = crearAzar(semilla),
    W = new Array(81).fill(0),
    J = new Array(81).fill(0),
    M = {};
  let k = 0;
  for (let i = 0; i < n * 27; i++) {
    const ia = (az() * 81) | 0,
      ib = (az() * 81) | 0;
    if (ia === ib) continue;
    const r = combate({ semilla: semilla * 100000 + k, estadio: TIPO_IDS[k++ % 3], a: { mando: 'IA', p: COMBOS[ia] }, b: { mando: 'IA', p: COMBOS[ib] } });
    if (!r.ganador) continue;
    const [g, p] = r.ganador === 'A' ? [ia, ib] : [ib, ia];
    W[g]++;
    J[g]++;
    J[p]++;
    const [tg, tp] = [tipoCombo(COMBOS[g]), tipoCombo(COMBOS[p])];
    if (tg !== tp) M[tg + '>' + tp] = (M[tg + '>' + tp] ?? 0) + 1;
  }
  const tasas = COMBOS.map((p, i) => ({ p, i, t: W[i] / Math.max(1, J[i]), j: J[i] })).sort((x, y) => y.t - x.t);
  const lin = [`${k} combates · ~${Math.round(media(J))} por combinación · tasa de victoria contra rivales al azar:`];
  lin.push(`  mejor ${pct(tasas[0].t)} · p90 ${pct(pctil(tasas.map(x => x.t), 0.9))} · mediana ${pct(pctil(tasas.map(x => x.t), 0.5))} · p10 ${pct(pctil(tasas.map(x => x.t), 0.1))} · peor ${pct(tasas.at(-1).t)}`);
  lin.push('  Top 5:   ' + tasas.slice(0, 5).map(x => `${nombreCombo(x.p)} (${tipoCombo(x.p).slice(0, 3)}) ${pct(x.t)}`).join(' · '));
  lin.push('  Peor 5:  ' + tasas.slice(-5).map(x => `${nombreCombo(x.p)} (${tipoCombo(x.p).slice(0, 3)}) ${pct(x.t)}`).join(' · '));
  // Peso de cada pieza: tasa media de las combinaciones que la llevan
  for (const [k2, c] of CAT.entries())
    lin.push(`  ${c.padEnd(7)} ` + CATALOGO[c].map((pz, j) => `${pz.nombre} ${pct(media(tasas.filter(x => x.p[k2] === j).map(x => x.t)))}`).join(' · '));
  const T = ['ATAQUE', 'DEFENSA', 'RESISTENCIA', 'EQUILIBRIO'],
    g = (a, b) => (M[a + '>' + b] ?? 0) / Math.max(1, (M[a + '>' + b] ?? 0) + (M[b + '>' + a] ?? 0));
  lin.push('  Tipos, fila gana a columna: ' + T.map(t => t.slice(0, 3)).join(' '));
  for (const a of T) lin.push('    ' + a.slice(0, 3) + '  ' + T.map(b => (a === b ? '  - ' : pct(g(a, b)).padStart(4))).join(' '));
  return { texto: lin.join('\n'), tasas };
}

/**
 * Ciclo de tipos (Issue #38): n combates por cada pareja de tipos distintos, con combinaciones al
 * azar de cada tipo (solo las que dan ese tipo), IA Normal y los 3 estadios por turnos. Es lo mismo
 * que mide garaje() entre tipos, pero sin gastar combates en Equilibrio contra Equilibrio, así que
 * con muchos menos combates da una matriz estable. Devuelve gana(a, b): fracción de victorias de a.
 */
export function ciclo(n = 300, semilla = 7) {
  const az = crearAzar(semilla),
    T = ['ATAQUE', 'DEFENSA', 'RESISTENCIA', 'EQUILIBRIO'],
    pool = Object.fromEntries(T.map(t => [t, COMBOS.filter(p => tipoCombo(p) === t)])),
    M = {};
  let k = 0;
  for (const a of T)
    for (const b of T) {
      if (a >= b) continue;
      for (let i = 0; i < n; i++) {
        const pa = pool[a][(az() * pool[a].length) | 0],
          pb = pool[b][(az() * pool[b].length) | 0],
          r = combate({ semilla: semilla * 100000 + k, estadio: TIPO_IDS[k++ % 3], a: { mando: 'IA', p: pa }, b: { mando: 'IA', p: pb } });
        if (!r.ganador) continue;
        const [g, q] = r.ganador === 'A' ? [a, b] : [b, a];
        M[g + '>' + q] = (M[g + '>' + q] ?? 0) + 1;
      }
    }
  const gana = (a, b) => (M[a + '>' + b] ?? 0) / Math.max(1, (M[a + '>' + b] ?? 0) + (M[b + '>' + a] ?? 0));
  return { gana, T };
}

// ---------- 3. habilidad frente a suerte ----------
export function habilidad(n = 300, semilla = 7, tasas = null) {
  const lin = [];
  // a) Suerte: misma pareja de combinaciones con 20 semillas. Si el resultado dependiera solo de las
  //    piezas, cada pareja daría 0 % o 100 %; si fuera pura suerte, todas rondarían el 50 %.
  const az = crearAzar(semilla + 1),
    ps = [],
    POR = 20,
    parejas = Math.max(20, Math.round(n / 5));
  for (let i = 0; i < parejas; i++) {
    const a = COMBOS[(az() * 81) | 0],
      b = COMBOS[(az() * 81) | 0];
    let w = 0,
      j = 0;
    for (let s = 0; s < POR; s++) {
      const r = combate({ semilla: semilla * 7000 + i * 100 + s, estadio: TIPO_IDS[s % 3], a: { mando: 'IA', p: a }, b: { mando: 'IA', p: b } });
      if (r.ganador) j++;
      if (r.ganador === 'A') w++;
    }
    if (j) ps.push(w / j);
  }
  // Varianza del resultado (Bernoulli, p media ~0,5) = varianza entre parejas (piezas) + media de p(1-p) (azar)
  const pm = media(ps),
    entre = media(ps.map(p => (p - pm) ** 2)),
    dentro = media(ps.map(p => p * (1 - p))),
    claras = ps.filter(p => p >= 0.8 || p <= 0.2).length / ps.length;
  lin.push(`Suerte: ${ps.length} parejas × ${POR} semillas. Las piezas explican ${pct(entre / (entre + dentro))} del resultado; el ${pct(1 - entre / (entre + dentro))} es azar y situación. Parejas con un claro favorito (≥80 %): ${pct(claras)}`);

  // b) Control: la misma peonza con IA contra la misma peonza sin mando (no inclina ni usa habilidad).
  const nn = Math.max(20, Math.round(n / 3));
  const azp = crearAzar(semilla + 2),
    combo = () => COMBOS[(azp() * 81) | 0];
  for (const dif of ['FACIL', 'NORMAL', 'DIFICIL']) {
    const rs = [];
    for (let i = 0; i < nn; i++) {
      const p = combo();
      rs.push(...duelo({ mando: 'IA', dificultad: dif, p }, { mando: 'PASIVA', p }, 1, semilla * 9000 + i * 10).rs);
    }
    lin.push(`Control: IA ${dif.padEnd(7)} contra la misma peonza sin mando gana ${pct(tasa(rs))}`);
  }
  {
    const rs = [];
    for (let i = 0; i < nn; i++) {
      const p = combo();
      rs.push(...duelo({ mando: 'IA', dificultad: 'DIFICIL', p, especial: false }, { mando: 'PASIVA', p }, 1, semilla * 9100 + i * 10).rs);
    }
    lin.push(`Control: IA DIFICIL sin usar la habilidad contra la misma peonza sin mando gana ${pct(tasa(rs))}`);
  }
  {
    const rs = [];
    for (let i = 0; i < nn; i++) {
      const p = combo();
      rs.push(...duelo({ mando: 'IA', dificultad: 'DIFICIL', p }, { mando: 'IA', dificultad: 'DIFICIL', p, especial: false }, 1, semilla * 9150 + i * 10).rs);
    }
    lin.push(`Habilidad especial: IA DIFICIL que la usa contra IA DIFICIL que no, misma peonza, gana ${pct(tasa(rs))}`);
  }
  {
    const rs = [];
    for (let i = 0; i < nn; i++) {
      const p = combo();
      rs.push(...duelo({ mando: 'IA', dificultad: 'DIFICIL', p }, { mando: 'IA', dificultad: 'FACIL', p }, 1, semilla * 9200 + i * 10).rs);
    }
    lin.push(`Control: IA DIFICIL contra IA FACIL, misma peonza, gana ${pct(tasa(rs))}`);
  }
  // c) Lanzamiento: mismo mando; un lado lanza al 100 % y el otro al 50 % (ángulo 0). Con la misma
  //    peonza (espejo) cualquier ventaja de giro decide el Desgaste, así que se mide también con
  //    peonzas distintas, que es lo que pasa en una partida de verdad.
  for (const espejo of [true, false])
    for (const mando of ['PASIVA', 'IA']) {
      const rs = [];
      for (let i = 0; i < nn; i++) {
        const p = combo(),
          q = espejo ? p : combo(),
          base = { mando, dificultad: 'NORMAL' };
        rs.push(...duelo({ ...base, p, lanz: [1, 0] }, { ...base, p: q, lanz: [0.5, 0] }, 1, semilla * 9300 + i * 10).rs);
      }
      lin.push(`Lanzamiento: potencia 100 % contra 50 % (${espejo ? 'misma peonza' : 'peonzas distintas'}, ${mando === 'IA' ? 'las dos con IA Normal' : 'sin mando'}) gana ${pct(tasa(rs))}`);
    }
  // d) Habilidad contra piezas: la peor quinta parte del garaje con IA Difícil contra la mejor quinta parte con IA Fácil.
  if (tasas) {
    const q = Math.round(tasas.length / 5),
      top = tasas.slice(0, q),
      bot = tasas.slice(-q),
      rs = [];
    for (let i = 0; i < nn; i++) {
      const pb = bot[(azp() * q) | 0].p,
        pt = top[(azp() * q) | 0].p;
      rs.push(...duelo({ mando: 'IA', dificultad: 'DIFICIL', p: pb }, { mando: 'IA', dificultad: 'FACIL', p: pt }, 1, semilla * 9400 + i * 10).rs);
    }
    lin.push(`Habilidad contra piezas: peor 20 % del garaje con IA Difícil contra mejor 20 % con IA Fácil gana ${pct(tasa(rs))}`);
  }
  return lin.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [que = 'todo', n = '300', semilla = '7'] = process.argv.slice(2);
  let tasas = null;
  if (que === 'ritmo' || que === 'todo') console.log('== Ritmo ==\n' + ritmo(+n, +semilla));
  if (que === 'garaje' || que === 'todo' || que === 'habilidad') {
    const g = garaje(que === 'habilidad' ? Math.max(30, +n / 5) : +n, +semilla);
    tasas = g.tasas;
    if (que !== 'habilidad') console.log('== Garaje ==\n' + g.texto);
  }
  if (que === 'habilidad' || que === 'todo') console.log('== Habilidad frente a suerte ==\n' + habilidad(+n, +semilla, tasas));
}
