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
import { F } from '../../docs/js/parametros.js';
import { UPS, DT } from '../../docs/js/pasoFijo.js';

const java = ruta => readFileSync(new URL('../../src/' + ruta, import.meta.url), 'utf8');

/**
 * Nombres que la web cambió a propósito: el Núcleo de Defensa se llamaba como la Tortuga, que ahora
 * es el animal de Resistencia (modelo.js, ANIMALES). Sus valores siguen siendo los de Java.
 */
const NOMBRE_SOLO_WEB = { 'Tortuga Titán': 'Cangrejo Titán' };

test('el catálogo de piezas es idéntico en Java y en la web (salvo los nombres cambiados a propósito)', () => {
  const re = /new Pieza\("([^"]+)", Categoria\.(\w+), Estilo\.(\w+), ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), "(#\w+)"\)/g;
  const piezasJava = [...java('model/Pieza.java').matchAll(re)];
  const piezasWeb = Object.values(CATALOGO).flat();
  assert.equal(piezasJava.length, piezasWeb.length);
  for (const [, nombre, tipo, estilo, peso, fric, agr, imp, color] of piezasJava) {
    const w = piezasWeb.find(p => p.nombre === (NOMBRE_SOLO_WEB[nombre] ?? nombre));
    assert.ok(w, `falta ${nombre} en la web`);
    assert.deepEqual(
      [w.tipo, w.estilo, w.peso, w.fric, w.agr, w.imp, w.color],
      [tipo, estilo, +peso, +fric, +agr, +imp, color],
      nombre,
    );
  }
});

/**
 * Ajuste de finales: la web cambió la pendiente (k) y el ancho de las troneras (semi) para que haya
 * Expulsiones y Estallidos (test/web/finales.mjs). Java está congelado; aquí se comprueba que la web
 * difiere solo donde se decidió, y que velExp y el color siguen siendo los de Java.
 */
const ESTADIO_SOLO_WEB = { CLASICO: { semi: 19 }, PLANO: { k: 2.3, semi: 16 }, PROFUNDO: { k: 2.7, semi: 18 } };

test('los estadios tienen la velocidad de expulsión de Java y solo cambian k y semi a propósito', () => {
  const re = /(\w+)\("[^"]+", "[^"]+", ([\d.]+), ([\d.]+), ([\d.]+), 0x(\w+)\)/g;
  const est = [...java('model/Estadio.java').matchAll(re)];
  assert.equal(est.length, Object.keys(TIPOS).length);
  for (const [, id, k, semi, velExp, col] of est) {
    const esperado = { k: +k, semi: +semi, ...ESTADIO_SOLO_WEB[id] };
    assert.deepEqual([TIPOS[id].k, TIPOS[id].semi, TIPOS[id].velExp, TIPOS[id].col], [esperado.k, esperado.semi, +velExp, '#' + col], id);
  }
});

/**
 * Paso 2 (Issue #3): la web cambió a propósito el significado de estas constantes, así que ya no
 * se comparan con Java aunque conserven el mismo valor:
 * - DEC, DECF (DECAIMIENTO, DECAIMIENTO_FIJO): la pérdida de giro se divide por la inercia relativa.
 * - PRPM, PRPM_PARED (FACTOR_PERDIDA_RPM, PERDIDA_RPM_PARED): la pérdida de RPM por golpe también.
 * - REST, REBOTE (RESTITUCION, REBOTE_PARED): ahora son la restitución de un golpe lento; baja con
 *   la velocidad hasta REST_MIN / REBOTE_MIN.
 * - CLASH (FACTOR_CLASH): escala con la masa reducida y con la velocidad de acercamiento.
 * Las constantes nuevas (ARRASTRE, LABIO, LABIO_K, ...) solo existen en la web.
 * Ajuste de finales (test/web/finales.mjs): AMB, AMP y DANO tienen otro valor en la web para que
 * haya Expulsiones y el Estallido no se dispare.
 */
const SOLO_WEB_DESDE_PASO_2 = ['DEC', 'DECF', 'PRPM', 'PRPM_PARED', 'REST', 'REBOTE', 'CLASH', 'AMB', 'AMP', 'DANO'];

test('las constantes físicas comunes coinciden con MotorFisico.java', () => {
  const src = java('physics/MotorFisico.java');
  const cte = nombre => {
    const m = src.match(new RegExp(`static final double ${nombre} = ([^;]+);`));
    assert.ok(m, `no encuentro ${nombre} en MotorFisico.java`);
    return Function(`return (${m[1]});`)(); // expresiones simples como "Math.PI * 2 * 7"
  };
  const mapa = {
    MB: 'MANIOBRA_BASE', MA: 'MANIOBRA_AGI', CESION: 'CESION_TRACCION', CCTRL: 'COSTE_RPM_CONTROL',
    EMPUJE: 'EMPUJE_CENTRIFUGO', VBASE: 'VEL_ORBITA_BASE', VAGI: 'VEL_ORBITA_AGI', TRAC: 'TRACCION',
    TAMBF: 'TAMBALEO_FUERZA', VVIS: 'VEL_VISUAL',
    MULT_T: 'MULT_TAMBALEO', TANG: 'TANGENCIAL', ESC: 'ESCALA_INTENSIDAD',
    CD: 'COOLDOWN_CHOQUE', UCRIT: 'UMBRAL_CRITICO', PCRIT: 'PROB_CRITICO', MCRIT: 'MULT_CRITICO',
    CARGA: 'CARGA_ESPIRITU', IMP_ESP: 'IMPULSO_EMBESTIDA',
    COSTE_ESP: 'COSTE_RPM_EMBESTIDA', COSTE_ESCUDO: 'COSTE_RPM_ESCUDO', RENACER: 'RECUPERACION_RENACER',
    RETRO_ESCUDO: 'RETROCESO_ESCUDO',
  };
  for (const web of SOLO_WEB_DESDE_PASO_2) assert.ok(!(web in mapa), `${web} ya no es común con Java`);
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
