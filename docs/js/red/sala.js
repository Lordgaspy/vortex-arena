/**
 * Sala privada 1 contra 1: conexión, saludo, latidos y errores con mensajes claros.
 *
 * No sabe nada de PeerJS: recibe un "transporte" con esta forma, que en el navegador da
 * transporte-peerjs.js y en los tests uno falso en memoria:
 *
 *   transporte.abrir(id | null)  → Promise<miId>      se registra en el servidor de señalización
 *   transporte.conectar(id)      → Promise<Conexion>  conexión saliente (invitado)
 *   transporte.alEntrante(cb)    cb(Conexion)         conexión entrante (host)
 *   transporte.alError(cb)       cb({ tipo })         errores del transporte, ver MENSAJES_ERROR
 *   transporte.cerrar()
 *   Conexion: enviar(texto), alMensaje(cb(texto)), alCerrar(cb()), cerrar()
 *
 * El tiempo no se lee del reloj: `tick(ahoraMs)` se llama desde el bucle del juego. Así los
 * latidos y los tiempos de espera se prueban sin esperar de verdad.
 */
import { MOTIVO, VERSION, escribir, idPeer, leer, msg } from './protocolo.js';

export const LATIDO_MS = 1000;
/** Sin recibir nada durante este tiempo, se da al otro por desconectado. */
export const TIMEOUT_MS = 5000;
/** Tiempo máximo para que el host conteste al saludo. */
export const ESPERA_SALUDO_MS = 10000;

export const ESTADO = {
  ABRIENDO: 'ABRIENDO',
  ESPERANDO: 'ESPERANDO', // host: sala creada, falta el invitado
  CONECTANDO: 'CONECTANDO', // invitado: conectado al host, esperando su bienvenida
  CONECTADO: 'CONECTADO',
  CERRADO: 'CERRADO',
};

/** Textos para el jugador. Las claves son los tipos de error de PeerJS y los propios. */
export const MENSAJES_ERROR = {
  'peer-unavailable': 'La sala no existe o ya se cerró. Pide a tu amigo un enlace nuevo.',
  'unavailable-id': 'Ese código de sala ya está en uso. Crea otra sala.',
  'invalid-id': 'El enlace de la sala no es válido.',
  network: 'Se perdió la conexión con el servidor de salas. Revisa tu conexión a internet.',
  'server-error': 'El servidor de salas no responde. Prueba de nuevo en un rato.',
  'socket-error': 'El servidor de salas no responde. Prueba de nuevo en un rato.',
  'socket-closed': 'Se perdió la conexión con el servidor de salas.',
  'browser-incompatible': 'Tu navegador no admite WebRTC. Prueba con Chrome, Firefox o Edge actualizados.',
  webrtc:
    'No se pudo conectar directamente con el otro ordenador. Suele pasar en redes de instituto, ' +
    'empresa o datos móviles que bloquean WebRTC. Probad otra red (por ejemplo, la de casa).',
  'carga-fallida': 'No se pudo cargar el modo online. Recarga la página.',
  [MOTIVO.LLENA]: 'La sala ya está llena: solo caben dos jugadores.',
  [MOTIVO.VERSION]: 'El otro jugador tiene otra versión del juego. Recargad los dos la página.',
  [MOTIVO.SALIR]: 'El otro jugador ha salido de la sala.',
  'sin-respuesta': 'El host no responde. Puede que haya cerrado la pestaña.',
  desconexion: 'Se ha perdido la conexión con el otro jugador.',
};
export const textoError = tipo => MENSAJES_ERROR[tipo] || 'Error de conexión (' + tipo + ').';

/** Envoltorio de una conexión: valida lo que entra y vigila los latidos. */
class Enlace {
  constructor(con, ahora, { alMensaje, alCerrar }) {
    this.con = con;
    this.ultimoRecibido = ahora;
    this.ultimoLatido = ahora;
    this.ping = null;
    this.vivo = true;
    con.alMensaje(texto => {
      const m = leer(texto);
      if (!m || !this.vivo) return; // lo inválido se descarta sin más
      this.recibido = true; // tick() lo convierte en marca de tiempo
      if (m.t === 'LATIDO') {
        if (m.eco === null) this.enviar(msg.latido(m.ms, m.ms));
        else if (this.ahora != null) this.ping = Math.max(0, this.ahora - m.eco);
        return;
      }
      alMensaje(m);
    });
    con.alCerrar(() => {
      if (this.vivo) {
        this.vivo = false;
        alCerrar();
      }
    });
  }
  enviar(m) {
    if (this.vivo) this.con.enviar(escribir(m));
  }
  /** @returns true si sigue vivo */
  tick(ahora) {
    this.ahora = ahora;
    if (this.recibido) {
      this.ultimoRecibido = ahora;
      this.recibido = false;
    }
    if (ahora - this.ultimoLatido >= LATIDO_MS) {
      this.ultimoLatido = ahora;
      this.enviar(msg.latido(ahora));
    }
    return ahora - this.ultimoRecibido < TIMEOUT_MS;
  }
  cerrar() {
    this.vivo = false;
    this.con.cerrar();
  }
}

/** Base común: estado, avisos y envío. */
class Sala {
  constructor(transporte, nombre, ahora) {
    this.t = transporte;
    this.nombre = nombre;
    this.ahora = ahora;
    this.estado = ESTADO.ABRIENDO;
    this.error = null;
    this.rival = null; // nombre del otro jugador
    this.enlace = null;
    this.oyentes = { estado: [], mensaje: [] };
    transporte.alError(e => this.fallar(e && e.tipo ? e.tipo : 'server-error'));
  }
  /** Suscribe a 'estado' (sin argumentos; leer sala.estado y sala.error) o 'mensaje' (m). */
  on(evento, cb) {
    this.oyentes[evento].push(cb);
    return this;
  }
  emitir(evento, arg) {
    for (const cb of this.oyentes[evento]) cb(arg);
  }
  cambiar(estado) {
    this.estado = estado;
    this.emitir('estado');
  }
  /** Cierra la sala por un error; el texto para el jugador está en `textoError(sala.error)`. */
  fallar(tipo) {
    if (this.estado === ESTADO.CERRADO) return;
    this.error = tipo;
    this.soltar();
    this.cambiar(ESTADO.CERRADO);
  }
  soltar() {
    this.enlace?.cerrar();
    this.enlace = null;
    this.t.cerrar();
  }
  /** Envía un mensaje al otro jugador (solo si la sala está CONECTADA). */
  enviar(m) {
    if (this.estado === ESTADO.CONECTADO) this.enlace.enviar(m);
  }
  /** Ping en ms medido con los latidos, o null si aún no hay medida. */
  get ping() {
    return this.enlace?.ping ?? null;
  }
  /** Llamar en cada frame con el tiempo actual en ms. */
  tick(ahora) {
    this.ahora = ahora;
    if (this.enlace && !this.enlace.tick(ahora)) this.perdido(this.estado === ESTADO.CONECTADO ? 'desconexion' : 'sin-respuesta');
  }
  /** Salir a propósito: avisa al otro y cierra. */
  salir() {
    if (this.estado === ESTADO.CERRADO) return;
    this.enlace?.enviar(msg.adios(MOTIVO.SALIR));
    this.soltar();
    this.cambiar(ESTADO.CERRADO);
  }
}

/** Sala del anfitrión: acepta al primer invitado con la versión correcta y rechaza al resto. */
export class SalaHost extends Sala {
  constructor(transporte, codigo, { nombre = 'Host', ahora = 0 } = {}) {
    super(transporte, nombre, ahora);
    this.codigo = codigo;
    transporte.alEntrante(con => this.entrante(con));
  }
  async abrir() {
    try {
      await this.t.abrir(idPeer(this.codigo));
    } catch (e) {
      this.fallar(e && e.tipo ? e.tipo : 'server-error');
      return this;
    }
    if (this.estado === ESTADO.ABRIENDO) this.cambiar(ESTADO.ESPERANDO);
    return this;
  }
  entrante(con) {
    if (this.enlace || this.estado !== ESTADO.ESPERANDO) {
      // Sala llena: se avisa y se cierra esa conexión. La partida en curso no se toca.
      con.enviar(escribir(msg.adios(MOTIVO.LLENA)));
      setTimeout(() => con.cerrar(), 300); // deja salir el aviso antes de cerrar
      return;
    }
    const enlace = new Enlace(con, this.ahora, {
      alMensaje: m => this.recibir(enlace, m),
      alCerrar: () => this.perdido('desconexion', enlace),
    });
    enlace.pendiente = true;
    this.enlace = enlace;
  }
  recibir(enlace, m) {
    if (enlace.pendiente) {
      if (m.t !== 'HOLA') return;
      if (m.v !== VERSION) {
        enlace.enviar(msg.adios(MOTIVO.VERSION));
        setTimeout(() => enlace.cerrar(), 300);
        this.enlace = null;
        return;
      }
      enlace.pendiente = false;
      this.rival = m.nombre;
      enlace.enviar(msg.bienvenida(this.nombre));
      this.cambiar(ESTADO.CONECTADO);
      return;
    }
    if (m.t === 'ADIOS') {
      this.perdido(m.motivo, enlace);
      return;
    }
    this.emitir('mensaje', m);
  }
  /**
   * El invitado se fue. Si aún no había saludado, la sala sigue esperando a otro. Si estaba
   * jugando, la sala se cierra con el motivo.
   */
  perdido(motivo, enlace = this.enlace) {
    if (enlace !== this.enlace || !enlace) return;
    const jugando = !enlace.pendiente;
    enlace.cerrar();
    this.enlace = null;
    if (jugando) this.fallar(motivo);
  }
}

/** Sala del invitado: se une con el código del enlace y espera la bienvenida del host. */
export class SalaInvitado extends Sala {
  constructor(transporte, codigo, { nombre = 'Invitado', ahora = 0 } = {}) {
    super(transporte, nombre, ahora);
    this.codigo = codigo;
  }
  async unirse() {
    let con;
    try {
      await this.t.abrir(null);
      con = await this.t.conectar(idPeer(this.codigo));
    } catch (e) {
      this.fallar(e && e.tipo ? e.tipo : 'peer-unavailable');
      return this;
    }
    if (this.estado === ESTADO.CERRADO) return this;
    this.desde = this.ahora;
    this.enlace = new Enlace(con, this.ahora, {
      alMensaje: m => this.recibir(m),
      alCerrar: () => this.perdido(this.estado === ESTADO.CONECTADO ? 'desconexion' : 'sin-respuesta'),
    });
    this.enlace.enviar(msg.hola(this.nombre));
    this.cambiar(ESTADO.CONECTANDO);
    return this;
  }
  recibir(m) {
    if (m.t === 'ADIOS') {
      this.fallar(m.motivo);
      return;
    }
    if (this.estado === ESTADO.CONECTANDO) {
      if (m.t !== 'BIENVENIDA') return;
      if (m.v !== VERSION) {
        this.fallar(MOTIVO.VERSION);
        return;
      }
      this.rival = m.nombre;
      this.cambiar(ESTADO.CONECTADO);
      return;
    }
    this.emitir('mensaje', m);
  }
  tick(ahora) {
    super.tick(ahora);
    if (this.estado === ESTADO.CONECTANDO && ahora - this.desde > ESPERA_SALUDO_MS) this.fallar('sin-respuesta');
  }
  perdido(motivo) {
    this.fallar(motivo);
  }
}
