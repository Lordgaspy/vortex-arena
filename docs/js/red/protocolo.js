/**
 * Protocolo de red del modo online: mensajes entre anfitrión (host) e invitado.
 *
 * El host es autoritativo: simula la física y manda fotos del estado (SNAP). El invitado solo
 * manda sus mandos (INPUT) y lo que elige en el garaje y en el lanzamiento.
 *
 * Todo lo que llega por la red pasa por `leer()`, que nunca lanza: si el texto no es JSON, el tipo
 * no existe o un campo está fuera de rango, devuelve null y el mensaje se descarta. Así un invitado
 * con la consola abierta no puede, por ejemplo, mandar una inclinación de 1000.
 *
 * Módulo puro: sin DOM ni red, se prueba con node --test.
 */

/** Sube este número si cambia el formato: un host y un invitado de versiones distintas no juegan. */
export const VERSION = 3; // 2: nombre limpio y token de reconexión en HOLA · 3: el host se autentica al reconectar

/** Acciones discretas que el invitado puede mandar. Cualquier otra se ignora. */
export const ACCIONES_RED = ['ACCION', 'CONFIRMAR', 'REINICIAR', 'SALIR'];

/** Motivos de cierre que viajan en ADIOS y en los avisos de la sala. */
export const MOTIVO = {
  LLENA: 'LLENA',
  VERSION: 'VERSION',
  SALIR: 'SALIR',
  SUPLANTACION: 'SUPLANTACION',
};

const LIM_COORD = 5000; // px de arena; un estadio mide unos 300 de radio
const LIM_VEL = 20000;
const LIM_RPM = 20000;
const LIM_INT = 1000; // intensidad de un evento; las reales no pasan de unas decenas
const MAX_EVENTOS = 32;
const MAX_ACCIONES = 8;
const MAX_TEXTO = 24;

const esNum = v => typeof v === 'number' && Number.isFinite(v);
const enRango = (v, lo, hi) => esNum(v) && v >= lo && v <= hi;
const esEntero = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const esTexto = (v, max = MAX_TEXTO) => typeof v === 'string' && v.length <= max;

/** Redondea a `d` decimales para que los mensajes pesen menos (1 decimal en px es de sobra). */
export const q = (v, d = 1) => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};

// ---- Peonza dentro de una foto -------------------------------------------------------------

const ESTADOS = ['GIRANDO', 'FUERA', 'ESTALLADA', 'PARADA'];
const VUELTA = 2 * Math.PI;

/** Ángulo en radianes llevado a [0, 2π). La física lo acumula sin límite. */
export const envolver = a => ((a % VUELTA) + VUELTA) % VUELTA;

/** Lo mínimo de una peonza para dibujarla en el invitado. */
export function fotoPeonza(b) {
  return {
    x: q(b.x),
    y: q(b.y),
    vx: q(b.vx),
    vy: q(b.vy),
    ang: q(envolver(b.ang), 3),
    rpm: Math.round(b.rpm),
    rpmMax: Math.round(b.rpmMax),
    int: q(b.integridad),
    esp: q(b.espiritu),
    hab: q(b.esp, 2),
    estado: b.estado,
  };
}

function validarPeonza(p) {
  return (
    p !== null &&
    typeof p === 'object' &&
    enRango(p.x, -LIM_COORD, LIM_COORD) &&
    enRango(p.y, -LIM_COORD, LIM_COORD) &&
    enRango(p.vx, -LIM_VEL, LIM_VEL) &&
    enRango(p.vy, -LIM_VEL, LIM_VEL) &&
    enRango(p.ang, 0, VUELTA) &&
    enRango(p.rpm, 0, LIM_RPM) &&
    enRango(p.rpmMax, 0, LIM_RPM) &&
    enRango(p.int, 0, 100) &&
    enRango(p.esp, 0, 100) &&
    enRango(p.hab, 0, 60) &&
    ESTADOS.includes(p.estado)
  );
}

/**
 * Evento de la física listo para viajar: `origen` es un objeto peonza y se cambia por 'j' o 'r'
 * (lado izquierdo = host, derecho = invitado). Los números se redondean.
 */
export function fotoEvento(e, j, r) {
  const o = { t: e.t };
  for (const k of ['x', 'y', 'nx', 'ny', 'int']) if (esNum(e[k])) o[k] = q(e[k], 2);
  if (o.int !== undefined) o.int = Math.min(LIM_INT, Math.max(0, o.int)); // que el invitado no la descarte
  if (e.crit) o.crit = true;
  if (e.origen) o.origen = e.origen === j ? 'j' : e.origen === r ? 'r' : null;
  return o;
}

/** Largo máximo de un nombre de jugador. */
export const MAX_NOMBRE = 16;
/**
 * Nombre de jugador presentable: sin caracteres de control, espacios juntados y recortado. Se
 * dibuja en el canvas o con textContent, así que no hace falta escapar HTML.
 */
export function limpiarNombre(n) {
  const s = String(n ?? '')
    // Control (Cc) y formato (Cf): bidi (U+202E da la vuelta al texto), ancho cero, BOM...
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Recorte sin partir un emoji por la mitad (un par sustituto suelto se pinta como �)
  let o = '';
  for (const c of s) {
    if (o.length + c.length > MAX_NOMBRE) break;
    o += c;
  }
  return o.trim() || 'Jugador';
}

// ---- Constructores ---------------------------------------------------------------------------

export const msg = {
  /** Invitado → host, nada más abrir la conexión. */
  hola: (nombre, token = crearCodigoSala(), reto = null) => {
    const m = { t: 'HOLA', v: VERSION, nombre: limpiarNombre(nombre), token: String(token).slice(0, MAX_TEXTO) };
    if (reto) m.reto = reto; // al reconectar: el host tiene que firmarlo (ver sala.js)
    return m;
  },
  /**
   * Host → invitado: aceptado. El invitado es siempre el lado derecho (el "rival"). La primera vez
   * lleva el `secreto` de la sala; al reconectar, la `prueba` de que el host lo conoce.
   */
  bienvenida: (nombre, { secreto = null, prueba = null } = {}) => {
    const m = { t: 'BIENVENIDA', v: VERSION, nombre: limpiarNombre(nombre) };
    if (secreto) m.secreto = secreto;
    if (prueba) m.prueba = prueba;
    return m;
  },
  /** Cualquiera → el otro: cierro y por qué. */
  adios: motivo => ({ t: 'ADIOS', motivo }),
  /** Latido para medir el ping y detectar desconexiones. `eco` es el `ms` del latido que se responde. */
  latido: (ms, eco = null) => ({ t: 'LATIDO', ms, eco }),
  /** Invitado → host: inclinación del stick y acciones pulsadas desde el último INPUT. */
  input: (s, incl, acciones = []) => ({
    t: 'INPUT',
    s,
    x: q(incl[0], 3),
    y: q(incl[1], 3),
    a: acciones.slice(0, MAX_ACCIONES),
  }),
  /** Invitado → host: piezas elegidas en el garaje (índice 0..2 por categoría). */
  seleccion: sel => ({ t: 'SELECCION', sel: [...sel] }),
  /**
   * Host → invitado: empieza una partida. Estadio y piezas de los dos (índices 0..2), para que el
   * invitado construya las mismas peonzas (colores, radio) y solo reciba lo que cambia.
   */
  partida: (est, sj, sr) => ({ t: 'PARTIDA', est, sj: [...sj], sr: [...sr] }),
  /** Invitado → host: ángulo (-1..1) y potencia (0..1) fijados en el lanzamiento. */
  lanzamiento: (ang, pot) => ({ t: 'LANZ', ang: q(ang, 3), pot: q(pot, 3) }),
  /**
   * Host → invitado: foto del estado. `ack` es el último INPUT del invitado ya aplicado y `ev`
   * los eventos de este intervalo (choques, habilidades...) para que suene y se vea igual.
   */
  snap: ({ tick, ack, fase, tf, pj, pr, ronda, j, r, fin = null, gana = null, ev = [] }) => ({
    t: 'SNAP',
    tick,
    ack,
    fase,
    fin,
    gana,
    tf: q(tf, 2),
    pj,
    pr,
    ronda,
    j: fotoPeonza(j),
    r: fotoPeonza(r),
    ev: ev.slice(0, MAX_EVENTOS),
  }),
};

// ---- Validación ------------------------------------------------------------------------------

const FASES = ['GARAJE', 'LANZAMIENTO', 'COMBATE', 'FIN_RONDA', 'FIN_PARTIDA'];
const FINES = [null, 'DESGASTE', 'EXPULSION', 'ESTALLIDO', 'EMPATE'];
const ESTADIOS = ['CLASICO', 'PLANO', 'PROFUNDO'];
const esSeleccion = sel => Array.isArray(sel) && sel.length === 4 && sel.every(i => esEntero(i, 0, 2));

const VALIDAR = {
  // El token tiene el formato de un código de sala: uno vacío o trivial no sirve para colarse en un corte
  HOLA: m => esEntero(m.v, 0, 1e6) && esTexto(m.nombre) && codigoValido(m.token) && (m.reto === undefined || codigoValido(m.reto)),
  BIENVENIDA: m =>
    esEntero(m.v, 0, 1e6) &&
    esTexto(m.nombre) &&
    (m.secreto === undefined || codigoValido(m.secreto)) &&
    (m.prueba === undefined || (typeof m.prueba === 'string' && /^[0-9a-f]{64}$/.test(m.prueba))),
  ADIOS: m => Object.values(MOTIVO).includes(m.motivo),
  LATIDO: m => enRango(m.ms, 0, Number.MAX_SAFE_INTEGER) && (m.eco === null || enRango(m.eco, 0, Number.MAX_SAFE_INTEGER)),
  INPUT: m =>
    esEntero(m.s, 0, Number.MAX_SAFE_INTEGER) &&
    enRango(m.x, -1, 1) &&
    enRango(m.y, -1, 1) &&
    Math.hypot(m.x, m.y) <= 1.001 &&
    Array.isArray(m.a) &&
    m.a.length <= MAX_ACCIONES &&
    m.a.every(a => ACCIONES_RED.includes(a)),
  SELECCION: m => esSeleccion(m.sel),
  PARTIDA: m => ESTADIOS.includes(m.est) && esSeleccion(m.sj) && esSeleccion(m.sr),
  LANZ: m => enRango(m.ang, -1, 1) && enRango(m.pot, 0, 1),
  SNAP: m =>
    esEntero(m.tick, 0, Number.MAX_SAFE_INTEGER) &&
    esEntero(m.ack, -1, Number.MAX_SAFE_INTEGER) &&
    FASES.includes(m.fase) &&
    FINES.includes(m.fin) &&
    [null, 'j', 'r'].includes(m.gana) &&
    enRango(m.tf, 0, 1e6) &&
    esEntero(m.pj, 0, 99) &&
    esEntero(m.pr, 0, 99) &&
    esEntero(m.ronda, 0, 999) &&
    validarPeonza(m.j) &&
    validarPeonza(m.r) &&
    Array.isArray(m.ev) &&
    m.ev.length <= MAX_EVENTOS &&
    m.ev.every(eventoValido),
};

/**
 * Campos obligatorios de cada evento de la física. El invitado los usa para sonido (SND.play(e.t))
 * y efectos (chispas en e.x, e.y): un tipo inventado como "constructor" o un CHOQUE sin coordenadas
 * llegaba hasta el audio y el canvas, y una excepción ahí congelaba el bucle del juego.
 */
const CAMPOS_EVENTO = {
  CHOQUE: ['x', 'y', 'nx', 'ny', 'int'],
  PARED: ['x', 'y', 'nx', 'ny', 'int'],
  EXPULSION: ['x', 'y', 'nx', 'ny', 'int'],
  ESTALLIDO: ['x', 'y'],
};
const NECESITA_ORIGEN = ['CHOQUE', 'ESTALLIDO'];

function eventoValido(e) {
  if (e === null || typeof e !== 'object' || !Object.hasOwn(CAMPOS_EVENTO, e.t)) return false;
  const campos = CAMPOS_EVENTO[e.t];
  return (
    campos.every(k => enRango(e[k], -LIM_COORD, LIM_COORD)) &&
    ['x', 'y', 'nx', 'ny', 'int'].every(k => campos.includes(k) || e[k] === undefined) &&
    (e.int === undefined || enRango(e.int, 0, LIM_INT)) &&
    (e.crit === undefined || e.crit === true) &&
    (NECESITA_ORIGEN.includes(e.t) ? ['j', 'r'].includes(e.origen) : [undefined, null, 'j', 'r'].includes(e.origen))
  );
}

/**
 * Quién puede mandar cada tipo. Sin esto, un invitado trucado podía mandar mensajes del host
 * (SNAP, PARTIDA, BIENVENIDA) y al revés; hoy online.js los ignora, pero la sala no debe ni
 * entregarlos: si mañana alguien los atiende, ya no hay hueco para "hacerse host".
 */
export const DEL_INVITADO = Object.freeze(['HOLA', 'ADIOS', 'LATIDO', 'INPUT', 'SELECCION', 'LANZ']);
export const DEL_HOST = Object.freeze(['BIENVENIDA', 'ADIOS', 'LATIDO', 'PARTIDA', 'SNAP']);

/** Comprueba un mensaje ya parseado. */
export const valido = m =>
  m !== null && typeof m === 'object' && !Array.isArray(m) && Object.hasOwn(VALIDAR, m.t) && VALIDAR[m.t](m);

/** Objeto → texto para enviar por el canal de datos. */
export const escribir = m => JSON.stringify(m);

/**
 * Texto recibido → mensaje válido, o null si no lo es. Nunca lanza.
 * @param permitidos tipos que el otro lado puede mandar (DEL_INVITADO o DEL_HOST); sin él, todos
 */
export function leer(texto, permitidos = null) {
  if (typeof texto !== 'string' || texto.length > 16384) return null;
  let m;
  try {
    m = JSON.parse(texto);
  } catch {
    return null;
  }
  return valido(m) && (!permitidos || permitidos.includes(m.t)) ? m : null;
}

// ---- Salas y enlaces -------------------------------------------------------------------------

/** Prefijo de los ids en el servidor de señalización (compartido con otras webs que usan PeerJS). */
export const PREFIJO_SALA = 'vortex-arena-';
// Sin 0/O, 1/l/I: el código se puede dictar en voz alta.
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789';
const LARGO_CODIGO = 10; // 31^10 ≈ 8·10^14: imposible de adivinar probando

/**
 * Código de sala aleatorio con formato `abcde-fghjk`.
 * @param {(arr: Uint8Array<ArrayBuffer>) => Uint8Array} azar por defecto crypto.getRandomValues
 */
export function crearCodigoSala(azar = a => crypto.getRandomValues(a)) {
  // Rechazo de los valores que sesgarían el reparto (256 no es múltiplo de 31)
  const tope = 256 - (256 % ALFABETO.length);
  let s = '';
  while (s.length < LARGO_CODIGO) {
    for (const b of azar(new Uint8Array(16))) {
      if (b < tope && s.length < LARGO_CODIGO) s += ALFABETO[b % ALFABETO.length];
    }
  }
  return s.slice(0, 5) + '-' + s.slice(5);
}

const RE_CODIGO = new RegExp(`^[${ALFABETO}]{5}-[${ALFABETO}]{5}$`);
export const codigoValido = c => typeof c === 'string' && RE_CODIGO.test(c);

/** Id del host en el servidor de señalización. */
export const idPeer = codigo => PREFIJO_SALA + codigo;

/** Enlace para compartir: la página actual con `?sala=código` (sin otros parámetros ni #). */
export function enlaceSala(urlActual, codigo) {
  const u = new URL(urlActual);
  u.search = '';
  u.hash = '';
  u.searchParams.set('sala', codigo);
  return u.toString();
}

/** Código de sala de la URL, en minúsculas y sin espacios, o null si no hay o no es válido. */
export function salaDeUrl(url) {
  const c = new URL(url).searchParams.get('sala');
  const n = c && c.trim().toLowerCase();
  return codigoValido(n) ? n : null;
}
