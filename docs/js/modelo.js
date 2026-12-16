/**
 * Modelo: catálogo de piezas, construcción de peonzas, habilidades y estadios.
 * Datos puros: no toca el DOM, así que se puede probar en Node.
 * Espejo de model/Pieza.java, model/Peonza.java y model/Estadio.java. Los parámetros físicos
 * (giro de referencia, pendientes, troneras...) viven en parametros.js.
 */
import { AJUSTE_PIEZA, BONUS_TIPO, ESTADIOS, RADIO_ESTADIO, RPM_REF, TRONERAS, UMBRAL_TAMB } from './parametros.js';

export { RPM_REF, UMBRAL_TAMB };
export const CAT = ['NUCLEO', 'ANILLO', 'DISCO', 'PUNTA'];
export const CAT_ETQ = {
  NUCLEO: 'Núcleo',
  ANILLO: 'Anillo de Ataque',
  DISCO: 'Disco de Peso',
  PUNTA: 'Punta de Rendimiento',
};
export const EST_ETQ = { ATAQUE: 'Ataque', DEFENSA: 'Defensa', RESISTENCIA: 'Resistencia' };
export const P = (nombre, tipo, estilo, peso, fric, agr, imp, color) => ({
  nombre,
  tipo,
  estilo,
  peso,
  fric,
  agr,
  imp,
  color,
});
export const CATALOGO = {
  NUCLEO: [
    P('Dragón Carmesí', 'NUCLEO', 'ATAQUE', 3, 0.05, 0.3, 1.35, '#ff2e63'),
    P('Cangrejo Titán', 'NUCLEO', 'DEFENSA', 4.5, 0.05, 0, 0.9, '#2ee6a8'),
    P('Fénix Eterno', 'NUCLEO', 'RESISTENCIA', 3.5, 0.02, 0.1, 1.0, '#ffb627'),
  ],
  ANILLO: [
    P('Garra Triple', 'ANILLO', 'ATAQUE', 14, 0.08, 0.45, 1.4, '#ff4d6d'),
    P('Muralla Hexa', 'ANILLO', 'DEFENSA', 17, 0.05, 0.1, 1.0, '#3ddbd9'),
    P('Halo Liso', 'ANILLO', 'RESISTENCIA', 13, 0.07, 0.05, 0.85, '#b388ff'),
  ],
  DISCO: [
    P('Martillo 42', 'DISCO', 'ATAQUE', 42, 0.03, 0.1, 1.15, '#c9a227'),
    P('Bastión 48', 'DISCO', 'DEFENSA', 48, 0.02, 0, 1.0, '#7d8bb3'),
    P('Perímetro 38', 'DISCO', 'RESISTENCIA', 38, 0.01, 0, 0.95, '#d0d6e8'),
  ],
  PUNTA: [
    P('Plana Rush', 'PUNTA', 'ATAQUE', 1.5, 0.55, 1.0, 1.15, '#ff7a3d'),
    P('Bola Muro', 'PUNTA', 'DEFENSA', 2, 0.36, 0.35, 1.0, '#4dd2ff'),
    P('Aguja Eterna', 'PUNTA', 'RESISTENCIA', 1.2, 0.5, 0.08, 0.9, '#ffe066'),
  ],
};
export const HAB = {
  EMBESTIDA: {
    nombre: 'Embestida',
    dur: 0.7,
    desc: 'Impulso hacia el rival con x2 de impacto',
    col: '#ff3b5c',
  },
  ESCUDO: {
    nombre: 'Escudo',
    dur: 1.6,
    desc: '1,6 s inmune al daño a la integridad y mitad de retroceso',
    col: '#39ff9e',
  },
  RENACER: {
    nombre: 'Renacer',
    dur: 0.8,
    desc: 'Recupera un 25% de las RPM iniciales (1 vez por ronda)',
    col: '#ffd23f',
  },
};
export const habilidad = b =>
  ({ ATAQUE: 'EMBESTIDA', DEFENSA: 'ESCUDO', RESISTENCIA: 'RENACER' })[b.piezas.NUCLEO.estilo];
export const habActiva = (b, h) => b.esp > 0 && habilidad(b) === h;
export const habDisponible = b =>
  b.estado === 'GIRANDO' && b.espiritu >= 100 && !(habilidad(b) === 'RENACER' && b.renacerUsado);
export const LEN_ESTELA = 22;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Tipos de peonza (paso 3). `preset` son los índices de pieza que pone el garaje al elegir el tipo. */
export const TIPOS_PEONZA = {
  ATAQUE: { nombre: 'Ataque', desc: 'Golpea fuerte y empuja a las troneras. Gana a Resistencia', col: '#ff3b5c', preset: [0, 0, 0, 0] },
  DEFENSA: { nombre: 'Defensa', desc: 'Anclaje: casi no retrocede al chocar. Gana a Ataque', col: '#39ff9e', preset: [1, 1, 1, 1] },
  RESISTENCIA: { nombre: 'Resistencia', desc: 'Gira más y los roces le dañan menos. Gana a Defensa', col: '#ffd23f', preset: [2, 2, 2, 2] },
  EQUILIBRIO: { nombre: 'Equilibrio', desc: 'Un poco de todo: aguanta contra cualquiera', col: '#00f0ff', preset: [0, 1, 2, 1] },
};
export const TIPO_PEONZA_IDS = Object.keys(TIPOS_PEONZA);
/** Tipo de una combinación de piezas: el estilo con 3 o más piezas, o Equilibrio. */
export function tipoDe(piezas) {
  const n = {};
  for (const p of piezas) n[p.estilo] = (n[p.estilo] ?? 0) + 1;
  return Object.keys(n).find(e => n[e] >= 3) ?? 'EQUILIBRIO';
}
/**
 * Animal de cada peonza: lo decide su tipo y, dentro del tipo, el estilo del Núcleo. Las peonzas de
 * referencia (las del botón de cada tipo) llevan el animal que mejor lo representa.
 *  - Ataque: depredadores que van a por la presa.
 *  - Defensa: animales con coraza o púas, que se cierran y aguantan.
 *  - Resistencia: animales que aguantan esfuerzos largos.
 *  - Equilibrio: animales tranquilos que solo atacan si los molestas.
 * Las piezas conservan los nombres del motor Java salvo el Núcleo de Defensa, que en Java es
 * "Tortuga Titán" y aquí "Cangrejo Titán" para no chocar con la Tortuga de Resistencia
 * (ver paridad-java.test.mjs).
 */
export const ANIMALES = {
  ATAQUE: { ATAQUE: 'León', DEFENSA: 'Tigre', RESISTENCIA: 'Pantera' },
  DEFENSA: { DEFENSA: 'Erizo', ATAQUE: 'Armadillo', RESISTENCIA: 'Pangolín' },
  RESISTENCIA: { RESISTENCIA: 'Tortuga', ATAQUE: 'Lobo', DEFENSA: 'Camello' },
  EQUILIBRIO: { ATAQUE: 'Rinoceronte', DEFENSA: 'Hipopótamo', RESISTENCIA: 'Abeja' },
};
/** Nombre de la peonza que forman unas piezas (en el orden de CAT): su animal. */
export const nombreAnimal = piezas => ANIMALES[tipoDe(piezas)][piezas[0].estilo];
/** Pieza tal como la usa la web: la del catálogo (= Java) con sus ajustes de equilibrio. */
export const piezaWeb = p => (AJUSTE_PIEZA[p.nombre] ? { ...p, ...AJUSTE_PIEZA[p.nombre] } : p);
export function crearBey(nombre, piezas) {
  const [b, a, d, p] = piezas.map(piezaWeb);
  const masa = b.peso + a.peso + d.peso + p.peso,
    tipo = tipoDe([b, a, d, p]),
    k = BONUS_TIPO[tipo];
  return {
    nombre,
    piezas: { NUCLEO: b, ANILLO: a, DISCO: d, PUNTA: p },
    tipo,
    empuje: k.empuje,
    ancla: k.ancla,
    roce: k.roce,
    masa,
    fric: (b.fric + a.fric + d.fric + p.fric) * k.fric,
    agi: clamp(p.agr + a.agr * 0.3 + k.agi, 0, 1),
    impacto: Math.pow(b.imp * a.imp * d.imp * p.imp, 0.6) * k.impacto,
    defensa: (masa / 55) * (1 + 0.35 * (1 - a.agr) + 0.25 * (1 - b.agr)) * k.defensa,
    radio: 20 + (a.peso + d.peso) * 0.13,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ang: 0,
    rpm: 0,
    rpmMax: 1,
    integridad: 100,
    espiritu: 0,
    esp: 0,
    prec: 0,
    tFuera: 0,
    estado: 'GIRANDO',
    estela: [],
  };
}
export function lanzarB(b, x, y, vx, vy, rpm) {
  Object.assign(b, {
    x,
    y,
    vx,
    vy,
    rpm,
    rpmMax: Math.max(1, rpm),
    integridad: 100,
    espiritu: 0,
    esp: 0,
    tFuera: 0,
    prec: 0,
    estado: 'GIRANDO',
    renacerUsado: false,
    estela: [],
  });
}
export const ratio = b => clamp(b.rpm / RPM_REF, 0, 1);
export const tamb = b => b.estado === 'GIRANDO' && b.rpm > 0 && b.rpm < b.rpmMax * UMBRAL_TAMB;
export const ampT = b => (tamb(b) ? clamp(1 - b.rpm / (b.rpmMax * UMBRAL_TAMB), 0, 1) : 0);
export const enJuego = b => b.estado === 'GIRANDO';
export const stats = b => [
  clamp(b.impacto / 1.8, 0, 1),
  clamp(b.defensa / 2.1, 0, 1),
  clamp((1.45 - b.fric) / 1.2, 0, 1),
  b.agi,
  Math.min(1, (b.masa - 45) / 30),
];

export const TIPOS = {
  CLASICO: { nombre: 'Clásico', desc: 'Troneras anchas: el que más expulsiones da', col: '#00f0ff', ...ESTADIOS.CLASICO },
  PLANO: { nombre: 'Plano', desc: 'Poca pendiente: combates largos, gana quien aguanta', col: '#ff7a3d', ...ESTADIOS.PLANO },
  PROFUNDO: { nombre: 'Profundo', desc: 'Mucha pendiente y salidas difíciles: más estallidos', col: '#8a5cff', ...ESTADIOS.PROFUNDO },
};
export const TIPO_IDS = Object.keys(TIPOS);
export const crearEst = t => ({
  tipo: t,
  radio: RADIO_ESTADIO,
  k: TIPOS[t].k,
  semi: (TIPOS[t].semi * Math.PI) / 180,
  velExp: TIPOS[t].velExp,
  col: TIPOS[t].col,
  salidas: TRONERAS.map(d => (d * Math.PI) / 180),
});
/** Estadio activo. Es un binding vivo: quien lo importa ve siempre el actual, pero solo este módulo lo reasigna. */
export let EST = crearEst('CLASICO');
/** Cambia el estadio activo (si es otro tipo) y devuelve el actual. */
export function usarEstadio(t) {
  if (EST.tipo !== t) EST = crearEst(t);
  return EST;
}
export const enSalida = a =>
  EST.salidas.some(s => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < EST.semi);
