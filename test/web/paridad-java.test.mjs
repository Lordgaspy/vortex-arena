/**
 * La versión web replica a mano la física de Java. Este test lee el código Java y comprueba que
 * catálogo, estadios, constantes físicas y duración del paso fijo coinciden: si alguien cambia el equilibrio en un lado
 * y olvida el otro, la CI falla.
 *
 * Java está congelado como motor original (ver ROADMAP.md): todo lo nuevo va solo en la web.
 * Por eso aquí solo se vigila lo que existe en las dos versiones. Cuando la web cambie a propósito
 * algo de esta lista (por ejemplo, la física del paso 2), se saca del test y se explica en el PR.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOGO, TIPOS } from '../../docs/js/modelo.js';
import { F } from '../../docs/js/fisica.js';
import { UPS, DT } from '../../docs/js/pasoFijo.js';

const java = ruta => readFileSync(new URL('../../src/' + ruta, import.meta.url), 'utf8');

test('el catálogo de piezas es idéntico en Java y en la web', () => {
  const re = /new Pieza\("([^"]+)", Categoria\.(\w+), Estilo\.(\w+), ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), "(#\w+)"\)/g;
  const piezasJava = [...java('model/Pieza.java').matchAll(re)];
  const piezasWeb = Object.values(CATALOGO).flat();
  assert.equal(piezasJava.length, piezasWeb.length);
  for (const [, nombre, tipo, estilo, peso, fric, agr, imp, color] of piezasJava) {
    const w = piezasWeb.find(p => p.nombre === nombre);
    assert.ok(w, `falta ${nombre} en la web`);
    assert.deepEqual(
      [w.tipo, w.estilo, w.peso, w.fric, w.agr, w.imp, w.color],
      [tipo, estilo, +peso, +fric, +agr, +imp, color],
      nombre,
    );
  }
});

test('los estadios tienen la misma pendiente, troneras y velocidad de expulsión', () => {
  const re = /(\w+)\("[^"]+", "[^"]+", ([\d.]+), ([\d.]+), ([\d.]+), 0x(\w+)\)/g;
  const est = [...java('model/Estadio.java').matchAll(re)];
  assert.equal(est.length, Object.keys(TIPOS).length);
  for (const [, id, k, semi, velExp, col] of est) {
    assert.deepEqual([TIPOS[id].k, TIPOS[id].semi, TIPOS[id].velExp, TIPOS[id].col], [+k, +semi, +velExp, '#' + col], id);
  }
});

test('las constantes físicas coinciden con MotorFisico.java', () => {
  const src = java('physics/MotorFisico.java');
  const cte = nombre => {
    const m = src.match(new RegExp(`static final double ${nombre} = ([^;]+);`));
    assert.ok(m, `no encuentro ${nombre} en MotorFisico.java`);
    return Function(`return (${m[1]});`)(); // expresiones simples como "Math.PI * 2 * 7"
  };
  const mapa = {
    MB: 'MANIOBRA_BASE', MA: 'MANIOBRA_AGI', CESION: 'CESION_TRACCION', CCTRL: 'COSTE_RPM_CONTROL',
    EMPUJE: 'EMPUJE_CENTRIFUGO', VBASE: 'VEL_ORBITA_BASE', VAGI: 'VEL_ORBITA_AGI', TRAC: 'TRACCION',
    AMB: 'AMORT_BASE', AMP: 'AMORT_PUNTA', TAMBF: 'TAMBALEO_FUERZA', VVIS: 'VEL_VISUAL', DEC: 'DECAIMIENTO',
    DECF: 'DECAIMIENTO_FIJO', MULT_T: 'MULT_TAMBALEO', REST: 'RESTITUCION', CLASH: 'FACTOR_CLASH',
    TANG: 'TANGENCIAL', ESC: 'ESCALA_INTENSIDAD', DANO: 'FACTOR_DANO_INTEGRIDAD', PRPM: 'FACTOR_PERDIDA_RPM',
    CD: 'COOLDOWN_CHOQUE', UCRIT: 'UMBRAL_CRITICO', PCRIT: 'PROB_CRITICO', MCRIT: 'MULT_CRITICO',
    CARGA: 'CARGA_ESPIRITU', REBOTE: 'REBOTE_PARED', PRPM_PARED: 'PERDIDA_RPM_PARED', IMP_ESP: 'IMPULSO_EMBESTIDA',
    COSTE_ESP: 'COSTE_RPM_EMBESTIDA', COSTE_ESCUDO: 'COSTE_RPM_ESCUDO', RENACER: 'RECUPERACION_RENACER',
    RETRO_ESCUDO: 'RETROCESO_ESCUDO',
  };
  for (const [web, nombreJava] of Object.entries(mapa)) {
    assert.ok(Math.abs(F[web] - cte(nombreJava)) < 1e-9, `${web} (${F[web]}) ≠ ${nombreJava} (${cte(nombreJava)})`);
  }
});

test('el paso fijo de la web (UPS) es el mismo que el del game loop de app/Main.java', () => {
  // Java está congelado: su bucle no tiene interpolación ni F3, solo se compara la duración del paso.
  const m = java('app/Main.java').match(/static final double DT = ([^;]+);/);
  assert.ok(m, 'no encuentro DT en app/Main.java');
  const dtJava = Function(`return (${m[1]});`)();
  assert.ok(Math.abs(dtJava - DT) < 1e-15, `DT web ${DT} ≠ DT Java ${dtJava}`);
  assert.equal(Math.round(1 / dtJava), UPS);
});
