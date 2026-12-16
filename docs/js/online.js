/**
 * Modo online 1 contra 1: une la capa de red (docs/js/red/) con la partida.
 *
 * - Host: juega como siempre (lado izquierdo). El rival (lado derecho) lo mueve el invitado: sus
 *   inputs sustituyen a la IA mediante `ganchos.rival`. Cada paso manda una foto si toca.
 * - Invitado: no simula nada. `ganchos.update` sustituye a la física: aplica la foto interpolada,
 *   reproduce sonidos y efectos de los eventos y manda sus mandos. Se ve a sí mismo como "tú"
 *   (G.j) aunque en el host sea el rival.
 *
 * La interfaz de sala (crear, compartir enlace, errores) es HTML encima del lienzo: un enlace se
 * copia y se lee mejor así que dibujado en el canvas.
 */
import {
  DUR_LANZ,
  G,
  PTS_VICT,
  cambiar,
  construir,
  controlJugador,
  empezarPartida,
  ganchos,
  garaje,
  irMenu,
  procesarEvento,
  pulsar,
} from './partida.js';
import { CAT, CATALOGO, EST, TIPO_IDS, ampT, clamp, crearBey, enJuego, nombreAnimal, ratio, usarEstadio } from './modelo.js';
import { SND } from './audio.js';
import { FX, efEsp } from './reacciones.js';
import { t as tr } from './i18n.js';
import { ESTADO, SalaHost, SalaInvitado, textoError } from './red/sala.js';
import { crearTransportePeerJS, opcionesRelay } from './red/transporte-peerjs.js';
import { ColaInputs, EmisorSnaps, FinCompartido, margenLanzamiento, potenciaCreible, potenciaEn, reenvioHost } from './red/host.js';
import { BufferSnaps, EmisorInputs, reenvioInvitado } from './red/invitado.js';
import { crearCodigoSala, enlaceSala, limpiarNombre, msg, salaDeUrl } from './red/protocolo.js';

const LANZ_CADA_MS = 150;

/** Nombre del jugador, guardado entre visitas. */
const CLAVE_NOMBRE = 'vortex-arena-nombre';
function miNombre() {
  try {
    return limpiarNombre(localStorage.getItem(CLAVE_NOMBRE));
  } catch {
    return 'Jugador';
  }
}
function guardarNombre(n) {
  try {
    localStorage.setItem(CLAVE_NOMBRE, limpiarNombre(n));
  } catch {}
}

/**
 * Sesión del invitado en una sala (token y secreto del host), guardada en sessionStorage, que es de
 * esta pestaña y sobrevive a recargarla: si el invitado recarga en plena partida, vuelve como el
 * mismo jugador en vez de quedarse fuera ("sala llena") y perder la partida a los 30 s.
 */
const claveSesion = codigo => 'vortex-arena-sesion-' + codigo;
function leerSesion(codigo) {
  try {
    const v = JSON.parse(sessionStorage.getItem(claveSesion(codigo)));
    return v && typeof v === 'object' ? v : null; // SalaInvitado valida cada campo
  } catch {
    return null;
  }
}
function guardarSesion(codigo, sesion) {
  try {
    if (sesion) sessionStorage.setItem(claveSesion(codigo), JSON.stringify(sesion));
    else sessionStorage.removeItem(claveSesion(codigo));
  } catch {}
}

/** "Ocultar mi IP" (conexión solo por TURN), guardado entre visitas. */
const CLAVE_RELAY = 'vortex-arena-relay';
function quiereRelay() {
  try {
    return localStorage.getItem(CLAVE_RELAY) === '1';
  } catch {
    return false;
  }
}
function guardarRelay(v) {
  try {
    localStorage.setItem(CLAVE_RELAY, v ? '1' : '0');
  } catch {}
}
/** Transporte con la preferencia de privacidad del jugador. */
const transporte = () => {
  const base = globalThis.VORTEX_PEERJS ?? {};
  return crearTransportePeerJS(quiereRelay() ? opcionesRelay(base) : base);
};

/** Estado del modo online. `null` fuera de él. */
let O = null;
const ahora = () => performance.now();
/** Peonza de una selección de piezas; se llama como su animal (el nombre del jugador va aparte). */
const beyDe = sel => {
  const piezas = CAT.map((c, i) => CATALOGO[c][sel[i]]);
  return crearBey(nombreAnimal(piezas), piezas);
};

// ---- Interfaz HTML --------------------------------------------------------------------------

const $ = id => document.getElementById(id);
const ui = {
  panel(titulo, texto, { enlace = null, boton = 'Cancelar', pedirNombre = null } = {}) {
    $('op-titulo').textContent = tr(titulo);
    $('op-texto').textContent = tr(texto);
    $('op-enlace').hidden = !enlace;
    // Con pedirNombre = { boton, alAceptar }, el panel pide el nombre antes de seguir
    $('op-nombre-fila').hidden = $('op-ok').hidden = $('op-privacidad').hidden = !pedirNombre;
    ui.alAceptar = pedirNombre?.alAceptar ?? null;
    if (pedirNombre) {
      $('op-ok').textContent = tr(pedirNombre.boton);
      $('op-nombre').value = miNombre() === 'Jugador' ? '' : miNombre();
      $('op-relay').checked = quiereRelay();
      setTimeout(() => $('op-nombre').focus(), 0);
    }
    if (enlace) $('op-url').value = enlace;
    $('op-copiar').textContent = tr('Copiar enlace');
    $('op-cerrar').textContent = tr(boton);
    $('online-panel').hidden = false;
  },
  ocultar() {
    $('online-panel').hidden = true;
  },
  /** Barra pequeña durante la partida: ping y avisos de espera. */
  estado(texto) {
    const e = $('online-estado');
    e.hidden = !texto;
    if (texto) e.textContent = tr(texto);
  },
};

function refrescarUI() {
  $('btn-online').hidden = !(G.fase === 'MENU' && !O);
  if (O?.sala.estado === ESTADO.RECONECTANDO) {
    ui.estado(`Se cortó la conexión con ${O.sala.rival ?? 'tu rival'} · reconectando… ${Math.ceil(O.sala.quedaReconexion)} s`);
    return;
  }
  if (!O || O.sala.estado !== ESTADO.CONECTADO) return;
  const ping = O.sala.ping;
  let t = `ONLINE · ${O.sala.nombre} contra ${O.sala.rival}` + (ping === null ? '' : ` · ${Math.round(ping)} ms`);
  const esperaFin = O.rol === 'HOST' ? O.fin.host && !O.fin.invitado : O.pulsoFin;
  if (G.fase === 'GARAJE' && O.esperando) t += ' · Esperando a que tu rival elija peonza…';
  else if (FASES_FIN.includes(G.fase) && esperaFin) t += ' · Esperando a que tu rival siga…';
  else if (O.rol === 'INVITADO' && O.enPartida && O.buffer.sinFotos(ahora()))
    t += ' · Tu rival tiene el juego en segundo plano: la partida sigue cuando vuelva';
  ui.estado(t);
}

// ---- Comunes --------------------------------------------------------------------------------

/**
 * Cada cuánto se atiende la red fuera del bucle de dibujo. requestAnimationFrame se para con la
 * pestaña oculta o el móvil bloqueado; si la sala solo se movía desde ahí, no salían latidos y a los
 * 5 s el otro daba la conexión por perdida. Un temporizador sigue (al menos una vez por segundo en
 * segundo plano), así que la sala aguanta: la partida se queda quieta y sigue al volver.
 */
export const RED_CADA_MS = 200;

function empezar(rol, sala) {
  O = { rol, sala, esperando: false, faseHost: null, enPartida: false };
  O.reloj = setInterval(() => O?.sala === sala && sala.tick(ahora()), RED_CADA_MS);
  G.online = rol;
  G.modo = 'ONLINE';
  sala.on('estado', () => {
    if (!O || O.sala !== sala) return;
    if (sala.estado === ESTADO.CONECTADO) {
      ui.ocultar();
      SND.play('UI');
      // Tras un corte la partida sigue donde estaba: solo la primera vez se va al garaje. Al volver,
      // cada lado reenvía lo que pudo perderse en el corte. Un invitado que vuelve tras recargar
      // está aún en el menú: va al garaje y, si hay partida, el PARTIDA reenviado lo lleva a ella.
      if (sala.reconexiones === 0 || G.fase === 'MENU') garaje();
      if (sala.reconexiones > 0) resincronizar();
      if (rol === 'INVITADO') guardarSesion(sala.codigo, sala.sesion);
    } else if (sala.estado === ESTADO.CERRADO) terminar(sala.error ? textoError(sala.error) : null);
  });
}

/** Tras una reconexión, reenvía lo que el otro necesita y pudo perderse con el canal viejo. */
function resincronizar() {
  const msgs =
    O.rol === 'HOST'
      ? reenvioHost(G.fase, O.ultimaPartida)
      : reenvioInvitado({ fase: G.fase, esperando: O.esperando, sel: G.sel, fijada: G.fijada, ang: G.angL, pot: G.pot });
  for (const m of msgs) O.sala.enviar(m);
}

/** Sale del modo online y vuelve al menú. Con `texto`, lo enseña en el panel. */
function terminar(texto = null) {
  if (!O) return;
  const sala = O.sala;
  clearInterval(O.reloj);
  if (O.rol === 'INVITADO') guardarSesion(sala.codigo, null); // salir es definitivo
  O = null;
  sala.salir();
  ganchos.pulsar = ganchos.update = ganchos.rival = null;
  G.online = null;
  G.modo = 'RAPIDO';
  G.held = {};
  irMenu();
  ui.estado(null);
  // Quita ?sala= de la barra de direcciones: recargar no debe volver a unirse a una sala cerrada
  if (location.search) history.replaceState(null, '', location.pathname);
  if (texto) ui.panel('Partida online', texto, { boton: 'Volver al menú' });
  else ui.ocultar();
}

// ---- Host -----------------------------------------------------------------------------------

export function crearSala(trans = transporte(), nombre = miNombre()) {
  if (O) return;
  const codigo = crearCodigoSala();
  usarEstadio(TIPO_IDS[G.menuEst]);
  const sala = new SalaHost(trans, codigo, { nombre, ahora: ahora() });
  empezar('HOST', sala);
  Object.assign(O, {
    cola: new ColaInputs(),
    snaps: new EmisorSnaps(),
    selRival: null,
    ultimaPartida: null,
    fin: new FinCompartido(),
    faseFin: null,
    avanzando: false,
    listo: false,
    incl: [0, 0],
    especial: false,
  });
  sala.on('mensaje', alMensajeHost);
  ganchos.pulsar = pulsarHost;
  ganchos.update = pasoHost;
  ganchos.rival = { inclinacion: () => O.incl, especial: () => O.especial && !(O.especial = false) };
  const enlace = enlaceSala(location.href, codigo);
  ui.panel('Creando sala…', 'Conectando con el servidor de salas.', { boton: 'Cancelar' });
  sala.abrir().then(() => {
    if (O?.sala === sala && sala.estado === ESTADO.ESPERANDO)
      ui.panel(
        'Sala creada',
        'Envía este enlace a tu rival. La partida empieza en cuanto lo abra. Si cierras esta pestaña, la sala desaparece.',
        { enlace },
      );
  });
}

function alMensajeHost(m) {
  if (m.t === 'INPUT') O.cola.meter(m);
  else if (m.t === 'SELECCION' && G.fase === 'GARAJE') {
    // Solo en el garaje: una SELECCION mandada en plena partida se quedaba guardada y, al volver
    // al garaje, la partida siguiente empezaba con ella antes de que el invitado eligiera
    O.selRival = m.sel;
    intentarEmpezar();
  } else if (m.t === 'LANZ' && G.fase === 'LANZAMIENTO') G.lanzIA = [potenciaCreible(m.pot, G.tf, margenLanz()), m.ang];
}

/**
 * Ventana (s) en la que la potencia del invitado puede haber estado en su barra. Con tope: ver
 * margenLanzamiento() en red/host.js.
 */
function margenLanz() {
  return margenLanzamiento(O.sala.ping);
}

function intentarEmpezar() {
  if (!O.listo || !O.selRival || G.fase !== 'GARAJE') {
    O.esperando = O.listo;
    return;
  }
  O.ultimaPartida = msg.partida(EST.tipo, G.sel, O.selRival);
  O.sala.enviar(O.ultimaPartida);
  const rival = { bey: beyDe(O.selRival), nombre: O.sala.rival + ' · online' };
  O.listo = O.esperando = false;
  O.selRival = null;
  empezarPartida(construir(), rival);
  G.lanzIA = [0.5, 0]; // hasta que llegue el lanzamiento del invitado
}

const FASES_FIN = ['FIN_RONDA', 'FIN_PARTIDA'];
const CONFIRMA_FIN = ['CONFIRMAR', 'REINICIAR', 'ACCION'];

function pulsarHost(a) {
  if (O.avanzando) return false; // el propio host pasa de fase (los dos han confirmado)
  if (a === 'SALIR') {
    terminar();
    return true;
  }
  if (O.sala.estado !== ESTADO.CONECTADO) return true; // esperando: el juego no responde
  if (FASES_FIN.includes(G.fase)) {
    // Se sigue cuando confirman los dos (ver FinCompartido en pasoHost)
    if (CONFIRMA_FIN.includes(a) && G.tf >= 0.6 && !O.fin.host) {
      SND.play('UI');
      O.fin.marcar('host', G.tf);
    }
    return true;
  }
  if (G.fase === 'GARAJE') {
    if (O.listo) return true; // ya eligió: no se cambia mientras espera
    if (a === 'CONFIRMAR' || a === 'ACCION') {
      SND.play('UI');
      O.listo = true;
      intentarEmpezar();
      return true;
    }
    return false;
  }
  if (G.fase === 'COMBATE' && a === 'REINICIAR') return true; // reiniciar la ronda no vale online
  return false;
}

/** Antes de cada paso del host: red, mandos del invitado y foto del paso anterior. */
function pasoHost() {
  const sala = O.sala;
  sala.tick(ahora());
  if (!O) return false;
  // Corte: la partida se congela hasta que el invitado vuelva (o se acabe el tiempo y se cierre)
  if (sala.estado === ESTADO.RECONECTANDO) return true;
  if (sala.estado !== ESTADO.CONECTADO) return false;
  const { incl, acciones } = O.cola.tomar();
  O.incl = incl;
  for (const a of acciones) {
    if (a === 'ACCION' && G.fase === 'COMBATE') O.especial = true;
    else if (CONFIRMA_FIN.includes(a) && FASES_FIN.includes(G.fase) && G.tf >= 0.6) O.fin.marcar('invitado', G.tf);
  }
  if (G.fase !== O.faseFin) {
    O.faseFin = G.fase;
    O.fin.reiniciar();
  } else if (FASES_FIN.includes(G.fase) && O.fin.listo(G.tf)) {
    O.fin.reiniciar();
    O.avanzando = true;
    try {
      pulsar('CONFIRMAR');
    } finally {
      O.avanzando = false;
    }
  }
  if (G.j && G.r && G.fase !== 'MENU') {
    const fin = G.fase === 'FIN_RONDA' || G.fase === 'FIN_PARTIDA';
    const s = O.snaps.paso(
      {
        fase: G.fase,
        tf: G.tf,
        pj: G.pj,
        pr: G.pr,
        ronda: G.ronda,
        j: G.j,
        r: G.r,
        fin: fin ? G.fin : null,
        gana: fin && G.ganoJ !== null ? (G.ganoJ ? 'j' : 'r') : null,
      },
      G.evs,
      O.cola.ack,
    );
    if (s) sala.enviar(s);
  }
  return false; // la partida sigue con su update normal
}

// ---- Invitado -------------------------------------------------------------------------------

export function unirse(codigo, trans = transporte(), nombre = miNombre()) {
  if (O) return;
  const sala = new SalaInvitado(trans, codigo, { nombre, ahora: ahora(), sesion: leerSesion(codigo) });
  empezar('INVITADO', sala);
  Object.assign(O, { buffer: new BufferSnaps(), inputs: new EmisorInputs(), ultLanz: 0 });
  sala.on('mensaje', alMensajeInvitado);
  ganchos.pulsar = pulsarInvitado;
  ganchos.update = pasoInvitado;
  ui.panel('Uniéndote a la sala…', 'Conectando con tu rival. Puede tardar unos segundos.');
  sala.unirse();
}

function alMensajeInvitado(m) {
  if (m.t === 'SNAP') O.buffer.meter(m, ahora());
  else if (m.t === 'PARTIDA') {
    O.buffer.vaciar(); // que no se aplique una foto vieja (del garaje) a las peonzas nuevas
    usarEstadio(m.est);
    G.j = beyDe(m.sr);
    G.r = beyDe(m.sj);
    G.nombreRival = O.sala.rival + ' · online';
    G.pj = G.pr = 0;
    O.enPartida = true;
    O.esperando = false;
  }
}

function pulsarInvitado(a) {
  if (a === 'SALIR') {
    terminar();
    return true;
  }
  if (O.sala.estado !== ESTADO.CONECTADO) return true;
  switch (G.fase) {
    case 'GARAJE':
      if (O.esperando) return true;
      if (a === 'CONFIRMAR' || a === 'ACCION') {
        SND.play('UI');
        O.sala.enviar(msg.seleccion(G.sel));
        O.esperando = true;
        return true;
      }
      return false; // moverse por el garaje es local
    case 'LANZAMIENTO':
      if (a === 'ACCION' && !G.fijada) {
        G.fijada = true;
        SND.play('UI');
        O.sala.enviar(msg.lanzamiento(G.angL, G.pot));
      }
      return true;
    case 'COMBATE':
      if (a === 'ACCION') O.inputs.pulsar('ACCION');
      return true;
    case 'FIN_RONDA':
    case 'FIN_PARTIDA':
      if (CONFIRMA_FIN.includes(a) && !O.pulsoFin && G.tf >= 0.6) {
        SND.play('UI');
        O.inputs.pulsar('CONFIRMAR');
        O.pulsoFin = true;
      }
      return true;
  }
  return true;
}

/** Sustituye a update(dt) en el invitado: aquí no hay física, solo lo que manda el host. */
function pasoInvitado(dt) {
  const t = ahora();
  O.sala.tick(t);
  if (!O) return true; // la sala se cerró en este tick
  G.tg += dt;
  G.tf += dt;
  G.banner = Math.max(0, G.banner - dt);
  FX.update(dt);
  const m = O.enPartida ? O.buffer.muestra(t) : null;
  if (m) aplicar(m, dt, t);
  else if (G.fase === 'GARAJE' && G.preview) G.preview.ang += dt * 30;
  if (O.sala.estado === ESTADO.CONECTADO) {
    G.ctl = G.fase === 'COMBATE' ? controlJugador() : [0, 0];
    O.inputs.inclinar(G.ctl);
    const im = O.inputs.sacar(t);
    if (im) O.sala.enviar(im);
  }
  const comb = G.fase === 'COMBATE' || G.fase === 'FIN_RONDA';
  if (G.j && G.r)
    SND.giro(
      comb && enJuego(G.j) ? ratio(G.j) : 0,
      comb && enJuego(G.r) ? ratio(G.r) : 0,
      comb ? ampT(G.j) : 0,
      G.tg,
    );
  return true;
}

/** Copia una peonza de la foto. El invitado es G.j aquí y `r` en el host. */
function copiar(b, f, conEstela) {
  const antes = b.esp;
  Object.assign(b, {
    x: f.x,
    y: f.y,
    vx: f.vx,
    vy: f.vy,
    ang: f.ang,
    rpm: f.rpm,
    rpmMax: f.rpmMax,
    integridad: f.int,
    espiritu: f.esp,
    esp: f.hab,
    estado: f.estado,
  });
  if (antes <= 0 && f.hab > 0) efEsp(b); // el host activó una habilidad
  if (conEstela && f.estado === 'GIRANDO') {
    b.estela.push(b.x, b.y);
    if (b.estela.length > 40) b.estela.splice(0, 2);
  }
}

function aplicar(m, dt, t) {
  if (m.fase !== O.faseHost) {
    const previa = O.faseHost;
    O.faseHost = m.fase;
    O.pulsoFin = false;
    if (m.fase === 'GARAJE') {
      // Fin de la partida en el host: cada uno vuelve a su garaje
      O.enPartida = O.esperando = false;
      if (previa) garaje();
      return;
    }
    cambiar(m.fase);
    if (m.fase === 'LANZAMIENTO') {
      FX.limpiar();
      Object.assign(G, { fijada: false, pot: 0, angL: 0, cuenta: 0 });
      G.j.estela = [];
      G.r.estela = [];
    } else if (m.fase === 'COMBATE') {
      G.banner = 1.3;
      SND.play('LANZAR');
    } else if (m.fase === 'FIN_RONDA') {
      G.fin = m.fin;
      G.ganoJ = m.gana === 'r' ? true : m.gana === 'j' ? false : null;
      G.repVista = true;
      if (G.ganoJ !== null) SND.play(G.ganoJ ? 'PUNTO' : 'FALLO');
    } else if (m.fase === 'FIN_PARTIDA') {
      SND.play(m.pr >= PTS_VICT && m.pr > m.pj ? 'VICTORIA' : 'DERROTA');
    }
  }
  G.tf = m.tf;
  G.pj = m.pr;
  G.pr = m.pj;
  G.ronda = m.ronda;
  const combate = m.fase === 'COMBATE' || m.fase === 'FIN_RONDA';
  copiar(G.j, m.r, combate);
  copiar(G.r, m.j, combate);
  if (m.fase === 'LANZAMIENTO') lanzamientoInvitado(dt, t);
  for (const e of O.buffer.eventosNuevos()) {
    if (!combate) continue;
    e.origen = e.origen === 'j' ? G.r : G.j;
    procesarEvento(e, false);
  }
}

/** El invitado apunta y fija su lanzamiento en local y se lo manda al host. */
function lanzamientoInvitado(dt, t) {
  if (!G.fijada) {
    G.pot = potenciaEn(G.tf);
    const dir = (G.held.DERECHA ? 1 : 0) - (G.held.IZQUIERDA ? 1 : 0);
    G.angL = clamp(G.angL + dir * 1.4 * dt, -1, 1);
    if (t - O.ultLanz > LANZ_CADA_MS) {
      O.ultLanz = t;
      O.sala.enviar(msg.lanzamiento(G.angL, G.pot));
    }
  }
  const cta = Math.ceil(DUR_LANZ - G.tf);
  if (cta !== G.cuenta && cta > 0) {
    G.cuenta = cta;
    SND.play('CUENTA');
  }
}

// ---- Arranque -------------------------------------------------------------------------------

/** Botones y panel. Si la URL trae ?sala=, se une directamente. */
export function instalarOnline() {
  const conNombre = (titulo, texto, boton, alAceptar) =>
    ui.panel(titulo, texto, { boton: 'Cancelar', pedirNombre: { boton, alAceptar } });
  const aceptar = () => {
    const f = ui.alAceptar;
    if (!f) return;
    guardarNombre($('op-nombre').value);
    guardarRelay($('op-relay').checked);
    f(miNombre());
  };
  $('btn-online').addEventListener('click', () => {
    SND.init();
    conNombre('Jugar online', 'Así te verá tu rival.', 'Crear sala', n => crearSala(undefined, n));
  });
  $('op-ok').addEventListener('click', aceptar);
  $('op-nombre').addEventListener('keydown', e => {
    e.stopPropagation(); // que escribir el nombre no mueva la peonza
    if (e.key === 'Enter') aceptar();
  });
  $('op-cerrar').addEventListener('click', () => {
    if (O) terminar();
    else {
      ui.ocultar();
      if (location.search) history.replaceState(null, '', location.pathname);
    }
  });
  $('op-copiar').addEventListener('click', async () => {
    const url = $('op-url').value;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      $('op-url').select();
      document.execCommand?.('copy');
    }
    $('op-copiar').textContent = tr('¡Copiado!');
  });
  // Invitado que oculta la pestaña: su peonza deja de inclinarse (si no, el host seguía aplicando
  // la última inclinación mientras él no ve nada)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || O?.rol !== 'INVITADO' || O.sala.estado !== ESTADO.CONECTADO) return;
    G.held = {};
    G.stick = null;
    O.sala.enviar(O.inputs.soltar(ahora()));
  });
  setInterval(refrescarUI, 250);
  refrescarUI();
  const codigo = salaDeUrl(location.href);
  if (codigo && leerSesion(codigo)) unirse(codigo); // recargó en plena partida: vuelve sin preguntar
  else if (codigo)
    conNombre('Te han invitado a una partida', 'Escribe tu nombre y entra.', 'Unirme', n => unirse(codigo, undefined, n));
  else if (new URL(location.href).searchParams.has('sala'))
    ui.panel('Partida online', 'El enlace de la sala no es válido. Pide a tu amigo que te lo envíe otra vez.', {
      boton: 'Volver al menú',
    });
}
